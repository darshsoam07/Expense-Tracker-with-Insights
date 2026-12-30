import { beforeEach, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { App } from "./App";
import { api, type Account, type Approval, type ExceptionEvent, type ExceptionPage, type ExceptionRecord, type Payment, type Posting, type SettlementRecord } from "./api";
import workspaceStyles from "./index.css?raw";
import { balancesFor, initialEntries } from "./model";

const mockOperator = {
  id: "usr_op_1",
  email: "operator@ledgerops.local",
  display_name: "Alice Operator",
  roles: ["operator"],
  permissions: ["transfers.create", "accounts.read"],
};

function setupFetchMock(options?: {
  authenticated?: boolean;
  healthOk?: boolean;
}) {
  const { authenticated = true, healthOk = true } = options || {};

  return vi
    .fn()
    .mockImplementation(
      async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = typeof url === "string" ? url : url.toString();
        const method = init?.method?.toUpperCase() || "GET";

        if (urlStr.includes("/health/ready")) {
          if (!healthOk) {
            return {
              ok: false,
              status: 503,
              json: async () => ({ status: "unavailable" }),
            };
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ status: "ready", checks: { database: "ok" } }),
          };
        }

        if (urlStr.includes("/api/v1/auth/csrf")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ csrf_token: "test-csrf-token-123" }),
          };
        }

        if (urlStr.includes("/api/v1/me")) {
          if (!authenticated) {
            return {
              ok: false,
              status: 401,
              json: async () => ({
                error: {
                  code: "not_authenticated",
                  message: "Not authenticated",
                },
              }),
            };
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({
              user: mockOperator,
              csrf_token: "test-csrf-token-123",
            }),
          };
        }

        if (urlStr.includes("/api/v1/auth/login") && method === "POST") {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              user: mockOperator,
              csrf_token: "test-csrf-token-123",
            }),
          };
        }

        if (urlStr.includes("/api/v1/auth/logout") && method === "POST") {
          return {
            ok: true,
            status: 204,
          };
        }

        if (urlStr.includes("/api/v1/accounts"))
          return {
            ok: true,
            json: async () =>
              ["First", "Second"].map((id) => ({
                id,
                reference: id,
                status: "active",
                currency: "INR",
                customer_name: id,
                ledger_balance: "5.00",
                available_balance: "5.00",
              })),
          };
        if (urlStr.includes("/api/v1/transfers"))
          return {
            ok: true,
            json: async () =>
              method === "POST" ? { journal_reference: "J-123" } : [],
          };

        return {
          ok: true,
          status: 200,
          json: async () => ({}),
        };
      },
    );
}

beforeEach(() => {
  window.history.replaceState({}, "", "/console");
  vi.stubGlobal(
    "fetch",
    setupFetchMock({ authenticated: true, healthOk: true }),
  );
});

test("balanced postings preserve combined funds in both directions", () => {
  const opening = balancesFor(initialEntries);
  const updated = balancesFor([
    ...initialEntries,
    { ...initialEntries[0], amount: 999, source: 1 },
  ]);
  expect(updated[0]).toBe(opening[0] + 999);
  expect(updated[1]).toBe(opening[1] - 999);
  expect(updated[0] + updated[1]).toBe(12500000);
});

test("anonymous state renders console sign-in form", async () => {
  vi.stubGlobal("fetch", setupFetchMock({ authenticated: false }));
  render(<App />);

  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Console sign in" }),
    ).toBeTruthy();
  });
  expect(screen.getByLabelText(/Email address/i)).toBeTruthy();
  expect(screen.getByLabelText(/Password/i)).toBeTruthy();
  expect(screen.getByRole("button", { name: /Sign in/i })).toBeTruthy();
});

test("successful login transitions to workspace overview", async () => {
  vi.stubGlobal("fetch", setupFetchMock({ authenticated: false }));
  render(<App />);

  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Console sign in" }),
    ).toBeTruthy();
  });

  fireEvent.change(screen.getByLabelText(/Email address/i), {
    target: { value: "operator@ledgerops.local" },
  });
  fireEvent.change(screen.getByLabelText(/Password/i), {
    target: { value: "secure-password-123" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

  await waitFor(() => {
    expect(screen.getByText("Workspace overview")).toBeTruthy();
  });
  expect(screen.getByText("AO")).toBeTruthy(); // Initials for Alice Operator
});

test("logout clears session and returns to login form", async () => {
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText("Workspace overview")).toBeTruthy();
  });

  const signOutBtn = screen.getByRole("button", { name: "Sign out" });
  fireEvent.click(signOutBtn);

  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Console sign in" }),
    ).toBeTruthy();
  });
});

