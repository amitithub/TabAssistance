import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Network,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';
import {
  buildSalesforcePortalFilterUrl,
  computeKnownIssueCounts,
  getKnownIssueById,
  KNOWN_ISSUE_STATUSES,
  mergeSyncedKnownIssues,
  TABLEAU_PRODUCTS,
} from '../data/knownIssues';
import { getProcessById } from '../data/processes';
import { KnownIssueStatus, TableauKnownIssue, TableauProduct } from '../types/tableau';

export interface KnownIssuesSyncMetadata {
  lastSyncedAt: string | null;
  portalSummary: string | null;
  citations: Array<{ url: string; title?: string }>;
}

interface KnownIssuesViewProps {
  issues: TableauKnownIssue[];
  syncMeta: KnownIssuesSyncMetadata;
  onUpdateSyncedIssues: (
    nextIssues: TableauKnownIssue[],
    nextMeta: KnownIssuesSyncMetadata,
  ) => void;
  selectedIssueId: string | null;
  onSelectIssue: (issueId: string | null) => void;
  onOpenProcess: (processId: string) => void;
  onRunTsmCommand: (command: string) => void;
}

const STATUS_STYLE: Record<KnownIssueStatus, string> = {
  'Solution Deployed':
    'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900',
  'Solution Scheduled':
    'text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900',
  'Solution in Progress':
    'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900',
  'In Review':
    'text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900',
};

function StatusIcon({ status }: { status: KnownIssueStatus }) {
  if (status === 'Solution Deployed') return <CheckCircle2 className="w-3 h-3" />;
  if (status === 'Solution Scheduled' || status === 'Solution in Progress') {
    return <Clock className="w-3 h-3" />;
  }
  return <AlertTriangle className="w-3 h-3" />;
}

