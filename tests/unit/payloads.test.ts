import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { BUILDERS, buildPayload, decimalToUnits, escapeWifi, normalizeUrl, zonedToUtcStamp } from '@/lib/qr-encoder/payloads';
import { CONTENT_TYPES } from '@/constants/contentTypes';
import { createMatrix, QrCapacityError } from '@/lib/qr-engine/matrix';
import type { ContentTypeId, ContentValues } from '@/types/qr';

/** Rasterise a raw matrix and decode with jsQR (independent of our encoder). */
function decodeMatrix(payload: string): string | null {
  const m = createMatrix(payload, { ecl: 'M' });
  const px = 4, q = 4, W = (m.size + 2 * q) * px;
  const data = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) {
    if (!m.data[y * m.size + x]) continue;
    for (let dy = 0; dy < px; dy++) for (let dx = 0; dx < px; dx++) {
      const o = (((y + q) * px + dy) * W + (x + q) * px + dx) * 4;
      data[o] = data[o + 1] = data[o + 2] = 0;
    }
  }
  return jsQR(data, W, W)?.data ?? null;
}

const SAMPLES: Record<ContentTypeId, [ContentValues, string]> = {
  url: [{ url: 'example.com/path' }, 'https://example.com/path'],
  text: [{ text: 'Hello, world' }, 'Hello, world'],
  email: [{ to: 'a@b.co', subject: 'Hi there', body: 'Line 1\nLine 2' }, 'mailto:a@b.co?subject=Hi%20there&body=Line%201%0ALine%202'],
  phone: [{ cc: '91', number: '098765 43210' }, 'tel:+919876543210'],
  sms: [{ cc: '1', number: '(555) 123-4567', message: 'JOIN' }, 'SMSTO:+15551234567:JOIN'],
  whatsapp: [{ cc: '91', number: '9876543210', message: 'Hi & hello?' }, 'https://wa.me/919876543210?text=Hi%20%26%20hello%3F'],
  wifi: [{ ssid: 'Cafe', encryption: 'WPA', password: 'secret123' }, 'WIFI:T:WPA;S:Cafe;P:secret123;;'],
  vcard: [{ firstName: 'Asha', lastName: 'Rao', email: 'asha@x.io' }, 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Rao;Asha;;;\r\nFN:Asha Rao\r\nEMAIL;TYPE=INTERNET:asha@x.io\r\nEND:VCARD'],
  mecard: [{ name: 'Asha Rao', phone: '+91 98765', email: 'a@b.co' }, 'MECARD:N:Asha Rao;TEL:+9198765;EMAIL:a@b.co;;'],
  location: [{ mode: 'geo', latitude: '13.08', longitude: '80.27' }, 'geo:13.08,80.27'],
  event: [{ title: 'Launch', startDate: '2026-12-01', startTime: '10:00', endTime: '11:30', timezone: 'UTC' }, 'BEGIN:VEVENT\r\nSUMMARY:Launch\r\nDTSTART:20261201T100000Z\r\nDTEND:20261201T113000Z\r\nEND:VEVENT'],
  instagram: [{ mode: 'username', username: '@qreate' }, 'https://www.instagram.com/qreate/'],
  facebook: [{ mode: 'share', url: 'https://example.com' }, 'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.com'],
  youtube: [{ url: 'https://youtu.be/abc123' }, 'https://youtu.be/abc123'],
  twitter: [{ mode: 'post', text: 'Hello #qr' }, 'https://x.com/intent/post?text=Hello%20%23qr'],
  linkedin: [{ url: 'linkedin.com/in/someone' }, 'https://linkedin.com/in/someone'],
  telegram: [{ mode: 'username', username: 'qreate_bot' }, 'https://t.me/qreate_bot'],
  upi: [{ vpa: 'shop@okaxis', payee: 'My Shop', amount: '250', note: 'Order 12' }, 'upi://pay?pa=shop%40okaxis&pn=My%20Shop&am=250.00&cu=INR&tn=Order%2012'],
  crypto: [{ coin: 'bitcoin', address: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', amount: '0.01', label: 'Coffee' }, 'bitcoin:bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq?amount=0.01&label=Coffee'],
  'google-review': [{ url: 'https://g.page/r/abc/review' }, 'https://g.page/r/abc/review'],
  menu: [{ url: 'https://food.example.com/menu' }, 'https://food.example.com/menu'],
  pdf: [{ url: 'https://example.com/a.pdf' }, 'https://example.com/a.pdf'],
  video: [{ url: 'https://vimeo.com/1' }, 'https://vimeo.com/1'],
  audio: [{ url: 'https://example.com/a.mp3' }, 'https://example.com/a.mp3'],
  app: [{ url: 'https://apps.apple.com/app/id1' }, 'https://apps.apple.com/app/id1'],
  custom: [{ payload: 'RAW:123' }, 'RAW:123'],
};

describe('every content type', () => {
  it('has a sample covering it', () => {
    expect(CONTENT_TYPES.map((c) => c.id).sort()).toEqual(Object.keys(SAMPLES).sort());
  });

  it.each(Object.entries(SAMPLES))('%s builds the expected payload and round-trips through a decoder', (type, [values, expected]) => {
    const payload = BUILDERS[type as ContentTypeId](values);
    expect(payload).toBe(expected);
    expect(decodeMatrix(payload)).toBe(expected);
  });

  it.each(CONTENT_TYPES.map((c) => c.id))('%s reports a field-scoped error for empty input', (type) => {
    const r = buildPayload(type, {});
    expect(r.ok).toBe(false);
  });
});

describe('URL encoding & safety', () => {
  it('adds https and keeps bare origins tidy', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(normalizeUrl('https://example.com/')).toBe('https://example.com/');
  });
  it('rejects unsafe schemes', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', 'ftp://x.com']) {
      expect(() => normalizeUrl(bad)).toThrow();
    }
  });
  it('appends UTM parameters with encoding', () => {
    const p = BUILDERS.url({ url: 'https://example.com/?a=1', utm_source: 'flyer', utm_campaign: 'spring sale' });
    expect(p).toBe('https://example.com/?a=1&utm_source=flyer&utm_campaign=spring+sale');
  });
});

