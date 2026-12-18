import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Play, RotateCcw, Search, Terminal } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { resolveTsmCommandImpact } from '../data/caseBriefsAndImpact';
import {
  buildTsmCommand,
  CLUSTER_PRESETS,
  createPresetClusterState,
  executeTsmCommand,
  getTsmDocUrl,
  PRODUCTION_TSM_COMMANDS,
  TSM_AUTOCOMPLETE_COMMANDS,
  TSM_CATEGORIES,
  TSM_COMMAND_TEMPLATES,
} from '../data/tsmSimulator';
import { ClusterPresetId, SimulatedClusterState, TsmCategory } from '../types/tableau';
import { CopyButton } from './CopyButton';

interface TerminalEntry {
  id: number;
  command: string;
  lines: string[];
  severity: 'ok' | 'warn' | 'error';
}

interface TsmSimulatorViewProps {
  queuedCommand?: { id: number; command: string } | null;
}

export function TsmSimulatorView({ queuedCommand }: TsmSimulatorViewProps) {
  const { workspace } = useWorkspace();
  const [selectedCategory, setSelectedCategory] = useState<TsmCategory>('status');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tsm-status');
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [clusterState, setClusterState] = useState<SimulatedClusterState>(() =>
    createPresetClusterState('healthy-ha'),
  );
  const [cliInput, setCliInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>(['tsm status -v']);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [history, setHistory] = useState<TerminalEntry[]>([
    {
      id: 1,
      command: 'tsm status -v',
      severity: 'ok',
      lines: executeTsmCommand('tsm status -v', createPresetClusterState('healthy-ha'), 'linux')
        .outputLines,
    },
  ]);

  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<TsmCategory | 'all'>('all');
  const promptInputRef = useRef<HTMLInputElement | null>(null);
  const lastQueuedIdRef = useRef<number | null>(null);
  const clusterStateRef = useRef<SimulatedClusterState>(clusterState);
  clusterStateRef.current = clusterState;

  const categoryTemplates = useMemo(
    () => TSM_COMMAND_TEMPLATES.filter((t) => t.category === selectedCategory),
    [selectedCategory],
  );

  const activeTemplate = useMemo(
    () =>
      TSM_COMMAND_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
      categoryTemplates[0] ??
      TSM_COMMAND_TEMPLATES[0],
    [selectedTemplateId, categoryTemplates],
  );

  const generatedCommand = useMemo(
    () => buildTsmCommand(activeTemplate, paramValues),
    [activeTemplate, paramValues],
  );

  const builderImpact = useMemo(
    () => resolveTsmCommandImpact(generatedCommand),
    [generatedCommand],
  );

  const typedImpact = useMemo(() => resolveTsmCommandImpact(cliInput), [cliInput]);

  const autocompleteMatches = useMemo(() => {
    const q = cliInput.trim().toLowerCase();
    if (!q) return [];
    return TSM_AUTOCOMPLETE_COMMANDS.filter(
      (cmd) => cmd.toLowerCase().includes(q) && cmd.toLowerCase() !== q,
    ).slice(0, 5);
  }, [cliInput]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return PRODUCTION_TSM_COMMANDS.filter((item) => {
      if (catalogCategory !== 'all' && item.category !== catalogCategory) return false;
      if (!q) return true;
      return `${item.title} ${item.syntax} ${item.example} ${item.purpose} ${item.productionNote}`
        .toLowerCase()
        .includes(q);
    });
  }, [catalogSearch, catalogCategory]);

  const runCommandInTerminal = (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    setCmdHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
    setHistoryCursor(-1);

    const result = executeTsmCommand(trimmed, clusterStateRef.current, workspace.osPreference);
    if (result.clearScreen) {
      setHistory([]);
      return;
    }
    clusterStateRef.current = result.nextState;
    setClusterState(result.nextState);
    setHistory((prevEntries) => [
      ...prevEntries,
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        command: trimmed,
        lines: result.outputLines,
        severity: result.severity,
      },
    ]);
  };

  useEffect(() => {
    if (!queuedCommand || queuedCommand.id === lastQueuedIdRef.current) return;
    lastQueuedIdRef.current = queuedCommand.id;
    runCommandInTerminal(queuedCommand.command);
  }, [queuedCommand]);

  const handleCategoryChange = (cat: TsmCategory) => {
    setSelectedCategory(cat);
    const first = TSM_COMMAND_TEMPLATES.find((t) => t.category === cat);
    if (first) {
      setSelectedTemplateId(first.id);
      setParamValues({});
    }
  };

  const handleTemplateChange = (id: string) => {
    setSelectedTemplateId(id);
    setParamValues({});
  };

  const handleLoadPreset = (presetId: ClusterPresetId) => {
    const fresh = createPresetClusterState(presetId);
    setClusterState(fresh);
    const statusRes = executeTsmCommand('tsm status -v', fresh, workspace.osPreference);
    setHistory([
      {
        id: Date.now(),
        command: 'tsm status -v',
        lines: statusRes.outputLines,
        severity: statusRes.severity,
      },
    ]);
  };

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliInput.trim()) return;
    runCommandInTerminal(cliInput);
    setCliInput('');
  };

  const handleTerminalKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = Math.min(cmdHistory.length - 1, historyCursor + 1);
      setHistoryCursor(nextIdx);
      setCliInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setCliInput('');
      } else {
        const nextIdx = historyCursor - 1;
        setHistoryCursor(nextIdx);
        setCliInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'Tab' && autocompleteMatches.length > 0) {
      e.preventDefault();
      setCliInput(autocompleteMatches[0]);
    }
  };

  const loadCommandIntoPrompt = (cmd: string) => {
    setCliInput(cmd);
    promptInputRef.current?.focus();
  };

  const pendingCount = Object.keys(clusterState.pendingChanges).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            TSM CLI Command Generator &amp; Cluster Simulator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Build commands visually or type any <code className="font-mono">tsm</code> command directly in the terminal, including settings/site import &amp; export, backups, HA failover, and maintenance.
          </p>
        </div>

        {/* Simulated Cluster Health Strip */}
        <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs tabular-nums shrink-0">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Server: </span>
            <span
              className={`font-semibold ${
                !clusterState.serverRunning
                  ? 'text-red-700 dark:text-red-400'
                  : clusterState.degradedServices.length > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {!clusterState.serverRunning
                ? 'Stopped'
                : clusterState.degradedServices.length > 0
                  ? 'Degraded'
                  : 'Running'}
            </span>
          </div>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Active Repo: </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {clusterState.activeRepoNode}
            </span>
          </div>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Disk Free: </span>
            <span
              className={`font-mono font-semibold ${
                clusterState.diskFreePct < 10
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {clusterState.diskFreePct}%
            </span>
          </div>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Pending: </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {pendingCount}
            </span>
          </div>
        </div>
      </div>

      {/* Scenario Preset Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 p-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        {CLUSTER_PRESETS.map((preset) => {
          const active = clusterState.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadPreset(preset.id)}
              className={`text-left px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              <div className="text-xs font-semibold truncate">{preset.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {preset.description}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Command Builder + Interactive Terminal Simulator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 5 Cols: Guided TSM Command Builder */}
        <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              TSM Command Builder
            </h2>

            {/* Category Tabs */}
            <div className="flex flex-wrap gap-1.5">
              {TSM_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Command Selector */}
          <div className="space-y-2">
            <label
              htmlFor="tsm-template-select"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              TSM Operation
            </label>
            <select
              id="tsm-template-select"
              value={activeTemplate.id}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {categoryTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeTemplate.summary}
            </p>
          </div>

          {/* Dynamic Parameters */}
          {activeTemplate.params.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              {activeTemplate.params.map((param) => {
                const currentVal = paramValues[param.key] ?? param.defaultValue;
                const inputId = `tsm-param-${param.key}`;
                return (
                  <div key={param.key} className="space-y-1">
                    <label
                      htmlFor={inputId}
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {param.label}
                    </label>
                    {param.type === 'select' ? (
                      <select
                        id={inputId}
                        value={currentVal}
                        onChange={(e) =>
                          setParamValues((prev) => ({ ...prev, [param.key]: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        {param.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={inputId}
                        type={param.type}
                        value={currentVal}
                        placeholder={param.placeholder}
                        onChange={(e) =>
                          setParamValues((prev) => ({ ...prev, [param.key]: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Impact & Requirements Advisory */}
          <div className="text-xs space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
              <span>
                Pending Apply:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {activeTemplate.requiresPendingApply ? 'Required' : 'Not required'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Service Restart:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {activeTemplate.requiresRestart ? 'May restart services' : 'Online / non-disruptive'}
                </strong>
              </span>
            </div>

            {builderImpact && (
              <div
                aria-label="Pre-Execution Impact Warning"
                className={`p-3 rounded-lg border space-y-1 ${
                  builderImpact.level === 'critical'
                    ? 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                    : builderImpact.level === 'caution'
                      ? 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                      : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  {builderImpact.level === 'safe' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{builderImpact.headline}</span>
                </div>
                <p className="leading-relaxed opacity-90">{builderImpact.sessionImpact}</p>
                <p className="text-[11px] opacity-85">
                  <strong>Pre-check:</strong> {builderImpact.preChangeTip}
                </p>
              </div>
            )}

            <a
              href={getTsmDocUrl(activeTemplate.officialDocSlug, workspace.osPreference)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
            >
              <span>Official TSM Reference</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Generated Command Box */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Generated TSM Command
            </div>
            <code className="block text-xs font-mono text-blue-800 dark:text-blue-300 break-all">
              {generatedCommand}
            </code>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => runCommandInTerminal(generatedCommand)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run in Simulator</span>
              </button>
              <button
                type="button"
                onClick={() => loadCommandIntoPrompt(generatedCommand)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Edit in Prompt
              </button>
              <CopyButton text={generatedCommand} label="Copy" />
            </div>
          </div>
        </section>

        {/* Right 7 Cols: Interactive Simulated TSM Terminal */}
        <section className="xl:col-span-7 bg-slate-950 text-slate-100 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Terminal className="w-4 h-4 text-blue-400" />
              <span>
                Interactive TSM Shell ({workspace.osPreference === 'linux' ? 'Linux Bash' : 'Windows Admin CMD'})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>

          <div
            aria-label="Simulated TSM Terminal Output"
            className="p-4 font-mono text-xs space-y-4 min-h-[360px] max-h-[500px] overflow-y-auto"
          >
            {history.length === 0 ? (
              <div className="text-slate-400">
                Terminal cleared. Type any <code className="text-blue-300">tsm ...</code> command below or press <code className="text-blue-300">help</code>.
              </div>
            ) : (
              history.map((entry) => (
                <div key={entry.id} className="space-y-1.5">
                  <div className="text-blue-300 font-semibold">
                    {workspace.osPreference === 'linux' ? 'tabadmin@node1:~$' : 'C:\\Windows\\system32>'}{' '}
                    <span className="text-white">{entry.command}</span>
                  </div>
                  <div
                    className={`space-y-0.5 whitespace-pre-wrap leading-relaxed ${
                      entry.severity === 'error'
                        ? 'text-red-300'
                        : entry.severity === 'warn'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {entry.lines.map((line, i) => (
                      <div key={`${entry.id}-${i}`}>{line}</div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Autocomplete Hints when typing */}
          {autocompleteMatches.length > 0 && (
            <div className="px-3 py-2 border-t border-slate-800 bg-slate-900/60 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Tab / Click:</span>
              {autocompleteMatches.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => loadCommandIntoPrompt(suggestion)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-blue-300 font-mono cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {/* Typed Command Live Pre-Execution Impact Warning */}
          {typedImpact && (
            <div
              className={`px-3.5 py-2 border-t border-slate-800 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                typedImpact.level === 'critical'
                  ? 'bg-red-950/60 text-red-200'
                  : typedImpact.level === 'caution'
                    ? 'bg-amber-950/50 text-amber-200'
                    : 'bg-emerald-950/40 text-emerald-200'
              }`}
            >
              <span className="font-semibold">
                Impact Preview: {typedImpact.headline} — {typedImpact.sessionImpact}
              </span>
              <span className="text-slate-300">Rollback: {typedImpact.rollbackTip}</span>
            </div>
          )}

          {/* Interactive Prompt Input */}
          <form
            onSubmit={handleTerminalSubmit}
            className="p-3 border-t border-slate-800 bg-slate-900/90 flex items-center gap-2"
          >
            <span className="font-mono text-xs text-blue-400 shrink-0">
              {workspace.osPreference === 'linux' ? '$' : '>'}
            </span>
            <input
              ref={promptInputRef}
              type="text"
              value={cliInput}
              onChange={(e) => setCliInput(e.target.value)}
              onKeyDown={handleTerminalKeyDown}
              placeholder="Type a TSM command (e.g. tsm settings import -f config.json, tsm status -v, help)..."
              aria-label="Simulated TSM command prompt"
              className="flex-1 bg-transparent text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Execute
            </button>
          </form>
        </section>
      </div>

      {/* Essential Production TSM & Import Command Reference */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
              Production TSM &amp; Maintenance Command Reference
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Essential commands for deploying, importing settings/sites, backing up, scaling, and maintaining production Tableau Server clusters.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Search production commands..."
              aria-label="Search production TSM commands"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatalogCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              catalogCategory === 'all'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            All ({PRODUCTION_TSM_COMMANDS.length})
          </button>
          {TSM_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCatalogCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                catalogCategory === cat.id
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCatalog.map((item) => (
            <article
              key={item.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-2.5 flex flex-col justify-between text-xs"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <a
                    href={getTsmDocUrl(item.officialDocSlug, workspace.osPreference)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                  >
                    <span>Docs</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <code className="block p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-blue-800 dark:text-blue-300 break-all">
                  {item.syntax}
                </code>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{item.purpose}</p>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  <strong className="text-slate-700 dark:text-slate-300">Production Tip: </strong>
                  {item.productionNote}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <code className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate max-w-[260px]">
                  {item.example}
                </code>
                <div className="flex items-center gap-1.5 shrink-0">
                  <CopyButton text={item.example} compact />
                  <button
                    type="button"
                    onClick={() => loadCommandIntoPrompt(item.example)}
                    className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => runCommandInTerminal(item.example)}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                  >
                    Run
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
