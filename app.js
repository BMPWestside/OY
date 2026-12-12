// OY! (Only You) — app screens
import * as C from './crypto.js';
import * as S from './store.js';
import { mergeData, newerKeys, canon } from './sync.js';
import * as SC from './scan.js';
import QR from './vendor/qrcode/qrcode.mjs';

// ---------------- Categories ----------------
// 'files' categories can hold photos / PDFs (front and back of a card, scans).
const TYPES = {
  login:    { label: 'Logins', one: 'login', fields: [
    ['url', 'Website or app'], ['username', 'Username'], ['password', 'Password', 'secret'], ['notes', 'Notes', 'multi']] },
  email:    { label: 'Email', one: 'email account', fields: [
    ['address', 'Email address'], ['password', 'Password', 'secret'], ['provider', 'Provider (Gmail, Outlook, iCloud…)'],
    ['recovery', 'Recovery email or phone'], ['notes', 'Notes', 'multi']] },
  passport: { label: 'Passports', one: 'passport', files: true, fields: [
    ['fullName', 'Full name'], ['number', 'Passport number', 'secret'], ['nationality', 'Nationality'],
    ['dob', 'Date of birth'], ['sex', 'Sex'], ['placeOfBirth', 'Place of birth'],
    ['issued', 'Date of issue'], ['expiry', 'Date of expiry'], ['placeOfIssue', 'Place of issue'], ['notes', 'Notes', 'multi']] },
  medicare: { label: 'Medicare', one: 'Medicare card', files: true, fields: [
    ['number', 'Card number', 'secret'], ['members', 'People on card (with reference numbers)', 'multi'],
    ['validTo', 'Valid to'], ['notes', 'Notes', 'multi']] },
  card:     { label: 'Cards', one: 'card', fields: [
    ['holder', 'Name on card'], ['number', 'Card number', 'secret'], ['expiry', 'Expiry (MM/YY)'],
    ['cvv', 'CVV', 'secret'], ['pin', 'PIN', 'secret'], ['notes', 'Notes', 'multi']] },
  bank:     { label: 'Bank accounts', one: 'bank account', fields: [
    ['bank', 'Bank'], ['url', 'Website (for the logo)'], ['accountName', 'Account name'], ['bsb', 'BSB'], ['accountNumber', 'Account number'],
    ['netbankId', 'Online banking ID'], ['password', 'Password', 'secret'], ['notes', 'Notes', 'multi']] },
  rewards:  { label: 'Reward cards', one: 'reward card', fields: [
    ['program', 'Program (Flybuys, Everyday Rewards, Qantas…)'], ['memberNumber', 'Member number'],
    ['password', 'Password or PIN', 'secret'], ['notes', 'Notes', 'multi']] },
  licence:  { label: 'Licences', one: 'licence', files: true, fields: [
    ['fullName', 'Full name'], ['number', 'Licence number', 'secret'], ['cardNumber', 'Card number', 'secret'],
    ['state', 'State'], ['class', 'Class'], ['conditions', 'Conditions'], ['dob', 'Date of birth'], ['address', 'Address', 'multi'],
    ['expiry', 'Expiry'], ['notes', 'Notes', 'multi']] },
  taxid:    { label: 'Tax & business IDs', one: 'tax ID', fields: [
    ['name', 'Person or business name'], ['tfn', 'TFN', 'secret'], ['abn', 'ABN'], ['acn', 'ACN'],
    ['gst', 'GST registered from'], ['notes', 'Notes', 'multi']] },
  wifi:     { label: 'Wi‑Fi', one: 'Wi‑Fi network', fields: [
    ['ssid', 'Network name'], ['password', 'Password', 'secret'], ['security', 'Security (WPA, WEP or none)'], ['notes', 'Notes', 'multi']] },
  note:     { label: 'Secure notes', one: 'note', fields: [
    ['note', 'Note', 'multi secret']] },
  document: { label: 'Other documents', one: 'document', files: true, fields: [
    ['kind', 'Document (birth certificate, visa, insurance…)'], ['number', 'Number', 'secret'],
    ['expiry', 'Expiry'], ['notes', 'Notes', 'multi']] }
};
const TYPE_KEYS = Object.keys(TYPES);
// All / Favourites / Recent are views across every category, shown first on the home screen
const SPECIAL = { all: 'All', fav: 'Favourites', recent: 'Recent', expiring: 'Expiring soon' };
const HOME_KEYS = ['all', 'fav', 'recent', ...TYPE_KEYS.filter((k) => k !== 'document'), 'more'];   // 'Other documents' lives in More
const CUSTOM_ICONS = ['folder', 'house', 'car', 'heart', 'briefcase', 'globe', 'phone', 'shield', 'tag', 'book', 'rewards', 'login'];
const CUSTOM_FIELDS = [['username', 'Username or ID'], ['password', 'Password or PIN', 'secret'], ['number', 'Number', 'secret'],
  ['url', 'Website'], ['notes', 'Notes', 'multi']];
function customCats() { return (state.data && state.data.prefs.custom) || []; }
function baseDef(k) {
  if (TYPES[k]) return TYPES[k];
  const c = customCats().find((x) => x.id === k);
  if (c) return { label: c.label, one: c.label.toLowerCase(), files: true, custom: true, icon: c.icon, fields: CUSTOM_FIELDS };
  return TYPES.note;
}
// A category's fields can be customised; the custom list is stored (encrypted) in the vault
function typeDef(k) {
  const def = baseDef(k);
  const custom = state.data && state.data.prefs.fields && state.data.prefs.fields[k];
  return custom ? { ...def, fields: custom } : def;
}
function typeIcon(k) { return TYPES[k] ? k : (typeDef(k).icon || 'folder'); }

// Gold line icons (static markup, no user data)
const ICON_PATHS = {
  camera: '<path d="M3.5 8.6a2 2 0 0 1 2-2h2.2l1.6-2.1h5.4l1.6 2.1h2.2a2 2 0 0 1 2 2v9.4a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/>',
  login: '<circle cx="8" cy="15" r="4"/><path d="M11 12.2 19.5 3.7M16.5 6.7l2.6 2.6M14.3 8.9l2 2"/>',
  email: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.6 6.6 8.4 6.6 8.4-6.6"/>',
  passport: '<rect x="5" y="2.8" width="14" height="18.4" rx="1.6"/><circle cx="12" cy="10" r="3.4"/><path d="M8.6 10h6.8M12 6.6c1.2 1 1.2 5.8 0 6.8M12 6.6c-1.2 1-1.2 5.8 0 6.8M9 17h6"/>',
  medicare: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2"/><path d="M8 9.4v5.2M5.4 12h5.2M13.5 10h4.5M13.5 13.8h3"/>',
  card: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2"/><path d="M2.8 9.6h18.4M6 14.6h4"/>',
  bank: '<path d="M3 9.2 12 4l9 5.2M4.5 20h15M6 10.5V17M10 10.5V17M14 10.5V17M18 10.5V17M3.5 20h17"/>',
  rewards: '<rect x="3.5" y="8" width="17" height="4.5" rx="1"/><path d="M5 12.5V20h14v-7.5M12 8v12M12 8c-1.6-3.4-5.6-3.6-5.6-1.2C6.4 8 9 8 12 8zM12 8c1.6-3.4 5.6-3.6 5.6-1.2C17.6 8 15 8 12 8z"/>',
  more: '<circle cx="6" cy="6" r="1.7"/><circle cx="12" cy="6" r="1.7"/><circle cx="18" cy="6" r="1.7"/><circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/><circle cx="6" cy="18" r="1.7"/><circle cx="12" cy="18" r="1.7"/><circle cx="18" cy="18" r="1.7"/>',
  folder: '<path d="M3 6.2c0-.9.7-1.6 1.6-1.6h4.7l2 2.3h8.1c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/>',
  house: '<path d="m3.5 11 8.5-7 8.5 7M5.5 9.4V20h13V9.4M10 20v-5.5h4V20"/>',
  car: '<path d="M4 16.5V12l1.8-4.6c.3-.7.9-1.1 1.6-1.1h9.2c.7 0 1.3.4 1.6 1.1L20 12v4.5M3 12h18M4 16.5h16M6.5 19.5v-3M17.5 19.5v-3"/><circle cx="7.5" cy="14" r=".6" fill="currentColor"/><circle cx="16.5" cy="14" r=".6" fill="currentColor"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M8.5 12.2h2l1-2 1.5 4 1-2h1.5"/>',
  briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M8.5 7.5V5.8c0-.7.6-1.3 1.3-1.3h4.4c.7 0 1.3.6 1.3 1.3v1.7M3 12.5h18"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 2.4 14.6 0 17M12 3.5c-2.4 2.4-2.4 14.6 0 17"/>',
  phone: '<rect x="7" y="2.8" width="10" height="18.4" rx="2"/><path d="M10.5 17.8h3"/>',
  shield: '<path d="M12 3 5 5.8v5.4c0 4.4 3 7.8 7 9.8 4-2 7-5.4 7-9.8V5.8z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  tag: '<path d="M3.5 12.2V4.8c0-.7.6-1.3 1.3-1.3h7.4l8.3 8.3c.5.5.5 1.3 0 1.8l-7.1 7.1c-.5.5-1.3.5-1.8 0z"/><circle cx="8" cy="8" r="1.4"/>',
  book: '<path d="M4 5.5c2.7-1.3 5.3-1.3 8 .3v14c-2.7-1.6-5.3-1.6-8-.3zM20 5.5c-2.7-1.3-5.3-1.3-8 .3v14c2.7-1.6 5.3-1.6 8-.3z"/>',
  licence: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2"/><circle cx="8.3" cy="10.8" r="2"/><path d="M5.4 15.6c.6-1.6 1.6-2.3 2.9-2.3s2.3.7 2.9 2.3M13.6 10h4.6M13.6 13.6h3.4"/>',
  taxid: '<path d="M6 2.8h8.5L19 7.3v13.9H6z"/><path d="M14.5 2.8v4.5H19M10.8 10.5l-.8 7M14.2 10.5l-.8 7M9 12.6h6.6M8.6 15.4h6.6"/>',
  wifi: '<path d="M2.5 9.4a14 14 0 0 1 19 0M5.6 12.7a9.4 9.4 0 0 1 12.8 0M8.7 16a4.8 4.8 0 0 1 6.6 0"/><circle cx="12" cy="19.2" r="1" fill="currentColor"/>',
  note: '<rect x="5" y="3.5" width="14" height="17.5" rx="1.8"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5"/>',
  document: '<path d="M3 6.2c0-.9.7-1.6 1.6-1.6h4.7l2 2.3h8.1c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/>',
  attach: '<path d="m20 11.3-8.1 8.1a5.1 5.1 0 0 1-7.2-7.2l8.4-8.4a3.4 3.4 0 0 1 4.8 4.8l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.6 6.6C4 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
  trash: '<path d="M4.5 7h15M10 11v5M14 11v5M6 7l1 12a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 19l1-12M9 7V4.8c0-.4.4-.8.8-.8h4.4c.4 0 .8.4.8.8V7"/>',
  heartPulse: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M7.5 12.2h2.5l1.2-2.4 1.8 4.6 1.2-2.2h2.3"/>',
  all: '<rect x="3.5" y="8" width="17" height="12.5" rx="2"/><path d="M5.5 5.2h13M7.5 2.8h9"/>',
  fav: '<path d="m12 3.6 2.5 5.1 5.6.8-4 4 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-4 5.6-.8z"/>',
  recent: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.2 2"/>',
  expiring: '<path d="M10.3 4.2 2.9 17.4A2 2 0 0 0 4.6 20.4h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.2"/><circle cx="12" cy="16.8" r=".9" fill="currentColor"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/>',
  arrange: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><path d="M17 13.5v7M13.5 17h7"/>'
};
// Filled "body" shapes behind the line art, for the richer two-tone look
const ICON_FILLS = {
  all: '<rect x="3.5" y="8" width="17" height="12.5" rx="2"/>',
  fav: '<path d="m12 3.6 2.5 5.1 5.6.8-4 4 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-4 5.6-.8z"/>',
  recent: '<circle cx="12" cy="12" r="8.5"/>',
  expiring: '<path d="M10.3 4.2 2.9 17.4A2 2 0 0 0 4.6 20.4h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/>',
  login: '<circle cx="8" cy="15" r="4"/>',
  email: '<rect x="3" y="5.5" width="18" height="13" rx="2"/>',
  passport: '<rect x="5" y="2.8" width="14" height="18.4" rx="1.6"/>',
  medicare: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2"/>',
  card: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2"/>',
  bank: '<path d="M3 9.2 12 4l9 5.2z"/><rect x="4.5" y="18.5" width="15" height="1.5"/>',
  rewards: '<rect x="5" y="12.5" width="14" height="7.5"/><rect x="3.5" y="8" width="17" height="4.5" rx="1"/>',
  licence: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2"/>',
  taxid: '<path d="M6 2.8h8.5L19 7.3v13.9H6z"/>',
  wifi: '<path d="M5.6 12.7a9.4 9.4 0 0 1 12.8 0L12 19.2z"/>',
  note: '<rect x="5" y="3.5" width="14" height="17.5" rx="1.8"/>',
  document: '<path d="M3 6.2c0-.9.7-1.6 1.6-1.6h4.7l2 2.3h8.1c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/>',
  folder: '<path d="M3 6.2c0-.9.7-1.6 1.6-1.6h4.7l2 2.3h8.1c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/>',
  more: '',
  house: '<path d="M5.5 9.4 12 4l6.5 5.4V20h-13z"/>',
  car: '<path d="M4 16.5V12l1.8-4.6c.3-.7.9-1.1 1.6-1.1h9.2c.7 0 1.3.4 1.6 1.1L20 12v4.5z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/>',
  phone: '<rect x="7" y="2.8" width="10" height="18.4" rx="2"/>',
  shield: '<path d="M12 3 5 5.8v5.4c0 4.4 3 7.8 7 9.8 4-2 7-5.4 7-9.8V5.8z"/>',
  tag: '<path d="M3.5 12.2V4.8c0-.7.6-1.3 1.3-1.3h7.4l8.3 8.3c.5.5.5 1.3 0 1.8l-7.1 7.1c-.5.5-1.3.5-1.8 0z"/>',
  book: '<path d="M4 5.5c2.7-1.3 5.3-1.3 8 .3v14c-2.7-1.6-5.3-1.6-8-.3zM20 5.5c-2.7-1.3-5.3-1.3-8 .3v14c2.7-1.6 5.3-1.6 8-.3z"/>'
};
// One shared gradient for every rich icon (colours follow the theme)
function ensureIconDefs() {
  if (document.getElementById('oy-defs')) return;
  const holder = document.createElement('div');
  holder.innerHTML = `<svg id="oy-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="oyStroke" gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="21" y2="21">
      <stop offset="0" style="stop-color:var(--gold-hi)"/><stop offset="1" style="stop-color:var(--gold)"/></linearGradient>
    <linearGradient id="oyFill" gradientUnits="userSpaceOnUse" x1="4" y1="3" x2="20" y2="21">
      <stop offset="0" style="stop-color:var(--gold-hi);stop-opacity:.6"/><stop offset="1" style="stop-color:var(--gold);stop-opacity:.22"/></linearGradient>
    <linearGradient id="oyLogo" x1="0" y1="0" x2=".6" y2="1">
      <stop offset="0" style="stop-color:var(--gold-hi)"/><stop offset=".55" style="stop-color:var(--gold)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--gold) 78%, #000)"/></linearGradient>
    <linearGradient id="oyChip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc95"/><stop offset=".5" stop-color="#d7ad4e"/><stop offset="1" stop-color="#f3d488"/></linearGradient>
    <linearGradient id="oyLockStroke" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style="stop-color:var(--gold-hi)"/><stop offset="1" style="stop-color:var(--gold)"/></linearGradient>
    <linearGradient id="oyLockBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color:var(--gold-hi)"/><stop offset=".55" style="stop-color:var(--gold)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--gold) 70%, #000)"/></linearGradient>
  </defs></svg>`;
  document.body.append(holder.firstChild);
}
function icon(name, cls = 'ico', rich = false) {
  const span = document.createElement('span');
  span.className = cls;
  span.setAttribute('aria-hidden', 'true');
  const lines = ICON_PATHS[name] || ICON_PATHS.note;
  if (rich) {
    ensureIconDefs();
    const fill = ICON_FILLS[name] || '';
    span.innerHTML = `<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">` +
      `<g fill="url(#oyFill)" stroke="none">${fill}</g>` +
      `<g fill="none" stroke="url(#oyStroke)" stroke-width="1.7">${lines}</g></svg>`;
  } else {
    span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${lines}</svg>`;
  }
  return span;
}

// ---------------- State ----------------
const state = {
  screen: 'welcome',
  account: null,         // { id, email, name } or { id: 'local' }
  file: null,            // encrypted vault file
  session: null,         // unlocked keys (memory only)
  data: null,            // decrypted { items, prefs }
  filter: 'all',
  query: '',
  itemId: null,
  draft: null,
  sync: 'idle',          // idle | saving | saved | pending | local | error
  recoveryKey: null,
  busy: ''
};
const app = document.getElementById('app');
const PREVIEW = !!window.OY_PREVIEW; // design preview: no downloads, no Google
const isDrive = () => state.account && state.account.id !== 'local' && state.account.id !== 'sample';

// ---------------- Tiny DOM helper (never uses innerHTML for user data) ----------------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

// The OY! mark: solid O with a keyhole, Y and !, drawn in the theme's accent colours
function logoMark() {
  ensureIconDefs();
  const span = document.createElement('span');
  span.className = 'logo-mark';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="68 160 360 178"><g transform="translate(256 256) scale(.86) translate(-276 -256)">
    <circle cx="168" cy="256" r="106" fill="url(#oyLogo)"/>
    <g class="logo-key"><circle cx="168" cy="232" r="30" class="logo-hole"/><path d="M153 246 h30 l12 66 h-54z" class="logo-hole"/></g>
    <path d="M276 170 L336 256 L396 170 M336 256 V342" fill="none" stroke="url(#oyLogo)" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="434" y="170" width="36" height="120" rx="18" fill="url(#oyLogo)"/><circle cx="452" cy="326" r="20" fill="url(#oyLogo)"/>
  </g></svg>`;
  return span;
}
function logo(size = 'md') {
  return h('div', { class: `logo logo-${size}`, 'aria-label': 'OY! Only You' },
    logoMark(),
    size !== 'sm' && h('span', { class: 'logo-sub' },
      h('span', { class: 'sub-a' }, 'Only You'), h('span', { class: 'sub-b', 'aria-hidden': 'true' }, 'Can See')));
}

let toastTimer;
function toast(msg, kind = '') {
  let t = document.querySelector('.toast');
  if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

function modal(title, body, actions) {
  const close = () => wrap.remove();
  const wrap = h('div', { class: 'overlay', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
      h('h2', {}, title), body,
      h('div', { class: 'sheet-actions' }, ...actions(close))));
  document.body.append(wrap);
  const first = wrap.querySelector('input'); if (first) first.focus();
  return close;
}

function confirmBox(title, text, okLabel = 'Confirm', danger = false) {
  return new Promise((resolve) => {
    modal(title, h('p', { class: 'muted' }, text), (close) => [
      h('button', { class: 'btn ghost', onclick: () => { close(); resolve(false); } }, 'Cancel'),
      h('button', { class: `btn ${danger ? 'danger' : 'gold'}`, onclick: () => { close(); resolve(true); } }, okLabel)
    ]);
  });
}

function passwordInput(attrs) {
  const input = h('input', { type: 'password', class: 'input', autocapitalize: 'off', spellcheck: 'false', ...attrs });
  const btn = h('button', { type: 'button', class: 'eye', 'aria-label': 'Show password', onclick: () => {
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.textContent = input.type === 'password' ? 'Show' : 'Hide';
  } }, 'Show');
  return { input, el: h('div', { class: 'pw-wrap' }, input, btn) };
}

function strengthBar(input) {
  const labels = ['Very weak', 'Weak', 'Okay', 'Strong', 'Very strong'];
  const fill = h('div', { class: 'meter-fill' });
  const label = h('span', { class: 'meter-label' }, '');
  const update = () => {
    const s = C.strength(input.value);
    fill.style.width = input.value ? `${(s + 1) * 20}%` : '0';
    fill.dataset.level = s;
    label.textContent = input.value ? labels[s] : '';
  };
  input.addEventListener('input', update);
  return h('div', { class: 'meter' }, h('div', { class: 'meter-track' }, fill), label);
}

// Copied secrets are wiped from the clipboard after a minute. Phones only allow that during a tap,
// so if the timer can't do it, the next tap anywhere in the app does.
const CLIP_SECS = 60;
let clipAt = 0, clipTimer = null;
async function copy(text, what = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    buzz(12);
    clipAt = Date.now();
    toast(`${what} — clears in 1 minute`);
    clearTimeout(clipTimer);
    clipTimer = setTimeout(() => clearClipboard(), CLIP_SECS * 1000 + 50);
  } catch { toast('Could not copy on this device', 'err'); }
}
function clearClipboard(force = false) {
  if (!clipAt || (!force && Date.now() - clipAt < CLIP_SECS * 1000)) return;
  const at = clipAt;
  navigator.clipboard.writeText('').then(() => { if (clipAt === at) clipAt = 0; }).catch(() => {});
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => clearClipboard(), { capture: true, passive: true }));

function download(name, text, type = 'application/json') {
  if (PREVIEW) return toast('Downloads work in the real app');
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------- Themes ----------------
// Each theme is three colours: accent, light accent, deep base. The rest is mixed from them.
// Four themes. Teal is OY!'s own colour (the app icon); older theme choices map to the nearest one.
const THEMES = {
  teal:     { name: 'Teal',     colours: ['#1AA3B2', '#4FD0DB', '#062B35'] },
  vault:    { name: 'Vault',    colours: null },                                  // navy & gold, follows light/dark
  graphite: { name: 'Graphite', colours: ['#AEB8C6', '#D9E0E9', '#16191F'] },
  rose:     { name: 'Rose',     colours: ['#D9748A', '#F0A6B6', '#2F1019'] }
};
const OLD_THEMES = { gold: 'vault', copper: 'rose', crimson: 'rose', sapphire: 'teal', emerald: 'teal' };
function themeKey(k) { k = OLD_THEMES[k] || k; return THEMES[k] ? k : 'teal'; }
const VAULT_SWATCH = ['#D9AD4B', '#F1CD78', '#08152B'];
function mix(a, b, t) {
  const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b);
  return '#' + [r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
const TOKENS = ['--bg', '--surface', '--surface-2', '--line', '--fg', '--muted', '--gold', '--gold-hi', '--on-gold'];
const VAULT_COLOURS = ['#D9AD4B', '#F1CD78', '#0F2140'];
function savedAppearance() { try { return localStorage.getItem('oy.appearance') || 'auto'; } catch { return 'auto'; } }
function isLight() {
  const a = savedAppearance();
  return a === 'light' || (a === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
}
function applyTheme(key) {
  const root = document.documentElement;
  key = themeKey(key);
  const t = THEMES[key];
  if (!t.colours && savedAppearance() === 'auto') {
    // Vault on Auto keeps the hand-tuned light and dark palettes from the stylesheet
    TOKENS.forEach((k) => root.style.removeProperty(k));
    root.style.removeProperty('color-scheme');
    delete root.dataset.oyTheme;
  } else {
    const [accent, hi, deep] = t.colours || VAULT_COLOURS;
    let set;
    if (isLight()) {
      const fg = mix(deep, '#000000', 0.25);
      set = {
        '--bg': mix(deep, '#ffffff', 0.93), '--surface': mix(deep, '#ffffff', 0.985), '--surface-2': mix(deep, '#ffffff', 0.89),
        '--line': mix(deep, '#ffffff', 0.78), '--fg': fg, '--muted': mix(fg, '#ffffff', 0.38),
        '--gold': mix(accent, '#000000', 0.2), '--gold-hi': accent, '--on-gold': '#ffffff'
      };
    } else {
      const fg = mix('#ffffff', hi, 0.08);
      set = {
        '--bg': mix(deep, '#000000', 0.38), '--surface': deep, '--surface-2': mix(deep, accent, 0.14),
        '--line': mix(deep, accent, 0.3), '--fg': fg, '--muted': mix(fg, deep, 0.4),
        '--gold': accent, '--gold-hi': hi, '--on-gold': mix(deep, '#000000', 0.35)
      };
    }
    Object.entries(set).forEach(([k, v]) => root.style.setProperty(k, v));
    root.style.setProperty('color-scheme', isLight() ? 'light' : 'dark');
    root.dataset.oyTheme = key;
  }
  root.dataset.mode = isLight() ? 'light' : 'dark';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#08152b';
}
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (savedAppearance() === 'auto') applyTheme(savedTheme()); });
function setAppearance(a) {
  try { localStorage.setItem('oy.appearance', a); } catch {}
  applyTheme(savedTheme());
  if (state.data) { state.data.prefs.appearance = a; save(); }
}
function savedTheme() { try { return themeKey(localStorage.getItem('oy.theme') || 'teal'); } catch { return 'teal'; } }
function chooseTheme(key) {
  try { localStorage.setItem('oy.theme', key); } catch {}
  applyTheme(key);
  if (state.data) { state.data.prefs.theme = key; save(); }
}

function today() { return new Date().toISOString().slice(0, 10); }
function uid() { return C.b64.from(C.randomBytes(9)).replace(/[+/=]/g, ''); }

// Gentle vibration on Android (iPhones ignore this)
function buzz(p = 8) { try { if (navigator.vibrate) navigator.vibrate(p); } catch {} }
// Tap ripples
document.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('.home-tile, .row-main, .btn, .more-row, .dd-opt, .setting-row:not(.static), .fab, .big-lock');
  if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const host = t.classList.contains('home-tile') ? t.querySelector('.home-icon') : t;
  if (!host) return;
  const r = host.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 1.6;
  const rip = document.createElement('span');
  rip.className = 'ripple';
  rip.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.style.overflow = 'hidden';
  host.append(rip);
  setTimeout(() => rip.remove(), 600);
}, { passive: true });

// ---------------- Navigation ----------------
function go(screen, extra = {}) {
  document.querySelectorAll('.overlay').forEach((o) => o.remove());
  openSwipe = null;
  Object.assign(state, { screen }, extra);
  render();
  window.scrollTo(0, 0);
}

// Pages slide forward/back by how deep they sit
const DEPTH = { welcome: 0, create: 1, recovery: 2, unlock: 0, recover: 1, vault: 1, settings: 2, category: 2, item: 3, edit: 4, bin: 3, kit: 3, dupes: 3 };
let lastScreen = null;
function render() {
  const view = VIEWS[state.screen] || VIEWS.welcome;
  document.body.classList.toggle('is-home', state.screen === 'vault' && !!state.data);
  document.body.classList.toggle('is-settings', state.screen === 'settings' && !!state.data);
  const el = view();
  if (state.noAnim) state.noAnim = false;
  else if (lastScreen && lastScreen !== state.screen && el && el.classList) {
    const fwd = (DEPTH[state.screen] ?? 1) >= (DEPTH[lastScreen] ?? 1);
    el.classList.add(fwd ? 'enter-fwd' : 'enter-back');
  }
  lastScreen = state.screen;
  app.replaceChildren(el);
  document.body.classList.toggle('title-up', scrollY > 40);
  if (state.busy) app.append(h('div', { class: 'busy' }, h('div', { class: 'spinner' }), h('p', {}, state.busy)));
}

async function withBusy(msg, fn) {
  state.busy = msg; render();
  try { return await fn(); }
  finally { state.busy = ''; render(); }
}

// ---------------- Saving & syncing ----------------
// Every save writes this device's copy first, then syncs with Google Drive. A sync never just
// overwrites Drive: if another device saved since we last synced, its copy is downloaded and
// merged in item by item (sync.js) before uploading, so edits from both devices are kept.
async function save() {
  if (state.account && state.account.id === 'sample') { await C.sealData(state.file, state.session, fullData()); return; }
  await C.sealData(state.file, state.session, fullData());
  await S.local.put(state.account.id, state.file);
  if (!isDrive()) { state.sync = 'local'; return; }
  return syncDrive();
}
async function persistKeysOnly() {
  if (state.account && state.account.id === 'sample') return;
  // after password / recovery changes (data unchanged)
  await S.local.put(state.account.id, state.file);
  if (isDrive()) await syncDrive();
}

// One sync at a time; calls made while one is running share a single follow-up run.
let syncChain = Promise.resolve(), syncWaiting = null;
function syncDrive({ replace = false } = {}) {
  if (replace) state.replaceDrive = true;
  if (syncWaiting) return syncWaiting;
  syncWaiting = syncChain = syncChain.then(() => { syncWaiting = null; return syncOnce(); }).catch((e) => console.warn(e));
  return syncWaiting;
}
const baseKey = (acc) => `${acc}:base`;      // the copy this device and Drive last agreed on
const sameFile = (a, b) => !!(a && b && a.data && b.data && a.data.ct === b.data.ct && JSON.stringify(a.keys) === JSON.stringify(b.keys));

async function syncOnce() {
  if (!state.session || !isDrive() || !S.driveConfigured) return;
  const acc = state.account.id, hintEmail = state.account.email;
  const replace = state.replaceDrive; state.replaceDrive = false;
  state.sync = 'saving'; updateSyncBadge();
  try {
    const meta = await S.driveMeta(hintEmail);
    const base = await S.local.get(baseKey(acc));
    const driveChanged = meta && (!base || base.version !== meta.version);
    if (driveChanged && !replace) {
      const remote = await S.driveLoad(hintEmail);
      if (C.isVaultFile(remote) && sameFile(remote, state.file)) {   // already the same as here
        await S.local.put(baseKey(acc), { version: meta.version, file: remote });
        state.sync = 'saved'; return;
      }
      if (C.isVaultFile(remote)) {
        const r = await mergeIn(remote, base && base.file);
        if (r === 'other-vault') { state.sync = 'conflict'; return; }
        if (r === 'same-as-drive') {          // nothing new here: just take Drive's copy
          await S.local.put(acc, state.file);
          await S.local.put(baseKey(acc), { version: meta.version, file: state.file });
          state.sync = 'saved'; return;
        }
      }
    } else if (meta && base && sameFile(base.file, state.file)) {
      state.sync = 'saved'; return;            // Drive and this device already agree
    }
    if (meta) await dailySafetyCopy(acc, hintEmail);
    const version = await S.driveSave(state.file, hintEmail);
    await S.local.put(baseKey(acc), { version, file: JSON.parse(JSON.stringify(state.file)) });
    state.sync = 'saved';
    S.flushPendingAtts(acc).catch((e) => console.warn(e));
  } catch (e) {
    console.warn(e);
    if (replace) state.replaceDrive = true;   // still to do on the next try
    state.sync = e && e.code === 'reconnect' ? 'reconnect' : 'pending';
  } finally {
    updateSyncBadge();
    const bar = document.querySelector('.sync-bar'); if (bar) bar.hidden = !(isDrive() && !S.hasToken());
  }
}
/** Merge another copy of this vault into what is open now. Returns 'merged', 'same-as-drive' or 'other-vault'. */
async function mergeIn(other, baseFile) {
  let oData;
  try { oData = normaliseData(await C.readData(other, state.session)); } catch { return 'other-vault'; }
  let bData = null;
  if (baseFile && C.isVaultFile(baseFile)) { try { bData = normaliseData(await C.readData(baseFile, state.session)); } catch {} }
  const merged = mergeData(bData, fullData(), oData, { remoteNewer: (other.updatedAt || 0) > (state.file.updatedAt || 0) });
  const sameKeys = canon(state.file.keys) === canon(other.keys);
  const keysFrom = sameKeys ? other : newerKeys(state.file, other);
  if (canon(merged) === canon(oData) && keysFrom === other) {
    state.file = JSON.parse(JSON.stringify(other));
    applyMerged(oData);
    return 'same-as-drive';
  }
  if (keysFrom === other && !sameKeys) { state.file.keys = other.keys; state.file.keysAt = other.keysAt; }
  applyMerged(merged);
  await C.sealData(state.file, state.session, fullData());
  await S.local.put(state.account.id, state.file);
  return 'merged';
}
function applyMerged(d) {
  if (canon(d) === canon(fullData())) return;
  state.data = normaliseData(d); state.hidden = null;
  travelSplit();
  if (state.screen === 'edit' || document.querySelector('.overlay')) return;   // don't disturb typing
  if (state.itemId && !findItem(state.itemId) && state.screen === 'item') return go('vault');
  render();
}
/** Before the first save of the day, keep a copy of the vault as it is in Drive (last 14 days). */
async function dailySafetyCopy(acc, hintEmail) {
  const key = `oy.copyDay.${acc}`, day = today();
  try { if (localStorage.getItem(key) === day) return; } catch {}
  try { await S.dailyCopy(day, hintEmail); try { localStorage.setItem(key, day); } catch {} }
  catch (e) { console.warn('Safety copy not made', e); }
}
window.addEventListener('online', () => { if (state.session && isDrive() && state.sync !== 'saved') syncDrive(); });

const SYNC_TEXT = { idle: '', saving: 'Saving…', saved: 'Synced to your Drive', pending: 'Saved on device · will sync', reconnect: 'Not synced · sign in again', conflict: 'Not synced · reopen OY!', local: 'This device only', sample: 'Sample data · not saved', error: 'Sync error' };
function syncBadge() {
  return h('span', { class: `sync sync-${state.sync}`, id: 'sync' }, SYNC_TEXT[state.sync] || '');
}
function updateSyncBadge() { const b = document.getElementById('sync'); if (b) b.replaceWith(syncBadge()); }

// ---------------- Lock / auto-lock ----------------
function lock(msg) {
  if (state.screen === 'edit') discardDraftFiles(state.draft);
  C.lockSession(state.session);
  Object.assign(state, { session: null, data: null, hidden: null, itemId: null, draft: null, query: '', arranging: null, tourStep: null });
  document.querySelectorAll('.overlay').forEach((o) => o.remove());
  go('unlock');
  if (msg) toast(msg);
}
let idleTimer;
function resetIdle() {
  clearTimeout(idleTimer);
  if (!state.session) return;
  const mins = (state.data && state.data.prefs && state.data.prefs.lockMinutes) || 5;
  idleTimer = setTimeout(() => lock('Locked after inactivity'), mins * 60000);
}
['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => addEventListener(ev, resetIdle, { passive: true }));
// Lock as soon as you switch apps or lock the phone (on by default; not while choosing a photo or file)
function lockOnLeave() { return !!(state.data && state.data.prefs.lockOnLeave !== false && state.account && state.account.id !== 'sample'); }
let pickerAt = 0;
document.addEventListener('click', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'file') pickerAt = Date.now(); }, true);
const pickerOpen = () => pickerAt && Date.now() - pickerAt < 10 * 60000;
addEventListener('focus', () => { setTimeout(() => { pickerAt = 0; }, 1500); });
document.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'file') pickerAt = 0; }, true);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    if (state.session && lockOnLeave() && !pickerOpen()) lock();
  } else if (state.session && hiddenAt) {
    const mins = (state.data.prefs && state.data.prefs.lockMinutes) || 5;
    if (Date.now() - hiddenAt > mins * 60000) lock('Locked while you were away');
    else if (isDrive() && S.hasToken()) syncDrive();   // pick up changes made on another device meanwhile
  }
});

