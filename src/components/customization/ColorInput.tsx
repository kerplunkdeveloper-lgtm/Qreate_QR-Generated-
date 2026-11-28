import { useEffect, useId, useState } from 'react';
import { create } from 'zustand';
import { Star } from 'lucide-react';
import { parseHex, toHex } from '@/lib/qr-validator/contrast';
import { readPref, writePref } from '@/lib/storage/prefs';
import { BRAND_COLORS } from '@/constants/design';
import { cn } from '@/utils/cn';

interface ColorPrefs {
  recent: string[];
  favourites: string[];
  pushRecent: (c: string) => void;
  toggleFavourite: (c: string) => void;
}

export const useColorPrefs = create<ColorPrefs>()((set, get) => ({
  recent: readPref<string[]>('recentColors', []),
  favourites: readPref<string[]>('favouriteColors', []),
  pushRecent: (c) => {
    const recent = [c.toUpperCase(), ...get().recent.filter((x) => x !== c.toUpperCase())].slice(0, 10);
    writePref('recentColors', recent);
    set({ recent });
  },
  toggleFavourite: (c) => {
    const C = c.toUpperCase();
    const f = get().favourites;
    const favourites = f.includes(C) ? f.filter((x) => x !== C) : [C, ...f].slice(0, 16);
    writePref('favouriteColors', favourites);
    set({ favourites });
  },
}));

export function ColorInput({ label, value, onChange, compact }: { label: string; value: string; onChange: (c: string) => void; compact?: boolean }) {
  const id = useId();
  const [text, setText] = useState(value.toUpperCase());
  const [mode, setMode] = useState<'hex' | 'rgb'>('hex');
  const { recent, favourites, pushRecent, toggleFavourite } = useColorPrefs();
  useEffect(() => setText(value.toUpperCase()), [value]);

  const commit = (c: string) => {
    const rgb = parseHex(c);
    if (!rgb) return;
    const hex = toHex(...rgb);
    onChange(hex);
    pushRecent(hex);
  };
  const rgb = parseHex(value) ?? [0, 0, 0];
  const fav = favourites.includes(value.toUpperCase());
  const swatches = [...new Set([...favourites, ...recent, ...BRAND_COLORS])].slice(0, compact ? 8 : 12);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={`${id}-hex`} className="text-[13px] font-medium">{label}</label>
        {!compact && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setMode(mode === 'hex' ? 'rgb' : 'hex')} className="rounded px-1.5 py-0.5 text-[11px] font-medium uppercase text-muted hover:bg-surface2 hover:text-fg">
              {mode === 'hex' ? 'RGB' : 'HEX'}
            </button>
            <button type="button" onClick={() => toggleFavourite(value)} aria-pressed={fav} aria-label={fav ? 'Remove colour from favourites' : 'Add colour to favourites'} className="rounded p-1 text-muted hover:bg-surface2 hover:text-brand-orange">
              <Star className={cn('h-3.5 w-3.5', fav && 'fill-brand-orange text-brand-orange')} />
            </button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input type="color" className="swatch" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} onBlur={(e) => pushRecent(e.target.value)} />
        {mode === 'hex' || compact ? (
          <input
            id={`${id}-hex`}
            value={text}
            spellCheck={false}
            maxLength={7}
            onChange={(e) => {
              const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
              setText(v.toUpperCase());
              if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toUpperCase());
            }}
            onBlur={() => (parseHex(text) ? commit(text) : setText(value.toUpperCase()))}
            className="h-9 w-full min-w-0 rounded-md border border-line bg-surface px-2.5 font-mono text-[13px] uppercase focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
          />
        ) : (
          <div className="grid w-full grid-cols-3 gap-1.5">
            {(['R', 'G', 'B'] as const).map((ch, i) => (
              <input
                key={ch}
                id={i === 0 ? `${id}-hex` : undefined}
                aria-label={`${label} ${ch}`}
                type="number"
                min={0}
                max={255}
                value={rgb[i]}
                onChange={(e) => {
                  const next = [...rgb] as [number, number, number];
                  next[i] = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                  onChange(toHex(...next));
                }}
                className="h-9 w-full min-w-0 rounded-md border border-line bg-surface px-2 text-[13px] tabular focus:border-brand-blue focus:outline-none"
              />
            ))}
          </div>
        )}
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Recent and favourite colours">
          {swatches.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => commit(c)}
              title={c}
              aria-label={`Use ${c}`}
              className={cn('h-5 w-5 rounded-[5px] border border-black/10 transition-transform hover:scale-110', value.toUpperCase() === c && 'ring-2 ring-brand-blue ring-offset-1 ring-offset-surface')}
              style={{ background: c }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
