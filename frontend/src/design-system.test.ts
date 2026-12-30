import { describe, expect, it } from "vitest";
import designTokens from "../../design-system/ledgerops/tokens.css?raw";
import designUtilities from "./design-system.css?raw";

describe("LedgerOps design foundation", () => {
  it("defines the four semantic typography roles", () => {
    expect(designTokens).toContain("--lo-type-display:");
    expect(designTokens).toContain("--lo-type-heading:");
    expect(designTokens).toContain("--lo-type-body:");
    expect(designTokens).toContain("--lo-type-support:");
    expect(designUtilities).toContain(".lo-type-display");
    expect(designUtilities).toContain(".lo-type-heading");
    expect(designUtilities).toContain(".lo-type-body");
    expect(designUtilities).toContain(".lo-type-support");
  });

  it("defines the 8-point spacing rhythm with a compact 4px half-step", () => {
    expect(designTokens).toMatch(/--lo-grid-unit:\s*8px;/);
    expect(designTokens).toMatch(/--lo-space-1:\s*4px;/);
    expect(designTokens).toMatch(/--lo-space-2:\s*8px;/);
    expect(designTokens).toMatch(/--lo-space-3:\s*16px;/);
    expect(designTokens).toMatch(/--lo-space-8:\s*96px;/);
  });

  it("provides foundation, glass and opaque foreground surface tiers", () => {
    expect(designTokens).toContain("--lo-layer-foundation:");
    expect(designTokens).toContain("--lo-layer-glass:");
    expect(designTokens).toContain("--lo-layer-foreground:");
    expect(designUtilities).toContain(".lo-surface-foundation");
    expect(designUtilities).toContain(".lo-glass-surface");
    expect(designUtilities).toContain(".lo-foreground-surface");
    expect(designUtilities).toContain("backdrop-filter: blur(var(--lo-glass-blur))");
    expect(designUtilities).toContain("@supports not (backdrop-filter: blur(1px))");
  });

  it("provides ambient-light variants and reduced-motion behavior", () => {
    expect(designTokens).toContain("--lo-ambient-emerald:");
    expect(designTokens).toContain("--lo-ambient-champagne:");
    expect(designUtilities).toContain(".lo-atmosphere {");
    expect(designUtilities).toContain(".lo-atmosphere--dark {");
    expect(designUtilities).toContain("@media (prefers-reduced-motion: reduce)");
    expect(designUtilities).toContain("scroll-behavior: auto !important");
  });

  it("provides shared motion timings without requiring an animation dependency", () => {
    expect(designTokens).toContain("--lo-motion-fast:");
    expect(designTokens).toContain("--lo-motion-base:");
    expect(designTokens).toContain("--lo-motion-reveal:");
    expect(designUtilities).toContain(".lo-motion-interactive");
  });
});
