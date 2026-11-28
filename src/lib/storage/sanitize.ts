import type { ContentTypeId, ContentValues } from '@/types/qr';

/**
 * Strips sensitive credentials (Wi-Fi passwords) before persisting form values
 * to IndexedDB, JSON backups, or project configs. Preserves SSID, security type,
 * hidden network flag, and all non-Wi-Fi content fields.
 */
export function sanitizeValuesForStorage(type: ContentTypeId, values: ContentValues): ContentValues {
  if (type !== 'wifi') return values;
  const { password: _omitted, ...rest } = values;
  return { ...rest, password: '' };
}

export function hasPersistedWifiPassword(type: ContentTypeId, values: ContentValues | undefined): boolean {
  return type === 'wifi' && typeof values?.password === 'string' && values.password.length > 0;
}
