# LedgerOps frontend

React, TypeScript, Vite and Tailwind power two experiences: the public website at / and the operations workspace at /console.

## Run and verify

From this worktree's root, in PowerShell:

~~~powershell
npm ci --prefix frontend
npm run dev --prefix frontend -- --host 127.0.0.1
npm run typecheck --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
~~~

Vite proxies /health to FastAPI on port 8000. VITE_API_BASE_URL can target a configured API directly, provided its CORS policy permits the browser origin.

## Demo boundaries

Accounts, transfers, journal entries and charts share a synthetic, browser-memory dataset. Data resets when the console is reloaded or left. There is no durable financial posting. The transfer dialog, copy key, replay detection, filtered CSV export and reset confirmation work within this dataset.

All navigation destinations have real URLs. Pending backend workflows display unavailable states. Users & Access explains the authentication requirement. The Operator/Auditor setting previews UI permissions only. It cannot authorize API requests.

The readiness indicator and Service Health page call the real FastAPI health endpoint. Metrics without an instrumentation source remain unavailable.

For layout stress testing, append ?data=worst to a console route during development. It supplies long account identifiers, an unbroken settlement description and very large safe-integer balances through the normal data boundary. This fixture is excluded from production behavior.

## Component verification

Vitest and Testing Library cover both transfer directions, preservation of the combined balance, transfer creation across navigation, replay detection, filtered empty states, auditor controls, and health failures with retry feedback. The API response is stubbed in component tests. Browser verification uses the real local readiness route.

The approved palette is in ../design-system/ledgerops/tokens.css. Its documentation is maintained alongside the implementation.


## Design foundation

The shared design tokens live in \`../design-system/ledgerops/tokens.css\`. The four semantic type roles, 8px spacing rhythm, surface-depth tokens, ambient-light colors and motion timings are documented in \`../design-system/ledgerops/MASTER.md\`.

The opt-in utility layer is imported by \`src/index.css\` from \`src/design-system.css\`. It provides typography utilities, the foundation/glass/foreground surface tiers, restrained ambient backgrounds and reduced-motion overrides. Existing pages do not change until they opt into these classes.

GSAP and ScrollTrigger are intentionally deferred to the public-website motion PR so the dependency is introduced with actual scroll choreography rather than added unused to the foundation.


## Public website motion

The public product website uses GSAP and ScrollTrigger for hero choreography, progressive section reveals and restrained decorative motion. These effects are scoped to the public experience and disabled under \`prefers-reduced-motion: reduce\`. The authenticated console does not use scroll-driven animation.

The hero's dashboard preview is an illustrative synthetic-data composition, not a live balance or operational feed. The public website describes implemented LedgerOps functionality while retaining the simulated-banking boundary.


## Banking operations console

The authenticated console uses the shared Institutional Luxury foundation with a forest-green navigation shell, warm workspace canvas, opaque high-clarity data surfaces and responsive operational layouts. The overview requests accounts, transfers, payment instructions, approvals, settlement batches and exceptions from existing API endpoints independently. Failed resources are shown as unavailable rather than silently rendered as zero.

The overview is a read-only aggregation of existing API resources. It introduces no new endpoint, does not alter financial workflows, and does not fabricate missing telemetry. Account balances are rendered from API currency and decimal strings without JavaScript floating-point conversion.


## Financial workspace UI refresh

Accounts, Ledger Explorer, Internal Transfers, and Payment Hub use the shared Institutional Luxury workspace styles. Their data, forms, permissions, safe-retry behavior, API commands, and status transitions remain driven by the existing typed API and backend. Account and ledger amounts retain the API's currency and exact decimal string. Payment instructions and external rail outcomes remain explicitly simulated.


## Operations workbench refresh

Review & Approvals, Exceptions, Settlements and Reconciliation use the Institutional Luxury operations-workspace presentation. Their existing typed API calls, reviewer independence, decision reasons, exception assignment/state transitions, customer-scoped settlement controls, CSV import and reconciliation actions remain unchanged. Lists and details distinguish loading, unavailable and empty states. Counts and amounts are shown only when returned by their respective APIs.
