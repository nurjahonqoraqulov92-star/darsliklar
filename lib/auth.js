import { scrypt, randomBytes, randomInt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const SESSION_DAYS = 30, STAFF_IDLE_DAYS = 14;
// Adashtiradigan belgilar (0/o, 1/l/i) yo'q
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export const randomPassword = (n = 8) =>
  Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

// Parol hisobi og'ir ish. Bir paytda ko'pi bilan ikkitasi bajariladi: parol terayotgan odam fayl o'qishga ham joy qoldirsin
let busy = 0; const line = [];
async function derive(password, salt) {
  if (busy >= 2) { if (line.length >= 1000) throw Object.assign(new Error('Sayt hozir juda band. Birozdan keyin urinib ko\'ring.'), { status: 503 }); await new Promise(r => line.push(r)); } else busy++;
  try { return await scryptAsync(password, salt, 32); } finally { const next = line.shift(); if (next) next(); else busy--; }
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map(s => Buffer.from(s, 'hex'));
  return timingSafeEqual(await derive(password, salt), key);
}

/** Hammaning xayoliga birinchi keladigan parollar. */
export function weakPassword(p, login = '') {
  const s = p.toLowerCase(), half = s.slice(0, s.length / 2);
  return s === login || /^(.)\1+$/.test(s) || (half.length <= 4 && half + half === s) || ['0123456789', '9876543210', 'qwertyuiop', 'abcdefghijklmnop'].some(x => (x + x).includes(s))
    || /^(password|parol|qwerty|biologiya|ustoz|admin)\W?\d{0,6}$/.test(s) || ['password', '11223344', '1q2w3e4r', '1qaz2wsx', 'qwer1234', '1234qwer', 'asdfghjk'].includes(s);
}

/** Chegaralar uchun manzil. IPv6 da bitta odamga butun /64 tarmoq beriladi, shuning uchun faqat boshi olinadi. */
export function ipKey(ip = '') {
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); if (v4) return v4[1];
  if (!ip.includes(':')) return ip.slice(0, 64);
  const [a, b] = ip.toLowerCase().split('%')[0].split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const full = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '').slice(0, 4)).join(':');
}

const sha = s => createHash('sha256').update(s).digest('hex');

export function createSession(db, userId, { ua = '', ip = '' } = {}) {
  const token = randomBytes(32).toString('hex'), now = Date.now();
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(now);
  db.prepare('INSERT INTO sessions(token, user_id, expires, ua, ip, created, seen) VALUES(?,?,?,?,?,?,?)')
    .run(sha(token), userId, now + SESSION_DAYS * 864e5, String(ua).slice(0, 300), ip, now, now);
  return { token, maxAge: SESSION_DAYS * 86400 };
}

/** Ustoz va operator hisobida o'quvchilar ma'lumoti bor: uzoq vaqt ishlatilmagan qurilmadan o'zi chiqib ketadi. */
export function sessionUser(db, token) {
  if (!token) return undefined;
  const now = Date.now(), r = db.prepare(`SELECT u.id, u.name, u.class, u.login, u.role, u.track, u.avatar, u.prefs, s.seen FROM sessions s
      JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?`).get(sha(token), now);
  if (!r) return undefined;
  const { seen, prefs, ...u } = r;
  if (u.role !== 'student' && now - seen > STAFF_IDLE_DAYS * 864e5) { endSession(db, token); return undefined; }
  if (now - seen > 5 * 60e3) db.prepare('UPDATE sessions SET seen=? WHERE token=?').run(now, sha(token));
  return { ...u, prefs: JSON.parse(prefs) };
}
export const sessionId = (db, token) => db.prepare('SELECT rowid AS id FROM sessions WHERE token=?').get(sha(token ?? ''))?.id;

export const endSession = (db, token) =>
  token && db.prepare('DELETE FROM sessions WHERE token = ?').run(sha(token));

