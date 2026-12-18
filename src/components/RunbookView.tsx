import { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, ExternalLink, RotateCcw, Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { getKbUrl, KNOWLEDGE_BASE_ARTICLES } from '../data/knowledgeBase';
import { getDocUrl, PROCESS_OFFICIAL_DOCS } from '../data/officialDocs';
import { getProcessById, TABLEAU_PROCESSES, TIER_METADATA } from '../data/processes';
import { filterProcesses } from '../lib/validation';
import { KnowledgeBaseArticle, ProcessState, ProcessTier } from '../types/tableau';
import { CopyButton } from './CopyButton';

interface RunbookViewProps {
  onOpenProcess: (processId: string) => void;
}

const QUICK_KEYWORDS = [
  'OutOfMemoryError',
  '502 Bad Gateway',
  'pg_wal',
  'fsync',
  'Session ended by server',
  'Trusted Storage',
  'Stale file handle',
  '1069',
];

const KB_CATEGORIES: readonly ('all' | KnowledgeBaseArticle['category'])[] = [
  'all',
  'Service Outage',
  'Authentication & SSO',
  'Extracts & Storage',
  'TSM & Diagnostics',
  'Licensing & HA',
];

export function RunbookView({ onOpenProcess }: RunbookViewProps) {
  const { workspace, toggleBookmark } = useWorkspace();
  const [activeTab, setActiveTab] = useState<'processes' | 'kb'>('processes');
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState<ProcessTier | 'all'>('all');
  const [failureState, setFailureState] = useState<Exclude<ProcessState, 'healthy'> | 'all'>('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [kbCategory, setKbCategory] = useState<'all' | KnowledgeBaseArticle['category']>('all');

  const filteredProcesses = useMemo(
    () =>
      filterProcesses(TABLEAU_PROCESSES, {
        query,
        tier,
        failureState,
        onlyBookmarked,
        bookmarkedIds: workspace.bookmarkedProcessIds,
      }),
    [query, tier, failureState, onlyBookmarked, workspace.bookmarkedProcessIds],
  );

  const filteredKb = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KNOWLEDGE_BASE_ARTICLES.filter((article) => {
      if (kbCategory !== 'all' && article.category !== kbCategory) return false;
      if (!q) return true;
      const haystack = [
        article.title,
        article.symptom,
        article.rootCause,
        ...article.resolutionSteps,
        ...article.keywords,
        ...article.affectedProcessIds,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, kbCategory]);

  const hasFilters =
    query.trim().length > 0 ||
    tier !== 'all' ||
    failureState !== 'all' ||
    onlyBookmarked ||
    kbCategory !== 'all';

  const resetFilters = () => {
    setQuery('');
    setTier('all');
    setFailureState('all');
    setOnlyBookmarked(false);
    setKbCategory('all');
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-mode Tab Switch */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Process Runbook &amp; Knowledge Base
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Search official Tableau log directories, grep keywords, or symptom-to-resolution Knowledge Base articles.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Runbook Mode"
          className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start lg:self-auto"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'processes'}
            type="button"
            onClick={() => setActiveTab('processes')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'processes'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Process Runbooks ({filteredProcesses.length})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'kb'}
            type="button"
            onClick={() => setActiveTab('kb')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'kb'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Knowledge Base Articles ({filteredKb.length})
          </button>
        </div>
      </div>

      {/* Ziplogs Quick Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          <strong className="text-slate-900 dark:text-slate-100">Collect Cluster Logs:</strong>{' '}
          Outputs to{' '}
          <code className="font-mono text-slate-800 dark:text-slate-200">
            {workspace.osPreference === 'linux'
              ? '/var/opt/tableau/tableau_server/data/tabsvc/files/log-archives/'
              : 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\files\\log-archives\\'}
          </code>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <code className="text-xs font-mono px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-blue-800 dark:text-blue-300">
            tsm maintenance ziplogs -a -f logs.zip
          </code>
          <CopyButton text="tsm maintenance ziplogs -a -f logs.zip" compact />
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search error keyword, process, log file, or KB symptom (e.g. pg_wal, 1069, 502)..."
              aria-label="Search Tableau processes and log keywords"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          {activeTab === 'processes' ? (
            <>
              <div className="md:col-span-3">
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value as ProcessTier | 'all')}
                  aria-label="Filter by architectural tier"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Tiers ({TABLEAU_PROCESSES.length})</option>
                  {(Object.keys(TIER_METADATA) as ProcessTier[]).map((t) => (
                    <option key={t} value={t}>
                      {TIER_METADATA[t].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <select
                  value={failureState}
                  onChange={(e) =>
                    setFailureState(e.target.value as Exclude<ProcessState, 'healthy'> | 'all')
                  }
                  aria-label="Filter by failure state"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Failure States</option>
                  <option value="error">Error State</option>
                  <option value="unavailable">Unavailable State</option>
                  <option value="down">Down State</option>
                </select>
              </div>
            </>
          ) : (
            <div className="md:col-span-6">
              <select
                value={kbCategory}
                onChange={(e) =>
                  setKbCategory(e.target.value as 'all' | KnowledgeBaseArticle['category'])
                }
                aria-label="Filter Knowledge Base category"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {KB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? `All KB Categories (${KNOWLEDGE_BASE_ARTICLES.length})` : cat}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Quick Keyword Pills & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Quick match:</span>
            {QUICK_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => setQuery(kw)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors cursor-pointer ${
                  query === kw
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {kw}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'processes' && (
              <button
                type="button"
                onClick={() => setOnlyBookmarked((b) => !b)}
                aria-pressed={onlyBookmarked}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  onlyBookmarked
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${onlyBookmarked ? 'fill-current' : ''}`} />
                <span>Bookmarked</span>
              </button>
            )}
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {activeTab === 'processes' ? (
        <>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredProcesses.length} of {TABLEAU_PROCESSES.length} Tableau Server processes
          </div>

          {filteredProcesses.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No matching Tableau processes or log keywords found
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Filters</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {filteredProcesses.map((proc) => {
                const logPath =
                  workspace.osPreference === 'linux' ? proc.logs.linux[0] : proc.logs.windows[0];
                const primaryDoc = PROCESS_OFFICIAL_DOCS[proc.id]?.[0];
                const isBookmarked = workspace.bookmarkedProcessIds.includes(proc.id);
                const activeMode = failureState === 'all' ? 'error' : failureState;

                return (
                  <article key={proc.id} className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{TIER_METADATA[proc.tier].label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{proc.serviceName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{proc.defaultPorts}</span>
                        </div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                          {proc.name}
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                          {proc.simpleSummary}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleBookmark(proc.id)}
                          aria-label={`Bookmark ${proc.name}`}
                          className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                            isBookmarked
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenProcess(proc.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Inspect in Topology</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                      <div className="lg:col-span-5 space-y-1.5">
                        <div className="font-semibold text-slate-500 dark:text-slate-400">
                          Log Directory
                        </div>
                        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                          <code className="font-mono text-slate-800 dark:text-slate-200 break-all">
                            {logPath}
                          </code>
                          <CopyButton text={logPath} compact />
                        </div>
                        <div className="font-mono text-slate-500 dark:text-slate-400">
                          {proc.logs.primaryFiles.join(' · ')}
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-1.5">
                        <div className="font-semibold text-slate-500 dark:text-slate-400 capitalize">
                          {activeMode} State — First Triage Step
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {proc.failureModes[activeMode].immediateAction}
                        </p>
                        {primaryDoc && (
                          <a
                            href={getDocUrl(primaryDoc, workspace.osPreference)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
                          >
                            <span>Docs: {primaryDoc.title}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      <div className="lg:col-span-3 space-y-1.5">
                        <div className="font-semibold text-slate-500 dark:text-slate-400">
                          Log Keywords
                        </div>
                        <ul className="space-y-1">
                          {proc.keywords.slice(0, 3).map((kw) => (
                            <li key={kw.term} className="font-mono text-slate-800 dark:text-slate-200 truncate">
                              {kw.term}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredKb.length} of {KNOWLEDGE_BASE_ARTICLES.length} Tableau Knowledge Base articles
          </div>

          {filteredKb.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No Knowledge Base articles match your search
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Filters</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredKb.map((article) => (
                <article
                  key={article.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {article.category} · {article.source}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                      {article.title}
                    </h2>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">Symptom: </strong>
                      {article.symptom}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">Root Cause: </strong>
                      {article.rootCause}
                    </p>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Resolution Steps
                      </div>
                      <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {article.resolutionSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {article.affectedProcessIds.slice(0, 3).map((pid) => {
                        const proc = getProcessById(pid);
                        if (!proc) return null;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => onOpenProcess(pid)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                          >
                            {proc.shortName}
                          </button>
                        );
                      })}
                    </div>

                    <a
                      href={getKbUrl(article, workspace.osPreference)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
                    >
                      <span>Official Article</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
