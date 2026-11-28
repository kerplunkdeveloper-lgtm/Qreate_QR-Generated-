import { useState } from 'react';
import { CheckCircle2, FlaskConical, Loader2, XCircle } from 'lucide-react';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import { stressTest, decodeCanvas, type StressResult } from '@/lib/qr-validator/decode';
import { DEFAULT_EXPORT, blobToCanvas, exportQr } from '@/lib/export-engine';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/overlay';
import { cn } from '@/utils/cn';

function Row({ label, value, level }: { label: string; value: string; level: 'good' | 'fair' | 'poor' | 'neutral' }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-[13px]">
      <span className="text-muted">{label}</span>
      <span className={cn('tabular text-right font-medium',
        level === 'good' && 'text-emerald-700 dark:text-emerald-400', level === 'fair' && 'text-amber-700 dark:text-amber-400', level === 'poor' && 'text-red-700 dark:text-red-400')}>{value}</span>
    </div>
  );
}

export function QualityPanel() {
  const g = useGenerator();
  const [results, setResults] = useState<StressResult[] | null>(null);
  const [running, setRunning] = useState(false);

  if (!g.rendered || !g.payload) return <p className="text-sm text-muted">Enter valid content to run quality checks.</p>;
  const { matrix, scene } = g.rendered;
  const d = g.design;
  const modules = matrix.size + 2 * d.margin;
  // Rule of thumb: â‰¥0.5 mm per module for close scanning, and scan distance â‰ˆ 10Ã— code width.
  const minMm = Math.max(20, Math.ceil(matrix.size * 0.5));
  const eclLimit = { L: 0.07, M: 0.15, Q: 0.25, H: 0.3 }[matrix.ecl];
  const fill = g.bytes / g.capacity;

  const run = async () => {
    setRunning(true);
    try {
      const aspect = scene.height / scene.width;
      const r = await stressTest(g.rendered!.svg, g.payload!, aspect);
      // Export a real PNG through the same pipeline as downloads and decode it.
      const exp = await exportQr(g.payload!, d, { ...DEFAULT_EXPORT, format: 'png', size: 512, dpi: null });
      const decoded = await decodeCanvas(await blobToCanvas(exp.blob));
      r.unshift({ label: 'Exported PNG (512px)', ok: decoded === g.payload, decoded });
      setResults(r);
    } catch {
      setResults([{ label: 'Stress test', ok: false, decoded: null }]);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="divide-y divide-line rounded-lg border border-line px-3">
        <Row label="Decoder verification" value={g.status === 'checking' ? 'Checkingâ€¦' : g.decoded === g.payload ? 'Decoded & matches' : 'Failed'} level={g.status === 'checking' ? 'neutral' : g.decoded === g.payload ? 'good' : 'poor'} />
        <Row label="Contrast" value={`${g.contrast.ratio.toFixed(1)}:1`} level={g.contrast.level} />
        <Row label="Quiet zone" value={`${d.margin} modules${d.margin >= 4 ? '' : ' (below 4)'}`} level={d.margin >= 4 ? 'good' : d.margin >= 2 ? 'fair' : 'poor'} />
        <Row label="Error correction" value={`${matrix.ecl} (â‰ˆ${Math.round(eclLimit * 100)}% codewords)`} level="neutral" />
        <Row label="Logo coverage" value={scene.hasLogo ? `${(scene.logoCoverage * 100).toFixed(1)}%` : 'No logo'} level={!scene.hasLogo ? 'neutral' : scene.logoCoverage < eclLimit * 0.6 ? 'good' : scene.logoCoverage < eclLimit ? 'fair' : 'poor'} />
        <Row label="Payload capacity" value={`${g.bytes} / ${g.capacity} bytes (v${matrix.version})`} level={fill < 0.9 ? 'good' : 'fair'} />
        <Row label="Recommended print size" value={`â‰¥ ${minMm} mm wide`} level="neutral" />
      </div>
      <p className="text-xs leading-relaxed text-muted">
        Print at least {minMm} mm ({(minMm / 25.4).toFixed(1)} in) wide â€” about {(minMm / matrix.size).toFixed(2)} mm per module across {modules} modules including margins. As a rule of thumb, scanning distance is about 10Ã— the code width (a {minMm / 10} cm code scans from about {minMm} cm).
      </p>

      <Button variant="outline" size="sm" onClick={run} disabled={running}>
        {running ? <Loader2 className="animate-spin" /> : <FlaskConical />} {running ? 'Testingâ€¦' : 'Run scan stress tests'}
      </Button>
      {results && (
        <ul className="space-y-1.5" aria-label="Stress test results">
          {results.map((r) => (
            <li key={r.label} className="flex items-center gap-2 text-[13px]">
              {r.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-red-600" />}
              <span className="flex-1">{r.label}</span>
              <span className={cn('text-xs font-medium', r.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400')}>{r.ok ? 'Pass' : 'Fail'}</span>
            </li>
          ))}
        </ul>
      )}
      {results?.some((r) => !r.ok) && <Notice kind="warning">Some stress tests failed. The code may not scan when printed small or photographed in poor conditions. Increase size, contrast or error correction, or simplify the style.</Notice>}
      <Notice kind="info">Digital decoding is a strong signal but not a guarantee. Always test a physical print with several phones before printing in bulk.</Notice>
    </div>
  );
}
