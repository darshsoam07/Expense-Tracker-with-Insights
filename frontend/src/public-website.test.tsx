import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PublicWebsite } from "./PublicWebsite";

function renderWebsite() {
  return render(
    <MemoryRouter>
      <PublicWebsite />
    </MemoryRouter>,
  );
}

describe("LedgerOps public website", () => {
  it("presents the product as a banking operations platform", () => {
    renderWebsite();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Financial integrity\.\s*Operational control\./,
      }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: /Explore the console/ })).toBeTruthy();
  });

  it("describes the implemented financial and operational capabilities", () => {
    renderWebsite();
    for (const title of [
      "Double-entry ledger",
      "Accounts & reservations",
      "Maker-checker approvals",
      "Payment orchestration",
      "Settlement & reconciliation",
      "Exceptions & investigations",
    ]) {
      expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    }
  });

  it("states the synthetic-data boundary in the hero and footer", () => {
    renderWebsite();
    expect(screen.getByText(/Synthetic customers\. Simulated funds\./)).toBeTruthy();
    expect(screen.getByText(/No real banking rails/)).toBeTruthy();
    expect(screen.getByText(/All displayed values are illustrative synthetic data/)).toBeTruthy();
  });

  it("uses the implemented architecture and security controls", () => {
    renderWebsite();
    expect(screen.getByText("React + TypeScript")).toBeTruthy();
    expect(screen.getByText("FastAPI")).toBeTruthy();
    expect(screen.getByText("PostgreSQL 17")).toBeTruthy();
    expect(screen.getByText(/Argon2id password hashing/)).toBeTruthy();
    expect(screen.getByText(/Permission checks and customer-membership enforcement/)).toBeTruthy();
  });

  it("opens and closes the mobile navigation accessibly", () => {
    renderWebsite();
    const open = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(open);
    expect(screen.getByRole("button", { name: "Close navigation" }).getAttribute("aria-expanded")).toBe("true");
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Platform" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    expect(screen.getByRole("button", { name: "Open navigation" }).getAttribute("aria-expanded")).toBe("false");
  });
});
