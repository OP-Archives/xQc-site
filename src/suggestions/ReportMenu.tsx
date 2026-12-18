import { Flag } from 'lucide-react';
import { useState } from 'react';
import { useReport } from './hooks';
import type { ReportReason } from './types';

export const REPORT_REASONS: { key: ReportReason; label: string }[] = [
  { key: 'spam', label: 'Spam or ad' },
  { key: 'offensive', label: 'Offensive or hateful' },
  { key: 'duplicate', label: 'Duplicate of another idea' },
  { key: 'off_topic', label: 'Not about the game' },
  { key: 'other', label: 'Something else' },
];

/** Lets logged-in viewers flag an idea. Enough reports hide it until a mod looks. */
export default function ReportMenu({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const report = useReport();
  if (report.isSuccess) {
    return <span className="text-xs text-text-secondary">Reported. Thanks, mods will take a look.</span>;
  }
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs text-text-secondary transition-colors hover:bg-dark-hover hover:text-primary"
      >
        <Flag size={12} />
        Report
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-border bg-dark-light p-1 shadow-xl"
        >
          <p className="px-2 py-1.5 text-xs text-text-secondary">What's wrong with it?</p>
          {REPORT_REASONS.map((r) => (
            <button
              key={r.key}
              role="menuitem"
              disabled={report.isPending}
              onClick={() => report.mutate({ id, reason: r.key }, { onSettled: () => setOpen(false) })}
              className="block w-full rounded px-2 py-1.5 text-left text-sm text-text-primary hover:bg-dark-hover disabled:opacity-50"
            >
              {r.label}
            </button>
          ))}
          {report.isError && <p className="px-2 py-1 text-xs text-red-300">{report.error.message}</p>}
        </div>
      )}
    </div>
  );
}
