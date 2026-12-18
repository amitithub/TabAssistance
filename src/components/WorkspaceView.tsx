import { useState } from 'react';
import { ArrowRight, Bookmark, Cloud, CloudOff, LogIn, LogOut, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { getProcessById, TABLEAU_PROCESSES } from '../data/processes';
import { PlatformId } from '../types/tableau';

interface WorkspaceViewProps {
  onOpenProcess: (processId: string) => void;
}

export function WorkspaceView({ onOpenProcess }: WorkspaceViewProps) {
  const {
    user,
    syncStatus,
    syncError,
    workspace,
    notes,
    signInWithGoogle,
    signOutUser,
    toggleBookmark,
    saveNote,
    deleteNote,
  } = useWorkspace();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetId, setTargetId] = useState('vizqlserver');
  const [environment, setEnvironment] = useState<'all' | PlatformId>('all');
  const [envFilter, setEnvFilter] = useState<'all' | PlatformId>('all');
  const [formError, setFormError] = useState<string | null>(null);

  const bookmarkedProcesses = workspace.bookmarkedProcessIds
    .map((id) => getProcessById(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const visibleNotes =
    envFilter === 'all' ? notes : notes.filter((n) => n.environment === envFilter);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await saveNote({
      title,
      body,
      targetType: targetId === 'general' ? 'general' : 'process',
      targetId,
      environment,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save note.');
      return;
    }
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mobile &amp; Desktop Sync · Bookmarks, Checklists &amp; Incident Notes
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            My Synced Support Workspace
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Sign in with Google to keep your bookmarked processes, troubleshooting checklists, OS path preference, and incident notes synchronized in real time between mobile and desktop browsers.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In with Google to Sync</span>
          </button>
        )}
      </div>

      {/* Cloud Sync Status Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {user ? (
            <Cloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
          ) : (
            <CloudOff className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
          )}
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {user ? `Cloud Sync Active (${user.displayName || user.email})` : 'Local Browser Storage Mode'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user
                ? syncStatus === 'error' && syncError
                  ? syncError
                  : 'Changes sync automatically across desktop and mobile browsers via Cloud Firestore.'
                : 'Your bookmarks, checklists, and notes are saved on this device. Sign in to sync across devices.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 text-xs tabular-nums shrink-0">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Bookmarks</div>
            <div className="text-base font-bold text-slate-900 dark:text-slate-50">
              {bookmarkedProcesses.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Steps Done</div>
            <div className="text-base font-bold text-slate-900 dark:text-slate-50">
              {workspace.completedChecklistIds.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Notes</div>
            <div className="text-base font-bold text-slate-900 dark:text-slate-50">
              {notes.length}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Bookmarked Processes */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Bookmarked Processes
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {bookmarkedProcesses.length} / 30
            </span>
          </div>

          {bookmarkedProcesses.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No processes bookmarked yet. Bookmark high-priority processes like VizQL, Repository, or Backgrounder from the Topology or Runbook views.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {bookmarkedProcesses.map((proc) => (
                <li key={proc.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {proc.name}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {proc.serviceName} · {proc.defaultPorts}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenProcess(proc.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(proc.id)}
                      aria-label={`Remove ${proc.name} bookmark`}
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Personal Incident Notes */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Incident &amp; Runbook Notes
            </h2>
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value as 'all' | PlatformId)}
              aria-label="Filter notes by platform"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="all">All Environments</option>
              <option value="on-prem">On-Premises</option>
              <option value="aws">AWS</option>
              <option value="azure">Azure</option>
              <option value="gcp">GCP</option>
              <option value="vmware">VMware</option>
            </select>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="Note title (e.g., Prod AWS ALB 504 timeout fix)..."
                aria-label="Note title"
                className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                aria-label="Linked Tableau process"
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="general">General Server Note</option>
                {TABLEAU_PROCESSES.map((p) => (
                  <option key={p.id} value={p.id}>
                    Process: {p.name}
                  </option>
                ))}
              </select>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as 'all' | PlatformId)}
                aria-label="Target platform"
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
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
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Document log keywords found, TSM command executed, or escalation summary..."
              aria-label="Note details"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
            {formError && <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </div>
          </form>

          {visibleNotes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No troubleshooting notes saved for this filter yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleNotes.map((n) => {
                const linkedProc = getProcessById(n.targetId);
                return (
                  <li key={n.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {n.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {linkedProc ? linkedProc.shortName : 'General'} · {n.environment.toUpperCase()} ·{' '}
                          {new Date(n.updatedAtMs).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteNote(n.id)}
                        aria-label={`Delete note ${n.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.body}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
