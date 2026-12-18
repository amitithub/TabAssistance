import { useState } from 'react';
import { ExternalLink, Server } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { getDocUrl, TOPOLOGY_OFFICIAL_DOCS } from '../data/officialDocs';
import { TOPOLOGY_GUIDES } from '../data/topologies';
import { TopologyMode } from '../types/tableau';
import { CopyButton } from './CopyButton';

const COMPARISON_ROWS = [
  {
    dimension: 'Fault Tolerance / HA',
    single: 'Single point of failure; host reboot or disk full stops entire server.',
    multi: 'Active/Passive Repository failover, redundant Gateways, VizQL, and File Stores.',
  },
  {
    dimension: 'Coordination Service (ZooKeeper)',
    single: '1 instance on Node 1 (no quorum redundancy).',
    multi: 'Odd-number ensemble (3 nodes tolerates 1 failure; 5 nodes tolerates 2). Never 2 or 4.',
  },
  {
    dimension: 'Workload Isolation',
    single: 'VizQL, Backgrounder, and PostgreSQL compete for the same CPU/RAM/disk.',
    multi: 'Dedicated Backgrounder/Flow nodes isolate extract refreshes from interactive VizQL.',
  },
  {
    dimension: 'Log Collection',
    single: 'All logs reside locally in data/tabsvc/logs/ on Node 1.',
    multi: 'Always use `tsm maintenance ziplogs` to aggregate logs across all nodes simultaneously.',
  },
  {
    dimension: 'Time Sync (NTP) & Drivers',
    single: 'Single host clock and single set of ODBC/JDBC drivers.',
    multi: 'Strict NTP sync (<100ms drift) and identical DB drivers required across every node.',
  },
];

export function NodeTopologiesView() {
  const { workspace } = useWorkspace();
  const [selectedMode, setSelectedMode] = useState<TopologyMode>('single-node');

  const guide = TOPOLOGY_GUIDES[selectedMode];
  const docs = TOPOLOGY_OFFICIAL_DOCS[selectedMode];

  return (
    <div className="space-y-8">
      {/* Header & Category Tabs */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Deployment Architecture Categories · Official Tableau Server Topologies
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Single-Node vs. Multi-Node Architecture
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Compare architectural trade-offs, Coordination Service quorum rules, Active/Passive Repository failover, and outage troubleshooting specific to single-host vs. distributed HA clusters.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Node Architecture Category"
          className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start lg:self-auto"
        >
          <button
            role="tab"
            aria-selected={selectedMode === 'single-node'}
            type="button"
            onClick={() => setSelectedMode('single-node')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedMode === 'single-node'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Single-Node Category
          </button>
          <button
            role="tab"
            aria-selected={selectedMode === 'multi-node'}
            type="button"
            onClick={() => setSelectedMode('multi-node')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedMode === 'multi-node'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Multi-Node (HA) Category
          </button>
        </div>
      </div>

      {/* Selected Topology Overview */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{guide.title}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
            {guide.summary}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <div className="font-semibold text-slate-500 dark:text-slate-400">Recommended Workload</div>
            <div className="text-slate-800 dark:text-slate-200 mt-1">{guide.recommendedFor}</div>
          </div>
          <div>
            <div className="font-semibold text-slate-500 dark:text-slate-400">Coordination Quorum Rule</div>
            <div className="text-slate-800 dark:text-slate-200 mt-1">{guide.quorumRule}</div>
          </div>
        </div>

        {/* Node Placement Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
          {guide.nodeCards.map((node) => (
            <div
              key={node.nodeLabel}
              className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3 ${
                guide.nodeCards.length === 1 ? 'lg:col-span-3' : ''
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Server className="w-4 h-4 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {node.nodeLabel}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{node.role}</div>
                </div>
              </div>

              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Processes: </span>
                {node.processes.join(' · ')}
              </div>

              <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {node.sizingHint}
              </div>

              <p className="text-xs text-amber-800 dark:text-amber-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                {node.criticalNote}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Key Architectural Characteristics + Common Outages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Architectural Characteristics
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {guide.keyCharacteristics.map((item) => (
              <div key={item.title} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Essential TSM Commands
            </h4>
            {guide.operationalCommands.map((c) => (
              <div
                key={c.cmd}
                className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <code className="text-xs font-mono text-blue-800 dark:text-blue-300 break-all">
                    {c.cmd}
                  </code>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.description}</div>
                </div>
                <CopyButton text={c.cmd} compact />
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Common {selectedMode === 'single-node' ? 'Single-Node' : 'Multi-Node HA'} Outage Playbooks
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {guide.commonOutages.map((outage) => (
              <div key={outage.scenario} className="py-4 first:pt-0 last:pb-0 space-y-2 text-xs">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {outage.scenario}
                </div>
                <p className="text-slate-700 dark:text-slate-300">
                  <strong className="font-semibold">Root Cause: </strong>
                  {outage.rootCause}
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  <strong className="font-semibold text-slate-700 dark:text-slate-300">Logs to Check: </strong>
                  <code className="font-mono text-slate-900 dark:text-slate-100">{outage.logsToCheck}</code>
                </p>
                <p className="text-emerald-800 dark:text-emerald-300">
                  <strong className="font-semibold">Resolution: </strong>
                  {outage.resolution}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Official Tableau Help Documentation ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'})
            </h4>
            <ul className="space-y-1.5 text-xs">
              {docs.map((ref) => (
                <li key={ref.title}>
                  <a
                    href={getDocUrl(ref, workspace.osPreference)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 hover:underline font-medium"
                  >
                    <span>{ref.title}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Single-Node vs. Multi-Node Operational Comparison
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Operational Dimension</th>
                <th className="py-3 px-4 font-semibold">Single-Node</th>
                <th className="py-3 px-4 font-semibold">Multi-Node (HA Cluster)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.dimension} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.dimension}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 leading-relaxed">
                    {row.single}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 leading-relaxed">
                    {row.multi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