// ---------------- Account start-up ----------------
// ---------- Google Drive ----------
function startDrive(hint) {
  return S.signIn(hint, 'signin'); // goes to Google; we pick up again in boot()
}
/** Open a Google-linked vault: newest of Drive and this device's copy. */
async function openDrive(acc) {
  state.account = acc;
  S.rememberAccount(acc);
  let remote = null, reachable = false;
  await withBusy('Looking for your vault…', async () => {
    let meta = null;
    if (S.hasToken()) {
      try { meta = await S.driveMeta(acc.email); remote = meta ? await S.driveLoad(acc.email) : null; reachable = true; } catch (e) { console.warn(e); }
    }
    const cached = await S.local.get(acc.id);
    const base = await S.local.get(baseKey(acc.id));
    const r = C.isVaultFile(remote) ? remote : null, c = C.isVaultFile(cached) ? cached : null;
    // Open Drive's copy. If this device has changes Drive doesn't (made offline, or a save that
    // never reached Drive), they are merged in right after unlocking instead of replacing Drive.
    const localChanges = !!c && (!r || !sameFile(r, c)) && !(base && sameFile(base.file, c));
    state.file = r || c;
    state.localCopy = r && localChanges ? c : null;
    if (r && meta && !localChanges) {
      await S.local.put(acc.id, r);
      await S.local.put(baseKey(acc.id), { version: meta.version, file: r });
    }
    state.sync = !reachable || localChanges ? 'pending' : 'saved';
  });
  if (state.file) return go('unlock');
  // Nothing in Drive yet: offer to move a vault that already lives on this device
  const here = await S.local.get('local');
  if (C.isVaultFile(here) && reachable) {
    const move = await confirmBox('Move your vault into Google Drive?',
      'OY! found a vault on this device. Unlock it with its master password and it will move into your Google Drive. Nothing is lost.', 'Move it');
    if (move) {
      Object.assign(state, { account: { id: 'local', name: 'This device' }, file: here, sync: 'local', pendingLink: acc });
      go('unlock'); toast('Unlock to finish moving your vault');
      return;
    }
  }
  if (!reachable) { toast('Could not reach Google Drive. Check your connection and try again.', 'err'); return go('welcome'); }
  go('create');
}
/** Move the unlocked device-only vault (and its photos) into this Google account. */
async function linkToDrive(acc) {
  state.pendingLink = null;
  let remote = null;
  try { remote = await withBusy('Checking your Google Drive…', () => S.driveLoad(acc.email)); }
  catch { return toast('Could not reach Google Drive. Your vault is still safe on this device.', 'err'); }
  if (remote && !(await confirmBox('Replace the vault in Google Drive?',
    'This Google account already has an OY! vault. Replace it with the vault on this device? The one in Drive will be overwritten.', 'Replace', true))) {
    return toast('Nothing changed. Your vault stays on this device.');
  }
  const from = state.account.id;
  let ok = true;
  await withBusy('Moving your vault to Google Drive…', async () => {
    for (const it of fullData().items) for (const id of attIdsOf(it)) {
      const box = await S.local.get(`${from}:att:${id}`);
      if (box) await S.attPut(acc.id, id, box, acc.email);
    }
    state.account = acc;
    S.rememberAccount(acc);
    state.replaceDrive = true;               // you chose this vault for Drive: upload it as it is
    await save();
    ok = state.sync === 'saved';
  });
  if (!ok) return toast('Moved, but the upload has not finished. It will retry automatically.', 'err');
  // Clean up the old device-only copy now that Drive has it
  for (const it of fullData().items) for (const id of attIdsOf(it)) await S.local.del(`${from}:att:${id}`).catch(() => {});
  await S.local.del(from).catch(() => {});
  try { const b = localStorage.getItem(`oy.bio.${from}`); if (b) { localStorage.setItem(`oy.bio.${acc.id}`, b); localStorage.removeItem(`oy.bio.${from}`); } } catch {}
  render();
  toast('Your vault is now synced to Google Drive');
}
function reconnectDrive() {
  return confirmBox('Reconnect Google Drive?', 'You’ll sign in with Google again, then unlock OY! to carry on. Nothing is lost.', 'Continue')
    .then((yes) => { if (yes) S.signIn(state.account.email, 'reconnect'); });
}
async function startLocal() {
  state.account = { id: 'local', name: 'This device' };
  S.rememberAccount(state.account);
  state.file = await S.local.get('local');
  state.sync = 'local';
  go(state.file && C.isVaultFile(state.file) ? 'unlock' : 'create');
}

function pickFile(accept = '.oyvault,.json,application/json') {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: 'display:none', onchange: async () => {
      const f = input.files[0]; input.remove();
      if (!f) return resolve(null);
      try { resolve(JSON.parse(await f.text())); } catch { resolve('bad'); }
    } });
    document.body.append(input); input.click();
  });
}

async function restoreBackup({ replacingCurrent = false } = {}) {
  const file = await pickFile();
  if (!file) return;
  if (file === 'bad' || !C.isVaultFile(file)) return toast('That is not an OY! backup file', 'err');
  const pw = passwordInput({ placeholder: 'Master password for this backup', autocomplete: 'current-password' });
  modal('Restore backup', h('div', {},
    h('p', { class: 'muted' }, 'Enter the master password that was used when this backup was made.'),
    pw.el), (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: async () => {
      try {
        const res = await withBusy('Checking backup…', () => C.unlockWithPassword(file, pw.input.value));
        close();
        if (replacingCurrent && !(await confirmBox('Replace your vault?', 'Everything currently in your vault will be replaced by this backup. Export a backup first if you are unsure.', 'Replace', true))) return;
        if (!state.account) { state.account = { id: 'local', name: 'This device' }; S.rememberAccount(state.account); }
        if (state.session) C.lockSession(state.session);
        const attachments = file.attachments || {};
        delete file.attachments;
        Object.assign(state, { file, session: res.session, data: normaliseData(res.data), hidden: null });
        travelSplit();
        await withBusy('Restoring…', async () => {
          for (const [id, box] of Object.entries(attachments)) {
            if (!box) continue;
            if (state.account.id === 'sample') memAtt.set(id, box); else await S.attPut(state.account.id, id, box, hint());
          }
          state.replaceDrive = true;           // a restore replaces Drive's copy instead of merging with it
          await save();
        });
        go('vault'); resetIdle(); toast('Backup restored');
      } catch { toast('Wrong password for that backup', 'err'); }
    } }, 'Restore')
  ]);
}

function normaliseData(d) {
  d = d && typeof d === 'object' ? d : {};
  d.items = Array.isArray(d.items) ? d.items : [];
  d.prefs = d.prefs || { lockMinutes: 5 };
  d.bin = Array.isArray(d.bin) ? d.bin : [];
  for (const it of d.items) {           // older 'ID document' items → new categories
    if (it.type === 'identity') {
      const kind = String(it.fields.docType || '').toLowerCase();
      it.type = kind.includes('passport') ? 'passport' : kind.includes('licen') ? 'licence' : kind.includes('medicare') ? 'medicare' : 'document';
      if (it.type === 'document') it.fields.kind = it.fields.docType;
      if (it.type === 'licence' && it.fields.country) it.fields.state = it.fields.country;
    }
    if (!TYPES[it.type] && !(d.prefs.custom || []).some((c) => c.id === it.type)) it.type = 'note';
    it.files = Array.isArray(it.files) ? it.files : [];
    if (!it.pwAt) {                     // when the password was last changed (older items: best guess)
      const pk = (Array.isArray(it.fieldList) ? it.fieldList : (TYPES[it.type] || TYPES.note).fields)
        .find(([k, label, kind = '']) => kind.includes('secret') && (k === 'password' || /password/i.test(label)));
      if (pk && it.fields[pk[0]]) {
        const h0 = (it.history || []).find((x) => x.k === pk[0]);
        it.pwAt = (h0 && h0.at) || it.created || it.updated || Date.now();
        if (!h0 && !it.created) it.pwGuess = true;      // we only know it's at least this old
      }
    }
  }
  if (!d.prefs.ppFields) {
    for (const it of d.items) if (it.type === 'passport' && Array.isArray(it.fieldList)) {
      const at = Math.max(0, it.fieldList.findIndex(([k]) => k === 'nationality') + 1) || it.fieldList.length;
      const add = [['dob', 'Date of birth'], ['sex', 'Sex'], ['placeOfBirth', 'Place of birth']].filter(([k]) => !it.fieldList.some(([x]) => x === k));
      it.fieldList.splice(at, 0, ...add);
    }
    d.prefs.ppFields = 1;
  }
  if (!d.prefs.bankUrl) {                 // older bank accounts with their own field list get a Website field once
    for (const it of d.items) if (it.type === 'bank' && Array.isArray(it.fieldList) && !it.fieldList.some(([k]) => k === 'url')) {
      const at = it.fieldList.findIndex(([k]) => k === 'bank');
      it.fieldList.splice(at + 1, 0, ['url', 'Website (for the logo)']);
    }
    d.prefs.bankUrl = 1;
  }
  if (!d.prefs.licFields) {               // older licences with their own field list get the new fields once
    for (const it of d.items) if (it.type === 'licence' && Array.isArray(it.fieldList)) {
      const add = [['conditions', 'Conditions'], ['dob', 'Date of birth'], ['address', 'Address', 'multi']].filter(([k]) => !it.fieldList.some(([x]) => x === k));
      const at = it.fieldList.findIndex(([k]) => k === 'class');
      it.fieldList.splice(at < 0 ? it.fieldList.length : at + 1, 0, ...add);
    }
    d.prefs.licFields = 1;
  }
  if (!d.prefs.since) d.prefs.since = Math.min(Date.now(), ...d.items.map((it) => it.created || it.updated || Date.now()));
  // Old versions changed fields for a whole category. Move those changes onto the items that use them,
  // so a field added for one item no longer shows on every other item.
  if (d.prefs.fields && typeof d.prefs.fields === 'object') {
    for (const [cat, list] of Object.entries(d.prefs.fields)) {
      const base = (TYPES[cat] || (d.prefs.custom || []).some((c) => c.id === cat) ? (TYPES[cat] ? TYPES[cat].fields : CUSTOM_FIELDS) : null);
      if (!base || !Array.isArray(list)) continue;
      const baseKeys = new Set(base.map(([k]) => k));
      for (const it of d.items) {
        if (it.type !== cat || Array.isArray(it.fieldList)) continue;
        const extras = list.filter(([k]) => !baseKeys.has(k) && String(it.fields[k] || '').trim());
        const kept = list.filter(([k]) => baseKeys.has(k));
        const missing = base.filter(([k]) => !kept.some(([x]) => x === k) && String(it.fields[k] || '').trim());
        const changed = extras.length || missing.length || kept.length !== base.length || kept.some(([k, l, kind = ''], i) => {
          const o = base.find(([x]) => x === k); return !o || o[1] !== l || (o[2] || '') !== (kind || '');
        });
        if (changed) it.fieldList = [...kept, ...missing, ...extras];
      }
    }
    delete d.prefs.fields;
  }
  return d;
}

// Sample vault for the design preview (kept in memory, never saved)
async function startSample() {
  const now = Date.now();
  const sd = new Date(now + 86400000 * 41);
  const soon = `${String(sd.getDate()).padStart(2, '0')}/${String(sd.getMonth() + 1).padStart(2, '0')}/${sd.getFullYear()}`;
  const sample = normaliseData({ items: [
    { id: 's1', type: 'login', title: 'Netflix', updated: now, fields: { url: 'netflix.com', username: 'sample.user@gmail.com', password: 'Tq8#vLm2-Rk9wPz!' },
      sub: { cost: 18.99, every: 'month', next: new Date(now + 86400000 * 5).toISOString().slice(0, 10) } },
    { id: 's14', type: 'login', title: 'Spotify', updated: now, fields: { url: 'spotify.com', username: 'sample.user@gmail.com', password: 'Harbour-Lamp-73!kite' },
      sub: { cost: 13.99, every: 'month', next: new Date(now + 86400000 * 19).toISOString().slice(0, 10) } },
    { id: 's15', type: 'login', title: 'Netflix (old)', updated: now - 86400000 * 400, pwAt: now - 86400000 * 1300, fields: { url: 'netflix.com', username: 'sample.user@gmail.com', password: 'OldNetflix-2019!x' } },
    { id: 's2', type: 'login', title: 'myGov', fav: true, updated: now, fields: { url: 'my.gov.au', username: 'sample.user', password: 'Mango-tree-river-1987!' } },
    { id: 's3', type: 'email', title: 'Personal Gmail', updated: now, fields: { address: 'sample.user@gmail.com', password: 'Mango-tree-river-1987!', provider: 'Gmail' } },
    { id: 's4', type: 'card', title: 'CommBank Everyday Visa', updated: now, fields: { holder: 'SAMPLE USER', number: '4111 1111 1111 1111', expiry: '08/29', cvv: '123' } },
    { id: 's5', type: 'bank', title: 'Savings account', updated: now, fields: { bank: 'CommBank', url: 'commbank.com.au', accountName: 'Sample User', bsb: '062-000', accountNumber: '12345678' } },
    { id: 's6', type: 'licence', title: 'NSW driver licence', updated: now, fields: { fullName: 'Sample User', number: '12345678', state: 'NSW', class: 'C', conditions: 'None', dob: '01/01/1985', address: '1 Sample St\nSydney NSW 2000', expiry: soon } },
    { id: 's12', type: 'card', title: 'Travel Mastercard', updated: now - 86400000 * 9, fields: { holder: 'SAMPLE USER', number: '5555 4444 3333 1111', expiry: '09/26' } },
    { id: 's13', type: 'login', title: 'Old forum', updated: now - 86400000 * 30, fields: { url: 'forum.example.com', username: 'sampleuser', password: 'password1' } },
    { id: 's7', type: 'passport', title: 'Australian passport', updated: now, fields: { fullName: 'Sample User', number: 'PA1234567', nationality: 'Australian', dob: '01/01/1985', sex: 'F', placeOfBirth: 'Sydney', issued: '14/06/2023', expiry: '14/06/2033', placeOfIssue: 'Australia' } },
    { id: 's8', type: 'medicare', title: 'Family Medicare', updated: now, fields: { number: '2123 45670 1', members: '1  Sample User\n2  Sample Child', validTo: '11/2030' } },
    { id: 's9', type: 'rewards', title: 'Flybuys', updated: now, fields: { program: 'Flybuys', memberNumber: '6014 3550 0000 0000' } },
    { id: 's10', type: 'taxid', title: 'My TFN', updated: now, fields: { name: 'Sample User', tfn: '123 456 782' } },
    { id: 's11', type: 'wifi', title: 'Home Wi‑Fi', updated: now, fields: { ssid: 'Home-5G', password: 'coconut-ladder-88' } }
  ] });
  const res = await withBusy('Building sample vault…', () => C.createVault('sample-password-123', sample));
  Object.assign(state, { account: { id: 'sample', name: 'Sample' }, file: res.file, session: res.session, data: sample, sync: 'sample' });
  go('vault'); resetIdle();
  toast('Sample data — nothing here is saved');
}

// ---------------- Views ----------------
const VIEWS = {};

VIEWS.welcome = () => {
  const remembered = S.rememberedAccount();
  const google = remembered && remembered.id !== 'local' ? remembered : null;
  return h('main', { class: 'center-screen welcome' },
    logo('lg'),
    h('div', { class: 'stack welcome-actions' },
      google && S.driveConfigured &&
        h('button', { class: 'btn gold big', onclick: () => (S.hasToken() ? openDrive(google) : startDrive(google.email)) }, `Continue as ${google.email}`),
      remembered && remembered.id === 'local' &&
        h('button', { class: 'btn gold big', onclick: startLocal }, 'Open my vault on this device'),
      S.driveConfigured &&
        h('button', { class: `btn ${remembered ? 'outline' : 'gold'} big`, onclick: () => startDrive() },
          h('span', { class: 'g' }, 'G'), google ? 'Use a different Google account' : 'Sign in with Google'),
      !S.driveConfigured && !PREVIEW && h('button', { class: 'btn gold big', onclick: startLocal }, 'Get started'),
      PREVIEW && h('button', { class: 'btn gold big', onclick: startSample }, 'Explore with sample data')),
    !PREVIEW && h('button', { class: 'btn link subtle welcome-restore', onclick: () => restoreBackup() }, 'Restore from a backup file'));
};
function isDriveText() { return S.driveConfigured ? 'Stored in your own Google Drive, not on our servers' : 'Stored only on your device'; }

VIEWS.create = () => {
  const pw = passwordInput({ placeholder: 'Create master password', autocomplete: 'new-password', id: 'pw1' });
  const pw2 = passwordInput({ placeholder: 'Type it again', autocomplete: 'new-password' });
  const agree = h('input', { type: 'checkbox', id: 'agree' });
  const submit = async (e) => {
    e.preventDefault();
    const a = pw.input.value, b = pw2.input.value;
    if (a.length < 10) return toast('Use at least 10 characters', 'err');
    if (C.strength(a) < 2) return toast('Make it stronger — try a short sentence', 'err');
    if (a !== b) return toast('The two passwords do not match', 'err');
    if (!agree.checked) return toast('Please tick the box to confirm', 'err');
    const res = await withBusy('Creating your encrypted vault…', () => C.createVault(a, normaliseData({})));
    Object.assign(state, { file: res.file, session: res.session, data: normaliseData({}), recoveryKey: res.recoveryKey });
    await withBusy('Saving…', save);
    go('recovery');
  };
  return h('main', { class: 'center-screen' },
    logo(),
    h('h1', {}, 'Create your master password'),
    h('p', { class: 'muted' }, 'This is the one password you need to remember. It is never stored or sent anywhere.'),
    h('form', { class: 'stack', onsubmit: submit },
      pw.el, strengthBar(pw.input), pw2.el,
      h('div', { class: 'tip' }, 'Tip: a short sentence is strong and easy to remember, e.g. “Mango-tree-by-the-river-1987!”'),
      h('label', { class: 'check' }, agree, h('span', {}, 'I understand that if I forget it, only my recovery key can get me back in.')),
      h('button', { class: 'btn gold big', type: 'submit' }, 'Create vault')),
    h('button', { class: 'btn link', onclick: () => go('welcome') }, 'Back'));
};

VIEWS.recovery = () => {
  const rk = state.recoveryKey;
  const saved = h('input', { type: 'checkbox' });
  return h('main', { class: 'center-screen' },
    h('div', { class: 'badge-gold' }, 'Save this now'),
    h('h1', {}, 'Your recovery key'),
    h('p', { class: 'muted' }, 'If you ever forget your master password, this key is the only way back in. It will not be shown again.'),
    h('div', { class: 'rk' }, rk),
    h('div', { class: 'row' },
      h('button', { class: 'btn outline', onclick: () => copy(rk, 'Recovery key copied') }, 'Copy'),
      h('button', { class: 'btn outline', onclick: () => download(`OY-recovery-key-${today()}.txt`,
        `OY! (Only You) recovery key\nCreated: ${today()}\nAccount: ${state.account.email || 'this device'}\n\n${rk}\n\nKeep this somewhere safe and private (printed in a drawer, or another password manager).\n`, 'text/plain') }, 'Download'),
      !PREVIEW && h('button', { class: 'btn outline', onclick: () => window.print() }, 'Print')),
    h('p', { class: 'note' }, 'Best: print it or write it down and keep it at home. Do not store it in the same place as your vault.'),
    h('label', { class: 'check' }, saved, h('span', {}, 'I have saved my recovery key somewhere safe')),
    h('button', { class: 'btn gold big', onclick: () => {
      if (!saved.checked) return toast('Please save it first, then tick the box', 'err');
      state.recoveryKey = null; go('vault'); resetIdle();
      let toured = false; try { toured = !!localStorage.getItem('oy.toured'); } catch {}
      if (!toured) setTimeout(showTour, 350);
    } }, 'Open my vault'));
};

// ---------- Face ID / fingerprint ----------
const bioKey = () => `oy.bio.${state.account && state.account.id}`;
function bioRecord() { try { return JSON.parse(localStorage.getItem(bioKey())); } catch { return null; } }
function bioSupported() {
  return !PREVIEW && window.PublicKeyCredential && typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function';
}
async function bioEnable() {
  if (!bioSupported() || !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) {
    throw new Error('Face ID or fingerprint is not available on this device');
  }
  const salt = C.randomBytes(32);
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: C.randomBytes(32),
    rp: { name: 'OY! Only You' },
    user: { id: C.randomBytes(16), name: state.account.email || 'OY! vault', displayName: 'OY! vault' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    extensions: { prf: { eval: { first: salt } } }
  } });
  const ext = cred.getClientExtensionResults();
  if (!ext.prf || ext.prf.enabled === false) throw new Error('This browser cannot use Face ID to unlock yet. Keep using your master password.');
  let secret = ext.prf.results && ext.prf.results.first;
  if (!secret) secret = await bioSecret({ id: C.b64.from(new Uint8Array(cred.rawId)), salt: C.b64.from(salt) });
  const box = await C.wrapForDevice(new Uint8Array(secret), state.session);
  localStorage.setItem(bioKey(), JSON.stringify({ id: C.b64.from(new Uint8Array(cred.rawId)), salt: C.b64.from(salt), box }));
}
async function bioSecret(rec) {
  const assertion = await navigator.credentials.get({ publicKey: {
    challenge: C.randomBytes(32),
    allowCredentials: [{ type: 'public-key', id: C.b64.to(rec.id) }],
    userVerification: 'required',
    extensions: { prf: { eval: { first: C.b64.to(rec.salt) } } }
  } });
  const r = assertion.getClientExtensionResults();
  if (!r.prf || !r.prf.results || !r.prf.results.first) throw new Error('Face ID did not return a key');
  return new Uint8Array(r.prf.results.first);
}
function bioDisable() { try { localStorage.removeItem(bioKey()); } catch {} }

// Shared finish for every way of unlocking: open the padlock, swap "Only You" → "Can See", then go in
async function unlockSuccess(res) {
  Object.assign(state, { session: res.session, data: normaliseData(res.data), hidden: null });
  travelSplit();
  if (state.data.prefs.icons && state.data.prefs.icons !== savedIconStyle()) { try { localStorage.setItem('oy.icons', state.data.prefs.icons); } catch {} applyIconStyle(state.data.prefs.icons); }
  if (state.data.prefs.appearance && state.data.prefs.appearance !== savedAppearance()) { try { localStorage.setItem('oy.appearance', state.data.prefs.appearance); } catch {} applyTheme(savedTheme()); }
  if (state.data.prefs.text && state.data.prefs.text !== savedText()) { try { localStorage.setItem('oy.text', state.data.prefs.text); } catch {} applyText(state.data.prefs.text); }
  if (state.data.prefs.theme && themeKey(state.data.prefs.theme) !== savedTheme()) { try { localStorage.setItem('oy.theme', themeKey(state.data.prefs.theme)); } catch {} applyTheme(state.data.prefs.theme); }
  const screen = document.querySelector('.unlock-screen');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (screen && !reduce) {
    screen.classList.add('opening');                 // dial spins the combination, "Only You" → "Can See"
    buzz(8); setTimeout(() => buzz(8), 330); setTimeout(() => buzz(8), 560); setTimeout(() => buzz([6, 40, 18]), 820);
    await new Promise((r) => setTimeout(r, 1000));
    const panel = liftPanel();                       // freeze the lock screen…
    state.noAnim = true; go('vault');                // …build the vault behind it…
    document.querySelector('.home-grid')?.classList.add('settle');
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('up'))); // …and lift it away
    setTimeout(() => panel.remove(), 800);
  } else {
    if (screen) { screen.classList.add('opening'); await new Promise((r) => setTimeout(r, 400)); }
    go('vault');
  }
  resetIdle();
  purgeBin().then((n) => { if (n) save(); });
  setTimeout(() => { if (state.session && state.screen === 'vault' && !document.querySelector('.overlay')) showExpiryAlerts(); }, 1400);
  setTimeout(() => autoBreachCheck(), 2500);
  if (state.pendingLink) return linkToDrive(state.pendingLink);
  if (state.localCopy) await mergeLocalCopy();
  else if (isDrive() && S.hasToken() && state.sync !== 'saved') syncDrive();
}
/** This device had changes that never reached Drive: merge them into Drive's copy, then sync. */
async function mergeLocalCopy() {
  const c = state.localCopy; state.localCopy = null;
  if (!c || !isDrive()) return;
  const base = await S.local.get(baseKey(state.account.id));
  await mergeIn(c, base && base.file).catch((e) => console.warn(e)); // a copy from another vault is skipped
  await save();
}
/** Unlock with the master password. If only this device's copy accepts it (the password was
 *  changed here while offline), open Drive's copy with the same vault key. */
async function unlockByPassword(pw) {
  try { return await C.unlockWithPassword(state.file, pw); }
  catch (e) {
    if (!state.localCopy) throw e;
    const res = await C.unlockWithPassword(state.localCopy, pw);
    try { res.data = await C.readData(state.file, res.session); }
    catch { state.file = state.localCopy; state.localCopy = null; }
    return res;
  }
}

// The lock screen as a single panel that lifts away, revealing the vault built behind it
function liftPanel() {
  const bg = document.querySelector('.glow-backdrop');
  const banner = document.querySelector('.preview-banner');
  const inner = h('div', { class: 'lift-inner' });
  if (bg && getComputedStyle(bg).display !== 'none') { const b = bg.cloneNode(true); b.classList.add('door-bg'); inner.append(b); }
  if (banner) inner.append(banner.cloneNode(true));
  const a = app.cloneNode(true); a.removeAttribute('id'); a.className = 'door-app';
  a.querySelectorAll('.intro').forEach((el) => el.classList.remove('intro'));
  a.querySelectorAll('[id]').forEach((el) => { if (!el.closest('svg')) el.removeAttribute('id'); }); // keep SVG gradients
  inner.append(a);
  const panel = h('div', { class: 'lift', 'aria-hidden': 'true' }, inner, h('span', { class: 'lift-edge' }));
  document.body.append(panel);
  return panel;
}

