import { Link } from 'react-router-dom';
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import {
  BadgeCheck, BedDouble, Briefcase, CalendarDays, ChevronDown, Gift, HeartPulse, Infinity as InfinityIcon, Lock, Megaphone,
  Package, Palette, ScanLine, Share2, ShoppingBag, Sparkles, UserX, UtensilsCrossed, Wallet, Download,
} from 'lucide-react';
import { FAQ } from '@/constants/faq';
import { CONTENT_TYPES } from '@/constants/contentTypes';

const WHY = [
  { icon: Gift, title: 'Completely Free', text: 'Every feature, every format, every resolution — no paywalls or trials.' },
  { icon: InfinityIcon, title: 'Unlimited Static QR Codes', text: 'Create as many codes as you need. Static codes never expire.' },
  { icon: UserX, title: 'No Account Required', text: 'Start designing instantly. No signup, no email, no login.' },
  { icon: Download, title: 'High-Resolution Exports', text: 'PNG, JPEG, WebP up to 8192 px, plus vector SVG, PDF and EPS.' },
  { icon: Palette, title: 'Advanced Customization', text: '20 body patterns, 10 eye frames and centres, gradients, logos and CTA frames.' },
  { icon: Lock, title: 'Private by Design', text: 'Everything is generated in your browser. Nothing is uploaded.' },
];

const USES = [
  { icon: UtensilsCrossed, label: 'Restaurants & cafés' }, { icon: Briefcase, label: 'Business cards' }, { icon: Package, label: 'Product packaging' },
  { icon: Megaphone, label: 'Marketing campaigns' }, { icon: CalendarDays, label: 'Events' }, { icon: BedDouble, label: 'Hotels' },
  { icon: HeartPulse, label: 'Healthcare' }, { icon: ShoppingBag, label: 'Retail stores' }, { icon: Wallet, label: 'Digital payments' },
  { icon: Share2, label: 'Social media' },
];

export function LandingSections() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-20 px-4 pt-20 lg:px-6">
      <section aria-labelledby="why-h">
        <h2 id="why-h" className="text-2xl font-semibold sm:text-[28px]">Why Qreate?</h2>
        <p className="mt-2 max-w-2xl text-muted">A professional QR code generator with logo support and vector exports — free, unlimited and without signup.</p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WHY.map((w) => (
            <li key={w.title} className="card-3d card-3d-hover rounded-2xl p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:text-[#8FA9FF]">
                <w.icon className="h-5 w-5" aria-hidden />
              </div>
              <h3 className="mt-4 text-[15px] font-semibold">{w.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{w.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how-h">
        <h2 id="how-h" className="text-2xl font-semibold sm:text-[28px]">How it works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Sparkles, title: 'Choose your QR type', text: `Pick from ${CONTENT_TYPES.length} types — website, WhatsApp, Wi-Fi, UPI, vCard and more — and enter your content.` },
            { icon: Palette, title: 'Customize your design', text: 'Apply a template or fine-tune colours, patterns, eyes, logo and frame. The preview updates live.' },
            { icon: ScanLine, title: 'Download and scan', text: 'Every design is decoded automatically before you download. Export to PNG, SVG, PDF or EPS.' },
          ].map((s, i) => (
            <li key={s.title} className="card-3d card-3d-hover rounded-2xl p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-yellow-300 to-amber-500 font-heading text-sm font-bold text-[#001487] shadow-soft">{i + 1}</span>
                <s.icon className="h-4 w-4 text-muted" aria-hidden />
              </div>
              <h3 className="mt-4 text-[15px] font-semibold">Step {i + 1}: {s.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="use-h">
        <h2 id="use-h" className="text-2xl font-semibold sm:text-[28px]">QR code use cases</h2>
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
