import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { BrandLogo } from './Brand';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import type { ContentTypeId } from '@/types/qr';

const TYPES: ContentTypeId[] = ['url', 'whatsapp', 'wifi', 'upi', 'vcard', 'google-review', 'menu', 'pdf'];

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  { title: 'Qreate', links: [{ to: '/about', label: 'About Qreate' }, { to: '/templates', label: 'Templates' }, { to: '/my-qr-codes', label: 'My QR Codes' }, { to: '/settings', label: 'Settings' }] },
  { title: 'QR Generator Types', links: TYPES.map((t) => ({ to: `/qr/${CONTENT_TYPE_MAP[t].slug}`, label: `${CONTENT_TYPE_MAP[t].label} QR` })) },
  { title: 'Free Tools', links: [{ to: '/', label: 'QR Code Generator' }, { to: '/bulk-generator', label: 'Bulk QR Generator' }, { to: '/scanner', label: 'QR Code Scanner' }, { to: '/templates', label: 'QR Templates' }] },
  { title: 'Resources', links: [{ to: '/help', label: 'Help Centre' }, { to: '/help#printing', label: 'Printing guide' }, { to: '/help#formats', label: 'Export formats' }, { to: '/help#static-dynamic', label: 'Static vs dynamic' }] },
  { title: 'Legal', links: [{ to: '/privacy', label: 'Privacy Policy' }, { to: '/terms', label: 'Terms and Conditions' }] },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-white/15 bg-[#011588] pb-24 text-white md:pb-0">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-8 px-4 py-12 sm:grid-cols-3 lg:grid-cols-6 lg:px-6">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <BrandLogo imgClassName="h-14 sm:h-16 lg:h-[72px]" />
          <p className="mt-3 max-w-xs text-sm text-indigo-100/80">Made for Creators. Built for Everyone.</p>
          <p className="mt-2 text-xs text-indigo-200/70">Make it. Scan it. Qreate it.</p>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="mb-3 text-[13px] font-semibold text-white">{c.title}</h2>
            <ul className="space-y-2">
              {c.links.map((l) => (
                <li key={l.to + l.label}><Link to={l.to} className="text-[13px] text-indigo-100/75 transition-colors hover:text-yellow-300">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-5 text-xs text-indigo-100/80 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <span>© {new Date().getFullYear()} Qreate. All rights reserved.</span>
          <a
            href="https://www.kerplunkmedia.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="kerplunk-spin-badge text-xs"
          >
            <span>Developed by <strong className="font-semibold text-yellow-300">Kerplunk Media</strong></span>
            <ExternalLink className="h-3.5 w-3.5 text-yellow-300" aria-hidden />
          </a>
        </div>
      </div>
    </footer>
  );
}
