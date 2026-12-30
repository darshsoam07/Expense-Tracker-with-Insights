import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRightLeft,
  ArrowUpRight,
  BookOpen,
  Landmark,
  Wallet,
} from "lucide-react";
import {
  api,
  type Account,
  type Posting,
  type Transfer,
  type TransferCommand,
} from "../api";
import { AccountHolds } from "./AccountHolds";
import { useAuth } from "../context/AuthContext";
import {
  ConfirmationDialog,
  PageHeader,
  StatusBadge,
} from "../components/ui";

function statusTone(status: string): "success" | "warning" | "neutral" {
  const value = status.toLowerCase();
  if (["active", "posted", "settled", "approved", "completed"].includes(value)) return "success";
  if (["failed", "rejected", "frozen", "restricted", "cancelled", "expired"].includes(value)) return "warning";
  return "neutral";
}

function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? "Date unavailable"
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function FinancialWorkspace({ section }: { section: string }) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, select] = useState("");
  const [detail, setDetail] = useState<Account | null>(null);
  const [postings, setPostings] = useState<Posting[]>([]);
  const [history, setHistory] = useState<Transfer[]>([]);
  const [offset, setOffset] = useState(0);
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const [command, setCommand] = useState<TransferCommand>({
    source_id: "",
    destination_id: "",
    currency: "INR",
    amount: "",
    description: "",
  });

  function edit(field: keyof TransferCommand, value: string) {
    setSubmitError("");
    attempt.current = null;
    setCommand((previous) => ({ ...previous, [field]: value }));
  }

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    async function load() {
      const list = await api.accounts();
      const accountId = selected || list[0]?.id;
      const accountDetail =
        section === "accounts" && selected ? await api.account(selected) : null;
      const activity =
        section === "ledger" && accountId
          ? await api.ledger(accountId, offset)
          : [];
      const transfers =
        section === "transfers" ? await api.transfers(offset) : [];
      if (current) {
        setDetail(accountDetail);
        setAccounts(list);
        setPostings(activity);
        setHistory(transfers);
      }
    }
    load()
      .catch((e: Error) => {
        if (current) setError(e.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [section, selected, offset, revision]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || command.source_id === command.destination_id) return;
    const payload = JSON.stringify(command);
    if (attempt.current?.payload !== payload)
      attempt.current = { payload, key: crypto.randomUUID() };
    pending.current = true;
    setSubmitError("");
    setBusy(true);
    try {
      const transfer = await api.createTransfer(command, attempt.current.key);
      if (transfer.status === "pending_approval") {
        toast.info("Funds reserved. Transfer awaits independent approval.");
      } else if (transfer.status === "posted") {
        toast.success("Internal transfer posted", { description: transfer.journal_reference });
      } else {
        toast.info("Transfer status: " + transfer.status);
      }
      attempt.current = null;
      setOpen(false);
      setCommand((previous) => ({ ...previous, amount: "", description: "" }));
      setOffset(0);
      refresh((previous) => previous + 1);
    } catch (e) {
      setSubmitError(
        e instanceof Error ? e.message : "Transfer could not be confirmed.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const activeAccounts = accounts.filter((account) => account.status === "active");
  const sourceOptions = activeAccounts.map((account) => (
    <option value={account.id} key={account.id}>
      {account.customer_name} · {account.reference}
    </option>
  ));

  const title = {
    accounts: "Accounts",
    ledger: "Ledger Explorer",
    transfers: "Internal transfers",
  }[section] ?? "Accounts";

  return (
    <div className={"workspace-stack financial-workspace financial-workspace-" + section}>
      <PageHeader
        eyebrow="FINANCIAL CORE / SANDBOX"
        title={title}
        description={
          section === "accounts"
            ? "Customer-scoped account balances, reservations and account activity."
            : section === "ledger"
              ? "Inspect immutable postings and account-level journal activity."
              : "Track internal transfer instructions and their recorded outcomes."
        }
        actions={
          section === "transfers" && user?.permissions.includes("transfers.create") ? (
            <button
              className="button primary"
              disabled={activeAccounts.length < 2}
              onClick={() => setOpen(true)}
            >
              <ArrowLeftRight size={15} />
              New internal transfer
            </button>
          ) : undefined
        }
      />

      <div className="financial-workspace-notice">
        <span className="financial-notice-icon"><Landmark size={16} /></span>
        <span>
          <strong>Sandbox · Synthetic INR funds</strong>
          <small>Customer-scoped records from LedgerOps APIs. No real-money movement.</small>
        </span>
        <span className="financial-notice-source">API BACKED</span>
      </div>

      {loading ? (
        <div className="panel financial-state-panel" role="status">
          <span className="financial-state-icon"><Wallet size={19} /></span>
          <span><strong>Loading financial records</strong><small>Retrieving the latest account and activity data.</small></span>
        </div>
      ) : error ? (
        <div className="panel financial-state-panel financial-state-error" role="alert">
          <span><strong>Financial records unavailable</strong><small>{error}</small></span>
          <button className="button secondary" onClick={() => refresh((value) => value + 1)}>Retry</button>
        </div>
      ) : (
        <>
          {section === "accounts" && (
            <>
              {detail && (
                <section className="panel financial-detail-panel">
                  <div className="financial-section-heading">
                    <div>
                      <span className="financial-overline">ACCOUNT PROFILE</span>
                      <h2>{detail.customer_name}</h2>
                      <code>{detail.reference}</code>
                    </div>
                    <div className="financial-detail-actions">
                      <StatusBadge tone={statusTone(detail.status)}>{detail.status}</StatusBadge>
                      <button className="button secondary" onClick={() => select("")}>Close detail</button>
                    </div>
                  </div>
                  <div className="account-balance-grid">
                    <div><span>Ledger balance</span><strong className="numeric">{detail.currency} {detail.ledger_balance}</strong><small>Posted balance</small></div>
                    <div><span>Held amount</span><strong className="numeric">{detail.currency} {detail.held_amount}</strong><small>Reserved funds</small></div>
                    <div><span>Available balance</span><strong className="numeric">{detail.currency} {detail.available_balance}</strong><small>Available to operate</small></div>
                  </div>
                  {user?.permissions.includes("holds.read") && (
                    <AccountHolds
                      account={detail}
                      user={user}
                      refresh={() => refresh((value) => value + 1)}
                    />
                  )}
                </section>
              )}

              <div className="financial-section-heading financial-list-heading">
                <div><span className="financial-overline">CUSTOMER ACCOUNTS</span><h2>Account directory</h2></div>
                <span className="financial-record-count">{accounts.length} account(s) returned</span>
              </div>

              {accounts.length ? (
                <div className="account-grid financial-account-grid">
                  {accounts.map((account) => (
                    <article className="panel account-detail financial-account-card" key={account.id}>
                      <div className="financial-account-card-top">
                        <span className="financial-account-icon"><Wallet size={18} /></span>
                        <StatusBadge tone={statusTone(account.status)}>{account.status}</StatusBadge>
                      </div>
                      <span className="financial-overline">CUSTOMER ACCOUNT</span>
                      <h3>{account.customer_name}</h3>
                      <code>{account.reference}</code>
                      <div className="financial-account-values">
                        <div><span>Ledger balance</span><strong className="numeric">{account.currency} {account.ledger_balance}</strong></div>
                        <div><span>Held amount</span><strong className="numeric">{account.currency} {account.held_amount}</strong></div>
                        <div className="financial-available-value"><span>Available balance</span><strong className="numeric">{account.currency} {account.available_balance}</strong></div>
                      </div>
                      <button className="button secondary financial-account-action" onClick={() => select(account.id)}>
                        View account <ArrowUpRight size={14} />
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="panel financial-empty-state">
                  <Wallet size={22} />
                  <h2>No accounts available</h2>
                  <p>No customer accounts are available to this authenticated user.</p>
                </div>
              )}
            </>
          )}

          {section === "ledger" && (
            accounts.length > 0 ? (
              <section className="panel financial-record-panel">
                <div className="financial-section-heading">
                  <div><span className="financial-overline">POSTED JOURNAL ACTIVITY</span><h2>Account ledger</h2></div>
                  <label className="financial-account-select">
                    <span>Account</span>
                    <select
                      value={selected || accounts[0].id}
                      onChange={(event) => {
                        select(event.target.value);
                        setOffset(0);
                      }}
                    >
                      {accounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.customer_name} · {account.reference}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {postings.length ? (
                  <div className="ledger-entry-list">
                    {postings.map((posting) => (
                      <article className="ledger-entry" key={posting.id}>
                        <span className={"ledger-direction " + (posting.direction.toLowerCase() === "debit" ? "is-debit" : "is-credit")}>
                          {posting.direction.toLowerCase() === "debit" ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                        </span>
                        <div className="ledger-entry-copy">
                          <strong>{posting.description}</strong>
                          <code>{posting.reference}</code>
                          <time>{displayDate(posting.posted_at)}</time>
                        </div>
                        <div className="ledger-entry-value">
                          <span>{posting.direction}</span>
                          <strong className="numeric">{posting.currency} {posting.amount}</strong>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="financial-empty-state financial-empty-inline">
                    <BookOpen size={21} />
                    <h3>No posted activity</h3>
                    <p>No journal postings were returned for this account on the current page.</p>
                  </div>
                )}
              </section>
            ) : (
              <div className="panel financial-empty-state"><BookOpen size={22} /><h2>No account ledger available</h2><p>An account must be available before its postings can be inspected.</p></div>
            )
          )}

          {section === "transfers" && (
            <section className="panel financial-record-panel">
              <div className="financial-section-heading">
                <div><span className="financial-overline">INTERNAL MONEY MOVEMENT</span><h2>Transfer history</h2></div>
                <span className="financial-record-count">{history.length} record(s) on this page</span>
              </div>
              {history.length ? (
                <div className="transfer-record-list">
                  {history.map((transfer) => {
                    const source = accounts.find((account) => account.id === transfer.source_id);
                    const destination = accounts.find((account) => account.id === transfer.destination_id);
                    return (
                      <article className="transfer-record" key={transfer.id}>
                        <span className="transfer-record-icon"><ArrowLeftRight size={17} /></span>
                        <div className="transfer-record-copy">
                          <strong>{transfer.journal_reference || "Transfer instruction"}</strong>
                          <code>{transfer.id}</code>
                          <small>{source?.reference || "Source account"} <ArrowRightLeft size={12} /> {destination?.reference || "Destination account"}</small>
                          <time>{displayDate(transfer.created_at)}</time>
                        </div>
                        <div className="transfer-record-result">
                          <strong className="numeric">{transfer.currency} {transfer.amount}</strong>
                          <StatusBadge tone={statusTone(transfer.status)}>{transfer.status}</StatusBadge>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="financial-empty-state financial-empty-inline">
                  <ArrowLeftRight size={21} />
                  <h3>No posted transfers on this page.</h3>
                  <p>Transfer instructions returned by the API will appear here.</p>
                  {user?.permissions.includes("transfers.create") && (
                    <button className="button primary" disabled={activeAccounts.length < 2} onClick={() => setOpen(true)}>
                      New internal transfer
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {section !== "accounts" && (
            <nav className="workspace-pagination" aria-label="Financial record pages">
              <button className="button secondary" disabled={!offset} onClick={() => setOffset(offset - 25)}>
                Previous
              </button>
              <span>Page {Math.floor(offset / 25) + 1}</span>
              <button
                className="button secondary"
                disabled={(section === "ledger" ? postings : history).length < 25}
                onClick={() => setOffset(offset + 25)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}

      <ConfirmationDialog
        open={open}
        close={() => {
          if (!pending.current) {
            setOpen(false);
            setSubmitError("");
          }
        }}
        title="Internal transfer"
      >
        <form onSubmit={submit} className="financial-transfer-form">
          {submitError && <p role="alert" className="error-message">{submitError}</p>}
          <div className="financial-transfer-intro">
            <span className="financial-account-icon"><ArrowLeftRight size={18} /></span>
            <p>Move simulated INR funds between active customer accounts. The backend validates authorization, balances and posting rules.</p>
          </div>
          <fieldset disabled={busy}>
            <label>
              Source account
              <select
                required
                value={command.source_id}
                onChange={(event) => edit("source_id", event.target.value)}
              >
                <option value="">Choose account</option>
                {sourceOptions}
              </select>
            </label>
            <label>
              Destination account
              <select
                required
                value={command.destination_id}
                onChange={(event) => edit("destination_id", event.target.value)}
              >
                <option value="">Choose account</option>
                {activeAccounts.filter((account) => account.id !== command.source_id).map((account) => (
                  <option value={account.id} key={account.id}>
                    {account.customer_name} · {account.reference}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount · INR
              <input
                required
                inputMode="decimal"
                pattern="(0|[1-9][0-9]{0,15})([.][0-9]{1,2})?"
                value={command.amount}
                onChange={(event) => edit("amount", event.target.value)}
              />
            </label>
            <label>
              Description
              <input
                maxLength={256}
                value={command.description}
                onChange={(event) => edit("description", event.target.value)}
              />
            </label>
            <div className="financial-transfer-form-footer">
              <span>Request protected by an idempotency key.</span>
              <button
                className="button primary"
                disabled={busy || !command.source_id || !command.destination_id || command.source_id === command.destination_id}
              >
                {busy ? "Posting…" : "Post internal transfer"}
              </button>
            </div>
          </fieldset>
        </form>
      </ConfirmationDialog>
    </div>
  );
}
