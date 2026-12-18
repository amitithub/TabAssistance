import { CheckSquare, Cloud, ExternalLink, Layers, PhoneCall, Search } from 'lucide-react';
import { CLOUD_PLATFORM_GUIDES, CLOUD_PLATFORM_ORDER } from '../data/cloudPlatforms';
import { CloudProductId } from '../types/tableau';

interface TableauPlatformSectionViewProps {
  activeProduct: CloudProductId;
  onSelectProduct: (productId: CloudProductId) => void;
}

export function TableauPlatformSectionView({
  activeProduct,
  onSelectProduct,
}: TableauPlatformSectionViewProps) {
  const guide = CLOUD_PLATFORM_GUIDES[activeProduct];

  return (
    <div className="space-y-6">
      {/* Header + Separate Product Section Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
            <Cloud className="w-4 h-4 shrink-0" />
            <span>Salesforce &amp; Tableau Managed Analytics Suite</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            {guide.name}
          </h1>
          {guide.formerName && (
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {guide.formerName}
            </p>
          )}
          <p className="text-sm text-slate-600 dark:text-slate-300">{guide.tagline}</p>
        </div>

        <div
          role="tablist"
          aria-label="Tableau Cloud, Tableau Next, and Tableau CRM Sections"
          className="inline-flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shrink-0"
        >
          {CLOUD_PLATFORM_ORDER.map((id) => {
            const item = CLOUD_PLATFORM_GUIDES[id];
            const active = id === activeProduct;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onSelectProduct(id)}
                className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.name.replace(' (CRM Analytics)', '')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overview & When to Use on Live Call */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Platform Overview
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {guide.overview}
          </p>
        </div>

        <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-blue-900 dark:text-blue-200">
            <PhoneCall className="w-4 h-4 shrink-0" />
            <h2>Live Customer Call Usage</h2>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {guide.whenToUse}
          </p>
        </div>
      </section>

      {/* Architecture Layers */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
            {guide.name} Architecture Pipeline
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {guide.architectureLayers.map((tier) => (
            <div
              key={tier.layer}
              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
            >
              <div className="text-xs font-bold text-blue-700 dark:text-blue-400">
                {tier.layer}
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {tier.components}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {tier.purpose}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Live-Call Customer Troubleshooting Scenarios */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Common Customer Issues &amp; Live Troubleshooting Playbook
        </h2>

        <div className="grid grid-cols-1 gap-4">
          {guide.liveCallScenarios.map((scenario) => (
            <article
              key={scenario.issue}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                  {scenario.issue}
                </h3>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(scenario.searchQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search Web</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-red-50/70 dark:bg-red-950/25 border border-red-200/80 dark:border-red-900/60">
                  <div className="font-bold text-red-800 dark:text-red-300 mb-1">
                    Customer Symptom
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {scenario.symptom}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Root Cause
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {scenario.rootCause}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Live Call Triage Steps
                </div>
                <ol className="space-y-1.5">
                  {scenario.liveCallSteps.map((step, idx) => (
                    <li
                      key={step}
                      className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Checklist & Official Documentation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              First-5-Minutes Customer Call Checklist
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {guide.quickChecklist.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Official Documentation Links
          </h2>
          <div className="space-y-2">
            {guide.officialDocs.map((doc) => (
              <a
                key={doc.url}
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 text-xs font-semibold text-blue-700 dark:text-blue-400"
              >
                <span>{doc.title}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
