/**
 * Original, generic line symbols for the logo library (24×24 grid, stroke-based).
 * No third-party brand marks are included.
 */
export const ICON_LIBRARY: { id: string; label: string; body: string }[] = [
  { id: 'website', label: 'Website', body: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>' },
  { id: 'email', label: 'Email', body: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>' },
  { id: 'phone', label: 'Phone', body: '<path d="M6.6 3.5h2.6l1.6 4.2-2 1.4a11 11 0 0 0 6.1 6.1l1.4-2 4.2 1.6v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>' },
  { id: 'chat', label: 'Chat', body: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>' },
  { id: 'location', label: 'Location', body: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>' },
  { id: 'wifi', label: 'Wi-Fi', body: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.6 15.5a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19" r="1.1"/>' },
  { id: 'shopping', label: 'Shopping', body: '<path d="M5 8h14l-1.2 12H6.2L5 8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>' },
  { id: 'restaurant', label: 'Restaurant', body: '<path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10"/><path d="M17 21V3c-2 1.5-3 4-3 7v3h3"/>' },
  { id: 'music', label: 'Music', body: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
  { id: 'video', label: 'Video', body: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3V9z"/>' },
  { id: 'payment', label: 'Payment', body: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6 15h4"/>' },
  { id: 'contact', label: 'Contact', body: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>' },
  { id: 'calendar', label: 'Calendar', body: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>' },
  { id: 'download', label: 'Download', body: '<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 16v2.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V16"/>' },
  { id: 'camera', label: 'Camera', body: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.6"/>' },
  { id: 'star', label: 'Review', body: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8L12 3z"/>' },
  { id: 'heart', label: 'Heart', body: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>' },
  { id: 'gift', label: 'Offer', body: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5S10.5 4 8 4.5 7 8.5 12 8.5zM12 8.5S13.5 4 16 4.5s1 4-4 4z"/>' },
];

export function iconSvg(id: string, color = '#0F172A', bg: string | null = null): string {
  const icon = ICON_LIBRARY.find((i) => i.id === id) ?? ICON_LIBRARY[0];
  const back = bg ? `<rect width="24" height="24" rx="5" fill="${bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="240" height="240">${back}<g fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icon.body}</g></svg>`;
}

/** Base64 data URL (icons are ASCII so btoa is safe). */
export function iconDataUrl(id: string, color = '#0F172A', bg: string | null = null): string {
  return `data:image/svg+xml;base64,${btoa(iconSvg(id, color, bg))}`;
}
