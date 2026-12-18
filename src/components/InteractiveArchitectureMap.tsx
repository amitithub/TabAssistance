import { useMemo, useState } from 'react';
import { ArrowRight, Filter, Layers } from 'lucide-react';
import { TABLEAU_PROCESSES, TIER_METADATA } from '../data/processes';
import { OfficialProcessFlow, ProcessTier } from '../types/tableau';

interface InteractiveArchitectureMapProps {
  flow: OfficialProcessFlow;
  activeStepIndex: number;
  selectedProcessId: string;
  onSelectProcess: (processId: string) => void;
}

const TIER_ORDER: ProcessTier[] = [
  'web-gateway',
  'application',
  'data-query',
  'storage-state',
  'control-plane',
];

const TIER_ACCENT_BAR: Record<ProcessTier, string> = {
  'web-gateway': 'border-l-blue-600 dark:border-l-blue-400',
  application: 'border-l-sky-600 dark:border-l-sky-400',
  'data-query': 'border-l-teal-600 dark:border-l-teal-400',
  'storage-state': 'border-l-violet-600 dark:border-l-violet-400',
  'control-plane': 'border-l-slate-600 dark:border-l-slate-400',
};

export function InteractiveArchitectureMap({
  flow,
  activeStepIndex,
  selectedProcessId,
  onSelectProcess,
}: InteractiveArchitectureMapProps) {
  const [focusFlowOnly, setFocusFlowOnly] = useState(false);
  const currentHop = flow.hops[activeStepIndex] ?? flow.hops[0];

  const stepNumbersByProcess = useMemo(() => {
    const map = new Map<string, number[]>();
    flow.hops.forEach((hop) => {
      if (!hop.processId) return;
      const existing = map.get(hop.processId) ?? [];
      existing.push(hop.stepNumber);
      map.set(hop.processId, existing);
    });
    return map;
  }, [flow]);

  const selectedProcess = useMemo(
    () => TABLEAU_PROCESSES.find((p) => p.id === selectedProcessId),
    [selectedProcessId],
  );

  return (
    <section
      aria-label="Interactive Tableau Server 5-Tier Architecture Map"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Map Header & Focus Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">
              Tableau Server 5-Tier Architecture Map
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any process block to inspect its role, dependencies, logs, and TSM commands.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFocusFlowOnly((prev) => !prev)}
          aria-pressed={focusFlowOnly}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            focusFlowOnly
              ? 'bg-blue-700 text-white border-blue-700'
              : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>{focusFlowOnly ? 'Showing Flow Processes' : 'Focus Flow Only'}</span>
        </button>
      </div>

      {/* Active Hop Callout Banner */}
      <div className="p-3 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
          <span className="font-mono font-bold text-blue-700 dark:text-blue-300">
            Step {currentHop.stepNumber}:
          </span>
          <span>{currentHop.fromLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="font-semibold text-blue-800 dark:text-blue-300">
            {currentHop.toLabel}
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
          {currentHop.protocolPort}
        </span>
      </div>

      {/* Visual Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
          <span>Selected Process</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
          <span>Active Flow Step</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
          <span>Upstream Dependency</span>
        </span>
      </div>

      {/* 5-Tier Interactive Architecture Stack */}
      <div className="space-y-2.5">
        {TIER_ORDER.map((tierKey) => {
          const meta = TIER_METADATA[tierKey];
          const allTierProcs = TABLEAU_PROCESSES.filter((p) => p.tier === tierKey);
          const visibleProcs = focusFlowOnly
            ? allTierProcs.filter(
                (p) => flow.involvedProcessIds.includes(p.id) || p.id === selectedProcessId,
              )
            : allTierProcs;

          if (visibleProcs.length === 0) return null;

          return (
            <div
              key={tierKey}
              className={`rounded-lg border border-slate-200 dark:border-slate-800 border-l-4 ${TIER_ACCENT_BAR[tierKey]} bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {meta.order}. {meta.label}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                  {meta.description}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {visibleProcs.map((proc) => {
                  const isSelected = proc.id === selectedProcessId;
                  const isCurrentHop = currentHop.processId === proc.id;
                  const stepNums = stepNumbersByProcess.get(proc.id) ?? [];
                  const isUpstreamDep = selectedProcess?.dependsOn.includes(proc.id) ?? false;

                  let cardClasses =
                    'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 text-slate-900 dark:text-slate-100';

                  if (isSelected) {
                    cardClasses =
                      'border-amber-500 dark:border-amber-400 bg-amber-50/90 dark:bg-amber-950/40 ring-1 ring-amber-500 text-slate-900 dark:text-slate-50';
                  } else if (isCurrentHop) {
                    cardClasses =
                      'border-blue-600 dark:border-blue-400 bg-blue-50/90 dark:bg-blue-950/50 ring-1 ring-blue-600 text-slate-900 dark:text-slate-50';
                  } else if (isUpstreamDep) {
                    cardClasses =
                      'border-emerald-400 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100';
                  } else if (stepNums.length > 0) {
                    cardClasses =
                      'border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 hover:border-blue-500 text-slate-900 dark:text-slate-100';
                  }

                  return (
                    <button
                      key={proc.id}
                      type="button"
                      onClick={() => onSelectProcess(proc.id)}
                      className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1 ${cardClasses}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{proc.shortName}</span>
                        {isCurrentHop ? (
                          <span className="text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300 shrink-0">
                            ACTIVE · S{currentHop.stepNumber}
                          </span>
                        ) : stepNums.length > 0 ? (
                          <span className="text-[10px] font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                            Step {stepNums.join(',')}
                          </span>
                        ) : isUpstreamDep ? (
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                            Upstream
                          </span>
                        ) : null}
                      </div>

                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {proc.serviceName} · {proc.defaultPorts}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
