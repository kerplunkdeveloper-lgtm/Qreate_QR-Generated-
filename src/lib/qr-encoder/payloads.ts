import type { ContentTypeId, ContentValues } from '@/types/qr';

export class PayloadError extends Error {
  constructor(public readonly field: string, message: string) {
    super(message);
    this.name = 'PayloadError';
  }
}

const str = (v: ContentValues, k: string) => {
  const x = v[k];
  return typeof x === 'string' ? x.trim() : '';
};
const raw = (v: ContentValues, k: string) => {
  const x = v[k];
  return typeof x === 'string' ? x : '';
};
const bool = (v: ContentValues, k: string) => v[k] === true || v[k] === 'true';

function required(v: ContentValues, k: string, label: string): string {
  const s = str(v, k);
  if (!s) throw new PayloadError(k, `${label} is required.`);
  return s;
}

// ---------------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------------

const UNSAFE_SCHEMES = /^(javascript|data|vbscript|file|blob|about):/i;

/** Adds https:// when the scheme is missing and validates http(s) URLs. */
export function normalizeUrl(input: string, field = 'url'): string {
  let s = input.trim();
  if (!s) throw new PayloadError(field, 'URL is required.');
  if (UNSAFE_SCHEMES.test(s)) throw new PayloadError(field, 'This URL scheme is not allowed.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^:]+:\d/.test(s)) throw new PayloadError(field, 'Only http and https links are supported.');
    s = `https://${s.replace(/^\/+/, '')}`;
  }
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new PayloadError(field, 'Enter a valid URL, e.g. https://example.com');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new PayloadError(field, 'Only http and https links are supported.');
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') throw new PayloadError(field, 'The address needs a domain such as example.com.');
  if (/\s/.test(u.hostname)) throw new PayloadError(field, 'The domain cannot contain spaces.');
  // URL() always appends "/" to a bare origin; keep the user's form when they didn't type one.
  const bare = !s.endsWith('/') && u.pathname === '/' && !u.search && !u.hash;
  return bare ? u.href.slice(0, -1) : u.href;
}

export function isSafeHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function hostMatches(url: string, hosts: string[]): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/^www\.|^m\./, '');
    return hosts.some((x) => h === x || h.endsWith(`.${x}`));
  } catch {
    return false;
  }
}

function urlOnHost(v: ContentValues, k: string, hosts: string[], label: string): string {
  const u = normalizeUrl(required(v, k, label), k);
  if (!hostMatches(u, hosts)) throw new PayloadError(k, `Enter a ${label} on ${hosts[0]}.`);
  return u;
}

function handle(input: string, field: string): string {
  const h = input.trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(h)) throw new PayloadError(field, 'Use letters, numbers, dots, underscores or hyphens only.');
  return h;
}

// ---------------------------------------------------------------------------
// Phone helpers
// ---------------------------------------------------------------------------

export function e164(cc: string, num: string, field = 'number'): string {
  const code = cc.replace(/\D/g, '');
  const digits = num.replace(/[\s().-]/g, '');
  if (!digits) throw new PayloadError(field, 'Phone number is required.');
  if (!/^\+?\d+$/.test(digits)) throw new PayloadError(field, 'Phone numbers may contain digits, spaces, dashes and brackets only.');
  // A number typed with its own "+" overrides the selector.
  if (digits.startsWith('+')) {
    const all = digits.slice(1);
    if (all.length < 7 || all.length > 15) throw new PayloadError(field, 'International numbers have 7–15 digits.');
    return `+${all}`;
  }
  const national = digits.replace(/^0+/, '');
  const total = code.length + national.length;
  if (national.length < 4 || total < 7 || total > 15) throw new PayloadError(field, 'Enter a valid phone number (7–15 digits including country code).');
  return `+${code}${national}`;
}

// ---------------------------------------------------------------------------
// Escaping
// ---------------------------------------------------------------------------