/** Noto'g'ri urinishlarni sanaydi: `max` tadan keyin `windowMs` davomida to'xtatadi. */
export class Limiter {
  constructor(max, windowMs) { this.max = max; this.windowMs = windowMs; this.map = new Map(); }
  blocked(key) {
    const e = this.map.get(key);
    if (e && e.until < Date.now()) { this.map.delete(key); return false; }
    return !!e && e.n >= this.max;
  }
  hit(key) {
    if (this.map.size > 5000) for (const [k, e] of this.map) if (e.until < Date.now()) this.map.delete(k);
    const e = this.map.get(key) ?? { n: 0, until: Date.now() + this.windowMs };
    e.n++; this.map.set(key, e);
  }
  clear(key) { this.map.delete(key); }
  undo(key) { const e = this.map.get(key); if (e && --e.n <= 0) this.map.delete(key); }
}

const CYR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:'o',қ:'q',ғ:'g',ҳ:'h' };

/** Kirillchani lotinchaga (kichik harflar). */
export const latin = s => s.replace(/[а-яёўқғҳ]/g, c => CYR[c] ?? '');

export function makeLogin(name) {
  const words = latin(name.toLowerCase())
    .normalize('NFD').replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  return words.slice(0, 2).join('.').slice(0, 30) || 'oquvchi';
}

/** Familiya va ism: kamida ikki so'z, raqam va belgilarsiz. Yaroqsiz bo'lsa bo'sh satr. */
export function cleanName(s) {
  const name = String(s ?? '').slice(0, 400).replace(/\s+/g, ' ').trim();
  return name.length <= 80 && /^[\p{L}\p{M}'’‘ʻʼ`.\- ]+$/u.test(name) && name.split(' ').filter(w => /\p{L}{2}/u.test(w)).length >= 2 ? name : '';
}

/** "Aliyev Vali 8-A" ko'rinishidagi qatorlarni ajratadi. */
export function parseRoster(text, defaultClass = '') {
  const rows = [], errors = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/^\s*\d+\s*[.)]\s*/, '').replace(/[\t;,|]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const g = line.match(/^(.*?)\s+(\d{1,2}\s*-?\s*guruh)$/iu);
    const m = !g && line.match(/^(.*?)\s+(\d{1,2})\s*[-–"«]?\s*(\p{L})?["»]?\s*(?:-?\s*sinf)?$/iu);
    const name = (g ? g[1] : m ? m[1] : line).trim();
    const cls = g ? normalizeClass(g[2]) : m ? normalizeClass(m[2] + (m[3] ? '-' + m[3] : '')) : cleanGroup(defaultClass);
    if (!/\p{L}{2}/u.test(name) || /\d/.test(name) || name.length > 80) errors.push({ line: raw.trim(), why: 'Ism tushunarsiz' });
    else if (!cls) errors.push({ line: raw.trim(), why: "Guruh tanlanmagan" });
    else rows.push({ name, class: cls });
  }
  return { rows, errors };
}

/** Guruh nomi: repetitor guruhini o'zi xohlagancha nomlaydi ("Tibbiyot, kechki"). "1 guruh" va "8a" kabi yozuvlar bir xil ko'rinishga keladi. */
export function cleanGroup(v) {
  const raw = String(v ?? ''); if (raw.length > 100) return '';
  const s = raw.replace(/\s+/g, ' ').trim();
  return normalizeClass(s) || (s.length <= 30 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’‘ʻʼ`.,:+()/&№#–-]*$/u.test(s) ? s : '');
}

/** Sinf ("8-A") yoki guruh ("1-guruh"); tushunarsiz bo'lsa bo'sh satr. */
export function normalizeClass(v) {
  // Uzun matnda pastdagi qoidalar juda sekinlashadi va saytni to'xtatib qo'yishi mumkin
  const s = String(v ?? '').slice(0, 100).replace(/\s+/g, ' ').trim(); if (s.length > 20) return '';
  const g = s.match(/^([1-9]\d?)\s*-?\s*guruh$/i);
  if (g) return `${g[1]}-guruh`;
  const m = s.toUpperCase().match(/^(\d{1,2})(?:\s*-?\s*(\p{L}))?$/u);
  if (!m || +m[1] < 5 || +m[1] > 11) return '';
  const cyr = { 'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E' };
  return +m[1] + (m[2] ? '-' + (cyr[m[2]] ?? m[2]) : '');
}
