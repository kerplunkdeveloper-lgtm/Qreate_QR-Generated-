import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useSeo } from '@/hooks/useSeo';
import { useUi, type ThemePref } from '@/stores/uiStore';
import { useExport } from '@/stores/exportStore';
import { CONTENT_BY_SLUG, CONTENT_TYPES } from '@/constants/contentTypes';
import { RESOLUTIONS } from '@/constants/design';
import { FaqSection } from '@/components/layout/LandingSections';
import { Label, Segmented, Select } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { TypeLanding } from './HomePage';
import { PageHeader } from './PageHeader';
import type { ExportFormat } from '@/lib/export-engine';

function Prose({ children }: { children: ReactNode }) {
  return <div className="max-w-3xl space-y-4 text-[15px] leading-relaxed text-fg/90 [&_a]:text-brand-blue [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:scroll-mt-20 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">{children}</div>;
}

export function SettingsPage() {
  useSeo({ title: 'Settings', description: 'Qreate appearance and default export settings.', path: '/settings', noindex: true });
  const { theme, setTheme } = useUi();
  const { options, set } = useExport();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Settings" description="Preferences are stored in this browser (localStorage)." />
      <div className="space-y-6 rounded-xl border border-line bg-surface p-5">
        <div>
          <Label>Theme</Label>
          <Segmented label="Theme" value={theme} onChange={(t: ThemePref) => setTheme(t)}
            options={[{ value: 'light', label: <span className="flex items-center justify-center gap-1.5"><Sun className="h-3.5 w-3.5" />Light</span> }, { value: 'dark', label: <span className="flex items-center justify-center gap-1.5"><Moon className="h-3.5 w-3.5" />Dark</span> }, { value: 'system', label: <span className="flex items-center justify-center gap-1.5"><Monitor className="h-3.5 w-3.5" />System</span> }]} />
          <p className="mt-2 text-xs text-muted">The theme only changes the interface. Your QR code colours and exports are never affected.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="s-format">Default download format</Label>
            <Select id="s-format" value={options.format} onChange={(e) => set({ format: e.target.value as ExportFormat })}>
              {['png', 'jpeg', 'webp', 'svg', 'pdf', 'eps'].map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="s-size">Default resolution</Label>
            <Select id="s-size" value={options.size} onChange={(e) => set({ size: Number(e.target.value) })}>
              {RESOLUTIONS.map((r) => <option key={r} value={r}>{r} × {r}</option>)}
            </Select>
          </div>
        </div>
        <div className="border-t border-line pt-5">
          <p className="text-sm font-medium">Local data</p>
          <p className="mt-1 text-sm text-muted">Manage, back up or delete saved projects and history.</p>
          <Link to="/my-qr-codes" className="mt-3 inline-block"><Button variant="outline">Open My QR Codes</Button></Link>
        </div>
        <p className="border-t border-line pt-5 text-xs text-muted">Animations follow your operating system’s “reduce motion” setting automatically.</p>
      </div>
    </div>
  );
}