// Safe combination dial: fixed knurled rim + pointer, a numbered face that spins, a centre knob with a grip
function safeDialSvg() {
  let ticks = '', nums = '', knurl = '';
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * 360, major = i % 10 === 0, mid = i % 5 === 0;
    const r1 = major ? 62 : mid ? 66 : 69;
    ticks += `<line x1="100" y1="${100 - 74}" x2="100" y2="${100 - r1}" transform="rotate(${a} 100 100)" class="${major ? 'dt-major' : 'dt'}"/>`;
    if (major) nums += `<text x="100" y="${100 - 50}" transform="rotate(${a} 100 100)" class="dn">${i}</text>`;
  }
  for (let i = 0; i < 72; i++) knurl += `<rect x="98.6" y="3" width="2.8" height="9" rx="1.2" transform="rotate(${i * 5} 100 100)"/>`;
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <defs>
      <radialGradient id="dFace" cx=".42" cy=".35" r=".75"><stop offset="0" style="stop-color:var(--gold-hi)"/><stop offset=".6" style="stop-color:var(--gold)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--gold) 65%, #000)"/></radialGradient>
      <radialGradient id="dKnob" cx=".4" cy=".32" r=".8"><stop offset="0" style="stop-color:var(--gold-hi)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--gold) 55%, #000)"/></radialGradient>
      <linearGradient id="dRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb, var(--gold) 70%, #fff)"/><stop offset="1" style="stop-color:color-mix(in srgb, var(--gold) 45%, #000)"/></linearGradient>
    </defs>
    <circle cx="100" cy="100" r="97" fill="url(#dRim)"/>
    <g class="d-knurl" fill="color-mix(in srgb, var(--gold) 40%, #000)" opacity=".55">${knurl}</g>
    <circle cx="100" cy="100" r="86" fill="color-mix(in srgb, var(--gold) 35%, #000)"/>
    <g class="d-face">
      <circle cx="100" cy="100" r="82" fill="url(#dFace)"/>
      <g class="d-ticks">${ticks}</g>
      <g class="d-nums">${nums}</g>
      <circle cx="100" cy="100" r="36" fill="url(#dKnob)" stroke="color-mix(in srgb, var(--gold) 50%, #000)" stroke-width="1.5"/>
      <rect x="68" y="93" width="64" height="14" rx="7" fill="url(#dFace)" stroke="color-mix(in srgb, var(--gold) 45%, #000)" stroke-width="1.5"/>
      <circle cx="100" cy="100" r="5" fill="color-mix(in srgb, var(--gold) 45%, #000)"/>
    </g>
    <path class="d-pointer" d="M100 14 l-7 -11 h14 z"/>
  </svg>`;
}

// The unlock button: a safe combination dial
function bigLock() {
  ensureIconDefs();
  const wrap = document.createElement('span');
  wrap.className = 'big-lock-art dial-art';
  wrap.innerHTML = safeDialSvg();
  return wrap;
}

VIEWS.unlock = () => {
  const who = isDrive() ? state.account.email : state.account && state.account.id === 'sample' ? 'Sample vault' : 'This device';
  const rec = bioRecord();
  const pw = passwordInput({ placeholder: 'Master password', autocomplete: 'current-password', id: 'unlock-pw' });
  const panel = h('form', { class: 'unlock-panel', hidden: true, onsubmit: async (e) => {
    e.preventDefault();
    let res;
    try { res = await withBusyKeep('Unlocking…', () => unlockByPassword(pw.input.value)); }
    catch { toast('Wrong master password', 'err'); pw.input.select(); lockBtn.classList.add('shake'); setTimeout(() => lockBtn.classList.remove('shake'), 500); return; }
    panel.hidden = true; await unlockSuccess(res);
  } }, pw.el, h('button', { class: 'btn gold big', type: 'submit' }, 'Unlock'));
  const showPassword = () => { panel.hidden = false; hint.textContent = 'Enter your master password'; setTimeout(() => pw.input.focus(), 30); };
  const hint = h('p', { class: 'lock-hint' }, rec ? 'Tap to unlock with Face ID' : 'Tap to unlock');
  const lockBtn = h('button', { class: 'big-lock', 'aria-label': 'Unlock', onclick: async () => {
    if (document.querySelector('.unlock-screen.opening')) return;
    if (rec && bioSupported()) {
      try {
        const secret = await bioSecret(rec);
        const res = await C.unlockWithDeviceSecret(state.file, secret, rec.box);
        return unlockSuccess(res);
      } catch (e) {
        if (e && e.name !== 'NotAllowedError') toast('Face ID did not work — use your password', 'err');
      }
    }
    showPassword();
  } }, bigLock());
  const intro = !state.introShown && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  state.introShown = true;
  return h('main', { class: `unlock-screen ${intro ? 'intro' : ''}` },
    h('div', { class: 'unlock-top' }, logo('lg')),
    h('div', { class: 'unlock-mid' }, lockBtn, hint, panel),
    h('div', { class: 'unlock-foot' },
      h('p', { class: 'who' }, who),
      h('button', { class: 'btn link', onclick: () => go('recover') }, 'Forgot master password?'),
      h('button', { class: 'btn link subtle', onclick: () => { S.signOut(); S.rememberAccount(null); Object.assign(state, { account: null, file: null }); go('welcome'); } }, 'Switch account')));
};

VIEWS.recover = () => {
  const rk = h('input', { class: 'input mono', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' });
  const pw = passwordInput({ placeholder: 'New master password', autocomplete: 'new-password' });
  const pw2 = passwordInput({ placeholder: 'Type it again', autocomplete: 'new-password' });
  const submit = async (e) => {
    e.preventDefault();
    if (pw.input.value.length < 10 || C.strength(pw.input.value) < 2) return toast('Choose a stronger password (10+ characters)', 'err');
    if (pw.input.value !== pw2.input.value) return toast('The two passwords do not match', 'err');
    try {
      const res = await withBusy('Checking recovery key…', () => C.unlockWithRecovery(state.file, rk.value));
      await withBusy('Setting new password…', () => C.changePassword(state.file, res.session, pw.input.value));
      Object.assign(state, { session: res.session, data: normaliseData(res.data), hidden: null });
      travelSplit();
      await withBusy('Saving…', persistKeysOnly);
      if (state.localCopy) await mergeLocalCopy();
      go('vault'); resetIdle(); toast('New master password set');
    } catch { toast('That recovery key is not right', 'err'); }
  };
  return h('main', { class: 'center-screen' },
    logo(),
    h('h1', {}, 'Recover your vault'),
    h('p', { class: 'muted' }, 'Enter the recovery key you saved when you created your vault, then choose a new master password.'),
    h('form', { class: 'stack', onsubmit: submit }, rk, pw.el, strengthBar(pw.input), pw2.el,
      h('button', { class: 'btn gold big', type: 'submit' }, 'Recover')),
    h('button', { class: 'btn link', onclick: () => go('unlock') }, 'Back'));
};

function topBar(title, left, right, { large = false } = {}) {
  return h('header', { class: `topbar ${large ? 'has-large' : ''}` },
    h('div', { class: 'topbar-left' }, left),
    h('div', { class: 'topbar-title' }, title),
    h('div', { class: 'topbar-right' }, right));
}
function iconBtn(name, label, onclick) {
  return h('button', { class: 'icon-btn', 'aria-label': label, title: label, onclick }, icon(name));
}

function itemSubtitle(it) {
  const f = it.fields || {};
  if (typeDef(it.type).files && it.mode === 'files') {
    const n = (it.files || []).length;
    return n ? `${n} file${n > 1 ? 's' : ''}` : 'No files yet';
  }
  const last4 = (v) => v ? `•••• ${String(v).replace(/\s/g, '').slice(-4)}` : '';
  switch (it.type) {
    case 'login': return f.username || f.url || '';
    case 'email': return f.address || f.provider || '';
    case 'card': return last4(f.number) || f.holder || '';
    case 'bank': return [f.bank, f.bsb].filter(Boolean).join(' · ');
    case 'rewards': return f.program || f.memberNumber || '';
    case 'passport': return [f.fullName, f.expiry && `expires ${f.expiry}`].filter(Boolean).join(' · ');
    case 'licence': return [f.state, f.expiry && `expires ${f.expiry}`].filter(Boolean).join(' · ');
    case 'medicare': return f.validTo ? `valid to ${f.validTo}` : last4(f.number);
    case 'taxid': return f.abn ? `ABN ${f.abn}` : f.name || '';
    case 'wifi': return f.ssid || '';
    case 'document': return f.kind || '';
    default: return '';
  }
}

// ---------- Attachments ----------
const memAtt = new Map(); // sample vault keeps files in memory only
const hint = () => (isDrive() ? state.account.email : null);
async function attSave(id, bytes) {
  const box = await C.encryptBytes(state.session, bytes);
  if (state.account.id === 'sample') return memAtt.set(id, box);
  await S.attPut(state.account.id, id, box, hint());
}
async function attLoad(id) {
  const box = state.account.id === 'sample' ? memAtt.get(id) : await S.attGet(state.account.id, id, hint());
  if (!box) throw new Error('File not found');
  return C.decryptBytes(state.session, box);
}
async function attRemove(id) {
  if (state.account.id === 'sample') return memAtt.delete(id);
  await S.attDel(state.account.id, id, hint());
}

// Shrink big phone photos so they are quick to sync (keeps them sharp enough to read)
async function prepareFile(file) {
  const MAX_BYTES = 15 * 1024 * 1024;
  if (file.type === 'application/pdf' || !file.type.startsWith('image/') || file.type === 'image/gif') {
    if (file.size > MAX_BYTES) throw new Error('That file is over 15 MB');
    return { bytes: new Uint8Array(await file.arrayBuffer()), type: file.type || 'application/octet-stream', name: file.name };
  }
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return { bytes: new Uint8Array(await file.arrayBuffer()), type: file.type, name: file.name };
  const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'image/jpeg', name: file.name.replace(/\.\w+$/, '') + '.jpg' };
}

function pickUploads() {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true, style: 'display:none',
      onchange: () => { resolve([...input.files]); input.remove(); } });
    document.body.append(input); input.click();
  });
}

async function addFiles(it) {
  const files = await pickUploads();
  if (!files.length) return;
  try {
    await withBusy('Encrypting and saving…', async () => {
      it.files = it.files || [];
      for (const f of files) {
        const prep = await prepareFile(f);
        const att = { id: uid(), name: prep.name, type: prep.type, size: prep.bytes.length, added: Date.now() };
        await attSave(att.id, prep.bytes);
        if (att.type === 'application/pdf') await ensurePdfThumb(it, att, false);
        it.files.push(att);
      }
      it.updated = Date.now();
      await save();
    });
    toast(files.length > 1 ? `${files.length} files added` : 'File added');
  } catch (e) { toast(e.message || 'Could not add that file', 'err'); }
}

async function openAttachment(it, att) {
  let bytes;
  try { bytes = await withBusy('Opening…', () => attLoad(att.id)); }
  catch { return toast('Could not open that file', 'err'); }
  const blob = new Blob([bytes], { type: att.type });
  const url = URL.createObjectURL(blob);
  const isImg = att.type.startsWith('image/');
  const isPdf = att.type === 'application/pdf';
  const file = new File([blob], att.name, { type: att.type });

  const shareIt = async () => {
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: it.title }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    toast('Sharing is not available here — use Save instead', 'err');
  };
  const copyIt = async () => {
    try {
      let png = blob;
      if (att.type !== 'image/png') {
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        c.getContext('2d').drawImage(bmp, 0, 0);
        png = await new Promise((r) => c.toBlob(r, 'image/png'));
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      toast('Image copied');
    } catch { toast('Copy is not available here — use Share', 'err'); }
  };
  const saveIt = () => {
    if (PREVIEW) return toast('Saving files works in the real app');
    const a = h('a', { href: url, download: att.name }); document.body.append(a); a.click(); a.remove();
  };
  const removeIt = async (close) => {
    if (!(await confirmBox('Delete this file?', `“${att.name}” will be removed from ${it.title}.`, 'Delete', true))) return;
    close();
    it.files = it.files.filter((x) => x.id !== att.id);
    await withBusy('Deleting…', async () => { for (const id of [att.id, att.thumbId, att.faceId].filter(Boolean)) await attRemove(id).catch(() => {}); await save(); });
    render(); toast('File deleted');
  };

  const pdfPic = isPdf && att.thumbId ? h('img', { class: 'att-full', alt: att.name }) : null;
  if (pdfPic) attLoad(att.thumbId).then((b) => { pdfPic.src = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); }).catch(() => pdfPic.remove());
  const preview = isImg
    ? h('img', { class: 'att-full', src: url, alt: att.name })
    : pdfPic ? h('div', { class: 'att-pdf' }, pdfPic, !PREVIEW && h('a', { class: 'btn outline', href: url, target: '_blank', rel: 'noopener' }, 'Open full PDF'))
    : h('div', { class: 'att-pdf' }, icon('document', 'ico ico-xl'), h('p', {}, att.name),
        isPdf && !PREVIEW && h('a', { class: 'btn outline', href: url, target: '_blank', rel: 'noopener' }, 'Open PDF'));
  const closeAll = modal(att.name, preview, (close) => [
    h('button', { class: 'btn danger-outline slim', onclick: () => removeIt(close) }, 'Delete'),
    isImg && h('button', { class: 'btn outline', onclick: copyIt }, 'Copy'),
    h('button', { class: 'btn outline', onclick: saveIt }, 'Save'),
    h('button', { class: 'btn gold', onclick: shareIt }, 'Share'),
    h('button', { class: 'btn ghost', onclick: () => { close(); URL.revokeObjectURL(url); } }, 'Close')
  ]);
  void closeAll;
}

// ---------- PDF previews: render page 1 on the phone (pdf.js), trim the margins, keep it encrypted ----------
const attIdsOf = (it) => [...(it.files || []).flatMap((a) => [a.id, a.thumbId, a.faceId]), it.logoId, it.photoId].filter(Boolean);
let pdfjsLib = null;
async function loadPdfJs() {
  if (pdfjsLib) return pdfjsLib;
  const base = new URL('vendor/pdfjs/', document.baseURI).href;
  const lib = await import(base + 'pdf.mjs');
  lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.mjs';
  return (pdfjsLib = lib);
}
async function pdfPreview(bytes) {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data: bytes.slice(0), isEvalSupported: false, disableFontFace: true }).promise;
  try {
    const page = await doc.getPage(1);
    const v1 = page.getViewport({ scale: 1 });
    const scale = Math.min(3, 1600 / Math.max(v1.width, v1.height));
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    // trim the white page around a scanned card
    const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    const step = 2;
    for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (data[i] < 236 || data[i + 1] < 236 || data[i + 2] < 236) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    let out = c;
    if (x1 > x0 && y1 > y0 && (x1 - x0) * (y1 - y0) > width * height * 0.02) {
      // Front only: if the page holds the front and back one above the other (or side by side), keep the first card
      const ink = (x, y) => { const i = (y * width + x) * 4; return data[i] < 236 || data[i + 1] < 236 || data[i + 2] < 236; };
      const firstBand = (from, to, isBlank, minGap, minSize) => {
        let start = from, run = 0;
        for (let p = from; p <= to; p++) {
          if (isBlank(p)) { run++; continue; }
          if (run >= minGap && p - run - start >= minSize) return [start, p - run];
          if (run >= minGap) start = p;
          run = 0;
        }
        return [from, to];
      };
      const H = y1 - y0, W = x1 - x0;
      const rowBlank = (y) => { for (let x = x0; x <= x1; x += 3) if (ink(x, y)) return false; return true; };
      [y0, y1] = firstBand(y0, y1, rowBlank, Math.max(6, H * 0.015), H * 0.18);
      const colBlank = (x) => { for (let y = y0; y <= y1; y += 3) if (ink(x, y)) return false; return true; };
      [x0, x1] = firstBand(x0, x1, colBlank, Math.max(6, W * 0.015), W * 0.25);
      const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(width, x1 + pad); y1 = Math.min(height, y1 + pad);
      out = document.createElement('canvas'); out.width = x1 - x0; out.height = y1 - y0;
      out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    }
    const blob = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.88));
    return new Uint8Array(await blob.arrayBuffer());
  } finally { doc.destroy(); }
}
/** Make (once) and save an encrypted preview picture for a PDF attachment. */
const thumbJobs = new Map();
const THUMB_V = 2;
function ensurePdfThumb(it, att, persist = true) {
  if (att.type !== 'application/pdf' || PREVIEW) return Promise.resolve(att.thumbId || null);
  if (att.thumbId && att.thumbV === THUMB_V) return Promise.resolve(att.thumbId);
  if (att.noThumb) return Promise.resolve(null);
  if (thumbJobs.has(att.id)) return thumbJobs.get(att.id);
  const job = (async () => {
    try {
      const jpg = await pdfPreview(await attLoad(att.id));
      const tid = uid();
      await attSave(tid, jpg);
      const old = att.thumbId;
      att.thumbId = tid; att.thumbV = THUMB_V;
      if (old) attRemove(old).catch(() => {});
      if (att.faceId) { attRemove(att.faceId).catch(() => {}); delete att.faceId; delete att.faceV; }
      if (persist) await save();
      return tid;
    } catch (e) { console.warn('PDF preview failed', e); return null; }
  })();
  thumbJobs.set(att.id, job);
  return job;
}
// Face finder (pico.js, MIT) — runs on the phone; used to make a face thumbnail for IDs with a photo
let picoReady = null;
function loadPico() {
  if (picoReady) return picoReady;
  picoReady = (async () => {
    if (!window.pico) await new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = new URL('vendor/pico/pico.js', document.baseURI).href;
      sc.onload = res; sc.onerror = () => rej(new Error('face finder missing')); document.head.append(sc);
    });
    const r = await fetch(new URL('vendor/pico/facefinder', document.baseURI).href);
    if (!r.ok) throw new Error('face model missing');
    return window.pico.unpack_cascade(new Int8Array(await r.arrayBuffer()));
  })();
  picoReady.catch(() => { picoReady = null; });
  return picoReady;
}
async function faceCrop(bytes, type) {
  const classify = await loadPico();
  const bmp = await createImageBitmap(new Blob([bytes], { type }));
  const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), hgt = Math.round(bmp.height * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = hgt;
  const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0, w, hgt);
  const rgba = ctx.getImageData(0, 0, w, hgt).data;
  const gray = new Uint8Array(w * hgt);
  for (let i = 0; i < w * hgt; i++) gray[i] = (2 * rgba[i * 4] + 7 * rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 10;
  let dets = window.pico.run_cascade({ pixels: gray, nrows: hgt, ncols: w, ldim: w }, classify,
    { shiftfactor: 0.1, minsize: Math.max(20, Math.min(w, hgt) * 0.12), maxsize: Math.min(w, hgt), scalefactor: 1.1 });
  dets = window.pico.cluster_detections(dets, 0.2).filter((d) => d[3] > 5).sort((a, b) => b[3] - a[3]);
  if (!dets.length) return null;
  const [r, col, size] = dets[0];
  const side = Math.min(Math.max(w, hgt), size * 1.7);
  const sx = Math.max(0, Math.min(w - side, col - side / 2)), sy = Math.max(0, Math.min(hgt - side, r - side * 0.52));
  const out = document.createElement('canvas'); out.width = out.height = 240;
  out.getContext('2d').drawImage(c, sx / 1, sy / 1, side, side, 0, 0, 240, 240);
  const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', 0.88));
  return new Uint8Array(await blob.arrayBuffer());
}
const FACE_TYPES = ['licence', 'passport', 'document'];
const faceJobs = new Map();
/** Face thumbnail for an ID (photo or PDF front). Saved once, encrypted, beside the file. */
function ensureFace(it, att, pic) {
  if (PREVIEW || !FACE_TYPES.includes(it.type)) return Promise.resolve(null);
  if (att.faceId) return Promise.resolve(att.faceId);
  if (att.faceV === 1) return Promise.resolve(null);   // already looked, no face found
  if (faceJobs.has(att.id)) return faceJobs.get(att.id);
  const job = (async () => {
    try {
      const jpg = await faceCrop(await attLoad(pic.id), pic.type);
      att.faceV = 1;
      if (jpg) { const fid = uid(); await attSave(fid, jpg); att.faceId = fid; }
      await save();
      return att.faceId || null;
    } catch (e) { console.warn('Face finder', e); return null; }
  })();
  faceJobs.set(att.id, job);
  return job;
}

/** The picture to show for an item: a photo, or the preview of a PDF. Resolves to { id, type } or null. */
async function frontPicture(it) {
  const files = it.files || [];
  const img = files.find((a) => a.type.startsWith('image/'));
  if (img) return { id: img.id, type: img.type, att: img };
  for (const a of files) if (a.type === 'application/pdf') {
    const tid = await ensurePdfThumb(it, a);
    if (tid) return { id: tid, type: 'image/jpeg', att: a };
  }
  return null;
}

function thumbTile(att, onclick) {
  const tile = h('button', { type: 'button', class: 'att-tile', 'aria-label': `Open ${att.name}`, onclick },
    att.type.startsWith('image/') || att.thumbId ? h('span', { class: 'att-thumb loading' }, att.thumbId ? h('span', { class: 'pdf-tag' }, 'PDF') : null) : h('span', { class: 'att-thumb pdf' }, icon('document'), 'PDF'));
  if (att.type.startsWith('image/') || att.thumbId) {
    attLoad(att.thumbId || att.id).then((bytes) => {
      const url = URL.createObjectURL(new Blob([bytes], { type: att.thumbId ? 'image/jpeg' : att.type }));
      const span = tile.querySelector('.att-thumb');
      span.classList.remove('loading');
      span.style.backgroundImage = `url("${url}")`;
    }).catch(() => {});
  }
  return tile;
}

// Upload area inside the add/edit form: files are encrypted as you add them,
// but only become part of the item when you tap Save (Cancel removes them).
function draftAttachments(d) {
  d.files = d.files || []; d._added = d._added || []; d._removed = d._removed || [];
  const box = h('section', { class: 'card att-card' });
  const draw = () => {
    const tiles = d.files.map((att) => h('div', { class: 'att-wrap' },
      thumbTile(att, () => {}),
      h('button', { type: 'button', class: 'att-x', 'aria-label': `Remove ${att.name}`, onclick: async () => {
        d.files = d.files.filter((x) => x.id !== att.id);
        const ids = [att.id, att.thumbId, att.faceId].filter(Boolean);
        if (d._added.includes(att.id)) { d._added = d._added.filter((x) => !ids.includes(x)); ids.forEach((id) => attRemove(id).catch(() => {})); }
        else d._removed.push(...ids);
        draw();
      } }, '×')));
    const add = async () => {
      const files = await pickUploads();
      if (!files.length) return;
      try {
        await withBusyKeep('Encrypting…', async () => {
          for (const f of files) {
            const prep = await prepareFile(f);
            const att = { id: uid(), name: prep.name, type: prep.type, size: prep.bytes.length, added: Date.now() };
            await attSave(att.id, prep.bytes);
            if (att.type === 'application/pdf') { await ensurePdfThumb(d, att, false); if (att.thumbId) d._added.push(att.thumbId); }
            d.files.push(att); d._added.push(att.id);
          }
        });
        draw();
      } catch (e) { toast(e.message || 'Could not add that file', 'err'); }
    };
    box.replaceChildren(
      h('div', { class: 'att-head' }, h('span', { class: 'field-label' }, 'Photos & PDFs'),
        h('button', { type: 'button', class: 'mini', onclick: add }, icon('attach', 'ico ico-sm'), 'Upload')),
      d.files.length
        ? h('div', { class: 'att-grid' }, tiles)
        : h('button', { type: 'button', class: 'att-empty', onclick: add }, 'Upload a photo of the front and back, or a PDF scan'));
  };
  draw();
  return box;
}
// busy overlay without re-rendering the form (keeps what you typed)
async function withBusyKeep(msg, fn) {
  const o = h('div', { class: 'busy' }, h('div', { class: 'spinner' }), h('p', {}, msg));
  document.body.append(o);
  try { return await fn(); } finally { o.remove(); }
}
async function discardDraftFiles(d) {
  if (!d) return;
  for (const id of d._added || []) await attRemove(id).catch(() => {});
}

function attachmentsBlock(it) {
  const files = it.files || [];
  const thumbs = files.map((att) => thumbTile(att, () => openAttachment(it, att)));
  return h('section', { class: 'card att-card' },
    h('div', { class: 'att-head' }, h('span', { class: 'field-label' }, 'Photos & PDFs'),
      h('button', { class: 'mini', onclick: () => addFiles(it) }, icon('attach', 'ico ico-sm'), 'Add')),
    files.length
      ? h('div', { class: 'att-grid' }, thumbs)
      : h('button', { class: 'att-empty', onclick: () => addFiles(it) }, 'Add a photo of the front and back, or a PDF scan'));
}

// Details / Documents-only switch for passports, licences, Medicare, other documents
function modeToggle(current, onChange) {
  const opt = (val, label) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(current === val),
    class: `seg-opt ${current === val ? 'on' : ''}`, onclick: () => { if (current !== val) onChange(val); } }, label);
  return h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'What to keep' }, opt('details', 'Enter details'), opt('files', 'Documents'));
}

// ---------- Home: icon grid with small labels, rearrangeable ----------
const SHORT = { login: 'Logins', email: 'Email', passport: 'Passports', medicare: 'Medicare', card: 'Cards', bank: 'Bank',
  rewards: 'Rewards', licence: 'Licences', taxid: 'Tax IDs', wifi: 'Wi‑Fi', note: 'Notes', document: 'Documents', more: 'More' };

// Every folder (built-in types and custom categories) can sit on the home screen or in More.
// prefs.loc[key] = 'home' | 'more' records a move; without one, built-in types start on home and
// Other documents and custom categories start in More.
function allFolderKeys() {
  return [...TYPE_KEYS, ...customCats().map((c) => c.id)];
}
function onHome(k) {
  const loc = (state.data && state.data.prefs.loc) || {};
  if (loc[k]) return loc[k] === 'home';
  const pinned = (state.data && state.data.prefs.pinned) || [];   // earlier version of the same move
  if (pinned.includes(k)) return true;
  return k !== 'document' && !customCats().some((c) => c.id === k);
}
function allHomeKeys() {
  return travelFilter([...HOME_KEYS.filter((k) => k !== 'more' && (!allFolderKeys().includes(k) || onHome(k))), ...allFolderKeys().filter((k) => !HOME_KEYS.includes(k) && onHome(k)), 'more']);
}
function tileIcon(k) {
  if (TYPES[k] || SPECIAL[k] || k === 'more') return k;
  return baseDef(k).icon || 'folder';
}
// Move a folder to the home screen (on = true) or into More (on = false)
async function setOnHome(k, on) {
  state.data.prefs.loc = { ...(state.data.prefs.loc || {}), [k]: on ? 'home' : 'more' };
  if (state.data.prefs.pinned) state.data.prefs.pinned = state.data.prefs.pinned.filter((x) => x !== k);
  const ord = homeOrder().filter((x) => x !== k);
  if (on) {
    // a new home tile sits just before More
    const at = ord.indexOf('more');
    ord.splice(at < 0 ? ord.length : at, 0, k);
  }
  state.data.prefs.order = ord;
  if (state.arranging) {
    const arr = state.arranging.filter((x) => x !== k);
    if (on) { const at = arr.indexOf('more'); arr.splice(at < 0 ? arr.length : at, 0, k); }
    state.arranging = arr;
  }
  render();
  await save();
}

function homeOrder() {
  const keys = allHomeKeys();
  const saved = (state.data.prefs.order || []).filter((k) => keys.includes(k));
  const missing = keys.filter((k) => !saved.includes(k));
  return [...missing.filter((k) => SPECIAL[k] && k !== 'expiring'), ...saved, ...missing.filter((k) => !SPECIAL[k])];
}

// ---------- Document expiry on home: passports, licences, Medicare and other documents, shown whether Home shortcuts is on or off ----------
function docStripOn() { return !(state.data && state.data.prefs.expiryAlerts === false); }
function expiringDocs() {
  return state.data.items.filter((it) => ALERT_TYPES.includes(it.type)).map((it) => ({ it, e: expiryOf(it) }))
    .filter((x) => x.e && x.e.status !== 'ok' && x.e.days >= -60)          // within 3 months, or expired in the last 2 months
    .sort((a, b) => a.e.days - b.e.days);
}
function docAlerts() {
  try {
    if (!docStripOn()) return null;
    const docs = expiringDocs();
    if (!docs.length) return null;
    const fmt = (d) => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    const when = (e) => e.days < 0 ? `Expired ${Math.abs(e.days)} day${Math.abs(e.days) === 1 ? '' : 's'} ago`
      : e.days === 0 ? 'Expires today' : `Expires in ${e.days} day${e.days === 1 ? '' : 's'}`;
    return h('section', { class: 'doc-alerts', 'aria-label': 'Documents expiring' },
      h('p', { class: 'home-cap' }, `Documents expiring · ${docs.length}`),
      h('div', { class: 'doc-row' }, docs.map(({ it, e }) => h('button', { class: `doc-chip ${e.days <= 30 ? 'doc-bad' : 'doc-mid'}`,
        onclick: () => go('item', { itemId: it.id, from: null }) },
        catIcon(typeIcon(it.type), 'ico doc-ico'),
        h('span', { class: 'doc-text' }, h('b', {}, it.title), h('span', {}, `${when(e)} · ${fmt(e.date)}`))))));
  } catch (err) { console.warn('Document expiry skipped', err); return null; }
}

// ---------- Compact home: search bar, "Needs you" and quick copy above the folders ----------
function homeShortcuts() { return !(state.data && state.data.prefs.homeShortcuts === false); }
function needsYou() {
  const vh = vaultHealth();
  const chips = [];
  if (vh.leaked.length) chips.push({ tone: 'bad', head: `${vh.leaked.length} leaked`, sub: 'Change today', go: () => { state.healthTab = 'leaked'; go('category', { category: 'health', healthCat: null, from: null }); } });
  else if (vh.weak.length + vh.reused.length) chips.push({ tone: 'mid', head: `${vh.weak.length + vh.reused.length} to fix`, sub: 'Weak or reused', go: () => { state.healthTab = null; go('category', { category: 'health', healthCat: null, from: null }); } });
  const shown = docStripOn() ? new Set(expiringDocs().map((x) => x.it)) : new Set();
  const exp = vh.expiring.filter((it) => !shown.has(it));
  if (exp.length) {
    const first = exp[0], e = expiryOf(first);
    chips.push({ tone: e && e.status === 'expired' ? 'bad' : 'mid', head: exp.length > 1 ? `${exp.length} expiring` : first.title,
      sub: exp.length > 1 ? first.title : (expiryTag(first, true) ? expiryTag(first, true).textContent : 'Expiring soon'),
      go: () => go('category', { category: 'expiring', from: null }) });
  }
  const soon = state.data.items.map((it) => ({ it, r: renewInfo(it) })).filter((x) => x.r && x.r.days <= 7).sort((a, b) => a.r.days - b.r.days);
  if (soon.length) chips.push({ tone: 'plain', head: soon.length > 1 ? `${soon.length} renewals` : soon[0].it.title, sub: soon[0].r.text,
    go: () => go('category', { category: 'subs', from: null }) });
  if (!chips.length) return null;
  return h('section', { class: 'needs', 'aria-label': 'Needs you' },
    h('p', { class: 'home-cap' }, `Needs you · ${chips.length}`),
    h('div', { class: 'needs-row' }, chips.slice(0, 3).map((c) => h('button', { class: `need need-${c.tone}`, onclick: c.go },
      h('b', {}, c.head), h('span', {}, c.sub)))));
}
function quickCopy() {
  const rows = state.data.items.filter((it) => { const k = passwordKey(it); return k && it.fields[k] && ['login', 'email', 'wifi', 'bank'].includes(it.type); })
    .sort((a, b) => Math.max(b.used || 0, b.updated || 0) - Math.max(a.used || 0, a.updated || 0)).slice(0, 3);
  if (!rows.length) return null;
  return h('section', { class: 'quick', 'aria-label': 'Quick copy' },
    h('p', { class: 'home-cap' }, 'Quick copy'),
    h('ul', { class: 'quick-list' }, rows.map((it) => h('li', { class: 'quick-row' },
      h('button', { class: 'quick-main', onclick: () => go('item', { itemId: it.id, from: null }) },
        avatar(it), h('span', { class: 'quick-text' }, h('b', {}, it.title), h('span', {}, itemSubtitle(it) || typeDef(it.type).one))),
      h('button', { class: 'quick-copy', 'aria-label': `Copy password for ${it.title}`,
        onclick: () => { copy(it.fields[passwordKey(it)], 'Password copied'); it.used = Date.now(); save(); } }, icon('copy', 'ico'))))));
}
// If anything here fails, the home screen still shows the folders as before
function homeTools() {
  try { return h('div', { class: 'home-tools' }, searchBar(), needsYou(), quickCopy()); }
  catch (e) { console.warn('Home shortcuts skipped', e); return null; }
}
function searchBar() {
  return h('button', { class: 'home-search', onclick: openSearch }, icon('search', 'ico'),
    h('span', {}, `Search ${state.data.items.length} item${state.data.items.length === 1 ? '' : 's'}`));
}

VIEWS.vault = () => {
  const counts = {};
  const homeKeys = allHomeKeys();
  state.data.items.forEach((it) => {
    const key = homeKeys.includes(it.type) ? it.type : 'more';
    counts[key] = (counts[key] || 0) + 1;
  });
  counts.all = state.data.items.length;
  counts.fav = state.data.items.filter((it) => it.fav).length;
  const arranging = !!state.arranging;
  const listView = homeView() === 'list';
  let order = arranging ? state.arranging : homeOrder();

  const tile = (k, n) => {
    let pressTimer;
    const el = h('button', {
      class: `home-tile ${counts[k] ? 'has' : ''} ${arranging ? 'wiggle' : ''}`, 'data-key': k, style: `--n:${n || 0}`,
      'aria-label': `${k === 'more' ? 'More' : SPECIAL[k] || typeDef(k).label}${counts[k] ? `, ${counts[k]} saved` : ''}`,
      onclick: () => {
        if (!state.arranging && !el.dataset.longpressed) { if (k === 'more') openMore(); else go('category', { category: k, from: null, query: '' }); }
        delete el.dataset.longpressed;
      },
      onpointerdown: (e) => {
        if (state.arranging) return startDrag(e, el);
        pressTimer = setTimeout(() => { el.dataset.longpressed = '1'; startArrange(); }, 550);
      },
      onpointerup: () => clearTimeout(pressTimer),
      onpointerleave: () => clearTimeout(pressTimer),
      oncontextmenu: (e) => e.preventDefault()
    }, h('span', { class: 'home-icon', style: `--c:${COLOURS[k] || COLOURS[tileIcon(k)] || '#A16207'}` }, catIcon(tileIcon(k), 'ico ico-home', { onTile: true }),
        counts[k] ? h('span', { class: 'home-badge' }, counts[k] > 99 ? '99+' : counts[k]) : null,
        // while arranging, any folder on the home screen can be moved into More (the tap must not start a drag)
        arranging && allFolderKeys().includes(k) && h('span', { class: 'home-unpin', role: 'button', tabindex: '0', 'aria-label': `Move ${typeDef(k).label} to More`,
          title: 'Move to More',
          onpointerdown: (e) => e.stopPropagation(),
          onclick: (e) => { e.stopPropagation(); setOnHome(k, false); toast(`${typeDef(k).label} moved to More`); } }, '−')),
      h('span', { class: 'home-label' }, k === 'more' ? 'More' : SPECIAL[k] || (listView || !SHORT[k] ? typeDef(k).label : SHORT[k])),
      h('span', { class: 'home-count' }, counts[k] || ''), h('span', { class: 'home-chev' }, '›'));
    return el;
  };
  const compact = !listView && !arranging && homeShortcuts();
  const grid = h('nav', { class: `home-grid ${listView ? 'as-list' : ''} ${arranging ? 'arranging' : ''} ${compact ? 'compact' : ''}`, 'aria-label': 'Vault',
    onpointerdown: (e) => { if (!state.arranging) pull.start(e); },
    style: `--rows:${listView ? order.length : Math.ceil(order.length / (compact ? 4 : 3))}` }, order.map(tile));

  // drag to reorder: tiles swap places as your finger passes over them
  function startDrag(e, el) {
    e.preventDefault();
    el.classList.add('dragging');
    const move = (ev) => {
      const over = document.elementFromPoint(ev.clientX, ev.clientY);
      const target = over && over.closest('.home-tile');
      if (!target || target === el) return;
      const from = order.indexOf(el.dataset.key), to = order.indexOf(target.dataset.key);
      order.splice(from, 1); order.splice(to, 0, el.dataset.key);
      if (from < to) target.after(el); else target.before(el);
    };
    const up = () => {
      el.classList.remove('dragging');
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      state.arranging = order;
    };
    // listen on the window: moving the tile in the page would drop a pointer capture
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  const right = arranging
    ? h('button', { class: 'icon-btn text', onclick: finishArrange }, 'Done')
    : h('span', { class: 'topbar-group' },
        iconBtn(listView ? 'grid' : 'list', listView ? 'Show as icons' : 'Show as list', () => setHomeView(listView ? 'icons' : 'list')),
        iconBtn('lock', 'Lock', () => { clearClipboard(true); lock('Locked'); }));
  const left = arranging
    ? h('button', { class: 'icon-btn text muted-btn', onclick: () => { state.arranging = null; render(); } }, 'Cancel')
    : iconBtn('settings', 'Settings', () => { state.settingsTab = 'general'; go('settings'); });
  return h('div', { class: 'screen home' },
    topBar(arranging ? 'Drag to rearrange' : logo('sm'), left, right),
    !arranging && h('div', { class: `pull-hint ${(() => { try { return homeShortcuts() || localStorage.getItem('oy.pulled') ? '' : 'first'; } catch { return ''; } })()}`, 'aria-hidden': 'true' }, icon('search', 'ico'), h('span', { class: 'ph-a' }, 'Pull down to search'), h('span', { class: 'ph-b' }, 'Let go to search')),
    !arranging && homeHeader(),
    !arranging && docAlerts(),
    !arranging && homeShortcuts() && homeTools(),
    !arranging && h('button', { class: 'sync-bar', hidden: !(isDrive() && !S.hasToken()), onclick: reconnectDrive },
      icon('recent', 'ico'), h('span', {}, 'Sync paused — tap to reconnect Google Drive')),
    !arranging && backupNudge(),
    !arranging && travelOn() && h('button', { class: 'travel-bar', onclick: () => { state.settingsTab = 'alerts'; go('settings'); } }, svgEl('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>', 'travel-ico'), h('span', {}, 'Travel mode is on')),
    grid,
    arranging && h('button', { class: 'btn link subtle reset-order', onclick: () => { state.arranging = allHomeKeys(); render(); } }, 'Reset to original order'));
};
function homeView() {
  if (state.data && state.data.prefs.homeView) return state.data.prefs.homeView;
  try { return localStorage.getItem('oy.homeView') || 'icons'; } catch { return 'icons'; }
}
function setHomeView(v) {
  try { localStorage.setItem('oy.homeView', v); } catch {}
  state.data.prefs.homeView = v; render(); save();
}
// Pull the home screen down to search
const pull = {
  y0: null, x0: 0, dy: 0,
  start(e) { this.y0 = e.clientY; this.x0 = e.clientX; this.dy = 0;
    const mv = (ev) => this.move(ev), up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); this.end(); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); },
  move(e) {
    if (this.y0 === null) return;
    const dy = e.clientY - this.y0, dx = e.clientX - this.x0;
    if (dy < 12 || Math.abs(dx) > dy) return;
    this.dy = dy;
    document.querySelectorAll('.home-tile').forEach((t) => t.dispatchEvent(new Event('pointerleave'))); // stop press-and-hold
    const g = document.querySelector('.home-grid'), hint = document.querySelector('.pull-hint');
    const d = Math.min(110, dy * 0.45);
    if (g) { g.style.transition = 'none'; g.style.transform = `translateY(${d}px)`; }
    if (hint) { hint.classList.add('show'); hint.classList.toggle('ready', dy > 120); hint.style.transform = `translateY(${d * 0.6}px)`; }
  },
  end() {
    const g = document.querySelector('.home-grid'), hint = document.querySelector('.pull-hint');
    if (g) { g.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; g.style.transform = ''; }
    if (hint) { hint.classList.remove('show', 'ready'); hint.style.transform = ''; }
    const go2 = this.dy > 120;
    if (this.dy > 12) document.querySelectorAll('.home-tile').forEach((t) => { t.dataset.longpressed = '1'; setTimeout(() => delete t.dataset.longpressed, 80); });
    this.y0 = null; this.dy = 0;
    if (go2) { buzz(10); openSearch(); }
  }
};
function startArrange() { state.arranging = homeOrder(); render(); toast('Drag icons to move them, then tap Done'); }
async function finishArrange() {
  // folders hidden by travel mode keep their old place
  const old = state.data.prefs.order || [], hide = travelHide();
  const next = [...state.arranging];
  old.forEach((k, i) => { if (hide.has(k) && !next.includes(k)) next.splice(Math.min(i, next.length), 0, k); });
  state.data.prefs.order = next;
  state.arranging = null;
  render();
  await save();
  toast('Order saved');
}

// ---------- Theme dropdown ----------
// ---------------- Icon styles ----------------
// Classic: gold outline. Bold: solid symbols. Colour: app-style coloured tiles. Emoji: your phone's own emoji.
const ICON_STYLES = { classic: 'Classic', bold: 'Bold', colour: 'Colour', emoji: 'Emoji' };
const BOLD = {
  all: '<rect x="3" y="8.2" width="18" height="12.8" rx="2.2"/><rect x="5" y="5" width="14" height="2" rx="1"/><rect x="7" y="2" width="10" height="2" rx="1"/>',
  fav: '<path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2-4.6-4.4 6.3-.9z"/>',
  recent: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM11 6.5V12.6l4.2 2.6.9-1.5-3.3-2V6.5z"/>',
  login: '<path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.2"/><path fill-rule="evenodd" d="M5.5 10h13a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5v-8A1.5 1.5 0 0 1 5.5 10zM12 13.2a1.6 1.6 0 0 0-.8 3V18h1.6v-1.8a1.6 1.6 0 0 0-.8-3z"/>',
  email: '<path fill-rule="evenodd" d="M12 2.6a9.4 9.4 0 1 0 4.8 17.5l-.9-1.6A7.5 7.5 0 1 1 19.5 12v1.1a1.6 1.6 0 0 1-3.2 0V8h-1.8v.9A4.5 4.5 0 1 0 15 15.4a3.4 3.4 0 0 0 6.3-2.3V12A9.4 9.4 0 0 0 12 2.6zm0 12.1a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4z"/>',
  passport: '<path d="M21 15.6v-1.9l-7.6-4.8V4.1a1.4 1.4 0 0 0-2.8 0v4.8L3 13.7v1.9l7.6-2.3v4.9l-2 1.5V21l3.4-1 3.4 1v-1.3l-2-1.5v-4.9z"/>',
  medicare: '<path fill-rule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm4.4 3.8v3.6H6.8v3.2h3.6v3.6h3.2v-3.6h3.6v-3.2h-3.6V6.8z"/>',
  card: '<path fill-rule="evenodd" d="M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5zM5 8.5V12h4.5V8.5zM5 15v1.6h5.5V15zm7.5 0v1.6H16V15z"/>',
  bank: '<ellipse cx="12" cy="5.8" rx="7.2" ry="2.8"/><path d="M4.8 8.1v2.7c0 1.6 3.2 2.9 7.2 2.9s7.2-1.3 7.2-2.9V8.1c-1.4 1.2-4.1 2-7.2 2s-5.8-.8-7.2-2zM4.8 13.4v2.7c0 1.6 3.2 2.9 7.2 2.9s7.2-1.3 7.2-2.9v-2.7c-1.4 1.2-4.1 2-7.2 2s-5.8-.8-7.2-2z"/>',
  rewards: '<path d="m3 7.5 4.6 3.7L12 4.5l4.4 6.7L21 7.5l-1.9 10H4.9z"/><rect x="4.9" y="18.8" width="14.2" height="2" rx=".8"/>',
  licence: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zm0 2.4a7.1 7.1 0 0 0-6.8 5h13.6a7.1 7.1 0 0 0-6.8-5zM4.9 12.4a7.1 7.1 0 0 0 5.5 6.5v-2.5c0-1.6-1.1-2.9-2.7-3.6zm14.2 0-2.8.4c-1.6.7-2.7 2-2.7 3.6v2.5a7.1 7.1 0 0 0 5.5-6.5zM12 10.7a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z"/>',
  taxid: '<path fill-rule="evenodd" d="M5 2.5h14V21l-2.3-1.4-2.4 1.4L12 19.6 9.7 21l-2.4-1.4L5 21zM8 6.8v1.8h8V6.8zm0 4v1.8h8v-1.8zm0 4v1.8h5v-1.8z"/>',
  wifi: '<g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 9.6a13.5 13.5 0 0 1 18 0M6.2 13a8.8 8.8 0 0 1 11.6 0M9.3 16.4a4.3 4.3 0 0 1 5.4 0"/></g><circle cx="12" cy="19.6" r="1.7"/>',
  note: '<path d="M15.4 3.7a2 2 0 0 1 2.8 0l2.1 2.1a2 2 0 0 1 0 2.8L9 19.9l-5.6 1.3 1.3-5.6z"/>',
  more: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zm-1.3 5v3.2H7.5v2.6h3.2v3.2h2.6v-3.2h3.2v-2.6h-3.2V7.5z"/>',
  document: '<path d="M3 6.2c0-.9.7-1.6 1.6-1.6h4.7l2 2.3h8.1c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/>',
  folder: '<path d="M3 6.2c0-.9.7-1.6 1.6-1.6h4.7l2 2.3h8.1c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/>',
  house: '<path d="M12 3 2.8 10.6l1.2 1.5 1.5-1.2V20h5v-5.2h3V20h5v-9.1l1.5 1.2 1.2-1.5z"/>',
  heart: '<path d="M12 20.5S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.6c0 6-8.5 11.1-8.5 11.1z"/>',
  shield: '<path fill-rule="evenodd" d="M12 2.6 4.5 5.6v5.6c0 4.7 3.2 8.4 7.5 10.5 4.3-2.1 7.5-5.8 7.5-10.5V5.6zm3.4 6.3-4.5 4.6-2.2-2.2-1.3 1.3 3.5 3.5 5.8-5.9z"/>',
  briefcase: '<path fill-rule="evenodd" d="M9.2 4h5.6c.9 0 1.6.7 1.6 1.6V7h3.1c1 0 1.9.9 1.9 1.9V12H3V8.9C3 7.9 3.9 7 4.9 7H8V5.6C8 4.7 8.7 4 9.6 4zm.4 1.8V7h4.8V5.8zM3 13.5h7.5V15h3v-1.5H21v4.6c0 1-.9 1.9-1.9 1.9H4.9c-1 0-1.9-.9-1.9-1.9z"/>',
  phone: '<path fill-rule="evenodd" d="M8.5 2.5h7a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zm2 15.6v1.6h3v-1.6z"/>',
  tag: '<path fill-rule="evenodd" d="M3 12.3V4.6C3 3.7 3.7 3 4.6 3h7.7l8.4 8.4c.6.6.6 1.6 0 2.3l-7 7c-.6.6-1.6.6-2.3 0zM8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z"/>',
  book: '<path d="M3.5 5c2.9-1.4 5.8-1.3 7.6.4V20c-1.8-1.6-4.7-1.7-7.6-.5zM20.5 5c-2.9-1.4-5.8-1.3-7.6.4V20c1.8-1.6 4.7-1.7 7.6-.5z"/>',
  globe: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM4.8 11h3.6c.1-2.5.6-4.7 1.4-6.2A7.4 7.4 0 0 0 4.8 11zm5.6 0h3.2c-.1-2.6-.8-4.8-1.6-5.9-.8 1.1-1.5 3.3-1.6 5.9zm5.2 0h3.6a7.4 7.4 0 0 0-5-6.2c.8 1.5 1.3 3.7 1.4 6.2zM4.8 13a7.4 7.4 0 0 0 5 6.2c-.8-1.5-1.3-3.7-1.4-6.2zm5.6 0c.1 2.6.8 4.8 1.6 5.9.8-1.1 1.5-3.3 1.6-5.9zm5.2 0c-.1 2.5-.6 4.7-1.4 6.2a7.4 7.4 0 0 0 5-6.2z"/>',
  car: '<path fill-rule="evenodd" d="M7.3 5h9.4c.9 0 1.6.5 1.9 1.3l1.7 4.4c.9.4 1.7 1.3 1.7 2.4v4.4c0 .5-.4.9-.9.9H20v1.6a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1.6h-9v1.6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-1.6h-1.1a.9.9 0 0 1-.9-.9v-4.4c0-1.1.8-2 1.7-2.4l1.7-4.4C5.7 5.5 6.4 5 7.3 5zm.2 2-1.4 3.6h11.8L16.5 7zM6.5 13a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm11 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>'
};
const COLOURS = {
  all: '#78716C', fav: '#EAB308', recent: '#0284C7', expiring: '#F59E0B',
  login: '#E9A23B', email: '#3B82F6', passport: '#0EA5A4', medicare: '#16A34A', card: '#8B5CF6', bank: '#E5484D',
  rewards: '#EC4899', licence: '#F97316', taxid: '#64748B', wifi: '#06B6D4', note: '#CA8A04', more: '#6366F1',
  document: '#A16207', folder: '#A16207', house: '#0891B2', car: '#F97316', heart: '#E11D48', briefcase: '#7C3AED',
  globe: '#2563EB', phone: '#0D9488', shield: '#059669', tag: '#DB2777', book: '#B45309'
};
const EMOJI = {
  all: '🗂️', fav: '⭐', recent: '🕘', expiring: '⚠️',
  login: '🔑', email: '📧', passport: '🛂', medicare: '🏥', card: '💳', bank: '🏦', rewards: '🎁', licence: '🚗',
  taxid: '🧾', wifi: '📶', note: '📝', more: '➕', document: '📂', folder: '📁', house: '🏠', car: '🚙', heart: '❤️',
  briefcase: '💼', globe: '🌏', phone: '📱', shield: '🛡️', tag: '🏷️', book: '📚'
};
// Text size for easier reading (the whole app scales with it)
const TEXT_SIZES = [['normal', 'Default'], ['large', 'Large'], ['larger', 'Larger']];
function savedText() { try { return localStorage.getItem('oy.text') || 'normal'; } catch { return 'normal'; } }
function applyText(v) { document.documentElement.dataset.text = v; }
function setText(v) { try { localStorage.setItem('oy.text', v); } catch {} applyText(v); if (state.data) { state.data.prefs.text = v; save(); } }
function savedGlass() { try { return localStorage.getItem('oy.glass') !== 'off'; } catch { return true; } }
function applyGlass(on) { document.documentElement.dataset.glass = on ? 'on' : 'off'; }
function setGlass(on) { try { localStorage.setItem('oy.glass', on ? 'on' : 'off'); } catch {} applyGlass(on); }
function savedIconStyle() { try { return localStorage.getItem('oy.icons') || 'classic'; } catch { return 'classic'; } }
function applyIconStyle(s) { document.documentElement.dataset.icons = ICON_STYLES[s] ? s : 'classic'; }
function chooseIconStyle(s) {
  try { localStorage.setItem('oy.icons', s); } catch {}
  applyIconStyle(s);
  if (state.data) { state.data.prefs.icons = s; save(); }
}
function boldSvg(name) {
  const body = BOLD[name];
  if (!body) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ICON_PATHS.note}</svg>`;
  return `<svg viewBox="0 0 24 24" fill="currentColor">${body}</svg>`;
}
/** Category icon in the chosen style. onTile: the home tile paints the colour itself. */
function catIcon(name, cls, { onTile = false, style = savedIconStyle() } = {}) {
  if (style === 'classic') return icon(name, cls, true);
  const span = document.createElement('span');
  span.className = `${cls} ico-${style}`;
  span.setAttribute('aria-hidden', 'true');
  if (style === 'emoji') span.textContent = EMOJI[name] || '📁';
  else span.innerHTML = boldSvg(name);
  if (style === 'colour' && !onTile) span.style.setProperty('--c', COLOURS[name] || '#64748B');
  return span;
}
function iconStyleDropdown() {
  const current = savedIconStyle();
  const sample = (s) => h('span', { class: 'style-sample' }, ['login', 'bank', 'passport'].map((n) => catIcon(n, 'ico style-ico', { style: s })));
  const list = h('div', { class: 'dd-list', role: 'listbox', hidden: true },
    Object.entries(ICON_STYLES).map(([key, name]) => h('button', { class: `dd-opt ${key === current ? 'on' : ''}`, role: 'option', 'aria-selected': String(key === current),
      onclick: () => { chooseIconStyle(key); render(); } }, sample(key), h('span', { class: 'dd-name' }, name), key === current ? h('span', { class: 'dd-tick' }, '✓') : null)));
  const btn = h('button', { class: 'dd-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => {
    list.hidden = !list.hidden; btn.setAttribute('aria-expanded', String(!list.hidden)); btn.classList.toggle('open', !list.hidden);
  } }, sample(current), h('span', { class: 'dd-name' }, ICON_STYLES[current]), h('span', { class: 'dd-chev' }, '⌄'));
  return h('div', { class: 'dd' }, btn, list);
}

