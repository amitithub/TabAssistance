import { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Plus,
  PowerOff,
  RotateCcw,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { getKbArticlesForProcess, getKbUrl } from '../data/knowledgeBase';
import { getDocUrl, PROCESS_OFFICIAL_DOCS } from '../data/officialDocs';
import { getBlastRadiusIds, getDirectDependents, getProcessById, TIER_METADATA } from '../data/processes';
import { PlatformId, ProcessState, TableauProcess } from '../types/tableau';
import { CopyButton } from './CopyButton';

type InspectorTab = 'overview' | 'dependencies' | 'logs' | 'kb' | 'checklist' | 'notes';

interface ProcessInspectorProps {
  process: TableauProcess;
  simulatedState: ProcessState;
  onChangeSimulatedState: (state: ProcessState) => void;
  onSelectProcess: (processId: string) => void;
  onRunTsmCommand?: (command: string) => void;
}

const STATE_OPTIONS: { id: ProcessState; label: string }[] = [
  { id: 'healthy', label: 'Healthy' },
  { id: 'error', label: 'Error' },
  { id: 'unavailable', label: 'Unavailable' },
  { id: 'down', label: 'Down' },
];

export function ProcessInspector({
  process,
  simulatedState,
  onChangeSimulatedState,
  onSelectProcess,
  onRunTsmCommand,
}: ProcessInspectorProps) {
  const {
    workspace,
    notes,
    toggleBookmark,
    toggleChecklistStep,
    clearProcessChecklist,
    saveNote,
    deleteNote,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<InspectorTab>('overview');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteEnv, setNoteEnv] = useState<'all' | PlatformId>('all');
  const [noteError, setNoteError] = useState<string | null>(null);

  const isBookmarked = workspace.bookmarkedProcessIds.includes(process.id);
  const directDependents = getDirectDependents(process.id);
  const blastRadiusIds = getBlastRadiusIds(process.id);
  const officialDocs = PROCESS_OFFICIAL_DOCS[process.id] ?? [];
  const kbArticles = getKbArticlesForProcess(process.id);
  const logPaths = workspace.osPreference === 'linux' ? process.logs.linux : process.logs.windows;
  const processNotes = notes.filter((n) => n.targetType === 'process' && n.targetId === process.id);

  const completedCount = process.triageSteps.filter((s) =>
    workspace.completedChecklistIds.includes(s.id),
  ).length;

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);
    const res = await saveNote({
      title: noteTitle,
      body: noteBody,
      targetType: 'process',
      targetId: process.id,
      environment: noteEnv,
    });
    if (!res.ok) {
      setNoteError(res.error ?? 'Could not save note.');
      return;
    }
    setNoteTitle('');
    setNoteBody('');
  };

  const renderStateIcon = (state: ProcessState) => {
    if (state === 'healthy') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    if (state === 'unavailable') return <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
    if (state === 'error') return <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />;
    return <PowerOff className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />;
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Process Header */}
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>{TIER_METADATA[process.tier].label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{process.serviceName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{process.defaultPorts}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 mt-1">
              {process.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => toggleBookmark(process.id)}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isBookmarked
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </button>
        </div>

        {/* Interactive Fault Simulator Control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Simulate Process State
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {simulatedState === 'healthy'
                ? 'Nominal'
                : `${blastRadiusIds.length} downstream impacted`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
            {STATE_OPTIONS.map((opt) => {
              const active = simulatedState === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeSimulatedState(opt.id)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {renderStateIcon(opt.id)}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Fault Impact Banner */}
        {simulatedState !== 'healthy' && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-red-800 dark:text-red-300">
                {renderStateIcon(simulatedState)}
                <span>Simulated {simulatedState.toUpperCase()} State — Immediate Triage</span>
              </div>
              {kbArticles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('kb')}
                  className="font-semibold text-blue-700 dark:text-blue-300 hover:underline cursor-pointer"
                >
                  View {kbArticles.length} KB Article{kbArticles.length > 1 ? 's' : ''} →
                </button>
              )}
            </div>
            <p className="text-slate-800 dark:text-slate-200">
              <strong className="font-semibold">Symptom: </strong>
              {process.failureModes[simulatedState].symptom}
            </p>
            <p className="text-slate-900 dark:text-slate-100">
              <strong className="font-semibold">First Action: </strong>
              {process.failureModes[simulatedState].immediateAction}
            </p>
          </div>
        )}
      </div>

      {/* Inspector Tabs */}
      <div
        role="tablist"
        aria-label="Process details"
        className="flex items-center gap-1 px-4 pt-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto"
      >
        {(
          [
            { id: 'overview', label: 'Role & Docs' },
            { id: 'dependencies', label: 'Dependencies' },
            { id: 'logs', label: 'Logs & TSM' },
            { id: 'kb', label: `KB (${kbArticles.length})` },
            { id: 'checklist', label: `Triage (${completedCount}/${process.triageSteps.length})` },
            { id: 'notes', label: `Notes (${processNotes.length})` },
          ] as { id: InspectorTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-5 space-y-5 text-sm">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                What This Process Does
              </h3>
              <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                {process.simpleSummary}
              </p>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Key Responsibilities
              </h3>
              <ul className="space-y-1 text-slate-700 dark:text-slate-300 list-disc pl-5 text-xs leading-relaxed">
                {process.keyResponsibilities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <div className="font-semibold text-slate-500 dark:text-slate-400">Scaling &amp; Licensing</div>
                <div className="text-slate-800 dark:text-slate-200 mt-1">
                  {process.multiInstance ? 'Multi-instance scalable' : 'Single instance per node'} ·{' '}
                  {process.requiresLicense ? 'Licensed process' : 'Core unlicensed service'}
                </div>
              </div>
              <div>
                <div className="font-semibold text-slate-500 dark:text-slate-400">High Availability</div>
                <div className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {process.haBehavior}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Official Tableau Help Documentation ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'})
              </h3>
              <ul className="space-y-1.5 text-xs">
                {officialDocs.map((ref) => (
                  <li key={ref.title}>
                    <a
                      href={getDocUrl(ref, workspace.osPreference)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 hover:underline font-medium"
                    >
                      <span>{ref.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {activeTab === 'dependencies' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Upstream Dependencies ({process.dependsOn.length})
              </h3>
              {process.dependsOn.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Foundational service — no upstream Tableau process dependencies.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {process.dependsOn.map((depId) => {
                    const dep = getProcessById(depId);
                    if (!dep) return null;
                    return (
                      <button
                        key={dep.id}
                        type="button"
                        onClick={() => onSelectProcess(dep.id)}
                        className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/60 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {dep.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {dep.serviceName} · {dep.defaultPorts}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Downstream Dependents ({directDependents.length})
              </h3>
              {directDependents.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Edge consumer — no internal Tableau processes depend on it.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {directDependents.map((dep) => (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => onSelectProcess(dep.id)}
                      className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/60 transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {dep.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {dep.serviceName}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Official Log Path ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'})
              </h3>
              {logPaths.map((pathStr) => (
                <div
                  key={pathStr}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <code className="text-xs font-mono text-slate-800 dark:text-slate-200 break-all">
                    {pathStr}
                  </code>
                  <CopyButton text={pathStr} compact />
                </div>
              ))}
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Files: </span>
                <span className="font-mono">{process.logs.primaryFiles.join(' · ')}</span>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Key Error Keywords
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {process.keywords.map((kw) => (
                  <div
                    key={kw.term}
                    className="p-3 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <code className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 break-all">
                        {kw.term}
                      </code>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{kw.meaning}</p>
                    </div>
                    <CopyButton text={kw.term} compact />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Diagnostic TSM Commands
              </h3>
              {process.tsmCommands.map((item) => (
                <div
                  key={item.cmd}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <code className="text-xs font-mono text-blue-800 dark:text-blue-300 break-all">
                      {item.cmd}
                    </code>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <CopyButton text={item.cmd} compact />
                    {onRunTsmCommand && (
                      <button
                        type="button"
                        onClick={() => onRunTsmCommand(item.cmd)}
                        className="px-2 py-1 text-[11px] font-semibold rounded bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap cursor-pointer"
                      >
                        Simulate
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'kb' && (
          <div className="space-y-3">
            {kbArticles.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No process-specific KB articles linked yet. Browse the full KB library under Runbook &amp; KB Articles.
              </p>
            ) : (
              kbArticles.map((kb) => (
                <article
                  key={kb.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2 text-xs"
                >
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {kb.source} · {kb.category}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {kb.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-200">Root Cause: </strong>
                    {kb.rootCause}
                  </p>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                    {kb.resolutionSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <a
                    href={getKbUrl(kb, workspace.osPreference)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium pt-1"
                  >
                    <span>Open Official Reference</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </article>
              ))
            )}
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {completedCount} of {process.triageSteps.length} triage steps completed
              </div>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => clearProcessChecklist(process.triageSteps.map((s) => s.id))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {process.triageSteps.map((item) => {
                const done = workspace.completedChecklistIds.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggleChecklistStep(item.id)}
                      className="w-full text-left p-3.5 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      {done ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <div className="space-y-0.5">
                        <div
                          className={`text-xs font-semibold ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.step}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">{item.detail}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-4">
            <form onSubmit={handleAddNote} className="space-y-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Add Note for {process.shortName}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Incident or fix title..."
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <select
                  value={noteEnv}
                  onChange={(e) => setNoteEnv(e.target.value as 'all' | PlatformId)}
                  aria-label="Environment"
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Platforms</option>
                  <option value="on-prem">On-Premises</option>
                  <option value="aws">AWS</option>
                  <option value="azure">Azure</option>
                  <option value="gcp">GCP</option>
                  <option value="vmware">VMware</option>
                </select>
              </div>
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                rows={3}
                maxLength={4000}
                placeholder="Log snippet, root cause, or TSM fix applied..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              {noteError && <p className="text-xs text-red-600 dark:text-red-400">{noteError}</p>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Note</span>
                </button>
              </div>
            </form>

            {processNotes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No notes attached to {process.shortName} yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {processNotes.map((n) => (
                  <li key={n.id} className="p-3.5 bg-white dark:bg-slate-900 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {n.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {n.environment.toUpperCase()} · {new Date(n.updatedAtMs).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteNote(n.id)}
                        aria-label={`Delete note ${n.title}`}
                        className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