describe('Wi-Fi escaping', () => {
  it('escapes special characters', () => {
    expect(escapeWifi('a;b,c:d"e\\f')).toBe('a\\;b\\,c\\:d\\"e\\\\f');
    const p = BUILDERS.wifi({ ssid: 'My;Net', encryption: 'WPA', password: 'p@ss:word,1', hidden: true });
    expect(p).toBe('WIFI:T:WPA;S:My\\;Net;P:p@ss\\:word\\,1;H:true;;');
    expect(decodeMatrix(p)).toBe(p);
  });
  it('omits the password for open networks', () => {
    expect(BUILDERS.wifi({ ssid: 'Open', encryption: 'nopass', password: 'ignored' })).toBe('WIFI:T:nopass;S:Open;;');
  });
  it('validates WPA length', () => {
    expect(buildPayload('wifi', { ssid: 'x', encryption: 'WPA', password: 'short' }).ok).toBe(false);
  });
});

describe('vCard formatting', () => {
  it('escapes commas/semicolons and includes address', () => {
    const p = BUILDERS.vcard({ firstName: 'A', lastName: 'B', company: 'X, Inc; Ltd', street: '1 Main St', city: 'Chennai', country: 'India', notes: 'line1\nline2' });
    expect(p).toContain('ORG:X\\, Inc\\; Ltd');
    expect(p).toContain('ADR;TYPE=WORK:;;1 Main St;Chennai;;;India');
    expect(p).toContain('NOTE:line1\\nline2');
    expect(p.startsWith('BEGIN:VCARD\r\nVERSION:3.0')).toBe(true);
    expect(p.endsWith('END:VCARD')).toBe(true);
  });
});

describe('Calendar events', () => {
  it('converts zoned times to UTC', () => {
    expect(zonedToUtcStamp('2026-12-01', '10:00', 'Asia/Kolkata')).toBe('20261201T043000Z');
    expect(zonedToUtcStamp('2026-07-01', '09:00', 'America/New_York')).toBe('20260701T130000Z');
  });
  it('supports all-day events with exclusive DTEND', () => {
    const p = BUILDERS.event({ title: 'Fest', startDate: '2026-12-31', timezone: 'floating' });
    expect(p).toContain('DTSTART;VALUE=DATE:20261231');
    expect(p).toContain('DTEND;VALUE=DATE:20270101');
  });
  it('rejects an end before the start', () => {
    expect(buildPayload('event', { title: 'x', startDate: '2026-12-02', startTime: '10:00', endDate: '2026-12-01', endTime: '10:00', timezone: 'UTC' }).ok).toBe(false);
  });
});

describe('UPI', () => {
  it('validates VPA and amount', () => {
    expect(buildPayload('upi', { vpa: 'not-an-id', payee: 'x' }).ok).toBe(false);
    expect(buildPayload('upi', { vpa: 'a@ok', payee: 'x', amount: '1.234' }).ok).toBe(false);
    expect(BUILDERS.upi({ vpa: 'a.b@okicici', payee: 'Café Ūnicode' })).toBe('upi://pay?pa=a.b%40okicici&pn=Caf%C3%A9%20%C5%AAnicode&cu=INR');
  });
});

describe('Crypto', () => {
  it('encodes ETH amounts in wei without floating point error', () => {
    expect(decimalToUnits('0.1', 18)).toBe('100000000000000000');
    expect(BUILDERS.crypto({ coin: 'ethereum', address: '0x52908400098527886E0F7030069857D2E4169EE7', amount: '1.5' }))
      .toBe('ethereum:0x52908400098527886E0F7030069857D2E4169EE7?value=1500000000000000000');
  });
  it('rejects invalid addresses', () => {
    expect(buildPayload('crypto', { coin: 'ethereum', address: '0x123' }).ok).toBe(false);
  });
});

describe('Unicode and capacity', () => {
  it('round-trips multilingual text', () => {
    const t = 'தமிழ் — हिन्दी — 日本語 — العربية — 🎉';
    expect(decodeMatrix(t)).toBe(t);
  });
  it('throws a capacity error instead of producing an invalid code', () => {
    expect(() => createMatrix('x'.repeat(3000), { ecl: 'H' })).toThrow(QrCapacityError);
    expect(() => createMatrix('x'.repeat(100), { ecl: 'M', version: 2 })).toThrow(/Minimum version/);
  });
  it('honours a manual version and mask', () => {
    const m = createMatrix('hi', { ecl: 'L', version: 10, mask: 3 });
    expect(m.version).toBe(10);
    expect(m.mask).toBe(3);
    expect(m.size).toBe(57);
  });
});
