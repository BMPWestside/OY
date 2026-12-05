// OY! camera scan: reads a photo of a card or ID on this device.
// The text reader (Tesseract, Apache-2.0) runs inside the app; the photo is never uploaded.

const VENDOR = 'vendor/tesseract/';
let workerP = null;
let onProgress = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load the text reader'));
    document.head.append(s);
  });
}

async function getWorker() {
  if (!workerP) {
    workerP = (async () => {
      const base = new URL(VENDOR, document.baseURI).href;
      if (!window.Tesseract) await loadScript(base + 'tesseract.min.js');
      return window.Tesseract.createWorker('eng', 1, {
        workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true,
        workerBlobURL: false,                       // the app's security policy blocks blob: scripts
        logger: (m) => { if (onProgress) onProgress(m); }
      });
    })().catch((e) => { workerP = null; throw e; });
  }
  return workerP;
}

// Big phone photos are slow to read: shrink, turn grey and stretch the contrast
async function prepare(file, invert = false) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  let lo = 255, hi = 0;
  const grey = new Uint8ClampedArray(p.length / 4);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    grey[j] = v; if (v < lo) lo = v; if (v > hi) hi = v;
  }
  const span = Math.max(1, hi - lo);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    let v = ((grey[j] - lo) / span) * 255;
    if (invert) v = 255 - v;
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** Read the text in a photo. progress(fraction, message) is called while it works. */
export async function readText(file, progress, { invert = false, whitelist = '' } = {}) {
  onProgress = (m) => {
    if (!progress) return;
    if (m.status === 'recognizing text') progress(0.3 + m.progress * 0.7, 'Reading…');
    else progress(Math.min(0.3, (m.progress || 0) * 0.3), 'Getting the reader ready (first time only)…');
  };
  const worker = await getWorker();
  await worker.setParameters({ tessedit_char_whitelist: whitelist, preserve_interword_spaces: '0' });
  const canvas = await prepare(file, invert);
  const { data } = await worker.recognize(canvas);
  onProgress = null;
  return data.text || '';
}

// ---------- Making sense of the text ----------
const MON = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const pad = (n) => String(n).padStart(2, '0');
// Digits that the reader often mistakes for letters
function digitsFix(s) { return s.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2'); }
function luhn(n) {
  let sum = 0, alt = false;
  for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; }
  return sum % 10 === 0;
}
function lines(text) { return String(text).split(/\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean); }

/** Every date in the text, as { d: Date, text: 'dd/mm/yyyy' } */
function dates(text) {
  const out = [];
  const t = String(text).toUpperCase();
  for (const m of t.matchAll(/\b(\d{1,2})\s*[\/.\- ]\s*(\d{1,2})\s*[\/.\- ]\s*((?:19|20)\d{2})\b/g)) {
    const day = +m[1], mon = +m[2], y = +m[3];
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12) out.push({ d: new Date(y, mon - 1, day), text: `${pad(day)}/${pad(mon)}/${y}` });
  }
  for (const m of t.matchAll(/\b(\d{1,2})\s*[\-. ]?\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?\s*[\-. ]?\s*((?:19|20)\d{2})\b/g)) {
    const day = +m[1], mon = MON[m[2]], y = +m[3];
    if (day >= 1 && day <= 31) out.push({ d: new Date(y, mon - 1, day), text: `${pad(day)}/${pad(mon)}/${y}` });
  }
  return out;
}

const NAME_STOP = new Set(('VISA DEBIT CREDIT MASTERCARD MASTER CARD BANK VALID THRU FROM UNTIL MEMBER SINCE PLATINUM GOLD SILVER REWARDS PLUS ' +
  'SIGNATURE WORLD ELITE BUSINESS CLASSIC EXPIRES EXPIRY END GOOD ELECTRONIC USE ONLY CONTACTLESS AUSTRALIA AUSTRALIAN NEW SOUTH WALES ' +
  'VICTORIA QUEENSLAND WESTERN TASMANIA NORTHERN TERRITORY CAPITAL DRIVER DRIVERS LICENCE LICENSE CARD NUMBER NO DATE OF BIRTH ADDRESS ' +
  'CLASS CONDITIONS MEDICARE PASSPORT GOVERNMENT COMMONWEALTH COMMBANK ANZ NAB WESTPAC ING MACQUARIE AMERICAN EXPRESS AMEX DEBITCARD ' +
  'NSW VIC QLD SA WA TAS ACT NT PHOTO SIGNATURE DONOR ORGAN TRANSPORT ROADS MARITIME SERVICE EVERYDAY SAVINGS ACCOUNT HOLDER NAME ' +
  'STREET ST ROAD RD AVENUE AVE DRIVE DR COURT CT PLACE PL LANE LN WAY CRESCENT CRES PARADE HWY HIGHWAY UNIT').split(' '));
