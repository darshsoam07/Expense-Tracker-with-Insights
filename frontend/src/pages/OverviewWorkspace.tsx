import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Banknote, BookOpen,
  Building2, CircleAlert, ClipboardCheck, RefreshCw, ShieldCheck, Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  api, type Account, type Approval, type ExceptionRecord, type ExceptionPage,
  type Payment, type SettlementRecord, type Transfer,
} from "../api";
import { PageHeader, StatusBadge } from "../components/ui";
import type { Health } from "../model";

interface Resource<T> { items: T[]; error: string; }
interface OverviewData {
  accounts: Resource<Account>;
  transfers: Resource<Transfer>;
  payments: Resource<Payment>;
  approvals: Resource<Approval>;
  settlements: Resource<SettlementRecord>;
  exceptions: Resource<ExceptionRecord> & { total: number };
  loadedAt: string;
}

async function loadList<T>(request: () => Promise<T[]>): Promise<Resource<T>> {
  try {
    const value: unknown = await request();
    return Array.isArray(value)
      ? { items: value as T[], error: "" }
      : { items: [], error: "The service returned an unexpected response." };
  } catch {
    return { items: [], error: "This resource could not be loaded." };
  }
}

async function loadExceptions(): Promise<Resource<ExceptionRecord> & { total: number }> {
  try {
    const value: ExceptionPage = await api.exceptions(0);
    if (!value || !Array.isArray(value.items)) {
      return { items: [], total: 0, error: "The service returned an unexpected response." };
    }
    return {
      items: value.items,
      total: Number.isFinite(value.total) ? value.total : value.items.length,
      error: "",
    };
  } catch {
    return { items: [], total: 0, error: "This resource could not be loaded." };
  }
}

function formatMoney(amount: string, currency: string): string {
  const value = String(amount ?? "—");
  if (value === "—") return value;
  const [wholePart = "0", fraction] = value.split(".");
  const negative = wholePart.startsWith("-");
  const digits = negative ? wholePart.slice(1) : wholePart;
  const lastThree = digits.slice(-3);
  const leading = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = leading ? leading + "," + lastThree : lastThree;
  return currency + " " + (negative ? "-" : "") + grouped +
    (fraction !== undefined ? "." + fraction : "");
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? "Date unavailable"
    : date.toLocaleString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit",
      });
}

function statusTone(status: string): "success" | "warning" | "neutral" {
  const normalized = status.toLowerCase();
  if (["active", "approved", "posted", "settled", "resolved", "completed", "processed"].includes(normalized)) return "success";
  if (["failed", "rejected", "critical", "expired", "blocked"].includes(normalized)) return "warning";
  return "neutral";
}

function ResourceMessage({ loading, error, empty }: { loading: boolean; error: string; empty: boolean }) {
  if (loading) return <p className="resource-message" role="status">Loading resource…</p>;
  if (error) return <p className="resource-message resource-message-muted" role="status">Unavailable · {error}</p>;
  if (empty) return <p className="resource-message resource-message-muted">No records returned by this service.</p>;
  return null;
}

function MetricTile({
  icon: Icon, label, value, detail, href, unavailable,
}: {
  icon: LucideIcon; label: string; value: string; detail: string; href: string; unavailable?: boolean;
}) {
  return (
    <Link to={href} className="overview-metric">
      <span className="overview-metric-icon"><Icon size={18} /></span>
      <span className="overview-metric-label">{label}</span>
      <strong>{unavailable ? "—" : value}</strong>
      <small>{unavailable ? "Unavailable" : detail}</small>
      <ArrowUpRight className="overview-metric-arrow" size={15} />
    </Link>
  );
}

type OperationRow = {
  kind: string; reference: string; amount: string; currency: string;
  status: string; createdAt: string;
};

