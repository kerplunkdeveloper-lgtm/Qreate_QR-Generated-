import { AlertTriangle, CheckCircle2, CircleDashed, Loader2, XCircle } from 'lucide-react';
import type { ScanStatus } from '@/features/qr-generator/GeneratorContext';
import { cn } from '@/utils/cn';

const MAP: Record<ScanStatus, { label: string; cls: string; Icon: typeof CheckCircle2; spin?: boolean }> = {
  ready: { label: 'Ready to Scan', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  checking: { label: 'Checking QR', cls: 'bg-brand-blue/10 text-brand-blue dark:text-[#8FA9FF]', Icon: Loader2, spin: true },
  failed: { label: 'Scan Verification Failed', cls: 'bg-red-500/10 text-red-700 dark:text-red-400', Icon: XCircle },
  contrast: { label: 'Improve Colour Contrast', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400', Icon: AlertTriangle },
  empty: { label: 'Content Required', cls: 'bg-surface2 text-muted', Icon: CircleDashed },
  invalid: { label: 'Check Your Content', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400', Icon: AlertTriangle },
  capacity: { label: 'Content Too Long', cls: 'bg-red-500/10 text-red-700 dark:text-red-400', Icon: XCircle },
};

export function StatusBadge({ status, className }: { status: ScanStatus; className?: string }) {
  const s = MAP[status];
  return (
    <span role="status" aria-live="polite" data-status={status} className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', s.cls, className)}>
      <s.Icon className={cn('h-3.5 w-3.5', s.spin && 'animate-spin')} aria-hidden />
      {s.label}
    </span>
  );
}