// Card-network words printed on the same line as the name
const MARKS = /^(?:(?:VISA|MASTERCARD|DEBIT|CREDIT|PLATINUM|AMEX)\s+)+|(?:\s+(?:VISA|MASTERCARD|DEBIT|CREDIT|PLATINUM|AMEX))+$/gi;
function nameLines(text) {
  return lines(text).map((l) => l.replace(/[^A-Za-z' ,.-]/g, ' ').replace(/\s+/g, ' ').trim().replace(MARKS, '').trim())
    .filter((l) => {
      const words = l.replace(/[,.]/g, ' ').split(' ').filter(Boolean);
      return words.length >= 2 && words.length <= 4 && l.length >= 5 && l.length <= 32 &&
        words.every((w) => w.length >= 2 || /^[A-Z]$/.test(w)) && !words.some((w) => NAME_STOP.has(w.toUpperCase())) &&
        words.filter((w) => w === w.toUpperCase()).length >= words.length - 1;
    });
}
function tidyName(n) {
  if (/,/.test(n)) { const [last, first] = n.split(',').map((s) => s.trim()); if (first) n = `${first} ${last}`; }
  return n.replace(/\s+/g, ' ').trim();
}

export function parseCard(text) {
  const out = {};
  const T = String(text);
  // card number: 13–19 digits, allowing spaces, fixing look-alike letters, and passing the Luhn check
  const cands = [];
  for (const m of T.matchAll(/(?:[0-9OoIlSBZ|][ \-]{0,3}){13,22}/g)) {
    const raw = m[0].trim();
    if ((raw.match(/\d/g) || []).length < 10) continue;
    const n = digitsFix(raw).replace(/\D/g, '');
    for (const len of [16, 15, 19, 14, 13]) if (n.length >= len) for (let i = 0; i + len <= n.length; i++) cands.push(n.slice(i, i + len));
  }
  const num = cands.find((n) => n.length === 16 && luhn(n)) || cands.find((n) => luhn(n) && /^[3-6]/.test(n));
  if (num) out.number = num.length === 15 ? num.replace(/^(\d{4})(\d{6})(\d{5})$/, '$1 $2 $3') : num.replace(/(\d{4})(?=\d)/g, '$1 ');
  // expiry MM/YY: the latest date on the card (the other may be "member since")
  let best = null;
  for (const m of T.matchAll(/\b(0[1-9]|1[0-2])\s*[\/\-]\s*((?:20)?\d{2})\b/g)) {
    const y = m[2].length === 2 ? 2000 + +m[2] : +m[2];
    if (y < 2015 || y > 2050) continue;
    const v = y * 12 + +m[1];
    if (!best || v > best.v) best = { v, text: `${m[1]}/${String(y).slice(-2)}` };
  }
  if (best) out.expiry = best.text;
  const names = nameLines(T);
  if (names.length) out.holder = tidyName(names[names.length - 1]).toUpperCase();
  return out;
}

const STATES = [['NSW', /\bNSW\b|NEW SOUTH WALES/], ['VIC', /\bVIC\b|VICTORIA/], ['QLD', /\bQLD\b|QUEENSLAND/], ['WA', /\bWA\b|WESTERN AUSTRALIA/],
  ['SA', /\bSA\b|SOUTH AUSTRALIA/], ['TAS', /\bTAS\b|TASMANIA/], ['ACT', /\bACT\b|AUSTRALIAN CAPITAL/], ['NT', /\bNT\b|NORTHERN TERRITORY/]];

export function parseLicence(text) {
  const out = {};
  const T = String(text).toUpperCase();
  const st = STATES.find(([, re]) => re.test(T));
  if (st) out.state = st[0];
  let m = T.match(/LICEN[CS]E\s*(?:NO|NUMBER|#)?\.?\s*:?\s*([A-Z0-9]{5,10})\b/);
  if (m && /\d/.test(m[1])) out.number = digitsFix(m[1]).replace(/[^A-Z0-9]/g, '');
  m = T.match(/CARD\s*(?:NO|NUMBER|#)\.?\s*:?\s*([A-Z0-9 ]{6,14})/);
  if (m) { const c = digitsFix(m[1]).replace(/\s/g, ''); if (/^\d{6,12}$/.test(c)) out.cardNumber = c; }
  if (!out.number) {
    const nums = [...T.matchAll(/\b\d{6,10}\b/g)].map((x) => x[0]).filter((x) => x !== out.cardNumber);
    if (nums.length) out.number = nums[0];
  }
  m = T.match(/CLASS\s*:?\s*([A-Z]{1,2}(?:\s*,\s*[A-Z]{1,2})*)\b/);
  if (m) out.class = m[1].replace(/\s/g, '');
  const ds = dates(T).sort((a, b) => b.d - a.d);
  if (ds.length && ds[0].d > new Date()) out.expiry = ds[0].text;
  const names = nameLines(text);
  if (names.length) out.fullName = titleCase(tidyName(names[0]));
  return out;
}

export function parseMedicare(text) {
  const out = {};
  const T = String(text);
  for (const m of T.matchAll(/(\d{4})\s*(\d{5})\s*(\d)\b/g)) { out.number = `${m[1]} ${m[2]} ${m[3]}`; break; }
  if (!out.number) { const m = digitsFix(T).replace(/[^\d\n ]/g, '').match(/(\d{4})\s*(\d{5})\s*(\d)/); if (m) out.number = `${m[1]} ${m[2]} ${m[3]}`; }
  const people = [];
  for (const l of lines(T)) {
    const m = l.match(/^([1-9])\s+([A-Z][A-Z' .-]{2,40})$/);
    if (m) people.push(`${m[1]}  ${titleCase(m[2].trim())}`);
  }
  if (people.length) out.members = people.join('\n');
  const v = T.toUpperCase().match(/VALID\s*TO\s*:?\s*(\d{1,2})\s*[\/\-]\s*(\d{2,4})/) || T.match(/\b(0[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/);
  if (v) out.validTo = `${pad(+v[1])}/${v[2].length === 2 ? '20' + v[2] : v[2]}`;
  return out;
}

const NATIONS = { AUS: 'Australian', NZL: 'New Zealander', IND: 'Indian', GBR: 'British', USA: 'American', CAN: 'Canadian', CHN: 'Chinese',
  PHL: 'Filipino', LKA: 'Sri Lankan', NPL: 'Nepalese', PAK: 'Pakistani', BGD: 'Bangladeshi', MYS: 'Malaysian', SGP: 'Singaporean', FJI: 'Fijian', VNM: 'Vietnamese', IRL: 'Irish', ZAF: 'South African' };
function mrzCheck(s) {
  const w = [7, 3, 1]; let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const v = c === '<' ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55;
    sum += v * w[i % 3];
  }
  return sum % 10;
}
function mrzDate(yymmdd, future) {
  const y = +yymmdd.slice(0, 2), mo = yymmdd.slice(2, 4), d = yymmdd.slice(4, 6);
  const year = future ? 2000 + y : (y > new Date().getFullYear() % 100 ? 1900 + y : 2000 + y);
  return `${d}/${mo}/${year}`;
}
/** Passports: the two machine-readable lines at the bottom of the photo page */
export function parsePassport(text) {
  const out = {};
  const L = String(text).toUpperCase().split(/\n+/).map((l) => l.replace(/\s/g, '').replace(/[«‹(\[{]/g, '<')).filter((l) => (l.match(/</g) || []).length >= 3 || /\d{6}/.test(l));
  for (const l of L) {
    const m = l.match(/([A-Z0-9<]{9})(\d)([A-Z<]{3})(\d{6})(\d)([MFX<])(\d{6})(\d)/);
    if (!m) continue;
    const num = m[1].replace(/</g, '');
    out.number = num;
    out.checked = mrzCheck(m[1]) === +m[2] && mrzCheck(m[7]) === +m[8];
    const nat = m[3].replace(/</g, '');
    out.nationality = NATIONS[nat] || nat;
    out.expiry = mrzDate(m[7], true);
    out.dob = mrzDate(m[4], false);
    if (m[6] === 'M' || m[6] === 'F') out.sex = m[6];
    break;
  }
  for (const l of L) {
    const m = l.match(/^P[A-Z<]([A-Z<]{3})([A-Z]+(?:<[A-Z]+)*)<<([A-Z<]+)/);
    if (!m) continue;
    const surname = m[2].replace(/</g, ' ').trim();
    const given = m[3].replace(/<+/g, ' ').trim();
    if (surname) out.fullName = titleCase(`${given} ${surname}`.trim());
    if (!out.nationality) out.nationality = NATIONS[m[1].replace(/</g, '')] || undefined;
    break;
  }
  if (!out.number) { const m = String(text).toUpperCase().match(/\b([A-Z]{1,2}\d{7})\b/); if (m) out.number = m[1]; }
  if (!out.expiry) { const ds = dates(text).sort((a, b) => b.d - a.d); if (ds.length && ds[0].d > new Date()) out.expiry = ds[0].text; }
  if (!out.nationality) delete out.nationality;
  return out;
}

function titleCase(s) { return String(s).toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase()); }

export const SCANNERS = {
  card: { parse: parseCard, what: 'card', invertRetry: true, need: 'number' },
  licence: { parse: parseLicence, what: 'licence', need: 'number' },
  medicare: { parse: parseMedicare, what: 'Medicare card', invertRetry: true, need: 'number' },
  passport: { parse: parsePassport, what: 'passport photo page', need: 'number', whitelistRetry: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<' }
};

/** Read a photo and pick out the details for this kind of item */
export async function scanPhoto(type, file, progress) {
  const sc = SCANNERS[type];
  let text = await readText(file, progress);
  let found = sc.parse(text);
  if (!found[sc.need] && sc.invertRetry) {           // light text on a dark card: try the negative
    const t2 = await readText(file, progress, { invert: true });
    const f2 = sc.parse(t2);
    found = { ...f2, ...found }; text += '\n' + t2;
  }
  if (sc.whitelistRetry && !(found.number && found.expiry && found.checked)) {
    const t2 = await readText(file, progress, { whitelist: sc.whitelistRetry });
    found = { ...found, ...Object.fromEntries(Object.entries(sc.parse(t2)).filter(([, v]) => v)) };
  }
  delete found.checked;
  found._text = text;          // the raw words, e.g. to spot the bank's name
  return found;
}
