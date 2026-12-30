import { scrypt, randomBytes, randomInt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const SESSION_DAYS = 30;
// Adashtiradigan belgilar (0/o, 1/l/i) yo'q
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export const randomPassword = (n = 8) =>
  Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map(s => Buffer.from(s, 'hex'));
  return timingSafeEqual(await scryptAsync(password, salt, 32), key);
}

const sha = s => createHash('sha256').update(s).digest('hex');

export function createSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  db.prepare('INSERT INTO sessions(token, user_id, expires) VALUES(?,?,?)')
    .run(sha(token), userId, Date.now() + SESSION_DAYS * 864e5);
  return { token, maxAge: SESSION_DAYS * 86400 };
}

export const sessionUser = (db, token) => token
  ? db.prepare(`SELECT u.id, u.name, u.class, u.login, u.role, u.track, u.avatar FROM sessions s
      JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?`).get(sha(token), Date.now())
  : undefined;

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
  const name = String(s ?? '').replace(/\s+/g, ' ').trim();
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
    const cls = g ? normalizeClass(g[2]) : m ? normalizeClass(m[2] + (m[3] ? '-' + m[3] : '')) : normalizeClass(defaultClass);
    if (!/\p{L}{2}/u.test(name) || /\d/.test(name) || name.length > 80) errors.push({ line: raw.trim(), why: 'Ism tushunarsiz' });
    else if (!cls) errors.push({ line: raw.trim(), why: "Sinf ko'rsatilmagan (masalan 8-A yoki 1-guruh)" });
    else rows.push({ name, class: cls });
  }
  return { rows, errors };
}

/** Sinf ("8-A") yoki guruh ("1-guruh"); tushunarsiz bo'lsa bo'sh satr. */
export function normalizeClass(s) {
  const g = String(s ?? '').trim().match(/^([1-9]\d?)\s*-?\s*guruh$/i);
  if (g) return `${g[1]}-guruh`;
  const m = String(s ?? '').trim().toUpperCase().match(/^(\d{1,2})(?:\s*-?\s*(\p{L}))?$/u);
  if (!m || +m[1] < 5 || +m[1] > 11) return '';
  const cyr = { 'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E' };
  return +m[1] + (m[2] ? '-' + (cyr[m[2]] ?? m[2]) : '');
}
