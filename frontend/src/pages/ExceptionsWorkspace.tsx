import { useEffect, useState } from "react";
import { AlertTriangle, ClipboardList, UserRound } from "lucide-react";
import { api, type ExceptionAssignee, type ExceptionEvent, type ExceptionPage, type ExceptionRecord } from "../api";
import { useAuth } from "../context/AuthContext";
import { PageHeader, StatusBadge } from "../components/ui";

const PAGE_SIZE = 25;
const REASON_MAX = 500;
const NOTE_MAX = 2000;
const STATUS_LABELS: Record<string, string> = {
  open: "Open", investigating: "Investigating", awaiting_information: "Awaiting information",
  resolved: "Resolved", closed: "Closed",
};
const SEVERITIES = ["low", "medium", "high", "critical"];
const SOURCES = ["payment", "approval", "settlement", "reconciliation"];
const TYPE_LABELS: Record<string, string> = {
  payment_failed: "Payment rejected",
  payment_outcome_unknown: "Payment outcome unknown",
  approval_expired: "Approval expired",
  settlement_failed: "Settlement failed",
  amount_mismatch: "Reconciliation amount mismatch",
  currency_mismatch: "Reconciliation currency mismatch",
  direction_mismatch: "Reconciliation direction mismatch",
  status_mismatch: "Reconciliation status mismatch",
  missing_internal_record: "Missing internal settlement",
  missing_statement_record: "Missing statement record",
  duplicate_external_reference: "Duplicate provider reference",
  timing_difference: "Settlement timing difference",
};

function statusTone(status: string): "success" | "warning" | "neutral" {
  if (["resolved", "closed"].includes(status)) return "success";
  if (["open", "investigating", "awaiting_information"].includes(status)) return "warning";
  return "neutral";
}
function severityTone(severity: string): "success" | "warning" | "neutral" {
  if (severity === "critical" || severity === "high") return "warning";
  if (severity === "low") return "success";
  return "neutral";
}
function eventSummary(event: ExceptionEvent): string {
  const name = event.metadata?.assigned_name;
  if (event.kind === "assigned") return name ? "Assigned to " + name : "Assigned";
  if (event.kind === "reassigned") return name ? "Reassigned to " + name : "Reassigned";
  if (event.kind === "created") return "Exception recorded";
  return event.note || (event.next_status ? STATUS_LABELS[event.next_status] ?? event.next_status : "Recorded");
}
type Assignees = { state: "idle" | "loading" | "ready" | "error"; people: ExceptionAssignee[]; message: string };
const NO_ASSIGNEES: Assignees = { state: "idle", people: [], message: "" };

