import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  Network,
  RotateCcw,
  Search,
  Sliders,
  Terminal,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  CASE_BRIEF_TOPICS,
  CONFIG_IMPACT_SCENARIOS,
  SUPPORT_DOMAINS,
} from '../data/caseBriefsAndImpact';
import { getKnownIssueById } from '../data/knownIssues';
import { getProcessById } from '../data/processes';
import {
  CaseBriefTopic,
  ConfigImpactScenario,
  RestartImpactLevel,
  SupportDomainId,
} from '../types/tableau';
import { CopyButton } from './CopyButton';

export type CaseBriefsTabMode = 'briefs' | 'impact';

interface CaseBriefsViewProps {
  initialMode?: CaseBriefsTabMode;
  initialBriefId?: string | null;
  initialImpactId?: string | null;
  onOpenProcess: (processId: string) => void;
  onRunTsmCommand: (command: string) => void;
  onOpenKnownIssue: (issueId: string) => void;
}

const RESTART_TONE: Record<RestartImpactLevel, string> = {
  'full-restart':
    'text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900',
  'service-restart':
    'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900',
  'dynamic-online':
    'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900',
  'cloud-tenant-live':
    'text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900',
};

export function CaseBriefsView({
  initialMode = 'briefs',
  initialBriefId = null,
  initialImpactId = null,
  onOpenProcess,
  onRunTsmCommand,
  onOpenKnownIssue,
}: CaseBriefsViewProps) {
  const { workspace } = useWorkspace();
  const [mode, setMode] = useState<CaseBriefsTabMode>(initialMode);
  const [domainFilter, setDomainFilter] = useState<SupportDomainId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBriefId, setSelectedBriefId] = useState<string>(
    initialBriefId ?? CASE_BRIEF_TOPICS[0].id,
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    initialImpactId ?? CONFIG_IMPACT_SCENARIOS[0].id,
  );

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialBriefId) setSelectedBriefId(initialBriefId);
  }, [initialBriefId]);

  useEffect(() => {
    if (initialImpactId) setSelectedScenarioId(initialImpactId);
  }, [initialImpactId]);

  const q = searchQuery.trim().toLowerCase();

  const filteredBriefs = useMemo(() => {
    return CASE_BRIEF_TOPICS.filter((topic) => {
      if (domainFilter !== 'all' && topic.domain !== domainFilter) return false;
      if (!q) return true;
      return `${topic.title} ${topic.shortLabel} ${topic.thirtySecondSummary} ${topic.mustKnowFirst.join(' ')} ${topic.commonTraps.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [domainFilter, q]);

  const filteredScenarios = useMemo(() => {
    return CONFIG_IMPACT_SCENARIOS.filter((item) => {
      if (domainFilter !== 'all' && item.domain !== domainFilter) return false;
      if (!q) return true;
      return `${item.scenarioTitle} ${item.useCaseTrigger} ${item.configTarget} ${item.recommendedChange} ${item.userSessionImpact} ${item.resourceTradeoff}`
        .toLowerCase()
        .includes(q);
    });
  }, [domainFilter, q]);

  const activeBrief: CaseBriefTopic | undefined = useMemo(() => {
    return (
      filteredBriefs.find((b) => b.id === selectedBriefId) ??
      filteredBriefs[0]
    );
  }, [filteredBriefs, selectedBriefId]);

  const activeScenario: ConfigImpactScenario | undefined = useMemo(() => {
    return (
      filteredScenarios.find((s) => s.id === selectedScenarioId) ??
      filteredScenarios[0]
    );
  }, [filteredScenarios, selectedScenarioId]);

  const resetFilters = () => {
    setDomainFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switch */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Case Briefs &amp; Configuration Impact Explorer
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            30-second pre-triage essentials every support engineer should know before a case, plus scenario-by-scenario configuration change impact and rollback guidance.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Case Briefs and Configuration Impact Modes"
          className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shrink-0"
        >
          <button
            role="tab"
            aria-selected={mode === 'briefs'}
            type="button"
            onClick={() => setMode('briefs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'briefs'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <BookOpenCheck className="w-3.5 h-3.5" />
            <span>Case Briefs ({CASE_BRIEF_TOPICS.length})</span>
          </button>
          <button
            role="tab"
            aria-selected={mode === 'impact'}
            type="button"
            onClick={() => setMode('impact')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'impact'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Config Impact Explorer ({CONFIG_IMPACT_SCENARIOS.length})</span>
          </button>
        </div>
      </div>

      {/* Domain Filter & Live Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div
          role="group"
          aria-label="Filter by support domain"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setDomainFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
              domainFilter === 'all'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Domains
          </button>
          {SUPPORT_DOMAINS.map((dom) => (
            <button
              key={dom.id}
              type="button"
              onClick={() => setDomainFilter(dom.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
                domainFilter === dom.id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {dom.shortLabel}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              mode === 'briefs'
                ? 'Filter topics by error, log, SAML, Hyper, pg_wal, Bridge pool, Data Cloud...'
                : 'Search TSM key or scenario (e.g. gateway.timeout, hyper.memory_limit, SAML, failover)...'
            }
            aria-label="Search case briefs and configuration impact scenarios"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Mode 1: Case Briefs (Must-Know Pre-Triage Essentials) */}
      {mode === 'briefs' ? (
        filteredBriefs.length === 0 || !activeBrief ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              No case briefs match your current filter.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Topic Selector List */}
            <aside className="xl:col-span-4 space-y-2">
              {filteredBriefs.map((topic) => {
                const selected = topic.id === activeBrief.id;
                const domainMeta = SUPPORT_DOMAINS.find((d) => d.id === topic.domain);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedBriefId(topic.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-600 dark:border-blue-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {domainMeta?.shortLabel} · {topic.mustKnowFirst.length} essentials
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {topic.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {topic.thirtySecondSummary}
                    </p>
                  </button>
                );
              })}
            </aside>

            {/* Active 30-Second Brief Reading Pane */}
            <article className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-6">
              <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-blue-700 dark:text-blue-400">
                  {SUPPORT_DOMAINS.find((d) => d.id === activeBrief.domain)?.label} · 30-Second Pre-Triage Brief
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {activeBrief.title}
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeBrief.thirtySecondSummary}
                </p>
              </header>

              {/* Must Know Before Troubleshooting */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  What Every Support Engineer Must Know First
                </h3>
                <ul className="space-y-2 text-sm text-slate-800 dark:text-slate-200">
                  {activeBrief.mustKnowFirst.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
                    >
                      <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{point}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Common Traps */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Common Traps That Waste Time on Live Calls</span>
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {activeBrief.commonTraps.map((trap) => (
                    <li key={trap} className="leading-relaxed">
                      {trap}
                    </li>
                  ))}
                </ul>
              </section>

              {/* First Diagnostic Checks */}
              <section className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    First 2 Diagnostic Checks ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'})
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {activeBrief.firstChecks.map((check, idx) => {
                    const cmdOrPath =
                      workspace.osPreference === 'linux'
                        ? check.commandOrLog.linux
                        : check.commandOrLog.windows;
                    return (
                      <div
                        key={check.step}
                        className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2 text-xs"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {idx + 1}. {check.step}
                        </div>
                        <div className="flex items-center justify-between gap-2 p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <code className="font-mono text-blue-800 dark:text-blue-300 break-all">
                            {cmdOrPath}
                          </code>
                          <CopyButton text={cmdOrPath} compact />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Cross-Links to Topology, Config Impact & Known Issues */}
              <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    Inspect Architecture:
                  </span>
                  {activeBrief.relatedProcessIds.map((pid) => {
                    const proc = getProcessById(pid);
                    if (!proc) return null;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => onOpenProcess(pid)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-500 font-medium cursor-pointer"
                      >
                        <Network className="w-3 h-3 text-blue-700 dark:text-blue-400" />
                        <span>{proc.shortName}</span>
                      </button>
                    );
                  })}
                </div>

                {activeBrief.relatedImpactIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      Check Config Impact:
                    </span>
                    {activeBrief.relatedImpactIds.map((impId) => {
                      const imp = CONFIG_IMPACT_SCENARIOS.find((s) => s.id === impId);
                      if (!imp) return null;
                      return (
                        <button
                          key={impId}
                          type="button"
                          onClick={() => {
                            setSelectedScenarioId(imp.id);
                            setMode('impact');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:border-amber-500 font-medium cursor-pointer"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>{imp.configTarget}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeBrief.relatedKnownIssueIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      Known Issues:
                    </span>
                    {activeBrief.relatedKnownIssueIds.map((issueId) => {
                      const issue = getKnownIssueById(issueId);
                      if (!issue) return null;
                      return (
                        <button
                          key={issueId}
                          type="button"
                          onClick={() => onOpenKnownIssue(issue.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 hover:border-blue-500 font-medium cursor-pointer"
                        >
                          <span className="font-mono">{issue.id}</span>
                          <span>· {issue.status}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </footer>
            </article>
          </div>
        )
      ) : /* Mode 2: Configuration Change Impact Explorer */
      filteredScenarios.length === 0 || !activeScenario ? (
        <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No configuration impact scenarios match your search.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Scenario Picker List */}
          <aside className="xl:col-span-5 space-y-2.5">
            {filteredScenarios.map((scenario) => {
              const selected = scenario.id === activeScenario.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => setSelectedScenarioId(scenario.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    selected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-600 dark:border-blue-500'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 truncate">
                      {scenario.configTarget}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border font-semibold shrink-0 ${RESTART_TONE[scenario.restartImpact]}`}
                    >
                      {scenario.restartImpact === 'full-restart'
                        ? 'Full Restart'
                        : scenario.restartImpact === 'service-restart'
                          ? 'Service Impact'
                          : scenario.restartImpact === 'dynamic-online'
                            ? 'Online Safe'
                            : 'Cloud Live'}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {scenario.scenarioTitle}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {scenario.useCaseTrigger}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Detailed Scenario Impact Analysis Pane */}
          <article
            aria-label={`Configuration Impact Analysis for ${activeScenario.configTarget}`}
            className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                  {activeScenario.configTarget}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded border font-semibold ${RESTART_TONE[activeScenario.restartImpact]}`}
                >
                  {activeScenario.restartLabel}
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                {activeScenario.scenarioTitle}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-slate-100">Use Case / Trigger: </strong>
                {activeScenario.useCaseTrigger}
              </p>
            </header>

            {/* Before vs After Baseline Comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                <div className="font-bold text-slate-500 dark:text-slate-400">
                  Before Change (Baseline)
                </div>
                <div className="text-slate-900 dark:text-slate-100 font-medium leading-relaxed">
                  {activeScenario.beforeBaseline}
                </div>
              </div>
              <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 space-y-1">
                <div className="font-bold text-blue-800 dark:text-blue-300">
                  After Applying Change
                </div>
                <div className="text-slate-900 dark:text-slate-100 font-medium leading-relaxed">
                  {activeScenario.afterChange}
                </div>
              </div>
            </div>

            {/* Operational Impact Breakdown */}
            <div className="space-y-3 text-xs sm:text-sm">
              <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/25 space-y-1">
                <div className="font-bold text-amber-900 dark:text-amber-200">
                  User Session &amp; Downtime Impact
                </div>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  {activeScenario.userSessionImpact}
                </p>
              </div>

              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-1">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  CPU / RAM / Concurrency Trade-off
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeScenario.resourceTradeoff}
                </p>
              </div>
            </div>

            {/* Recommended Command + Verification + Rollback */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="space-y-1.5">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Recommended Command / Action
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <code className="font-mono text-blue-800 dark:text-blue-300 break-all">
                    {activeScenario.recommendedChange}
                  </code>
                  <CopyButton text={activeScenario.recommendedChange} compact />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="font-bold text-slate-600 dark:text-slate-400">
                    Verify After Change
                  </div>
                  <code className="block p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-800 dark:text-slate-200 break-all">
                    {activeScenario.verificationCheck}
                  </code>
                </div>
                <div className="space-y-1">
                  <div className="font-bold text-slate-600 dark:text-slate-400">
                    Rollback Path
                  </div>
                  <code className="block p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-800 dark:text-slate-200 break-all">
                    {activeScenario.rollbackAction}
                  </code>
                </div>
              </div>
            </div>

            {/* Affected Processes & Actions */}
            <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Affected Processes:
                </span>
                {activeScenario.affectedProcesses.map((pid) => {
                  const proc = getProcessById(pid);
                  if (!proc) return null;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onOpenProcess(pid)}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-500 font-medium cursor-pointer"
                    >
                      {proc.shortName}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeScenario.simulatorCommand && (
                  <button
                    type="button"
                    onClick={() => onRunTsmCommand(activeScenario.simulatorCommand!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold cursor-pointer"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Test in TSM Simulator</span>
                  </button>
                )}
                <a
                  href={activeScenario.officialDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-blue-500 font-semibold"
                >
                  <span>Official Doc</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
}
