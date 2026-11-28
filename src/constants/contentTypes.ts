import {
  AppWindow, AtSign, Bitcoin, CalendarDays, Code2, Contact, Facebook, FileText, IdCard, IndianRupee, Instagram,
  Link2, Linkedin, MapPin, MessageCircle, MessageSquareText, Music2, Phone, Send, Star, Twitter, Type,
  UtensilsCrossed, Video, Wifi, Youtube, type LucideIcon,
} from 'lucide-react';
import type { ContentTypeId, ContentValues } from '@/types/qr';
import { CRYPTO_COINS } from '@/lib/qr-encoder/payloads';

export type FieldKind = 'text' | 'textarea' | 'url' | 'email' | 'tel' | 'select' | 'checkbox' | 'password' | 'number' | 'date' | 'time' | 'country' | 'timezone' | 'segmented';

export interface FieldSpec {
  name: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  half?: boolean;
  group?: string; // collapsible group label
  maxLength?: number;
  showWhen?: (v: ContentValues) => boolean;
  counter?: boolean;
}

export interface ContentTypeDef {
  id: ContentTypeId;
  label: string;
  short: string;
  icon: LucideIcon;
  slug: string;
  category: 'Essentials' | 'Contact' | 'Social' | 'Payments' | 'Business' | 'Media' | 'Advanced';
  fields: FieldSpec[];
  defaults: ContentValues;
  notice?: string;
  seo: { title: string; description: string; h1: string; intro: string };
}

const mode = (opts: [string, string][]): FieldSpec => ({
  name: 'mode', label: 'Type', kind: 'segmented', options: opts.map(([value, label]) => ({ value, label })),
});
const isMode = (m: string) => (v: ContentValues) => (v.mode || '') === m;
const notMode = (m: string) => (v: ContentValues) => (v.mode || '') !== m;

const HOSTED_NOTICE = 'Qreate does not host files. Upload your file to a public host (your website, Google Drive, Dropbox, etc.) and paste its public link here. The QR code stores that link permanently.';

