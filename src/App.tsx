import { lazy, Suspense, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  BookOpenCheck,
  Cloud,
  Database,
  Layers,
  LogIn,
  Menu,
  Moon,
  Network,
  Server,
  Sparkles,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import type { CaseBriefsTabMode } from './components/CaseBriefsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { KnownIssuesSyncMetadata } from './components/KnownIssuesView';
import { ProcessFlowsView } from './components/ProcessFlowsView';
import { useWorkspace, WorkspaceProvider } from './context/WorkspaceContext';
import { getKnownIssueById, TABLEAU_KNOWN_ISSUES } from './data/knownIssues';
import { NavView, TableauKnownIssue } from './types/tableau';

const TopologyView = lazy(() =>
  import('./components/TopologyView').then((m) => ({ default: m.TopologyView })),
);
const TsmSimulatorView = lazy(() =>
  import('./components/TsmSimulatorView').then((m) => ({ default: m.TsmSimulatorView })),
);
const KnownIssuesView = lazy(() =>
  import('./components/KnownIssuesView').then((m) => ({ default: m.KnownIssuesView })),
);
const RunbookView = lazy(() =>
  import('./components/RunbookView').then((m) => ({ default: m.RunbookView })),
);
const NodeTopologiesView = lazy(() =>
  import('./components/NodeTopologiesView').then((m) => ({ default: m.NodeTopologiesView })),
);
const PlatformsView = lazy(() =>
  import('./components/PlatformsView').then((m) => ({ default: m.PlatformsView })),
);
const WorkspaceView = lazy(() =>
  import('./components/WorkspaceView').then((m) => ({ default: m.WorkspaceView })),
);
const TableauPlatformSectionView = lazy(() =>
  import('./components/TableauPlatformSectionView').then((m) => ({
    default: m.TableauPlatformSectionView,
  })),
);

const CaseBriefsView = lazy(() =>
  import('./components/CaseBriefsView').then((m) => ({ default: m.CaseBriefsView })),
);

const NAV_ITEMS: { id: NavView; label: string; shortLabel: string; icon: typeof Layers }[] = [
  { id: 'flows', label: 'Architecture & Flows', shortLabel: 'Flows', icon: Layers },
  { id: 'case-briefs', label: 'Case Briefs & Impact', shortLabel: 'Briefs', icon: BookOpenCheck },
  { id: 'topology', label: 'Process Topology Map', shortLabel: 'Topology', icon: Network },
  { id: 'tsm', label: 'TSM CLI Simulator', shortLabel: 'TSM CLI', icon: Terminal },
  { id: 'known-issues', label: 'Known Issues (All Products)', shortLabel: 'Issues', icon: AlertTriangle },
  { id: 'tableau-cloud', label: 'Tableau Cloud', shortLabel: 'Cloud', icon: Cloud },
  { id: 'tableau-next', label: 'Tableau Next', shortLabel: 'Next', icon: Sparkles },
  { id: 'tableau-crm', label: 'Tableau CRM', shortLabel: 'CRM', icon: Database },
  { id: 'runbook', label: 'Runbook & KB Articles', shortLabel: 'Runbook', icon: BookOpen },
  { id: 'nodes', label: 'Single vs. Multi-Node', shortLabel: 'Nodes', icon: Server },
  { id: 'platforms', label: 'On-Prem & Cloud Guides', shortLabel: 'Platforms', icon: Cloud },
  { id: 'workspace', label: 'Synced Workspace', shortLabel: 'Saved', icon: Bookmark },
];

const MOBILE_BOTTOM_TABS: NavView[] = ['flows', 'case-briefs', 'known-issues', 'tsm', 'topology'];

function AppShell() {
  const {
    user,
    workspace,
    toastMessage,
    setOsPreference,
    toggleTheme,
    signInWithGoogle,
  } = useWorkspace();

  const initialIssueMatch =
    typeof window !== 'undefined'
      ? window.location.hash.match(/^#\/known-issues\/([^/?#]+)/i)
      : null;
  const initialIssueId =
    initialIssueMatch && getKnownIssueById(initialIssueMatch[1]) ? initialIssueMatch[1] : null;

  const [knownIssues, setKnownIssues] = useState<TableauKnownIssue[]>(TABLEAU_KNOWN_ISSUES);
  const [knownIssuesSyncMeta, setKnownIssuesSyncMeta] = useState<KnownIssuesSyncMetadata>({
    lastSyncedAt: null,
    portalSummary: null,
    citations: [],
  });
  const [caseBriefIntent, setCaseBriefIntent] = useState<{
    mode: CaseBriefsTabMode;
    briefId: string | null;
    impactId: string | null;
  }>({ mode: 'briefs', briefId: null, impactId: null });
  const [activeView, setActiveView] = useState<NavView>(
    initialIssueId ? 'known-issues' : 'flows',
  );
  const [selectedProcessId, setSelectedProcessId] = useState<string>('vizqlserver');
  const [selectedKnownIssueId, setSelectedKnownIssueId] = useState<string | null>(initialIssueId);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [queuedTsmCommand, setQueuedTsmCommand] = useState<{
    id: number;
    command: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      const match = window.location.hash.match(/^#\/known-issues\/([^/?#]+)/i);
      if (match && getKnownIssueById(match[1], knownIssues)) {
        setSelectedKnownIssueId(match[1]);
        setActiveView('known-issues');
      } else if (window.location.hash === '#/known-issues') {
        setSelectedKnownIssueId(null);
        setActiveView('known-issues');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [knownIssues]);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  const handleOpenProcessInTopology = (processId: string) => {
    setSelectedProcessId(processId);
    setActiveView('topology');
    setMobileMenuOpen(false);
  };

  const handleRunTsmCommand = (command: string) => {
    setQueuedTsmCommand({ id: Date.now() + Math.floor(Math.random() * 1000), command });
    setActiveView('tsm');
    setMobileMenuOpen(false);
  };

  const handleNavigate = (view: NavView) => {
    setActiveView(view);
    if (view === 'known-issues') {
      setSelectedKnownIssueId(null);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#/known-issues');
      }
    } else if (typeof window !== 'undefined' && window.location.hash.startsWith('#/known-issues')) {
      window.history.replaceState(null, '', '#/');
    }
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar Navigation Rail (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="h-14 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleNavigate('flows')}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            TabTriage Live
          </button>
        </div>

        <nav aria-label="Primary Workspace Navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <p className="leading-relaxed">
            TabTriage Live — Live-call Tableau triage, config impact, and synced Known Issues.
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold text-slate-900 dark:text-slate-50">TabTriage Live</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 h-13 sm:h-14 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-50 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
                Tableau Server
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 hidden sm:inline">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 sm:hidden whitespace-nowrap">
                {currentNav.shortLabel}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 hidden sm:inline truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div
              role="group"
              aria-label="Operating system log path format"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            >
              <button
                type="button"
                onClick={() => setOsPreference('linux')}
                className={`px-2 sm:px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  workspace.osPreference === 'linux'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Linux
              </button>
              <button
                type="button"
                onClick={() => setOsPreference('windows')}
                className={`px-2 sm:px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  workspace.osPreference === 'windows'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Windows
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                workspace.themePreference === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {workspace.themePreference === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => handleNavigate('workspace')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Synced</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cloud Sync</span>
                <span className="sm:hidden">Sync</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-10">
          <Suspense
            fallback={
              <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-600 dark:text-slate-300">
                Loading workbench view...
              </div>
            }
          >
            {activeView === 'flows' && (
              <ProcessFlowsView
                selectedProcessId={selectedProcessId}
                knownIssues={knownIssues}
                onSelectProcess={setSelectedProcessId}
                onOpenInTopology={handleOpenProcessInTopology}
                onRunTsmCommand={handleRunTsmCommand}
                onNavigate={handleNavigate}
                onOpenKnownIssue={(issueId) => {
                  setSelectedKnownIssueId(issueId);
                  setActiveView('known-issues');
                }}
                onOpenCaseBriefs={({ mode, briefId, impactId }) => {
                  setCaseBriefIntent({
                    mode,
                    briefId: briefId ?? null,
                    impactId: impactId ?? null,
                  });
                  setActiveView('case-briefs');
                  setMobileMenuOpen(false);
                }}
              />
            )}
            {activeView === 'case-briefs' && (
              <CaseBriefsView
                initialMode={caseBriefIntent.mode}
                initialBriefId={caseBriefIntent.briefId}
                initialImpactId={caseBriefIntent.impactId}
                onOpenProcess={handleOpenProcessInTopology}
                onRunTsmCommand={handleRunTsmCommand}
                onOpenKnownIssue={(issueId) => {
                  setSelectedKnownIssueId(issueId);
                  setActiveView('known-issues');
                }}
              />
            )}
            {activeView === 'topology' && (
              <TopologyView
                selectedProcessId={selectedProcessId}
                onSelectProcess={setSelectedProcessId}
                onRunTsmCommand={handleRunTsmCommand}
              />
            )}
            {activeView === 'tsm' && <TsmSimulatorView queuedCommand={queuedTsmCommand} />}
            {activeView === 'known-issues' && (
              <KnownIssuesView
                issues={knownIssues}
                syncMeta={knownIssuesSyncMeta}
                onUpdateSyncedIssues={(nextIssues, nextMeta) => {
                  setKnownIssues(nextIssues);
                  setKnownIssuesSyncMeta(nextMeta);
                }}
                selectedIssueId={selectedKnownIssueId}
                onSelectIssue={setSelectedKnownIssueId}
                onOpenProcess={handleOpenProcessInTopology}
                onRunTsmCommand={handleRunTsmCommand}
              />
            )}
            {(activeView === 'tableau-cloud' ||
              activeView === 'tableau-next' ||
              activeView === 'tableau-crm') && (
              <TableauPlatformSectionView
                activeProduct={activeView}
                onSelectProduct={(productId) => handleNavigate(productId)}
              />
            )}
            {activeView === 'runbook' && (
              <RunbookView onOpenProcess={handleOpenProcessInTopology} />
            )}
            {activeView === 'nodes' && <NodeTopologiesView />}
            {activeView === 'platforms' && <PlatformsView />}
            {activeView === 'workspace' && (
              <WorkspaceView onOpenProcess={handleOpenProcessInTopology} />
            )}
          </Suspense>
        </main>

        {/* Mobile Bottom Quick Switcher */}
        <nav
          aria-label="Mobile Quick Navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-5"
        >
          {MOBILE_BOTTOM_TABS.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeView === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleNavigate(tabId)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                  active
                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-md"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <AppShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
