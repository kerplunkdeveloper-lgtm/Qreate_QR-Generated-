import { useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react';
import { CONTENT_TYPES, type ContentTypeDef } from '@/constants/contentTypes';
import { useEditor } from '@/stores/editorStore';
import { cn } from '@/utils/cn';
import { Tooltip } from '@/components/ui/overlay';

const CATEGORIES = ['Essentials', 'Contact', 'Social', 'Payments', 'Business', 'Media', 'Advanced'] as const;

function useSelect() {
  const contentType = useEditor((s) => s.contentType);
  const setContentType = useEditor((s) => s.setContentType);
  return { contentType, setContentType };
}

/** Desktop / tablet glassmorphism sidebar. Collapses to an icon rail on tablets. */
export function TypeSidebar() {
  const { contentType, setContentType } = useSelect();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <nav aria-label="QR content types" className={cn('hidden md:block transition-[width] duration-200', collapsed ? 'w-[64px]' : 'w-[216px] xl:w-[232px]')}>
      <div className="glass-sidebar sticky top-[84px] max-h-[calc(100vh-100px)] overflow-y-auto scroll-thin rounded-2xl p-2.5">
        <div className="mb-2 flex items-center justify-between border-b border-line/70 px-2 pb-2 pt-1">
          {!collapsed && (
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-blue dark:text-[#8FA9FF]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              QR Types
            </span>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface2 hover:text-fg xl:hidden"
            aria-label={collapsed ? 'Expand content types' : 'Collapse content types'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        {CATEGORIES.map((cat) => {
          const items = CONTENT_TYPES.filter((c) => c.category === cat);
          return (
            <div key={cat} className="mb-2">
              {!collapsed && (
                <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted/80">
                  {cat}
                </div>
              )}
              <ul className="space-y-0.5">
                {items.map((c) => (
                  <li key={c.id}>
                    <TypeButton def={c} active={c.id === contentType} collapsed={collapsed} onClick={() => setContentType(c.id)} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function TypeButton({ def, active, collapsed, onClick }: { def: ContentTypeDef; active: boolean; collapsed: boolean; onClick: () => void }) {
  const Icon = def.icon;
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      aria-label={collapsed ? def.label : undefined}
      className={cn(
        'group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-all duration-150',
        collapsed && 'justify-center px-0 py-2.5',
        active
          ? 'border border-brand-blue/25 bg-brand-blue/10 font-semibold text-brand-blue shadow-soft dark:border-[#8FA9FF]/30 dark:bg-brand-blue/20 dark:text-[#8FA9FF]'
          : 'border border-transparent text-fg/85 hover:translate-x-0.5 hover:bg-surface/80 hover:text-fg',
      )}
    >
      {active && !collapsed && (
        <span className="absolute left-0 top-1/2 h-4 w-1 -translate-y-1/2 rounded-r-full bg-brand-blue dark:bg-[#8FA9FF]" aria-hidden />
      )}
      <Icon className={cn('h-4 w-4 shrink-0 transition-colors', active ? 'text-brand-blue dark:text-[#8FA9FF]' : 'text-muted group-hover:text-fg')} aria-hidden />
      {!collapsed && <span className="truncate">{def.label}</span>}
    </button>
  );
  return collapsed ? <Tooltip content={def.label} side="right">{btn}</Tooltip> : btn;
}

/** Mobile: horizontally scrollable glass chips. */
export function TypeChips() {
  const { contentType, setContentType } = useSelect();
  return (
    <nav aria-label="QR content types" className="-mx-4 md:hidden">
      <ul className="scrollbar-none flex gap-2 overflow-x-auto px-4 pb-1">
        {CONTENT_TYPES.map((c) => {
          const Icon = c.icon;
          const active = c.id === contentType;
          return (
            <li key={c.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setContentType(c.id)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium backdrop-blur-md transition-all',
                  active
                    ? 'border-yellow-300 bg-gradient-to-r from-yellow-300 to-amber-400 font-semibold text-[#001487] shadow-soft'
                    : 'border-line bg-surface/80 text-fg',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {c.short}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
