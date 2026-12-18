import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

interface CopyButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
}

export function CopyButton({ text, label = 'Copy', compact = false }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const { showToast } = useWorkspace();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast(`Copied to clipboard`);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      showToast('Clipboard unavailable in this browser context');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`${label}: ${text}`}
      className={`inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs font-medium'
      }`}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}