export const CONTENT_TYPES: ContentTypeDef[] = [
  {
    id: 'url', label: 'Website URL', short: 'URL', icon: Link2, slug: 'url', category: 'Essentials',
    fields: [
      { name: 'url', label: 'Website URL', kind: 'url', placeholder: 'https://example.com' },
      { name: 'utm_source', label: 'UTM source', kind: 'text', placeholder: 'flyer', half: true, group: 'UTM campaign tracking' },
      { name: 'utm_medium', label: 'UTM medium', kind: 'text', placeholder: 'qr', half: true, group: 'UTM campaign tracking' },
      { name: 'utm_campaign', label: 'UTM campaign', kind: 'text', placeholder: 'spring_sale', half: true, group: 'UTM campaign tracking' },
      { name: 'utm_content', label: 'UTM content', kind: 'text', placeholder: 'poster_a', half: true, group: 'UTM campaign tracking' },
      { name: 'utm_term', label: 'UTM term', kind: 'text', placeholder: 'coffee', group: 'UTM campaign tracking' },
    ],
    defaults: { url: 'https://example.com' },
    seo: { title: 'Free URL QR Code Generator', h1: 'URL QR Code Generator', description: 'Turn any website link into a custom QR code with UTM tracking, logo and frame. Free, unlimited and watermark-free.', intro: 'Link people straight to your website, landing page or online store.' },
  },
  {
    id: 'text', label: 'Plain Text', short: 'Text', icon: Type, slug: 'text', category: 'Essentials',
    fields: [{ name: 'text', label: 'Text', kind: 'textarea', placeholder: 'Type any text — emoji, தமிழ், हिन्दी and other scripts are supported.', counter: true, maxLength: 2900 }],
    defaults: { text: '' },
    seo: { title: 'Text QR Code Generator', h1: 'Text QR Code Generator', description: 'Encode plain text, notes or multilingual messages (Unicode and emoji supported) in a QR code.', intro: 'Share a message, serial number or note that works offline.' },
  },
  {
    id: 'email', label: 'Email', short: 'Email', icon: AtSign, slug: 'email', category: 'Contact',
    fields: [
      { name: 'to', label: 'Recipient email', kind: 'email', placeholder: 'hello@example.com' },
      { name: 'subject', label: 'Subject', kind: 'text', placeholder: 'Enquiry' },
      { name: 'body', label: 'Message', kind: 'textarea', placeholder: 'Hi there…' },
    ],
    defaults: { to: '', subject: '', body: '' },
    seo: { title: 'Email QR Code Generator', h1: 'Email QR Code Generator', description: 'Create a QR code that opens a pre-filled email with recipient, subject and message.', intro: 'Let people email you with one scan.' },
  },
  {
    id: 'phone', label: 'Phone', short: 'Phone', icon: Phone, slug: 'phone', category: 'Contact',
    fields: [
      { name: 'cc', label: 'Country code', kind: 'country', half: true },
      { name: 'number', label: 'Phone number', kind: 'tel', placeholder: '98765 43210', half: true },
    ],
    defaults: { cc: '91', number: '' },
    seo: { title: 'Phone Call QR Code Generator', h1: 'Phone QR Code Generator', description: 'Generate a QR code that dials your phone number in international format.', intro: 'One scan to call your shop, hotline or business.' },
  },
  {
    id: 'sms', label: 'SMS', short: 'SMS', icon: MessageSquareText, slug: 'sms', category: 'Contact',
    fields: [
      { name: 'cc', label: 'Country code', kind: 'country', half: true },
      { name: 'number', label: 'Mobile number', kind: 'tel', placeholder: '98765 43210', half: true },
      { name: 'message', label: 'Predefined message', kind: 'textarea', placeholder: 'JOIN', counter: true, maxLength: 1000 },
    ],
    defaults: { cc: '91', number: '', message: '' },
    seo: { title: 'SMS QR Code Generator', h1: 'SMS QR Code Generator', description: 'Create a QR code that opens a text message with number and message pre-filled.', intro: 'Great for opt-ins, voting and support keywords.' },
  },
  {
    id: 'whatsapp', label: 'WhatsApp', short: 'WhatsApp', icon: MessageCircle, slug: 'whatsapp', category: 'Social',
    fields: [
      { name: 'cc', label: 'Country code', kind: 'country', half: true },
      { name: 'number', label: 'WhatsApp number', kind: 'tel', placeholder: '98765 43210', half: true },
      { name: 'message', label: 'Predefined message', kind: 'textarea', placeholder: 'Hi! I would like to know more.' },
    ],
    defaults: { cc: '91', number: '', message: '' },
    seo: { title: 'WhatsApp QR Code Generator', h1: 'WhatsApp QR Code Generator', description: 'Free WhatsApp QR code generator: start a chat with your number and a pre-filled message in one scan.', intro: 'Open a WhatsApp chat with you instantly — no need to save the number.' },
  },
  {
    id: 'wifi', label: 'Wi-Fi', short: 'Wi-Fi', icon: Wifi, slug: 'wifi', category: 'Essentials',
    fields: [
      { name: 'ssid', label: 'Network name (SSID)', kind: 'text', placeholder: 'Cafe Guest' },
      { name: 'encryption', label: 'Security', kind: 'segmented', options: [{ value: 'WPA', label: 'WPA/WPA2/WPA3' }, { value: 'WEP', label: 'WEP' }, { value: 'nopass', label: 'Open' }] },
      {
        name: 'password',
        label: 'Password',
        kind: 'password',
        showWhen: (v) => v.encryption !== 'nopass',
        help: 'Your password is processed locally and never automatically saved.',
      },
      { name: 'hidden', label: 'Hidden network', kind: 'checkbox' },
    ],
    defaults: { ssid: '', encryption: 'WPA', password: '', hidden: false },
    notice: 'The password is stored inside the QR code in readable form. Anyone who scans it can see it.',
    seo: { title: 'Wi-Fi QR Code Generator', h1: 'Wi-Fi QR Code Generator', description: 'Let guests join your Wi-Fi network by scanning a QR code. Supports WPA/WPA2, WEP, open and hidden networks.', intro: 'No more spelling out passwords — guests scan and connect.' },
  },
  {
    id: 'vcard', label: 'vCard Contact', short: 'vCard', icon: Contact, slug: 'vcard', category: 'Contact',
    fields: [
      { name: 'firstName', label: 'First name', kind: 'text', half: true },
      { name: 'lastName', label: 'Last name', kind: 'text', half: true },
      { name: 'company', label: 'Company', kind: 'text', half: true },
      { name: 'title', label: 'Job title', kind: 'text', half: true },
      { name: 'mobile', label: 'Mobile number', kind: 'tel', placeholder: '+91 98765 43210', half: true },
      { name: 'office', label: 'Office number', kind: 'tel', half: true },
      { name: 'email', label: 'Email', kind: 'email', half: true },
      { name: 'website', label: 'Website', kind: 'url', half: true },
      { name: 'street', label: 'Street address', kind: 'text', group: 'Address' },
      { name: 'city', label: 'City', kind: 'text', half: true, group: 'Address' },
      { name: 'state', label: 'State', kind: 'text', half: true, group: 'Address' },
      { name: 'postal', label: 'Postal code', kind: 'text', half: true, group: 'Address' },
      { name: 'country', label: 'Country', kind: 'text', half: true, group: 'Address' },
      { name: 'notes', label: 'Notes', kind: 'textarea', group: 'Address' },
    ],
    defaults: { firstName: '', lastName: '' },
    seo: { title: 'vCard QR Code Generator (Contact QR)', h1: 'Contact (vCard) QR Code Generator', description: 'Create a vCard QR code for business cards. Scanners save your name, phone, email and address in one tap.', intro: 'Put a QR code on your business card that saves your details instantly.' },
  },
  {
    id: 'mecard', label: 'MeCard', short: 'MeCard', icon: IdCard, slug: 'mecard', category: 'Contact',
    fields: [
      { name: 'name', label: 'Full name', kind: 'text' },
      { name: 'phone', label: 'Phone', kind: 'tel', half: true },
      { name: 'email', label: 'Email', kind: 'email', half: true },
      { name: 'website', label: 'Website', kind: 'url' },
      { name: 'address', label: 'Address', kind: 'text' },
      { name: 'notes', label: 'Notes', kind: 'textarea' },
    ],
    defaults: { name: '' },
    seo: { title: 'MeCard QR Code Generator', h1: 'MeCard QR Code Generator', description: 'Compact MeCard contact QR codes — smaller and simpler than vCard.', intro: 'A lighter contact format that produces a less dense QR code.' },
  },
  {
    id: 'location', label: 'Location', short: 'Location', icon: MapPin, slug: 'location', category: 'Business',
    fields: [
      mode([['geo', 'Geo coordinates'], ['maps', 'Google Maps pin'], ['url', 'Maps link']]),
      { name: 'latitude', label: 'Latitude', kind: 'number', placeholder: '13.0827', half: true, showWhen: notMode('url') },
      { name: 'longitude', label: 'Longitude', kind: 'number', placeholder: '80.2707', half: true, showWhen: notMode('url') },
      { name: 'name', label: 'Location name', kind: 'text', placeholder: 'Our store', showWhen: isMode('geo') },
      { name: 'mapsUrl', label: 'Google Maps URL', kind: 'url', placeholder: 'https://maps.app.goo.gl/…', showWhen: isMode('url'), help: 'In Google Maps, tap Share and copy the link.' },
    ],
    defaults: { mode: 'geo', latitude: '', longitude: '' },
    seo: { title: 'Location QR Code Generator', h1: 'Location QR Code Generator', description: 'Share a map location with geo coordinates or a Google Maps link — no API key required.', intro: 'Guide visitors to your door with a scannable map pin.' },
  },
  {
    id: 'event', label: 'Event', short: 'Event', icon: CalendarDays, slug: 'event', category: 'Business',
    fields: [
      { name: 'title', label: 'Event name', kind: 'text' },
      { name: 'startDate', label: 'Start date', kind: 'date', half: true },
      { name: 'startTime', label: 'Start time', kind: 'time', half: true, help: 'Leave empty for an all-day event.' },
      { name: 'endDate', label: 'End date', kind: 'date', half: true },
      { name: 'endTime', label: 'End time', kind: 'time', half: true },
      { name: 'timezone', label: 'Timezone', kind: 'timezone' },
      { name: 'venue', label: 'Venue', kind: 'text' },
      { name: 'description', label: 'Description', kind: 'textarea' },
    ],
    defaults: { title: '', timezone: 'floating' },
    seo: { title: 'Event QR Code Generator (Calendar)', h1: 'Event QR Code Generator', description: 'Create calendar event QR codes (iCalendar VEVENT) that add your event to the scanner\'s calendar.', intro: 'Add your event to attendees\' calendars in one scan.' },
  },
  {
    id: 'instagram', label: 'Instagram', short: 'Instagram', icon: Instagram, slug: 'instagram', category: 'Social',
    fields: [
      mode([['username', 'Username'], ['url', 'Profile URL']]),
      { name: 'username', label: 'Instagram username', kind: 'text', placeholder: '@yourbrand', showWhen: notMode('url') },
      { name: 'url', label: 'Profile URL', kind: 'url', placeholder: 'https://instagram.com/yourbrand', showWhen: isMode('url') },
    ],
    defaults: { mode: 'username', username: '' },
    seo: { title: 'Instagram QR Code Generator', h1: 'Instagram QR Code Generator', description: 'Grow followers with a custom Instagram profile QR code.', intro: 'Send people straight to your Instagram profile.' },
  },
  {
    id: 'facebook', label: 'Facebook', short: 'Facebook', icon: Facebook, slug: 'facebook', category: 'Social',
    fields: [
      mode([['page', 'Page'], ['profile', 'Profile'], ['share', 'Share link']]),
      { name: 'url', label: 'URL', kind: 'url', placeholder: 'https://facebook.com/yourpage', help: 'For "Share link", paste the page people should share on Facebook.' },
    ],
    defaults: { mode: 'page', url: '' },
    seo: { title: 'Facebook QR Code Generator', h1: 'Facebook QR Code Generator', description: 'QR codes for Facebook pages, profiles and share links.', intro: 'Get more page likes and shares from print.' },
  },
  {
    id: 'youtube', label: 'YouTube', short: 'YouTube', icon: Youtube, slug: 'youtube', category: 'Social',
    fields: [
      mode([['video', 'Video'], ['channel', 'Channel'], ['playlist', 'Playlist']]),
      { name: 'url', label: 'YouTube URL', kind: 'url', placeholder: 'https://youtube.com/…' },
    ],
    defaults: { mode: 'video', url: '' },
    seo: { title: 'YouTube QR Code Generator', h1: 'YouTube QR Code Generator', description: 'Link to a YouTube video, channel or playlist with a custom QR code.', intro: 'Turn posters and packaging into video views.' },
  },
  {
    id: 'twitter', label: 'X / Twitter', short: 'X', icon: Twitter, slug: 'x-twitter', category: 'Social',
    fields: [
      mode([['profile', 'Profile'], ['post', 'Pre-written post']]),
      { name: 'profile', label: 'Username or profile URL', kind: 'text', placeholder: '@yourbrand', showWhen: notMode('post') },
      { name: 'text', label: 'Post content', kind: 'textarea', counter: true, maxLength: 280, showWhen: isMode('post') },
    ],
    defaults: { mode: 'profile', profile: '' },
    seo: { title: 'X (Twitter) QR Code Generator', h1: 'X / Twitter QR Code Generator', description: 'QR codes that open an X profile or a pre-written post.', intro: 'Grow your audience on X.' },
  },
  {
    id: 'linkedin', label: 'LinkedIn', short: 'LinkedIn', icon: Linkedin, slug: 'linkedin', category: 'Social',
    fields: [
      mode([['personal', 'Personal profile'], ['company', 'Company page']]),
      { name: 'url', label: 'LinkedIn URL', kind: 'url', placeholder: 'https://linkedin.com/in/yourname' },
    ],
    defaults: { mode: 'personal', url: '' },
    seo: { title: 'LinkedIn QR Code Generator', h1: 'LinkedIn QR Code Generator', description: 'Share your LinkedIn profile or company page with a QR code.', intro: 'Perfect for business cards, badges and slides.' },
  },
  {
    id: 'telegram', label: 'Telegram', short: 'Telegram', icon: Send, slug: 'telegram', category: 'Social',
    fields: [
      mode([['username', 'Username'], ['channel', 'Channel'], ['group', 'Group']]),
      { name: 'username', label: 'Username', kind: 'text', placeholder: '@yourname', showWhen: isMode('username') },
      { name: 'url', label: 'Invite link', kind: 'url', placeholder: 'https://t.me/…', showWhen: notMode('username') },
    ],
    defaults: { mode: 'username', username: '' },
    seo: { title: 'Telegram QR Code Generator', h1: 'Telegram QR Code Generator', description: 'QR codes for Telegram usernames, channels and groups.', intro: 'Invite people to chat, follow or join.' },
  },
  {
    id: 'upi', label: 'UPI Payment', short: 'UPI', icon: IndianRupee, slug: 'upi', category: 'Payments',
    fields: [
      { name: 'vpa', label: 'UPI ID', kind: 'text', placeholder: 'yourname@okbank' },
      { name: 'payee', label: 'Payee name', kind: 'text', placeholder: 'Your Store' },
      { name: 'amount', label: 'Amount (INR, optional)', kind: 'number', placeholder: '250.00', half: true },
      { name: 'currency', label: 'Currency', kind: 'select', options: [{ value: 'INR', label: 'INR — Indian Rupee' }], half: true },
      { name: 'note', label: 'Transaction note', kind: 'text', placeholder: 'Order #1024', maxLength: 80 },
    ],
    defaults: { vpa: '', payee: '', currency: 'INR' },
    notice: 'Qreate only creates the payment link. It never processes payments or stores payment credentials. Always verify the payee name in your UPI app before paying.',
    seo: { title: 'UPI QR Code Generator', h1: 'UPI QR Code Generator', description: 'Free UPI QR code generator for Google Pay, PhonePe, Paytm and BHIM. Set payee, amount and note.', intro: 'Accept UPI payments with a branded QR code.' },
  },
  {
    id: 'crypto', label: 'Cryptocurrency', short: 'Crypto', icon: Bitcoin, slug: 'crypto', category: 'Payments',
    fields: [
      { name: 'coin', label: 'Cryptocurrency', kind: 'select', options: Object.entries(CRYPTO_COINS).map(([value, c]) => ({ value, label: c.label })) },
      { name: 'address', label: 'Wallet address', kind: 'text' },
      { name: 'amount', label: 'Amount (optional)', kind: 'number', half: true },
      { name: 'label', label: 'Payment label', kind: 'text', half: true },
    ],
    defaults: { coin: 'bitcoin', address: '' },
    notice: 'Double-check the wallet address. Crypto transactions are irreversible.',
    seo: { title: 'Crypto Payment QR Code Generator', h1: 'Cryptocurrency QR Code Generator', description: 'BIP-21 style payment QR codes for Bitcoin, Ethereum, Litecoin, Solana and more.', intro: 'Receive crypto payments with validated wallet URIs.' },
  },
  {
    id: 'google-review', label: 'Google Reviews', short: 'Reviews', icon: Star, slug: 'google-review', category: 'Business',
    fields: [{
      name: 'url', label: 'Google review link', kind: 'url', placeholder: 'https://g.page/r/…/review',
      help: 'Open your Google Business Profile → "Ask for reviews" (or "Get more reviews") → copy the short link.',
    }],
    defaults: { url: '' },
    seo: { title: 'Google Review QR Code Generator', h1: 'Google Review QR Code Generator', description: 'Collect more Google reviews with a QR code that opens your review form.', intro: 'Make leaving a review effortless for happy customers.' },
  },
  {
    id: 'menu', label: 'Restaurant Menu', short: 'Menu', icon: UtensilsCrossed, slug: 'menu', category: 'Business',
    fields: [
      { name: 'restaurant', label: 'Restaurant name', kind: 'text', placeholder: 'The Spice Room', help: 'Used for your file name and frame text — not encoded.' },
      { name: 'url', label: 'Digital menu URL', kind: 'url', placeholder: 'https://yourrestaurant.com/menu' },
    ],
    defaults: { restaurant: '', url: '' },
    notice: HOSTED_NOTICE,
    seo: { title: 'Restaurant Menu QR Code Generator', h1: 'Restaurant Menu QR Code Generator', description: 'Create a menu QR code for tables and counters that links to your online menu.', intro: 'Contactless menus for restaurants, cafés and bars.' },
  },
  {
    id: 'pdf', label: 'PDF', short: 'PDF', icon: FileText, slug: 'pdf', category: 'Media',
    fields: [{ name: 'url', label: 'Public PDF URL', kind: 'url', placeholder: 'https://example.com/brochure.pdf' }],
    defaults: { url: '' }, notice: HOSTED_NOTICE,
    seo: { title: 'PDF QR Code Generator', h1: 'PDF QR Code Generator', description: 'Link a QR code to a publicly hosted PDF brochure, catalogue or document.', intro: 'Share brochures, manuals and catalogues.' },
  },
  {
    id: 'video', label: 'Video', short: 'Video', icon: Video, slug: 'video', category: 'Media',
    fields: [{ name: 'url', label: 'Hosted video URL', kind: 'url', placeholder: 'https://vimeo.com/…' }],
    defaults: { url: '' }, notice: HOSTED_NOTICE,
    seo: { title: 'Video QR Code Generator', h1: 'Video QR Code Generator', description: 'Point a QR code at any hosted video.', intro: 'Bring print to life with video.' },
  },
  {
    id: 'audio', label: 'Audio', short: 'Audio', icon: Music2, slug: 'audio', category: 'Media',
    fields: [{ name: 'url', label: 'Hosted audio URL', kind: 'url', placeholder: 'https://soundcloud.com/…' }],
    defaults: { url: '' }, notice: HOSTED_NOTICE,
    seo: { title: 'Audio QR Code Generator', h1: 'Audio QR Code Generator', description: 'Link to a podcast, song or audio guide with a QR code.', intro: 'Audio tours, podcasts and music.' },
  },
  {
    id: 'app', label: 'App Download', short: 'App', icon: AppWindow, slug: 'app', category: 'Media',
    fields: [{ name: 'url', label: 'Google Play or App Store URL', kind: 'url', placeholder: 'https://apps.apple.com/…' }],
    defaults: { url: '' },
    seo: { title: 'App Download QR Code Generator', h1: 'App Download QR Code Generator', description: 'Drive app installs with a QR code linking to Google Play or the App Store.', intro: 'Get more installs from offline channels.' },
  },
  {
    id: 'custom', label: 'Custom Payload', short: 'Custom', icon: Code2, slug: 'custom', category: 'Advanced',
    fields: [{ name: 'payload', label: 'Raw QR content', kind: 'textarea', placeholder: 'Anything — encoded exactly as typed.', counter: true, help: 'Encoded byte-for-byte (UTF-8). Use this for formats not listed here.' }],
    defaults: { payload: '' },
    seo: { title: 'Custom QR Code Generator', h1: 'Custom Payload QR Code Generator', description: 'Encode any raw payload in a QR code with full design control.', intro: 'For developers and special formats.' },
  },
];