export function HelpPage() {
  useSeo({ title: 'Help Centre — How to Create, Print & Scan QR Codes', description: 'Guides for creating custom QR codes, choosing export formats, printing reliably and scanning safely with Qreate.', path: '/help' });
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-6">
      <PageHeader title="Help Centre" description="Everything you need to create QR codes that look great and scan reliably." />
      <Prose>
        <h2 id="start">Getting started</h2>
        <ul>
          <li>Choose a content type in the left sidebar (or the chips on mobile) and fill in the form.</li>
          <li>Style it under <b>Colours</b>, <b>Body pattern</b>, <b>Eyes</b>, <b>Logo</b> and <b>Frame</b> — or apply a <Link to="/templates">template</Link>.</li>
          <li>Watch the status badge: <b>Ready to Scan</b> appears only after the generated image has actually been decoded and matched your content.</li>
          <li>Pick a format and press <b>Download</b>. Each downloaded image is decoded again to confirm it scans.</li>
        </ul>
        <h2 id="formats">Choosing an export format</h2>
        <ul>
          <li><b>SVG</b> — vector, ideal for web and design tools. Keeps gradients, logos and transparency.</li>
          <li><b>PDF</b> — vector, print-ready. QR-only, A4, US Letter or custom page sizes with multiple copies per page.</li>
          <li><b>EPS</b> — vector PostScript (Level 3) for professional print workflows. Gradients are supported; raster logos are not embedded (use SVG or PDF to include them).</li>
          <li><b>PNG</b> — lossless raster with transparency; optional DPI metadata. <b>JPEG</b> and <b>WebP</b> — smaller files; JPEG has no transparency.</li>
        </ul>
        <h2 id="printing">Printing guide</h2>
        <ul>
          <li>Print at least 2 cm (0.8 in) wide; bigger for dense codes. Scan distance is roughly 10× the code width.</li>
          <li>Keep a quiet zone of at least 4 modules and strong contrast — dark code on a light, plain background.</li>
          <li>Use vector formats for professional printing, or raster at 300 DPI or more.</li>
          <li>Run the <b>Print &amp; scan quality</b> stress tests, then test a physical sample with several phones before printing in bulk.</li>
        </ul>
        <h2 id="logos">Logos</h2>
        <p>Upload PNG, JPG, SVG or WebP up to 5 MB. Uploaded SVGs are sanitised and anything that could run scripts is rejected. Qreate switches to error correction H, clears modules behind the logo, and warns when coverage becomes risky. Keep logos at 15–22% of the code width.</p>
        <h2 id="static-dynamic">Static vs dynamic QR codes</h2>
        <p>Qreate creates <b>static</b> QR codes: the content lives inside the pattern and never expires, but it cannot be changed after printing. Dynamic codes (editable redirects, scan analytics) require a server and are not offered in this browser-only app. Tip: point a static code to a page on your own website that you control.</p>
        <h2 id="files">PDF, video, audio and menu codes</h2>
        <p>Qreate does not host files. Upload your file to a public host (your website or a cloud drive with public sharing), then paste the public link.</p>
        <h2 id="scanning">Scanning safely</h2>
        <p>The <Link to="/scanner">scanner</Link> shows the decoded content first. Links only open after you confirm, and payment requests are never opened — verify payee details in your payment app.</p>
        <h2 id="shortcuts">Keyboard shortcuts</h2>
        <ul>
          <li><b>Ctrl/⌘ + Z</b> undo · <b>Ctrl/⌘ + Shift + Z</b> redo (outside text fields)</li>
          <li><b>Ctrl/⌘ + S</b> save locally · <b>Ctrl/⌘ + D</b> duplicate project</li>
        </ul>
        <h2 id="types">All QR code generators</h2>
        <p>{CONTENT_TYPES.map((c, i) => <span key={c.id}><Link to={`/qr/${c.slug}`}>{c.seo.h1}</Link>{i < CONTENT_TYPES.length - 1 ? ' · ' : ''}</span>)}</p>
      </Prose>
      <div className="mt-14"><FaqSection /></div>
    </div>
  );
}

export function AboutPage() {
  useSeo({ title: 'About Qreate', description: 'Qreate is a free, private QR code generator that runs entirely in your browser. Made by Kerplunk Media.', path: '/about' });
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="About Qreate" description="Make it. Scan it. Qreate it." />
      <Prose>
        <p>Qreate is a free QR code generator built for creators, businesses and everyone in between. It offers professional customization — 20 body patterns, 10 eye frames and centres, gradients, logos, call-to-action frames and 30+ templates — with exports to PNG, JPEG, WebP, SVG, PDF and EPS.</p>
        <p>Everything happens in your browser. There is no account, no server-side processing, no watermark and no limit on static codes. Every design is verified by decoding it locally before you download.</p>
        <p>Your Ideas. One Scan Away.</p>
        <p className="text-sm text-muted">Made by Kerplunk Media.</p>
      </Prose>
    </div>
  );
}

