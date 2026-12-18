# TabTriage Live

**TabTriage Live** is a live-call technical support and operations workbench for **Tableau Server**, **Tableau Cloud**, **Tableau Next**, **Tableau CRM (CRM Analytics)**, and companion Tableau products. It gives support engineers instant access to 30-second pre-triage briefs, configuration change impact analysis, process architecture flows, blast-radius simulation, a TSM CLI simulator, and Salesforce Known Issues tracking.

## Why Use TabTriage Live on Live Customer Calls?

Official documentation across `help.tableau.com` and `help.salesforce.com` is spread across dozens of static pages. During a live P1/P2 customer call, **TabTriage Live** brings together:

- **Quick Case Briefs (Must-Know Before Troubleshooting)**: Top-of-homepage and dedicated topic briefs highlighting 30-second summaries, key rules, common pitfalls, and OS-aware first checks before making changes.
- **Configuration Impact Explorer & TSM Pre-Execution Warnings**: Scenario-by-scenario breakdown of before/after behavior, cluster restart requirements, active user session impact, resource trade-offs, and rollback commands—plus live warnings inside the TSM CLI Simulator.
- **Architecture & Process Flows**: Interactive 5-Tier Tableau Server Architecture Map, step-by-step flow diagrams (View Load, Extract Refresh, Auth/SSO, HA Failover), and Mermaid dependency graphs.
- **Process Topology Map & Blast Radius**: Single-node and multi-node HA views with Down/Error simulation showing upstream/downstream dependencies, Linux/Windows log directories, and KB links.
- **Known Issues Directory & Live Sync**: Curated baseline covering all 9 Tableau products (`Tableau Server`, `Tableau Cloud`, `Tableau Desktop`, `Tableau Prep Builder`, `Tableau Bridge`, `Tableau Mobile`, `Tableau Pulse`, `Tableau Next`, `Tableau CRM`) and all 4 Salesforce statuses (`In Review`, `Solution in Progress`, `Solution Scheduled`, `Solution Deployed`), plus filtered Salesforce portal deep links and a server-side `POST /api/known-issues/sync` endpoint.
- **Dedicated Platform Sections**: Focused architecture and live-call runbooks for **Tableau Cloud**, **Tableau Next (Data Cloud / Semantics / Agentforce)**, and **Tableau CRM (CRM Analytics)**.
- **Synced Support Workspace**: Optional Firebase Authentication + Firestore persistence for OS/theme preferences, bookmarked processes, checklist progress, and incident triage notes (with automatic `localStorage` fallback when offline).

---

## Project & Document Structure

