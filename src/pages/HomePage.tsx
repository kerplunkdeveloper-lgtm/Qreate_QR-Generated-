import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Workspace } from '@/components/generator/Workspace';
import { FAQ_JSONLD, LandingSections } from '@/components/layout/LandingSections';
import { useSeo } from '@/hooks/useSeo';
import type { ContentTypeDef } from '@/constants/contentTypes';

const TRUST = ['No Signup Required', 'Unlimited QR Codes', 'High-Resolution Downloads', '100% Private'];

export function Hero({ label, title, description }: { label: string; title: React.ReactNode; description: string }) {
  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-6 pt-6 sm:px-6 lg:pt-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-orange">{label}</p>
      <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.14] tracking-tight sm:text-[36px] lg:text-[40px]">{title}</h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{description}</p>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Highlights">
          {TRUST.map((t) => (
            <li key={t} className="flex items-center gap-1.5 text-[13px] font-medium text-fg/90">
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomePage() {
  const loc = useLocation();
  useSeo({
    title: 'Free QR Code Generator with Logo — No Signup | Qreate',
    description: 'Create custom QR codes free with Qreate: add your logo, colours and frames, then download PNG, SVG, PDF or EPS. No signup, no watermark, 100% in your browser.',
    path: '/',
    jsonLd: FAQ_JSONLD,
  });
  useEffect(() => {
    if (loc.hash === '#generator') setTimeout(() => document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth' }), 50);
  }, [loc.hash]);

  return (
    <>
      <Hero
        label="Free online QR code generator"
        title={<>Create QR Codes.<br className="hidden sm:block" /> <span className="text-brand-blue dark:text-[#8FA9FF]">Without Limits.</span></>}
        description="Create custom QR codes with your logo, colours, and frames in seconds. 100% free, private in your browser, and ready for print."
      />
      <section id="generator" aria-label="QR code generator" className="mx-auto max-w-[1440px] scroll-mt-16 px-4 lg:px-6">
        <Workspace />
      </section>
      <LandingSections />
    </>
  );
}

export function TypeLanding({ def }: { def: ContentTypeDef }) {
  useSeo({ title: `${def.seo.title} — Free, No Signup`, description: def.seo.description, path: `/qr/${def.slug}` });
  return (
    <>
      <Hero label={`Free ${def.label} QR code generator`} title={def.seo.h1} description={`${def.seo.description}`} />
      <section id="generator" aria-label={`${def.label} QR code generator`} className="mx-auto max-w-[1440px] scroll-mt-16 px-4 lg:px-6">
        <Workspace initialType={def.id} heading={def.label} />
      </section>
      <LandingSections />
    </>
  );
}
