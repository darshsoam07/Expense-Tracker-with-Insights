import { useEffect, useState } from "react";
import { ArrowUpRight, Banknote, FileSpreadsheet, Layers, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { api, type SettlementKind, type SettlementRecord } from "../api";
import { useAuth } from "../context/AuthContext";
import { PageHeader, StatusBadge } from "../components/ui";

const sections: Record<SettlementKind,string> = {
  batches: "Settlement batches",
  statements: "Statements",
  "reconciliation-runs": "Reconciliation runs",
};

function statusTone(status: string): "success" | "warning" | "neutral" {
  if (["settled","completed","matched","reconciled"].includes(status)) return "success";
  if (["failed","rejected","mismatch","partially_settled"].includes(status)) return "warning";
  return "neutral";
}
function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "Date unavailable" : date.toLocaleString("en-IN", {day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
}
function fields(row: Record<string,unknown>) {
  return <dl className="ops-dynamic-fields">{Object.entries(row).filter(([,value]) => value !== null && typeof value !== "object")
    .map(([key,value]) => <div key={key}><dt>{key.replaceAll("_"," ")}</dt><dd className="numeric">{String(value)}</dd></div>)}</dl>;
}

export function SettlementWorkspace({initial}:{initial:SettlementKind}) {
  const {user} = useAuth();
  const write = user?.permissions.includes("payments.submit");
  const [kind,choose] = useState(initial);
  const [rows,setRows] = useState<SettlementRecord[]>([]);
  const [selected,select] = useState<SettlementRecord>();
  const [items,setItems] = useState<Record<string,unknown>[]>([]);
  const [customers,setCustomers] = useState<Map<string,string>>(new Map());
  const [customer,setCustomer] = useState("");
  const [file,setFile] = useState<File>();
  const [offset,page] = useState(0);
  const [itemOffset,itemPage] = useState(0);
  const [revision,refresh] = useState(0);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [itemLoading,setItemLoading] = useState(false);
  const [error,setError] = useState("");
  const [itemError,setItemError] = useState("");

  useEffect(() => {
    let live = true;
    if (write) {
      api.accounts().then(accounts => {
        if (!live) return;
        const choices = new Map<string,string>();
        accounts.forEach(account => {
          if (account.customer_id && account.membership_role !== "viewer") {
            choices.set(account.customer_id,account.customer_name);
          }
        });
        setCustomers(choices);
        setCustomer(choices.keys().next().value || "");
      }).catch(value => {if (live) setError((value as Error).message);});
    }
    return () => {live=false;};
  },[write]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setRows([]);
    setError("");
    api.settlementList(kind,offset)
      .then(records => {if(live) setRows(records);})
      .catch(value => {if(live) setError((value as Error).message);})
      .finally(() => {if(live) setLoading(false);});
    return () => {live=false;};
  },[kind,offset,revision]);

  useEffect(() => {
    let live = true;
    setItems([]);
    setItemError("");
    if (!selected) {
      setItemLoading(false);
      return () => {live=false;};
    }
    setItemLoading(true);
    api.settlementItems(kind,selected.id,itemOffset)
      .then(records => {if(live) setItems(records);})
      .catch(value => {if(live) setItemError((value as Error).message);})
      .finally(() => {if(live) setItemLoading(false);});
    return () => {live=false;};
  },[kind,selected,itemOffset]);

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("batch");
    let live = true;
    if(id) api.settlementBatch(id).then(record => {if(live) select(record);})
      .catch(value => {if(live) setError((value as Error).message);});
    return () => {live=false;};
  },[]);

  async function mutate(target:SettlementKind, action:()=>Promise<SettlementRecord>) {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      choose(target);
      page(0);
      itemPage(0);
      select(result);
      refresh(value => value+1);
    } catch(value) {
      setError((value as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="workspace-stack operations-workspace settlements-workspace">
      <PageHeader
        eyebrow="OPERATIONS / SETTLEMENT CONTROL"
        title={kind === "reconciliation-runs" ? "Reconciliation" : "Settlement management"}
        description="Inspect simulated settlement batches, imported statements and reconciliation outcomes."
        actions={<StatusBadge tone="warning">SIMULATED RAIL DATA</StatusBadge>}
      />

      <div className="ops-intro-strip">
        <span className="ops-intro-icon"><ShieldCheck size={17}/></span>
        <span><strong>Internal simulation only</strong><small>Statement imports and settlement processing do not connect to external banking rails.</small></span>
        <span className="ops-page-count">{rows.length} on this page</span>
      </div>

      <nav className="ops-view-tabs" aria-label="Settlement views">
        {(Object.keys(sections) as SettlementKind[]).map(value => (
          <button className={kind===value ? "is-active" : ""} key={value} disabled={busy} aria-pressed={kind===value}
            onClick={() => {choose(value);page(0);select(undefined);itemPage(0);setError("");setItemError("");}}>
            {value==="batches" ? <Layers size={15}/> : value==="statements" ? <FileSpreadsheet size={15}/> : <Banknote size={15}/>}
            {sections[value]}
          </button>
        ))}
      </nav>

      {error && <p role="alert" className="error-message ops-error">{error}</p>}

      {write && kind !== "reconciliation-runs" ? (
        <section className="panel ops-action-panel">
          <div className="ops-panel-heading"><div><span className="ops-overline">CONTROLLED ACTIONS</span><h2>{kind==="batches" ? "Create a settlement batch" : "Import a simulated statement"}</h2><p>Actions are submitted to existing settlement APIs and recorded in the workspace.</p></div><ShieldCheck size={19}/></div>
          <div className="ops-action-form">
            <label>Customer workspace<select value={customer} onChange={event => setCustomer(event.target.value)}>
              {[...customers].map(([id,name]) => <option key={id} value={id}>{name} · {id.slice(0,8)}</option>)}
            </select></label>
            {kind === "batches" ? (
              <button className="button primary" disabled={busy || !customer} onClick={() => void mutate(kind,() => api.makeBatch(customer))}>Create batch <ArrowUpRight size={14}/></button>
            ) : (
              <>
                <label>Simulated rail CSV<input type="file" accept=".csv,text/csv" onChange={event => setFile(event.target.files?.[0])}/></label>
                {file && <small className="ops-selected-file">{file.name}</small>}
                <button className="button primary" disabled={busy || !customer || !file} onClick={() => file && void mutate(kind,() => api.importStatement(customer,file))}>Import statement <ArrowUpRight size={14}/></button>
              </>
            )}
          </div>
        </section>
      ) : !write ? (
        <p className="ops-readonly-note"><ShieldCheck size={15}/> Read-only view. Your role does not include settlement processing permission.</p>
      ) : null}

      <section className="panel ops-queue-panel">
        <div className="ops-panel-heading"><div><span className="ops-overline">API RECORD REGISTER</span><h2>{sections[kind]}</h2><p>Latest records from the selected settlement service.</p></div><span className="ops-page-count">{rows.length} record(s)</span></div>
        {loading && <p role="status" className="ops-state-message">Loading {sections[kind].toLowerCase()}…</p>}
        {!loading && !error && rows.length === 0 && <div className="ops-empty-state"><FileSpreadsheet size={23}/><h3>No records on this page</h3><p>The selected service returned no records for this page.</p></div>}
        {!loading && rows.length > 0 && (
          <div className="ops-record-list">
            {rows.map(record => (
              <button key={record.id} className={"ops-settlement-row"+(selected?.id===record.id?" is-selected":"")} aria-pressed={selected?.id===record.id}
                disabled={busy} onClick={() => {select(record);itemPage(0);}}>
                <span className="ops-record-icon">{kind==="batches" ? <Layers size={16}/> : kind==="statements" ? <FileSpreadsheet size={16}/> : <Banknote size={16}/>}</span>
                <span className="ops-record-main"><strong>{record.filename || record.id}</strong><code>{record.id}</code><small>{displayDate(record.created_at)} · {record.item_count ?? record.row_count ?? "—"} item(s)</small></span>
                <span className="ops-record-amount">{record.total !== undefined && <strong className="numeric">{record.currency || "INR"} {record.total}</strong>}<StatusBadge tone={statusTone(record.status)}>{record.status.replaceAll("_"," ")}</StatusBadge></span>
              </button>
            ))}
          </div>
        )}
        <div className="ops-pagination">
          <button className="button secondary" disabled={busy || loading || !offset} onClick={() => page(Math.max(0,offset-25))}>Previous page</button>
          <span>Page {Math.floor(offset/25)+1}</span>
          <button className="button secondary" disabled={busy || loading || rows.length<25} onClick={() => page(offset+25)}>Next page</button>
        </div>
      </section>

      {selected && (
        <section className="panel ops-detail-panel" aria-label="Settlement record detail">
          <div className="ops-detail-heading"><div><span className="ops-overline">RECORD DETAIL</span><h2>{sections[kind]}</h2><code>{selected.id}</code></div><StatusBadge tone={statusTone(selected.status)}>{selected.status.replaceAll("_"," ")}</StatusBadge></div>
          {selected.replayed && <p role="status" className="ops-success-note">This statement was already imported. The existing import record has been opened.</p>}
          {fields({...selected})}

          {kind === "batches" && (
            <div className="ops-fact-grid">
              <div><span>Batch items</span><strong>{selected.item_count ?? "—"}</strong><small>API-reported count</small></div>
              <div><span>Settled items</span><strong>{selected.settled_count ?? "—"}</strong><small>API-reported count</small></div>
              <div><span>Failed items</span><strong>{selected.failed_count ?? "—"}</strong><small>API-reported count</small></div>
            </div>
          )}
          {kind === "reconciliation-runs" && (
            <div className="ops-fact-grid">
              <div><span>Matched records</span><strong>{selected.matched_count ?? "—"}</strong><small>API-reported count</small></div>
              <div><span>Exceptions</span><strong>{selected.exception_count ?? "—"}</strong><small>API-reported count</small></div>
              <div><span>Statement rows</span><strong>{selected.row_count ?? "—"}</strong><small>API-reported count</small></div>
            </div>
          )}

          <div className="ops-action-row">
            {write && kind==="batches" && selected.status!=="settled" &&
              <button className="button primary" disabled={busy} onClick={() => void mutate(kind,() => api.processBatch(selected.id))}>Process batch</button>}
            {write && kind==="statements" &&
              <button className="button primary" disabled={busy} onClick={() => void mutate("reconciliation-runs",() => api.reconcile(selected.id))}>Run reconciliation</button>}
          </div>

          <div className="ops-history-section">
            <div className="ops-subheading"><div><span className="ops-overline">RECORD BREAKDOWN</span><h3>Items & evidence</h3></div><span className="ops-page-count">{items.length} on this page</span></div>
            {itemLoading && <p role="status" className="ops-state-message">Loading record items…</p>}
            {itemError && <p role="alert" className="error-message">{itemError}</p>}
            {!itemLoading && !itemError && items.length===0 && <p className="ops-muted">No item records were returned for this page.</p>}
            {items.map((record,index) => (
              <article className="ops-item-card" key={String(record.id || record.payment_id || index)}>
                {fields(record)}
                <div className="ops-related-links">
                  {typeof record.payment_id==="string" && <Link to={"/console/payments?payment="+encodeURIComponent(record.payment_id)}>View payment <ArrowUpRight size={13}/></Link>}
                  {typeof (record.evidence as {internal?:{batch_id?:string}} | null)?.internal?.batch_id==="string" &&
                    <Link to={"/console/settlements?batch="+encodeURIComponent((record.evidence as {internal:{batch_id:string}}).internal.batch_id)}>View settlement batch <ArrowUpRight size={13}/></Link>}
                </div>
                {record.evidence!=null && <details className="ops-evidence"><summary>View matching evidence</summary><pre>{JSON.stringify(record.evidence,null,2)}</pre></details>}
              </article>
            ))}
            <div className="ops-pagination">
              <button className="button secondary" disabled={busy || itemLoading || !itemOffset} onClick={() => itemPage(Math.max(0,itemOffset-25))}>Previous items</button>
              <span>Page {Math.floor(itemOffset/25)+1}</span>
              <button className="button secondary" disabled={busy || itemLoading || items.length<25} onClick={() => itemPage(itemOffset+25)}>Next items</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
