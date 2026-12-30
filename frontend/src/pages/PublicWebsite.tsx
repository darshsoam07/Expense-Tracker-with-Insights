import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  CircleDot,
  Fingerprint,
  GitBranch,
  Landmark,
  Layers,
  LockKeyhole,
  Menu,
  Network,
  Scale,
  Server,
  ShieldCheck,
  Workflow,
  X,
} from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Brand, StatusBadge } from "../components/ui";

const capabilities = [
  {
    number: "01",
    icon: Scale,
    title: "Double-entry ledger",
    description:
      "Balanced journal postings, immutable posted entries and precise INR accounting.",
    detail: "Financial core",
    href: "/console/ledger",
  },
  {
    number: "02",
    icon: Banknote,
    title: "Accounts & reservations",
    description:
      "Customer-scoped accounts, ledger and available balances, with concurrency-safe holds.",
    detail: "Account controls",
    href: "/console/accounts",
  },
  {
    number: "03",
    icon: Workflow,
    title: "Maker-checker approvals",
    description:
      "Independent review, policy-driven decisions and hold-backed pending transfers.",
    detail: "Operational governance",
    href: "/console/approvals",
  },
  {
    number: "04",
    icon: ArrowDownRight,
    title: "Payment orchestration",
    description:
      "Idempotent payment instructions and a deterministic simulated payment rail.",
    detail: "Payment lifecycle",
    href: "/console/payments",
  },
  {
    number: "05",
    icon: GitBranch,
    title: "Settlement & reconciliation",
    description:
      "Settlement batches, statement imports, exact matching and auditable discrepancy handling.",
    detail: "Financial control",
    href: "/console/settlements",
  },
  {
    number: "06",
    icon: Activity,
    title: "Exceptions & investigations",
    description:
      "Customer-scoped operational work items with assignment, notes and sequence-ordered history.",
    detail: "Operations workbench",
    href: "/console/exceptions",
  },
];

const workflow = [
  ["01", "Initiate", "Create an authorized transfer or payment instruction."],
  ["02", "Validate & reserve", "Check policy, funds, ownership and available balance."],
  ["03", "Review", "Apply independent maker-checker decisions where required."],
  ["04", "Submit", "Send the instruction to the deterministic simulated rail."],
  ["05", "Settle", "Process settlement batches and corresponding ledger postings."],
  ["06", "Reconcile", "Compare statement records and classify discrepancies."],
  ["07", "Investigate", "Route operational exceptions into an auditable work queue."],
];

function DashboardPreview() {
  return (
    <div className="site-preview-stack" aria-label="Illustrative LedgerOps console preview">
      <div className="preview-orbit preview-orbit-one" aria-hidden="true" />
      <div className="preview-orbit preview-orbit-two" aria-hidden="true" />
      <div className="site-preview-window lo-glass-surface">
        <div className="site-preview-sidebar">
          <div className="preview-brand-mark"><Layers size={17} /></div>
          <span className="preview-side-active"><Landmark size={16} /></span>
          <span><Banknote size={16} /></span>
          <span><BookOpen size={16} /></span>
          <span><ShieldCheck size={16} /></span>
          <span><Activity size={16} /></span>
        </div>
        <div className="site-preview-main">
          <div className="site-preview-topline">
            <div>
              <span className="preview-overline">LEDGEROPS / SANDBOX</span>
              <strong>Financial overview</strong>
            </div>
            <div className="preview-avatar">OP</div>
          </div>
          <div className="preview-balance-card">
            <div className="preview-balance-heading">
              <span>Illustrative available balance</span>
              <span className="preview-live-dot"><i /> Synthetic</span>
            </div>
            <strong>₹12,50,000.00</strong>
            <div className="preview-balance-foot">
              <span>INR · Sample workspace</span>
              <span><BadgeCheck size={13} /> Ledger balanced</span>
            </div>
          </div>
          <div className="preview-stat-grid">
            <div><span>Ledger entries</span><strong>02</strong><small>Illustrative</small></div>
            <div><span>Pending holds</span><strong>—</strong><small>Not live data</small></div>
          </div>
          <div className="preview-activity">
            <div className="preview-activity-head">
              <strong>Recent activity</strong>
              <span>Example rows</span>
            </div>
            <div className="preview-activity-row">
              <span className="preview-activity-icon"><ArrowDownRight size={14} /></span>
              <span><b>Internal allocation</b><small>Sample journal entry</small></span>
              <strong>₹25,000.00</strong>
            </div>
            <div className="preview-activity-row">
              <span className="preview-activity-icon"><ArrowUpRight size={14} /></span>
              <span><b>Reserve adjustment</b><small>Sample journal entry</small></span>
              <strong>₹7,500.00</strong>
            </div>
          </div>
        </div>
      </div>
      <div className="preview-floating-note">
        <span className="preview-floating-icon"><ShieldCheck size={16} /></span>
        <span><strong>Controls first.</strong><small>Traceable by design.</small></span>
        <Check size={16} />
      </div>
      <div className="preview-caption">
        <span><i /> Interface concept</span>
        <span>All displayed values are illustrative synthetic data.</span>
      </div>
    </div>
  );
}