export function ExceptionsWorkspace() {
  const { user } = useAuth();
  const manage = Boolean(user?.permissions.includes("exceptions.manage"));
  const [page, setPage] = useState<ExceptionPage>();
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ExceptionRecord>();
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [createdOn, setCreatedOn] = useState("");
  const [offset, setOffset] = useState(0);
  const [note, setNote] = useState("");
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const [assignees, setAssignees] = useState<Assignees>(NO_ASSIGNEES);
  const [assignee, setAssignee] = useState("");
  const [assigneeRevision, retryAssignees] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    const query = new URLSearchParams();
    if (status) query.set("status", status);
    if (severity) query.set("severity", severity);
    if (type) query.set("exception_type", type);
    if (source) query.set("source_domain", source);
    if (createdOn) query.set("created_on", createdOn);
    query.set("limit", String(PAGE_SIZE));
    api.exceptions(offset, "&" + query.toString())
      .then(value => {
        if (!current) return;
        if (value.items.length === 0 && offset > 0 && value.total > 0) {
          setOffset(Math.floor((value.total - 1) / PAGE_SIZE) * PAGE_SIZE);
          return;
        }
        setPage(value);
        setListError("");
        setLoading(false);
      })
      .catch(value => {
        if (current) {
          setListError((value as Error).message);
          setLoading(false);
        }
      });
    return () => { current = false; };
  }, [status, severity, type, source, createdOn, offset, revision]);

  const selectedId = selected?.id;
  const assignable = manage && selected !== undefined && selected.status !== "closed";

  useEffect(() => {
    if (!selectedId || !assignable) { setAssignees(NO_ASSIGNEES); return; }
    let current = true;
    setAssignees({ state: "loading", people: [], message: "" });
    setAssignee("");
    api.exceptionAssignees(selectedId)
      .then(people => { if (current) setAssignees({ state: "ready", people, message: "" }); })
      .catch(value => { if (current) setAssignees({ state: "error", people: [], message: (value as Error).message }); });
    return () => { current = false; };
  }, [selectedId, assignable, assigneeRevision]);

  async function open(id: string) {
    setBusy(true);
    setActionError("");
    setNotice("");
    setNote("");
    try { setSelected(await api.exception(id)); }
    catch (value) { setListError((value as Error).message); }
    finally { setBusy(false); }
  }

  async function action(run: () => Promise<ExceptionRecord>, message = "") {
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      setSelected(await run());
      setNote("");
      setNotice(message);
      refresh(value => value + 1);
    } catch (value) {
      setActionError((value as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submitAssignment(record: ExceptionRecord) {
    const person = assignees.people.find(item => item.id === assignee);
    if (!person) return;
    void action(async () => {
      const updated = await api.assignException(record.id, person.id);
      setAssignee("");
      return updated;
    }, (record.assigned_user_id ? "Reassigned" : "Assigned") + " to " + person.display_name + ".");
  }

  const reason = note.trim();
  const reasonTooLong = reason.length > REASON_MAX;
  const pages = page ? Math.max(1, Math.ceil(page.total / PAGE_SIZE)) : 1;
  const resetPage = (change: () => void) => { change(); setOffset(0); };

  return (
    <div className="workspace-stack operations-workspace exceptions-workspace">
      <PageHeader
        eyebrow="OPERATIONS / INVESTIGATION"
        title="Exceptions & investigations"
        description="Investigate observed workflow discrepancies without changing financial history."
        actions={<StatusBadge tone="warning">CUSTOMER SCOPED</StatusBadge>}
      />

      {listError && <p role="alert" className="error-message ops-error">{listError}</p>}

      <section className="panel ops-filter-panel" aria-label="Queue filters">
        <div className="ops-panel-heading"><div><span className="ops-overline">QUEUE CONTROLS</span><h2>Filter investigations</h2><p>Filters are applied by the exceptions API.</p></div><ClipboardList size={19}/></div>
        <div className="ops-filter-grid">
          <label>Status<select value={status} onChange={event => resetPage(() => setStatus(event.target.value))}><option value="">All statuses</option>{Object.entries(STATUS_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Severity<select value={severity} onChange={event => resetPage(() => setSeverity(event.target.value))}><option value="">All severities</option>{SEVERITIES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
          <label>Exception type<select value={type} onChange={event => resetPage(() => setType(event.target.value))}><option value="">All types</option>{Object.entries(TYPE_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Source domain<select value={source} onChange={event => resetPage(() => setSource(event.target.value))}><option value="">All sources</option>{SOURCES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
          <label>Created on<input type="date" value={createdOn} onChange={event => resetPage(() => setCreatedOn(event.target.value))}/></label>
        </div>
      </section>

      <section className="panel ops-queue-panel">
        <div className="ops-panel-heading"><div><span className="ops-overline">OPERATIONAL CONTROL</span><h2>Exception queue</h2><p>Failed, delayed and reconciliation-break work items.</p></div><span className="ops-page-count">{page?.total ?? "—"} total</span></div>
        {!page && loading && <p role="status" className="ops-state-message">Loading exception records…</p>}
        {page && loading && <p role="status" className="ops-refreshing">Refreshing queue…</p>}
        {!loading && page?.items.length === 0 && <div className="ops-empty-state"><AlertTriangle size={23}/><h3>No matching exceptions</h3><p>There are no records for the current filter combination.</p></div>}
        {page && page.items.length > 0 && (
          <div className="ops-record-list">
            {page.items.map(row => (
              <button key={row.id} className={"ops-exception-row" + (selected?.id === row.id ? " is-selected" : "")}
                disabled={busy} aria-pressed={selected?.id === row.id} onClick={() => void open(row.id)}>
                <span className={"ops-severity-mark severity-" + row.severity} aria-hidden="true"/>
                <span className="ops-record-main"><strong>{row.title}</strong><code>{row.reference} · {row.source_domain}</code><small>{row.assigned_name || "Unassigned"} · {TYPE_LABELS[row.exception_type] || row.exception_type.replaceAll("_"," ")}</small></span>
                <span className="ops-record-amount"><StatusBadge tone={severityTone(row.severity)}>{row.severity}</StatusBadge><StatusBadge tone={statusTone(row.status)}>{STATUS_LABELS[row.status] || row.status}</StatusBadge></span>
              </button>
            ))}
          </div>
        )}
        {page && <div className="ops-pagination">
          <button className="button secondary" disabled={busy || loading || offset === 0} onClick={() => setOffset(Math.max(0,offset-PAGE_SIZE))}>Previous</button>
          <span>Page {Math.floor(offset/PAGE_SIZE)+1} of {pages} · {page.total} records</span>
          <button className="button secondary" disabled={busy || loading || offset+PAGE_SIZE>=page.total} onClick={() => setOffset(offset+PAGE_SIZE)}>Next</button>
        </div>}
      </section>

      {selected && (
        <section className="panel ops-detail-panel" aria-label="Exception detail">
          <div className="ops-detail-heading">
            <div><span className="ops-overline">CASE DETAIL</span><h2>{selected.title}</h2><code>{selected.reference}</code></div>
            <div className="ops-badge-stack"><StatusBadge tone={severityTone(selected.severity)}>{selected.severity}</StatusBadge><StatusBadge tone={statusTone(selected.status)}>{STATUS_LABELS[selected.status] || selected.status}</StatusBadge></div>
          </div>
          <p className="ops-detail-description">{selected.description || "No additional description was returned for this exception."}</p>
          {actionError && <p role="alert" className="error-message ops-error">{actionError}</p>}
          {notice && <p role="status" className="ops-success-note">{notice}</p>}

          <div className="ops-fact-grid">
            <div><span>Source reference</span><strong className="numeric">{selected.source_reference}</strong><small>{selected.source_domain}</small></div>
            <div><span>Created</span><strong>{new Date(selected.created_at).toLocaleString()}</strong><small>Last updated {new Date(selected.updated_at).toLocaleString()}</small></div>
            <div><span>Assigned operator</span><strong>{selected.assigned_name || "Unassigned"}</strong><small>{selected.assigned_user_id || "No assignee ID"}</small></div>
            {selected.resolution_summary && <div><span>Resolution summary</span><strong>{selected.resolution_summary}</strong></div>}
          </div>

          {assignable && (
            <section className="ops-action-section" aria-labelledby="assignment-heading">
              <div className="ops-subheading"><div><span className="ops-overline">OWNERSHIP</span><h3 id="assignment-heading">Assignment</h3></div><UserRound size={17}/></div>
              {assignees.state === "loading" && <p role="status" className="ops-muted">Loading eligible assignees…</p>}
              {assignees.state === "error" && <p role="alert" className="error-message">{assignees.message} <button className="button secondary" onClick={() => retryAssignees(value => value+1)}>Retry</button></p>}
              {assignees.state === "ready" && assignees.people.length === 0 && <p className="ops-muted">No eligible assignees were returned.</p>}
              {assignees.state === "ready" && assignees.people.length > 0 && <div className="ops-assignment-form">
                <label>Assign to<select value={assignee} disabled={busy} onChange={event => setAssignee(event.target.value)}><option value="">Select an eligible operator</option>{assignees.people.map(person => <option key={person.id} value={person.id}>{person.display_name}{person.id===selected.assigned_user_id ? " (current)" : ""}</option>)}</select></label>
                <button className="button secondary" disabled={busy || !assignee || assignee===selected.assigned_user_id} onClick={() => submitAssignment(selected)}>{selected.assigned_user_id ? "Reassign owner" : "Assign owner"}</button>
              </div>}
            </section>
          )}

          {assignable && (
            <section className="ops-action-section" aria-label="Exception actions">
              <div className="ops-subheading"><div><span className="ops-overline">CONTROLLED WORKFLOW</span><h3>Investigation actions</h3></div></div>
              <div className="ops-action-row">
                {selected.status === "open" && <button className="button primary" disabled={busy} onClick={() => void action(() => api.transitionException(selected.id,"investigating"))}>Start investigation</button>}
                {["open","investigating"].includes(selected.status) && <button className="button secondary" disabled={busy || !reason || reasonTooLong} onClick={() => void action(() => api.transitionException(selected.id,"awaiting_information",reason))}>Await information</button>}
                {selected.status === "awaiting_information" && <button className="button primary" disabled={busy} onClick={() => void action(() => api.transitionException(selected.id,"investigating"))}>Resume investigation</button>}
              </div>
              <label className="ops-note-label">Operational note or resolution summary<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={NOTE_MAX} aria-describedby="note-limits" placeholder="Record findings, next steps or a resolution summary…"/></label>
              <small id="note-limits" className="ops-character-count">{note.length}/{NOTE_MAX} characters. Transition/close reasons are limited to {REASON_MAX}.{reasonTooLong && <strong role="alert"> Shorten the text before using it as a transition reason.</strong>}</small>
              <div className="ops-action-row">
                {selected.status === "investigating" && <button className="button primary" disabled={busy || !reason} onClick={() => void action(() => api.resolveException(selected.id,reason))}>Resolve exception</button>}
                {selected.status === "resolved" && <button className="button primary" disabled={busy || !reason || reasonTooLong} onClick={() => void action(() => api.closeException(selected.id,reason))}>Close exception</button>}
                <button className="button secondary" disabled={busy || !reason} onClick={() => void action(() => api.noteException(selected.id,reason))}>Add note</button>
              </div>
            </section>
          )}

          <section className="ops-history-section">
            <div className="ops-subheading"><div><span className="ops-overline">APPEND-ONLY CONTEXT</span><h3>Investigation timeline</h3></div><span className="ops-page-count">{selected.events?.length ?? 0} event(s)</span></div>
            {selected.events?.length ? (
              <ol className="ops-timeline">
                {selected.events.map(event => (
                  <li key={event.id}><span className="ops-timeline-marker"><ClipboardList size={13}/></span><div><strong>{eventSummary(event)}</strong><small>{event.actor_name || "System"} · {new Date(event.occurred_at).toLocaleString()}</small>{event.note && <p>{event.note}</p>}</div></li>
                ))}
              </ol>
            ) : <p className="ops-muted">No investigation events were returned.</p>}
          </section>
        </section>
      )}
    </div>
  );
}
