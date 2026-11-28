import { describe, expect, it } from 'vitest';
import { hasPersistedWifiPassword, sanitizeValuesForStorage } from '@/lib/storage/sanitize';
import { projectConfig } from '@/features/local-projects/projects';
import { DEFAULT_DESIGN } from '@/constants/design';

describe('Wi-Fi password persistence protection', () => {
  it('excludes password from wifi values while preserving ssid, encryption and hidden', () => {
    const cleaned = sanitizeValuesForStorage('wifi', {
      ssid: 'Office_5G',
      encryption: 'WPA',
      password: 'super-secret-password',
      hidden: true,
    });
    expect(cleaned).toEqual({
      ssid: 'Office_5G',
      encryption: 'WPA',
      password: '',
      hidden: true,
    });
  });

  it('does not alter non-wifi content values', () => {
    const input = { url: 'https://example.com', password: 'keep' };
    expect(sanitizeValuesForStorage('url', input)).toEqual(input);
  });

  it('detects legacy persisted wifi passwords', () => {
    expect(hasPersistedWifiPassword('wifi', { ssid: 'Net', password: 'secret' })).toBe(true);
    expect(hasPersistedWifiPassword('wifi', { ssid: 'Net', password: '' })).toBe(false);
    expect(hasPersistedWifiPassword('url', { password: 'secret' })).toBe(false);
  });

  it('strips wifi password and thumbnail from exported projectConfig', () => {
    const cfg = projectConfig({
      id: 'p1',
      name: 'Office Wi-Fi',
      contentType: 'wifi',
      values: { ssid: 'Office', encryption: 'WPA', password: 'secret-password', hidden: false },
      design: DEFAULT_DESIGN,
      folderId: null,
      favourite: false,
      createdAt: 1,
      updatedAt: 1,
    });
    expect(cfg.project.values.password).toBe('');
    expect(cfg.project.values.ssid).toBe('Office');
    expect(cfg.project.thumbnail).toBeUndefined();
  });
});
