import type { ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useToasts } from '@/stores/uiStore';

export function Dialog({ open, onOpenChange, title, description, children, className, footer }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; children?: ReactNode; className?: string; footer?: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] animate-fade-in" />
        <DialogPrimitive.Content
          className={cn('fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-line bg-surface shadow-pop animate-slide-up focus:outline-none', className)}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <DialogPrimitive.Title className="font-heading text-base font-semibold">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-1 text-sm text-muted">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close className="rounded-md p-1 text-muted hover:bg-surface2 hover:text-fg" aria-label="Close">
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="scroll-thin overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const TooltipProvider = TooltipPrimitive.Provider;

export function Tooltip({ content, children, side = 'top' }: { content: ReactNode; children: ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <TooltipPrimitive.Root delayDuration={300}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side={side} sideOffset={6} className="z-[60] max-w-xs rounded-md bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-pop animate-fade-in dark:bg-slate-100 dark:text-slate-900">
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function Accordion({ children, defaultValue, type = 'multiple' }: { children: ReactNode; defaultValue?: string[]; type?: 'multiple' }) {
  return (
    <AccordionPrimitive.Root type={type} defaultValue={defaultValue} className="divide-y divide-line">
      {children}
    </AccordionPrimitive.Root>
  );
}

export function AccordionItem({ value, title, icon, children, actions }: { value: string; title: ReactNode; icon?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <AccordionPrimitive.Item value={value} className="group">
      <AccordionPrimitive.Header className="flex items-center">
        <AccordionPrimitive.Trigger className="flex flex-1 items-center gap-2.5 rounded-lg py-3.5 text-left font-heading text-[14px] font-semibold text-fg transition-colors hover:text-brand-blue dark:hover:text-[#8FA9FF]">
          {icon && <span className="flex h-7 w-7 items-center justify-center rounded-md bg-surface2 text-muted transition-colors group-data-[state=open]:bg-brand-blue/10 group-data-[state=open]:text-brand-blue dark:group-data-[state=open]:text-[#8FA9FF] [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
          <span className="flex-1">{title}</span>
          <ChevronDown className="h-4 w-4 text-muted transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=open]:rotate-180" aria-hidden />
        </AccordionPrimitive.Trigger>
        {actions && <div className="ml-2 flex items-center">{actions}</div>}
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content className="overflow-hidden pb-5 data-[state=open]:animate-slide-up data-[state=closed]:hidden">{children}</AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  );
}

const TOAST_ICON = { success: CheckCircle2, error: XCircle, info: Info, warning: AlertTriangle };
const TOAST_COLOR = { success: 'text-emerald-600', error: 'text-red-600', info: 'text-brand-blue', warning: 'text-amber-600' };

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-20 left-1/2 z-[70] flex w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2 sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0">
      {toasts.map((t) => {
        const Icon = TOAST_ICON[t.kind];
        return (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex items-start gap-3 rounded-lg border border-line bg-surface p-3 shadow-pop animate-slide-up">
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', TOAST_COLOR[t.kind])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t.title}</p>
              {t.description && <p className="mt-0.5 break-words text-xs text-muted">{t.description}</p>}
            </div>
            <button onClick={() => dismiss(t.id)} className="rounded p-0.5 text-muted hover:text-fg" aria-label="Dismiss notification"><X className="h-3.5 w-3.5" /></button>
          </div>
        );
      })}
    </div>
  );
}

export function Notice({ kind = 'info', children, className }: { kind?: 'info' | 'warning' | 'error' | 'success'; children: ReactNode; className?: string }) {
  const Icon = TOAST_ICON[kind];
  const styles = {
    info: 'border-brand-blue/20 bg-brand-blue/5 text-fg',
    warning: 'border-amber-500/30 bg-amber-500/10 text-fg',
    error: 'border-red-500/30 bg-red-500/10 text-fg',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-fg',
  }[kind];
  return (
    <div className={cn('flex gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed', styles, className)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', TOAST_COLOR[kind])} aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
