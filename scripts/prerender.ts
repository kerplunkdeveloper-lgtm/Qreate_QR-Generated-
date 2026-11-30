/**
 * Post-build static prerendering of landing pages: writes dist/<route>/index.html
 * with route-specific <title>, meta description, canonical, Open Graph tags and
 * crawlable semantic content (replaced by React on load). Also writes the
 * sitemap and robots.txt for SITE_URL (src/constants/site.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { SITE_URL } from '../src/constants/site';
import { CONTENT_TYPES } from '../src/constants/contentTypes';
import { FAQ } from '../src/constants/faq';

const SITE = SITE_URL.replace(/\/$/, '');
const DIST = 'dist';
const shell = readFileSync(join(DIST, 'index.html'), 'utf8');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Page { path: string; title: string; description: string; h1: string; body: string; priority: number }

const typeLinks = CONTENT_TYPES.map((c) => `<li><a href="/qr/${c.slug}">${esc(c.seo.h1)}</a></li>`).join('');
const nav = `<nav aria-label="QR code generators"><ul>${typeLinks}</ul></nav>`;
const faqHtml = `<section><h2>Frequently asked questions</h2>${FAQ.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>`;

const pages: Page[] = [
  {
    path: '/', priority: 1.0,
    title: 'Free QR Code Generator with Logo — No Signup | Qreate',
    description: 'Create custom QR codes free with Qreate: add your logo, colours and frames, then download PNG, SVG, PDF or EPS. No signup, no watermark, 100% in your browser.',
    h1: 'Create QR Codes. Without Limits.',
    body: `<p>Design, customize and download professional QR codes in seconds. Completely free, private and watermark-free.</p>${nav}${faqHtml}`,
  },
  { path: '/templates', priority: 0.8, title: 'QR Code Templates — 30+ Free Designs | Qreate', description: 'Browse 30+ original QR code templates for restaurants, retail, events, payments and more. Apply one in a click — your content is kept.', h1: 'Template library', body: '<p>Original QR code designs for every industry.</p>' },
  { path: '/bulk-generator', priority: 0.8, title: 'Bulk QR Code Generator — CSV to ZIP | Qreate', description: 'Generate hundreds of QR codes from a CSV or spreadsheet at once, apply one design to all and download them as a ZIP. Free and private.', h1: 'Bulk QR Code Generator', body: '<p>Upload a CSV, map your columns and download every QR code as a ZIP.</p>' },
  { path: '/scanner', priority: 0.7, title: 'QR Code Scanner Online — Camera & Image | Qreate', description: 'Scan QR codes with your camera or from an image, right in your browser. See the content safely before opening anything.', h1: 'QR Code Scanner', body: '<p>Scan with your camera or upload an image. Nothing is uploaded.</p>' },
  { path: '/help', priority: 0.6, title: 'Help Centre — How to Create, Print & Scan QR Codes | Qreate', description: 'Guides for creating custom QR codes, choosing export formats, printing reliably and scanning safely with Qreate.', h1: 'Help Centre', body: `${nav}${faqHtml}` },
  { path: '/about', priority: 0.4, title: 'About Qreate', description: 'Qreate is a free, private QR code generator that runs entirely in your browser. Made by Kerplunk Media.', h1: 'About Qreate', body: '<p>Make it. Scan it. Qreate it.</p>' },
  { path: '/privacy', priority: 0.3, title: 'Privacy Policy | Qreate', description: 'How Qreate handles your data: everything stays in your browser.', h1: 'Privacy Policy', body: '<p>Qreate processes everything locally in your browser.</p>' },
  { path: '/terms', priority: 0.3, title: 'Terms and Conditions | Qreate', description: 'Terms for using the Qreate QR code generator.', h1: 'Terms and Conditions', body: '' },
  ...CONTENT_TYPES.map((c) => ({
    path: `/qr/${c.slug}`, priority: 0.9,
    title: `${c.seo.title} — Free, No Signup | Qreate`,
    description: c.seo.description,
    h1: c.seo.h1,
    body: `<p>${esc(c.seo.intro)}</p><p>${esc(c.seo.description)}</p>${nav}`,
  })),
];

function render(p: Page): string {
  const url = `${SITE}${p.path === '/' ? '/' : p.path}`;
  let html = shell;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`);
  html = html.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(p.description)}$2`);
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`);
  html = html.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`);
  html = html.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(p.title)}$2`);
  html = html.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(p.description)}$2`);
  html = html.replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(p.title)}$2`);
  html = html.replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(p.description)}$2`);
  if (p.path === '/' || p.path === '/help') {
    const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
    html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, '\\u003c')}</script>\n  </head>`);
  }
  // Crawlable SEO content (visually hidden while React boots to avoid FOUC; shown if JS is disabled)
  // plus a minimal critical-styled shell so the first paint matches the #011588 navbar cleanly.
  const seoBlock = `<main class="qreate-seo-only" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0"><h1>${esc(p.h1)}</h1><p>${esc(p.description)}</p>${p.body}</main>`;
  const bootShell = `<div aria-hidden="true" style="min-height:100vh;background:#f8fafc"><header style="height:76px;background:#011588;border-bottom:1px solid rgba(255,255,255,0.15);display:flex;align-items:center;padding:0 24px"><img src="/qreate-logo.jpg" alt="" style="height:54px;width:auto;border-radius:6px"/></header></div>`;
  html = html.replace('</head>', `<noscript><style>.qreate-seo-only{position:static!important;width:auto!important;height:auto!important;margin:0 auto!important;padding:32px 16px!important;max-width:860px;overflow:visible!important;clip:auto!important;white-space:normal!important;font-family:Inter,system-ui,sans-serif}</style></noscript>\n  </head>`);
  html = html.replace('<div id="root"></div>', `<div id="root">${bootShell}${seoBlock}</div>`);
  return html;
}

for (const p of pages) {
  const file = p.path === '/' ? join(DIST, 'index.html') : join(DIST, p.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(p));
}

// The SPA fallback shell (used for non-prerendered routes) must not carry page-specific copy.
const fallback = shell;
writeFileSync(join(DIST, '200.html'), fallback);

const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE}${p.path === '/' ? '/' : p.path}</loc><lastmod>${today}</lastmod><priority>${p.priority.toFixed(1)}</priority></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /my-qr-codes\nDisallow: /settings\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Prerendered ${pages.length} pages for ${SITE}; wrote sitemap.xml and robots.txt`);