export function KnownIssuesView({
  issues,
  syncMeta,
  onUpdateSyncedIssues,
  selectedIssueId,
  onSelectIssue,
  onOpenProcess,
  onRunTsmCommand,
}: KnownIssuesViewProps) {
  const [productFilter, setProductFilter] = useState<TableauProduct | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<KnownIssueStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const selectedIssue: TableauKnownIssue | undefined = useMemo(
    () => (selectedIssueId ? getKnownIssueById(selectedIssueId, issues) : undefined),
    [selectedIssueId, issues],
  );

  // Sync URL hash cleanly with selected Known Issue article
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (selectedIssue) {
      const targetHash = `#/known-issues/${selectedIssue.id}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    } else if (window.location.hash !== '#/known-issues') {
      window.history.replaceState(null, '', '#/known-issues');
    }
  }, [selectedIssue]);

  const counts = useMemo(() => computeKnownIssueCounts(issues), [issues]);

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter((issue) => {
      if (productFilter !== 'all' && issue.product !== productFilter) return false;
      if (statusFilter !== 'all' && issue.status !== statusFilter) return false;
      if (!q) return true;
      return (
        issue.id.toLowerCase().includes(q) ||
        issue.title.toLowerCase().includes(q) ||
        issue.product.toLowerCase().includes(q) ||
        issue.status.toLowerCase().includes(q) ||
        issue.salesforceCategory.toLowerCase().includes(q) ||
        issue.symptom.toLowerCase().includes(q) ||
        issue.rootCause.toLowerCase().includes(q) ||
        issue.affectedVersions.toLowerCase().includes(q) ||
        issue.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [issues, productFilter, statusFilter, query]);

  const livePortalUrl = useMemo(
    () => buildSalesforcePortalFilterUrl(productFilter, statusFilter, query),
    [productFilter, statusFilter, query],
  );

  const handleSyncLiveSalesforce = async () => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const response = await fetch('/api/known-issues/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: productFilter,
          status: statusFilter,
          query: query.trim(),
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        syncedAt?: string;
        portalSummary?: string;
        issues?: TableauKnownIssue[];
        citations?: Array<{ url: string; title?: string }>;
      };
      if (!response.ok) {
        throw new Error(
          payload.error || `Sync failed with HTTP ${response.status}`,
        );
      }
      const incoming = Array.isArray(payload.issues) ? payload.issues : [];
      const merged = mergeSyncedKnownIssues(issues, incoming);
      onUpdateSyncedIssues(merged, {
        lastSyncedAt: payload.syncedAt ?? new Date().toISOString(),
        portalSummary:
          payload.portalSummary ??
          `Synced ${incoming.length} live Salesforce Known Issues records.`,
        citations: Array.isArray(payload.citations) ? payload.citations : [],
      });
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Unable to sync live Salesforce Known Issues right now.',
      );
    } finally {
      setIsSyncing(false);
    }
  };

  // Routed Article Detail Page
  if (selectedIssue) {
    const relatedProcess = selectedIssue.relatedProcessId
      ? getProcessById(selectedIssue.relatedProcessId)
      : undefined;
    const siblingIssues = issues.filter(
      (i) => i.product === selectedIssue.product && i.id !== selectedIssue.id,
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectIssue(null)}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Known Issues</span>
          </button>

          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Route: #/known-issues/{selectedIssue.id}
          </div>
        </div>

        <article
          aria-label={`Known Issue Article ${selectedIssue.id}`}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-7 space-y-6"
        >
          <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold px-2.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                {selectedIssue.id}
              </span>
              <span className="font-semibold text-blue-700 dark:text-blue-300">
                {selectedIssue.salesforceCategory}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded border font-semibold ${STATUS_STYLE[selectedIssue.status]}`}
              >
                <StatusIcon status={selectedIssue.status} />
                <span>{selectedIssue.status}</span>
              </span>
              {selectedIssue.workaroundAvailable && (
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  · Workaround Available
                </span>
              )}
              {selectedIssue.syncSource === 'live-salesforce-sync' && (
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  · Synced Live from Salesforce
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {selectedIssue.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedIssue.summary}
            </p>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <dt className="font-semibold text-slate-500 dark:text-slate-400">
                  Found in Release / Affected
                </dt>
                <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                  {selectedIssue.affectedVersions}
                </dd>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <dt className="font-semibold text-slate-500 dark:text-slate-400">
                  Resolution / Fixed In
                </dt>
                <dd className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                  {selectedIssue.fixedIn}
                </dd>
              </div>
            </dl>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="p-4 rounded-xl bg-red-50/60 dark:bg-red-950/20 border border-red-200 dark:border-red-900/60 space-y-1.5">
              <h2 className="text-xs font-semibold text-red-800 dark:text-red-300">
                Observed Symptom (Repro)
              </h2>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedIssue.symptom}
              </p>
            </section>

            <section className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Root Cause
              </h2>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedIssue.rootCause}
              </p>
            </section>
          </div>

          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Workaround &amp; Resolution Steps
            </h2>
            <ol className="space-y-2">
              {selectedIssue.workaroundSteps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200"
                >
                  <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
            <a
              href={selectedIssue.officialHelpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors"
            >
              <span>Official Doc: {selectedIssue.officialDocTitle}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <a
              href={selectedIssue.officialIssuesPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>Search in Official Salesforce Known Issues</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {relatedProcess && (
              <button
                type="button"
                onClick={() => onOpenProcess(relatedProcess.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
              >
                <Network className="w-3.5 h-3.5" />
                <span>Inspect {relatedProcess.shortName}</span>
              </button>
            )}

            {selectedIssue.suggestedTsmCommand && (
              <button
                type="button"
                onClick={() => onRunTsmCommand(selectedIssue.suggestedTsmCommand!)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Run Command in TSM Simulator</span>
              </button>
            )}
          </footer>
        </article>

        {siblingIssues.length > 0 && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              More Known Issues for {selectedIssue.product}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {siblingIssues.map((sib) => (
                <button
                  key={sib.id}
                  type="button"
                  onClick={() => onSelectIssue(sib.id)}
                  className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                      {sib.id}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">{sib.status}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {sib.title}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // Known Issues Directory & Live Sync View
  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="space-y-1 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Tableau Known Issues Across All Products
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Synced workbench directory (<span className="font-mono tabular-nums font-semibold">{counts.total}</span> articles loaded across 9 Tableau products) mapped directly to Salesforce Known Issues statuses. Use <strong>Sync Live Issues</strong> to pull current portal records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSyncing}
            onClick={handleSyncLiveSalesforce}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 hover:border-blue-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing Salesforce...' : 'Sync Live Issues'}</span>
          </button>

          <a
            href={livePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap"
          >
            <span>Open Filtered Live Portal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Sync Metadata & Error Feedback */}
      {(syncMeta.lastSyncedAt || syncError) && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2 ${
            syncError
              ? 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
              : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          {syncError ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Live Sync Notice:</strong> {syncError} Showing all{' '}
                <span className="font-mono tabular-nums">{counts.total}</span> curated Salesforce Known Issue articles below.
              </span>
              <a
                href={livePortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Open issues.salesforce.com</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {syncMeta.portalSummary}
                </span>
                <span className="font-mono text-[11px] opacity-80">
                  Last synced: {new Date(syncMeta.lastSyncedAt!).toLocaleTimeString()}
                </span>
              </div>
              {syncMeta.citations.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-medium opacity-85">Grounded Sources:</span>
                  {syncMeta.citations.slice(0, 4).map((c) => (
                    <a
                      key={c.url}
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline inline-flex items-center gap-1"
                    >
                      <span>{c.title || c.url}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Salesforce Status Counts + Product Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5">
        {/* Status Summary Counter Strip */}
        <div
          role="group"
          aria-label="Filter Known Issues by Salesforce Status"
          className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap tabular-nums cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
            }`}
          >
            All Statuses ({counts.total})
          </button>
          {KNOWN_ISSUE_STATUSES.map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap tabular-nums cursor-pointer ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700'
                    : `${STATUS_STYLE[st]} hover:opacity-90`
                }`}
              >
                <span>{st}</span>
                <span>({counts.byStatus[st]})</span>
              </button>
            );
          })}
        </div>

        {/* Product Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by Tableau Product">
          <button
            type="button"
            onClick={() => setProductFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap tabular-nums cursor-pointer ${
              productFilter === 'all'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Products ({counts.byProduct.all})
          </button>
          {TABLEAU_PRODUCTS.map((product) => (
            <button
              key={product}
              type="button"
              onClick={() => setProductFilter(product)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap tabular-nums cursor-pointer ${
                productFilter === product
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {product.replace('Tableau ', '')} ({counts.byProduct[product] ?? 0})
            </button>
          ))}
        </div>

        {/* Search & Status Dropdown */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Work Item ID (W-18240911), error text, product, status, or version..."
              aria-label="Search known issues across Tableau products"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as KnownIssueStatus | 'all')}
            aria-label="Filter known issues by status"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Statuses ({counts.total})</option>
            {KNOWN_ISSUE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st} ({counts.byStatus[st]})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results Count Strip */}
      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center justify-between gap-2">
        <span>
          Showing <strong className="text-slate-900 dark:text-slate-100">{filteredIssues.length}</strong>{' '}
          matching Known Issues out of <strong className="text-slate-900 dark:text-slate-100">{counts.total}</strong> synced workbench entries
        </span>
        {(productFilter !== 'all' || statusFilter !== 'all' || query.trim()) && (
          <button
            type="button"
            onClick={() => {
              setProductFilter('all');
              setStatusFilter('all');
              setQuery('');
            }}
            className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Results List */}
      {filteredIssues.length === 0 ? (
        <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-500 dark:text-slate-400 space-y-3">
          <p>No known issues match your current product, status, or keyword filter.</p>
          <a
            href={livePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white"
          >
            <span>Search Live on Salesforce Known Issues</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredIssues.map((issue) => (
            <button
              key={issue.id}
              type="button"
              onClick={() => onSelectIssue(issue.id)}
              className="text-left p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                      {issue.id}
                    </span>
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      {issue.product}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${STATUS_STYLE[issue.status]}`}
                  >
                    {issue.status}
                  </span>
                </div>

                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {issue.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {issue.summary}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono truncate">Affected: {issue.affectedVersions}</span>
                <span className="font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                  Open Article →
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