function ArchitectureDiagram() {
  const nodes = [
    { icon: Layers, title: "React + TypeScript", detail: "Public site & console", kind: "frontend" },
    { icon: Server, title: "FastAPI", detail: "Modular monolith API", kind: "api" },
    { icon: DatabaseIcon, title: "PostgreSQL 17", detail: "Financial source of truth", kind: "database" },
  ];

  return (
    <div className="architecture-diagram" aria-label="LedgerOps application architecture">
      {nodes.map((node, index) => (
        <div className="architecture-node-wrap" key={node.kind}>
          <article className="architecture-node">
            <span className="architecture-node-icon"><node.icon size={20} /></span>
            <span className="architecture-node-copy">
              <strong>{node.title}</strong>
              <small>{node.detail}</small>
            </span>
            <span className="architecture-node-status"><i /> Implemented</span>
          </article>
          {index < nodes.length - 1 && (
            <div className="architecture-connector" aria-hidden="true">
              <span /><ArrowRight size={15} /><span />
            </div>
          )}
        </div>
      ))}
      <div className="architecture-support">
        <span><Building2 size={15} /> Same-origin Vite proxy</span>
        <span><GitBranch size={15} /> GitHub Actions CI</span>
        <span><Layers size={15} /> Docker Compose</span>
      </div>
      <p className="architecture-note">
        A modular monolith with PostgreSQL persistence. Simulated external payment behavior is kept explicit;
        no real banking rail is connected.
      </p>
    </div>
  );
}

function DatabaseIcon({ size = 20 }: { size?: number }) {
  return <Building2 size={size} />;
}

