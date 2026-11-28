import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ClipboardPaste, Copy, ExternalLink, History, ImageUp, ShieldAlert, SwitchCamera, Trash2 } from 'lucide-react';
import jsQR from 'jsqr';
import { decodeImageBlob } from '@/lib/qr-validator/decode';
import { parseScan, type ParsedScan } from '@/lib/qr-validator/parse';
import { db, uid } from '@/lib/storage/db';
import { copyText } from '@/utils/download';
import { toast } from '@/stores/uiStore';
import { useSeo } from '@/hooks/useSeo';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { Dialog, Notice } from '@/components/ui/overlay';
import { PageHeader } from './PageHeader';
import { cn } from '@/utils/cn';

interface ScanRecord { id: string; text: string; kind: string; label: string; at: number; source: 'camera' | 'image' }

function ResultCard({ text, parsed }: { text: string; parsed: ParsedScan }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-5" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Detected</p>
          <h2 className="text-lg font-semibold">{parsed.label}</h2>
        </div>
        <Button variant="outline" size="sm" onClick={() => copyText(text).then(() => toast.success('Copied to clipboard'), () => toast.error('Copy failed'))}><Copy /> Copy</Button>
      </div>
      <dl className="divide-y divide-line rounded-lg border border-line">
        {parsed.fields.map(([k, v], i) => (
          <div key={`${k}${i}`} className="grid grid-cols-[110px_1fr_auto] items-start gap-3 px-3 py-2.5 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="min-w-0 whitespace-pre-wrap break-words font-medium">{v}</dd>
            <button type="button" aria-label={`Copy ${k}`} className="rounded p-1 text-muted hover:text-fg" onClick={() => copyText(v).then(() => toast.success(`${k} copied`))}><Copy className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </dl>
      {parsed.warning && <Notice kind="warning">{parsed.warning}</Notice>}
      {parsed.safeUrl && (
        <Button variant="primary" onClick={() => setConfirm(true)}><ExternalLink /> Open link…</Button>
      )}
      <details className="text-xs text-muted">
        <summary className="cursor-pointer">Raw content</summary>
        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface2 p-3 font-mono text-[12px] text-fg">{text}</pre>
      </details>
      <Dialog open={confirm} onOpenChange={setConfirm} title="Open this link?" description="Only open links from sources you trust. Opening a link contacts that website."
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button onClick={() => { window.open(parsed.safeUrl, '_blank', 'noopener,noreferrer'); setConfirm(false); }}><ExternalLink /> Open in new tab</Button></>}>
        <p className="break-all rounded-md bg-surface2 p-3 font-mono text-[13px]">{parsed.safeUrl}</p>
      </Dialog>
    </div>
  );
}

export function ScannerPage() {
  useSeo({ title: 'QR Code Scanner Online — Camera & Image', description: 'Scan QR codes with your camera or from an image, right in your browser. See the content safely before opening anything.', path: '/scanner' });
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef<number>(0);
  const [active, setActive] = useState(false);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [camId, setCamId] = useState<string>('');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [camError, setCamError] = useState<string | null>(null);
  const [result, setResult] = useState<{ text: string; parsed: ParsedScan } | null>(null);
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadHistory = useCallback(() => db.getAll<ScanRecord>('scans').then((h) => setHistory(h.sort((a, b) => b.at - a.at))).catch(() => setHistory([])), []);
  useEffect(() => { void loadHistory(); }, [loadHistory]);

  const record = useCallback(async (text: string, source: ScanRecord['source']) => {
    const parsed = parseScan(text);
    setResult({ text, parsed });
    try {
      await db.put<ScanRecord>('scans', { id: uid(), text, kind: parsed.kind, label: parsed.label, at: Date.now(), source });
      const all = await db.getAll<ScanRecord>('scans');
      const stale = all.sort((a, b) => b.at - a.at).slice(200).map((s) => s.id);
      if (stale.length) await db.deleteMany('scans', stale);
      void loadHistory();
    } catch { /* history is best-effort */ }
  }, [loadHistory]);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setActive(false);
  }, []);
  useEffect(() => stop, [stop]);

  const start = async (deviceId?: string) => {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError(window.isSecureContext ? 'This browser does not support camera access.' : 'Camera access requires a secure (HTTPS) connection.');
      return;
    }
    stop();
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      stream.current = s;
      const v = video.current!;
      v.srcObject = s;
      await v.play();
      setActive(true);
      setResult(null);
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      setCams(devs);
      setCamId(s.getVideoTracks()[0]?.getSettings().deviceId ?? '');
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      let last = 0;
      const tick = (t: number) => {
        if (!stream.current) return;
        if (t - last > 120 && v.readyState >= 2 && v.videoWidth) {
          last = t;
          const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
          canvas.width = Math.round(v.videoWidth * scale);
          canvas.height = Math.round(v.videoHeight * scale);
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
          if (code?.data) {
            if (navigator.vibrate) navigator.vibrate(40);
            void record(code.data, 'camera');
            stop();
            return;
          }
        }
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setCamError(name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings, or upload an image instead.'
        : name === 'NotFoundError' ? 'No camera was found on this device.'
          : name === 'NotReadableError' ? 'The camera is in use by another app.' : 'Could not start the camera.');
      stop();
    }
  };

  const decodeFile = useCallback(async (file: Blob | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please choose an image file'); return; }
    if (file.size > 25 * 1024 * 1024) { toast.error('Image is too large', 'The limit is 25 MB.'); return; }
    setBusy(true);
    try {
      const text = await decodeImageBlob(file);
      if (text === null) toast.error('No QR code found', 'Try a sharper, well-lit image with the whole code visible.');
      else void record(text, 'image');
    } catch {
      toast.error('Could not read this image', 'The file may be corrupted.');
    } finally {
      setBusy(false);
    }
  }, [record]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); void decodeFile(item.getAsFile()); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [decodeFile]);

  const pasteButton = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith('image/'));
        if (type) { await decodeFile(await it.getType(type)); return; }
      }
      toast.info('No image on the clipboard', 'Copy a QR code image first, or press Ctrl/⌘+V on this page.');
    } catch {
      toast.info('Press Ctrl/⌘+V to paste', 'Your browser blocks direct clipboard reading here.');
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-6">
      <PageHeader title="QR Code Scanner" description="Scan with your camera, upload, drop or paste an image. Results are shown first — nothing opens automatically." />
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-line bg-slate-950">
            <video ref={video} playsInline muted className={cn('aspect-video w-full object-cover', !active && 'hidden')} aria-label="Camera preview" />
            {active && <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden><div className="h-1/2 aspect-square rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]" /></div>}
            {!active && (
              <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
                <Camera className="h-8 w-8" aria-hidden />
                <p className="text-sm">The camera starts only when you press the button.</p>
                <Button variant="accent" onClick={() => start()}><Camera /> Start camera</Button>
              </div>
            )}
          </div>
          {active && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={stop}><CameraOff /> Stop</Button>
              {cams.length > 1 && (
                <>
                  <div className="w-56"><Select aria-label="Choose camera" value={camId} onChange={(e) => { setCamId(e.target.value); void start(e.target.value); }}>
                    {cams.map((c, i) => <option key={c.deviceId} value={c.deviceId}>{c.label || `Camera ${i + 1}`}</option>)}
                  </Select></div>
                  <Button variant="ghost" onClick={() => { const f = facing === 'environment' ? 'user' : 'environment'; setFacing(f); stop(); setTimeout(() => void start(), 50); }}><SwitchCamera /> Front/back</Button>
                </>
              )}
            </div>
          )}
          {camError && <Notice kind="error">{camError}</Notice>}

          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); void decodeFile(e.dataTransfer.files[0]); }}
            className={cn('flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-8 text-center', drag ? 'border-brand-blue bg-brand-blue/5' : 'border-line bg-surface')}
          >
            <ImageUp className="h-6 w-6 text-muted" aria-hidden />
            <p className="text-sm text-muted">Drop a QR code image here, or</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}><ImageUp /> {busy ? 'Reading…' : 'Upload image'}</Button>
              <Button variant="ghost" onClick={pasteButton}><ClipboardPaste /> Paste image</Button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label="Upload QR image" data-testid="scan-input" onChange={(e) => { void decodeFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <p className="flex items-start gap-2 text-xs text-muted"><ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />Images and camera frames are decoded locally and never uploaded. Opening a scanned link contacts that website.</p>
        </div>

        <div className="space-y-4">
          {result ? <ResultCard text={result.text} parsed={result.parsed} /> : (
            <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">Scan results appear here.</div>
          )}
          <section aria-labelledby="hist-h" className="rounded-xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 id="hist-h" className="flex items-center gap-2 text-sm font-semibold"><History className="h-4 w-4" aria-hidden /> Scan history</h2>
              {history.length > 0 && <Button variant="ghost" size="sm" onClick={async () => { await db.clear('scans'); setHistory([]); toast.success('Scan history cleared'); }}><Trash2 /> Clear</Button>}
            </div>
            {history.length === 0 ? <p className="px-4 py-6 text-center text-xs text-muted">No scans yet. History is stored only in this browser.</p> : (
              <ul className="max-h-[420px] divide-y divide-line overflow-y-auto scroll-thin">
                {history.map((h) => (
                  <li key={h.id} className="flex items-center gap-2 px-4 py-2.5">
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setResult({ text: h.text, parsed: parseScan(h.text) })}>
                      <p className="truncate text-[13px] font-medium">{h.text}</p>
                      <p className="text-[11px] text-muted">{h.label} · {new Date(h.at).toLocaleString()}</p>
                    </button>
                    <button type="button" aria-label="Delete scan" className="rounded p-1 text-muted hover:text-red-600" onClick={async () => { await db.delete('scans', h.id); void loadHistory(); }}><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