test("ambiguous transfer retry preserves decimal body, CSRF and idempotency key", async () => {
  window.history.replaceState({}, "", "/console/transfers");
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "New internal transfer" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Source account"), {
    target: { value: "First" },
  });
  fireEvent.change(dialog.getByLabelText("Destination account"), {
    target: { value: "Second" },
  });
  fireEvent.change(dialog.getByLabelText(/Amount.*INR/), {
    target: { value: "1.20" },
  });
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Connection lost"));
  fireEvent.click(dialog.getByRole("button", { name: "Post internal transfer" }));
  expect((await dialog.findByRole("alert")).textContent).toBe("Connection lost");
  expect((dialog.getByLabelText(/Amount.*INR/) as HTMLInputElement).value).toBe("1.20");
  fireEvent.click(
    dialog.getByRole("button", { name: "Post internal transfer" }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const requests = vi
    .mocked(fetch)
    .mock.calls.filter(
      ([path, options]) =>
        path === "/api/v1/transfers" && options?.method === "POST",
    );
  expect(requests).toHaveLength(2);
  const [call, retry] = requests;
  expect(retry[1]?.body).toBe(call[1]?.body);
  expect(new Headers(retry[1]?.headers).get("Idempotency-Key")).toBe(
    new Headers(call[1]?.headers).get("Idempotency-Key"),
  );
  expect(JSON.parse(String(call?.[1]?.body)).amount).toBe("1.20");
  const headers = new Headers(call?.[1]?.headers);
  expect(headers.get("Idempotency-Key")).toBeTruthy();
  expect(headers.get("X-CSRF-Token")).toBe("test-csrf-token-123");
});

test("transfer history has an empty state and settings displays operator profile", async () => {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("link", { name: "Internal Transfers" }),
  );
  expect(
    await screen.findByText("No posted transfers on this page."),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Settings" }));
  await waitFor(() => {
    expect(screen.getByText("Active operator profile")).toBeTruthy();
  });
  const settingsSection = screen
    .getByRole("heading", { name: "Active operator profile" })
    .closest("section")!;
  expect(within(settingsSection).getByText("Alice Operator")).toBeTruthy();
  expect(
    within(settingsSection).getByText("operator@ledgerops.local"),
  ).toBeTruthy();
  expect(within(settingsSection).getByText("operator")).toBeTruthy();
});

test("unavailable health is rendered with retry button", async () => {
  window.history.replaceState({}, "", "/console/health");
  vi.stubGlobal(
    "fetch",
    setupFetchMock({ authenticated: true, healthOk: false }),
  );
  render(<App />);

  await waitFor(() => {
    expect(screen.getByText("Service unavailable")).toBeTruthy();
  });
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});

test("a pending transfer survives Escape and announces rejection inside the dialog", async () => {
  window.history.replaceState({}, "", "/console/transfers");
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "New internal transfer" }));
  const element = screen.getByRole("dialog");
  const dialog = within(element);
  fireEvent.change(dialog.getByLabelText("Source account"), { target: { value: "First" } });
  fireEvent.change(dialog.getByLabelText("Destination account"), { target: { value: "Second" } });
  fireEvent.change(dialog.getByLabelText(/Amount.*INR/), { target: { value: "9.00" } });
  let finish!: (value: Response) => void;
  vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>((resolve) => { finish = resolve; }));
  fireEvent.click(dialog.getByRole("button", { name: "Post internal transfer" }));
  await dialog.findByText(/Posting/);
  const cancel = new Event("cancel", { bubbles: false, cancelable: true });
  fireEvent(element, cancel);
  expect(cancel.defaultPrevented).toBe(true);
  expect(screen.getByRole("dialog")).toBe(element);
  finish(new Response(JSON.stringify({ error: { code: "insufficient_funds", message: "Insufficient funds" } }), {status: 409}));
  expect((await dialog.findByRole("alert")).textContent).toBe("Insufficient funds");
  expect(dialog.getByRole("button", { name: "Post internal transfer" })).toBeTruthy();
});

test("ledger preserves long narration and displays decimal text in financial typography", async () => {
  const style = document.createElement("style");
  // JSDOM cannot resolve Vite's stylesheet imports; these component rules are local.
  style.textContent = workspaceStyles.replace(/^@import.*$/gm, "");
  document.head.append(style);
  const description = "A".repeat(255);
  const ledger = vi.spyOn(api, "ledger").mockResolvedValue([{
    id: "posting", reference: "journal", posted_at: "2026-11-19T00:00:00Z",
    description, direction: "debit", currency: "INR", amount: "1.20",
  }]);
  try {
    window.history.replaceState({}, "", "/console/ledger");
    render(<App />);
    const amount = await screen.findByText("INR 1.20");
    expect(getComputedStyle(amount).fontVariantNumeric).toBe("tabular-nums");
    expect(getComputedStyle(amount.closest("section")!).overflowWrap).toBe("anywhere");
    expect(amount.closest("article")?.textContent).toContain(description);
  } finally {
    style.remove();
    ledger.mockRestore();
  }
});