function themeDropdown() {
  const swatch = (key) => {
    const cols = THEMES[key].colours || VAULT_SWATCH;
    return h('span', { class: 'theme-swatch', style: `--t-accent:${cols[0]};--t-hi:${cols[1]};--t-deep:${cols[2]}` }, h('span'), h('span'), h('span'));
  };
  const current = savedTheme();
  const list = h('div', { class: 'dd-list', role: 'listbox', hidden: true },
    Object.entries(THEMES).map(([key, t]) => h('button', { class: `dd-opt ${key === current ? 'on' : ''}`, role: 'option', 'aria-selected': String(key === current),
      onclick: () => { chooseTheme(key); render(); } }, swatch(key), h('span', { class: 'dd-name' }, t.name), key === current ? h('span', { class: 'dd-tick' }, '✓') : null)));
  const btn = h('button', { class: 'dd-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => {
    list.hidden = !list.hidden; btn.setAttribute('aria-expanded', String(!list.hidden)); btn.classList.toggle('open', !list.hidden);
  } }, swatch(current), h('span', { class: 'dd-name' }, (THEMES[current] || THEMES.vault).name), h('span', { class: 'dd-chev' }, '⌄'));
  return h('div', { class: 'dd' }, btn, list);
}

// ---------- Field editor (per category) ----------
const KIND_LABEL = { '': 'Text', secret: 'Hidden', multi: 'Long text' };
const KIND_NEXT = { '': 'secret', secret: 'multi', multi: '' };
// Fields belong to one item: an item can add, rename, retype, reorder or remove its own fields
// without changing any other item. Items that were never customised use their category's fields.
function itemFields(it) {
  return Array.isArray(it.fieldList) ? it.fieldList : typeDef(it.type).fields;
}
const kindOf = (kind = '') => (kind.includes('multi') ? 'multi' : kind.includes('secret') ? 'secret' : '');
function fieldEditor(d, onDone) {
  let rows = itemFields(d).map(([key, label, kind = '']) => ({ key, label, kind: kindOf(kind) }));
  const listEl = h('div', { class: 'fe-list' });
  const draw = () => {
    listEl.replaceChildren(...rows.map((r, i) => {
      const input = h('input', { class: 'input fe-name', id: `fe-${r.key}`, value: r.label, placeholder: 'Field name', maxlength: 40,
        oninput: (e) => { r.label = e.target.value; } });
      return h('div', { class: 'fe-row' },
        h('div', { class: 'fe-move' },
          h('button', { type: 'button', class: 'fe-arrow', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); } }, '▲'),
          h('button', { type: 'button', class: 'fe-arrow', 'aria-label': 'Move down', disabled: i === rows.length - 1, onclick: () => { [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]]; draw(); } }, '▼')),
        input,
        h('button', { type: 'button', class: `fe-kind kind-${r.kind || 'text'}`, title: 'Tap to change type', onclick: () => { r.kind = KIND_NEXT[r.kind]; draw(); } }, KIND_LABEL[r.kind]),
        h('button', { type: 'button', class: 'fe-del', 'aria-label': `Delete ${r.label || 'field'}`, onclick: () => { rows.splice(i, 1); draw(); } }, '×'));
    }));
  };
  draw();
  const addBtn = h('button', { type: 'button', class: 'btn outline', onclick: () => {
    rows.push({ key: 'f_' + uid(), label: '', kind: '' }); draw();
    const last = listEl.querySelector('.fe-row:last-child .fe-name'); if (last) last.focus();
  } }, '+ Add field');
  const reset = h('button', { type: 'button', class: 'btn link subtle', onclick: () => {
    rows = typeDef(d.type).fields.map(([key, label, kind = '']) => ({ key, label, kind: kindOf(kind) }));
    draw();
  } }, 'Reset to the usual fields');
  const name = (d.title || '').trim() || `this ${typeDef(d.type).one}`;
  modal('Fields', h('div', { class: 'stack' },
    h('p', { class: 'muted small' }, `Changes apply to ${name} only. Tap the type to switch between Text, Hidden (shown as dots) and Long text.`),
    listEl, addBtn, reset),
  (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: async () => {
      rows = rows.map((r) => ({ ...r, label: r.label.trim() }));
      if (rows.some((r) => !r.label)) return toast('Give every field a name, or delete the empty one', 'err');
      const keep = new Set(rows.map((r) => r.key));
      const removed = itemFields(d).map(([key]) => key).filter((key) => !keep.has(key) && String(d.fields[key] || '').trim());
      if (removed.length) {
        close();
        if (!(await confirmBox('Delete fields?', `What you typed in the deleted field${removed.length > 1 ? 's' : ''} will be removed when you save.`, 'Delete', true))) return;
      } else close();
      for (const key of itemFields(d).map(([k]) => k)) if (!keep.has(key)) delete d.fields[key];
      d.fieldList = rows.map((r) => [r.key, r.label, r.kind]);
      onDone && onDone();
    } }, 'Done')
  ]);
}

// ---------- More: add your own categories ----------
function openMore() {
  const count = (k) => state.data.items.filter((it) => it.type === k).length;
  // A folder can be moved onto the home screen with its own button, and moved back from there
  const row = (k, label, ic, onclick, cls = '') => {
    const main = h('button', { class: `more-row ${cls}`, onclick },
      ic === 'plus' ? icon(ic, 'ico more-ico') : catIcon(ic, 'ico more-ico'), h('span', { class: 'more-label' }, label),
      k ? h('span', { class: 'more-count' }, count(k) || '') : null);
    if (!k) return h('div', { class: `more-row-wrap ${cls}` }, main);
    const pin = h('button', { class: 'more-pin', 'aria-label': `Add ${label} to home screen`,
      onclick: () => { close(); setOnHome(k, true); } }, 'Add to home');
    return h('div', { class: 'more-row-wrap' }, main, pin);
  };
  // every folder that is not on the home screen: Other documents, custom categories and any built-in type moved here
  const inMore = travelFilter(allFolderKeys()).filter((k) => !onHome(k))
    .sort((a, b) => (a === 'document' ? -1 : b === 'document' ? 1 : typeDef(a).label.localeCompare(typeDef(b).label)));
  const total = subsTotal();
  const subsRow = h('div', { class: 'more-row-wrap' }, h('button', { class: 'more-row', onclick: () => { close(); go('category', { category: 'subs', from: null }); } },
    catIcon('tag', 'ico more-ico'), h('span', { class: 'more-label' }, 'Subscriptions'),
    h('span', { class: 'more-count' }, total ? `${money(total)}/mth` : '')));
  const close = modal('More', h('div', { class: 'more-list' },
    row(null, 'Add new', 'plus', () => { close(); categoryEditor(); }, 'more-add'),
    subsRow,
    inMore.map((k) => row(k, typeDef(k).label, tileIcon(k), () => { close(); go('category', { category: k }); }))),
  (c) => [h('button', { class: 'btn ghost', onclick: c }, 'Close')]);
}

function categoryEditor(existing) {
  let chosen = existing ? existing.icon : 'folder';
  const name = h('input', { class: 'input', id: 'cat-name', placeholder: 'Name (e.g. Insurance, Car, Health)', value: existing ? existing.label : '', autocomplete: 'off', maxlength: 28 });
  const picks = CUSTOM_ICONS.map((ic) => h('button', { type: 'button', class: `icon-pick ${ic === chosen ? 'on' : ''}`, 'aria-label': ic,
    onclick: (e) => { chosen = ic; picks.forEach((p) => p.classList.remove('on')); e.currentTarget.classList.add('on'); } }, catIcon(ic, 'ico pick-ico')));
  modal(existing ? 'Edit category' : 'New category', h('div', { class: 'stack' },
    name, h('span', { class: 'field-label' }, 'Icon'), h('div', { class: 'icon-picks' }, picks),
    existing && h('button', { type: 'button', class: 'btn danger-outline', onclick: () => deleteCategory(existing) }, 'Delete category')),
  (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: async () => {
      const label = name.value.trim();
      if (!label) return toast('Give it a name', 'err');
      if (existing) { existing.label = label; existing.icon = chosen; }
      else {
        const c = { id: 'c_' + uid(), label, icon: chosen };
        state.data.prefs.custom = [...customCats(), c];
        state.category = c.id;
      }
      close(); go('category', { category: state.category }); await save();
      toast(existing ? 'Category updated' : `${label} added`);
    } }, existing ? 'Save' : 'Create')
  ]);
}

async function deleteCategory(c) {
  const items = state.data.items.filter((it) => it.type === c.id);
  document.querySelectorAll('.overlay').forEach((o) => o.remove());
  const msg = items.length ? `${c.label} and the ${items.length} item${items.length > 1 ? 's' : ''} in it will be deleted.` : `${c.label} will be removed.`;
  if (!(await confirmBox('Delete category?', msg, 'Delete', true))) return;
  for (const it of items) for (const id of attIdsOf(it)) await attRemove(id).catch(() => {});
  state.data.items = state.data.items.filter((it) => it.type !== c.id);
  state.data.prefs.custom = customCats().filter((x) => x.id !== c.id);
  const { [c.id]: _gone, ...loc } = state.data.prefs.loc || {};
  state.data.prefs.loc = loc;
  state.data.prefs.pinned = ((state.data.prefs.pinned) || []).filter((x) => x !== c.id);
  go('vault'); await save(); toast('Category deleted');
}

// ---------- Category list ----------
// ---------- Vault health ----------
function vaultHealth(items = state.data.items) {
  const pw = items.map((it) => ({ it, hl: health(it) })).filter((x) => x.hl);
  const weak = pw.filter((x) => x.hl.label === 'Weak').map((x) => x.it);
  const reused = pw.filter((x) => x.hl.label === 'Reused').map((x) => x.it);
  const okay = pw.filter((x) => x.hl.label === 'Okay').map((x) => x.it);
  const old = pw.filter((x) => x.hl.label === 'Old').map((x) => x.it);
  const leakedList = pw.filter((x) => x.hl.label === 'Leaked').map((x) => x.it);
  const dated = items.filter((it) => expiryOf(it));
  const inSet = new Set(items);
  const expiring = expiringItems().filter((it) => inSet.has(it));
  const expired = expiring.filter((it) => expiryOf(it).status === 'expired');
  const checks = pw.length + dated.length;
  const bad = leakedList.length + weak.length + reused.length + (okay.length + old.length) * 0.4 + expired.length + (expiring.length - expired.length) * 0.5;
  const score = checks ? Math.max(0, Math.min(100, Math.round(100 * (1 - bad / checks)))) : 100;
  return { score, checks, weak, reused, okay, old, leaked: leakedList, expiring, toFix: leakedList.length + weak.length + reused.length + expiring.length };
}
function scoreRing(score, size = 140) {
  const r = 52, c = 2 * Math.PI * r;
  const col = score >= 80 ? '#2fb872' : score >= 50 ? '#f0b429' : '#e5484d';
  const w = document.createElement('span');
  w.className = 'score-ring';
  w.style.width = w.style.height = size + 'px';
  w.innerHTML = `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="10"/>
    <circle class="score-arc" cx="60" cy="60" r="${r}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - score / 100)}" transform="rotate(-90 60 60)" style="--c:${c}"/></svg>
    <span class="score-num">${score}<small>%</small></span>`;
  return w;
}
function homeHeader() {
  const name = (state.data.prefs.name || '').trim();
  const hr = new Date().getHours();
  const hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const vh = vaultHealth();
  const strip = vh.checks > 0 && h('button', { class: `health-strip ${vh.score >= 80 ? 'good' : vh.score >= 50 ? 'mid' : 'bad'}`, onclick: () => go('category', { category: 'health', from: null }) },
    scoreRing(vh.score, 30),
    h('span', { class: 'hs-text' }, h('b', {}, `Vault health ${vh.score}%`), h('span', {}, vh.toFix ? ` · ${vh.toFix} to fix` : ' · All good')),
    h('span', { class: 'home-chev' }, '›'));
  if (!name) return null;
  return h('div', { class: 'home-head' },
    name && h('p', { class: 'greeting' }, `${hello}, `, h('span', {}, name)));
}
function healthCard(items, cat) {
  const vh = vaultHealth(items);
  if (!vh.checks) return null;
  const bits = [vh.leaked.length && `${vh.leaked.length} leaked`, vh.weak.length && `${vh.weak.length} weak`, vh.reused.length && `${vh.reused.length} reused`, vh.expiring.length && `${vh.expiring.length} expiring`,
    vh.old.length && `${vh.old.length} old`, vh.okay.length && `${vh.okay.length} could be stronger`].filter(Boolean);
  return h('button', { class: `health-strip ${vh.score >= 80 ? 'good' : vh.score >= 50 ? 'mid' : 'bad'}`,
    onclick: () => go('category', { category: 'health', healthCat: cat, healthTab: null, from: null }) },
    scoreRing(vh.score, 30),
    h('span', { class: 'hs-text' }, h('b', {}, `Health ${vh.score}%`), h('span', {}, bits.length ? ` · ${bits.join(' · ')}` : ' · All good')),
    h('span', { class: 'home-chev' }, '›'));
}
// Have I Been Pwned "range" check: only the first 5 characters of each password's SHA-1 fingerprint are sent
async function sha1Hex(text) {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
async function checkBreaches(only = null, { quiet = false } = {}) {
  const items = (only || state.data.items).filter((it) => { const k = passwordKey(it); return k && it.fields[k] && it.type !== 'rewards'; });
  const byPrefix = new Map();
  for (const it of items) {
    const pw = it.fields[passwordKey(it)];
    const h1 = await sha1Hex(pw);
    const pre = h1.slice(0, 5);
    if (!byPrefix.has(pre)) byPrefix.set(pre, []);
    byPrefix.get(pre).push({ it, rest: h1.slice(5), pw });
  }
  let found = 0, done = 0;
  for (const [pre, list] of byPrefix) {
    if (!quiet) { state.busy = `Checking… ${Math.round((done++ / byPrefix.size) * 100)}%`; render(); }
    const r = await fetch(`https://api.pwnedpasswords.com/range/${pre}`, { headers: { 'Add-Padding': 'true' }, referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error('The leak check service did not answer. Try again later.');
    const counts = new Map();
    for (const line of (await r.text()).split('\n')) { const [suf, n] = line.trim().split(':'); if (suf) counts.set(suf, Number(n) || 0); }
    for (const { it, rest, pw } of list) {
      const n = counts.get(rest) || 0;
      it.pwned = { n, len: pw.length, tail: pw.slice(-1), at: Date.now() };
      if (n > 0) found++;
    }
  }
  if (!only && state.data) state.data.prefs.breachAt = Date.now();
  return { checked: items.length, found };
}
function breachButton() {
  const when = state.data.prefs.breachAt;
  return h('div', { class: 'breach-box' },
    h('p', { class: 'small muted' }, 'Checks your passwords against billions of leaked passwords (Have I Been Pwned). Your passwords never leave your phone — only the first 5 characters of a scrambled fingerprint of each one are sent.'),
    h('button', { class: 'btn gold', onclick: async () => {
      try {
        const r = await withBusy('Checking…', checkBreaches);
        state.healthTab = 'leaked'; await save(); render();
        toast(r.found ? `${r.found} leaked password${r.found > 1 ? 's' : ''} found` : `All ${r.checked} passwords checked — none leaked`, r.found ? 'err' : '');
      } catch (e) { toast(e.message || 'Could not check right now', 'err'); }
    } }, when ? 'Check again' : 'Check for leaked passwords'),
    when && h('p', { class: 'tap-hint' }, `Last checked ${new Date(when).toLocaleDateString('en-AU')}`));
}

function healthView() {
  const cat = state.healthCat;
  const vh = vaultHealth(cat && cat !== 'all' ? state.data.items.filter((it) => it.type === cat) : state.data.items);
  const tab = state.healthTab || (vh.leaked.length ? 'leaked' : vh.weak.length ? 'weak' : vh.reused.length ? 'reused' : 'expiring');
  const lists = { leaked: vh.leaked, weak: vh.weak, reused: vh.reused, expiring: vh.expiring, old: vh.old };
  const dupes = findDuplicates(cat && cat !== 'all' ? state.data.items.filter((it) => it.type === cat) : state.data.items);
  const card = (key, label, ic, note) => h('button', { class: `hcard ${tab === key ? 'on' : ''} ${lists[key].length ? 'has' : ''}`,
    onclick: () => { state.healthTab = key; render(); } },
    icon(ic, 'ico'), h('span', { class: 'hcard-n' }, lists[key].length), h('span', { class: 'hcard-l' }, label), h('span', { class: 'hcard-note' }, note));
  const verdict = vh.score >= 90 ? 'Excellent' : vh.score >= 80 ? 'Looking good' : vh.score >= 50 ? 'A few things to fix' : 'Needs attention';
  const rows = lists[tab];
  const tips = { leaked: 'These passwords have appeared in data breaches. Change each one on the website, then update it here.', weak: 'Open each one, tap Edit, then Generate a new password.', reused: 'Give each account its own password, so one leak can’t unlock the others.', expiring: 'Renew these, then update the expiry date here.',
    old: 'These haven’t changed in a long while. Banks, email and government logins are flagged after a year, others after three.' };
  const extra = (key, ic, label, n, onclick) => h('button', { class: `hx-row ${tab === key ? 'on' : ''}`, onclick }, icon(ic, 'ico'), h('span', {}, label), h('b', {}, n), h('span', { class: 'home-chev' }, '›'));
  return h('div', { class: 'screen' },
    topBar(cat && cat !== 'all' ? `${typeDef(cat).label} health` : 'Vault health', iconBtn('back', 'Back', () => go('category', { category: cat || 'all' })), null),
    h('div', { class: 'content' },
      h('div', { class: 'health-hero' }, scoreRing(vh.score, 150),
        h('p', { class: 'health-verdict' }, verdict),
        h('p', { class: 'muted small' }, vh.checks ? `Based on ${vh.checks} password${vh.checks === 1 ? '' : 's'} and expiry dates` : 'Add logins and IDs to see your score')),
      h('div', { class: 'hcards four' },
        card('leaked', 'Leaked', 'shield', 'Found in breaches'),
        card('weak', 'Weak', 'login', 'Easy to guess'),
        card('reused', 'Reused', 'copy', 'Same password twice'),
        card('expiring', 'Expiring', 'expiring', 'Within 3 months')),
      h('div', { class: 'hx' },
        extra('old', 'recent', 'Old passwords', vh.old.length, () => { state.healthTab = 'old'; render(); }),
        extra('dupes', 'copy', 'Possible duplicates', dupes.length, () => go('dupes', { dupesBack: { category: 'health', healthCat: cat } }))),
      tab === 'leaked' && breachButton(),
      tab === 'expiring' && rows.length > 0 && h('button', { class: 'btn outline', onclick: () => calendarReminders(rows) }, icon('recent', 'ico'), 'Add renewal reminders to Calendar'),
      rows.length
        ? [h('p', { class: 'tap-hint left' }, tips[tab]), h('ul', { class: 'list' }, rows.map((it) => itemRow(it, { showCat: !cat || cat === 'all', from: 'health' })))]
        : h('div', { class: 'empty' }, h('p', { class: 'muted' }, tab === 'expiring' ? 'Nothing is expiring soon.'
            : tab === 'leaked' ? (state.data.prefs.breachAt ? 'None of your passwords were found in known breaches.' : 'Tap the button above to check.') : `No ${tab} passwords. Nice work.`))));
}

VIEWS.category = () => {
  const k = state.category;
  if (k === 'health') return healthView();
  if (k === 'subs') return subsView();
  if (SPECIAL[k]) return specialView(k);
  const def = typeDef(k);
  const custom = customCats().find((c) => c.id === k);
  const rows = state.data.items.filter((it) => it.type === k)
    .sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.title.localeCompare(b.title));
  const add = () => showFact(() => go('edit', { itemId: null, draft: { id: uid(), type: k, title: '', fav: false, fields: {}, files: [] } }));
  return h('div', { class: 'screen' },
    topBar(def.label, iconBtn('back', 'Back', () => go('vault')),
      custom ? h('button', { class: 'icon-btn text', onclick: () => categoryEditor(custom) }, 'Edit')
        : k === 'login' && rows.length ? iconBtn(loginView() === 'grid' ? 'list' : 'grid', loginView() === 'grid' ? 'Show as a list' : 'Show as a grid',
          async () => { state.data.prefs.loginView = loginView() === 'grid' ? 'list' : 'grid'; render(); await save(); }) : null, { large: true }),
    h('div', { class: 'content' },
      largeTitle(def.label, typeIcon(k)),
      rows.length > 0 && healthCard(rows, k),
      rows.length
        ? (k === 'passport' ? h('div', { class: `pp-shelf ${rows.length === 1 ? 'one' : ''}` }, rows.map((it) => passportCover(it, () => go('item', { itemId: it.id, from: null }))))
          : k === 'licence' ? h('div', { class: 'lic-shelf' }, rows.map((it) => licenceCard(it, () => go('item', { itemId: it.id, from: null }))))
          : isWalletCat(k) ? walletStack(rows)
          : k === 'note' ? h('div', { class: 'pad-shelf' }, rows.map((it) => noteCover(it, () => go('item', { itemId: it.id, from: null }))))
          : k === 'bank' ? bankStack(rows)
          : k === 'medicare' ? h('div', { class: 'lic-shelf' }, rows.map((it) => medicareCard(it, () => go('item', { itemId: it.id, from: null }))))
          : k === 'wifi' ? h('div', { class: 'lic-shelf' }, rows.map((it) => wifiTile(it, () => go('item', { itemId: it.id, from: null }))))
          : k === 'login' && loginView() === 'grid' ? loginGrid(rows)
          : h('ul', { class: 'list' }, rows.map((it) => itemRow(it))))
        : emptyState(k, def.label, add),
      null),
    h('button', { class: 'fab', 'aria-label': `Add ${def.one}`, onclick: add }, icon('plus', 'ico ico-fab')));
};

// One short fact, shown for a moment when you tap + (tap to skip)
const FACTS = [
  ['lock', 'Encrypted on your phone', 'Everything you add is locked on this device before it is saved anywhere.'],
  ['folder', 'Stored in your own Google Drive', 'Your vault lives in a hidden folder in your Drive — never on our servers.'],
  ['eyeOff', 'Nobody else can read it', 'Not Google, and not even the person who made this app. Only your master password opens it.'],
  ['shield', 'One password each', 'If one site leaks, a unique password stops it unlocking your other accounts.'],
  ['recent', 'Keep your recovery key safe', 'It is the only way back in if you ever forget your master password.'],
  ['fav', 'Long beats clever', 'A short sentence like “mango-tree-by-the-river” is harder to crack than “P@ssw0rd!”.']
];
function showFact(then) {
  let i = 0;
  try { i = (Number(localStorage.getItem('oy.fact')) || 0) % FACTS.length; localStorage.setItem('oy.fact', String(i + 1)); } catch {}
  const [ic, title, text] = FACTS[i];
  let done = false;
  const finish = () => { if (done) return; done = true; o.classList.add('out'); setTimeout(() => { o.remove(); then(); }, 220); };
  const o = h('div', { class: 'fact', role: 'status', onclick: finish },
    h('div', { class: 'fact-card' }, icon(ic, 'ico fact-ico'), h('p', { class: 'fact-title' }, title), h('p', { class: 'fact-text' }, text),
      h('span', { class: 'fact-bar' })));
  document.body.append(o);
  setTimeout(finish, 2200);
}

// Show a password with numbers and symbols in their own colours (easier to read out or type)
function colourPw(v) {
  const frag = document.createDocumentFragment();
  for (const ch of String(v)) {
    const cls = /[0-9]/.test(ch) ? 'pw-num' : /[A-Za-z]/.test(ch) ? (/[A-Z]/.test(ch) ? 'pw-up' : '') : ch === ' ' ? 'pw-space' : 'pw-sym';
    frag.append(cls ? h('span', { class: cls }, ch === ' ' ? '␣' : ch) : document.createTextNode(ch));
  }
  return frag;
}

// Choose your own logo for an item (any picture; resized, encrypted, synced)
function logoPicker(d, keepTyping) {
  const preview = h('span', { class: 'logo-pick-prev' });
  const draw = () => {
    preview.replaceChildren(logoEl(d, avatar({ title: d.title || '?' }), 'site-logo'));
    removeBtn.hidden = !d.logoId;
  };
  const pick = async () => {
    const [f] = await new Promise((res) => {
      const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => { res([...inp.files]); inp.remove(); } });
      document.body.append(inp); inp.click();
    });
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const c = document.createElement('canvas'); c.width = c.height = 192;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 192, 192);
      const k = Math.min(192 / bmp.width, 192 / bmp.height);
      ctx.drawImage(bmp, (192 - bmp.width * k) / 2, (192 - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      const bytes = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());
      const id = uid();
      await attSave(id, bytes);
      d._added = d._added || []; d._added.push(id);
      if (d.logoId && !(d._added || []).includes(d.logoId)) (d._removed = d._removed || []).push(d.logoId);
      d.logoId = id; keepTyping(); draw();
    } catch { toast('Could not use that picture', 'err'); }
  };
  const removeBtn = h('button', { type: 'button', class: 'mini', onclick: () => {
    if (d.logoId) (d._removed = d._removed || []).push(d.logoId);
    delete d.logoId; keepTyping(); draw();
  } }, 'Remove');
  const row = h('div', { class: 'logo-pick' }, preview,
    h('span', { class: 'logo-pick-text' }, h('span', { class: 'field-label' }, 'Logo'), h('span', { class: 'setting-sub' }, 'Pick a picture, like a screenshot of the logo')),
    h('button', { type: 'button', class: 'mini', onclick: pick }, 'Choose'), removeBtn);
  draw();
  return row;
}

