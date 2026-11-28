import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, FileDown, FileSpreadsheet, Loader2, Plus, Square, Trash2, Upload, XCircle } from 'lucide-react';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { TEMPLATES, applyTemplate } from '@/constants/templates';
import { useEditor } from '@/stores/editorStore';
import { toast } from '@/stores/uiStore';
import { useSeo } from '@/hooks/useSeo';
import { svgToCanvas } from '@/lib/qr-validator/decode';
import { setPngDpi } from '@/lib/export-engine/dpi';
import { BULK_TYPES, MAX_ROWS, autoMap, buildRows, detectFilenameColumn, failedReportCsv, linesToTable, looksLikeHeader, parseTable, primaryField, sampleCsv, type BulkRow, type Mapping, type Table } from '@/features/bulk-generator/bulk';
import type { BulkJob, BulkMessage } from '@/workers/bulk.worker';
import { downloadBlob } from '@/utils/download';
import type { ContentTypeId, QrDesign } from '@/types/qr';
import { Button } from '@/components/ui/button';
import { Checkbox, Input, Label, Segmented, Select, Textarea } from '@/components/ui/form';
import { Notice } from '@/components/ui/overlay';
import { PageHeader } from './PageHeader';
import { cn } from '@/utils/cn';

type Method = 'csv' | 'paste' | 'lines' | 'rows';
interface Output { index: number; filename: string; blob: Blob; url: string }

