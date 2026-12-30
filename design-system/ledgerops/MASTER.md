# LedgerOps — Institutional Luxury Design System

This document is the implementation contract for LedgerOps' public product website and banking operations console. It complements the product blueprint and must be updated alongside the CSS tokens when the visual system changes.

## Brand and palette

**Institutional Luxury** combines private-banking refinement with precise enterprise operations software. The interface should feel premium, mature, calm, credible and editorial.

| Token | Value | Purpose |
|---|---|---|
| \`--lo-canvas\` | \`#F3F1EB\` | Warm application canvas |
| \`--lo-forest\` | \`#111B18\` | Sidebar and deep editorial surfaces |
| \`--lo-emerald\` | \`#244F43\` | Primary action and financial emphasis |
| \`--lo-champagne\` | \`#B89A6A\` | Small premium accents and chart markers |
| \`--lo-card\` | \`#FFFFFF\` | Opaque content surfaces |
| \`--lo-border\` | \`#E6E1D7\` | Hairline boundaries |
| \`--lo-text\` | \`#18211D\` | Primary text |
| \`--lo-muted\` | \`#747D76\` | Large/decorative secondary labels |
| \`--lo-secondary-text\` | \`#59645D\` | Supporting text |
| \`--lo-success\` | \`#34775C\` | Successful state |
| \`--lo-warning\` | \`#B77B36\` | Attention state |
| \`--lo-critical\` | \`#B84F4B\` | Failure state |

Champagne is decorative and must never be the only carrier of information. Maintain WCAG AA contrast for ordinary text and visible focus states. Do not introduce competing accent palettes, neon effects, or cyberpunk styling.

## Four-role typography scale

Manrope remains the interface and heading family. IBM Plex Mono is reserved for money, transaction/account identifiers, timestamps and technical metadata. Financial values use tabular numerals.

| Role | Token | Value | Intended use |
|---|---|---:|---|
| Display | \`--lo-type-display\` | \`clamp(3.5rem, 6vw, 5rem)\` | Public hero and major campaign statement |
| Heading | \`--lo-type-heading\` | \`clamp(2rem, 3.2vw, 2.5rem)\` | Section and page headings |
| Body | \`--lo-type-body\` | \`1rem\` | Primary reading content |
| Supporting | \`--lo-type-support\` | \`0.8125rem\` | Labels, secondary information and metadata |

Line-height is role-specific through \`--lo-leading-*\` tokens. Use the four semantic utilities—\`.lo-type-display\`, \`.lo-type-heading\`, \`.lo-type-body\`, and \`.lo-type-support\`—rather than inventing another arbitrary type size. Dense tables may use compact component-specific styling, but essential financial data must remain comfortably readable.

## 8-point layout rhythm

The primary unit is \`--lo-grid-unit: 8px\`. The spacing scale is \`0, 4, 8, 16, 24, 32, 48, 64, 96px\`; the 4px half-step is for compact metadata and optical alignment, not general section spacing.

Use \`--lo-space-*\` tokens for component padding, layout gaps and section separation. Public content has a 1240px maximum width. Console gutters scale from 36px to 18px. The desktop sidebar is 248px, with a 78px compact rail. Cards generally use 14–18px radii; buttons and inputs remain tighter.

## Three-tier surface architecture

Surfaces follow a deliberate depth order. These classes are opt-in primitives; they do not change existing pages until a component applies them.

| Tier | Utility | Responsibility |
|---|---|---|
| 1 — Foundation | \`.lo-surface-foundation\` | Establishes stacking context and the base canvas |
| 2 — Glass | \`.lo-glass-surface\` | Selective translucent panel with controlled blur, border and shadow |
| 3 — Foreground | \`.lo-foreground-surface\` | Opaque, high-clarity surface for actions and financial information |

Glass is for selected hero/product-preview surfaces and contextual panels—not every card or table. Account balances, transaction details, forms, approval actions and dense operational tables should use opaque foreground surfaces. Provide a readable near-opaque fallback when backdrop filters are unsupported.

## Ambient lighting

\`.lo-atmosphere\` adds low-contrast emerald and champagne radial lighting over the established canvas. \`.lo-atmosphere--dark\` provides a restrained version for deep editorial sections. Lighting is static in the foundation layer; any later animation must be subtle, isolated to the public website, and must not compete with financial information.

## Motion and accessibility contract

Motion tokens are \`--lo-motion-fast\` (160ms), \`--lo-motion-base\` (220ms), and \`--lo-motion-reveal\` (600ms), with \`--lo-motion-ease\` shared by CSS transitions and GSAP timelines. \`.lo-motion-interactive\` is an opt-in micro-interaction utility.

- Console interactions are immediate and restrained; never delay transaction or approval feedback.
- Scroll choreography belongs on the public product website, not dense banking workflows.
- GSAP and ScrollTrigger are used by the public-site motion layer only. Their timelines are scoped to the public experience; the authenticated console does not use scroll-driven animation.
- Scroll reveals must be progressive enhancements: content remains visible when JavaScript or animation initialization is unavailable.
- Public-site GSAP timelines must use \`gsap.matchMedia()\` with an explicit `prefers-reduced-motion: no-preference` branch.
- Respect \`prefers-reduced-motion\`: disable smooth scrolling, animation and transition effects.
- Animate transform and opacity where motion is justified. Do not animate financial values in a way that implies a change to the underlying data.

## Shared components and behavior

Shared components include AppShell, Sidebar, Topbar, PageHeader, MetricCard, StatusBadge, DataTable, FilterBar, TransactionRow, ActivityTimeline, ChartPanel, EmptyState, LoadingState, ErrorState and ConfirmationDialog.

Every destination has its own URL under \`/console\`. Unsupported workflows display an unavailable state with no invented records. Authentication-dependent administration explains its access requirement. The backend remains the authority for identity, authorization and financial state.

## Data provenance

Financial displays must use the currency and values returned by the relevant API or explicitly labelled synthetic fixture. API readiness comes from the existing FastAPI endpoint and reports the latest check time. Latency, utilization, queue depth and other absent metrics remain unavailable rather than being represented as zero.

## Foundation acceptance

- All four typography roles and the 8px spacing rhythm are available as documented CSS tokens.
- The three surface tiers and both ambient-light variants are opt-in CSS utilities.
- Unsupported glass blur has a legible fallback.
- Reduced-motion preferences override smooth scrolling and motion effects.
- Tests protect the presence of the design tokens and utility contracts.
- The public website and console retain their current behavior until later UI implementation PRs adopt these primitives.


## Banking operations console refresh

- The shell uses persistent forest navigation, warm canvas, page context, explicit Sandbox state and live API readiness.
- Financial and operational records use opaque high-contrast surfaces. Glass is not applied to dense tables, balances, forms or decisions.
- The overview reads existing account, transfer, payment, approval, settlement and exception endpoints independently. Each resource distinguishes loading, empty and unavailable states.
- Balance strings remain decimal strings; the presentation layer does not aggregate monetary values using binary floating-point.
- Existing workflows retain their API commands, authorization checks, confirmation behavior and status semantics.
- Responsive navigation and tables preserve keyboard access and horizontal overflow rather than clipping financial values.


## Financial workspace refinement

- Accounts use customer-scoped summaries and an explicit account-detail view. Hold actions remain permission- and membership-aware through the existing AccountHolds component.
- Ledger Explorer keeps account selection and paginated API postings, with debit/credit direction and exact decimal presentation.
- Internal Transfers retains form validation, source/destination exclusion, request payload hashing and idempotency-key reuse on ambiguous retries.
- Payment Hub retains maker identity, browser-storage retry recovery, permission-aware creation/submission/cancellation, and simulated-rail status language.
- All four workspaces use opaque data surfaces, clear loading/error/empty states, responsive layouts and reduced-motion-safe CSS. No financial calculations or API behavior are moved into the presentation layer.


## Operations workbench refinement

- Approvals present maker identity, reservation state, reviewer requirements, prior decisions and an independent reason-required decision panel. Existing self-approval and prior-vote guards remain authoritative.
- Exceptions use API-backed severity/status/type/source/date filters, case details, eligible-assignee loading, controlled workflow actions, notes and an investigation timeline. Existing permission and transition checks are preserved.
- Settlement batches, imported statements and reconciliation runs share a clear tabbed register/detail pattern. Existing customer selection, settlement generation, CSV import, batch processing and reconciliation endpoints are retained.
- API-provided totals, item counts, matched counts and exception counts are displayed as returned. The UI does not derive synthetic totals or reconcile values locally.
- Loading, error, empty and read-only states are distinct. Responsive layouts and reduced-motion support apply across the operations workbench.