export function PrivacyPage() {
  useSeo({ title: 'Privacy Policy', description: 'How Qreate handles your data: everything stays in your browser.', path: '/privacy' });
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Privacy Policy" />
      <Prose>
        <p><b>Summary:</b> Qreate processes everything locally in your browser. We do not collect, transmit or sell your QR content, logos or projects.</p>
        <h2>What stays on your device</h2>
        <ul>
          <li>QR content, generated images and exports are created in your browser.</li>
          <li>Uploaded logos are processed locally and never uploaded.</li>
          <li>Saved projects, folders, custom templates, recent logos, scan history and drafts are stored in your browser’s IndexedDB. Preferences (theme, export defaults, favourite colours) are stored in localStorage.</li>
          <li>Camera frames used by the scanner are decoded locally and never recorded or sent anywhere. Camera access is requested only when you press “Start camera”.</li>
        </ul>
        <h2>No tracking</h2>
        <p>Qreate contains no analytics, advertising or tracking scripts. Web fonts are loaded from Google Fonts, which receives a standard web request (IP address and browser details) when the page loads; no QR content is included in that request.</p>
        <h2>Scanning destinations</h2>
        <p>A QR code may contain a link. When you or anyone else opens it, their device contacts that destination website, which has its own privacy practices.</p>
        <h2>Deleting your data</h2>
        <p>Use “Clear local storage” in <Link to="/my-qr-codes">My QR Codes</Link>, or clear this site’s data in your browser settings. Because we hold no copy, deleted data cannot be recovered unless you exported a backup.</p>
      </Prose>
    </div>
  );
}

export function TermsPage() {
  useSeo({ title: 'Terms and Conditions', description: 'Terms for using the Qreate QR code generator.', path: '/terms' });
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Terms and Conditions" />
      <Prose>
        <h2>Use of the service</h2>
        <p>Qreate is provided free of charge for personal and commercial use. QR codes you create are yours to use without attribution.</p>
        <h2>Your content</h2>
        <p>You are responsible for the content you encode and for ensuring that logos and trademarks you upload may be used by you. Do not use Qreate to create codes for fraud, phishing, malware or other unlawful purposes.</p>
        <h2>Payments</h2>
        <p>UPI and cryptocurrency codes only encode payment details. Qreate does not process, verify or guarantee payments.</p>
        <h2>No warranty</h2>
        <p>Qreate verifies designs digitally, but scanning depends on printing, size, surfaces, lighting and devices. The service is provided “as is” without warranties. Always test printed codes before distribution. To the extent permitted by law, we are not liable for losses arising from the use of generated codes.</p>
        <h2>Local storage</h2>
        <p>Projects live only in your browser. Clearing site data, using private browsing or switching devices can remove them. Keep backups of important work.</p>
      </Prose>
    </div>
  );
}

export function NotFoundPage() {
  useSeo({ title: 'Page not found', description: 'This page does not exist.', path: '/404', noindex: true });
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-heading text-6xl font-bold text-brand-blue">404</p>
      <h1 className="mt-4 text-2xl font-semibold">This page didn’t scan</h1>
      <p className="mt-2 text-muted">The page you’re looking for doesn’t exist or has moved.</p>
      <div className="mt-6 flex gap-2">
        <Link to="/"><Button variant="accent">Create a QR code</Button></Link>
        <Link to="/help"><Button variant="outline">Help Centre</Button></Link>
      </div>
    </div>
  );
}

export function QrTypeRoute() {
  const { slug = '' } = useParams();
  const def = CONTENT_BY_SLUG[slug];
  if (!def) return <NotFoundPage />;
  return <TypeLanding key={def.id} def={def} />;
}