function OperationsTable({ operations }: { operations: OperationRow[] }) {
  return (
    <div className="table-scroll overview-table-scroll">
      <table className="overview-table">
        <thead><tr><th>Operation</th><th>Reference</th><th>Amount</th><th>Status</th><th>Updated</th></tr></thead>
        <tbody>
          {operations.map((item, index) => (
            <tr key={item.kind + "-" + item.reference + "-" + index}>
              <td><span className="overview-operation-kind">{item.kind === "Payment" ? <Banknote size={14} /> : <ArrowDownRight size={14} />}{item.kind}</span></td>
              <td className="numeric">{item.reference}</td>
              <td className="numeric overview-amount">{formatMoney(item.amount, item.currency)}</td>
              <td><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></td>
              <td>{formatDate(item.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OverviewWorkspace({ health }: { health: Health }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    void Promise.all([
      loadList<Account>(() => api.accounts()),
      loadList<Transfer>(() => api.transfers(0)),
      loadList<Payment>(() => api.payments(0)),
      loadList<Approval>(() => api.approvals(0)),
      loadList<SettlementRecord>(() => api.settlementList("batches", 0)),
      loadExceptions(),
    ]).then(([accounts, transfers, payments, approvals, settlements, exceptions]) => {
      if (!current) return;
      setData({
        accounts, transfers, payments, approvals, settlements, exceptions,
        loadedAt: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      });
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [revision]);

  const operations: OperationRow[] = data ? [
    ...data.transfers.items.map(item => ({
      kind: "Transfer", reference: item.journal_reference || item.id,
      amount: item.amount, currency: item.currency, status: item.status, createdAt: item.created_at,
    })),
    ...data.payments.items.map(item => ({
      kind: "Payment", reference: item.customer_reference || item.provider_reference || item.id,
      amount: item.amount, currency: item.currency, status: item.status, createdAt: item.created_at,
    })),
  ].sort((a, b) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf()).slice(0, 6) : [];

  const resourceLoading = loading || !data;
  const exceptionsUnavailable = Boolean(data?.exceptions.error);
  const accountsUnavailable = Boolean(data?.accounts.error);
  const transfersUnavailable = Boolean(data?.transfers.error);
  const paymentsUnavailable = Boolean(data?.payments.error);
  const exceptionCount = data?.exceptions.total ?? 0;

  return (
    <div className="overview-workspace">
      <PageHeader
        eyebrow="OPERATIONS / SANDBOX"
        title="Workspace overview"
        description="An API-backed view of customer accounts and financial operations."
        actions={
          <div className="header-actions">
            <span className="overview-updated">Updated {data?.loadedAt ?? "—"}</span>
            <button className="button secondary" onClick={() => setRevision(value => value + 1)} disabled={loading}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Link className="button primary" to="/console/transfers"><ArrowRight size={15} /> New transfer</Link>
          </div>
        }
      />

      <div className="overview-sandbox-banner">
        <span className="overview-sandbox-mark"><ShieldCheck size={16} /></span>
        <span><strong>Sandbox workspace</strong><small>Customer-scoped synthetic accounts · No real money movement</small></span>
        <span className="overview-sandbox-state"><i /> API-backed</span>
      </div>

      <section className="overview-metrics" aria-label="Financial operations summary">
        <MetricTile icon={Wallet} label="Customer accounts" value={String(data?.accounts.items.length ?? 0)} detail="Returned by accounts API" href="/console/accounts" unavailable={accountsUnavailable || resourceLoading} />
        <MetricTile icon={ArrowDownRight} label="Recent transfers" value={String(data?.transfers.items.length ?? 0)} detail="Latest API page" href="/console/transfers" unavailable={transfersUnavailable || resourceLoading} />
        <MetricTile icon={Banknote} label="Payment instructions" value={String(data?.payments.items.length ?? 0)} detail="Latest API page" href="/console/payments" unavailable={paymentsUnavailable || resourceLoading} />
        <MetricTile icon={CircleAlert} label="Exceptions" value={String(exceptionCount)} detail="Total reported by API" href="/console/exceptions" unavailable={exceptionsUnavailable || resourceLoading} />
      </section>

      <section className="overview-panel-grid overview-panel-grid-primary">
        <article className="panel overview-panel">
          <div className="overview-panel-heading">
            <div><span className="overview-eyebrow">CUSTOMER ACCOUNTS</span><h2>Available balances</h2></div>
            <Link to="/console/accounts" aria-label="View all accounts">View all <ArrowUpRight size={14} /></Link>
          </div>
          <ResourceMessage loading={resourceLoading} error={data?.accounts.error ?? ""} empty={!data?.accounts.items.length} />
          {!resourceLoading && !data?.accounts.error && data?.accounts.items.length ? (
            <div className="overview-account-list">
              {data.accounts.items.slice(0, 5).map(account => (
                <Link to="/console/accounts" className="overview-account-row" key={account.id}>
                  <span className="overview-account-icon"><Building2 size={17} /></span>
                  <span className="overview-account-name"><strong>{account.customer_name || "Customer account"}</strong><small>{account.reference}</small></span>
                  <span className="overview-account-balance"><strong>{formatMoney(account.available_balance, account.currency)}</strong><small>Available balance</small></span>
                  <StatusBadge tone={statusTone(account.status)}>{account.status}</StatusBadge>
                </Link>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel overview-panel">
          <div className="overview-panel-heading">
            <div><span className="overview-eyebrow">LATEST API RECORDS</span><h2>Recent operations</h2></div>
            <Link to="/console/payments" aria-label="View payment operations">Explore <ArrowUpRight size={14} /></Link>
          </div>
          <ResourceMessage loading={resourceLoading} error={transfersUnavailable || paymentsUnavailable ? "One or more operation resources could not be loaded." : ""} empty={!operations.length} />
          {!resourceLoading && operations.length > 0 ? <OperationsTable operations={operations} /> : null}
        </article>
      </section>

      <section className="overview-panel-grid overview-panel-grid-secondary">
        <article className="panel overview-panel">
          <div className="overview-panel-heading">
            <div><span className="overview-eyebrow">MAKER / CHECKER</span><h2>Review & approvals</h2></div>
            <Link to="/console/approvals" aria-label="Open approvals">Open queue <ArrowUpRight size={14} /></Link>
          </div>
          <ResourceMessage loading={resourceLoading} error={data?.approvals.error ?? ""} empty={!data?.approvals.items.length} />
          {!resourceLoading && !data?.approvals.error && data?.approvals.items.length ? (
            <div className="overview-compact-list">
              {data.approvals.items.slice(0, 4).map(item => (
                <Link className="overview-compact-row" to="/console/approvals" key={item.id}>
                  <span className="overview-list-icon"><ClipboardCheck size={16} /></span>
                  <span><strong>{item.maker_name || "Transfer review"}</strong><small>{item.id.slice(0, 14)} · {item.required_count} reviewer(s)</small></span>
                  <span className="overview-row-end"><b>{formatMoney(item.amount, item.currency)}</b><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></span>
                </Link>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel overview-panel">
          <div className="overview-panel-heading">
            <div><span className="overview-eyebrow">OPERATIONAL CONTROL</span><h2>Exceptions queue</h2></div>
            <Link to="/console/exceptions" aria-label="Open exceptions">Investigate <ArrowUpRight size={14} /></Link>
          </div>
          <ResourceMessage loading={resourceLoading} error={data?.exceptions.error ?? ""} empty={!data?.exceptions.items.length} />
          {!resourceLoading && !data?.exceptions.error && data?.exceptions.items.length ? (
            <div className="overview-compact-list">
              {data.exceptions.items.slice(0, 4).map(item => (
                <Link className="overview-compact-row" to="/console/exceptions" key={item.id}>
                  <span className="overview-list-icon overview-list-icon-alert"><CircleAlert size={16} /></span>
                  <span><strong>{item.title}</strong><small>{item.reference} · {item.severity}</small></span>
                  <span className="overview-row-end"><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></span>
                </Link>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel overview-panel">
          <div className="overview-panel-heading">
            <div><span className="overview-eyebrow">BATCH PROCESSING</span><h2>Settlement batches</h2></div>
            <Link to="/console/settlements" aria-label="Open settlements">View batches <ArrowUpRight size={14} /></Link>
          </div>
          <ResourceMessage loading={resourceLoading} error={data?.settlements.error ?? ""} empty={!data?.settlements.items.length} />
          {!resourceLoading && !data?.settlements.error && data?.settlements.items.length ? (
            <div className="overview-compact-list">
              {data.settlements.items.slice(0, 4).map(item => (
                <Link className="overview-compact-row" to="/console/settlements" key={item.id}>
                  <span className="overview-list-icon"><BookOpen size={16} /></span>
                  <span><strong>{item.id.slice(0, 18)}</strong><small>{formatDate(item.created_at)} · {item.item_count === undefined ? "Item count unavailable" : item.item_count + " item(s)"}</small></span>
                  <span className="overview-row-end"><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></span>
                </Link>
              ))}
            </div>
          ) : null}
        </article>
      </section>

      <section className="overview-health-strip">
        <div className="overview-health-icon"><Activity size={18} /></div>
        <div className="overview-health-copy"><strong>Application readiness</strong><small>Live FastAPI readiness endpoint · Last checked {health.checked || "not yet checked"}</small></div>
        <StatusBadge tone={health.state === "Operational" ? "success" : health.state === "Checking" ? "neutral" : "warning"}>{health.state}</StatusBadge>
        <button className="button secondary" onClick={health.refresh} disabled={health.state === "Checking"}><RefreshCw size={14} /> Check</button>
        <Link to="/console/health" className="overview-health-link">Service details <ArrowUpRight size={14} /></Link>
      </section>
      <p className="overview-provenance">Summary values come from the latest API pages, not a historical aggregate. Missing resources are shown as unavailable; no unconfigured telemetry is represented as zero.</p>
    </div>
  );
}