// ---------- Recently deleted (kept 30 days) ----------
const BIN_DAYS = 30;
function binItem(it) {
  state.data.items = state.data.items.filter((x) => x.id !== it.id);
  state.data.bin = [{ item: it, at: Date.now() }, ...(state.data.bin || []).filter((b) => b.item.id !== it.id)];
}
function restoreItem(id) {
  const b = (state.data.bin || []).find((x) => x.item.id === id);
  if (!b) return null;
  state.data.bin = state.data.bin.filter((x) => x.item.id !== id);
  state.data.items.push(b.item);
  return b.item;
}
async function purgeBin(all = false) {
  const keep = [], gone = [];
  for (const b of state.data.bin || []) (all || Date.now() - b.at > BIN_DAYS * 86400000 ? gone : keep).push(b);
  if (!gone.length) return 0;
  state.data.bin = keep;
  for (const b of gone) for (const id of attIdsOf(b.item)) await attRemove(id).catch(() => {});
  return gone.length;
}
function undoToast(it) {
  let t = document.querySelector('.toast');
  if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
  t.replaceChildren(h('span', {}, `Moved to Recently deleted`), h('button', { class: 'toast-undo', onclick: async () => {
    t.classList.remove('show'); restoreItem(it.id); render(); await save(); toast('Restored');
  } }, 'Undo'));
  t.className = 'toast show has-undo';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
}
VIEWS.bin = () => {
  const bin = (state.data.bin || []).slice().sort((a, b) => b.at - a.at);
  const daysLeft = (b) => Math.max(0, BIN_DAYS - Math.floor((Date.now() - b.at) / 86400000));
  return h('div', { class: 'screen' },
    topBar('Recently deleted', iconBtn('back', 'Back', () => go('settings')), null),
    h('div', { class: 'content' },
      h('p', { class: 'muted small center' }, `Deleted items stay here for ${BIN_DAYS} days, then they are removed for good.`),
      bin.length
        ? h('ul', { class: 'list' }, bin.map((b) => h('li', { class: 'row-item' },
            h('div', { class: 'row-main static-row' }, catIcon(typeIcon(b.item.type), 'ico row-cat'),
              h('span', { class: 'row-text' }, h('span', { class: 'row-title' }, b.item.title),
                h('span', { class: 'row-sub' }, `${typeDef(b.item.type).label} · ${daysLeft(b)} day${daysLeft(b) === 1 ? '' : 's'} left`))),
            h('button', { class: 'icon-btn copy-btn', onclick: async () => { restoreItem(b.item.id); render(); await save(); toast(`${b.item.title} restored`); } }, 'Restore'))))
        : h('div', { class: 'empty' }, h('p', { class: 'muted' }, 'Nothing here.')),
      bin.length > 0 && h('button', { class: 'btn danger-outline', onclick: async () => {
        if (!(await confirmBox('Empty Recently deleted?', `${bin.length} item${bin.length > 1 ? 's' : ''} and their files will be removed for good.`, 'Delete for good', true))) return;
        await withBusy('Deleting…', () => purgeBin(true)); render(); await save(); toast('Emptied');
      } }, 'Delete all for good')));
};

// ---------- Password history ----------
function historyBlock(it) {
  const list = h('div', { class: 'hist-list', hidden: true }, (it.history || []).map((x) => {
    const val = h('span', { class: 'field-val masked' }, '••••••••');
    let shown = false;
    return h('div', { class: 'hist-row' },
      h('span', { class: 'hist-meta' }, h('b', {}, x.label.replace(/ \(.*\)$/, '')), ` · changed ${new Date(x.at).toLocaleDateString('en-AU')}`),
      h('span', { class: 'hist-val' }, val,
        h('button', { class: 'eye-btn', 'aria-label': 'Show', onclick: (e) => { shown = !shown; val.classList.toggle('masked', !shown);
          if (shown) val.replaceChildren(colourPw(x.v)); else val.textContent = '••••••••'; e.currentTarget.replaceChildren(icon(shown ? 'eyeOff' : 'eye', 'ico')); } }, icon('eye', 'ico')),
        h('button', { class: 'eye-btn', 'aria-label': 'Copy', onclick: () => copy(x.v, 'Old password copied') }, icon('copy', 'ico'))));
  }));
  const btn = h('button', { class: 'hist-toggle', onclick: () => { list.hidden = !list.hidden; btn.classList.toggle('open', !list.hidden); } },
    icon('recent', 'ico'), h('span', {}, `Previous passwords (${it.history.length})`), h('span', { class: 'home-chev' }, '›'));
  return h('section', { class: 'card hist' }, btn, list);
}
function recordHistory(oldItem, newFields, def) {
  if (!oldItem) return oldItem;
  const hist = (oldItem.history || []).slice();
  for (const [k, label, kind = ''] of def) {
    if (!kind.includes('secret')) continue;
    const before = oldItem.fields[k];
    if (before && before !== newFields[k]) hist.unshift({ k, label, v: before, at: Date.now() });
  }
  return hist.slice(0, 20);
}

// ---------- Duplicates ----------
// Two items are probably the same thing when they share a website and username, or the same card / account / ID number.
function dupKey(it) {
  const f = it.fields || {};
  const low = (v) => String(v || '').trim().toLowerCase();
  const digits = (v) => String(v || '').replace(/\W/g, '').toLowerCase();
  switch (it.type) {
    case 'login': case 'email': {
      const who = low(f.username || f.address);
      const site = siteDomain(it) || low(it.title);
      return who || f.url ? `${it.type === 'email' ? 'email' : 'login'}|${site}|${who}` : null;
    }
    case 'card': return digits(f.number).length >= 12 ? `card|${digits(f.number)}` : null;
    case 'bank': return f.accountNumber ? `bank|${digits(f.bsb)}|${digits(f.accountNumber)}` : null;
    case 'passport': case 'licence': case 'medicare': case 'taxid': {
      const n = digits(f.number || f.tfn || f.abn);
      return n.length >= 5 ? `${it.type}|${n}` : null;
    }
    case 'wifi': return f.ssid ? `wifi|${low(f.ssid)}` : null;
    case 'rewards': return f.memberNumber ? `rewards|${digits(f.memberNumber)}` : null;
    default: return null;
  }
}
function findDuplicates(items = state.data.items) {
  const ignore = new Set(state.data.prefs.dupIgnore || []);
  const groups = new Map();
  for (const it of items) {
    const k = dupKey(it);
    if (!k) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(it);
  }
  return [...groups].filter(([k, g]) => g.length > 1 && !ignore.has(k + '#' + g.map((x) => x.id).sort().join(',')))
    .map(([key, g]) => ({ key, items: g.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)) }));
}
// Keep the newest; fill its empty details from the others; older passwords go into its history; the others go to Recently deleted
async function mergeGroup(g) {
  const [keep, ...rest] = g.items;
  const fields = itemFields(keep);
  for (const o of rest) {
    for (const [k, v] of Object.entries(o.fields)) {
      if (!String(v).trim()) continue;
      const cur = keep.fields[k];
      if (!cur) { keep.fields[k] = v; if (!fields.some(([x]) => x === k) && Array.isArray(keep.fieldList)) keep.fieldList.push([k, k]); continue; }
      if (cur === v) continue;
      const def = itemFields(o).find(([x]) => x === k) || [k, k];
      if ((def[2] || '').includes('secret')) keep.history = [{ k, label: def[1], v, at: o.pwAt || o.updated || Date.now() }, ...(keep.history || [])].slice(0, 20);
      else if (k === 'notes' && !String(cur).includes(v)) keep.fields.notes = `${cur}\n\n${v}`;
    }
    keep.fav = keep.fav || o.fav;
    if ((o.files || []).length) { keep.files = [...(keep.files || []), ...o.files]; o.files = []; }  // files move across, so emptying the bin can't delete them
    if (!keep.sub && o.sub) keep.sub = o.sub;
    if (!keep.logoId && o.logoId) { keep.logoId = o.logoId; delete o.logoId; }
    binItem(o);
  }
  keep.updated = Date.now();
}
VIEWS.dupes = () => {
  const groups = findDuplicates();
  const back = () => { const b = state.dupesBack || { category: 'health', healthCat: null }; b.screen ? go(b.screen) : go('category', b); };
  const group = (g) => h('section', { class: 'card dupe' },
    h('ul', { class: 'list' }, g.items.map((it, i) => h('li', { class: 'dupe-row' },
      h('button', { class: 'row-main', onclick: () => go('item', { itemId: it.id, from: null }) },
        rowLead(it, false),
        h('span', { class: 'row-text' },
          h('span', { class: 'row-title' }, it.title),
          h('span', { class: 'row-sub' }, [itemSubtitle(it), `updated ${agoText(it.updated || Date.now())}`].filter(Boolean).join(' · '))),
        i === 0 && h('span', { class: 'tag tag-keep' }, 'Newest'))))),
    h('div', { class: 'row dupe-actions' },
      h('button', { class: 'btn gold', onclick: async () => {
        await mergeGroup(g); render(); await save();
        toast(`Merged into “${g.items[0].title}” — the others are in Recently deleted`);
      } }, 'Merge into newest'),
      h('button', { class: 'btn ghost', onclick: async () => {
        state.data.prefs.dupIgnore = [...(state.data.prefs.dupIgnore || []), g.key + '#' + g.items.map((x) => x.id).sort().join(',')];
        render(); await save();
      } }, 'Not the same')));
  return h('div', { class: 'screen' },
    topBar('Duplicates', iconBtn('back', 'Back', back), null, { large: true }),
    h('div', { class: 'content' },
      largeTitle('Duplicates', 'copy'),
      groups.length
        ? [h('p', { class: 'tap-hint left' }, 'Merging keeps the newest item, fills in anything it’s missing from the others, and keeps their old passwords in its history. Nothing is lost — the others go to Recently deleted for 30 days.'),
           ...groups.map((g) => group(g))]
        : h('div', { class: 'empty' }, h('p', { class: 'muted' }, 'No duplicates found. Nice and tidy.'))));
};

