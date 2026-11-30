import { Link } from 'react-router-dom';
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import {
  BadgeCheck, BedDouble, Briefcase, CalendarDays, ChevronDown, Gift, HeartPulse, Infinity as InfinityIcon, Lock, Megaphone,
  Package, Palette, ScanLine, Share2, ShoppingBag, Sparkles, UserX, UtensilsCrossed, Wallet, Download,
} from 'lucide-react';
import { FAQ } from '@/constants/faq';
import { CONTENT_TYPES } from '@/constants/contentTypes';

const WHY = [
  { icon: Gift, title: '100% Free Forever', text: 'Every design tool, format, and HD export is free—no paywalls or watermarks.' },
  { icon: InfinityIcon, title: 'Never Expires', text: 'Static QR codes have no scan limits and keep working forever.' },
  { icon: UserX, title: 'No Signup Needed', text: 'Start creating right away. No account, no email, and no login.' },
  { icon: Download, title: 'Print & Web Ready', text: 'Download crisp PNG, JPEG, WebP up to 8K, or vector SVG, PDF, and EPS.' },
  { icon: Palette, title: 'Full Brand Control', text: 'Customize patterns, eye shapes, gradients, your logo, and CTA frames.' },
  { icon: Lock, title: 'Private by Design', text: 'Everything runs inside your browser. Your data is never uploaded.' },
];

const USES = [
  { icon: UtensilsCrossed, label: 'Restaurants & cafés' }, { icon: Briefcase, label: 'Business cards' }, { icon: Package, label: 'Product packaging' },
  { icon: Megaphone, label: 'Marketing campaigns' }, { icon: CalendarDays, label: 'Events' }, { icon: BedDouble, label: 'Hotels' },
  { icon: HeartPulse, label: 'Healthcare' }, { icon: ShoppingBag, label: 'Retail stores' }, { icon: Wallet, label: 'Digital payments' },
  { icon: Share2, label: 'Social media' },
];

export function LandingSections() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-16 px-4 pt-16 sm:px-6 md:space-y-20 md:pt-20">
      <section aria-labelledby="why-h">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-blue dark:text-[#8FA9FF]">Why Qreate</p>
        <h2 id="why-h" className="mt-1 text-2xl font-bold sm:text-[30px]">Built for speed, privacy &amp; print quality</h2>
        <p className="mt-2 max-w-2xl text-muted">Design custom QR codes with your logo and download print-ready files—free, unlimited, and without signup.</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WHY.map((w) => (
            <li key={w.title} className="card-3d card-3d-hover rounded-2xl p-6">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-blue/15 to-brand-blue/5 text-brand-blue ring-1 ring-brand-blue/15 dark:text-[#8FA9FF]">
                <w.icon className="h-5 w-5" aria-hidden />
              </div>
              <h3 className="mt-4 text-[15.5px] font-semibold">{w.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{w.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how-h">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-orange">Workflow</p>
        <h2 id="how-h" className="mt-1 text-2xl font-bold sm:text-[30px]">How it works</h2>
        <p className="mt-2 max-w-2xl text-muted">Three simple steps from entering your link or Wi-Fi details to scanning your custom QR code.</p>
        <div className="card-3d mt-6 overflow-hidden rounded-2xl">
          <img
            src="/images/qr-guide.jpg"
            alt="Visual guide: 1. Enter details, 2. Customize QR design, 3. Scan and download"
            className="aspect-[16/9] max-h-[380px] w-full object-cover"
            loading="lazy"
          />
        </div>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            { icon: Sparkles, title: 'Pick a QR type', text: `Choose from ${CONTENT_TYPES.length} types like Website, Wi-Fi, WhatsApp, or UPI, and enter your details.` },
            { icon: Palette, title: 'Style your QR', text: 'Pick a template or customize colours, shapes, logo, and frame with live preview.' },
            { icon: ScanLine, title: 'Download & share', text: 'Auto-checked for scan reliability. Export in PNG, SVG, PDF, or EPS in one click.' },
          ].map((s, i) => (
            <li key={s.title} className="card-3d card-3d-hover rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#011588] to-brand-blue font-heading text-sm font-bold text-white shadow-soft">{i + 1}</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface2 text-muted"><s.icon className="h-4 w-4" aria-hidden /></span>
              </div>
              <h3 className="mt-4 text-[15.5px] font-semibold">Step {i + 1}: {s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="use-h">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-blue dark:text-[#8FA9FF]">Use cases</p>
        <h2 id="use-h" className="mt-1 text-2xl font-bold sm:text-[30px]">QR code use cases</h2>
        <ul className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {USES.map((u) => (
            <li key={u.label} className="card-3d card-3d-hover flex items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-medium">
              <u.icon className="h-4 w-4 shrink-0 text-brand-blue dark:text-[#8FA9FF]" aria-hidden /> {u.label}
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted">
          Popular generators: {' '}
          {CONTENT_TYPES.filter((c) => ['whatsapp', 'wifi', 'upi', 'vcard', 'google-review', 'menu'].includes(c.id)).map((c, i, a) => (
            <span key={c.id}><Link to={`/qr/${c.slug}`} className="text-brand-blue hover:underline dark:text-[#8FA9FF]">{c.seo.h1}</Link>{i < a.length - 1 ? ' · ' : ''}</span>
          ))}
          {' '}· <Link to="/bulk-generator" className="text-brand-blue hover:underline dark:text-[#8FA9FF]">Bulk QR Code Generator</Link>
        </p>
      </section>

      <FaqSection />
    </div>
  );
}

export function FaqSection() {
  return (
    <section aria-labelledby="faq-h" id="faq">
      <h2 id="faq-h" className="text-2xl font-semibold sm:text-[28px]">Frequently asked questions</h2>
      <AccordionPrimitive.Root type="multiple" className="card-3d mt-8 divide-y divide-line rounded-2xl">
        {FAQ.map((f, i) => (
          <AccordionPrimitive.Item key={f.q} value={`f${i}`} className="group">
            <AccordionPrimitive.Header>
              <AccordionPrimitive.Trigger className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium">
                {f.q}
                <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-data-[state=open]:rotate-180" aria-hidden />
              </AccordionPrimitive.Trigger>
            </AccordionPrimitive.Header>
            <AccordionPrimitive.Content className="px-5 pb-5 text-sm leading-relaxed text-muted">{f.a}</AccordionPrimitive.Content>
          </AccordionPrimitive.Item>
        ))}
      </AccordionPrimitive.Root>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted"><BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Qreate creates static QR codes. Editable dynamic redirects and scan analytics are not available in this browser-only version.</p>
    </section>
  );
}

export const FAQ_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};