/** Wi-Fi (ZXing MECARD-style) escaping: \ ; , : " must be backslash-escaped. */
export const escapeWifi = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
export const escapeMecard = (s: string) => s.replace(/([\\;,:"])/g, '\\$1').replace(/\r?\n/g, ' ');
/** RFC 6350 / RFC 5545 text escaping. */
export const escapeVText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// ---------------------------------------------------------------------------
// Date helpers for events
// ---------------------------------------------------------------------------

const pad = (n: number, l = 2) => String(n).padStart(l, '0');

/** Offset (minutes) of `tz` at the given UTC instant. */
function tzOffsetMinutes(utcMs: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const parts = Object.fromEntries(dtf.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return (asUtc - utcMs) / 60000;
}

/** Converts wall-clock date/time in an IANA zone to a UTC iCalendar stamp. */
export function zonedToUtcStamp(date: string, time: string, tz: string): string {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = (time || '00:00').split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - tzOffsetMinutes(guess, tz) * 60000;
  utc = guess - tzOffsetMinutes(utc, tz) * 60000; // second pass handles DST edges
  const t = new Date(utc);
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00Z`;
}

function icsStamp(date: string, time: string, tz: string, field: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new PayloadError(field, 'Choose a valid date.');
  if (time && !/^\d{2}:\d{2}$/.test(time)) throw new PayloadError(field, 'Choose a valid time.');
  if (!time) return date.replace(/-/g, '');
  if (tz === 'floating') return `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
  try {
    return zonedToUtcStamp(date, time, tz);
  } catch {
    throw new PayloadError('timezone', 'Unknown timezone.');
  }
}

// ---------------------------------------------------------------------------
// Crypto
// ---------------------------------------------------------------------------

export const CRYPTO_COINS = {
  bitcoin: { label: 'Bitcoin (BTC)', scheme: 'bitcoin', re: /^(bc1[a-z0-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/ },
  ethereum: { label: 'Ethereum (ETH)', scheme: 'ethereum', re: /^0x[a-fA-F0-9]{40}$/ },
  litecoin: { label: 'Litecoin (LTC)', scheme: 'litecoin', re: /^(ltc1[a-z0-9]{25,87}|[LM3][a-km-zA-HJ-NP-Z1-9]{26,33})$/ },
  bitcoincash: { label: 'Bitcoin Cash (BCH)', scheme: 'bitcoincash', re: /^((bitcoincash:)?[qp][a-z0-9]{41}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/ },
  dogecoin: { label: 'Dogecoin (DOGE)', scheme: 'dogecoin', re: /^[DA9][a-km-zA-HJ-NP-Z1-9]{25,34}$/ },
  solana: { label: 'Solana (SOL)', scheme: 'solana', re: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ },
} as const;
export type CoinId = keyof typeof CRYPTO_COINS;

/** Decimal string → integer string with `decimals` fractional digits (no floats). */
export function decimalToUnits(amount: string, decimals: number): string {
  const [i, f = ''] = amount.split('.');
  const frac = (f + '0'.repeat(decimals)).slice(0, decimals);
  return (BigInt(i || '0') * 10n ** BigInt(decimals) + BigInt(frac || '0')).toString();
}

const AMOUNT_RE = /^\d{1,12}(\.\d{1,18})?$/;

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

type Builder = (v: ContentValues) => string;

const q = encodeURIComponent;

export const BUILDERS: Record<ContentTypeId, Builder> = {
  url(v) {
    const u = new URL(normalizeUrl(raw(v, 'url')));
    const utm: [string, string][] = [
      ['utm_source', str(v, 'utm_source')], ['utm_medium', str(v, 'utm_medium')], ['utm_campaign', str(v, 'utm_campaign')],
      ['utm_content', str(v, 'utm_content')], ['utm_term', str(v, 'utm_term')],
    ];
    if (!utm.some(([, x]) => x)) return normalizeUrl(raw(v, 'url'));
    for (const [k, x] of utm) if (x) u.searchParams.set(k, x);
    return u.toString();
  },

  text(v) {
    const t = raw(v, 'text');
    if (!t.trim()) throw new PayloadError('text', 'Enter some text.');
    return t;
  },

  email(v) {
    const to = required(v, 'to', 'Recipient email');
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(to)) throw new PayloadError('to', 'Enter a valid email address.');
    const params: string[] = [];
    if (str(v, 'subject')) params.push(`subject=${q(str(v, 'subject'))}`);
    if (raw(v, 'body').trim()) params.push(`body=${q(raw(v, 'body'))}`);
    return `mailto:${to}${params.length ? `?${params.join('&')}` : ''}`;
  },

  phone(v) {
    return `tel:${e164(str(v, 'cc'), raw(v, 'number'))}`;
  },

  sms(v) {
    const n = e164(str(v, 'cc'), raw(v, 'number'));
    const msg = raw(v, 'message');
    return msg ? `SMSTO:${n}:${msg}` : `SMSTO:${n}`;
  },

  whatsapp(v) {
    const n = e164(str(v, 'cc'), raw(v, 'number')).slice(1);
    const msg = raw(v, 'message');
    return `https://wa.me/${n}${msg ? `?text=${q(msg)}` : ''}`;
  },

  wifi(v) {
    const ssid = raw(v, 'ssid');
    if (!ssid.trim()) throw new PayloadError('ssid', 'Network name (SSID) is required.');
    const enc = str(v, 'encryption') || 'WPA';
    const pw = raw(v, 'password');
    if (enc !== 'nopass') {
      if (!pw) throw new PayloadError('password', 'Password is required for secured networks.');
      if (enc === 'WPA' && (pw.length < 8 || pw.length > 63)) throw new PayloadError('password', 'WPA/WPA2 passwords are 8–63 characters.');
      if (enc === 'WEP' && ![5, 10, 13, 26].includes(pw.length)) throw new PayloadError('password', 'WEP keys are 5 or 13 characters (or 10/26 hex digits).');
    }
    let s = `WIFI:T:${enc};S:${escapeWifi(ssid)};`;
    if (enc !== 'nopass') s += `P:${escapeWifi(pw)};`;
    if (bool(v, 'hidden')) s += 'H:true;';
    return `${s};`;
  },

  vcard(v) {
    const first = str(v, 'firstName'), last = str(v, 'lastName');
    if (!first && !last && !str(v, 'company')) throw new PayloadError('firstName', 'Enter a name or company.');
    const email = str(v, 'email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new PayloadError('email', 'Enter a valid email address.');
    const L = ['BEGIN:VCARD', 'VERSION:3.0'];
    L.push(`N:${escapeVText(last)};${escapeVText(first)};;;`);
    L.push(`FN:${escapeVText([first, last].filter(Boolean).join(' ') || str(v, 'company'))}`);
    if (str(v, 'company')) L.push(`ORG:${escapeVText(str(v, 'company'))}`);
    if (str(v, 'title')) L.push(`TITLE:${escapeVText(str(v, 'title'))}`);
    if (str(v, 'mobile')) L.push(`TEL;TYPE=CELL:${str(v, 'mobile').replace(/[^\d+]/g, '')}`);
    if (str(v, 'office')) L.push(`TEL;TYPE=WORK,VOICE:${str(v, 'office').replace(/[^\d+]/g, '')}`);
    if (email) L.push(`EMAIL;TYPE=INTERNET:${email}`);
    if (str(v, 'website')) L.push(`URL:${normalizeUrl(str(v, 'website'), 'website')}`);
    const adr = ['street', 'city', 'state', 'postal', 'country'].map((k) => escapeVText(str(v, k)));
    if (adr.some(Boolean)) L.push(`ADR;TYPE=WORK:;;${adr.join(';')}`);
    if (raw(v, 'notes').trim()) L.push(`NOTE:${escapeVText(raw(v, 'notes').trim())}`);
    L.push('END:VCARD');
    return L.join('\r\n');
  },

  mecard(v) {
    const name = required(v, 'name', 'Name');
    const parts = [`N:${escapeMecard(name)}`];
    if (str(v, 'phone')) parts.push(`TEL:${str(v, 'phone').replace(/[^\d+]/g, '')}`);
    if (str(v, 'email')) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str(v, 'email'))) throw new PayloadError('email', 'Enter a valid email address.');
      parts.push(`EMAIL:${escapeMecard(str(v, 'email'))}`);
    }
    if (str(v, 'website')) parts.push(`URL:${escapeMecard(normalizeUrl(str(v, 'website'), 'website'))}`);
    if (str(v, 'address')) parts.push(`ADR:${escapeMecard(str(v, 'address'))}`);
    if (str(v, 'notes')) parts.push(`NOTE:${escapeMecard(str(v, 'notes'))}`);
    return `MECARD:${parts.join(';')};;`;
  },

  location(v) {
    const mode = str(v, 'mode') || 'geo';
    if (mode === 'url') {
      return urlOnHost(v, 'mapsUrl', ['google.com', 'maps.google.com', 'goo.gl', 'maps.app.goo.gl', 'g.co'], 'Google Maps link');
    }
    const lat = Number(str(v, 'latitude')), lng = Number(str(v, 'longitude'));
    if (!str(v, 'latitude') || !Number.isFinite(lat) || lat < -90 || lat > 90) throw new PayloadError('latitude', 'Latitude must be between -90 and 90.');
    if (!str(v, 'longitude') || !Number.isFinite(lng) || lng < -180 || lng > 180) throw new PayloadError('longitude', 'Longitude must be between -180 and 180.');
    const name = str(v, 'name');
    if (mode === 'maps') return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    return `geo:${lat},${lng}${name ? `?q=${lat},${lng}(${q(name)})` : ''}`;
  },

  event(v) {
    const title = required(v, 'title', 'Event name');
    const tz = str(v, 'timezone') || 'floating';
    const sd = required(v, 'startDate', 'Start date');
    const st = str(v, 'startTime');
    const ed = str(v, 'endDate') || sd;
    const et = str(v, 'endTime');
    const allDay = !st;
    const start = icsStamp(sd, st, tz, 'startDate');
    let end: string;
    if (allDay) {
      // DTEND is exclusive for all-day events
      const d = new Date(`${ed}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1);
      end = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
    } else {
      end = icsStamp(ed, et || st, tz, 'endDate');
      if (end < start) throw new PayloadError('endDate', 'The event must end after it starts.');
    }
    const L = ['BEGIN:VEVENT', `SUMMARY:${escapeVText(title)}`];
    L.push(allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`);
    L.push(allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`);
    if (str(v, 'venue')) L.push(`LOCATION:${escapeVText(str(v, 'venue'))}`);
    if (raw(v, 'description').trim()) L.push(`DESCRIPTION:${escapeVText(raw(v, 'description').trim())}`);
    L.push('END:VEVENT');
    return L.join('\r\n');
  },

  instagram(v) {
    if ((str(v, 'mode') || 'username') === 'url') return urlOnHost(v, 'url', ['instagram.com', 'instagr.am'], 'Instagram URL');
    return `https://www.instagram.com/${handle(required(v, 'username', 'Username'), 'username')}/`;
  },

  facebook(v) {
    const mode = str(v, 'mode') || 'page';
    if (mode === 'share') {
      const target = normalizeUrl(required(v, 'url', 'Link to share'), 'url');
      return `https://www.facebook.com/sharer/sharer.php?u=${q(target)}`;
    }
    return urlOnHost(v, 'url', ['facebook.com', 'fb.com', 'fb.me'], mode === 'profile' ? 'Facebook profile URL' : 'Facebook page URL');
  },

  youtube(v) {
    return urlOnHost(v, 'url', ['youtube.com', 'youtu.be'], 'YouTube URL');
  },

  twitter(v) {
    if ((str(v, 'mode') || 'profile') === 'post') {
      const text = raw(v, 'text');
      if (!text.trim()) throw new PayloadError('text', 'Enter the post text.');
      if ([...text].length > 280) throw new PayloadError('text', 'Posts are limited to 280 characters.');
      return `https://x.com/intent/post?text=${q(text)}`;
    }
    const p = str(v, 'profile');
    if (!p) throw new PayloadError('profile', 'Enter a username or profile URL.');
    if (/^https?:|\.com\//i.test(p)) return urlOnHost(v, 'profile', ['x.com', 'twitter.com'], 'X profile URL');
    return `https://x.com/${handle(p, 'profile')}`;
  },

  linkedin(v) {
    return urlOnHost(v, 'url', ['linkedin.com', 'lnkd.in'], (str(v, 'mode') || 'personal') === 'company' ? 'LinkedIn company page URL' : 'LinkedIn profile URL');
  },

  telegram(v) {
    const mode = str(v, 'mode') || 'username';
    if (mode === 'username') return `https://t.me/${handle(required(v, 'username', 'Username'), 'username')}`;
    return urlOnHost(v, 'url', ['t.me', 'telegram.me'], mode === 'channel' ? 'Telegram channel link' : 'Telegram group link');
  },

  upi(v) {
    const pa = required(v, 'vpa', 'UPI ID');
    if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(pa)) throw new PayloadError('vpa', 'Enter a valid UPI ID, e.g. name@bank.');
    const pn = required(v, 'payee', 'Payee name');
    const parts = [`pa=${q(pa)}`, `pn=${q(pn)}`];
    const am = str(v, 'amount');
    if (am) {
      if (!/^\d{1,7}(\.\d{1,2})?$/.test(am) || Number(am) <= 0) throw new PayloadError('amount', 'Amount must be a positive number with up to 2 decimals.');
      parts.push(`am=${Number(am).toFixed(2)}`);
    }
    parts.push('cu=INR');
    if (str(v, 'note')) parts.push(`tn=${q(str(v, 'note').slice(0, 80))}`);
    return `upi://pay?${parts.join('&')}`;
  },

  crypto(v) {
    const coin = (str(v, 'coin') || 'bitcoin') as CoinId;
    const def = CRYPTO_COINS[coin];
    if (!def) throw new PayloadError('coin', 'Unsupported cryptocurrency.');
    let addr = required(v, 'address', 'Wallet address');
    if (!def.re.test(addr)) throw new PayloadError('address', `This doesn't look like a valid ${def.label} address.`);
    if (coin === 'bitcoincash') addr = addr.replace(/^bitcoincash:/, '');
    const am = str(v, 'amount');
    if (am && (!AMOUNT_RE.test(am) || Number(am) <= 0)) throw new PayloadError('amount', 'Enter a positive amount.');
    const label = str(v, 'label');
    const params: string[] = [];
    if (coin === 'ethereum') {
      if (am) params.push(`value=${decimalToUnits(am, 18)}`);
    } else {
      if (am) params.push(`amount=${am}`);
      if (label) params.push(`label=${q(label)}`);
    }
    return `${def.scheme}:${addr}${params.length ? `?${params.join('&')}` : ''}`;
  },

  'google-review'(v) {
    return urlOnHost(v, 'url', ['google.com', 'g.page', 'goo.gl', 'maps.app.goo.gl', 'g.co'], 'Google review link');
  },

  menu(v) {
    return normalizeUrl(required(v, 'url', 'Menu URL'), 'url');
  },
  pdf(v) {
    return normalizeUrl(required(v, 'url', 'PDF URL'), 'url');
  },
  video(v) {
    return normalizeUrl(required(v, 'url', 'Video URL'), 'url');
  },
  audio(v) {
    return normalizeUrl(required(v, 'url', 'Audio URL'), 'url');
  },
  app(v) {
    return urlOnHost(v, 'url', ['play.google.com', 'apps.apple.com', 'itunes.apple.com'], 'Google Play or App Store URL');
  },

  custom(v) {
    const p = raw(v, 'payload');
    if (!p) throw new PayloadError('payload', 'Enter the raw QR content.');
    return p;
  },
};

export type BuildResult = { ok: true; payload: string } | { ok: false; field: string; message: string; empty: boolean };

/** Builds the payload, returning a structured error instead of throwing. */
export function buildPayload(type: ContentTypeId, values: ContentValues): BuildResult {
  try {
    return { ok: true, payload: BUILDERS[type](values) };
  } catch (e) {
    if (e instanceof PayloadError) {
      const empty = /required|^Enter (some|the|a name)|^Enter a username/i.test(e.message);
      return { ok: false, field: e.field, message: e.message, empty };
    }
    return { ok: false, field: '', message: e instanceof Error ? e.message : 'Invalid content', empty: false };
  }
}

/** Notes, warnings and suggestions that don't block generation. */
export function payloadHints(type: ContentTypeId, values: ContentValues): string[] {
  const hints: string[] = [];
  if (type === 'url') {
    const u = raw(values, 'url').trim();
    if (u && !/^[a-z]+:\/\//i.test(u)) hints.push(`We'll use https://${u.replace(/^\/+/, '')} — HTTPS is added automatically.`);
    if (/^http:\/\//i.test(u)) hints.push('This link uses insecure HTTP. Use HTTPS if the site supports it.');
  }
  if (type === 'crypto' && str(values, 'coin') === 'ethereum' && str(values, 'label')) {
    hints.push('Ethereum payment URIs (EIP-681) do not support labels, so the label is not encoded.');
  }
  return hints;
}