// ---------- Subscriptions ----------
const SUB_EVERY = { week: ['Weekly', 52 / 12], fortnight: ['Fortnightly', 26 / 12], month: ['Monthly', 1], quarter: ['Every 3 months', 1 / 3], year: ['Yearly', 1 / 12] };
const SUB_TYPES = (t) => !['passport', 'licence', 'medicare', 'taxid', 'wifi', 'note', 'card'].includes(t);
const money = (n) => n.toLocaleString('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
function monthlyCost(it) { return it.sub && it.sub.cost > 0 ? it.sub.cost * (SUB_EVERY[it.sub.every] || SUB_EVERY.month)[1] : 0; }
function addPeriod(d, every) {
  const x = new Date(d);
  if (every === 'week') x.setDate(x.getDate() + 7);
  else if (every === 'fortnight') x.setDate(x.getDate() + 14);
  else if (every === 'quarter') x.setMonth(x.getMonth() + 3);
  else if (every === 'year') x.setFullYear(x.getFullYear() + 1);
  else x.setMonth(x.getMonth() + 1);
  return x;
}
/** The next renewal on or after today (the saved date rolls forward by itself) */
function nextRenewal(it) {
  if (!it.sub || !it.sub.next) return null;
  let d = new Date(it.sub.next + 'T00:00:00');
  if (isNaN(d)) return null;
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  for (let i = 0; d < today0 && i < 600; i++) d = addPeriod(d, it.sub.every);
  return d;
}
function renewInfo(it) {
  const d = nextRenewal(it);
  if (!d) return null;
  const days = Math.round((d - new Date().setHours(0, 0, 0, 0)) / 86400000);
  const text = days === 0 ? 'Renews today' : days === 1 ? 'Renews tomorrow' : days <= 14 ? `Renews in ${days} days` : `Renews ${d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}`;
  return { days, text };
}
function renewTag(it) {
  const r = renewInfo(it);
  return r && h('span', { class: `tag ${r.days <= 7 ? 'tag-soon' : 'tag-plain'}` }, r.text);
}
function subEditor(d) {
  const sub = d.sub || {};
  const open = !!d.sub;
  const cost = h('input', { class: 'input', id: 'sub-cost', type: 'text', inputmode: 'decimal', placeholder: '0.00', value: sub.cost || '', autocomplete: 'off' });
  const every = h('select', { class: 'input', id: 'sub-every' }, Object.entries(SUB_EVERY).map(([k, [l]]) => h('option', { value: k, selected: (sub.every || 'month') === k }, l)));
  const next = h('input', { class: 'input', id: 'sub-next', type: 'date', value: sub.next || '' });
  const body = h('div', { class: 'sub-grid', hidden: !open },
    h('label', { class: 'form-field' }, h('span', { class: 'field-label' }, 'Cost (A$)'), cost),
    h('label', { class: 'form-field' }, h('span', { class: 'field-label' }, 'Paid'), every),
    h('label', { class: 'form-field sub-wide' }, h('span', { class: 'field-label' }, 'Next payment'), next),
    h('button', { type: 'button', class: 'btn link subtle sub-wide', onclick: () => { cost.value = ''; next.value = ''; body.hidden = true; toggle.hidden = false; } }, 'Stop tracking'));
  const toggle = h('button', { type: 'button', class: 'btn link edit-fields', hidden: open, onclick: () => { body.hidden = false; toggle.hidden = true; setTimeout(() => cost.focus(), 30); } }, '+ Track cost and renewal date');
  return h('div', { class: 'sub-edit' }, toggle, body);
}
function readSub(item) {
  const c = document.getElementById('sub-cost');
  if (!c) return;
  const cost = parseFloat(String(c.value).replace(/[^0-9.]/g, ''));
  if (cost > 0) item.sub = { cost: Math.round(cost * 100) / 100, every: document.getElementById('sub-every').value, next: document.getElementById('sub-next').value || '' };
  else delete item.sub;
}
function subsTotal() {
  return state.data.items.reduce((t, it) => t + monthlyCost(it), 0);
}
function subsView() {
  const rows = state.data.items.filter((it) => it.sub && it.sub.cost > 0)
    .sort((a, b) => (nextRenewal(a) || 8e15) - (nextRenewal(b) || 8e15));
  const month = subsTotal();
  return h('div', { class: 'screen' },
    topBar('Subscriptions', iconBtn('back', 'Back', () => go('vault')), null, { large: true }),
    h('div', { class: 'content' },
      largeTitle('Subscriptions', 'tag'),
      rows.length > 0 && h('div', { class: 'subs-total' },
        h('div', {}, h('span', { class: 'cf-cap' }, 'Each month'), h('b', {}, money(month))),
        h('div', {}, h('span', { class: 'cf-cap' }, 'Each year'), h('b', {}, money(month * 12))),
        h('div', {}, h('span', { class: 'cf-cap' }, 'Tracked'), h('b', {}, rows.length))),
      rows.length
        ? [h('ul', { class: 'list' }, rows.map((it) => itemRow(it, { showCat: false, from: 'subs', price: true }))),
           h('button', { class: 'btn outline', onclick: () => calendarReminders(rows) }, icon('recent', 'ico'), 'Add payment reminders to Calendar')]
        : h('div', { class: 'empty-art' },
            h('span', { class: 'empty-orb' }, catIcon('tag', 'ico empty-ico')),
            h('p', { class: 'empty-title' }, 'Nothing tracked yet'),
            h('p', { class: 'muted empty-tip' }, 'Open a login such as Netflix or your insurance, tap Edit, then “Track cost and renewal date”. Your monthly total shows here.'))));
}

// ---------- Earlier versions (daily safety copies in Drive) ----------
async function earlierVersions() {
  let copies;
  try { copies = await withBusy('Looking for earlier versions…', () => S.listCopies(state.account.email)); }
  catch (e) { return toast(e && e.code === 'reconnect' ? 'Sign in to Google again first' : 'Could not reach Google Drive', 'err'); }
  if (!copies.length) return toast('No earlier versions yet. OY! keeps one for each day you make changes.');
  const label = (day) => new Date(day + 'T12:00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
  const close = modal('Earlier versions', h('div', {},
    h('p', { class: 'muted' }, 'OY! keeps a copy of your vault from each of the last 14 days you made changes. Pick a day to go back to.'),
    h('div', { class: 'pick-list' }, copies.map((c) => h('button', { type: 'button', class: 'pick-row', onclick: () => useCopy(c, label(c.day), close) },
      h('span', { class: 'more-label' }, label(c.day)), h('span', { class: 'setting-sub' }, agoText(new Date(c.day + 'T12:00:00').getTime())))))),
    (cl) => [h('button', { class: 'btn ghost', onclick: cl }, 'Close')]);
}
async function useCopy(c, label, close) {
  let file, data;
  try { file = await withBusy('Opening that copy…', () => S.loadCopy(c.id, state.account.email)); }
  catch { return toast('Could not download that copy', 'err'); }
  try { data = normaliseData(await C.readData(file, state.session)); }
  catch { return toast('That copy belongs to a different vault', 'err'); }
  close();
  const n = data.items.length;
  if (!(await confirmBox(`Go back to ${label}?`, `Your vault will be replaced by the copy from ${label} (${n} item${n === 1 ? '' : 's'}). Your master password stays the same. Anything added or changed since then will be gone.`, 'Go back', true))) return;
  state.data = data; state.hidden = null;
  travelSplit();
  state.replaceDrive = true;
  await withBusy('Going back…', save);
  go('vault'); toast(`Your vault is back to ${label}`);
}

// ---------- Backup reminder (for vaults kept only on this device) ----------
function backupNudge() {
  if (isDrive() || !state.account || state.account.id === 'sample' || state.data.items.length < 3) return null;
  const p = state.data.prefs;
  if (p.backupSnooze && Date.now() < p.backupSnooze) return null;
  const last = p.lastBackup || p.since || Date.now();
  const days = Math.floor((Date.now() - last) / 86400000);
  if (days < 30) return null;
  return h('div', { class: 'nudge' },
    icon('shield', 'ico'),
    h('span', { class: 'nudge-text' }, h('b', {}, p.lastBackup ? `Last backup ${days} days ago` : 'No backup yet'),
      h('span', {}, 'Your vault is only on this phone. Keep a backup file somewhere safe.')),
    h('span', { class: 'nudge-btns' },
      h('button', { class: 'mini', onclick: exportBackup }, 'Back up'),
      h('button', { class: 'mini ghost', onclick: async () => { p.backupSnooze = Date.now() + 7 * 86400000; render(); await save(); } }, 'Later')));
}
async function exportBackup() {
  // vault + every attached photo/PDF, all still encrypted
  const attachments = {};
  try {
    await withBusy('Preparing backup…', async () => {
      for (const it of fullData().items) for (const id of attIdsOf(it)) {
        attachments[id] = state.account.id === 'sample' ? memAtt.get(id) : await S.attGet(state.account.id, id, hint());
      }
    });
  } catch { return toast('Could not fetch all files — check your connection', 'err'); }
  download(`OY-backup-${today()}.oyvault`, JSON.stringify({ ...state.file, attachments }));
  if (PREVIEW) return;
  state.data.prefs.lastBackup = Date.now();
  await save();
  toast('Encrypted backup downloaded');
  if (state.screen === 'vault') render();
}

// ---------- First-run tour ----------
const TOUR = [
  ['shield', 'Only you can open it', 'Everything is encrypted on this phone before it’s saved. Keep your recovery key safe — it’s the only way back in if you forget your master password.'],
  ['copy', 'Tap to copy, swipe for more', 'Tap any detail to copy it — copies clear after a minute. Swipe left on an item to copy, star or delete it.'],
  ['search', 'Pull down to search', 'Pull the home screen down to search everything. Press and hold an icon to rearrange, or to move folders into More.']
];
function showTour() {
  let i = 0;
  const art = h('span', { class: 'tour-art' }), title = h('h2', { class: 'tour-title' }), text = h('p', { class: 'muted' });
  const dots = h('div', { class: 'tour-dots', 'aria-hidden': 'true' }, TOUR.map(() => h('span', {})));
  const next = h('button', { class: 'btn gold' });
  const draw = () => {
    const [ic, t, x] = TOUR[i];
    art.replaceChildren(icon(ic, 'ico'));
    title.textContent = t; text.textContent = x;
    [...dots.children].forEach((d, n) => d.classList.toggle('on', n === i));
    next.textContent = i === TOUR.length - 1 ? 'Start using OY!' : 'Next';
  };
  const done = () => { try { localStorage.setItem('oy.toured', '1'); } catch {} };
  const close = modal('', h('div', { class: 'tour', 'aria-live': 'polite' }, art, title, text, dots), (c) => [
    h('button', { class: 'btn ghost', onclick: () => { done(); c(); } }, 'Skip'), next]);
  next.onclick = () => { if (i < TOUR.length - 1) { i++; draw(); } else { done(); close(); } };
  draw();
}

// ---------- Large titles (iOS style): the title shrinks into the bar as you scroll ----------
function largeTitle(text, ic) {
  return h('h1', { class: 'large-title' }, ic ? (BOLD[ic] ? catIcon(ic, 'ico lt-ico') : icon(ic, 'ico lt-ico')) : null, h('span', {}, text));
}
addEventListener('scroll', () => document.body.classList.toggle('title-up', scrollY > 40), { passive: true });

// ---------- Import passwords from a CSV export ----------
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
function csvToLogins(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const head = rows[0].map((c) => c.trim().toLowerCase());
  const col = (...names) => head.findIndex((c) => names.includes(c));
  const ci = { title: col('title', 'name'), url: col('url', 'login_uri', 'website', 'web site', 'login url'), user: col('username', 'login_username', 'user name', 'login', 'email'),
    pw: col('password', 'login_password'), notes: col('notes', 'note', 'extra', 'comments'), type: col('type'),
    otp: col('otpauth', 'login_totp', 'totp', 'otp', 'one-time password'), fav: col('favorite', 'favourite') };
  if (ci.pw < 0) return null;
  const out = [];
  for (const r of rows.slice(1)) {
    const g = (i) => (i >= 0 ? String(r[i] || '').trim() : '');
    if (ci.type >= 0 && /^note$/i.test(g(ci.type)) && g(ci.title)) {     // Bitwarden secure note
      out.push({ id: uid(), type: 'note', title: g(ci.title), fav: g(ci.fav) === '1', fields: { notes: r[ci.notes] || '' }, files: [], updated: Date.now(), created: Date.now() });
      continue;
    }
    if (ci.type >= 0 && r[ci.type] && !/login/i.test(r[ci.type])) continue;   // Bitwarden: skip cards, identities
    const pw = ci.pw >= 0 ? String(r[ci.pw] || '') : '';
    const user = g(ci.user), url = g(ci.url);
    if (!pw && !user) continue;
    let title = g(ci.title);
    if (!title) { try { title = new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, ''); } catch { title = user || 'Login'; } }
    const fields = {};
    if (url) fields.url = url; if (user) fields.username = user; if (pw) fields.password = pw; if (g(ci.notes)) fields.notes = r[ci.notes];
    const it = { id: uid(), type: 'login', title, fav: /^(1|true|yes)$/i.test(g(ci.fav)), fields, files: [], updated: Date.now(), created: Date.now() };
    if (pw) { it.pwAt = Date.now(); it.pwGuess = true; }
    if (g(ci.otp)) { fields.otp = g(ci.otp); it.fieldList = [...typeDef('login').fields.slice(0, 3), ['otp', 'One-time code key', 'secret'], typeDef('login').fields[3]]; }
    out.push(it);
  }
  return out;
}
async function importCsv() {
  const f = await new Promise((res) => {
    const inp = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', style: 'display:none', onchange: () => { res(inp.files[0]); inp.remove(); } });
    document.body.append(inp); inp.click();
  });
  if (!f) return;
  const found = csvToLogins(await f.text());
  if (found === null) return toast('That file has no Password column. Export a CSV from your old password app first.', 'err');
  const key = (it) => [it.title.toLowerCase(), (it.fields.username || '').toLowerCase(), (it.fields.url || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')].join('|');
  const have = new Set(state.data.items.filter((it) => it.type === 'login').map(key));
  const fresh = found.filter((it) => it.type !== 'login' || (!have.has(key(it)) && have.add(key(it))));
  if (!fresh.length) return toast(found.length ? 'Everything in that file is already in your vault' : 'No logins found in that file');
  const ok = await confirmBox(`Import ${fresh.length} login${fresh.length > 1 ? 's' : ''}?`,
    `${found.length - fresh.length ? `${found.length - fresh.length} already in your vault will be skipped. ` : ''}They go into Logins. Afterwards, delete the CSV file — it isn’t encrypted.`, 'Import');
  if (!ok) return;
  state.data.items.push(...fresh);
  await withBusy('Encrypting…', save);
  go('category', { category: 'login' });
  toast(`${fresh.length} item${fresh.length > 1 ? 's' : ''} imported`);
  checkImportedLeaks(fresh);
}

// ---------- 6. Renewal reminders in the phone's Calendar (.ics) ----------
function calendarReminders(items) {
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const esc = (t) => String(t).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const now = new Date();
  const ev = items.map((it) => {
    const rn = nextRenewal(it);
    if (rn && !expiryOf(it)) {                    // a subscription: a reminder 2 days before each payment
      const day = new Date(rn.getFullYear(), rn.getMonth(), rn.getDate() - 2);
      const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
      const rule = { week: 'FREQ=WEEKLY', fortnight: 'FREQ=WEEKLY;INTERVAL=2', month: 'FREQ=MONTHLY', quarter: 'FREQ=MONTHLY;INTERVAL=3', year: 'FREQ=YEARLY' }[it.sub.every] || 'FREQ=MONTHLY';
      return ['BEGIN:VEVENT', `UID:oy-sub-${it.id}@oy`, `DTSTAMP:${ymd(now)}T000000Z`,
        `DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(next)}`, `RRULE:${rule}`,
        `SUMMARY:${esc(`${it.title} payment in 2 days`)}`, `DESCRIPTION:${esc(`${money(it.sub.cost)} ${(SUB_EVERY[it.sub.every] || SUB_EVERY.month)[0].toLowerCase()}. (Reminder from OY!)`)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${it.title} payment soon`)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'].join('\r\n');
    }
    const e = expiryOf(it);
    if (!e) return null;
    let day = new Date(e.date.getFullYear(), e.date.getMonth(), e.date.getDate() - 30);
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (day < tomorrow) day = tomorrow;
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    const exp = e.date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    return ['BEGIN:VEVENT', `UID:oy-${it.id}-${ymd(e.date)}@oy`, `DTSTAMP:${ymd(now)}T000000Z`,
      `DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(next)}`,
      `SUMMARY:${esc(`Renew ${it.title}`)}`, `DESCRIPTION:${esc(`${typeDef(it.type).one[0].toUpperCase() + typeDef(it.type).one.slice(1)} expires ${exp}. (Reminder from OY!)`)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`Renew ${it.title}`)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  }).filter(Boolean);
  if (!ev.length) return toast('No expiry dates to remind you about', 'err');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OY//Only You//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
  if (PREVIEW) return toast('Calendar reminders work in the real app');
  download(ev.length === 1 ? `${items[0].title} reminder.ics` : 'OY reminders.ics', ics, 'text/calendar');
  toast(ev.length === 1 ? 'Opening Calendar — tap Add' : `Opening Calendar — ${ev.length} reminders`);
}

// ---------- 8. Emergency kit ----------
VIEWS.kit = () => {
  const rk = state.kitKey;
  const who = isDrive() ? state.account.email : 'this device';
  const link = location.origin + location.pathname.replace(/index\.html$/, '');
  const sheet = rk && h('div', { class: 'kit-sheet' },
    h('div', { class: 'kit-head' }, logoMark(), h('div', {}, h('p', { class: 'kit-title' }, 'Emergency kit'), h('p', { class: 'kit-sub' }, `Made ${new Date().toLocaleDateString('en-AU')}${state.data.prefs.name ? ` for ${state.data.prefs.name}` : ''}`))),
    h('p', {}, 'If something happens to me, or I forget my master password, this sheet gets you into my OY! vault.'),
    h('ol', { class: 'kit-steps' },
      h('li', {}, 'On a phone or computer, open ', h('b', {}, link)),
      h('li', {}, isDrive() ? ['Tap ', h('b', {}, 'Sign in with Google'), ' and use ', h('b', {}, who)] : 'Open OY! on my phone'),
      h('li', {}, 'On the lock screen tap ', h('b', {}, 'Forgot master password?')),
      h('li', {}, 'Type the recovery key below, then choose a new master password')),
    h('div', { class: 'kit-key-label' }, 'Recovery key'),
    h('div', { class: 'rk kit-key' }, rk),
    h('p', { class: 'kit-note' }, 'Keep this sheet somewhere safe and private — with your will, or in a home safe. Anyone with it and access to the Google account can open the vault.'));
  return h('div', { class: 'screen' },
    topBar('Emergency kit', iconBtn('back', 'Back', () => { state.kitKey = null; go('settings'); }), null),
    h('div', { class: 'content' },
      !rk && h('div', { class: 'stack' },
        h('p', {}, 'A one-page sheet for your family: how to open your vault, with your recovery key.'),
        h('p', { class: 'muted small' }, 'Making a kit creates a new recovery key. Your old recovery key stops working, so this sheet becomes the one to keep.'),
        h('button', { class: 'btn gold big', onclick: async () => {
          if (!(await confirmBox('Make a new emergency kit?', 'Your current recovery key will stop working. The new one will be on the kit.', 'Make kit'))) return;
          state.kitKey = await withBusy('Creating…', async () => { const k = await C.rotateRecoveryKey(state.file, state.session); await persistKeysOnly(); return k; });
          render();
        } }, 'Make my emergency kit')),
      sheet,
      rk && h('div', { class: 'row kit-actions' },
        !PREVIEW && h('button', { class: 'btn gold', onclick: () => window.print() }, 'Print or save as PDF'),
        h('button', { class: 'btn outline', onclick: () => copy(rk, 'Recovery key copied') }, 'Copy key'))));
};

function findItem(id) { return state.data.items.find((i) => i.id === id); }

// ---------- Travel mode: chosen folders disappear from OY! until it's turned off ----------
// Hidden items stay in the encrypted vault (save() writes them back), but are kept out of every
// screen, search, count and health score while travel mode is on, on every device.
function travelHide() { const t = state.data && state.data.prefs.travel; return t && t.on ? new Set(t.hide || []) : new Set(); }
function travelOn() { return travelHide().size > 0; }
function travelFilter(keys) { const hide = travelHide(); return hide.size ? keys.filter((k) => !hide.has(k)) : keys; }
function travelSplit() {
  state.hidden = { items: [], bin: [] };
  const hide = travelHide();
  if (!hide.size) return;
  state.hidden.items = state.data.items.filter((it) => hide.has(it.type));
  state.data.items = state.data.items.filter((it) => !hide.has(it.type));
  state.hidden.bin = (state.data.bin || []).filter((b) => hide.has(b.item.type));
  state.data.bin = (state.data.bin || []).filter((b) => !hide.has(b.item.type));
}
function travelMerge() {
  const hd = state.hidden;
  if (hd) { state.data.items.push(...hd.items); state.data.bin = [...(state.data.bin || []), ...hd.bin]; }
  state.hidden = { items: [], bin: [] };
}
// The whole vault, including anything travel mode is hiding: this is what gets encrypted and saved
function fullData() {
  const hd = state.hidden;
  if (!hd || (!hd.items.length && !hd.bin.length)) return state.data;
  return { ...state.data, items: [...state.data.items, ...hd.items], bin: [...(state.data.bin || []), ...hd.bin] };
}
const TRAVEL_SUGGEST = (k) => ['bank', 'card', 'taxid'].includes(k) || isWalletCat(k);
function travelPicker(then) {
  const prefs = state.data.prefs;
  const chosen = new Set((prefs.travel && prefs.travel.hide) || allFolderKeys().filter(TRAVEL_SUGGEST));
  const count = (k) => state.data.items.filter((it) => it.type === k).length;
  const rows = allFolderKeys().map((k) => {
    const box = h('input', { type: 'checkbox', checked: chosen.has(k), onchange: (e) => { e.target.checked ? chosen.add(k) : chosen.delete(k); } });
    return h('label', { class: 'pick-row' }, catIcon(tileIcon(k), 'ico more-ico'), h('span', { class: 'more-label' }, typeDef(k).label),
      h('span', { class: 'more-count' }, count(k) || ''), box);
  });
  modal('Hide while travelling', h('div', { class: 'pick-list' }, rows), (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: async () => {
      prefs.travel = { ...(prefs.travel || {}), on: false, hide: allFolderKeys().filter((k) => chosen.has(k)) };
      close(); await save(); render(); if (then) then();
    } }, 'Save')
  ]);
}
async function travelTurnOn() {
  const t = state.data.prefs.travel;
  if (!t || !(t.hide || []).length) return travelPicker(travelTurnOn);
  const names = t.hide.map((k) => typeDef(k).label);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  if (!(await confirmBox('Turn on travel mode?', `${list} will disappear from OY! on all your devices until you turn travel mode off with your master password.`, 'Turn on'))) return;
  t.on = true;
  travelSplit();
  await save(); render(); toast('Travel mode on');
}
function travelTurnOff() {
  const pw = passwordInput({ placeholder: 'Master password', autocomplete: 'current-password' });
  modal('Turn off travel mode', h('div', { class: 'stack' }, pw.el), (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: async () => {
      try { await withBusy('Checking…', () => C.unlockWithPassword(state.file, pw.input.value)); }
      catch { return toast('That password is not right', 'err'); }
      close();
      travelMerge();
      state.data.prefs.travel.on = false;
      await save(); render(); toast('Travel mode off — everything is back');
    } }, 'Turn off')
  ]);
}

// ---------- Leaked password checks (Have I Been Pwned, k-anonymity) ----------
const BREACH_EVERY = 7 * 86400000;
function leakToast(list) {
  let t = document.querySelector('.toast');
  if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
  t.replaceChildren(h('span', {}, list.length === 1 ? `${list[0].title}: password found in a data leak` : `${list.length} passwords found in data leaks`),
    h('button', { class: 'toast-undo', onclick: () => { t.classList.remove('show'); go('category', { category: 'health', healthCat: null, healthTab: 'leaked', from: null }); } }, 'Show'));
  t.className = 'toast show has-undo err';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 7000);
}
// Once a week after unlocking, quietly in the background
async function autoBreachCheck() {
  if (!state.data || PREVIEW || !navigator.onLine || state.data.prefs.autoBreach === false) return;
  if (state.data.prefs.breachAt && Date.now() - state.data.prefs.breachAt < BREACH_EVERY) return;
  const before = new Set(state.data.items.filter(leaked).map((it) => it.id));
  try { await checkBreaches(null, { quiet: true }); } catch { return; }
  if (!state.data) return;
  const fresh = state.data.items.filter((it) => leaked(it) && !before.has(it.id));
  await save();
  if (fresh.length) { leakToast(fresh); if (['vault', 'category'].includes(state.screen) && !document.querySelector('.overlay')) render(); }
}
async function checkImportedLeaks(list) {
  if (PREVIEW || !navigator.onLine || state.data.prefs.autoBreach === false) return;
  const logins = list.filter((it) => passwordKey(it));
  if (!logins.length) return;
  try { await checkBreaches(logins, { quiet: true }); } catch { return; }
  if (!state.data) return;
  await save();
  const bad = logins.filter((it) => findItem(it.id) && leaked(it));
  if (bad.length) { leakToast(bad); if (state.screen === 'category' && !document.querySelector('.overlay')) render(); }
}
// Straight after a new or changed password is saved
async function checkOneLeak(item) {
  if (!state.data || PREVIEW || !navigator.onLine || state.data.prefs.autoBreach === false) return;
  try { await checkBreaches([item], { quiet: true }); } catch { return; }
  if (!state.data || !findItem(item.id)) return;
  await save();
  if (leaked(item)) {
    leakToast([item]);
    if (state.screen === 'item' && state.itemId === item.id && !document.querySelector('.overlay')) render();
  }
}
function leakBanner(it) {
  if (!leaked(it)) return null;
  const url = it.fields.url;
  return h('div', { class: 'leak-banner', role: 'alert' }, icon('shield', 'ico'),
    h('span', {}, h('b', {}, 'Found in a data leak'),
      h('span', {}, `This password appears in ${it.pwned.n.toLocaleString()} leak${it.pwned.n === 1 ? '' : 's'}. Change it on the website, then tap Edit to save the new one.`)),
    url && h('a', { class: 'mini', href: /^https?:\/\//i.test(url) ? url : `https://${url}`, target: '_blank', rel: 'noopener noreferrer' }, 'Open site'));
}

// ---------- Expiry alerts: shown when you open OY! a month, a week and on the day an ID runs out ----------
const ALERT_TYPES = ['passport', 'licence', 'medicare', 'document'];
function dueAlerts() {
  const seen = state.data.prefs.alerted || {};
  return state.data.items.filter((it) => ALERT_TYPES.includes(it.type)).map((it) => {
    const e = expiryOf(it);
    if (!e) return null;
    const stage = e.days < 0 ? 'expired' : e.days <= 7 ? 'week' : e.days <= 31 ? 'month' : null;
    if (!stage || (stage === 'expired' && e.days < -60)) return null;      // long-expired IDs don't keep nagging
    const key = `${stage}|${e.date.getFullYear()}-${e.date.getMonth() + 1}-${e.date.getDate()}`;
    return seen[it.id] === key ? null : { it, e, key };
  }).filter(Boolean).sort((a, b) => a.e.days - b.e.days);
}
function showExpiryAlerts() {
  if (!state.data || state.data.prefs.expiryAlerts === false) return;
  const due = dueAlerts();
  if (!due.length) return;
  const mark = async () => {
    state.data.prefs.alerted = { ...(state.data.prefs.alerted || {}), ...Object.fromEntries(due.map((x) => [x.it.id, x.key])) };
    await save();
  };
  const when = (e) => e.days < 0 ? `Expired ${Math.abs(e.days)} day${Math.abs(e.days) === 1 ? '' : 's'} ago`
    : e.days === 0 ? 'Expires today' : `Expires in ${e.days} day${e.days === 1 ? '' : 's'}`;
  const rows = due.map(({ it, e }) => h('button', { class: 'alert-row', onclick: async () => { close(); await mark(); go('item', { itemId: it.id, from: null }); } },
    catIcon(typeIcon(it.type), 'ico more-ico'),
    h('span', { class: 'alert-text' }, h('b', {}, it.title), h('span', {}, `${when(e)} · ${e.date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`)),
    h('span', { class: `tag tag-${e.status}` }, e.status === 'expired' ? 'Expired' : `${e.days}d`)));
  const close = modal(due.some((x) => x.e.days < 0) ? 'Time to renew' : 'Renew soon', h('div', { class: 'alert-list' }, rows), (c) => [
    h('button', { class: 'btn ghost', onclick: async () => { c(); await mark(); } }, 'OK'),
    h('button', { class: 'btn gold', onclick: async () => { c(); await mark(); calendarReminders(due.map((x) => x.it)); } }, 'Remind me in Calendar')
  ]);
}

// ---------- Import from another password app ----------
const IMPORT_FROM = {
  apple: ['Apple Passwords', ['On a Mac, open the Passwords app.', 'Choose File → Export All Passwords to File.', 'Save the file, then choose it here.']],
  chrome: ['Chrome', ['On a computer, open Chrome’s Google Password Manager.', 'Go to Settings → Export passwords → Download file.', 'Choose the file here.']],
  bitwarden: ['Bitwarden', ['In Bitwarden, open Tools (or Settings) → Export vault.', 'Pick the .csv format and export.', 'Choose the file here.']],
  other: ['Another app', ['Export a CSV file from your old password app.', 'It needs at least a Password column.', 'Choose the file here.']]
};
function importSheet() {
  let pick = 'apple';
  const steps = h('ol', { class: 'import-steps' });
  const tabs = h('div', { class: 'seg seg-sm import-tabs', role: 'radiogroup', 'aria-label': 'Import from' });
  const draw = () => {
    tabs.replaceChildren(...Object.entries(IMPORT_FROM).map(([k, [label]]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(pick === k),
      class: `seg-opt ${pick === k ? 'on' : ''}`, onclick: () => { pick = k; draw(); } }, label.replace('Apple Passwords', 'Apple').replace('Another app', 'Other'))));
    steps.replaceChildren(...IMPORT_FROM[pick][1].map((t) => h('li', {}, t)));
  };
  draw();
  modal('Import passwords', h('div', { class: 'stack' }, tabs, steps), (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: () => { close(); importCsv(); } }, 'Choose CSV file')
  ]);
}

// ---------- Wi‑Fi: a tile in the folder, a card with a join QR code when opened ----------
function wifiSecurity(it) {
  const s = String(it.fields.security || '').toLowerCase();
  if (/none|open|^no$|nopass/.test(s)) return 'nopass';
  if (/wep/.test(s)) return 'WEP';
  return it.fields.password ? 'WPA' : 'nopass';
}
// The standard Wi‑Fi QR text that iPhone and Android cameras understand
function wifiQrText(it) {
  const esc = (v) => String(v || '').replace(/([\;,:"])/g, '\\$1');
  const t = wifiSecurity(it);
  return `WIFI:T:${t};S:${esc(it.fields.ssid || it.title)};${t === 'nopass' ? '' : `P:${esc(it.fields.password)};`};`;
}
function qrSvg(text) {
  QR.stringToBytes = QR.stringToBytesFuncs['UTF-8'];
  const q = QR(0, 'M');
  q.addData(text, 'Byte'); q.make();
  const n = q.getModuleCount(), pad = 4, size = n + pad * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + pad} ${r + pad}h1v1h-1z`;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', `0 0 ${size} ${size}`); s.setAttribute('class', 'qr-svg'); s.setAttribute('shape-rendering', 'crispEdges');
  s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'QR code to join this Wi‑Fi');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', size); bg.setAttribute('height', size); bg.setAttribute('fill', '#fff');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d); p.setAttribute('fill', '#0b1220');
  s.append(bg, p);
  return s;
}
const WIFI_WAVES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 9.4a14 14 0 0 1 19 0M5.6 12.7a9.4 9.4 0 0 1 12.8 0M8.7 16a4.8 4.8 0 0 1 6.6 0"/><circle cx="12" cy="19.2" r="1.1" fill="currentColor" stroke="none"/></svg>';
const SEC_NAME = { WPA: 'WPA/WPA2', WEP: 'WEP', nopass: 'Open network' };
function wifiTile(it, onclick) {
  const ssid = it.fields.ssid || it.title;
  return h('button', { class: 'lic-card wifi-tile', onclick, 'aria-label': `${it.title}, network ${ssid} — open` },
    h('span', { class: 'lic-card-top' },
      h('span', { class: 'wifi-id' }, svgEl(WIFI_WAVES, 'wifi-waves'), h('span', { class: 'lic-card-title' }, it.title)),
      h('span', { class: 'lic-badges' }, h('span', { class: 'lic-state' }, wifiSecurity(it) === 'nopass' ? 'OPEN' : wifiSecurity(it)))),
    h('span', { class: 'wifi-net' }, h('small', {}, 'NETWORK'), ssid),
    h('span', { class: 'wifi-hint' }, svgEl('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 3h7v7H3zM5 5v3h3V5zM14 3h7v7h-7zM16 5v3h3V5zM3 14h7v7H3zM5 16v3h3v-3zM14 14h3v3h-3zM18 18h3v3h-3zM18 14h3v2h-3zM14 18h2v3h-2z"/></svg>', 'wifi-qr-ico'), 'Tap for the join QR code'),
    h('span', { class: 'lic-band', 'aria-hidden': 'true' }));
}
function wifiPage(it) {
  const f = it.fields, ssid = f.ssid || it.title, sec = wifiSecurity(it);
  const pw = String(f.password || '');
  const pwEl = h('span', { class: 'wifi-pw' }, pw ? '•'.repeat(Math.min(pw.length, 14)) : 'No password');
  let shown = false;
  const showBtn = pw && h('button', { class: 'mini', onclick: () => { shown = !shown; pwEl.replaceChildren(shown ? colourPw(pw) : '•'.repeat(Math.min(pw.length, 14))); showBtn.textContent = shown ? 'Hide' : 'Show'; } }, 'Show');
  let qrShown = false;
  const qrBox = h('button', { class: 'wifi-qr hidden-qr', 'aria-label': 'Show the QR code', onclick: () => {
    if (qrShown) return;
    qrShown = true; qrBox.classList.remove('hidden-qr'); qrBox.querySelector('.qr-cover')?.remove(); qrBox.removeAttribute('aria-label');
  } }, qrSvg(wifiQrText(it)), h('span', { class: 'qr-cover' }, h('b', {}, 'Show QR code'), h('span', {}, 'Guests scan it with their camera to join')));
  return h('div', { class: 'wifi-wrap' },
    h('div', { class: 'wifi-face' },
      h('span', { class: 'wifi-face-top' }, svgEl(WIFI_WAVES, 'wifi-waves'), h('span', { class: 'wl-tag' }, 'WI‑FI'), h('span', { class: 'lic-state' }, SEC_NAME[sec])),
      h('span', { class: 'wifi-net big' }, h('small', {}, 'NETWORK'), ssid),
      h('span', { class: 'wifi-pw-row' }, h('small', {}, 'PASSWORD'), h('span', { class: 'lic-num' }, pwEl, showBtn))),
    qrBox,
    h('div', { class: 'face-btns' },
      pw && h('button', { class: 'mini', onclick: () => copy(pw, 'Wi‑Fi password copied') }, 'Copy password'),
      h('button', { class: 'mini', onclick: () => copy(ssid, 'Network name copied') }, 'Copy name')));
}

// ---------- Logins: a grid of site logos with a health dot on each ----------
function loginView() { return (state.data && state.data.prefs.loginView) || 'grid'; }
function loginGrid(rows) {
  return h('div', { class: 'login-grid' }, rows.map((it) => {
    const hl = health(it);
    let timer = null, long = false;
    const pk = passwordKey(it), pw = pk && it.fields[pk];
    return h('button', { class: 'login-tile', 'aria-label': `${it.title}${hl ? `, password ${hl.label}` : ''} — open`,
      onclick: () => { if (long) { long = false; return; } go('item', { itemId: it.id, from: null }); },
      onpointerdown: () => { long = false; clearTimeout(timer); if (pw) timer = setTimeout(() => { long = true; buzz(10); copy(pw, `${it.title} password copied`); }, 550); },
      onpointerup: () => clearTimeout(timer), onpointerleave: () => clearTimeout(timer), onpointercancel: () => clearTimeout(timer),
      oncontextmenu: (e) => e.preventDefault() },
      h('span', { class: 'login-logo' }, logoEl(it, avatar(it), 'site-logo grid-logo'),
        hl && h('span', { class: `login-dot dot-${hl.level}`, title: `${hl.label}: ${hl.note}` })),
      h('span', { class: 'login-name' }, it.title, it.fav ? h('span', { class: 'star' }, ' ★') : null),
      h('span', { class: 'login-user' }, it.fields.username || ''));
  }));
}

// ---------- Letter badges ----------
const AVATAR_HUES = [12, 32, 48, 140, 168, 190, 205, 222, 262, 292, 330, 350];
function hashStr(str) { let x = 0; for (const ch of String(str)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; }
function avatar(it) {
  const letter = (String(it.title).trim().match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase();
  const hue = AVATAR_HUES[hashStr(it.title.toLowerCase()) % AVATAR_HUES.length];
  return h('span', { class: 'avatar', 'aria-hidden': 'true', style: `--h:${hue}` }, letter);
}

// ---------- Expiry ----------
const EXPIRY_FIELDS = { card: 'expiry', passport: 'expiry', licence: 'expiry', medicare: 'validTo', document: 'expiry' };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** Read the dates people actually type: 14/06/2033, 2033-06-14, 08/29, 11/2030, Mar 2031. Returns the last valid day. */
function parseExpiry(v) {
  if (!v) return null;
  const s = String(v).trim().toLowerCase();
  let m;
  const endOfMonth = (y, mo) => new Date(y, mo, 0, 23, 59);
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) return new Date(+m[1], +m[2] - 1, +m[3], 23, 59);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return new Date(y, +m[2] - 1, +m[1], 23, 59); }
  if ((m = s.match(/^(\d{1,2})\s*[-/.]\s*(\d{2}|\d{4})$/))) { const y = +m[2] < 100 ? 2000 + +m[2] : +m[2]; if (+m[1] >= 1 && +m[1] <= 12) return endOfMonth(y, +m[1]); }
  if ((m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{4})$/)) && MONTHS[m[1]]) return endOfMonth(+m[2], MONTHS[m[1]]);
  if ((m = s.match(/^(\d{1,2})\s*[-/. ]\s*([a-z]{3})[a-z]*\.?\s*[-/. ]\s*(\d{4})$/)) && MONTHS[m[2]]) return new Date(+m[3], MONTHS[m[2]] - 1, +m[1], 23, 59);
  return null;
}
function expiryOf(it) {
  const key = EXPIRY_FIELDS[it.type] || (it.fields.expiry ? 'expiry' : null);
  const d = key && parseExpiry(it.fields[key]);
  if (!d || isNaN(d)) return null;
  const days = Math.ceil((d - Date.now()) / 86400000);
  const status = days < 0 ? 'expired' : days <= 90 ? 'soon' : 'ok';
  return { date: d, days, status };
}
function expiryTag(it, long = false) {
  const e = expiryOf(it);
  if (!e || e.status === 'ok') return null;
  const text = e.status === 'expired'
    ? (long ? `Expired ${Math.abs(e.days)} day${Math.abs(e.days) === 1 ? '' : 's'} ago` : 'Expired')
    : e.days === 0 ? 'Expires today' : long ? `Expires in ${e.days} day${e.days === 1 ? '' : 's'}` : `${e.days}d left`;
  return h('span', { class: `tag tag-${e.status}` }, text);
}
function expiringItems() {
  return state.data.items.map((it) => ({ it, e: expiryOf(it) })).filter((x) => x.e && x.e.status !== 'ok')
    .sort((a, b) => a.e.days - b.e.days).map((x) => x.it);
}

// ---------- Password health ----------
function passwordKey(it) {
  const f = itemFields(it).find(([k, label, kind = '']) => kind.includes('secret') && (k === 'password' || /password/i.test(label)));
  return f ? f[0] : null;
}
function leaked(it) {
  const key = passwordKey(it), pw = key && it.fields[key];
  return !!(pw && it.pwned && it.pwned.n > 0 && it.pwned.len === pw.length && it.pwned.tail === pw.slice(-1));
}
function health(it) {
  const key = passwordKey(it);
  const pw = key && it.fields[key];
  if (!pw || it.type === 'rewards') return null;
  if (leaked(it)) return { level: 'bad', label: 'Leaked', note: `Seen in ${it.pwned.n.toLocaleString()} data breach${it.pwned.n === 1 ? '' : 'es'} — change it` };
  const reused = state.data.items.some((o) => o !== it && passwordKey(o) && o.fields[passwordKey(o)] === pw);
  const s = C.strength(pw);
  if (reused) return { level: 'bad', label: 'Reused', note: 'This password is used somewhere else too' };
  if (s <= 1) return { level: 'bad', label: 'Weak', note: 'Easy to guess — generate a new one' };
  if (s === 2) return { level: 'mid', label: 'Okay', note: 'Could be stronger' };
  const age = pwAgeDays(it);
  if (age !== null && age > (importantLogin(it) ? 365 : 3 * 365)) return { level: 'mid', label: 'Old', note: `Not changed for ${agoText(it.pwAt).replace(' ago', '')} — time for a new one` };
  return { level: 'good', label: 'Strong', note: 'Hard to guess' };
}
// Banks, email and government logins matter most, so they are flagged as old sooner
function importantLogin(it) {
  if (['bank', 'email'].includes(it.type)) return true;
  const d = siteDomain(it) || '';
  return !!bankDomain(it.title) || /(\.gov\.au|mail\.google\.com|icloud\.com|apple\.com|outlook\.com|paypal\.com)$/.test(d);
}
function pwAgeDays(it) { return it.pwAt ? Math.floor((Date.now() - it.pwAt) / 86400000) : null; }
function agoText(ts) {
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days < 1) return 'today';
  if (days < 2) return 'yesterday';
  if (days < 31) return `${days} days ago`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  const years = Math.floor(days / 365.25);
  return years === 1 ? (months >= 18 ? 'over a year ago' : 'a year ago') : `${years} years ago`;
}
function healthRing(it, withLabel = false) {
  const hl = health(it);
  if (!hl) return null;
  const pct = hl.level === 'good' ? 100 : hl.level === 'mid' ? 60 : 25;
  return h('span', { class: `health health-${hl.level}`, title: `${hl.label}: ${hl.note}`, 'aria-label': `Password ${hl.label}` },
    h('span', { class: 'ring', style: `--p:${pct}` }), withLabel ? h('span', { class: 'health-label' }, hl.label) : null);
}

// ---------- Card face & ID card ----------
function cardNetwork(num) {
  const n = String(num || '').replace(/\D/g, '');
  if (/^4/.test(n)) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(n)) return 'Mastercard';
  if (/^3[47]/.test(n)) return 'AMEX';
  if (/^62/.test(n)) return 'UnionPay';
  return '';
}
function chip() {
  const s = document.createElement('span');
  s.className = 'chip-art';
  s.innerHTML = '<svg viewBox="0 0 40 30" aria-hidden="true"><rect x="1" y="1" width="38" height="28" rx="6" fill="url(#oyChip)"/><path d="M1 11h11v8H1M39 11H28v8h11M14 1v8c0 2 1 3 3 3h6c2 0 3-1 3-3V1M14 29v-8c0-2 1-3 3-3h6c2 0 3 1 3 3v8" fill="none" stroke="#7a5c18" stroke-width="1.2" opacity=".6"/></svg>';
  return s;
}
// Card colours by bank (just colours — no bank logos are drawn)
const BANK_LOOK = {
  'commbank.com.au': ['#FFCC00', '#E0A800', '#111'], 'nab.com.au': ['#1D1D1D', '#3A0A0A', '#fff'], 'anz.com.au': ['#007DBA', '#004165', '#fff'],
  'westpac.com.au': ['#D5002B', '#7A0019', '#fff'], 'ing.com.au': ['#FF6200', '#C24A00', '#fff'], 'macquarie.com.au': ['#2B2B2B', '#0B0B0B', '#fff'],
  'stgeorge.com.au': ['#E2001A', '#8E0010', '#fff'], 'bendigobank.com.au': ['#8A1538', '#4E0B1F', '#fff'], 'ubank.com.au': ['#3C3CFF', '#1B1B8C', '#fff'],
  'up.com.au': ['#FF7A64', '#2A2A4A', '#fff'], 'greatsouthernbank.com.au': ['#00857C', '#004D48', '#fff'], 'bankwest.com.au': ['#FFD100', '#1C1C1C', '#111'],
  'suncorp.com.au': ['#00A59B', '#005E58', '#fff'], 'americanexpress.com': ['#2E77BB', '#163E69', '#fff'], 'hsbc.com.au': ['#DB0011', '#5A0007', '#fff'],
  'bankofmelbourne.com.au': ['#5A2D82', '#2E1745', '#fff'], 'boq.com.au': ['#00467F', '#00284A', '#fff'], 'citibank.com.au': ['#056DAE', '#003B65', '#fff'],
  'latitudefinancial.com.au': ['#0046AA', '#001E4D', '#fff'], 'revolut.com': ['#191C1F', '#3D4148', '#fff'], 'wise.com': ['#9FE870', '#163300', '#163300']
};
const BANK_NAME = { 'commbank.com.au': 'CommBank', 'nab.com.au': 'NAB', 'anz.com.au': 'ANZ', 'westpac.com.au': 'Westpac', 'ing.com.au': 'ING',
  'macquarie.com.au': 'Macquarie', 'stgeorge.com.au': 'St.George', 'bendigobank.com.au': 'Bendigo', 'ubank.com.au': 'ubank', 'up.com.au': 'Up',
  'greatsouthernbank.com.au': 'Great Southern Bank', 'bankwest.com.au': 'Bankwest', 'suncorp.com.au': 'Suncorp', 'americanexpress.com': 'American Express',
  'hsbc.com.au': 'HSBC', 'bankofmelbourne.com.au': 'Bank of Melbourne', 'boq.com.au': 'BOQ', 'citibank.com.au': 'Citi', 'latitudefinancial.com.au': 'Latitude',
  'revolut.com': 'Revolut', 'wise.com': 'Wise' };
function contactless() {
  const s = document.createElement('span');
  s.className = 'cf-wave';
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 7.5c1.2 1.3 1.8 2.8 1.8 4.5S9.2 15.2 8 16.5"/><path d="M11.5 5c1.9 2 2.8 4.4 2.8 7s-.9 5-2.8 7"/><path d="M15 2.8c2.5 2.6 3.8 5.7 3.8 9.2s-1.3 6.6-3.8 9.2"/></svg>';
  return s;
}
function cardFace(it) {
  ensureIconDefs();
  const f = it.fields;
  const digits = String(f.number || '').replace(/\D/g, '');
  const last4 = digits.slice(-4) || '••••';
  const net = cardNetwork(digits);
  const bank = bankDomain([it.title, f.notes, f.holder].filter(Boolean).join(' '));
  const look = BANK_LOOK[bank];
  const hue = AVATAR_HUES[hashStr(it.title.toLowerCase()) % AVATAR_HUES.length];
  const style = look ? `--c1:${look[0]};--c2:${look[1]};--ink:${look[2]}` : `--h:${hue}`;
  const masked = digits.length === 15 ? `•••• •••••• •${last4}` : `•••• •••• •••• ${last4}`;
  const full = digits.length === 15 ? digits.replace(/^(\d{4})(\d{6})(\d{5})$/, '$1 $2 $3') : digits.replace(/(.{4})/g, '$1 ').trim();
  const numEl = h('span', { class: 'cf-number' }, masked);
  const cvvEl = h('span', { class: 'cf-cvv-val' }, f.cvv ? '•••' : '—');
  let shown = false, flipped = false;
  const front = h('div', { class: 'cf-side cf-front' },
    h('span', { class: 'cf-top' }, h('span', { class: 'cf-name' }, BANK_NAME[bank] || it.title), contactless()),
    chip(), numEl,
    h('span', { class: 'cf-bottom' },
      h('span', { class: 'cf-holder' }, h('span', { class: 'cf-cap' }, 'Card holder'), f.holder || '—'),
      h('span', { class: 'cf-exp' }, h('span', { class: 'cf-cap' }, 'Expires'), f.expiry || '—'),
      net && h('span', { class: `cf-net net-${net.toLowerCase()}` }, net === 'Mastercard' ? 'mastercard' : net)));
  const back = h('div', { class: 'cf-side cf-back', 'aria-hidden': 'true' },
    h('span', { class: 'cf-stripe' }),
    h('span', { class: 'cf-sig' }, h('span', { class: 'cf-sig-lines' }), h('span', { class: 'cf-cvv' }, h('span', { class: 'cf-cap' }, 'CVV'), cvvEl)),
    h('span', { class: 'cf-back-note' }, it.title));
  const card = h('div', { class: `card-face ${look ? 'branded' : ''}`, style, role: 'button', tabindex: '0', 'aria-label': `${it.title} card — tap to turn it over` });
  card.append(h('div', { class: 'cf-inner' }, front, back));
  const flip = () => {
    flipped = !flipped; card.classList.toggle('flipped', flipped);
    front.setAttribute('aria-hidden', String(flipped)); back.setAttribute('aria-hidden', String(!flipped));
  };
  card.onclick = flip;
  card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
  const showBtn = h('button', { class: 'mini', onclick: () => {
    shown = !shown;
    numEl.textContent = shown && digits ? full : masked;
    cvvEl.textContent = f.cvv ? (shown ? f.cvv : '•••') : '—';
    showBtn.textContent = shown ? 'Hide numbers' : 'Show numbers';
  } }, 'Show numbers');
  return h('div', { class: 'face-wrap' }, card,
    h('div', { class: 'face-btns' }, (digits || f.cvv) && showBtn, h('button', { class: 'mini', onclick: flip }, '↻ Turn over')));
}
// ---------- Passports: a closed booklet that opens to the photo page ----------
const COUNTRY_OF = { australian: ['AUSTRALIA', 'AUS'], 'new zealander': ['NEW ZEALAND', 'NZL'], indian: ['INDIA', 'IND'], british: ['UNITED KINGDOM', 'GBR'],
  american: ['UNITED STATES', 'USA'], canadian: ['CANADA', 'CAN'], chinese: ['CHINA', 'CHN'], filipino: ['PHILIPPINES', 'PHL'], 'sri lankan': ['SRI LANKA', 'LKA'],
  nepalese: ['NEPAL', 'NPL'], pakistani: ['PAKISTAN', 'PAK'], bangladeshi: ['BANGLADESH', 'BGD'], malaysian: ['MALAYSIA', 'MYS'], singaporean: ['SINGAPORE', 'SGP'],
  fijian: ['FIJI', 'FJI'], vietnamese: ['VIETNAM', 'VNM'], irish: ['IRELAND', 'IRL'], 'south african': ['SOUTH AFRICA', 'ZAF'] };
function ppCountry(nat) {
  const n = String(nat || '').trim().toLowerCase();
  if (!n) return ['PASSPORT', ''];
  return COUNTRY_OF[n] || [n.toUpperCase(), n.slice(0, 3).toUpperCase()];
}
function ppDate(v) {
  const d = parseExpiry(v);
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return d && !isNaN(d) ? `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}` : String(v || '').toUpperCase();
}
function validityText(e) {
  if (!e) return null;
  if (e.days < 0) return `Expired ${Math.abs(e.days)} day${Math.abs(e.days) === 1 ? '' : 's'} ago`;
  const now = new Date(), end = e.date;
  let months = (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth() - (end.getDate() < now.getDate() ? 1 : 0);
  if (months < 1) return `${e.days} day${e.days === 1 ? '' : 's'} left`;
  const y = Math.floor(months / 12), m = months % 12;
  return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(' ') + ' left';
}
// An original crest: shield, star and laurels (not any country's real coat of arms)
const PP_CREST = '<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="m60 6 3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L60 24.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z"/>' +
  '<path d="M38 40c8-2 15-4 22-8 7 4 14 6 22 8v24c0 16-10 26-22 32-12-6-22-16-22-32z"/><path d="M60 32v64M38 60h44"/>' +
  '<circle cx="50" cy="49" r="2.4"/><circle cx="70" cy="49" r="2.4"/><path d="m60 66 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8z"/>' +
  '<path d="M30 48c-6 10-5 24 4 34M27 58l5 1M28 68l5-1M31 77l5-3M90 48c6 10 5 24-4 34M93 58l-5 1M92 68l-5-1M89 77l-5-3"/></svg>';
const PP_CHIP = '<svg viewBox="0 0 40 26" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="2" width="36" height="22" rx="3"/><circle cx="20" cy="13" r="6"/></svg>';
function svgEl(markup, cls) { const s = document.createElement('span'); s.className = cls; s.innerHTML = markup; return s; }

function ppName(it) { return String(it.fields.fullName || it.title).trim(); }
// The closed navy cover (used in the Passports folder)
function passportCover(it, onclick) {
  const f = it.fields;
  const [country] = ppCountry(f.nationality);
  const e = expiryOf(it);
  const name = ppName(it);
  return h('button', { class: 'pp-cover', onclick, 'aria-label': `${it.title}, ${name}${e ? (e.status === 'expired' ? ', expired' : e.status === 'soon' ? ', expiring soon' : ', valid') : ''} — open` },
    h('span', { class: `pp-dot ${e ? e.status : 'none'}` }), svgEl(PP_CREST, 'pp-crest'),
    h('span', { class: 'pp-country' }, country === 'PASSPORT' ? '' : country),
    h('span', { class: 'pp-word' }, 'PASSPORT'), svgEl(PP_CHIP, 'pp-chip'),
    h('span', { class: 'pp-holder' }, name.toUpperCase()));
}
// The photo page (shown when a passport is opened)
function passportBook(it) {
  const f = it.fields;
  const [country, code] = ppCountry(f.nationality);
  const e = expiryOf(it);
  const name = ppName(it);
  const parts = name.split(/\s+/);
  const family = parts.length > 1 ? parts[parts.length - 1] : name;
  const given = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
  const photo = h('span', { class: 'pp-photo' }, catIcon('passport', 'ico'));
  frontPicture(it).then(async (pic) => {
    if (!pic) return;
    const fid = await ensureFace(it, pic.att, pic).catch(() => null);
    const bytes = await attLoad(fid || pic.id);
    photo.replaceChildren();
    photo.style.backgroundImage = `url("${URL.createObjectURL(new Blob([bytes], { type: fid ? 'image/jpeg' : pic.type }))}")`;
    photo.classList.add('has-img');
  }).catch(() => {});
  const num = String(f.number || '').replace(/\s/g, '');
  const numEl = h('span', { class: 'pp-val pp-blur' }, num || '—');
  let shown = false;
  const showBtn = num && h('button', { class: 'pp-show', onclick: () => { shown = !shown; numEl.classList.toggle('pp-blur', !shown); showBtn.textContent = shown ? 'HIDE' : 'SHOW'; } }, 'SHOW');
  const cell = (label, value) => value ? h('span', { class: 'pp-cell' }, h('span', { class: 'pp-lab' }, label), h('span', { class: 'pp-val' }, value)) : null;
  const page = h('div', { class: 'pp-page pp-opening' },
    h('span', { class: 'pp-band' }, svgEl(PP_CHIP, 'pp-chip-sm'), h('span', {}, country === 'PASSPORT' ? '' : country)),
    h('span', { class: 'pp-page-word' }, 'PASSPORT'),
    h('div', { class: 'pp-grid' },
      photo,
      h('div', { class: 'pp-fields' },
        h('span', { class: 'pp-two' }, cell('Type', 'P'), cell('Code of issuing state', code)),
        h('span', { class: 'pp-cell' }, h('span', { class: 'pp-lab' }, 'Document No.'), h('span', { class: 'pp-num' }, numEl, showBtn)),
        cell('Family name', family.toUpperCase()),
        cell('Given names', given.toUpperCase()),
        cell('Nationality', String(f.nationality || '').toUpperCase()),
        h('span', { class: 'pp-two' }, cell('Date of birth', f.dob && ppDate(f.dob)), cell('Sex', String(f.sex || '').toUpperCase().slice(0, 1))),
        cell('Place of birth', String(f.placeOfBirth || '').toUpperCase()),
        h('span', { class: 'pp-two' }, cell('Date of issue', f.issued && ppDate(f.issued)), cell('Date of expiry', f.expiry && ppDate(f.expiry))),
        cell('Authority', String(f.placeOfIssue || '').toUpperCase()))),
    h('span', { class: 'pp-mrz', 'aria-hidden': 'true' }, h('span', {}), h('span', {})));
  return h('div', { class: 'pp-wrap' }, h('div', { class: 'pp-book open' }, page),
    e && h('section', { class: 'card pp-valid' },
      h('span', { class: 'cf-cap' }, 'Validity'),
      h('b', { class: `pp-left ${e.status}` }, validityText(e)),
      h('span', { class: 'muted small' }, `${e.days < 0 ? 'Expired' : 'Expires'} ${e.date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`)));
}

// ---------- Licences: a card in the folder, a full page when opened (OY!'s own design) ----------
function licDate(v) {
  const d = parseExpiry(v);
  return d && !isNaN(d) ? d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' }) : String(v || '');
}
function licStatus(e) {
  if (!e) return null;
  return h('span', { class: `lic-pill ${e.status}` }, e.status === 'expired' ? 'Expired' : e.status === 'soon' ? `Expires in ${e.days} day${e.days === 1 ? '' : 's'}` : 'Valid');
}
// Pick a new photo for an ID: the face is cut out automatically (or the middle of the picture if no face is found)
async function changeIdPhoto(it) {
  const file = await new Promise((res) => {
    const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => { res(inp.files[0]); inp.remove(); } });
    document.body.append(inp); inp.click();
  });
  if (!file) return;
  try {
    await withBusy('Saving photo…', async () => {
      const raw = new Uint8Array(await file.arrayBuffer());
      let jpg = await faceCrop(raw, file.type).catch(() => null);
      if (!jpg) {                                    // no face found: take a 4:5 piece from the middle
        const img = await createImageBitmap(file);
        const w = Math.min(img.width, img.height * 0.8), hh = w / 0.8;
        const c = document.createElement('canvas'); c.width = 480; c.height = 600;
        c.getContext('2d').drawImage(img, (img.width - w) / 2, (img.height - hh) / 2, w, hh, 0, 0, 480, 600);
        jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88))).arrayBuffer());
      }
      const old = it.photoId, id = uid();
      await attSave(id, jpg);
      it.photoId = id; it.updated = Date.now();
      if (old) attRemove(old).catch(() => {});
    });
    render(); await save(); toast('Photo updated');
  } catch (e) { console.warn(e); toast('Couldn’t use that photo', 'err'); }
}
function licenceCard(it, onclick) {
  const f = it.fields, e = expiryOf(it);
  return h('button', { class: 'lic-card', onclick, 'aria-label': `${it.title}${f.expiry ? `, expiry ${licDate(f.expiry)}` : ''} — open` },
    h('span', { class: 'lic-card-top' },
      h('span', { class: 'lic-card-title' }, it.title),
      h('span', { class: 'lic-badges' },
        f.class && h('span', { class: 'lic-state lic-class', 'aria-label': `Class ${f.class}` }, String(f.class).toUpperCase()),
        f.state && h('span', { class: 'lic-state' }, String(f.state).toUpperCase()))),
    f.expiry && h('span', { class: 'lic-card-exp' }, `Expiry: ${licDate(f.expiry)}`),
    licStatus(e),
    h('span', { class: 'lic-band', 'aria-hidden': 'true' }));
}
function licencePage(it) {
  const f = it.fields, e = expiryOf(it);
  const photo = h('button', { class: 'lic-photo', 'aria-label': 'Change photo', onclick: () => changeIdPhoto(it) },
    catIcon('licence', 'ico'), h('span', { class: 'lic-photo-edit' }, 'Change'));
  (async () => {
    let id = it.photoId, type = 'image/jpeg';
    if (!id) {
      const pic = await frontPicture(it);
      if (!pic) return;
      id = (await ensureFace(it, pic.att, pic).catch(() => null)) || pic.id;
      if (id === pic.id) type = pic.type;
    }
    const bytes = await attLoad(id);
    photo.style.backgroundImage = `url("${URL.createObjectURL(new Blob([bytes], { type }))}")`;
    photo.classList.add('has-img');
    photo.querySelector('.ico')?.remove();
  })().catch(() => {});
  const name = String(f.fullName || it.title).trim().split(/\s+/);
  const nameEl = name.length > 1 ? [name.slice(0, -1).join(' ') + ' ', h('span', { class: 'lic-surname' }, name[name.length - 1].toUpperCase())] : name[0];
  const num = String(f.number || '');
  const numEl = h('span', { class: 'lic-big' }, num ? '•'.repeat(Math.min(num.length, 10)) : '—');
  let shown = false;
  const showBtn = num && h('button', { class: 'mini', onclick: () => { shown = !shown; numEl.textContent = shown ? num : '•'.repeat(Math.min(num.length, 10)); showBtn.textContent = shown ? 'Hide' : 'Show'; } }, 'Show');
  const block = (label, value, big) => value ? h('div', { class: 'lic-block' }, h('span', { class: 'lic-lab' }, label), h('span', { class: big ? 'lic-big' : 'lic-val' }, value)) : null;
  const tile = (label, value) => h('div', { class: 'lic-tile' }, h('span', { class: 'lic-lab' }, label), h('span', { class: 'lic-val' }, value || '—'));
  return h('div', { class: 'lic-page' },
    h('span', { class: 'lic-band top', 'aria-hidden': 'true' }),
    h('div', { class: 'lic-head' },
      f.state ? h('span', { class: 'lic-state' }, String(f.state).toUpperCase()) : h('span', {}),
      photo, h('span', { class: 'lic-head-r' }, licStatus(e))),
    h('div', { class: 'lic-name' }, nameEl),
    h('hr', { class: 'lic-rule' }),
    h('div', { class: 'lic-exp-row' },
      h('div', { class: 'lic-block' }, h('span', { class: 'lic-lab' }, 'Licence number'), h('span', { class: 'lic-num' }, numEl, showBtn)),
      block('Expiry', f.expiry && licDate(f.expiry), true)),
    (f.dob || f.cardNumber) && h('div', { class: 'lic-exp-row' },
      block('Date of birth', f.dob && licDate(f.dob)),
      f.cardNumber && block('Card number', '•••• ' + String(f.cardNumber).replace(/\s/g, '').slice(-3))),
    h('div', { class: 'lic-tiles' }, tile('Class', f.class), tile('Conditions', f.conditions || 'None')),
    block('Address', f.address && String(f.address).toUpperCase()),
    h('p', { class: 'lic-note' }, 'Your saved copy in OY! — not an official licence.'));
}

// ---------- Medicare: a green tile in the folder, a green card when opened (OY!'s own design) ----------
function medPeople(it) {
  return String(it.fields.members || '').split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l, i) => { const m = l.match(/^(\d{1,2})[.)\s]+(.+)$/); return m ? [m[1], m[2].trim()] : [String(i + 1), l]; });
}
function medicareCard(it, onclick) {
  const f = it.fields, e = expiryOf(it), n = medPeople(it).length;
  return h('button', { class: 'lic-card med-card', onclick, 'aria-label': `${it.title}${f.validTo ? `, valid to ${f.validTo}` : ''} — open` },
    h('span', { class: 'lic-card-top' },
      h('span', { class: 'lic-card-title' }, it.title),
      n > 0 && h('span', { class: 'lic-badges' }, h('span', { class: 'lic-state' }, `${n} ${n === 1 ? 'person' : 'people'}`))),
    f.validTo && h('span', { class: 'lic-card-exp' }, `Valid to: ${f.validTo}`),
    licStatus(e),
    h('span', { class: 'lic-band', 'aria-hidden': 'true' }));
}
function medicarePage(it) {
  const f = it.fields;
  const num = String(f.number || '').replace(/\s/g, '');
  const pretty = num.length === 10 ? `${num.slice(0, 4)} ${num.slice(4, 9)} ${num.slice(9)}` : String(f.number || '');
  const masked = num ? `•••• ••••• ${num.slice(-1)}` : '—';
  const numEl = h('span', { class: 'med-num' }, masked);
  let shown = false;
  const showBtn = num && h('button', { class: 'mini', onclick: () => { shown = !shown; numEl.textContent = shown ? pretty : masked; showBtn.textContent = shown ? 'Hide number' : 'Show number'; } }, 'Show number');
  const people = medPeople(it);
  return h('div', { class: 'med-wrap' },
    h('div', { class: 'med-face' },
      h('span', { class: 'med-label' }, 'Medicare'),
      numEl,
      h('ol', { class: 'med-people' }, people.map(([n, name]) => h('li', {}, h('span', { class: 'med-ref' }, n), h('span', {}, name.toUpperCase())))),
      f.validTo && h('span', { class: 'med-valid' }, h('small', {}, 'VALID TO'), String(f.validTo))),
    h('div', { class: 'face-btns' }, showBtn),
    h('p', { class: 'lic-note med-note' }, 'Your saved copy in OY! — not an official card.'));
}

// ---------- Bank accounts: tiles in the bank's colours, with its logo when logos are on ----------
function bankLook(it) {
  const dom = siteDomains(it).find((d) => BANK_LOOK[d]);
  return dom ? { dom, look: BANK_LOOK[dom] } : { dom: siteDomains(it)[0] || null, look: null };
}
// The open account: the same colours as its tile, as a big card
function bankPage(it) {
  const f = it.fields;
  const { dom, look } = bankLook(it);
  const hue = AVATAR_HUES[hashStr(it.title.toLowerCase()) % AVATAR_HUES.length];
  const style = look ? `--c1:${look[0]};--c2:${look[1]};--ink:${look[2]}` : `--c1:hsl(${hue} 45% 34%);--c2:hsl(${hue + 20} 45% 20%);--ink:#fff`;
  const bankName = f.bank || BANK_NAME[dom] || '';
  const initials = h('span', { class: 'bank-initials' }, (bankName || it.title).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '$');
  const acc = String(f.accountNumber || '').replace(/\s/g, '');
  const masked = acc ? `•••• ${acc.slice(-4)}` : '—';
  const accEl = h('b', {}, masked);
  let shown = false;
  const showBtn = acc && h('button', { class: 'mini', onclick: () => { shown = !shown; accEl.textContent = shown ? acc : masked; showBtn.textContent = shown ? 'Hide number' : 'Show number'; } }, 'Show number');
  const copyBtn = (f.bsb || acc) && h('button', { class: 'mini', onclick: () => copy(`BSB ${f.bsb || ''}  Account ${acc}${f.accountName ? `  Name ${f.accountName}` : ''}`.trim(), 'Account details copied') }, 'Copy BSB & account');
  return h('div', { class: 'face-wrap' },
    h('div', { class: 'bank-face', style },
      h('span', { class: 'bank-id' },
        h('span', { class: 'bank-logo-wrap' }, logoEl(it, initials, 'bank-logo')),
        h('span', { class: 'bank-names' }, h('span', { class: 'bank-face-bank' }, bankName || it.title), bankName && h('span', { class: 'bank-sub' }, it.title))),
      h('span', { class: 'bank-face-name' }, h('small', {}, 'Account name'), f.accountName || '—'),
      h('span', { class: 'bank-face-nums' },
        h('span', {}, h('small', {}, 'BSB'), h('b', {}, f.bsb || '—')),
        h('span', {}, h('small', {}, 'Account number'), accEl)),
      h('span', { class: 'lic-band', 'aria-hidden': 'true' })),
    h('div', { class: 'face-btns' }, showBtn, copyBtn));
}
// Grouped by bank (A–Z), each bank's accounts stacked like a wallet, in name order
function bankStack(rows) {
  const groups = new Map();
  for (const it of rows) {
    const name = (it.fields.bank || BANK_NAME[bankLook(it).dom] || 'Other').trim();
    const key = name.toLowerCase();
    if (!groups.has(key)) groups.set(key, { name, items: [] });
    groups.get(key).items.push(it);
  }
  const sorted = [...groups.values()].sort((a, b) => (a.name === 'Other') - (b.name === 'Other') || a.name.localeCompare(b.name));
  return h('div', { class: 'bank-groups' }, sorted.map((g) => h('section', { class: 'bank-group' },
    h('h2', { class: 'bank-group-head' }, g.name, h('span', {}, g.items.length > 1 ? `${g.items.length} accounts` : '1 account')),
    h('div', { class: 'bank-stack' }, g.items.sort((a, b) => a.title.localeCompare(b.title))
      .map((it) => bankTile(it, () => go('item', { itemId: it.id, from: null })))))));
}
function bankTile(it, onclick) {
  const f = it.fields;
  const { dom, look } = bankLook(it);
  const hue = AVATAR_HUES[hashStr(it.title.toLowerCase()) % AVATAR_HUES.length];
  const style = look ? `--c1:${look[0]};--c2:${look[1]};--ink:${look[2]}` : `--c1:hsl(${hue} 45% 34%);--c2:hsl(${hue + 20} 45% 20%);--ink:#fff`;
  const bankName = f.bank || BANK_NAME[dom] || '';
  const initials = h('span', { class: 'bank-initials' }, (bankName || it.title).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '$');
  const acc = String(f.accountNumber || '').replace(/\s/g, '');
  return h('button', { class: 'lic-card bank-tile', style, onclick, 'aria-label': `${it.title}${bankName ? `, ${bankName}` : ''} — open` },
    h('span', { class: 'lic-card-top' },
      h('span', { class: 'bank-id' },
        h('span', { class: 'bank-logo-wrap' }, logoEl(it, initials, 'bank-logo')),
        h('span', { class: 'bank-names' }, h('span', { class: 'lic-card-title' }, it.title), bankName && h('span', { class: 'bank-sub' }, bankName)))),
    f.accountName && h('span', { class: 'lic-card-exp' }, f.accountName),
    (f.bsb || acc) && h('span', { class: 'bank-nums' },
      f.bsb && h('span', {}, h('small', {}, 'BSB'), f.bsb),
      acc && h('span', {}, h('small', {}, 'ACC'), `•••• ${acc.slice(-4)}`)),
    h('span', { class: 'lic-band', 'aria-hidden': 'true' }));
}

// ---------- Secure notes: closed notepads in the folder, an open lined page when tapped ----------
const PAD_COLOURS = ['#2F5D8C', '#8C3B3B', '#3F6E4A', '#6A4C93', '#B07A2A', '#2D6F73', '#7A4E2D', '#444B57'];
function spiral(n = 9) { return h('span', { class: 'pad-rings', 'aria-hidden': 'true' }, Array.from({ length: n }, () => h('span', {}))); }
function noteCover(it, onclick) {
  const colour = PAD_COLOURS[hashStr(it.title.toLowerCase()) % PAD_COLOURS.length];
  const first = String(it.fields.note || '').trim().split('\n')[0];
  return h('button', { class: 'pad-cover', style: `--pad:${colour}`, onclick, 'aria-label': `${it.title} — open note` },
    spiral(),
    h('span', { class: 'pad-label' },
      h('span', { class: 'pad-logo' }, logoEl(it, h('span', { class: 'pad-initial' }, (it.title.trim()[0] || '•').toUpperCase()), 'pad-site')),
      h('span', { class: 'pad-title' }, it.title)),
    h('span', { class: 'pad-meta' }, first ? `${String(it.fields.note).split('\n').length} line${String(it.fields.note).split('\n').length === 1 ? '' : 's'}` : 'Empty', ' · ',
      new Date(it.updated || Date.now()).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })));
}
function notePage(it) {
  const text = String(it.fields.note || '');
  const body = h('div', { class: `pad-text ${text ? 'hidden-note' : ''}` }, text || 'This note is empty — tap Edit to write in it.');
  let shown = !text;
  const showBtn = text && h('button', { class: 'mini', onclick: () => { shown = !shown; body.classList.toggle('hidden-note', !shown); showBtn.textContent = shown ? 'Hide note' : 'Show note'; } }, 'Show note');
  body.onclick = () => { if (!shown && text) showBtn.click(); };
  return h('div', { class: 'face-wrap' },
    h('div', { class: 'pad-open', style: `--pad:${PAD_COLOURS[hashStr(it.title.toLowerCase()) % PAD_COLOURS.length]}` },
      spiral(11),
      h('div', { class: 'pad-paper' },
        h('span', { class: 'pad-date' }, new Date(it.updated || Date.now()).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })),
        h('h2', { class: 'pad-head' }, it.title),
        body)),
    h('div', { class: 'face-btns' }, showBtn, text && h('button', { class: 'mini', onclick: () => copy(text, 'Note copied') }, 'Copy note')));
}

// ---------- Crypto wallets: cards that turn over to show the details (secrets stay hidden) ----------
const isWalletCat = (k) => { const d = typeDef(k); return !!(d.custom && /crypto|wallet|bitcoin|coin/i.test(d.label)); };
function walletCard(it, open) {
  const hue = AVATAR_HUES[hashStr(it.title.toLowerCase()) % AVATAR_HUES.length];
  const fields = itemFields(it).filter(([k]) => String(it.fields[k] || '').trim());
  const plain = fields.find(([, , kind = '']) => !kind.includes('secret') && !kind.includes('multi'));
  const short = (v) => { v = String(v).trim(); return v.length > 26 ? `${v.slice(0, 12)}…${v.slice(-8)}` : v; };
  const initial = h('span', { class: 'wl-initial' }, (it.title.trim()[0] || '₿').toUpperCase());
  const head = h('span', { class: 'wl-head' },
    h('span', { class: 'wl-logo' }, logoEl(it, initial, 'wl-site')),
    h('span', { class: 'wl-title' }, it.title),
    h('span', { class: 'wl-tag' }, 'WALLET'));
  const body = open
    ? h('div', { class: 'wl-rows' },
        h('span', { class: 'cf-stripe wl-stripe' }),
        fields.length ? fields.slice(0, 5).map(([k, label, kind = '']) => h('div', { class: 'wl-row' },
          h('span', { class: 'cf-cap' }, label.replace(/ \(.*\)$/, '')),
          h('span', { class: 'wl-val' }, kind.includes('secret') ? '••••••••' : short(String(it.fields[k]).split('\n')[0]))))
          : h('span', { class: 'wl-val' }, 'No details yet'),
        h('span', { class: 'wl-foot' },
          (it.files || []).length > 0 ? h('span', { class: 'cf-cap' }, `${it.files.length} file${it.files.length > 1 ? 's' : ''} attached`) : h('span', {}),
          h('button', { class: 'mini wl-open', onclick: (e) => { e.stopPropagation(); go('item', { itemId: it.id, from: null }); } }, 'Open')))
    : h('div', { class: 'wl-front-body' },
        plain ? h('span', { class: 'wl-sub' }, h('span', { class: 'cf-cap' }, plain[1].replace(/ \(.*\)$/, '')), short(it.fields[plain[0]])) : h('span', {}));
  const card = h('div', { class: `card-face wallet ${open ? 'is-open' : ''}`, style: `--h:${hue}`, role: 'button', tabindex: '0', 'aria-expanded': String(open),
    'aria-label': `${it.title} wallet — ${open ? 'tap to put back' : 'tap to open'}` },
    h('div', { class: 'cf-side wl-side' }, head, body));
  const toggle = () => { if (open) return; buzz(8); go('item', { itemId: it.id, from: null }); };
  card.onclick = toggle;
  card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
  return card;
}
// The open wallet page: the back of its card, with a Show button for the hidden details
function walletBack(it) {
  const hue = AVATAR_HUES[hashStr(it.title.toLowerCase()) % AVATAR_HUES.length];
  const fields = itemFields(it).filter(([k]) => String(it.fields[k] || '').trim());
  const initial = h('span', { class: 'wl-initial' }, (it.title.trim()[0] || '₿').toUpperCase());
  let shown = false;
  const vals = [];
  const rows = fields.slice(0, 6).map(([k, label, kind = '']) => {
    const secret = kind.includes('secret');
    const v = String(it.fields[k]);
    const el = h('span', { class: `wl-val ${secret ? 'secret' : ''}` }, secret ? '••••••••' : v.split('\n')[0]);
    if (secret) vals.push([el, v]);
    return h('div', { class: 'wl-row' }, h('span', { class: 'cf-cap' }, label.replace(/ \(.*\)$/, '')), el);
  });
  const showBtn = vals.length > 0 && h('button', { class: 'mini', onclick: () => {
    shown = !shown;
    vals.forEach(([el, v]) => { el.textContent = shown ? v : '••••••••'; el.classList.toggle('shown', shown); });
    showBtn.textContent = shown ? 'Hide details' : 'Show details';
  } }, 'Show details');
  return h('div', { class: 'face-wrap' },
    h('div', { class: 'card-face wallet wl-back-card', style: `--h:${hue}` },
      h('div', { class: 'cf-side wl-side' },
        h('span', { class: 'wl-head' }, h('span', { class: 'wl-logo' }, logoEl(it, initial, 'wl-site')), h('span', { class: 'wl-title' }, it.title), h('span', { class: 'wl-tag' }, 'WALLET')),
        h('div', { class: 'wl-rows' }, h('span', { class: 'cf-stripe wl-stripe' }), rows.length ? rows : h('span', { class: 'wl-val' }, 'No details yet')))),
    h('div', { class: 'face-btns' }, showBtn));
}
// Stacked like a wallet: each card shows its top strip; the open one sits on top, the rest stay stacked below
function walletStack(rows) {
  const openId = rows.some((it) => it.id === state.walletOpen) ? state.walletOpen : null;
  const opened = openId && rows.find((it) => it.id === openId);
  const rest = rows.filter((it) => it.id !== openId);
  return h('div', { class: `wl-stack ${opened ? 'has-open' : ''}` },
    opened && walletCard(opened, true),
    h('div', { class: 'wl-pile' }, rest.map((it) => walletCard(it, false))));
}

const ID_TITLES = { passport: 'PASSPORT', licence: 'DRIVER LICENCE', medicare: 'MEDICARE', document: 'DOCUMENT' };
// The real document (photo, or PDF page 1) when there is one; otherwise the drawn ID card
function docFront(it) {
  const hasFile = (it.files || []).some((a) => a.type.startsWith('image/') || a.type === 'application/pdf');
  const fallback = ID_TITLES[it.type] ? idCard(it) : null;
  if (!hasFile) return fallback;
  const box = h('button', { class: 'doc-front loading', 'aria-label': 'Open the document' });
  const holder = h('div', { class: 'doc-front-wrap' }, box);
  frontPicture(it).then(async (pic) => {
    if (!pic) throw new Error('none');
    const bytes = await attLoad(pic.id);
    const url = URL.createObjectURL(new Blob([bytes], { type: pic.type }));
    const img = h('img', { src: url, alt: `${it.title}` });
    box.replaceChildren(img, expiryTag(it) || '');
    box.classList.remove('loading');
    const att = (it.files || []).find((a) => a.id === pic.id || a.thumbId === pic.id);
    box.onclick = () => att && openAttachment(it, att);
  }).catch(() => { if (holder.isConnected) holder.replaceWith(fallback || ''); });
  return holder;
}

function idCard(it) {
  const f = it.fields;
  const img = (it.files || []).find((a) => a.type.startsWith('image/'));
  const photo = h('span', { class: 'id-photo' }, catIcon(typeIcon(it.type), 'ico id-ph-ico'));
  if (img) attLoad(img.id).then((bytes) => {
    photo.replaceChildren();
    photo.style.backgroundImage = `url("${URL.createObjectURL(new Blob([bytes], { type: img.type }))}")`;
    photo.classList.add('has-img');
  }).catch(() => {});
  const num = f.number ? `•••• ${String(f.number).replace(/\s/g, '').slice(-3)}` : '';
  const exp = f.expiry || f.validTo || '';
  const name = f.fullName || f.name || (it.type === 'medicare' ? String(f.members || '').split('\n')[0].replace(/^\d+\s*/, '') : '') || it.title;
  return h('div', { class: `id-card id-${it.type}`, style: `--c:${COLOURS[typeIcon(it.type)] || '#64748B'}` },
    h('span', { class: 'id-band' }, ID_TITLES[it.type] || (f.kind || it.title).toUpperCase(), h('span', { class: 'id-state' }, f.state || f.nationality || '')),
    h('span', { class: 'id-body' }, photo,
      h('span', { class: 'id-lines' },
        h('span', { class: 'id-name' }, name),
        num && h('span', { class: 'id-row' }, h('span', { class: 'cf-cap' }, 'No.'), num),
        exp && h('span', { class: 'id-row' }, h('span', { class: 'cf-cap' }, it.type === 'medicare' ? 'Valid to' : 'Expires'), exp),
        expiryTag(it))));
}

// ---------- Empty screens ----------
const EMPTY_TIPS = {
  login: 'Save the sites and apps you sign in to, then copy passwords with one tap.',
  email: 'Keep your email logins and recovery details together.',
  passport: 'Add your passport details or just a photo of the photo page.',
  medicare: 'Add your Medicare card, including everyone on it.',
  card: 'Add a bank or credit card. Only you can see the full number.',
  bank: 'Keep your BSB and account numbers handy for transfers.',
  rewards: 'Flybuys, Everyday Rewards, frequent flyer — all in one place.',
  licence: 'Add your licence and a photo of the front and back.',
  taxid: 'Store your TFN, ABN and other tax numbers safely.',
  wifi: 'Save Wi‑Fi passwords so you can share them with guests.',
  note: 'Anything private: codes, combinations, answers to security questions.',
  document: 'Birth certificates, visas, insurance — photos or PDFs.'
};
function emptyState(k, label, onAdd) {
  return h('div', { class: 'empty-art' },
    h('span', { class: 'empty-orb' }, catIcon(typeIcon(k), 'ico empty-ico'), h('span', { class: 'spark s1' }), h('span', { class: 'spark s2' }), h('span', { class: 'spark s3' })),
    h('p', { class: 'empty-title' }, `No ${label.toLowerCase()} yet`),
    h('p', { class: 'muted empty-tip' }, EMPTY_TIPS[k] || 'Tap the button below to add your first one.'),
    onAdd && h('button', { class: 'btn gold', onclick: onAdd }, '+ Add your first'),
    k === 'login' && onAdd && h('button', { class: 'btn outline', onclick: importSheet }, 'Import from another app'));
}

// List rows: tap to open; swipe left for Copy / Favourite / Delete
let openSwipe = null;
function closeSwipe() { if (openSwipe) { openSwipe(); openSwipe = null; } }
document.addEventListener('pointerdown', (e) => { if (openSwipe && !e.target.closest('.row-item.open')) closeSwipe(); }, true);

// ---------- Website and bank logos (optional, off by default) ----------
// Logos are asked for directly from the bank's or website's own address — no third-party service.
const BANKS = [
  ['commbank.com.au', ['commbank', 'commonwealth bank', 'cba']], ['nab.com.au', ['nab', 'national australia bank']],
  ['anz.com.au', ['anz']], ['westpac.com.au', ['westpac']], ['ing.com.au', ['ing']], ['macquarie.com.au', ['macquarie']],
  ['stgeorge.com.au', ['st.george', 'st george', 'stgeorge']], ['bendigobank.com.au', ['bendigo']], ['ubank.com.au', ['ubank']],
  ['up.com.au', ['up bank', 'up']], ['greatsouthernbank.com.au', ['great southern', 'gsb']], ['bankwest.com.au', ['bankwest']],
  ['suncorp.com.au', ['suncorp']], ['boq.com.au', ['boq', 'bank of queensland']], ['hsbc.com.au', ['hsbc']],
  ['bankofmelbourne.com.au', ['bank of melbourne']], ['banksa.com.au', ['banksa', 'bank sa']], ['mebank.com.au', ['me bank']],
  ['bankaust.com.au', ['bank australia']], ['beyondbank.com.au', ['beyond bank']], ['newcastlepermanent.com.au', ['newcastle permanent']],
  ['heritage.com.au', ['heritage bank']], ['peopleschoice.com.au', ['people\'s choice', 'peoples choice']], ['tmbank.com.au', ['teachers mutual']],
  ['judo.bank', ['judo']], ['rabobank.com.au', ['rabobank']], ['americanexpress.com', ['amex', 'american express']],
  ['citibank.com.au', ['citibank', 'citi']], ['latitudefinancial.com.au', ['latitude']], ['revolut.com', ['revolut']], ['wise.com', ['wise']],
  ['paypal.com', ['paypal']], ['afterpay.com', ['afterpay']], ['zip.co', ['zip pay', 'zip money']],
  ['flybuys.com.au', ['flybuys', 'fly buys']], ['woolworthsrewards.com.au', ['everyday rewards', 'woolworths rewards']],
  ['qantas.com', ['qantas']], ['velocityfrequentflyer.com', ['velocity']], ['virginaustralia.com', ['virgin australia']],
  ['coles.com.au', ['coles']], ['woolworths.com.au', ['woolworths']], ['myer.com.au', ['myer one', 'myer']], ['bunnings.com.au', ['bunnings']]
];
// Well-known services, matched by the item's name when no website is saved
const SERVICES = [
  ['apple.com', ['apple id', 'apple', 'icloud', 'itunes', 'app store']], ['google.com', ['google', 'google account']], ['mail.google.com', ['gmail']],
  ['youtube.com', ['youtube']], ['microsoft.com', ['microsoft', 'office 365', 'microsoft 365']], ['outlook.com', ['outlook', 'hotmail']], ['xbox.com', ['xbox']],
  ['amazon.com.au', ['amazon']], ['netflix.com', ['netflix']], ['spotify.com', ['spotify']], ['disneyplus.com', ['disney+', 'disney plus', 'disney']],
  ['stan.com.au', ['stan']], ['binge.com.au', ['binge']], ['kayosports.com.au', ['kayo']], ['foxtel.com.au', ['foxtel']], ['primevideo.com', ['prime video']],
  ['facebook.com', ['facebook', 'meta']], ['instagram.com', ['instagram']], ['whatsapp.com', ['whatsapp']], ['x.com', ['twitter', 'x']],
  ['linkedin.com', ['linkedin']], ['tiktok.com', ['tiktok']], ['snapchat.com', ['snapchat']], ['reddit.com', ['reddit']],
  ['uber.com', ['uber', 'uber eats']], ['doordash.com', ['doordash']], ['menulog.com.au', ['menulog']], ['airbnb.com', ['airbnb']],
  ['ebay.com.au', ['ebay']], ['my.gov.au', ['mygov', 'my gov']], ['ato.gov.au', ['ato', 'tax office']], ['service.nsw.gov.au', ['service nsw']],
  ['servicesaustralia.gov.au', ['centrelink', 'services australia', 'medicare online']], ['transportnsw.info', ['opal', 'transport nsw']],
  ['linkt.com.au', ['linkt', 'e-toll', 'etoll']], ['telstra.com.au', ['telstra']], ['optus.com.au', ['optus']], ['vodafone.com.au', ['vodafone']],
  ['tpg.com.au', ['tpg']], ['aussiebroadband.com.au', ['aussie broadband']], ['agl.com.au', ['agl']], ['originenergy.com.au', ['origin', 'origin energy']],
  ['energyaustralia.com.au', ['energyaustralia', 'energy australia']], ['sydneywater.com.au', ['sydney water']], ['hesta.com.au', ['hesta']],
  ['australiansuper.com', ['australiansuper', 'australian super']], ['art.com.au', ['australian retirement trust']], ['kmart.com.au', ['kmart']],
  ['officeworks.com.au', ['officeworks']], ['jbhifi.com.au', ['jb hi-fi', 'jb hifi']], ['harveynorman.com.au', ['harvey norman']],
  ['github.com', ['github']], ['zoom.us', ['zoom']], ['dropbox.com', ['dropbox']], ['canva.com', ['canva']], ['chatgpt.com', ['chatgpt', 'openai']],
  ['claude.ai', ['claude']], ['xero.com', ['xero']], ['myob.com', ['myob']], ['seek.com.au', ['seek']], ['realestate.com.au', ['realestate']],
  ['domain.com.au', ['domain.com.au']], ['nrma.com.au', ['nrma']], ['aami.com.au', ['aami']], ['budgetdirect.com.au', ['budget direct']],
  ['bupa.com.au', ['bupa']], ['medibank.com.au', ['medibank']], ['hcf.com.au', ['hcf']], ['nib.com.au', ['nib']], ['ahm.com.au', ['ahm']]
];
function serviceDomain(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9.+' -]+/g, ' ').replace(/\s+/g, ' ')} `;
  for (const [d, names] of SERVICES) if (names.some((n) => t.includes(` ${n} `))) return d;
  return null;
}
const MAIL = { 'gmail.com': 'mail.google.com', 'googlemail.com': 'mail.google.com', 'icloud.com': 'icloud.com', 'me.com': 'icloud.com',
  'outlook.com': 'outlook.com', 'hotmail.com': 'outlook.com', 'live.com': 'outlook.com', 'yahoo.com': 'yahoo.com', 'bigpond.com': 'telstra.com.au' };
function logosOn() { return !!(state.data && state.data.prefs.logos); }
function bankDomain(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9.' ]+/g, ' ').replace(/\s+/g, ' ')} `;
  for (const [d, names] of BANKS) if (names.some((n) => t.includes(` ${n} `))) return d;   // whole words only
  return null;
}
function siteDomain(it) {
  const f = it.fields || {};
  const fromUrl = (v) => { try { return new URL(/^https?:/i.test(v) ? v : `https://${v}`).hostname.replace(/^www\./, ''); } catch { return null; } };
  if (f.url && /\./.test(f.url)) return fromUrl(String(f.url).trim());
  if (it.type === 'email') {
    const dom = String(f.address || '').split('@')[1];
    if (dom) return MAIL[dom.toLowerCase()] || dom.toLowerCase();
    return serviceDomain(f.provider) || serviceDomain(it.title);
  }
  if (['bank', 'card', 'rewards'].includes(it.type)) return bankDomain([f.bank, f.program, it.title].filter(Boolean).join(' '));
  if (['login', 'note', 'wifi', 'taxid', 'document'].includes(it.type) || !TYPES[it.type]) return serviceDomain(it.title) || bankDomain(it.title);
  return null;
}
function siteDomains(it) {
  const out = [];
  const add = (d) => { if (d && !out.includes(d)) out.push(d); };
  add(siteDomain(it));
  add(serviceDomain(it.title)); add(bankDomain(it.title));
  if (it.fields && it.fields.bank) add(bankDomain(it.fields.bank));
  const first = out[0];
  if (first && /\.com\.au$/.test(first)) add(first.replace(/\.com\.au$/, '.com'));   // e.g. apple.com.au → apple.com
  return out;
}
const logoMiss = new Set();     // sites with no logo this session (not saved anywhere)
function logoEl(it, fallback, cls = 'site-logo') {
  if (it.logoId) {
    const wrap = h('span', { class: `${cls} custom`, 'aria-hidden': 'true' });
    const img = h('img', { alt: '' }); wrap.append(img);
    attLoad(it.logoId).then((b) => { img.src = URL.createObjectURL(new Blob([b], { type: 'image/png' })); wrap.classList.add('ok'); })
      .catch(() => { if (wrap.isConnected) wrap.replaceWith(fallback); });
    return wrap;
  }
  if (!logosOn()) return fallback;
  const doms = siteDomains(it).filter((x) => !logoMiss.has(x));
  if (!doms.length) return fallback;
  const d = doms.join('|');
  const tries = doms.flatMap((x) => [`https://${x}/apple-touch-icon.png`, `https://www.${x}/apple-touch-icon.png`,
    `https://www.${x}/apple-touch-icon-precomposed.png`, `https://www.${x}/favicon-192x192.png`, `https://www.${x}/favicon.png`,
    `https://${x}/favicon.ico`, `https://www.${x}/favicon.ico`]);
  const wrap = h('span', { class: cls, 'aria-hidden': 'true' });
  const img = h('img', { alt: '', referrerpolicy: 'no-referrer', decoding: 'async' });
  let n = 0;
  const next = () => {
    if (n >= tries.length) { doms.forEach((x) => logoMiss.add(x)); if (wrap.isConnected) wrap.replaceWith(fallback); return; }
    img.src = tries[n++];
  };
  img.onerror = next;
  img.onload = () => { if (img.naturalWidth < 16) next(); else wrap.classList.add('ok'); };
  wrap.append(img);
  next();
  return wrap;
}

function rowLead(it, showCat) {
  const plain = showCat ? catIcon(typeIcon(it.type), 'ico row-cat') : avatar(it);
  const files = typeDef(it.type).files ? (it.files || []) : [];
  if (files.some((a) => a.type.startsWith('image/') || a.type === 'application/pdf')) {
    const t = h('span', { class: 'row-thumb loading', 'aria-hidden': 'true' });
    frontPicture(it).then(async (pic) => {
      if (!pic) throw new Error('none');
      const fid = await ensureFace(it, pic.att, pic);
      if (fid) { pic = { id: fid, type: 'image/jpeg' }; t.classList.add('face'); }
      const bytes = await attLoad(pic.id);
      t.style.backgroundImage = `url("${URL.createObjectURL(new Blob([bytes], { type: pic.type }))}")`;
      t.classList.remove('loading');
    }).catch(() => { if (t.isConnected) t.replaceWith(logoEl(it, plain)); });
    return t;
  }
  return logoEl(it, plain);
}

function itemRow(it, { showCat = false, from = null, price = false } = {}) {
  const pk = passwordKey(it);
  const pw = pk && it.fields[pk];
  const quick = !price && ['login', 'email', 'wifi'].includes(it.type) ? pw : null;
  let dragged = false;
  const front = h('div', { class: 'row-front' },
    h('button', { class: 'row-main', onclick: () => { if (dragged) return; go('item', { itemId: it.id, from }); } },
      rowLead(it, showCat),
      h('span', { class: 'row-text' },
        h('span', { class: 'row-title' }, it.title, it.fav ? h('span', { class: 'star' }, ' ★') : null),
        h('span', { class: `row-sub ${price && (renewInfo(it) || {}).days <= 7 ? 'soon' : ''}` }, price ? ((renewInfo(it) || {}).text || (SUB_EVERY[it.sub.every] || SUB_EVERY.month)[0])
          : showCat ? [typeDef(it.type).label, itemSubtitle(it)].filter(Boolean).join(' · ') : itemSubtitle(it))),
      h('span', { class: 'row-badges' }, price && it.sub ? [h('span', { class: 'row-price' }, money(it.sub.cost), h('small', {}, `/${({ week: 'wk', fortnight: 'fn', month: 'mth', quarter: 'qtr', year: 'yr' })[it.sub.every] || 'mth'}`))] : null,
        expiryTag(it), price ? null : healthRing(it),
        it.files && it.files.length ? h('span', { class: 'row-att', title: 'Has files' }, icon('attach', 'ico ico-sm'), it.files.length) : null)),
    quick && h('button', { class: 'icon-btn copy-btn', 'aria-label': 'Copy password', onclick: () => { if (!dragged) copy(quick, 'Password copied'); } }, 'Copy'));
  const act = (cls, ic, label, fn) => h('button', { class: `swipe-act ${cls}`, 'aria-label': label, onclick: (e) => { e.stopPropagation(); fn(); } },
    icon(ic, 'ico'), h('span', {}, label));
  const actions = h('div', { class: 'swipe-actions' },
    pw && act('sa-copy', 'copy', 'Copy', () => { copy(pw, 'Password copied'); closeSwipe(); }),
    act('sa-fav', 'fav', it.fav ? 'Unstar' : 'Star', async () => { it.fav = !it.fav; closeSwipe(); render(); await save(); }),
    act('sa-del', 'trash', 'Delete', async () => {
      closeSwipe();
      binItem(it); render(); await save(); undoToast(it);
    }));
  const li = h('li', { class: 'row-item swipe' }, actions, front);

  let x0 = 0, y0 = 0, dx = 0, mode = null, base = 0, width = 0;
  const place = (x, anim) => {
    front.style.transition = actions.style.transition = anim ? 'transform .22s cubic-bezier(.2,.8,.2,1)' : 'none';
    front.style.transform = x ? `translateX(${x}px)` : '';
    actions.style.transform = `translateX(${width + x}px)`;
  };
  front.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; mode = null; dragged = false;
    width = actions.offsetWidth; base = li.classList.contains('open') ? -width : 0;
  });
  front.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!mode) { if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) { mode = 'x'; if (openSwipe && !li.classList.contains('open')) closeSwipe(); } else if (Math.abs(my) > 8) mode = 'y'; }
    if (mode !== 'x') return;
    dragged = true; li.classList.add('swiping');
    dx = Math.min(0, Math.max(-width - 30, base + mx));
    place(dx, false);
  });
  const end = () => {
    if (mode === 'x') {
      const open = dx < -width / 2.5;
      li.classList.toggle('open', open); li.classList.remove('swiping');
      place(open ? -width : 0, true);
      if (open) { buzz(6); openSwipe = () => { li.classList.remove('open'); place(0, true); }; }
      else if (openSwipe && li.classList.contains('open') === false) openSwipe = null;
      setTimeout(() => { dragged = false; }, 50);
    } else if (li.classList.contains('open')) { dragged = true; closeSwipe(); setTimeout(() => { dragged = false; }, 50); }
    x0 = null; mode = null;
  };
  front.addEventListener('pointerup', end);
  front.addEventListener('pointercancel', end);
  requestAnimationFrame(() => { width = actions.offsetWidth; actions.style.transform = `translateX(${width}px)`; });
  return li;
}

