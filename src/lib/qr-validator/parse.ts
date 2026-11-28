/** Identifies scanned QR content and extracts readable fields. Never executes anything. */

export type ScanKind = 'url' | 'wifi' | 'vcard' | 'mecard' | 'email' | 'phone' | 'sms' | 'geo' | 'event' | 'upi' | 'crypto' | 'whatsapp' | 'text';

export interface ParsedScan {
  kind: ScanKind;
  label: string;
  fields: [string, string][];
  /** Only set for http(s) links that the user may choose to open. */
  safeUrl?: string;
  warning?: string;
}

function splitEscaped(s: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; continue; }
    if (c === sep) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

function kv(body: string): Record<string, string> {
  const res: Record<string, string> = {};
  for (const part of splitEscaped(body, ';')) {
    const i = part.indexOf(':');
    if (i > 0) res[part.slice(0, i).toUpperCase()] = part.slice(i + 1);
  }
  return res;
}

const unV = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

function lookalike(host: string): string | undefined {
  if (/xn--/.test(host)) return 'This link uses an internationalised domain (punycode). Check carefully that it is the site you expect.';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return 'This link points to a raw IP address rather than a domain name.';
  return undefined;
}

export function parseScan(text: string): ParsedScan {
  const t = text.trim();

  if (/^WIFI:/i.test(t)) {
    const f = kv(t.slice(5));
    const sec = (f.T || 'nopass').toUpperCase();
    return {
      kind: 'wifi', label: 'Wi-Fi network',
      fields: [['Network (SSID)', f.S ?? ''], ['Security', sec === 'NOPASS' ? 'Open (no password)' : sec], ...(f.P ? [['Password', f.P] as [string, string]] : []), ...(f.H === 'true' ? [['Hidden', 'Yes'] as [string, string]] : [])],
    };
  }
  if (/^BEGIN:VCARD/i.test(t)) {
    const fields: [string, string][] = [];
    for (const line of t.split(/\r?\n/)) {
      const i = line.indexOf(':');
      if (i < 0) continue;
      const key = line.slice(0, i).split(';')[0].toUpperCase();
      const val = unV(line.slice(i + 1));
      const map: Record<string, string> = { FN: 'Name', ORG: 'Company', TITLE: 'Title', TEL: 'Phone', EMAIL: 'Email', URL: 'Website', NOTE: 'Note' };
      if (key === 'ADR') fields.push(['Address', val.split(';').filter(Boolean).join(', ')]);
      else if (map[key]) fields.push([map[key], val]);
    }
    return { kind: 'vcard', label: 'Contact (vCard)', fields };
  }
  if (/^MECARD:/i.test(t)) {
    const parts = splitEscaped(t.slice(7), ';');
    const fields: [string, string][] = [];
    const map: Record<string, string> = { N: 'Name', TEL: 'Phone', EMAIL: 'Email', URL: 'Website', ADR: 'Address', NOTE: 'Note' };
    for (const p of parts) {
      const i = p.indexOf(':');
      if (i > 0 && map[p.slice(0, i).toUpperCase()]) fields.push([map[p.slice(0, i).toUpperCase()], p.slice(i + 1)]);
    }
    return { kind: 'mecard', label: 'Contact (MeCard)', fields };
  }
  if (/^BEGIN:V(EVENT|CALENDAR)/i.test(t)) {
    const get = (k: string) => new RegExp(`^${k}[^:]*:(.*)$`, 'im').exec(t)?.[1] ?? '';
    const fmt = (s: string) => {
      const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(s);
      return m ? `${m[1]}-${m[2]}-${m[3]}${m[4] ? ` ${m[4]}:${m[5]}${s.endsWith('Z') ? ' UTC' : ''}` : ''}` : s;
    };
    return { kind: 'event', label: 'Calendar event', fields: [['Event', unV(get('SUMMARY'))], ['Starts', fmt(get('DTSTART'))], ['Ends', fmt(get('DTEND'))], ['Location', unV(get('LOCATION'))], ['Details', unV(get('DESCRIPTION'))]].filter(([, v]) => v) as [string, string][] };
  }
  if (/^mailto:/i.test(t)) {
    const [addr, q = ''] = t.slice(7).split('?');
    const p = new URLSearchParams(q);
    return { kind: 'email', label: 'Email', fields: [['To', decodeURIComponent(addr)], ['Subject', p.get('subject') ?? ''], ['Message', p.get('body') ?? '']].filter(([, v]) => v) as [string, string][] };
  }
  if (/^tel:/i.test(t)) return { kind: 'phone', label: 'Phone number', fields: [['Number', t.slice(4)]] };
  if (/^(SMSTO|sms):/i.test(t)) {
    const body = t.replace(/^(SMSTO|sms):/i, '');
    const [num, ...msg] = body.split(/[:?]/);
    return { kind: 'sms', label: 'Text message', fields: [['Number', num], ['Message', msg.join(':').replace(/^body=/, '')]].filter(([, v]) => v) as [string, string][] };
  }
  if (/^geo:/i.test(t)) {
    const [coords] = t.slice(4).split('?');
    const [lat, lng] = coords.split(',');
    return { kind: 'geo', label: 'Location', fields: [['Latitude', lat], ['Longitude', lng]], safeUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}` };
  }
  if (/^upi:\/\/pay/i.test(t)) {
    const p = new URLSearchParams(t.split('?')[1] ?? '');
    return {
      kind: 'upi', label: 'UPI payment request',
      fields: [['Payee UPI ID', p.get('pa') ?? ''], ['Payee name', p.get('pn') ?? ''], ['Amount', p.get('am') ? `${p.get('cu') ?? 'INR'} ${p.get('am')}` : 'Not set'], ['Note', p.get('tn') ?? '']].filter(([, v]) => v) as [string, string][],
      warning: 'Payment requests are never opened automatically. Scan it with your UPI app and verify the payee before paying.',
    };
  }
  const coin = /^(bitcoin|ethereum|litecoin|bitcoincash|dogecoin|solana|monero):([^?]+)(\?.*)?$/i.exec(t);
  if (coin) {
    const p = new URLSearchParams((coin[3] ?? '').slice(1));
    return {
      kind: 'crypto', label: `${coin[1][0].toUpperCase()}${coin[1].slice(1).toLowerCase()} payment`,
      fields: [['Address', coin[2]], ...(p.get('amount') ? [['Amount', p.get('amount')!] as [string, string]] : []), ...(p.get('value') ? [['Value (wei)', p.get('value')!] as [string, string]] : []), ...(p.get('label') ? [['Label', p.get('label')!] as [string, string]] : [])],
      warning: 'Crypto transactions are irreversible. Verify the full address in your wallet before sending.',
    };
  }
  try {
    const u = new URL(t);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      const isWa = /(^|\.)wa\.me$/.test(u.hostname);
      return {
        kind: isWa ? 'whatsapp' : 'url', label: isWa ? 'WhatsApp chat' : 'Website link',
        fields: [['Domain', u.hostname], ['Full link', u.href]],
        safeUrl: u.href,
        warning: lookalike(u.hostname) ?? (u.protocol === 'http:' ? 'This link is not encrypted (HTTP).' : undefined),
      };
    }
    return { kind: 'text', label: `Link (${u.protocol.replace(':', '')})`, fields: [['Content', t]], warning: 'This link uses a scheme that Qreate will not open. Copy it if you trust the source.' };
  } catch {
    return { kind: 'text', label: 'Text', fields: [['Content', t]] };
  }
}