```text
.
├── .github/workflows/
│   └── deploy.yml                  # CI/CD: typecheck, Vitest suite, Vite build, GitHub Pages deploy
├── .env.example                    # Required environment variables template (no secrets)
├── .npmrc                          # npm peer-dependency configuration for local & CI parity
├── firebase-applet-config.json     # Public Firebase web SDK configuration
├── firebase-blueprint.json         # Firestore schema & payload constraints blueprint
├── firestore.rules                 # Strict owner-scoped Firestore security rules
├── security_spec.md                # Security invariants & adversarial test matrix
├── index.html                      # SPA entry HTML & OpenGraph metadata
├── metadata.json                   # Application manifest & capabilities
├── package.json                    # Scripts and dependencies
├── server.ts                       # Express backend + Vite middleware (dev) / static dist (prod) + /api/known-issues/sync
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite + Vitest configuration
└── src/
    ├── App.tsx                     # AppShell navigation, lazy route loading & lifted Known Issues sync state
    ├── main.tsx                    # React mount entry point
    ├── index.css                   # Tailwind CSS v4 entry
    ├── types/
    │   └── tableau.ts              # Domain TypeScript interfaces and unions
    ├── context/
    │   └── WorkspaceContext.tsx    # Auth, OS/theme preference, notes & Firestore/localStorage sync
    ├── lib/
    │   ├── firebase.ts             # Firebase client initialization
    │   └── validation.ts           # Input sanitization, blueprint bounds & process filtering
    ├── data/
    │   ├── caseBriefsAndImpact.ts  # Quick Case Briefs, Config Impact Scenarios & TSM impact resolver
    │   ├── cloudPlatforms.ts       # Tableau Cloud, Tableau Next & Tableau CRM guides
    │   ├── knowledgeBase.ts        # Process-linked Knowledge Base articles
    │   ├── knownIssues.ts          # Curated Known Issues dataset, status counters & portal URL builders
    │   ├── officialDocs.ts         # Verified help.tableau.com references (Linux & Windows)
    │   ├── platforms.ts            # On-Premises, AWS, Azure, GCP & VMware deployment guides
    │   ├── processFlows.ts         # End-to-end Tableau Server request flows
    │   ├── processes.ts            # Tableau Server process metadata, logs, dependencies & blast radius
    │   ├── topologies.ts           # Single-node vs. Multi-node HA reference topologies
    │   └── tsmSimulator.ts         # TSM command builder templates, presets & stateful CLI engine
    ├── components/
    │   ├── CaseBriefsView.tsx      # Case Briefs & Configuration Impact Explorer view
    │   ├── CopyButton.tsx          # Clipboard helper button
    │   ├── ErrorBoundary.tsx       # React render error boundary
    │   ├── InteractiveArchitectureMap.tsx # 5-Tier interactive Tableau Server architecture map
    │   ├── KnownIssuesView.tsx     # Known Issues status/product filters, live sync & article routing
    │   ├── MermaidDiagram.tsx      # Client-side Mermaid diagram renderer with fallback list
    │   ├── NodeTopologiesView.tsx  # Single vs. Multi-node HA comparison view
    │   ├── PlatformsView.tsx       # Infrastructure & cloud hosting guides
    │   ├── ProcessFlowsView.tsx    # Homepage Quick Case Briefs, guide, search & interactive flows
    │   ├── ProcessInspector.tsx    # Process logs, failure modes, dependencies & KB inspector
    │   ├── RunbookView.tsx         # Process runbooks & KB article browser
    │   ├── TableauPlatformSectionView.tsx # Tableau Cloud, Tableau Next & Tableau CRM views
    │   ├── TopologyView.tsx        # Node grid & outage simulator
    │   ├── TsmSimulatorView.tsx    # TSM CLI builder, live pre-execution warnings & terminal simulator
    │   └── WorkspaceView.tsx       # Synced incident notes & checklists
    └── test/
        ├── setup.ts                # Vitest + Testing Library DOM setup
        ├── knowledgeBase.unit.test.ts # Unit tests for knowledge base, Known Issues counts & TSM simulator
        └── app.integration.test.tsx   # End-to-end React UI integration tests
```

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js 22+** (supports native TS execution cleanly via `tsx` or `--experimental-strip-types`)

### Installation & Commands

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure environment variables for live Salesforce Known Issues sync
cp .env.example .env
# Set GEMINI_API_KEY in .env (server-side only; never exposed to client)

# 3. Start full-stack dev server (Express + Vite on http://localhost:3000)
npm run dev

# 4. Run TypeScript type check
npm run lint

# 5. Run Vitest unit & integration test suite
npm test

# 6. Build production frontend bundle (outputs to dist/)
npm run build

# 7. Run production Node server serving dist/ + /api/*
NODE_ENV=production npm start
```

---

## CI/CD & Automated GitHub Pages Deployment

The workflow in `.github/workflows/deploy.yml` runs automatically on **every push (`push`)**, **same-repository pull request (`pull_request` — `opened`, `synchronize`, `reopened`)**, and manual **`workflow_dispatch`**:

1. **Typecheck & Tests**: Runs `npm run lint` (`tsc --noEmit`) and `npm test` (`vitest run`).
2. **Production Build**: Builds the Vite bundle into `dist/` with dynamic `VITE_BASE_PATH` resolution and `.nojekyll`.
3. **App Smoke Verification**: Boots the production server (`NODE_ENV=production node server.ts`) and verifies HTTP 200 responses on both `/` (`TabTriage Live`) and `/api/health`.
4. **Automated Deploy**: Once all checks pass, uploads `./dist` and deploys directly to **GitHub Pages** via `actions/deploy-pages@v4`.

> **One-Time GitHub Repository Settings for PR / Agent-Branch Deploys:**
> - Under **Settings → Pages**, set **Source** to **GitHub Actions**.
> - Under **Settings → Environments → `github-pages` → Deployment branches and tags**, select **No restriction** (or allow your agent/PR branch patterns) so automated deployments from non-`main` branches and pull requests are permitted by GitHub.
>
> **Note on Static Hosting vs. Full-Stack Mode:** GitHub Pages hosts the static frontend SPA (including all curated Case Briefs, Config Impact Explorer, Architecture Flows, TSM Simulator, and baseline Known Issues). The live `POST /api/known-issues/sync` endpoint requires running the Express server (`server.ts`) with `GEMINI_API_KEY` configured on the server (e.g., AI Studio / Cloud Run).
