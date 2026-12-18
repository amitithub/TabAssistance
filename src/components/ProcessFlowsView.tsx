import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Database,
  ExternalLink,
  HelpCircle,
  Pause,
  PhoneCall,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  CASE_BRIEF_TOPICS,
  CONFIG_IMPACT_SCENARIOS,
  SUPPORT_DOMAINS,
} from '../data/caseBriefsAndImpact';
import { getKbArticlesForProcess, getKbUrl } from '../data/knowledgeBase';
import { getDocUrl, PROCESS_OFFICIAL_DOCS } from '../data/officialDocs';
import { OFFICIAL_PROCESS_FLOWS } from '../data/processFlows';
import {
  getBlastRadiusIds,
  getDirectDependents,
  getProcessById,
  TABLEAU_PROCESSES,
  TIER_METADATA,
} from '../data/processes';
import { FlowId, NavView, OfficialProcessFlow, TableauKnownIssue } from '../types/tableau';
import { CopyButton } from './CopyButton';
import { InteractiveArchitectureMap } from './InteractiveArchitectureMap';
import type { MermaidFallbackItem } from './MermaidDiagram';

const MermaidDiagram = lazy(() =>
  import('./MermaidDiagram').then((m) => ({ default: m.MermaidDiagram })),
);

class DiagramErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { failed: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface ProcessFlowsViewProps {
  selectedProcessId: string;
  knownIssues: TableauKnownIssue[];
  onSelectProcess: (processId: string) => void;
  onOpenInTopology: (processId: string) => void;
  onRunTsmCommand: (command: string) => void;
  onNavigate: (view: NavView) => void;
  onOpenKnownIssue: (issueId: string) => void;
  onOpenCaseBriefs: (opts: {
    mode: 'briefs' | 'impact';
    briefId?: string;
    impactId?: string;
  }) => void;
}

type VisualMode = 'map' | 'mermaid' | 'tableau-public';
type DetailTab = 'process' | 'step';

const TABLEAU_PUBLIC_EMBED_URL =
  'https://public.tableau.com/views/TableauServerProcessScenarios/ServerArchitectureFlow?:embed=y&:showVizHome=no&:display_count=yes';
const TABLEAU_PUBLIC_SHARE_URL =
  'https://public.tableau.com/shared/Q9HRJNJM2?:display_count=yes&:origin=viz_share_link&:showVizHome=no';

function buildFlowMermaidDefinition(
  flow: OfficialProcessFlow,
  activeStepIndex: number,
  selectedProcessId: string,
): string {
  const lines: string[] = ['flowchart TB'];
  const nodeIds: string[] = [];

  flow.hops.forEach((hop, idx) => {
    const nodeId = `S${hop.stepNumber}`;
    nodeIds.push(nodeId);
    const cleanTitle = `${hop.stepNumber}. ${hop.toLabel}`.replace(/["[\]()]/g, '');
    const cleanPort = hop.protocolPort.replace(/["[\]()]/g, '');
    lines.push(`  ${nodeId}["${cleanTitle}<br/>${cleanPort}"]`);
    if (idx > 0) {
      const prevId = nodeIds[idx - 1];
      const edgeLabel = hop.fromLabel.split(' ')[0].replace(/["[\]()]/g, '');
      lines.push(`  ${prevId} -->|${edgeLabel}| ${nodeId}`);
    }
  });

  lines.push('  classDef default fill:#f8fafc,stroke:#94a3b8,color:#0f172a');
  lines.push('  classDef activeStep fill:#1d4ed8,stroke:#1e40af,color:#ffffff,stroke-width:2px');
  lines.push('  classDef selectedProc fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px');

  const activeHop = flow.hops[activeStepIndex];
  if (activeHop) {
    lines.push(`  class S${activeHop.stepNumber} activeStep`);
  }

  flow.hops.forEach((hop) => {
    if (hop.processId === selectedProcessId && hop.stepNumber !== activeHop?.stepNumber) {
      lines.push(`  class S${hop.stepNumber} selectedProc`);
    }
  });

  return lines.join('\n');
}

export function ProcessFlowsView({
  selectedProcessId,
  knownIssues,
  onSelectProcess,
  onOpenInTopology,
  onRunTsmCommand,
  onNavigate,
  onOpenKnownIssue,
  onOpenCaseBriefs,
}: ProcessFlowsViewProps) {
  const { workspace } = useWorkspace();
  const [visualMode, setVisualMode] = useState<VisualMode>('map');
  const [selectedFlowId, setSelectedFlowId] = useState<FlowId>('view-load');
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [detailTab, setDetailTab] = useState<DetailTab>('process');
  const [isPlaying, setIsPlaying] = useState(false);
  const [embedKey, setEmbedKey] = useState(0);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const [quickCmd, setQuickCmd] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [topicQuery, setTopicQuery] = useState('');
  const [activeQuickBriefId, setActiveQuickBriefId] = useState<string | null>(
    CASE_BRIEF_TOPICS[0].id,
  );

  const flow =
    OFFICIAL_PROCESS_FLOWS.find((f) => f.id === selectedFlowId) ?? OFFICIAL_PROCESS_FLOWS[0];
  const currentHop = flow.hops[activeStepIndex] ?? flow.hops[0];
  const inspectedProcess =
    getProcessById(selectedProcessId) ??
    (currentHop.processId ? getProcessById(currentHop.processId) : undefined) ??
    TABLEAU_PROCESSES[0];

  const upstreamDeps = useMemo(
    () =>
      inspectedProcess.dependsOn
        .map((id) => getProcessById(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [inspectedProcess],
  );
  const downstreamDeps = useMemo(
    () => getDirectDependents(inspectedProcess.id),
    [inspectedProcess.id],
  );
  const blastRadiusCount = useMemo(
    () => getBlastRadiusIds(inspectedProcess.id).length,
    [inspectedProcess.id],
  );
  const officialDocs = PROCESS_OFFICIAL_DOCS[inspectedProcess.id] ?? [];
  const kbArticles = getKbArticlesForProcess(inspectedProcess.id);
  const primaryLogDir =
    workspace.osPreference === 'linux'
      ? inspectedProcess.logs.linux[0]
      : inspectedProcess.logs.windows[0];

  useEffect(() => {
    if (!isPlaying || visualMode === 'tableau-public') return;
    if (activeStepIndex >= flow.hops.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextIdx = activeStepIndex + 1;
      setActiveStepIndex(nextIdx);
      const nextHop = flow.hops[nextIdx];
      if (nextHop?.processId) {
        onSelectProcess(nextHop.processId);
      }
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeStepIndex, flow, visualMode, onSelectProcess]);

  const handleSelectFlow = (id: FlowId) => {
    setSelectedFlowId(id);
    setActiveStepIndex(0);
    setIsPlaying(false);
    const nextFlow = OFFICIAL_PROCESS_FLOWS.find((f) => f.id === id);
    if (nextFlow?.hops[0]?.processId) {
      onSelectProcess(nextFlow.hops[0].processId);
    }
  };

  const handleStepChange = (nextIndex: number) => {
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(flow.hops.length - 1, nextIndex));
    setActiveStepIndex(clamped);
    const hop = flow.hops[clamped];
    if (hop?.processId) {
      onSelectProcess(hop.processId);
    }
  };

  const handleProcessPick = (processId: string) => {
    onSelectProcess(processId);
    setDetailTab('process');
  };

  const handleJumpToBuiltInFlow = (id: FlowId) => {
    setVisualMode('mermaid');
    handleSelectFlow(id);
  };

  const mermaidDefinition = useMemo(
    () => buildFlowMermaidDefinition(flow, activeStepIndex, inspectedProcess.id),
    [flow, activeStepIndex, inspectedProcess.id],
  );

  const mermaidFallbackItems: MermaidFallbackItem[] = useMemo(
    () =>
      flow.hops.map((hop, idx) => ({
        id: `hop-${hop.stepNumber}`,
        label: `${hop.stepNumber}. ${hop.toLabel}`,
        sublabel: `${hop.fromLabel} → ${hop.protocolPort}`,
        processId: hop.processId,
        active: idx === activeStepIndex || hop.processId === inspectedProcess.id,
      })),
    [flow.hops, activeStepIndex, inspectedProcess.id],
  );

  const handleQuickCmdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickCmd.trim();
    if (!trimmed) return;
    onRunTsmCommand(trimmed);
  };

  const trimmedTopic = topicQuery.trim();
  const topicMatches = useMemo(() => {
    if (!trimmedTopic) return { processes: [], issues: [], briefs: [], impacts: [] };
    const q = trimmedTopic.toLowerCase();
    const processes = TABLEAU_PROCESSES.filter((p) =>
      `${p.name} ${p.shortName} ${p.serviceName} ${p.simpleSummary} ${p.keywords.map((k) => k.term).join(' ')}`
        .toLowerCase()
        .includes(q),
    ).slice(0, 3);
    const issues = knownIssues
      .filter((issue) =>
        `${issue.id} ${issue.product} ${issue.status} ${issue.title} ${issue.symptom} ${issue.keywords.join(' ')}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 3);
    const briefs = CASE_BRIEF_TOPICS.filter((b) =>
      `${b.title} ${b.shortLabel} ${b.thirtySecondSummary} ${b.mustKnowFirst.join(' ')}`
        .toLowerCase()
        .includes(q),
    ).slice(0, 2);
    const impacts = CONFIG_IMPACT_SCENARIOS.filter((imp) =>
      `${imp.scenarioTitle} ${imp.configTarget} ${imp.useCaseTrigger} ${imp.userSessionImpact}`
        .toLowerCase()
        .includes(q),
    ).slice(0, 2);
    return { processes, issues, briefs, impacts };
  }, [trimmedTopic, knownIssues]);

  const activeQuickBrief = useMemo(
    () => CASE_BRIEF_TOPICS.find((b) => b.id === activeQuickBriefId) ?? null,
    [activeQuickBriefId],
  );

  const encodedTopic = encodeURIComponent(trimmedTopic || 'Tableau Server troubleshooting');
  const tableauHelpSearchUrl = `https://help.tableau.com/current/${
    workspace.osPreference === 'linux' ? 'server-linux' : 'server'
  }/en-us/search.htm?q=${encodedTopic}`;
  const salesforceHelpSearchUrl = `https://help.salesforce.com/s/global-search/%40uri#q=${encodedTopic}&t=All`;
  const knownIssuesSearchUrl = `https://issues.salesforce.com/?#q=${encodedTopic}&f%5Bsfcategoryfull%5D=Tableau`;
  const webSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    trimmedTopic ? `Tableau ${trimmedTopic}` : 'Tableau Server official documentation',
  )}`;

  return (
    <div className="space-y-5">
      {/* Clean, Uncluttered Homepage Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Tableau Server Architecture &amp; Flows
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Click any Tableau process in the Architecture Map or Mermaid diagram to inspect its role, logs, dependencies, and TSM commands.
          </p>
        </div>

        {/* Single-Line Non-Clipping Mode Tabs */}
        <div
          role="tablist"
          aria-label="Architecture View Mode"
          className="grid grid-cols-3 sm:inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-full sm:w-auto"
        >
          {(
            [
              { id: 'map', label: 'Architecture Map' },
              { id: 'mermaid', label: 'Mermaid Flow' },
              { id: 'tableau-public', label: 'Tableau Public' },
            ] as { id: VisualMode; label: string }[]
          ).map((mode) => {
            const active = visualMode === mode.id;
            return (
              <button
                key={mode.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  if (mode.id === 'tableau-public') setIsPlaying(false);
                  setVisualMode(mode.id);
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 text-center cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top-of-Homepage Quick Case Briefs & Pre-Triage Essentials */}
      <section
        aria-label="Quick Case Topics and Must-Know Pre-Triage Essentials"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <span>Quick Case Briefs — Must-Know Before Troubleshooting</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select a support topic for 30-second essentials, common traps, and configuration change impact before touching customer settings.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCaseBriefs({ mode: 'impact' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:border-amber-500 whitespace-nowrap cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Config Impact Explorer</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenCaseBriefs({
                  mode: 'briefs',
                  briefId: activeQuickBrief?.id ?? CASE_BRIEF_TOPICS[0].id,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap cursor-pointer"
            >
              <span>All Case Briefs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Fast Topic Strip */}
        <div
          role="group"
          aria-label="Quick Case Topics"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CASE_BRIEF_TOPICS.map((topic) => {
            const selected = activeQuickBriefId === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setActiveQuickBriefId((prev) => (prev === topic.id ? null : topic.id))
                }
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-500'
                }`}
              >
                {topic.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Inline 30-Second Brief Panel */}
        {activeQuickBrief && (
          <div className="pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1 max-w-3xl">
                <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                  {SUPPORT_DOMAINS.find((d) => d.id === activeQuickBrief.domain)?.label} · 30-Second Pre-Triage
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                  {activeQuickBrief.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeQuickBrief.thirtySecondSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuickBriefId(null)}
                aria-label="Collapse quick case brief"
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  Key Points to Know First
                </div>
                <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                  {activeQuickBrief.mustKnowFirst.slice(0, 3).map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <div className="p-3.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 space-y-1">
                  <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Common Pitfall on Calls</span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {activeQuickBrief.commonTraps[0]}
                  </p>
                </div>

                {activeQuickBrief.firstChecks[0] && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      First Check ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'}):{' '}
                      <span className="font-normal">{activeQuickBrief.firstChecks[0].step}</span>
                    </div>
                    <code className="block font-mono text-[11px] text-blue-800 dark:text-blue-300 break-all">
                      {workspace.osPreference === 'linux'
                        ? activeQuickBrief.firstChecks[0].commandOrLog.linux
                        : activeQuickBrief.firstChecks[0].commandOrLog.windows}
                    </code>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  onOpenCaseBriefs({ mode: 'briefs', briefId: activeQuickBrief.id })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold cursor-pointer"
              >
                <span>Open Full Brief</span>
                <ArrowRight className="w-3 h-3" />
              </button>
              {activeQuickBrief.relatedImpactIds[0] && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenCaseBriefs({
                      mode: 'impact',
                      impactId: activeQuickBrief.relatedImpactIds[0],
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 font-semibold cursor-pointer"
                >
                  <Sliders className="w-3 h-3" />
                  <span>Check Config Change Impact</span>
                </button>
              )}
              {activeQuickBrief.relatedProcessIds[0] && (
                <button
                  type="button"
                  onClick={() => onOpenInTopology(activeQuickBrief.relatedProcessIds[0])}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-blue-500 font-medium cursor-pointer"
                >
                  Inspect {getProcessById(activeQuickBrief.relatedProcessIds[0])?.shortName} in Topology
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Visitor Guide: How to Use & Why Use TabTriage Live on Live Customer Calls */}
      <section
        aria-label="How to use this app and live call troubleshooting value"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
            <HelpCircle className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <span>How to Use TabTriage Live &amp; Why Use It on Live Customer Calls</span>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((prev) => !prev)}
            aria-expanded={showGuide}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer shrink-0"
          >
            <span>{showGuide ? 'Hide Guide' : 'Show Guide'}</span>
            {showGuide ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showGuide && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              {/* How to Use */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  How to Use This Workbench
                </h2>
                <ol className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-relaxed list-decimal pl-4">
                  <li>
                    <strong>Trace &amp; Click Processes:</strong> Select any flow below or click any service block in the 5-Tier Architecture Map to view its role, dependencies, OS-specific log folders, and recovery TSM commands immediately.
                  </li>
                  <li>
                    <strong>Simulate Outages &amp; TSM Commands:</strong> Open <em>Process Topology Map</em> to simulate Down/Error blast radius, or open <em>TSM CLI Simulator</em> to build and test production commands safely.
                  </li>
                  <li>
                    <strong>Cross-Product Triage &amp; Web Search:</strong> Switch to <em>Known Issues</em>, <em>Tableau Cloud</em>, <em>Tableau Next</em>, or <em>Tableau CRM</em>, or type any topic in the search bar below to search official docs and the web.
                  </li>
                </ol>
              </div>

              {/* Why Use This vs Official Static Docs */}
              <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30 space-y-2">
                <div className="flex items-center gap-1.5 text-sm font-bold text-blue-900 dark:text-blue-200">
                  <PhoneCall className="w-4 h-4 shrink-0" />
                  <h2>Why Use This vs. Official Web Docs on Live Customer Calls?</h2>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  Official <code className="font-mono">help.tableau.com</code> and <code className="font-mono">help.salesforce.com</code> pages are static reference manuals spread across dozens of tabs. During a live P1 customer bridge call, you cannot afford to hunt through separate articles while customers wait.
                </p>
                <ul className="space-y-1 text-slate-700 dark:text-slate-300 leading-relaxed list-disc pl-4">
                  <li>
                    <strong>Instant Blast-Radius Context:</strong> Immediately see which upstream/downstream processes break when Repository, Coordination Service, or Gateway degrades.
                  </li>
                  <li>
                    <strong>One-Click Logs, Keywords &amp; Safe TSM Validation:</strong> Copy exact Linux/Windows log paths and verify <code className="font-mono">tsm</code> syntax in the simulator before running commands on a customer server.
                  </li>
                </ul>
              </div>
            </div>

            {/* Topic Web Search Bar + Quick Internal Match */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <form
                onSubmit={(e) => e.preventDefault()}
                className="flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={topicQuery}
                    onChange={(e) => setTopicQuery(e.target.value)}
                    placeholder="Enter any specific topic or error to search workbench & web (e.g. pg_wal, SAML 302, Data Cloud DMO, broken pipe)..."
                    aria-label="Enter a specific Tableau topic to search on the web"
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <a
                    href={webSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search Web</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={tableauHelpSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                  >
                    <span>Tableau Docs</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={salesforceHelpSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                  >
                    <span>Salesforce Help</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={knownIssuesSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                  >
                    <span>Known Issues</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </form>

              {trimmedTopic &&
                (topicMatches.processes.length > 0 ||
                  topicMatches.issues.length > 0 ||
                  topicMatches.briefs.length > 0 ||
                  topicMatches.impacts.length > 0) && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      Matching Workbench Entries:
                    </span>
                    {topicMatches.briefs.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onOpenCaseBriefs({ mode: 'briefs', briefId: b.id })}
                        className="px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 font-medium hover:border-emerald-500 cursor-pointer"
                      >
                        Brief: {b.shortLabel}
                      </button>
                    ))}
                    {topicMatches.impacts.map((imp) => (
                      <button
                        key={imp.id}
                        type="button"
                        onClick={() => onOpenCaseBriefs({ mode: 'impact', impactId: imp.id })}
                        className="px-2.5 py-1 rounded border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 font-medium hover:border-amber-500 cursor-pointer"
                      >
                        Impact: {imp.configTarget}
                      </button>
                    ))}
                    {topicMatches.processes.map((proc) => (
                      <button
                        key={proc.id}
                        type="button"
                        onClick={() => handleProcessPick(proc.id)}
                        className="px-2.5 py-1 rounded border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 font-medium hover:border-blue-500 cursor-pointer"
                      >
                        Process: {proc.shortName}
                      </button>
                    ))}
                    {topicMatches.issues.map((issue) => (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => onOpenKnownIssue(issue.id)}
                        className="px-2.5 py-1 rounded border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 font-medium hover:border-amber-500 cursor-pointer"
                      >
                        {issue.id}: {issue.product}
                      </button>
                    ))}
                  </div>
                )}

              {/* Separate Platform Sections Quick-Jump */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('tableau-cloud')}
                  className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <Cloud className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                      <span>Tableau Cloud</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      SaaS pods, Bridge pools &amp; 120m extracts
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('tableau-next')}
                  className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                      <span>Tableau Next</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      Data Cloud (Data 360), Semantics &amp; Agentforce
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('tableau-crm')}
                  className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <Database className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                      <span>Tableau CRM</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      CRM Analytics Sync, Recipes &amp; Predicates
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {visualMode === 'tableau-public' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Tableau Server Process Scenarios — Interactive Workbook
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Interactive Tableau Public workbook (Q9HRJNJM2). Open directly if your corporate network blocks embedded frames.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEmbedLoaded(false);
                  setEmbedKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Viz</span>
              </button>
              <a
                href={TABLEAU_PUBLIC_SHARE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0"
              >
                <span>Open on Tableau Public</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="relative w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden min-h-[520px] lg:min-h-[640px]">
            {!embedLoaded && (
              <div className="absolute inset-x-0 top-0 p-3 flex flex-wrap items-center justify-between gap-2 bg-slate-100/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 z-10">
                <span>
                  Loading visualization from <code className="font-mono">public.tableau.com</code>...
                </span>
              </div>
            )}
            <iframe
              key={embedKey}
              src={TABLEAU_PUBLIC_EMBED_URL}
              title="Tableau Server Process Scenarios Interactive Flow"
              onLoad={() => setEmbedLoaded(true)}
              className="w-full h-[520px] lg:h-[640px] border-0 bg-white"
              allowFullScreen
            />
          </div>

          <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Jump directly to a built-in Mermaid flow diagram:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {OFFICIAL_PROCESS_FLOWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleJumpToBuiltInFlow(item.id)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer whitespace-nowrap"
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Compact Single-Row Flow + Process Picker Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Official Tableau Server Process Flows"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
            >
              {OFFICIAL_PROCESS_FLOWS.map((item) => {
                const active = item.id === flow.id;
                return (
                  <button
                    key={item.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => handleSelectFlow(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label htmlFor="quick-process-picker" className="sr-only">
                Select Tableau process
              </label>
              <select
                id="quick-process-picker"
                aria-label="Select Tableau process"
                value={inspectedProcess.id}
                onChange={(e) => handleProcessPick(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 max-w-[220px]"
              >
                {TABLEAU_PROCESSES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortName} ({p.serviceName})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  if (activeStepIndex >= flow.hops.length - 1) setActiveStepIndex(0);
                  setDetailTab('step');
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play Flow'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleStepChange(0)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Main Split: Interactive Architecture Map / Mermaid Stage + Rich Selected Process Panel */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 space-y-4">
              {visualMode === 'map' ? (
                <InteractiveArchitectureMap
                  flow={flow}
                  activeStepIndex={activeStepIndex}
                  selectedProcessId={inspectedProcess.id}
                  onSelectProcess={handleProcessPick}
                />
              ) : (
                <DiagramErrorBoundary
                  fallback={
                    <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300">
                      Unable to render Mermaid SVG. Select any process from the dropdown above to inspect details.
                    </div>
                  }
                >
                  <Suspense
                    fallback={
                      <div className="h-[360px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                        Loading Mermaid Diagram...
                      </div>
                    }
                  >
                    <MermaidDiagram
                      definition={mermaidDefinition}
                      title={flow.title}
                      caption={`${flow.summary}`}
                      fallbackItems={mermaidFallbackItems}
                      onSelectProcess={handleProcessPick}
                    />
                  </Suspense>
                </DiagramErrorBoundary>
              )}

              {/* Compact Step Progress Bar directly under the diagram */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    Step {currentHop.stepNumber} / {flow.hops.length} · {currentHop.protocolPort}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                    {currentHop.title} ({currentHop.fromLabel} → {currentHop.toLabel})
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={activeStepIndex === 0}
                    onClick={() => handleStepChange(activeStepIndex - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeStepIndex === flow.hops.length - 1}
                    onClick={() => handleStepChange(activeStepIndex + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Rich Process Guide & Step Trace */}
            <aside className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {/* Switch between Selected Process Details and Flow Step Trace */}
              <div
                role="tablist"
                aria-label="Details Panel Mode"
                className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60"
              >
                <button
                  role="tab"
                  aria-selected={detailTab === 'process'}
                  type="button"
                  onClick={() => setDetailTab('process')}
                  className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap truncate cursor-pointer ${
                    detailTab === 'process'
                      ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-400 bg-white dark:bg-slate-900'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Process Guide: {inspectedProcess.shortName}
                </button>
                <button
                  role="tab"
                  aria-selected={detailTab === 'step'}
                  type="button"
                  onClick={() => setDetailTab('step')}
                  className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap truncate cursor-pointer ${
                    detailTab === 'step'
                      ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-400 bg-white dark:bg-slate-900'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Flow Step ({currentHop.stepNumber}/{flow.hops.length})
                </button>
              </div>

              {detailTab === 'process' ? (
                <div className="p-5 space-y-4 text-xs">
                  {/* Process Identity & Quick Jump */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {TIER_METADATA[inspectedProcess.tier].label} ·{' '}
                        <span className="font-mono">{inspectedProcess.serviceName}</span> ·{' '}
                        <span className="font-mono tabular-nums">{inspectedProcess.defaultPorts}</span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                        {inspectedProcess.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenInTopology(inspectedProcess.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Triage &amp; Notes</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Plain-English Role */}
                  <div className="space-y-1.5">
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {inspectedProcess.simpleSummary}
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                      {inspectedProcess.keyResponsibilities.slice(0, 3).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Dependencies & Blast Radius */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                      <span className="font-semibold">Dependencies &amp; Blast Radius</span>
                      <span className="font-mono tabular-nums">
                        {blastRadiusCount} downstream impacted if down
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                          Needs ({upstreamDeps.length})
                        </div>
                        {upstreamDeps.length === 0 ? (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Foundational (no upstream deps)
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {upstreamDeps.map((dep) => (
                              <button
                                key={dep.id}
                                type="button"
                                onClick={() => handleProcessPick(dep.id)}
                                className="px-2 py-1 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-200 hover:border-emerald-500 cursor-pointer"
                              >
                                {dep.shortName}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400 mb-1">
                          Used By ({downstreamDeps.length})
                        </div>
                        {downstreamDeps.length === 0 ? (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Edge consumer
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {downstreamDeps.map((dep) => (
                              <button
                                key={dep.id}
                                type="button"
                                onClick={() => handleProcessPick(dep.id)}
                                className="px-2 py-1 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 text-slate-800 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
                              >
                                {dep.shortName}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Logs, Keywords & Quick Failure Recovery */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Log Directory ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'})
                    </div>
                    <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <code className="font-mono text-slate-800 dark:text-slate-200 break-all">
                        {primaryLogDir}
                      </code>
                      <CopyButton text={primaryLogDir} compact />
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Top Keywords:{' '}
                      </span>
                      <span className="font-mono">
                        {inspectedProcess.keywords
                          .slice(0, 3)
                          .map((k) => k.term)
                          .join(' · ')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-red-50/60 dark:bg-red-950/25 border border-red-200/80 dark:border-red-900/60 text-slate-800 dark:text-slate-200">
                      <strong className="font-semibold text-red-800 dark:text-red-300">
                        If Down/Error:{' '}
                      </strong>
                      {inspectedProcess.failureModes.down.immediateAction}
                    </div>
                  </div>

                  {/* Key TSM Commands + Quick Terminal Runner */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Essential TSM Commands
                    </div>
                    <div className="space-y-1.5">
                      {inspectedProcess.tsmCommands.slice(0, 2).map((item) => (
                        <div
                          key={item.cmd}
                          className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <code className="font-mono text-blue-800 dark:text-blue-300 break-all">
                            {item.cmd}
                          </code>
                          <div className="flex items-center gap-1 shrink-0">
                            <CopyButton text={item.cmd} compact />
                            <button
                              type="button"
                              onClick={() => onRunTsmCommand(item.cmd)}
                              className="px-2 py-1 text-[11px] font-semibold rounded bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap cursor-pointer"
                            >
                              Simulate
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Type Any Command Right Here */}
                    <form onSubmit={handleQuickCmdSubmit} className="flex items-center gap-1.5 pt-1">
                      <div className="flex-1 relative">
                        <Terminal className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={quickCmd}
                          onChange={(e) => setQuickCmd(e.target.value)}
                          placeholder="Type a TSM command (e.g. tsm status -v)..."
                          aria-label="Type a TSM command to run in simulator"
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Run CLI
                      </button>
                    </form>
                  </div>

                  {/* Official Docs & Linked KB */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    {officialDocs[0] && (
                      <a
                        href={getDocUrl(officialDocs[0], workspace.osPreference)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
                      >
                        <span>Docs: {officialDocs[0].title}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {kbArticles[0] && (
                      <a
                        href={getKbUrl(kbArticles[0], workspace.osPreference)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
                      >
                        <span>KB: {kbArticles[0].category}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-5 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                      {flow.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {flow.summary}
                    </p>
                  </div>

                  <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-3.5 space-y-2.5 text-xs">
                    <div className="font-semibold text-blue-800 dark:text-blue-300">
                      Step {currentHop.stepNumber}: {currentHop.title}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {currentHop.description}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-blue-200/70 dark:border-blue-900/70">
                      <code className="font-mono text-slate-900 dark:text-slate-100 break-all">
                        Log: {currentHop.logToInspect}
                      </code>
                      <CopyButton text={currentHop.logToInspect} compact />
                    </div>
                    <div>
                      <span className="font-semibold text-red-700 dark:text-red-400">
                        Failure signal:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {currentHop.failureSignal}
                      </span>
                    </div>
                  </div>

                  <ol className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                    {flow.hops.map((hop, idx) => {
                      const isCurrent = idx === activeStepIndex;
                      return (
                        <li key={hop.stepNumber}>
                          <button
                            type="button"
                            onClick={() => handleStepChange(idx)}
                            className={`w-full text-left py-2 px-2 flex items-start gap-2.5 transition-colors cursor-pointer rounded-md ${
                              isCurrent
                                ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-50'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span
                              className={`text-xs font-mono font-semibold tabular-nums mt-0.5 shrink-0 ${
                                isCurrent ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400'
                              }`}
                            >
                              0{hop.stepNumber}.
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{hop.title}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {hop.fromLabel} → {hop.toLabel}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