export const CONTENT_TYPE_MAP = Object.fromEntries(CONTENT_TYPES.map((c) => [c.id, c])) as Record<ContentTypeId, ContentTypeDef>;
export const CONTENT_BY_SLUG = Object.fromEntries(CONTENT_TYPES.map((c) => [c.slug, c])) as Record<string, ContentTypeDef>;

export const TIMEZONES = [
  { value: 'floating', label: "Scanner's local time" },
  { value: 'UTC', label: 'UTC' },
  { value: 'Asia/Kolkata', label: 'India (Asia/Kolkata)' },
  { value: 'Asia/Dubai', label: 'Dubai (Asia/Dubai)' },
  { value: 'Asia/Singapore', label: 'Singapore' },
  { value: 'Asia/Tokyo', label: 'Tokyo' },
  { value: 'Asia/Shanghai', label: 'China (Asia/Shanghai)' },
  { value: 'Australia/Sydney', label: 'Sydney' },
  { value: 'Europe/London', label: 'London' },
  { value: 'Europe/Paris', label: 'Central Europe (Paris)' },
  { value: 'Europe/Berlin', label: 'Berlin' },
  { value: 'Africa/Johannesburg', label: 'Johannesburg' },
  { value: 'America/New_York', label: 'US Eastern (New York)' },
  { value: 'America/Chicago', label: 'US Central (Chicago)' },
  { value: 'America/Denver', label: 'US Mountain (Denver)' },
  { value: 'America/Los_Angeles', label: 'US Pacific (Los Angeles)' },
  { value: 'America/Sao_Paulo', label: 'São Paulo' },
];
