import { lazy, Suspense, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PowerOff, Server, XCircle } from 'lucide-react';
import {
  getBlastRadiusIds,
  getDirectDependents,
  getProcessById,
  TABLEAU_PROCESSES,
  TIER_METADATA,
} from '../data/processes';
import { ProcessState, TableauProcess, TopologyMode } from '../types/tableau';
import type { MermaidFallbackItem } from './MermaidDiagram';
import { ProcessInspector } from './ProcessInspector';

const MermaidDiagram = lazy(() =>
  import('./MermaidDiagram').then((m) => ({ default: m.MermaidDiagram })),
);

interface TopologyViewProps {
  selectedProcessId: string;
  onSelectProcess: (processId: string) => void;
  onRunTsmCommand?: (command: string) => void;
}

function buildDependencyMermaid(
  selected: TableauProcess,
  simulatedState: ProcessState,
  blastRadiusIds: string[],
): string {
  const lines: string[] = ['flowchart LR'];
  const sanitize = (s: string) => s.replace(/["[\]()]/g, '');
  const selNode = `P_${selected.id}`;
  lines.push(`  ${selNode}["${sanitize(selected.shortName)}<br/>(${selected.serviceName})"]`);

  selected.dependsOn.forEach((depId) => {
    const dep = getProcessById(depId);
    if (!dep) return;
    lines.push(`  P_${dep.id}["${sanitize(dep.shortName)}"] -->|depends on| ${selNode}`);
  });

  const dependents = getDirectDependents(selected.id);
  dependents.forEach((dep) => {
    lines.push(`  ${selNode} -->|serves| P_${dep.id}["${sanitize(dep.shortName)}"]`);
  });

  lines.push('  classDef selectedHealthy fill:#1d4ed8,stroke:#1e40af,color:#ffffff,stroke-width:2px');
  lines.push('  classDef selectedFault fill:#dc2626,stroke:#991b1b,color:#ffffff,stroke-width:2px');
  lines.push('  classDef upstream fill:#ecfdf5,stroke:#10b981,color:#065f46');
  lines.push('  classDef impacted fill:#fef2f2,stroke:#ef4444,color:#991b1b');

  lines.push(
    `  class ${selNode} ${simulatedState === 'healthy' ? 'selectedHealthy' : 'selectedFault'}`,
  );
  selected.dependsOn.forEach((id) => lines.push(`  class P_${id} upstream`));
  if (simulatedState !== 'healthy') {
    blastRadiusIds.forEach((id) => {
      if (dependents.some((d) => d.id === id)) {
        lines.push(`  class P_${id} impacted`);
      }
    });
  }
  return lines.join('\n');
}

export function TopologyView({
  selectedProcessId,
  onSelectProcess,
  onRunTsmCommand,
}: TopologyViewProps) {
  const [topologyMode, setTopologyMode] = useState<TopologyMode>('multi-node');
  const [diagramMode, setDiagramMode] = useState<'nodes' | 'mermaid'>('nodes');
  const [simulatedState, setSimulatedState] = useState<ProcessState>('healthy');

  const selectedProcess = getProcessById(selectedProcessId) ?? TABLEAU_PROCESSES[0];
  const blastRadiusIds =
    simulatedState === 'healthy' ? [] : getBlastRadiusIds(selectedProcess.id);

  const handleSelectProcess = (id: string) => {
    onSelectProcess(id);
    setSimulatedState('healthy');
  };

  const mermaidDef = useMemo(
    () => buildDependencyMermaid(selectedProcess, simulatedState, blastRadiusIds),
    [selectedProcess, simulatedState, blastRadiusIds],
  );

  const mermaidItems = useMemo<MermaidFallbackItem[]>(() => {
    const items: MermaidFallbackItem[] = [];
    selectedProcess.dependsOn.forEach((depId) => {
      const p = getProcessById(depId);
      if (p) {
        items.push({
          id: `up-${p.id}`,
          label: `Upstream: ${p.shortName}`,
          sublabel: p.serviceName,
          processId: p.id,
          tone: 'upstream',
        });
      }
    });
    items.push({
      id: `sel-${selectedProcess.id}`,
      label: `Selected: ${selectedProcess.shortName}`,
      sublabel: `${selectedProcess.serviceName} · ${simulatedState}`,
      processId: selectedProcess.id,
      active: true,
      tone: simulatedState === 'healthy' ? 'active' : 'danger',
    });
    getDirectDependents(selectedProcess.id).forEach((p) => {
      items.push({
        id: `down-${p.id}`,
        label: `Uses ${selectedProcess.shortName}: ${p.shortName}`,
        sublabel: p.serviceName,
        processId: p.id,
        tone: blastRadiusIds.includes(p.id) ? 'danger' : 'default',
      });
    });
    return items;
  }, [selectedProcess, simulatedState, blastRadiusIds]);

  const getRelationTag = (proc: TableauProcess): { label: string; style: string } | null => {
    if (proc.id === selectedProcess.id) {
      if (simulatedState === 'healthy') {
        return { label: 'Selected', style: 'text-blue-700 dark:text-blue-300' };
      }
      return {
        label:
          simulatedState === 'unavailable'
            ? 'Unavailable'
            : simulatedState === 'error'
              ? 'Error'
              : 'Down',
        style:
          simulatedState === 'unavailable'
            ? 'text-amber-700 dark:text-amber-400'
            : 'text-red-700 dark:text-red-400',
      };
    }
    if (blastRadiusIds.includes(proc.id)) {
      return { label: 'Impacted', style: 'text-red-700 dark:text-red-400' };
    }
    if (selectedProcess.dependsOn.includes(proc.id)) {
      return { label: 'Upstream Dep', style: 'text-emerald-700 dark:text-emerald-400' };
    }
    if (proc.dependsOn.includes(selectedProcess.id)) {
      return { label: 'Uses Selected', style: 'text-blue-700 dark:text-blue-400' };
    }
    return null;
  };

  const renderProcessTile = (proc: TableauProcess) => {
    const isSelected = proc.id === selectedProcess.id;
    const isImpacted = blastRadiusIds.includes(proc.id);
    const isUpstream = selectedProcess.dependsOn.includes(proc.id);
    const isDownstream = proc.dependsOn.includes(selectedProcess.id);
    const relation = getRelationTag(proc);

    let borderStyle =
      'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700';

    if (isSelected) {
      borderStyle =
        simulatedState === 'healthy'
          ? 'border-blue-700 dark:border-blue-400 bg-blue-50/70 dark:bg-blue-950/40'
          : simulatedState === 'unavailable'
            ? 'border-amber-600 dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
            : 'border-red-600 dark:border-red-500 bg-red-50/70 dark:bg-red-950/30';
    } else if (isImpacted) {
      borderStyle = 'border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20';
    } else if (isUpstream) {
      borderStyle = 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20';
    } else if (isDownstream) {
      borderStyle = 'border-blue-300 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/20';
    }

    return (
      <button
        key={proc.id}
        type="button"
        onClick={() => handleSelectProcess(proc.id)}
        className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${borderStyle}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {proc.shortName}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {proc.serviceName}
            </div>
          </div>
          {isSelected && simulatedState !== 'healthy' ? (
            simulatedState === 'unavailable' ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : simulatedState === 'error' ? (
              <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
            ) : (
              <PowerOff className="w-3.5 h-3.5 text-red-700 dark:text-red-400 shrink-0" />
            )
          ) : isImpacted ? (
            <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-slate-300 dark:text-slate-700 shrink-0" />
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400 truncate">
            {TIER_METADATA[proc.tier].shortLabel}
          </span>
          {relation && (
            <span className={`font-semibold whitespace-nowrap shrink-0 ${relation.style}`}>
              {relation.label}
            </span>
          )}
        </div>
      </button>
    );
  };

  const multiNodeGroups = [
    {
      title: 'Node 1 — Initial & Control Plane',
      meta: 'TSM (8850) · License Mgr (27000–27009) · Coordination #1 · CFS #1',
      processes: TABLEAU_PROCESSES.filter(
        (p) =>
          p.multiNodeRole === 'node1-control' ||
          p.id === 'coordination' ||
          p.id === 'clustercontroller',
      ),
    },
    {
      title: 'Nodes 2 & 3 — Interactive Web & Viz Tier',
      meta: 'External LB -> Gateway · VizPortal · VizQL · Data Server · Cache · Search · Coordination #2/#3',
      processes: TABLEAU_PROCESSES.filter(
        (p) => p.multiNodeRole === 'node2-app' || p.id === 'gateway',
      ),
    },
    {
      title: 'Nodes 4 & 5 — Data, Extracts & Backgrounder Tier',
      meta: 'Active/Passive PostgreSQL · File Store (or External NFS/SMB) · Backgrounder · Hyper · Prep',
      processes: TABLEAU_PROCESSES.filter((p) => p.multiNodeRole === 'node3-data'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Single vs Multi-Node / Mermaid Graph Toggle */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Tableau Server Process Topology Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Click any process to trace upstream dependencies and downstream callers, view its Mermaid dependency graph, or simulate Error, Unavailable, and Down states.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div
            role="group"
            aria-label="Topology View Format"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setDiagramMode('nodes')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                diagramMode === 'nodes'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Node Grid
            </button>
            <button
              type="button"
              onClick={() => setDiagramMode('mermaid')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                diagramMode === 'mermaid'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Mermaid Graph
            </button>
          </div>

          {diagramMode === 'nodes' && (
            <div
              role="group"
              aria-label="Topology Mode"
              className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setTopologyMode('single-node')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  topologyMode === 'single-node'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Single-Node
              </button>
              <button
                type="button"
                onClick={() => setTopologyMode('multi-node')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  topologyMode === 'multi-node'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Multi-Node (HA)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
        <span className="font-semibold text-blue-700 dark:text-blue-400">Selected / Uses Selected</span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold text-emerald-700 dark:text-emerald-400">Upstream Dependency</span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold text-red-700 dark:text-red-400">Error / Down / Cascading Impact</span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold text-amber-700 dark:text-amber-400">Unavailable / Degraded</span>
      </div>

      {/* Main Split: Topology Canvas + Process Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-4">
          {diagramMode === 'mermaid' ? (
            <Suspense
              fallback={
                <div className="h-[360px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  Loading Mermaid Dependency Graph...
                </div>
              }
            >
              <MermaidDiagram
                definition={mermaidDef}
                title={`Mermaid Dependency Graph — ${selectedProcess.name}`}
                caption="Upstream services this process requires (left) and downstream processes impacted if it fails (right)."
                fallbackItems={mermaidItems}
                onSelectProcess={handleSelectProcess}
              />
            </Suspense>
          ) : topologyMode === 'single-node' ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Server className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                      Node 1 — Single-Node All-in-One Host
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      All {TABLEAU_PROCESSES.length} core services share local CPU, RAM, and disk I/O · Zero HA failover
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {TABLEAU_PROCESSES.map((proc) => renderProcessTile(proc))}
              </div>
            </section>
          ) : (
            <div className="space-y-4">
              {multiNodeGroups.map((group) => (
                <section
                  key={group.title}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
                >
                  <div className="flex items-start gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <Server className="w-4 h-4 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {group.title}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {group.meta}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {group.processes.map((proc) => renderProcessTile(proc))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Right Inspector */}
        <div className="xl:col-span-5 xl:sticky xl:top-20">
          <ProcessInspector
            process={selectedProcess}
            simulatedState={simulatedState}
            onChangeSimulatedState={setSimulatedState}
            onSelectProcess={handleSelectProcess}
            onRunTsmCommand={onRunTsmCommand}
          />
        </div>
      </div>
    </div>
  );
}
