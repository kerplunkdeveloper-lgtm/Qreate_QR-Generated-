import Papa from 'papaparse';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { buildPayload } from '@/lib/qr-encoder/payloads';
import type { ContentTypeId, ContentValues } from '@/types/qr';

export const BULK_TYPES: ContentTypeId[] = ['url', 'text', 'email', 'phone', 'sms', 'whatsapp', 'wifi', 'vcard', 'mecard', 'location', 'upi', 'crypto', 'google-review', 'menu', 'pdf', 'video', 'audio', 'app', 'custom'];
export const MAX_ROWS = 10000;

export interface Table { headers: string[]; rows: string[][] }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Parses CSV/TSV (auto-delimiter) or plain lines. Strips formula-injection prefixes. */
export function parseTable(text: string, hasHeader: boolean): Table {
  const res = Papa.parse<string[]>(text.replace(/^﻿/, ''), { skipEmptyLines: 'greedy', delimiter: '' });
  const data = (res.data as string[][]).filter((r) => r.some((c) => c.trim()));
  if (!data.length) return { headers: [], rows: [] };
  const width = Math.max(...data.map((r) => r.length));
  const pad = (r: string[]) => Array.from({ length: width }, (_, i) => (r[i] ?? '').trim());
  if (hasHeader) {
    const headers = pad(data[0]).map((h, i) => h || `Column ${i + 1}`);
    return { headers, rows: data.slice(1).map(pad) };
  }
  return { headers: Array.from({ length: width }, (_, i) => `Column ${i + 1}`), rows: data.map(pad) };
}

/** Lines → single-column table (for "one value per line" input). */
export function linesToTable(text: string): Table {
  return { headers: ['content'], rows: text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => [l]) };
}

export function looksLikeHeader(firstRow: string[], type: ContentTypeId): boolean {
  const names = CONTENT_TYPE_MAP[type].fields.flatMap((f) => [norm(f.name), norm(f.label)]);
  return firstRow.some((c) => names.includes(norm(c)) || ['filename', 'name', 'file', 'content', 'value'].includes(norm(c)));
}

/** field name → column index (or -1). */
export type Mapping = Record<string, number>;

export function primaryField(type: ContentTypeId): string {
  const f = CONTENT_TYPE_MAP[type].fields.find((x) => x.kind !== 'segmented' && x.kind !== 'checkbox' && x.kind !== 'country' && !x.showWhen);
  return f?.name ?? CONTENT_TYPE_MAP[type].fields[0].name;
}

export function autoMap(headers: string[], type: ContentTypeId): Mapping {
  const def = CONTENT_TYPE_MAP[type];
  const map: Mapping = {};
  const used = new Set<number>();
  for (const f of def.fields) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && (norm(h) === norm(f.name) || norm(h) === norm(f.label)));
    map[f.name] = i;
    if (i >= 0) used.add(i);
  }
  const primary = primaryField(type);
  if (map[primary] === -1) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && ['content', 'value', 'data', 'link', 'url', 'text'].includes(norm(h)));
    map[primary] = i >= 0 ? i : headers.findIndex((_, idx) => !used.has(idx) && !/name|file/i.test(headers[idx]));
  }
  return map;
}

export function detectFilenameColumn(headers: string[]): number {
  return headers.findIndex((h) => ['filename', 'file', 'name', 'title', 'label', 'id'].includes(norm(h)));
}

export interface BulkRow {
  index: number;
  values: ContentValues;
  payload: string | null;
  error: string | null;
  filename: string;
}

const safeName = (s: string) => s.normalize('NFKC').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\s+/g, '-').slice(0, 80).replace(/^[-.]+|[-.]+$/g, '');

export function buildRows(table: Table, type: ContentTypeId, mapping: Mapping, filenameCol: number, defaults: ContentValues): BulkRow[] {
  const def = CONTENT_TYPE_MAP[type];
  const names = new Map<string, number>();
  return table.rows.slice(0, MAX_ROWS).map((r, index) => {
    const values: ContentValues = { ...def.defaults, ...defaults };
    for (const f of def.fields) {
      const col = mapping[f.name];
      if (col !== undefined && col >= 0) {
        const raw = r[col] ?? '';
        values[f.name] = f.kind === 'checkbox' ? /^(1|true|yes|y)$/i.test(raw) : raw;
      }
    }
    const res = buildPayload(type, values);
    let base = safeName(filenameCol >= 0 ? r[filenameCol] ?? '' : '') || `qr-${String(index + 1).padStart(4, '0')}`;
    const n = names.get(base) ?? 0;
    names.set(base, n + 1);
    if (n) base = `${base}-${n + 1}`;
    return { index, values, payload: res.ok ? res.payload : null, error: res.ok ? null : res.message, filename: base };
  });
}

export function sampleCsv(type: ContentTypeId): string {
  const samples: Partial<Record<ContentTypeId, string[][]>> = {
    url: [['filename', 'url', 'utm_source'], ['homepage', 'https://example.com', 'poster'], ['shop', 'https://example.com/shop', 'flyer']],
    text: [['filename', 'text'], ['greeting', 'Hello from Qreate'], ['serial-001', 'SN-2026-0001']],
    email: [['filename', 'to', 'subject', 'body'], ['support', 'support@example.com', 'Help', 'Hi team']],
    phone: [['filename', 'cc', 'number'], ['office', '91', '9876543210']],
    sms: [['filename', 'cc', 'number', 'message'], ['optin', '91', '9876543210', 'JOIN']],
    whatsapp: [['filename', 'cc', 'number', 'message'], ['sales', '91', '9876543210', 'Hi! I have a question.']],
    wifi: [['filename', 'ssid', 'encryption', 'password', 'hidden'], ['guest', 'Cafe Guest', 'WPA', 'welcome123', 'false'], ['lobby', 'Lobby', 'nopass', '', 'false']],
    vcard: [['filename', 'firstName', 'lastName', 'company', 'title', 'mobile', 'email', 'website'], ['asha', 'Asha', 'Rao', 'Qreate', 'Designer', '+919876543210', 'asha@example.com', 'https://example.com']],
    mecard: [['filename', 'name', 'phone', 'email'], ['asha', 'Asha Rao', '+919876543210', 'asha@example.com']],
    location: [['filename', 'mode', 'latitude', 'longitude', 'name'], ['store', 'geo', '13.0827', '80.2707', 'Chennai Store']],
    upi: [['filename', 'vpa', 'payee', 'amount', 'note'], ['table-1', 'shop@okaxis', 'My Shop', '250', 'Table 1']],
    crypto: [['filename', 'coin', 'address', 'amount'], ['btc', 'bitcoin', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', '0.001']],
    custom: [['filename', 'payload'], ['raw-1', 'ANY RAW CONTENT']],
  };
  const fields = CONTENT_TYPE_MAP[type].fields.filter((f) => f.kind !== 'segmented').map((f) => f.name);
  const rows = samples[type] ?? [['filename', ...fields], ['example-1', ...fields.map((f) => (f === 'url' ? 'https://example.com' : ''))]];
  return Papa.unparse(rows);
}

/** Prefix cells that spreadsheets would evaluate as formulas. */
const csvSafe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

export function failedReportCsv(rows: BulkRow[], table: Table): string {
  return Papa.unparse([['row', 'error', ...table.headers], ...rows.filter((r) => r.error).map((r) => [String(r.index + 1), r.error ?? '', ...(table.rows[r.index] ?? [])].map(csvSafe))]);
}
