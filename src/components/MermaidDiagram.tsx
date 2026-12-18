import { useEffect, useId, useState } from 'react';
import { Code2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export interface MermaidFallbackItem {
  id: string;
  label: string;
  sublabel?: string;
  processId?: string | null;
  active?: boolean;
  tone?: 'default' | 'active' | 'upstream' | 'danger';
}

interface MermaidDiagramProps {
  definition: string;
  title: string;
  caption?: string;
  fallbackItems?: MermaidFallbackItem[];
  onSelectProcess?: (processId: string) => void;
}

export function MermaidDiagram({
  definition,
  title,
  caption,
  fallbackItems = [],
  onSelectProcess,
}: MermaidDiagramProps) {
  const { workspace } = useWorkspace();
  const isDark = workspace.themePreference === 'dark';
  const reactId = useId().replace(/[:]/g, '_');
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      try {
        const mod = (await import('mermaid/dist/mermaid.esm.min.mjs')) as unknown as {
          default: typeof import('mermaid').default;
        };
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDark ? 'dark' : 'base',
          fontFamily: 'Public Sans, ui-sans-serif, system-ui, sans-serif',
          flowchart: {
            curve: 'basis',
            useMaxWidth: true,
          },
          themeVariables: isDark
            ? {
                primaryColor: '#1e293b',
                primaryTextColor: '#f8fafc',
                primaryBorderColor: '#475569',
                lineColor: '#60a5fa',
                secondaryColor: '#0f172a',
                tertiaryColor: '#1e293b',
              }
            : {
                primaryColor: '#f8fafc',
                primaryTextColor: '#0f172a',
                primaryBorderColor: '#cbd5e1',
                lineColor: '#2563eb',
                secondaryColor: '#eff6ff',
                tertiaryColor: '#f1f5f9',
              },
        });

        const uniqueRenderId = `mermaid_${reactId}_${Date.now()}`;
        const { svg } = await mermaid.render(uniqueRenderId, definition);
        if (!cancelled && svg && svg.includes('<svg')) {
          setSvgMarkup(svg);
        }
      } catch {
        // Headless DOM environments without SVG layout (e.g., jsdom) fall back cleanly
        if (!cancelled) {
          setSvgMarkup(null);
        }
      }
    }

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [definition, isDark, reactId]);

  const clickableItems = fallbackItems.filter((item) => Boolean(item.processId));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
          {caption && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{caption}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowSource((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>{showSource ? 'Hide Mermaid' : 'Mermaid Code'}</span>
        </button>
      </div>

      {svgMarkup ? (
        <div
          aria-label={title}
          className="w-full overflow-x-auto rounded-lg bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div
          aria-label={title}
          className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {fallbackItems.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-lg border text-xs ${
                  item.active || item.tone === 'active'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-slate-50'
                    : item.tone === 'danger'
                      ? 'border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/30 text-slate-900 dark:text-slate-100'
                      : item.tone === 'upstream'
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="font-semibold">{item.label}</div>
                {item.sublabel && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.sublabel}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {clickableItems.length > 0 && onSelectProcess && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Select a process to inspect details:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {clickableItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => item.processId && onSelectProcess(item.processId)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  item.active
                    ? 'border-blue-600 bg-blue-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showSource && (
        <pre className="p-3 rounded-lg bg-slate-950 text-slate-200 text-[11px] font-mono overflow-x-auto border border-slate-800">
          {definition}
        </pre>
      )}
    </div>
  );
}
