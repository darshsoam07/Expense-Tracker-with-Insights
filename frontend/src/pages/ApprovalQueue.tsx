import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ClipboardCheck, ShieldCheck, UserRound } from "lucide-react";
import { api, type Approval } from "../api";
import { useAuth } from "../context/AuthContext";
import { PageHeader, StatusBadge } from "../components/ui";

function approvalTone(status: string): "success" | "warning" | "neutral" {
  if (["approved", "posted", "completed"].includes(status)) return "success";
  if (["rejected", "expired", "cancelled"].includes(status)) return "warning";
  return "neutral";
}

export function ApprovalQueue() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Approval[]>();
  const [selected, select] = useState<Approval>();
  const [offset, page] = useState(0);
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setRows(undefined);
    setError("");
    api.approvals(offset)
      .then(items => { if (current) setRows(items); })
      .catch(e => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [offset, revision]);

  async function open(id: string) {
    setBusy(true);
    setError("");
    setReason("");
    try {
      select(await api.approval(id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function decide(choice: "approve" | "reject") {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      select(await api.decide(selected.id, choice, reason.trim()));
      setReason("");
    } catch (e) {
      setError((e as Error).message);
      try {
        select(await api.approval(selected.id));
      } catch {
        select(undefined);
      }
    } finally {
      setBusy(false);
      refresh(value => value + 1);
    }
  }

  const own = selected?.maker === user?.id;
  const voted = selected?.decisions?.some(decision => decision.actor === user?.id);

  return (
    <div className="workspace-stack operations-workspace approvals-workspace">
      <PageHeader
        eyebrow="OPERATIONS / GOVERNANCE"
        title="Review & approvals"
        description="Review reserved transfer requests and record independent maker-checker decisions."
        actions={<StatusBadge tone="warning">SANDBOX CONTROL</StatusBadge>}
      />

      <div className="ops-intro-strip">
        <span className="ops-intro-icon"><ShieldCheck size={17} /></span>
        <span><strong>Independent review required</strong><small>Initiators cannot approve their own requests. Decisions require a recorded reason.</small></span>
      </div>

      {error && <p role="alert" className="error-message ops-error">{error}</p>}

      <section className="panel ops-queue-panel">
        <div className="ops-panel-heading">
          <div><span className="ops-overline">MAKER / CHECKER</span><h2>Approval queue</h2><p>Requests returned by the approvals API.</p></div>
          <span className="ops-page-count">{rows?.length ?? "—"} on this page</span>
        </div>

        {!rows && !error && <p role="status" className="ops-state-message">Loading approval requests…</p>}
        {rows?.length === 0 && <div className="ops-empty-state"><ClipboardCheck size={23}/><h3>No pending approvals</h3><p>No approval requests were returned on this page.</p></div>}

        {rows && rows.length > 0 && (
          <div className="ops-record-list">
            {rows.map(row => (
              <button
                key={row.id}
                className={"ops-approval-row" + (selected?.id === row.id ? " is-selected" : "")}
                disabled={busy}
                aria-pressed={selected?.id === row.id}
                onClick={() => void open(row.id)}
              >
                <span className="ops-record-icon"><UserRound size={17}/></span>
                <span className="ops-record-main"><strong>{row.maker_name}</strong><code>{row.id}</code><small>Maker · {row.required_count} required reviewer(s)</small></span>
                <span className="ops-record-amount"><strong className="numeric">{row.currency} {row.amount}</strong><StatusBadge tone={approvalTone(row.status)}>{row.status.replaceAll("_"," ")}</StatusBadge></span>
                <span className="ops-row-chevron" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        )}

        <div className="ops-pagination">
          <button className="button secondary" disabled={busy || offset === 0} onClick={() => page(offset - 25)}>Previous page</button>
          <span>Page {Math.floor(offset / 25) + 1}</span>
          <button className="button secondary" disabled={busy || rows?.length !== 25} onClick={() => page(offset + 25)}>Next page</button>
        </div>
      </section>

      {selected && (
        <section className="panel ops-detail-panel" aria-label="Approval detail">
          <div className="ops-detail-heading">
            <div><span className="ops-overline">TRANSFER REVIEW</span><h2>Decision record</h2><code>{selected.id}</code></div>
            <StatusBadge tone={approvalTone(selected.status)}>{selected.status.replaceAll("_"," ")}</StatusBadge>
          </div>

          <div className="ops-fact-grid">
            <div><span>Initiated by</span><strong>{selected.maker_name}</strong><small>Maker identity</small></div>
            <div><span>Transfer amount</span><strong className="numeric">{selected.currency} {selected.amount}</strong><small>Requested amount</small></div>
            <div><span>Source account</span><strong className="numeric">{selected.source_id}</strong><small>Debit side</small></div>
            <div><span>Destination account</span><strong className="numeric">{selected.destination_id}</strong><small>Credit side</small></div>
            <div><span>Reservation</span><strong>{selected.hold_status.replaceAll("_"," ")}</strong><small>Funds hold state</small></div>
            <div><span>Review policy</span><strong>{selected.required_count} reviewer(s)</strong><small>Required approvals</small></div>
          </div>

          <div className="ops-history-section">
            <div className="ops-subheading"><div><span className="ops-overline">DECISION HISTORY</span><h3>Recorded reviews</h3></div><span className="ops-page-count">{selected.decisions?.length ?? 0} decision(s)</span></div>
            {selected.decisions?.length ? (
              <ol className="ops-timeline">
                {selected.decisions.map((decision, index) => (
                  <li key={decision.actor + "-" + index}>
                    <span className="ops-timeline-marker"><ClipboardCheck size={13}/></span>
                    <div><strong>{decision.decision.replaceAll("_"," ")}</strong><small>{decision.actor} · {new Date(decision.decided_at).toLocaleString()}</small><p>{decision.reason}</p></div>
                  </li>
                ))}
              </ol>
            ) : <p className="ops-muted">No reviewer decisions have been recorded.</p>}
          </div>

          {selected.status === "pending_approval" && (
            own ? (
              <p className="ops-policy-note" role="status"><ShieldCheck size={16}/> Another eligible reviewer must decide this request. You are its maker.</p>
            ) : voted ? (
              <p className="ops-policy-note" role="status"><ShieldCheck size={16}/> Your decision has already been recorded for this request.</p>
            ) : user?.permissions.includes("approvals.decide") ? (
              <div className="ops-decision-panel">
                <div><span className="ops-overline">INDEPENDENT REVIEW</span><h3>Record a decision</h3><p>Provide the reason that will be attached to this approval decision.</p></div>
                <fieldset disabled={busy} className="ops-decision-form">
                  <label>Decision reason<textarea maxLength={256} value={reason} onChange={event => setReason(event.target.value)} placeholder="Document the review rationale…" /></label>
                  <small>{reason.length}/256 characters · A reason is required for both outcomes.</small>
                  <div className="ops-decision-actions">
                    <button className="button secondary" disabled={!reason.trim()} onClick={() => void decide("reject")}><ArrowDownLeft size={15}/> Reject request</button>
                    <button className="button primary" disabled={!reason.trim()} onClick={() => void decide("approve")}><ArrowUpRight size={15}/> Approve request</button>
                  </div>
                </fieldset>
              </div>
            ) : <p className="ops-muted">Your current role does not include approval decision permission.</p>
          )}
        </section>
      )}
    </div>
  );
}