export function PublicWebsite() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const context = gsap.context(() => {
        const intro = gsap.timeline({
          defaults: { ease: "power3.out", duration: 0.85 },
        });
        intro
          .from(".hero-kicker", { y: 18, autoAlpha: 0 })
          .from(".hero-title-line", { yPercent: 105, autoAlpha: 0, stagger: 0.12 }, "-=0.48")
          .from(".hero-description", { y: 18, autoAlpha: 0 }, "-=0.38")
          .from(".hero-actions, .hero-trust-note", { y: 14, autoAlpha: 0, stagger: 0.12 }, "-=0.34")
          .from(".site-preview-stack", { y: 28, rotateY: -7, autoAlpha: 0, duration: 1.1 }, "-=0.78");

        gsap.utils.toArray<HTMLElement>("[data-reveal]", root).forEach((element) => {
          gsap.from(element, {
            y: 28,
            autoAlpha: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: {
              trigger: element,
              start: "top 88%",
              once: true,
            },
          });
        });

        gsap.to(".preview-orbit-one", {
          rotate: 360,
          duration: 42,
          repeat: -1,
          ease: "none",
          transformOrigin: "50% 50%",
        });
        gsap.to(".preview-orbit-two", {
          rotate: -360,
          duration: 58,
          repeat: -1,
          ease: "none",
          transformOrigin: "50% 50%",
        });
        gsap.to(".preview-floating-note", {
          y: -7,
          duration: 3.4,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }, root);

      return () => context.revert();
    });

    return () => media.revert();
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="public-experience lo-surface-foundation" ref={rootRef}>
      <a className="site-skip-link" href="#public-main">Skip to content</a>
      <header className="site-header">
        <div className="site-container site-header-inner">
          <Brand />
          <button
            className="site-menu-toggle"
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="public-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav
            id="public-navigation"
            className={menuOpen ? "site-navigation is-open" : "site-navigation"}
            aria-label="Main navigation"
          >
            <a href="#platform" onClick={closeMenu}>Platform</a>
            <a href="#operations" onClick={closeMenu}>Operations</a>
            <a href="#architecture" onClick={closeMenu}>Architecture</a>
            <a href="#trust" onClick={closeMenu}>Trust</a>
            <a
              href="https://github.com/darshsoam07/Expense-Tracker-with-Insights/tree/main/docs"
              onClick={closeMenu}
            >
              Documentation <ArrowUpRight size={13} />
            </a>
          </nav>
          <Link to="/console" className="site-header-cta">
            Open console <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      <main id="public-main">
        <section className="site-hero lo-atmosphere">
          <div className="site-hero-grid" aria-hidden="true" />
          <div className="site-container site-hero-layout">
            <div className="site-hero-copy">
              <div className="hero-kicker"><span /> Banking operations, engineered.</div>
              <h1 className="site-hero-title">
                <span className="hero-title-line">Financial integrity.</span>
                <span className="hero-title-line hero-title-accent">Operational control.</span>
              </h1>
              <p className="hero-description">
                A cloud-native banking operations environment built around balanced books,
                controlled money movement and accountable workflows.
              </p>
              <div className="hero-actions">
                <Link className="site-button site-button-primary" to="/console">
                  Explore the console <ArrowRight size={17} />
                </Link>
                <a className="site-text-link" href="#architecture">
                  Inspect the architecture <ArrowUpRight size={15} />
                </a>
              </div>
              <div className="hero-trust-note">
                <span><ShieldCheck size={15} /> Synthetic customers. Simulated funds.</span>
                <i />
                <span>Built for engineering transparency.</span>
              </div>
            </div>
            <div className="site-hero-visual">
              <DashboardPreview />
            </div>
          </div>
          <div className="site-hero-bottom site-container">
            <span>LEDGEROPS / FINANCIAL OPERATIONS PLATFORM</span>
            <span>01 — PRODUCT OVERVIEW</span>
          </div>
        </section>

        <section className="platform-section site-container" id="platform">
          <div className="site-section-heading" data-reveal>
            <div>
              <span className="site-eyebrow">A coherent operating model</span>
              <h2>One financial system.<br /><em>Every action accounted for.</em></h2>
            </div>
            <p>
              LedgerOps brings the financial core and the operational controls around it
              into one inspectable, role-aware workspace.
            </p>
          </div>
          <div className="capability-grid">
            {capabilities.map((item) => (
              <article className="capability-card" key={item.number} data-reveal>
                <div className="capability-card-top">
                  <span className="capability-number">{item.number}</span>
                  <span className="capability-icon"><item.icon size={19} /></span>
                </div>
                <span className="capability-detail">{item.detail}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <Link to={item.href} aria-label={"Explore " + item.title}>
                  Explore workspace <ArrowUpRight size={15} />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="operations-story lo-atmosphere--dark" id="operations">
          <div className="site-container operations-story-layout">
            <div className="operations-story-copy" data-reveal>
              <span className="site-eyebrow site-eyebrow-light">The controlled lifecycle</span>
              <h2>Money moves.<br /><em>Control stays.</em></h2>
              <p>
                Every workflow has a defined state, an authorized actor and a traceable outcome.
                External payment and statement behavior is simulated, never represented as a live bank connection.
              </p>
              <Link className="site-button site-button-light" to="/console/payments">
                Explore payment operations <ArrowRight size={16} />
              </Link>
            </div>
            <ol className="workflow-list">
              {workflow.map(([number, title, description]) => (
                <li key={number} data-reveal>
                  <span className="workflow-number">{number}</span>
                  <span className="workflow-copy">
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <ChevronRight size={17} />
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="architecture-section site-container" id="architecture">
          <div className="site-section-heading" data-reveal>
            <div>
              <span className="site-eyebrow">Architecture, made inspectable</span>
              <h2>Simple boundaries.<br /><em>Strong guarantees.</em></h2>
            </div>
            <p>
              A modular monolith keeps domain boundaries explicit while PostgreSQL
              protects the financial source of truth.
            </p>
          </div>
          <ArchitectureDiagram />
        </section>

        <section className="trust-section" id="trust">
          <div className="site-container trust-layout">
            <div className="trust-heading" data-reveal>
              <span className="site-eyebrow">Trust is implemented</span>
              <h2>Not a claim.<br /><em>An engineering discipline.</em></h2>
              <p>
                The platform demonstrates concrete controls in code and tests.
                It remains a simulated portfolio environment, not a licensed banking service.
              </p>
            </div>
            <div className="trust-grid">
              <article data-reveal><span><LockKeyhole size={18} /></span><strong>Session security</strong><small>Argon2id password hashing, opaque sessions and CSRF protection.</small></article>
              <article data-reveal><span><Fingerprint size={18} /></span><strong>Role-based access</strong><small>Permission checks and customer-membership enforcement.</small></article>
              <article data-reveal><span><Scale size={18} /></span><strong>Financial integrity</strong><small>Atomic postings, decimal precision and balanced journals.</small></article>
              <article data-reveal><span><BookOpen size={18} /></span><strong>Auditability</strong><small>Transactional audit records and append-only operational history.</small></article>
            </div>
          </div>
        </section>

        <section className="closing-section site-container" data-reveal>
          <div className="closing-panel lo-atmosphere--dark">
            <span className="site-eyebrow site-eyebrow-light">Step inside LedgerOps</span>
            <h2>Built around integrity.<br /><em>Designed for control.</em></h2>
            <p>Explore the simulated banking operations environment and inspect the engineering behind it.</p>
            <div className="closing-actions">
              <Link className="site-button site-button-light" to="/console">
                Launch operations console <ArrowRight size={16} />
              </Link>
              <a
                className="site-text-link site-text-link-light"
                href="https://github.com/darshsoam07/Expense-Tracker-with-Insights"
              >
                View source on GitHub <ArrowUpRight size={15} />
              </a>
            </div>
            <div className="closing-monogram" aria-hidden="true">L.</div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-container site-footer-main">
          <div className="site-footer-brand">
            <Brand />
            <p>Financial integrity. Operational control. Infrastructure reliability.</p>
          </div>
          <div className="site-footer-links">
            <div><span>Explore</span><Link to="/console">Operations console</Link><a href="#platform">Platform</a><a href="#architecture">Architecture</a></div>
            <div><span>Resources</span><a href="https://github.com/darshsoam07/Expense-Tracker-with-Insights">GitHub repository</a><a href="https://github.com/darshsoam07/Expense-Tracker-with-Insights/tree/main/docs">Documentation</a><a href="#trust">Security & trust</a></div>
          </div>
        </div>
        <div className="site-container site-footer-bottom">
          <span>© {new Date().getFullYear()} LedgerOps. Built for engineering demonstration.</span>
          <span><CircleDot size={12} /> Synthetic customers · Simulated funds · No real banking rails</span>
        </div>
      </footer>
    </div>
  );
}
