import { useState } from 'react';
import { Cloud, ExternalLink, HardDrive, Network, Shield } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { getDocUrl, PLATFORM_OFFICIAL_DOCS } from '../data/officialDocs';
import { PLATFORM_GUIDES, PLATFORM_ORDER } from '../data/platforms';
import { PlatformId } from '../types/tableau';
import { CopyButton } from './CopyButton';

export function PlatformsView() {
  const { workspace } = useWorkspace();
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>('aws');

  const guide = PLATFORM_GUIDES[selectedPlatform];
  const docs = PLATFORM_OFFICIAL_DOCS[selectedPlatform];

  return (
    <div className="space-y-8">
      {/* Header & Platform Subtopic Switcher */}
      <div className="space-y-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Enterprise Deployment Subtopics · On-Premises &amp; Cloud Infrastructure
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            On-Premises, AWS, Azure, GCP &amp; VMware Guides
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Platform-specific compute tiers, External Repository and External File Store mappings, port rules, and cloud/hypervisor troubleshooting grounded in Tableau Server Enterprise Deployment documentation.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Infrastructure Platform Subtopics"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          {PLATFORM_ORDER.map((id) => {
            const p = PLATFORM_GUIDES[id];
            const active = selectedPlatform === id;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setSelectedPlatform(id)}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {p.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Platform Hero Summary & Core Services Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div className="space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {guide.category} · Tableau Enterprise Reference Architecture
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{guide.name}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
            {guide.overview}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="space-y-1">
            <div className="font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>Compute Layer</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{guide.computeLayer}</p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <Network className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>External Load Balancer</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{guide.loadBalancer}</p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>External Repository (PostgreSQL)</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{guide.externalRepo}</p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>External File Store</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{guide.externalFileStore}</p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>Network &amp; Identity Security</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{guide.networkSecurity}</p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-500 dark:text-slate-400">
              Backup &amp; DR Strategy
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{guide.backupStrategy}</p>
          </div>
        </div>
      </section>

      {/* 3-Tier Architecture + Port Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {guide.shortLabel} 3-Tier Network &amp; Compute Layout
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {guide.architectureTiers.map((t, idx) => (
              <div key={t.tier} className="py-3.5 first:pt-0 last:pb-0 space-y-1 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  0{idx + 1}. {t.tier}
                </div>
                <div className="font-mono text-blue-800 dark:text-blue-300">{t.components}</div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{t.notes}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {guide.shortLabel} Production Best Practices
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {guide.bestPractices.map((bp) => (
                <li key={bp}>{bp}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {guide.shortLabel} Firewall &amp; Port Checklist
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-semibold">Port</th>
                  <th className="py-2.5 px-4 font-semibold">Proto</th>
                  <th className="py-2.5 px-4 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {guide.portChecklist.map((row) => (
                  <tr key={`${row.port}-${row.purpose}`}>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                      {row.port}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.protocol}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Platform-Specific Troubleshooting Scenarios */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {guide.shortLabel}-Specific Troubleshooting Scenarios
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {guide.troubleshootingScenarios.length} high-frequency incidents
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {guide.troubleshootingScenarios.map((sc) => (
            <div key={sc.issue} className="py-4 first:pt-0 last:pb-0 space-y-2.5 text-xs">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {sc.issue}
              </div>
              <p className="text-slate-700 dark:text-slate-300">
                <strong className="font-semibold">Symptoms: </strong>
                {sc.symptoms}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Keywords:</span>
                {sc.logKeywords.map((kw) => (
                  <span key={kw} className="inline-flex items-center gap-1 font-mono text-slate-900 dark:text-slate-100">
                    <code>{kw}</code>
                    <CopyButton text={kw} label="Copy" compact />
                  </span>
                ))}
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                <strong className="font-semibold text-slate-700 dark:text-slate-300">Root Cause: </strong>
                {sc.diagnosis}
              </p>
              <p className="text-emerald-800 dark:text-emerald-300">
                <strong className="font-semibold">Fix: </strong>
                {sc.fix}
              </p>
            </div>
          ))}
        </div>

        {/* Official Tableau Help Docs */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Official Tableau Help Documentation ({workspace.osPreference === 'linux' ? 'Linux' : 'Windows'})
          </h4>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
            {docs.map((ref) => (
              <a
                key={ref.title}
                href={getDocUrl(ref, workspace.osPreference)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 hover:underline font-medium"
              >
                <span>{ref.title}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Cross-Platform Reference Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Cross-Platform External Services Matrix (Advanced Management)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Platform</th>
                <th className="py-3 px-4 font-semibold">Compute</th>
                <th className="py-3 px-4 font-semibold">External Repository</th>
                <th className="py-3 px-4 font-semibold">External File Store</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {PLATFORM_ORDER.map((id) => {
                const p = PLATFORM_GUIDES[id];
                return (
                  <tr
                    key={id}
                    onClick={() => setSelectedPlatform(id)}
                    className={`cursor-pointer transition-colors ${
                      selectedPlatform === id
                        ? 'bg-blue-50/60 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {p.shortLabel}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.computeLayer}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.externalRepo}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.externalFileStore}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