export function BulkPage() {
  useSeo({ title: 'Bulk QR Code Generator — CSV to ZIP', description: 'Generate hundreds of QR codes from a CSV or spreadsheet at once, apply one design to all and download them as a ZIP. Free and private.', path: '/bulk-generator' });
  const editorDesign = useEditor((s) => s.design);
  const [type, setType] = useState<ContentTypeId>('url');
  const [method, setMethod] = useState<Method>('csv');
  const [text, setText] = useState('');
  const [manual, setManual] = useState<{ value: string; name: string }[]>([{ value: '', name: '' }]);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<Mapping>({});
  const [fileCol, setFileCol] = useState(-1);
  const [designSource, setDesignSource] = useState<string>('current');
  const [format, setFormat] = useState<'png' | 'svg'>('png');
  const [size, setSize] = useState(1024);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [failures, setFailures] = useState<{ index: number; message: string }[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipping, setZipping] = useState(false);
  const worker = useRef<Worker | null>(null);
  const cancelled = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const table: Table = useMemo(() => {
    if (method === 'rows') return { headers: ['content', 'filename'], rows: manual.filter((r) => r.value.trim()).map((r) => [r.value.trim(), r.name.trim()]) };
    if (method === 'lines') return linesToTable(text);
    return parseTable(text, hasHeader);
  }, [method, text, manual, hasHeader]);

  // Auto-detect header + mapping whenever the input shape or type changes.
  useEffect(() => {
    if (method === 'csv' || method === 'paste') {
      const first = parseTable(text, false).rows[0];
      if (first) setHasHeader(looksLikeHeader(first, type));
    }
  }, [text, type, method]);
  const headerKey = table.headers.join('|');
  useEffect(() => {
    if (method === 'rows' || method === 'lines') {
      setMapping({ ...Object.fromEntries(CONTENT_TYPE_MAP[type].fields.map((f) => [f.name, -1])), [primaryField(type)]: 0 });
      setFileCol(method === 'rows' ? 1 : -1);
    } else {
      setMapping(autoMap(table.headers, type));
      setFileCol(detectFilenameColumn(table.headers));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headerKey, type, method]);

  const rows: BulkRow[] = useMemo(() => buildRows(table, type, mapping, fileCol, {}), [table, type, mapping, fileCol]);
  const valid = rows.filter((r) => r.payload);
  const invalid = rows.filter((r) => r.error);
  const truncated = table.rows.length > MAX_ROWS;
  const estMb = format === 'png' ? (valid.length * size * size * 0.035) / 1e6 : (valid.length * 40_000) / 1e6;

  const design: QrDesign = useMemo(() => {
    if (designSource === 'current') return editorDesign;
    const t = TEMPLATES.find((x) => x.id === designSource);
    return t ? applyTemplate(editorDesign, t) : editorDesign;
  }, [designSource, editorDesign]);

  useEffect(() => () => { worker.current?.terminate(); }, []);
  const clearOutputs = () => { outputs.forEach((o) => URL.revokeObjectURL(o.url)); setOutputs([]); setFailures([]); };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { toast.error('CSV is too large', 'The limit is 20 MB.'); return; }
    if (!/\.(csv|tsv|txt)$/i.test(f.name) && !/csv|text|excel/.test(f.type)) { toast.error('Please upload a .csv, .tsv or .txt file'); return; }
    setText(await f.text());
    toast.success(`Loaded ${f.name}`);
  };

  const cancel = () => {
    cancelled.current = true;
    worker.current?.terminate();
    worker.current = null;
    setProgress(null);
    toast.info('Generation cancelled');
  };

  const generate = async () => {
    if (!valid.length) return;
    clearOutputs();
    cancelled.current = false;
    const total = valid.length;
    setProgress({ done: 0, total });
    const byIndex = new Map(valid.map((r) => [r.index, r]));
    const w = new Worker(new URL('../workers/bulk.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const fails: { index: number; message: string }[] = [];
    const outs: Output[] = [];
    let done = 0;
    // Rasterisation runs sequentially on the main thread, fed by the worker.
    let chain = Promise.resolve();
    await new Promise<void>((resolve) => {
      w.onmessage = (e: MessageEvent<BulkMessage>) => {
        const m = e.data;
        if (m.type === 'done') { chain.then(() => resolve()); return; }
        chain = chain.then(async () => {
          if (cancelled.current) return;
          const row = byIndex.get(m.index)!;
          if (m.type === 'error') fails.push({ index: m.index, message: m.message });
          else {
            try {
              let blob: Blob;
              if (format === 'svg') blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${m.svg}`], { type: 'image/svg+xml' });
              else {
                const c = await svgToCanvas(m.svg, size, Math.round(size * m.aspect));
                const png = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('PNG encoding failed'))), 'image/png'));
                blob = new Blob([setPngDpi(new Uint8Array(await png.arrayBuffer()), 300)], { type: 'image/png' });
              }
              outs.push({ index: m.index, filename: `${row.filename}.${format}`, blob, url: URL.createObjectURL(blob) });
            } catch (err) {
              fails.push({ index: m.index, message: err instanceof Error ? err.message : 'Render failed' });
            }
          }
          done++;
          if (done % 5 === 0 || done === total) {
            setProgress({ done, total });
            await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
          }
        });
      };
      w.onerror = () => { fails.push({ index: -1, message: 'The background worker crashed. Try a smaller batch.' }); resolve(); };
      const job: BulkJob = { rows: valid.map((r) => ({ index: r.index, payload: r.payload! })), design, width: size };
      w.postMessage(job);
    });
    w.terminate();
    worker.current = null;
    if (cancelled.current) { outs.forEach((o) => URL.revokeObjectURL(o.url)); return; }
    outs.sort((a, b) => a.index - b.index);
    setOutputs(outs);
    setFailures(fails);
    setProgress(null);
    toast.success(`Generated ${outs.length} QR code${outs.length === 1 ? '' : 's'}`, fails.length ? `${fails.length} failed` : undefined);
  };

  const downloadZip = async () => {
    setZipping(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (const o of outputs) zip.file(o.filename, o.blob);
      if (invalid.length) zip.file('failed-rows.csv', failedReportCsv(rows, table));
      const blob = await zip.generateAsync({ type: 'blob', compression: format === 'svg' ? 'DEFLATE' : 'STORE' });
      downloadBlob(blob, `qreate-bulk-${type}-${outputs.length}.zip`);
    } catch (e) {
      toast.error('ZIP failed', e instanceof Error ? e.message : 'Out of memory? Try a smaller batch.');
    } finally {
      setZipping(false);
    }
  };

  const def = CONTENT_TYPE_MAP[type];
  const mapFields = def.fields.filter((f) => f.kind !== 'segmented' || method === 'csv' || method === 'paste');

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-6">
      <PageHeader title="Bulk QR Code Generator" description="Create many QR codes at once from a CSV, a spreadsheet paste or a list. One design is applied to all codes; everything runs in your browser."
        actions={<Button variant="outline" onClick={() => downloadBlob(new Blob([sampleCsv(type)], { type: 'text/csv' }), `qreate-sample-${type}.csv`)}><FileDown /> Download sample CSV</Button>} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="space-y-4 rounded-xl border border-line bg-surface p-5" aria-labelledby="b-input">
            <h2 id="b-input" className="text-[15px] font-semibold">1. Content</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="b-type">QR content type</Label>
                <Select id="b-type" value={type} onChange={(e) => { setType(e.target.value as ContentTypeId); clearOutputs(); }}>
                  {BULK_TYPES.map((t) => <option key={t} value={t}>{CONTENT_TYPE_MAP[t].label}</option>)}
                </Select>
              </div>
            </div>
            <Segmented label="Input method" value={method} onChange={(m) => { setMethod(m); clearOutputs(); }}
              options={[{ value: 'csv', label: 'CSV upload' }, { value: 'paste', label: 'Paste spreadsheet' }, { value: 'lines', label: 'One per line' }, { value: 'rows', label: 'Individual rows' }]} />

            {method === 'csv' && (
              <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void onFile(e.dataTransfer.files[0]); }}
                className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line p-6 text-center">
                <FileSpreadsheet className="h-6 w-6 text-muted" aria-hidden />
                <p className="text-sm text-muted">{text ? `${table.rows.length} rows loaded` : 'Drop a CSV file here or browse'}</p>
                <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload /> Choose CSV</Button>
                <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" aria-label="Upload CSV" data-testid="csv-input" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
              </div>
            )}
            {(method === 'paste' || method === 'lines') && (
              <div>
                <Label htmlFor="b-text">{method === 'paste' ? 'Paste rows copied from Excel / Google Sheets (tabs or commas)' : `One ${def.fields[0].label.toLowerCase()} per line`}</Label>
                <Textarea id="b-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-[160px] font-mono text-[12.5px]" placeholder={method === 'lines' ? 'https://example.com/a\nhttps://example.com/b' : 'filename\turl\nhome\thttps://example.com'} />
              </div>
            )}
            {method === 'rows' && (
              <div className="space-y-2">
                {manual.map((r, i) => (
                  <div key={i} className="flex gap-2">
                    <Input aria-label={`Row ${i + 1} content`} placeholder={def.fields.find((f) => f.name === primaryField(type))?.placeholder ?? 'Content'} value={r.value} onChange={(e) => setManual(manual.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                    <Input aria-label={`Row ${i + 1} file name`} placeholder="file name (optional)" className="w-44" value={r.name} onChange={(e) => setManual(manual.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    <Button variant="ghost" size="icon" aria-label={`Remove row ${i + 1}`} onClick={() => setManual(manual.length > 1 ? manual.filter((_, j) => j !== i) : [{ value: '', name: '' }])}><Trash2 /></Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => setManual([...manual, { value: '', name: '' }])}><Plus /> Add row</Button>
              </div>
            )}

            {(method === 'csv' || method === 'paste') && table.headers.length > 0 && (
              <div className="space-y-3 rounded-lg bg-surface2/60 p-3">
                <Checkbox id="b-header" checked={hasHeader} onChange={setHasHeader} label="First row contains column names" />
                <div className="grid gap-3 sm:grid-cols-2">
                  {mapFields.map((f) => (
                    <div key={f.name}>
                      <Label htmlFor={`map-${f.name}`}>{f.label}</Label>
                      <Select id={`map-${f.name}`} value={mapping[f.name] ?? -1} onChange={(e) => setMapping({ ...mapping, [f.name]: Number(e.target.value) })}>
                        <option value={-1}>— Not mapped —</option>
                        {table.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                      </Select>
                    </div>
                  ))}
                  <div>
                    <Label htmlFor="map-filename">File name column</Label>
                    <Select id="map-filename" value={fileCol} onChange={(e) => setFileCol(Number(e.target.value))}>
                      <option value={-1}>Automatic (qr-0001…)</option>
                      {table.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                    </Select>
                  </div>
                </div>
              </div>
            )}
          </section>

          {rows.length > 0 && (
            <section className="rounded-xl border border-line bg-surface" aria-labelledby="b-val">
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
                <h2 id="b-val" className="text-[15px] font-semibold">2. Validation</h2>
                <span className="flex items-center gap-1 text-[13px] text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" /> {valid.length} valid</span>
                {invalid.length > 0 && <span className="flex items-center gap-1 text-[13px] text-red-700 dark:text-red-400"><XCircle className="h-4 w-4" /> {invalid.length} invalid</span>}
                {invalid.length > 0 && <Button variant="ghost" size="sm" className="ml-auto" onClick={() => downloadBlob(new Blob([failedReportCsv(rows, table)], { type: 'text/csv' }), 'failed-rows.csv')}><FileDown /> Failed-row report</Button>}
              </div>
              <div className="max-h-[320px] overflow-auto scroll-thin">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 bg-surface2 text-xs text-muted"><tr><th className="px-4 py-2 font-medium">#</th><th className="px-4 py-2 font-medium">File name</th><th className="px-4 py-2 font-medium">Payload / error</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {rows.slice(0, 200).map((r) => (
                      <tr key={r.index} className={cn(r.error && 'bg-red-500/5')}>
                        <td className="px-4 py-2 tabular text-muted">{r.index + 1}</td>
                        <td className="max-w-[160px] truncate px-4 py-2">{r.filename}</td>
                        <td className={cn('max-w-[360px] truncate px-4 py-2 font-mono text-[12px]', r.error && 'font-sans text-red-700 dark:text-red-400')}>{r.error ?? r.payload}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 200 && <p className="px-4 py-2 text-xs text-muted">Showing the first 200 of {rows.length} rows.</p>}
              </div>
            </section>
          )}

          {outputs.length > 0 && (
            <section className="space-y-4 rounded-xl border border-line bg-surface p-5" aria-labelledby="b-out">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="b-out" className="text-[15px] font-semibold">4. Results</h2>
                <span className="text-[13px] text-muted">{outputs.length} files</span>
                <Button variant="accent" className="ml-auto" onClick={downloadZip} disabled={zipping}>{zipping ? <Loader2 className="animate-spin" /> : <Download />} Download all as ZIP</Button>
              </div>
              {failures.length > 0 && <Notice kind="error">{failures.length} codes could not be generated (for example content too long for a QR code).</Notice>}
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                {outputs.slice(0, 48).map((o) => (
                  <li key={o.index} className="overflow-hidden rounded-lg border border-line">
                    <img src={o.url} alt={o.filename} className="aspect-square w-full bg-white object-contain p-1" loading="lazy" />
                    <a href={o.url} download={o.filename} className="block truncate border-t border-line px-2 py-1.5 text-[11px] text-brand-blue hover:underline" title={`Download ${o.filename}`}>{o.filename}</a>
                  </li>
                ))}
              </ul>
              {outputs.length > 48 && <p className="text-xs text-muted">Previewing 48 of {outputs.length}. All files are included in the ZIP.</p>}
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="space-y-4 rounded-xl border border-line bg-surface p-5 lg:sticky lg:top-[72px]" aria-labelledby="b-design">
            <h2 id="b-design" className="text-[15px] font-semibold">3. Design & output</h2>
            <div>
              <Label htmlFor="b-design-src">Design applied to all codes</Label>
              <Select id="b-design-src" value={designSource} onChange={(e) => setDesignSource(e.target.value)}>
                <option value="current">My current generator design</option>
                {TEMPLATES.map((t) => <option key={t.id} value={t.id}>Template: {t.name}</option>)}
              </Select>
              <p className="mt-1.5 text-xs text-muted">Edit the design in the <Link to="/" className="text-brand-blue hover:underline">generator</Link>, then come back.</p>
            </div>
            <div>
              <Label>Format</Label>
              <Segmented label="Bulk format" value={format} onChange={setFormat} options={[{ value: 'png', label: 'PNG' }, { value: 'svg', label: 'SVG' }]} />
            </div>
            {format === 'png' && (
              <div>
                <Label htmlFor="b-size">Resolution</Label>
                <Select id="b-size" value={size} onChange={(e) => setSize(Number(e.target.value))}>
                  {[256, 512, 1024, 2048].map((s) => <option key={s} value={s}>{s} × {s}px</option>)}
                </Select>
              </div>
            )}
            {truncated && <Notice kind="warning">Only the first {MAX_ROWS.toLocaleString()} rows are processed per batch.</Notice>}
            {estMb > 300 && <Notice kind="warning">This batch needs roughly {Math.round(estMb)} MB of memory. Large batches can slow or crash the tab — consider SVG, a lower resolution or splitting the file.</Notice>}
            {progress ? (
              <div className="space-y-2" aria-live="polite">
                <div className="flex justify-between text-xs"><span>Generating…</span><span className="tabular">{progress.done} / {progress.total}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Generation progress">
                  <div className="h-full bg-brand-blue transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                </div>
                <Button variant="outline" className="w-full" onClick={cancel}><Square /> Cancel</Button>
              </div>
            ) : (
              <Button variant="accent" size="lg" className="w-full" onClick={generate} disabled={!valid.length} data-testid="bulk-generate">
                Generate {valid.length || ''} QR code{valid.length === 1 ? '' : 's'}
              </Button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