// ---------- Search (pull down on the home screen) ----------
function searchText(it) {
  const parts = [it.title, typeDef(it.type).label, itemSubtitle(it)];
  for (const [k, , kind = ''] of itemFields(it)) if (!kind.includes('secret') && it.fields[k]) parts.push(it.fields[k]);
  return parts.join(' ').toLowerCase();
}
function openSearch() {
  const results = h('div', { class: 'search-results' });
  const input = h('input', { class: 'input search', id: 'pull-search', type: 'search', placeholder: 'Search everything', autocomplete: 'off', enterkeyhint: 'search' });
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const items = state.data.items.slice().sort((a, b) => Math.max(b.used || 0, b.updated || 0) - Math.max(a.used || 0, a.updated || 0));
    const rows = q ? items.filter((it) => searchText(it).includes(q)) : items.slice(0, 6);
    results.replaceChildren(
      h('p', { class: 'search-cap' }, q ? `${rows.length} result${rows.length === 1 ? '' : 's'}` : 'Recent'),
      rows.length ? h('ul', { class: 'list' }, rows.slice(0, 40).map((it) => itemRow(it, { showCat: true, from: 'all' })))
        : h('p', { class: 'muted center pad' }, 'Nothing matches.'));
  };
  input.addEventListener('input', draw);
  draw();
  modal('Search', h('div', { class: 'stack search-sheet' }, input, results), (close) => [h('button', { class: 'btn ghost', onclick: close }, 'Close')]);
  setTimeout(() => input.focus(), 60);
  try { localStorage.setItem('oy.pulled', '1'); } catch {}
}