test("accounts workspace shows API balances and opens the customer-scoped account profile", async () => {
  const account: Account = {
    id: "acc-treasury", reference: "OPS-TREASURY-01",
    customer_name: "Treasury Operating", customer_id: "customer-1",
    membership_role: "owner", currency: "INR", status: "active",
    ledger_balance: "1250000.00", held_amount: "25000.00",
    available_balance: "1225000.00",
  };
  const list = vi.spyOn(api, "accounts").mockResolvedValue([account]);
  const detail = vi.spyOn(api, "account").mockResolvedValue(account);
  try {
    window.history.replaceState({}, "", "/console/accounts");
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Account directory" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Treasury Operating" })).toBeTruthy();
    expect(screen.getByText("INR 1250000.00")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /View account/ }));
    await waitFor(() => expect(detail).toHaveBeenCalledWith("acc-treasury"));
    expect(screen.getByText("Available to operate")).toBeTruthy();
    expect(screen.getByText("INR 1225000.00")).toBeTruthy();
  } finally { list.mockRestore(); detail.mockRestore(); }
});

test("ledger workspace renders account-scoped postings with exact decimal text", async () => {
  const account: Account = {
    id: "acc-ledger", reference: "OPS-LEDGER-01",
    customer_name: "Ledger Operating", customer_id: "customer-1",
    membership_role: "owner", currency: "INR", status: "active",
    ledger_balance: "10.00", held_amount: "0.00", available_balance: "10.00",
  };
  const posting: Posting = {
    id: "posting-1", reference: "JRN-000042",
    posted_at: "2026-12-30T10:30:00Z",
    description: "Treasury reserve movement", direction: "debit",
    amount: "1.20", currency: "INR",
  };
  const list = vi.spyOn(api, "accounts").mockResolvedValue([account]);
  const ledger = vi.spyOn(api, "ledger").mockResolvedValue([posting]);
  try {
    window.history.replaceState({}, "", "/console/ledger");
    render(<App />);
    expect(await screen.findByText("Treasury reserve movement")).toBeTruthy();
    expect(screen.getByText("JRN-000042")).toBeTruthy();
    expect(screen.getByText("INR 1.20")).toBeTruthy();
    expect(ledger).toHaveBeenCalledWith("acc-ledger", 0);
  } finally { list.mockRestore(); ledger.mockRestore(); }
});

test("Payment Hub shows an API payment and opens its instruction detail", async () => {
  const payment: Payment = {
    id: "payment-001", customer_id: "customer-1", source_id: "acc-1",
    actor_id: "usr_op_1", customer_reference: "INV-2026-0042",
    beneficiary_name: "Cedar Supplies", destination_reference: "BEN-0091",
    amount: "1500.25", currency: "INR", rail: "SIMULATED_INR",
    status: "pending_approval", hold_id: "hold-001", approval_id: "approval-001",
    approval_status: "pending", provider_reference: "SIM-RAIL-0001",
    created_at: "2026-12-30T10:00:00Z", updated_at: "2026-12-30T10:01:00Z",
    events: [{
      id: "event-001", kind: "reserved", actor: "usr_op_1",
      occurred_at: "2026-12-30T10:00:00Z", provider_reference: null,
      detail: "Funds reserved pending review", correlation_id: null,
    }],
  };
  const rows = vi.spyOn(api, "payments").mockResolvedValue([payment]);
  const detail = vi.spyOn(api, "payment").mockResolvedValue(payment);
  try {
    window.history.replaceState({}, "", "/console/payments");
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /Cedar Supplies/ }));
    await waitFor(() => expect(detail).toHaveBeenCalledWith("payment-001"));
    expect(screen.getByRole("heading", { name: "Instruction detail" })).toBeTruthy();
    expect(screen.getByText("SIMULATED INR")).toBeTruthy();
    expect(screen.getByText("Funds reserved pending review")).toBeTruthy();
  } finally { rows.mockRestore(); detail.mockRestore(); }
});


test("approvals workspace shows maker identity and blocks the maker from self-approval", async () => {
  const approval: Approval = {
    id: "approval-self-001",
    maker: "usr_op_1",
    maker_name: "Alice Operator",
    source_id: "acc-source-001",
    destination_id: "acc-destination-001",
    amount: "2500.00",
    currency: "INR",
    status: "pending_approval",
    required_count: 1,
    hold_status: "active",
    decisions: [],
  };
  const list = vi.spyOn(api, "approvals").mockResolvedValue([approval]);
  const detail = vi.spyOn(api, "approval").mockResolvedValue(approval);
  try {
    window.history.replaceState({}, "", "/console/approvals");
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /Alice Operator/ }));
    await waitFor(() => expect(detail).toHaveBeenCalledWith("approval-self-001"));
    expect(screen.getByRole("heading", { name: "Decision record" })).toBeTruthy();
    expect(screen.getByText("Another eligible reviewer must decide this request. You are its maker.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve request" })).toBeNull();
  } finally {
    list.mockRestore();
    detail.mockRestore();
  }
});

