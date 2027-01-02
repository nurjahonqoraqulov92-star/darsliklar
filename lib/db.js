import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { SERT_SCHEMA } from './sert.js';
import { SUPPORT_SCHEMA, fillSeen } from './support.js';
import { TESTS_SCHEMA } from './tests.js';
import { TUTOR_SCHEMA } from './repetitor.js';
import { CHEK_SCHEMA } from './chek.js';
import { ACCOUNT_SCHEMA } from './hisob.js';
import { PAY_SCHEMA } from './tolov.js';
import { SECTIONS } from '../public/bolim.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, class TEXT NOT NULL DEFAULT '',
  login TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('teacher','student','support')));
-- Ro'yxatdan o'tganlar ustoz tasdiqlaguncha shu yerda turadi, users jadvaliga tushmaydi
CREATE TABLE IF NOT EXISTS requests(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, class TEXT NOT NULL, login TEXT NOT NULL UNIQUE, pass TEXT NOT NULL,
  track TEXT NOT NULL CHECK(track IN ('oddiy','sertifikat')), at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lessons(
  id INTEGER PRIMARY KEY, grade INTEGER NOT NULL, ord INTEGER NOT NULL, title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', terms TEXT NOT NULL DEFAULT '[]');
-- Mavzular bo'limlari: lessons.grade shu yerdagi id. look rang va jonli rasmni tanlaydi (style.css, scenes.js)
CREATE TABLE IF NOT EXISTS sections(id INTEGER PRIMARY KEY, name TEXT NOT NULL, look INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS images(
  id INTEGER PRIMARY KEY, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  ord INTEGER NOT NULL, src TEXT NOT NULL, caption TEXT NOT NULL DEFAULT '', credit TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS hotspots(
  id INTEGER PRIMARY KEY, image_id INTEGER NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  x REAL NOT NULL, y REAL NOT NULL, label TEXT NOT NULL, info TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS questions(
  id INTEGER PRIMARY KEY, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  ord INTEGER NOT NULL, text TEXT NOT NULL, options TEXT NOT NULL, correct INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS results(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  score INTEGER NOT NULL, total INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS game_scores(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  image_id INTEGER NOT NULL REFERENCES images(id) ON DELETE CASCADE, score INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS textbooks(
  id INTEGER PRIMARY KEY, grade INTEGER NOT NULL, title TEXT NOT NULL, url TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS videos(
  id INTEGER PRIMARY KEY, grade INTEGER NOT NULL, lesson_id INTEGER REFERENCES lessons(id) ON DELETE SET NULL,
  title TEXT NOT NULL, url TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE INDEX IF NOT EXISTS results_user ON results(user_id, lesson_id);
CREATE INDEX IF NOT EXISTS images_lesson ON images(lesson_id);
`;

export function openDb(dataDir) {
  mkdirSync(path.join(dataDir, 'uploads'), { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'sayt.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  db.exec(SCHEMA + SERT_SCHEMA + SUPPORT_SCHEMA + TESTS_SCHEMA + TUTOR_SCHEMA + CHEK_SCHEMA + ACCOUNT_SCHEMA + PAY_SCHEMA);
  // Eski bazaga yangi ustunlar qo'shiladi. track: 'oddiy' yoki 'sertifikat', prefs: sozlamalar (JSON)
  const add = (table, name, type, after) => { if (db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === name)) return; db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`); after?.(); };
  add('lessons', 'slides', "TEXT NOT NULL DEFAULT '[]'");
  if (!db.prepare('SELECT 1 FROM sections').get()) for (const [id, name] of Object.entries(SECTIONS)) db.prepare('INSERT INTO sections VALUES(?,?,?)').run(Number(id), name, Number(id));
  add('users', 'track', "TEXT NOT NULL DEFAULT 'oddiy'");
  add('users', 'avatar', "TEXT NOT NULL DEFAULT ''");
  add('users', 'prefs', "TEXT NOT NULL DEFAULT '{}'");
  add('requests', 'phone', "TEXT NOT NULL DEFAULT ''");
  add('cards', 'grace', "TEXT NOT NULL DEFAULT ''");
  add('sessions', 'ua', "TEXT NOT NULL DEFAULT ''");
  add('sessions', 'ip', "TEXT NOT NULL DEFAULT ''");
  add('sessions', 'created', 'INTEGER NOT NULL DEFAULT 0');
  add('sessions', 'seen', 'INTEGER NOT NULL DEFAULT 0', () => db.prepare('UPDATE sessions SET seen=?').run(Date.now()));
  add('messages', 'seen', 'INTEGER NOT NULL DEFAULT 0', () => fillSeen(db));
  allowSupport(db);
  return db;
}

/** Eski bazada users.role faqat ustoz va o'quvchini qabul qiladi. SQLite cheklovni o'zgartira olmaydi, jadval qayta quriladi. */
function allowSupport(db) {
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE name='users'").get().sql;
  if (sql.includes("'support'")) return;
  db.exec('PRAGMA foreign_keys = OFF');
  try {
    tx(db, () => {
      db.exec(sql.replace(/^CREATE TABLE "?users"?/, 'CREATE TABLE users_yangi').replace("'student')", "'student','support')"));
      db.exec('INSERT INTO users_yangi SELECT * FROM users; DROP TABLE users; ALTER TABLE users_yangi RENAME TO users;');
      if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error("Bazani yangilashda bog'lanish buzildi");
    });
  } finally { db.exec('PRAGMA foreign_keys = ON'); }
}

export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

/** Darsni to'liq yozadi. Rasm id'lari saqlanadi, aks holda o'yin ballari yo'qoladi. */
export function saveLesson(db, l, id = null) {
  const vals = [l.grade, l.ord, l.title, l.summary, l.body, JSON.stringify(l.terms), JSON.stringify(l.slides ?? [])];
  if (id) db.prepare('UPDATE lessons SET grade=?, ord=?, title=?, summary=?, body=?, terms=?, slides=? WHERE id=?').run(...vals, id);
  else id = Number(db.prepare('INSERT INTO lessons(grade,ord,title,summary,body,terms,slides) VALUES(?,?,?,?,?,?,?)').run(...vals).lastInsertRowid);

  const old = new Set(db.prepare('SELECT id FROM images WHERE lesson_id=?').all(id).map(r => r.id));
  l.images.forEach((im, i) => {
    let imgId = im.id;
    if (old.delete(imgId)) {
      db.prepare('UPDATE images SET ord=?, src=?, caption=?, credit=? WHERE id=?').run(i, im.src, im.caption, im.credit, imgId);
      db.prepare('DELETE FROM hotspots WHERE image_id=?').run(imgId);
    } else {
      imgId = Number(db.prepare('INSERT INTO images(lesson_id,ord,src,caption,credit) VALUES(?,?,?,?,?)')
        .run(id, i, im.src, im.caption, im.credit).lastInsertRowid);
    }
    const ins = db.prepare('INSERT INTO hotspots(image_id,x,y,label,info) VALUES(?,?,?,?,?)');
    for (const h of im.hotspots) ins.run(imgId, h.x, h.y, h.label, h.info);
  });
  for (const gone of old) db.prepare('DELETE FROM images WHERE id=?').run(gone);

  db.prepare('DELETE FROM questions WHERE lesson_id=?').run(id);
  const insQ = db.prepare('INSERT INTO questions(lesson_id,ord,text,options,correct) VALUES(?,?,?,?,?)');
  l.questions.forEach((q, i) => insQ.run(id, i, q.text, JSON.stringify(q.options), q.correct));
  return id;
}

/** Hisoblarni boshqa serverga ko'chirish: scripts/hisoblar.js matnga aylantiradi, bo'sh bazali server bir marta o'qiydi. */
export const exportAccounts = db => gzipSync(JSON.stringify(db.prepare('SELECT id,name,class,login,pass,role,track FROM users ORDER BY id').all())).toString('base64');
export function importAccounts(db, text) {
  if (!text || db.prepare('SELECT 1 FROM users').get()) return 0; // hisobi bor bazaga hech qachon tegmaydi
  const rows = JSON.parse(gunzipSync(Buffer.from(text, 'base64'), { maxOutputLength: 5e6 }).toString('utf8'));
  return tx(db, () => {
    const add = db.prepare('INSERT INTO users(id,name,class,login,pass,role,track) VALUES(?,?,?,?,?,?,?)');
    for (const u of rows) { if (!/^[0-9a-f]{32}:[0-9a-f]{64}$/.test(u.pass)) throw new Error("Ko'chirilayotgan hisoblar matni buzilgan"); add.run(u.id, u.name, u.class, u.login, u.pass, u.role, u.track); }
    return rows.length;
  });
}

export const readContent = dir => readdirSync(dir).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(readFileSync(path.join(dir, f), 'utf8'))).sort((a, b) => a.grade - b.grade);

/** Boshlang'ich darslarni faqat bir marta yuklaydi.
 *  content/ fayllarida to'g'ri javob doim birinchi yoziladi, bu yerda o'rni almashtiriladi. */
export function seed(db, contentDir) {
  if (db.prepare("SELECT 1 FROM meta WHERE key='seeded'").get()) return;
  tx(db, () => {
    for (const g of readContent(contentDir)) g.lessons.forEach((l, li) => saveLesson(db, {
      grade: g.grade, ord: li + 1, title: l.title, summary: l.summary, body: l.body.join('\n\n'), terms: l.terms,
      images: l.images.map(im => ({ caption: '', credit: '', hotspots: [], ...im })),
      questions: l.questions.map(([text, ...options], qi) => {
        const correct = (li * 3 + qi * 2 + g.grade + (qi > 2 ? 1 : 0)) % options.length;
        const [right, ...rest] = options;
        rest.splice(correct, 0, right);
        return { text, options: rest, correct };
      }),
    }));
    db.prepare("INSERT INTO meta VALUES('seeded', ?)").run(new Date().toISOString());
  });
}