function specialView(k) {
  const items = state.data.items;
  let rows;
  if (k === 'fav') rows = items.filter((it) => it.fav).sort((a, b) => a.title.localeCompare(b.title));
  else if (k === 'expiring') rows = expiringItems();
  else if (k === 'recent') rows = items.slice().sort((a, b) => Math.max(b.used || 0, b.updated || 0) - Math.max(a.used || 0, a.updated || 0)).slice(0, 20);
  else rows = items.slice().sort((a, b) => a.title.localeCompare(b.title));
  const listWrap = h('div', {});
  const drawList = () => {
    const q = (state.query || '').trim().toLowerCase();
    const shown = q ? rows.filter((it) => [it.title, typeDef(it.type).label, itemSubtitle(it)].join(' ').toLowerCase().includes(q)) : rows;
    listWrap.replaceChildren(shown.length
      ? h('ul', { class: 'list' }, shown.map((it) => itemRow(it, { showCat: true, from: k })))
      : h('div', { class: 'empty' }, h('p', { class: 'muted' },
          q ? 'Nothing matches.' : k === 'expiring' ? 'Nothing is expiring in the next 3 months.' : k === 'fav' ? 'No favourites yet. Tap ☆ on any item to add it here.' : 'Nothing saved yet.')));
  };
  drawList();
  return h('div', { class: 'screen' },
    topBar(SPECIAL[k], iconBtn('back', 'Back', () => go('vault', { query: '' })), null, { large: true }),
    h('div', { class: 'content' },
      largeTitle(SPECIAL[k], k),
      k === 'all' && items.length > 0 && healthCard(items, 'all'),
      k === 'all' && items.length > 0 && h('input', { class: 'input search', id: 'all-search', type: 'search', placeholder: 'Search everything', value: state.query || '', autocomplete: 'off',
        oninput: (e) => { state.query = e.target.value; drawList(); } }),
      listWrap));
}

VIEWS.item = () => {
  const it = findItem(state.itemId);
  if (!it) { setTimeout(() => go('vault')); return h('div'); }
  const def = typeDef(it.type);
  if (!it.used || Date.now() - it.used > 60000) { it.used = Date.now(); save(); } // for Recent
  const fieldRows = itemFields(it).map(([k, label, kind = '']) => {
    const v = it.fields[k];
    if (!v || (it.type === 'note' && k === 'note')) return null;      // the note itself is on the notepad page
    const secret = kind.includes('secret');
    const multi = kind.includes('multi');
    const valEl = h(multi ? 'pre' : 'span', { class: `field-val ${secret ? 'masked' : ''}` }, secret ? '••••••••••' : v);
    let shown = !secret;
    const name = label.replace(/ \(.*\)$/, '');
    const side = [];
    if (secret) side.push(h('button', { class: 'eye-btn', 'aria-label': `Show ${name}`, onclick: (e) => {
      e.stopPropagation();
      shown = !shown; valEl.classList.toggle('masked', !shown);
      if (!shown) valEl.textContent = '••••••••••';
      else if (/password|pin|passcode|code/i.test(label) || k === passwordKey(it)) valEl.replaceChildren(colourPw(v));
      else valEl.textContent = v;
      e.currentTarget.replaceChildren(icon(shown ? 'eyeOff' : 'eye', 'ico'));
    } }, icon('eye', 'ico')));
    if (k === 'url') {
      const href = /^https?:\/\//i.test(v) ? v : `https://${v}`;
      side.push(h('a', { class: 'eye-btn', href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Open website', onclick: (e) => e.stopPropagation() }, icon('external', 'ico')));
    }
    const hl = k === passwordKey(it) ? healthRing(it, true) : null;
    const age = k === passwordKey(it) && it.pwAt ? h('span', { class: 'pw-age' }, it.pwGuess
      ? `Saved here ${new Date(it.pwAt).toLocaleDateString('en-AU', { month: 'short', year: 'numeric' })}` : `Changed ${agoText(it.pwAt)}`) : null;
    const row = h('div', { class: 'field tap', role: 'button', tabindex: '0', 'aria-label': `Copy ${name}`,
      onclick: async () => {
        await copy(v, `${name} copied`);
        row.classList.remove('copied'); void row.offsetWidth; row.classList.add('copied');
        setTimeout(() => row.classList.remove('copied'), 1400);
      },
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); row.click(); } } },
      h('div', { class: 'field-label' }, name, hl, age),
      h('div', { class: 'field-body' }, valEl, h('div', { class: 'field-actions' }, side, h('span', { class: 'copy-mark', 'aria-hidden': 'true' }, icon('copy', 'ico ico-copy'), icon('check', 'ico ico-check')))));
    return row;
  }).filter(Boolean);
  return h('div', { class: 'screen' },
    topBar(def.label, iconBtn('back', 'Back', () => go('category', { category: state.from || it.type })),
      h('button', { class: 'icon-btn text', onclick: () => go('edit', { draft: structuredClone(it) }) }, 'Edit')),
    h('div', { class: 'content' },
      h('div', { class: 'item-hero', style: `--c:${COLOURS[typeIcon(it.type)] || 'var(--gold)'}` }),
      h('div', { class: 'item-head' },
        logoEl(it, catIcon(typeIcon(it.type), 'ico item-icon'), 'site-logo big'),
        h('div', {}, h('h1', {}, it.title), h('p', { class: 'muted small head-sub' }, `Updated ${new Date(it.updated || Date.now()).toLocaleDateString('en-AU')}`, expiryTag(it, true))),
        h('button', { class: `star-btn ${it.fav ? 'on' : ''}`, 'aria-label': 'Favourite', onclick: async () => {
          it.fav = !it.fav; render(); await save();
        } }, it.fav ? '★' : '☆')),
      it.type === 'card' && cardFace(it),
      leakBanner(it),
      it.type === 'wifi' ? wifiPage(it) : it.type === 'passport' ? passportBook(it) : it.type === 'licence' ? licencePage(it) : it.type === 'medicare' ? medicarePage(it) : it.type === 'bank' ? bankPage(it) : it.type === 'note' ? notePage(it) : isWalletCat(it.type) ? walletBack(it) : (ID_TITLES[it.type] || typeDef(it.type).files) && docFront(it),
      def.files && modeToggle(it.mode || 'details', async (m) => { it.mode = m; render(); await save(); }),
      def.files && attachmentsBlock(it),
      !(def.files && it.mode === 'files') && !(it.type === 'note' && !fieldRows.filter(Boolean).length) &&
        h('div', { class: 'card' }, fieldRows.length ? fieldRows : h('p', { class: 'muted pad' }, 'No details yet.')),
      !(def.files && it.mode === 'files') && fieldRows.filter(Boolean).length > 0 && h('p', { class: 'tap-hint' }, 'Tap any detail to copy it'),
      it.sub && it.sub.cost > 0 && h('section', { class: 'card sub-box' },
        h('div', {}, h('span', { class: 'cf-cap' }, 'Subscription'), h('b', {}, `${money(it.sub.cost)} `, h('span', { class: 'muted' }, (SUB_EVERY[it.sub.every] || SUB_EVERY.month)[0].toLowerCase()))),
        renewTag(it),
        nextRenewal(it) && h('button', { class: 'mini', onclick: () => calendarReminders([it]) }, 'Remind me')),
      (it.history || []).length > 0 && historyBlock(it),
      expiryOf(it) && h('button', { class: 'btn outline', onclick: () => calendarReminders([it]) }, icon('recent', 'ico'), 'Add renewal reminder to Calendar'),
      h('button', { class: 'btn danger-outline', onclick: async () => {
        binItem(it); go('category', { category: state.from || it.type }); await save(); undoToast(it);
      } }, 'Delete item')));
};

VIEWS.edit = () => {
  const d = state.draft;
  const def = typeDef(d.type);
  const isNew = !findItem(d.id);
  const title = h('input', { class: 'input', id: 'f-title', placeholder: `Name (e.g. ${EXAMPLE_NAMES[d.type] || 'My ' + def.one})`, value: d.title, autocomplete: 'off' });
  const inputs = {};
  const fieldEls = itemFields(d).map(([k, label, kind = '']) => {
    const secret = kind.includes('secret');
    const multi = kind.includes('multi');
    let control;
    if (multi) {
      control = h('textarea', { class: 'input', id: `f-${k}`, rows: k === 'note' ? 8 : 3, placeholder: label, autocomplete: 'off', spellcheck: k === 'note' ? 'true' : 'false' });
      control.value = d.fields[k] || '';
      inputs[k] = control;
    } else if (secret) {
      const p = passwordInput({ id: `f-${k}`, placeholder: label, value: d.fields[k] || '', autocomplete: (d.type === 'card' && CC_AUTO[k]) || 'off' });
      inputs[k] = p.input;
      const isPw = k === 'password' && d.type !== 'rewards';
      const extra = isPw ? [h('button', { type: 'button', class: 'mini', onclick: () => openGenerator((pw) => { p.input.value = pw; p.input.type = 'text'; p.input.dispatchEvent(new Event('input')); }) }, 'Generate')] : [];
      control = h('div', {}, h('div', { class: 'with-btn' }, p.el, ...extra), isPw ? strengthBar(p.input) : null);
      if (isPw) setTimeout(() => p.input.dispatchEvent(new Event('input')));
    } else {
      control = h('input', { class: 'input', id: `f-${k}`, placeholder: label, value: d.fields[k] || '', autocomplete: (d.type === 'card' && CC_AUTO[k]) || 'off',
        inputmode: ['bsb', 'abn', 'acn', 'memberNumber'].includes(k) ? 'numeric' : null,
        type: 'text', autocapitalize: ['url', 'address', 'username'].includes(k) ? 'off' : null,
        ...(k === 'url' ? { inputmode: 'url' } : k === 'address' ? { inputmode: 'email' } : {}) });
      inputs[k] = control;
    }
    if ((state.scanned || []).includes(k)) (inputs[k] || control).classList.add('scanned');
    return h('label', { class: 'form-field' }, h('span', { class: 'field-label' }, label.replace(/ \(.*\)$/, '')), control);
  });
  state.scanned = null;
  const keep = () => { d.title = title.value; for (const [k, el] of Object.entries(inputs)) d.fields[k] = el.value; };
  const sc = SC.SCANNERS[d.type];
  const scanBtn = sc && !(def.files && d.mode === 'files') && h('button', { type: 'button', class: 'scan-btn', onclick: () => { keep(); scanInto(d); } },
    icon('camera', 'ico'), h('span', {}, h('b', {}, `Scan your ${sc.what}`), h('span', {}, 'Fills in the details from a photo. Read on this phone — never uploaded.')));
  const submit = async (e) => {
    e.preventDefault();
    const t = title.value.trim();
    if (!t) return toast('Give it a name', 'err');
    const fields = {};
    const filesOnly = def.files && d.mode === 'files';
    if (filesOnly) for (const [k, v] of Object.entries(d.fields)) { if (String(v).trim()) fields[k] = v; } // details are hidden, not deleted
    else for (const [k, el] of Object.entries(inputs)) { const v = el.value.trim(); if (v) fields[k] = el.tagName === 'TEXTAREA' ? el.value : v; }
    for (const id of d._removed || []) await attRemove(id).catch(() => {});
    const before = findItem(d.id);
    const item = { ...d, title: t, fields, files: d.files || [], updated: Date.now() };
    if (!item.created) item.created = Date.now();
    readSub(item);
    if (before) item.history = recordHistory(before, fields, itemFields(before));
    const pk = passwordKey(item);
    const pwChanged = !!(pk && fields[pk] && (!before || before.fields[pk] !== fields[pk]));
    if (pwChanged) { item.pwAt = Date.now(); delete item.pwGuess; delete item.pwned; }
    if (before && (item.history || []).some((x) => x.at > Date.now() - 2000 && x.k === passwordKey(before))) delete item.pwned;
    delete item._added; delete item._removed;
    const idx = state.data.items.findIndex((x) => x.id === item.id);
    if (idx >= 0) state.data.items[idx] = item; else state.data.items.push(item);
    go('item', { itemId: item.id, draft: null });
    await save();
    toast('Saved');
    if (pwChanged) checkOneLeak(item);
  };
  return h('div', { class: 'screen' },
    topBar(isNew ? `New ${def.one}` : 'Edit',
      h('button', { class: 'icon-btn text', onclick: async () => {
        await discardDraftFiles(d);
        isNew ? go('category', { category: d.type }) : go('item', { itemId: d.id });
      } }, 'Cancel'),
      null),
    h('form', { class: 'content stack', onsubmit: submit, novalidate: true },
      def.files && modeToggle(d.mode || 'details', (m) => {
        // keep what was typed so far, then redraw with the chosen mode
        d.title = title.value;
        for (const [k, el] of Object.entries(inputs)) d.fields[k] = el.value;
        d.mode = m; render();
      }),
      scanBtn,
      h('label', { class: 'form-field' }, h('span', { class: 'field-label' }, 'Name'), title),
      logoPicker(d, () => { d.title = title.value; for (const [k, el] of Object.entries(inputs)) d.fields[k] = el.value; }),
      !(def.files && d.mode === 'files') && fieldEls,
      !(def.files && d.mode === 'files') && h('button', { type: 'button', class: 'btn link edit-fields', onclick: () => {
        d.title = title.value;
        for (const [k, el] of Object.entries(inputs)) d.fields[k] = el.value;
        fieldEditor(d, () => render());
      } }, '+ Add, edit or delete fields'),
      def.files && draftAttachments(d),
      SUB_TYPES(d.type) && subEditor(d),
      h('button', { class: 'btn gold big', type: 'submit' }, 'Save')));
};
const CC_AUTO = { number: 'cc-number', cvv: 'cc-csc', expiry: 'cc-exp', holder: 'cc-name' };
// Take a photo (or choose one), read it on the phone and fill in the empty details
async function scanInto(d) {
  const file = await new Promise((res) => {
    const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => { res(inp.files[0]); inp.remove(); } });
    document.body.append(inp); inp.click();
  });
  if (!file) return;
  const msg = h('p', {}, 'Reading…'), fill = h('span', {});
  const o = h('div', { class: 'busy scan-busy' }, h('div', { class: 'spinner' }), msg, h('div', { class: 'scan-bar' }, fill));
  document.body.append(o);
  let found;
  try {
    found = await SC.scanPhoto(d.type, file, (f, m) => { msg.textContent = m; fill.style.width = `${Math.round(f * 100)}%`; });
  } catch (e) {
    console.warn(e); o.remove();
    return toast('Couldn’t read that photo on this phone', 'err');
  }
  const keys = new Set(itemFields(d).map(([k]) => k));
  const filled = [];
  for (const [k, v] of Object.entries(found)) {
    if (!v || !keys.has(k) || String(d.fields[k] || '').trim()) continue;
    d.fields[k] = v; filled.push(k);
  }
  if (!String(d.title || '').trim() && filled.includes(SC.SCANNERS[d.type].need)) {
    const f = d.fields, digits = String(f.number || '').replace(/\D/g, '');
    const bank = BANK_NAME[bankDomain(String(found._text || '').replace(/\n/g, ' '))];
    d.title = d.type === 'card' ? [bank, ({ VISA: 'Visa', AMEX: 'Amex' })[cardNetwork(digits)] || cardNetwork(digits) || 'card'].filter(Boolean).join(' ')
      : d.type === 'licence' ? `${f.state ? f.state + ' ' : ''}driver licence`
      : d.type === 'passport' ? `${f.nationality ? f.nationality + ' ' : ''}passport` : 'Medicare card';
  }
  if (typeDef(d.type).files) {                  // keep the photo too: it shows as the card's picture
    try {
      const prep = await prepareFile(file);
      const att = { id: uid(), name: prep.name, type: prep.type, size: prep.bytes.length, added: Date.now() };
      await attSave(att.id, prep.bytes);
      d.files = d.files || []; d._added = d._added || [];
      d.files.push(att); d._added.push(att.id);
    } catch (e) { console.warn(e); }
    d.mode = 'details';
  }
  o.remove();
  state.scanned = filled;
  render();
  toast(filled.length ? `Filled in ${filled.length} detail${filled.length > 1 ? 's' : ''} — please check them` : 'Couldn’t pick out the details. Try again in good light, with the card filling the photo.', filled.length ? '' : 'err');
}
const EXAMPLE_NAMES = { login: 'Netflix', email: 'Personal Gmail', passport: 'My passport', medicare: 'Family Medicare', card: 'CommBank Visa',
  bank: 'Everyday account', rewards: 'Flybuys', licence: 'NSW driver licence', taxid: 'My TFN', wifi: 'Home Wi‑Fi', note: 'Locker code', document: 'Birth certificate' };

function openGenerator(onUse) {
  const opts = { length: 20, upper: true, lower: true, digits: true, symbols: true };
  const out = h('div', { class: 'gen-out mono' });
  const lenLabel = h('span', {}, '');
  let current = '';
  const regen = () => { current = C.generatePassword(opts); out.replaceChildren(colourPw(current)); lenLabel.textContent = `Length: ${opts.length}`; };
  const slider = h('input', { type: 'range', min: 8, max: 64, value: opts.length, oninput: (e) => { opts.length = +e.target.value; regen(); } });
  const toggle = (key, label) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: opts[key], onchange: (e) => { opts[key] = e.target.checked; regen(); } }), h('span', {}, label));
  regen();
  modal('Password generator', h('div', { class: 'stack' },
    out,
    h('div', { class: 'pw-key' }, h('span', {}, 'abc letters'), h('span', {}, h('b', { class: 'pw-num' }, '123'), ' numbers'), h('span', {}, h('b', { class: 'pw-sym' }, '#!?'), ' symbols')),
    h('button', { type: 'button', class: 'btn outline', onclick: regen }, '↻ New one'),
    lenLabel, slider,
    h('div', { class: 'toggles' }, toggle('upper', 'A–Z'), toggle('lower', 'a–z'), toggle('digits', '0–9'), toggle('symbols', '!@#'))),
  (close) => [
    h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
    h('button', { class: 'btn gold', onclick: () => { onUse(current); close(); } }, 'Use this')
  ]);
}

VIEWS.settings = () => {
  const prefs = state.data.prefs;
  const lockSel = h('select', { class: 'input', onchange: async (e) => { prefs.lockMinutes = +e.target.value; resetIdle(); await save(); toast('Saved'); } },
    [1, 2, 5, 10, 15, 30].map((m) => h('option', { value: m, selected: prefs.lockMinutes === m }, `${m} minute${m > 1 ? 's' : ''}`)));

  const bioRow = () => {
    const on = !!bioRecord();
    const sw = h('button', { class: `switch ${on ? 'on' : ''}`, role: 'switch', 'aria-checked': String(on), 'aria-label': 'Unlock with Face ID or fingerprint',
      onclick: async () => {
        if (on) { bioDisable(); render(); return toast('Face ID unlock turned off'); }
        if (PREVIEW || state.account.id === 'sample') return toast('Face ID works in the real app on your phone');
        try { await bioEnable(); render(); toast('Face ID unlock is on'); }
        catch (e) { if (e && e.name !== 'NotAllowedError') toast(e.message || 'Could not turn on Face ID', 'err'); }
      } }, h('span', { class: 'knob' }));
    return h('div', { class: 'setting-row static' },
      h('span', {}, h('span', { class: 'setting-label' }, 'Face ID / fingerprint'), h('span', { class: 'setting-sub' }, 'Unlock with your face or finger on this device')), sw);
  };
  const changePw = () => {
    const cur = passwordInput({ placeholder: 'Current master password', autocomplete: 'current-password' });
    const n1 = passwordInput({ placeholder: 'New master password', autocomplete: 'new-password' });
    const n2 = passwordInput({ placeholder: 'Type it again', autocomplete: 'new-password' });
    modal('Change master password', h('div', { class: 'stack' }, cur.el, n1.el, strengthBar(n1.input), n2.el), (close) => [
      h('button', { class: 'btn ghost', onclick: close }, 'Cancel'),
      h('button', { class: 'btn gold', onclick: async () => {
        if (n1.input.value.length < 10 || C.strength(n1.input.value) < 2) return toast('Choose a stronger password (10+ characters)', 'err');
        if (n1.input.value !== n2.input.value) return toast('The new passwords do not match', 'err');
        try { await withBusy('Checking…', () => C.unlockWithPassword(state.file, cur.input.value)); }
        catch { return toast('Current password is wrong', 'err'); }
        await withBusy('Updating…', async () => { await C.changePassword(state.file, state.session, n1.input.value); await persistKeysOnly(); });
        close(); toast('Master password changed');
      } }, 'Change')
    ]);
  };

  const newRecovery = async () => {
    if (!(await confirmBox('Make a new recovery key?', 'Your old recovery key will stop working. You will need to save the new one.', 'Make new key'))) return;
    const rk = await withBusy('Creating…', async () => { const k = await C.rotateRecoveryKey(state.file, state.session); await persistKeysOnly(); return k; });
    state.recoveryKey = rk; go('recovery');
  };

  const removeFromDevice = async () => {
    if (!(await confirmBox('Remove from this device?', isDrive()
      ? 'The copy on this phone or computer will be removed. Your vault stays safe in your Google Drive.'
      : 'This deletes your vault from this device. Without a backup file it cannot be recovered.', 'Remove', true))) return;
    await S.local.del(state.account.id);
    await S.local.del(baseKey(state.account.id)).catch(() => {});
    bioDisable();
    S.signOut(); S.rememberAccount(null);
    C.lockSession(state.session);
    Object.assign(state, { account: null, file: null, session: null, data: null });
    go('welcome'); toast('Removed from this device');
  };

  const switchRow = (label, sub, on, onToggle) => {
    const sw = h('button', { class: `switch ${on ? 'on' : ''}`, role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: onToggle }, h('span', { class: 'knob' }));
    return h('div', { class: 'setting-row static' }, h('span', {}, h('span', { class: 'setting-label' }, label), h('span', { class: 'setting-sub' }, sub)), sw);
  };
  const leaveOn = prefs.lockOnLeave !== false;
  const section = (title, ...rows) => h('section', { class: 'card' }, h('h2', { class: 'section-title' }, title), ...rows);
  const rowBtn = (label, sub, onclick, cls = '') => h('button', { class: `setting-row ${cls}`, onclick },
    h('span', {}, h('span', { class: 'setting-label' }, label), sub && h('span', { class: 'setting-sub' }, sub)), h('span', { class: 'chev' }, '›'));

  // Settings is split into tabs so the page fits one screen; only the list under the tabs scrolls
  const TABS = [['general', 'General'], ['look', 'Look'], ['security', 'Security'], ['alerts', 'Alerts'], ['backup', 'Backup']];
  const tab = TABS.some(([k]) => k === state.settingsTab) ? state.settingsTab : 'general';
  const binN = (state.data.bin || []).length;
  const panes = {
    general: () => [
      section('Account',
        h('div', { class: 'setting-row static' }, h('span', {},
          h('span', { class: 'setting-label' }, isDrive() ? state.account.email : 'This device only'),
          h('span', { class: 'setting-sub' }, isDrive() ? (S.hasToken() ? 'Vault stored encrypted in your Google Drive' : 'Signed out of Google for now — changes wait on this device') : 'Vault stored encrypted on this device'))),
        !isDrive() && S.driveConfigured && state.account.id !== 'sample' && rowBtn('Turn on Google Drive sync', 'Keep an encrypted copy in your own Google Drive, and use it on other devices', async () => {
          if (await confirmBox('Turn on Google Drive sync?', 'You’ll sign in with Google, then unlock OY! again to finish. Your vault stays encrypted, so Google can’t read it.', 'Continue')) S.signIn(null, 'link');
        }),
        isDrive() && !S.hasToken() && rowBtn('Reconnect Google Drive', 'Sign in again so your changes sync', reconnectDrive),
        h('label', { class: 'setting-row static' }, h('span', { class: 'setting-label' }, 'Your name'),
          h('input', { class: 'input name-input', id: 'set-name', value: prefs.name || '', placeholder: 'For the greeting', maxlength: 24, autocomplete: 'given-name',
            onchange: async (e) => { prefs.name = e.target.value.trim(); await save(); toast('Saved'); } }))),
      section('This device',
        rowBtn('Lock now', null, () => { clearClipboard(true); lock('Locked'); }),
        rowBtn('Quick tour', 'Three tips for getting around', showTour),
        rowBtn('Remove vault from this device', null, removeFromDevice, 'danger-text')),
      h('p', { class: 'note center' }, 'OY! v1.0 · AES‑256 encryption on your device')],
    look: () => [
      section('Theme', themeDropdown(),
        h('div', { class: 'setting-row static appearance-row' }, h('span', {}, h('span', { class: 'setting-label' }, 'Appearance'), h('span', { class: 'setting-sub' }, 'Auto follows your phone')),
          h('div', { class: 'seg seg-sm', role: 'radiogroup', 'aria-label': 'Appearance' },
            [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => h('button', { type: 'button', role: 'radio',
              'aria-checked': String(savedAppearance() === v), class: `seg-opt ${savedAppearance() === v ? 'on' : ''}`,
              onclick: () => { setAppearance(v); render(); } }, l)))),
        h('div', { class: 'setting-row static appearance-row' }, h('span', { class: 'setting-label' }, 'Text size'),
          h('div', { class: 'seg seg-sm', role: 'radiogroup', 'aria-label': 'Text size' },
            TEXT_SIZES.map(([v, l]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(savedText() === v),
              class: `seg-opt ${savedText() === v ? 'on' : ''}`, onclick: () => { setText(v); render(); } }, l))))),
      section('Screen',
        iconStyleDropdown(),
        switchRow('Home shortcuts', 'Search bar, things that need you and quick copy on the home screen', homeShortcuts(), async () => { prefs.homeShortcuts = !homeShortcuts(); render(); await save(); }),
        switchRow('Glass effect', 'See-through panels over a soft colour glow', savedGlass(), () => { setGlass(!savedGlass()); render(); }),
        switchRow('Show website & bank logos', 'Asks each website or bank for its own logo. They can see a logo was requested, but never your details.', logosOn(), async () => { prefs.logos = !logosOn(); render(); await save(); }))],
    security: () => [
      section('Unlock',
        bioRow(),
        switchRow('Lock when I leave the app', 'Locks as soon as you switch apps or lock your phone', leaveOn, async () => { prefs.lockOnLeave = !leaveOn; render(); await save(); }),
        h('label', { class: 'setting-row static' }, h('span', { class: 'setting-label' }, leaveOn ? 'While open, lock after' : 'Auto-lock after'), lockSel)),
      section('Getting back in',
        rowBtn('Change master password', null, changePw),
        rowBtn('New recovery key', 'Use if you lost the old one', newRecovery),
        rowBtn('Emergency kit', 'A printable sheet so family can get in if they ever need to', () => go('kit')))],
    alerts: () => [
      section('Warnings',
        switchRow('Check for leaked passwords', 'Weekly, and whenever you save a password', prefs.autoBreach !== false, async () => { prefs.autoBreach = prefs.autoBreach === false; render(); await save(); }),
        switchRow('Renewal alerts', 'A warning on the home screen and when you open OY! as a passport, licence, Medicare card or other document gets close to expiring', prefs.expiryAlerts !== false, async () => { prefs.expiryAlerts = prefs.expiryAlerts === false; render(); await save(); })),
      section('Travel mode',
        switchRow('Travel mode', travelOn() ? 'On — hidden folders need your master password to come back' : 'Hide chosen folders before a trip',
          travelOn(), () => (travelOn() ? travelTurnOff() : travelTurnOn())),
        rowBtn('Folders to hide', (() => {
          const t = prefs.travel && prefs.travel.hide;
          if (!t) return 'Bank accounts, cards and more';
          return t.length ? t.map((k) => typeDef(k).label).join(', ') : 'None chosen';
        })(), () => (travelOn() ? toast('Turn travel mode off to change this') : travelPicker())))],
    backup: () => [
      section('Backup',
        rowBtn('Export encrypted backup', state.data.prefs.lastBackup ? `Last backup ${agoText(state.data.prefs.lastBackup)} · opens only with your master password` : 'Opens only with your master password', exportBackup),
        isDrive() && rowBtn('Earlier versions', 'Go back to a daily copy from the last 14 days', earlierVersions),
        rowBtn('Restore from backup', 'Replaces what is in your vault now', () => restoreBackup({ replacingCurrent: true })),
        rowBtn('Import passwords', 'From Apple Passwords, Chrome or Bitwarden', importSheet)),
      section('Tidy up',
        rowBtn('Recently deleted', `${binN} item${binN === 1 ? '' : 's'} · kept for ${BIN_DAYS} days`, () => go('bin')),
        rowBtn('Find duplicates', (() => { const n = findDuplicates().length; return n ? `${n} possible duplicate${n > 1 ? 's' : ''}` : 'None right now'; })(), () => go('dupes', { dupesBack: { screen: 'settings' } })),
        rowBtn('Subscriptions', subsTotal() ? `${money(subsTotal())} a month` : 'Track what you pay for each month', () => go('category', { category: 'subs', from: null })))]
  };
  let body;
  try { body = panes[tab](); }
  catch (e) { console.warn('Settings tab failed', e); body = [h('p', { class: 'note center' }, 'This section could not open. Try another tab.')]; }

  return h('div', { class: 'screen settings' },
    topBar('Settings', iconBtn('back', 'Back', () => go('vault')), null),
    h('div', { class: 'settings-tabs', role: 'tablist', 'aria-label': 'Settings sections' },
      TABS.map(([k, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), class: `settings-tab ${k === tab ? 'on' : ''}`,
        onclick: () => { state.settingsTab = k; render(); } }, l))),
    h('div', { class: 'settings-pane', role: 'tabpanel' }, ...body));
};

// ---------------- Boot ----------------
if (!PREVIEW && 'serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
if (PREVIEW) document.body.classList.add('preview');
applyTheme(savedTheme());
applyIconStyle(savedIconStyle());
applyGlass(savedGlass());
applyText(savedText());
document.body.prepend(h('div', { class: 'glow-backdrop', 'aria-hidden': 'true' }, h('span', { class: 'blob b1' }), h('span', { class: 'blob b2' }), h('span', { class: 'blob b3' })));
render();
boot();

// Start-up: finish a Google sign-in we just came back from, or reopen the remembered vault
async function boot() {
  if (PREVIEW) return;
  let r = null;
  try { r = await S.takeRedirect(); } catch (e) { r = { error: 'Could not finish signing in to Google. Please try again.' }; }
  if (r) {
    if (r.error) toast(r.error, 'err');
    const acc = r.account;
    if (r.intent === 'link') {
      if (acc) state.pendingLink = acc;
      await startLocal();
      if (acc) toast('Unlock to finish turning on Google Drive sync');
      return;
    }
    if (acc) return openDrive(acc);
    const rem = S.rememberedAccount();
    if (rem && rem.id !== 'local' && r.silent) return openDrive(rem); // couldn't refresh quietly: open offline copy
    return;
  }
  const rem = S.rememberedAccount();
  if (!rem) return;
  if (rem.id === 'local') return startLocal();
  if (!S.driveConfigured) return;
  if (S.hasToken()) return openDrive(rem);
  // New session: refresh the Google sign-in quietly once, then open the vault
  let tried = false;
  try { tried = sessionStorage.getItem('oy.silent') === '1'; sessionStorage.setItem('oy.silent', '1'); } catch {}
  if (!tried && navigator.onLine) return S.signIn(rem.email, 'signin', { silent: true });
  return openDrive(rem);
}