test("exceptions workspace displays API severity, status and investigation timeline", async () => {
  const event: ExceptionEvent = {
    id: "exception-event-001",
    kind: "created",
    actor_name: "Operations Service",
    occurred_at: "2026-12-30T11:00:00Z",
    note: "Imported statement amount does not match the internal record.",
    previous_status: null,
    next_status: "open",
  };
  const record: ExceptionRecord = {
    id: "exception-001",
    reference: "EXC-RECON-001",
    customer_id: "customer-1",
    exception_type: "amount_mismatch",
    severity: "critical",
    status: "investigating",
    source_domain: "reconciliation",
    source_reference: "STMT-ROW-018",
    title: "Statement amount mismatch",
    description: "The imported amount differs from the internal settlement record.",
    assigned_user_id: null,
    assigned_name: null,
    resolution_summary: null,
    created_at: "2026-12-30T11:00:00Z",
    updated_at: "2026-12-30T11:10:00Z",
    events: [event],
  };
  const page: ExceptionPage = { items: [record], total: 1, limit: 25, offset: 0 };
  const list = vi.spyOn(api, "exceptions").mockResolvedValue(page);
  const detail = vi.spyOn(api, "exception").mockResolvedValue(record);
  try {
    window.history.replaceState({}, "", "/console/exceptions");
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /Statement amount mismatch/ }));
    await waitFor(() => expect(detail).toHaveBeenCalledWith("exception-001"));
    expect(screen.getByRole("heading", { name: "Statement amount mismatch" })).toBeTruthy();
    const detailPanel = screen.getByRole("region", { name: "Exception detail" });
    expect(within(detailPanel).getByText("critical", { exact: true })).toBeTruthy();
    expect(within(detailPanel).getByText("Investigating", { exact: true })).toBeTruthy();
    expect(within(detailPanel).getByText("Imported statement amount does not match the internal record.")).toBeTruthy();
  } finally {
    list.mockRestore();
    detail.mockRestore();
  }
});

test("settlement workspace separates batch detail and item evidence", async () => {
  const batch: SettlementRecord = {
    id: "batch-2026-001",
    customer_id: "customer-1",
    status: "processed",
    created_at: "2026-12-30T12:00:00Z",
    currency: "INR",
    total: "15750.00",
    item_count: 3,
    settled_count: 2,
    failed_count: 1,
  };
  const list = vi.spyOn(api, "settlementList").mockResolvedValue([batch]);
  const items = vi.spyOn(api, "settlementItems").mockResolvedValue([{
    id: "batch-item-001",
    payment_id: "payment-001",
    status: "settled",
    amount: "15000.00",
    evidence: { internal: { batch_id: "batch-2026-001" } },
  }]);
  try {
    window.history.replaceState({}, "", "/console/settlements");
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /batch-2026-001/ }));
    await waitFor(() => expect(items).toHaveBeenCalledWith("batches", "batch-2026-001", 0));
    expect(screen.getByRole("heading", { name: "Items & evidence" })).toBeTruthy();
    expect(screen.getByText("15750.00")).toBeTruthy();
    expect(screen.getByRole("link", { name: /View payment/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /View settlement batch/ })).toBeTruthy();
  } finally {
    list.mockRestore();
    items.mockRestore();
  }
});

test("reconciliation workspace displays only API-reported matched and exception counts", async () => {
  const run: SettlementRecord = {
    id: "reconciliation-2026-001",
    customer_id: "customer-1",
    status: "completed",
    created_at: "2026-12-30T13:00:00Z",
    matched_count: 4,
    exception_count: 1,
    row_count: 5,
  };
  const list = vi.spyOn(api, "settlementList").mockResolvedValue([run]);
  const items = vi.spyOn(api, "settlementItems").mockResolvedValue([]);
  try {
    window.history.replaceState({}, "", "/console/reconciliation");
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /reconciliation-2026-001/ }));
    expect(await screen.findByText("Matched records")).toBeTruthy();
    const metrics = screen.getByText("Matched records").closest(".ops-fact-grid")!;
    expect(within(metrics).getByText("4", { exact: true })).toBeTruthy();
    expect(within(metrics).getByText("Exceptions")).toBeTruthy();
    expect(within(metrics).getByText("1", { exact: true })).toBeTruthy();
    expect(within(metrics).getByText("Statement rows")).toBeTruthy();
    expect(within(metrics).getByText("5", { exact: true })).toBeTruthy();
  } finally {
    list.mockRestore();
    items.mockRestore();
  }
});
