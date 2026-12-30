import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { api } from "../api";
import type { Health } from "../model";
import { OverviewWorkspace } from "./OverviewWorkspace";

vi.mock("../api", () => ({
  api: {
    accounts: vi.fn(),
    transfers: vi.fn(),
    payments: vi.fn(),
    approvals: vi.fn(),
    settlementList: vi.fn(),
    exceptions: vi.fn(),
  },
}));

const health = {
  state: "Operational",
  checks: { database: "ok" },
  checked: "12:30",
  refresh: vi.fn(),
} as unknown as Health;

function renderOverview() {
  return render(<MemoryRouter><OverviewWorkspace health={health} /></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.accounts).mockResolvedValue([{
    id: "acc-1", reference: "OPS-001", customer_name: "Treasury Operating",
    customer_id: "customer-1", membership_role: "owner", currency: "INR",
    status: "active", ledger_balance: "1250000.00", held_amount: "25000.00",
    available_balance: "1225000.00",
  }]);
  vi.mocked(api.transfers).mockResolvedValue([{
    id: "transfer-1", source_id: "acc-1", destination_id: "acc-2",
    amount: "25000.00", currency: "INR", journal_reference: "JRN-0001",
    created_at: "2026-12-30T10:00:00Z", status: "posted",
  }]);
  vi.mocked(api.payments).mockResolvedValue([]);
  vi.mocked(api.approvals).mockResolvedValue([{
    id: "approval-1", maker: "user-1", maker_name: "Operator One",
    source_id: "acc-1", destination_id: "external", amount: "1200.00",
    currency: "INR", status: "pending", required_count: 1, hold_status: "active",
  }]);
  vi.mocked(api.settlementList).mockResolvedValue([]);
  vi.mocked(api.exceptions).mockResolvedValue({items: [], total: 0, limit: 25, offset: 0});
});

describe("API-backed operations overview", () => {
  it("renders API-backed account balances without floating-point conversion", async () => {
    renderOverview();
    expect(await screen.findByText("Treasury Operating")).toBeTruthy();
    expect(screen.getByText("INR 12,25,000.00")).toBeTruthy();
    expect(screen.getByText("JRN-0001")).toBeTruthy();
    expect(screen.getByText("Operator One")).toBeTruthy();
  });

  it("formats large INR balances with Indian digit grouping and exact decimals", async () => {
    vi.mocked(api.accounts).mockResolvedValueOnce([{
      id: "acc-large", reference: "OPS-LARGE", customer_name: "Reserve Account",
      customer_id: "customer-1", membership_role: "owner", currency: "INR",
      status: "active", ledger_balance: "12345678.90", held_amount: "0.00",
      available_balance: "12345678.90",
    }]);
    renderOverview();
    expect(await screen.findByText("INR 1,23,45,678.90")).toBeTruthy();
  });

  it("keeps failed resources unavailable instead of showing a zero count", async () => {
    vi.mocked(api.accounts).mockRejectedValueOnce(new Error("network unavailable"));
    renderOverview();
    await waitFor(() => expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0));
    expect(screen.getByText(/This resource could not be loaded/)).toBeTruthy();
    expect(screen.queryByText("Treasury Operating")).toBeNull();
  });

  it("refreshes the overview resources on request", async () => {
    renderOverview();
    await screen.findByText("Treasury Operating");
    fireEvent.click(screen.getByRole("button", {name: /Refresh/}));
    await waitFor(() => expect(api.accounts).toHaveBeenCalledTimes(2));
  });

  it("shows the real API readiness state separately from financial resources", async () => {
    renderOverview();
    expect(await screen.findByText("Application readiness")).toBeTruthy();
    expect(screen.getByText("Operational")).toBeTruthy();
    expect(screen.getByText(/Live FastAPI readiness endpoint/)).toBeTruthy();
  });
});
