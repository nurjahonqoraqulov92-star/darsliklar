// Milliy sertifikatga tayyorlov: savollar bazasi, mashq, sinov imtihoni, yozma ishni baholash.
import { BLOCKS } from '../content/sertifikat/bolimlar.mjs';
import { Y1, Y2 } from '../content/sertifikat/testlar.mjs';
import { O1, O2 } from '../content/sertifikat/masalalar.mjs';
import { tx } from './db.js';
import { Limiter } from './auth.js';

const MIN = 60e3, GRACE = 20e3; // sekin internetda oxirgi javob ham yetib kelsin
export const PARTS = { 1: 100 * MIN, 2: 80 * MIN };
const SLOTS = { 41: 30, 42: 35, 43: 10 };
const blockName = Object.fromEntries(BLOCKS.map(b => [b.id, b.name]));

export const SERT_SCHEMA = `
CREATE TABLE IF NOT EXISTS sert_blocks(id INTEGER PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sert_questions(id INTEGER PRIMARY KEY, block INTEGER NOT NULL, type TEXT NOT NULL, sub INTEGER, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sert_answers(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL, block INTEGER NOT NULL, ok INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sert_exams(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started INTEGER NOT NULL, state TEXT NOT NULL, ends INTEGER, finished INTEGER, items TEXT NOT NULL, answers TEXT NOT NULL DEFAULT '{}',
  score INTEGER, total INTEGER, grades TEXT, note TEXT NOT NULL DEFAULT '', written INTEGER);
CREATE INDEX IF NOT EXISTS sert_answers_user ON sert_answers(user_id, question_id);
CREATE INDEX IF NOT EXISTS sert_exams_user ON sert_exams(user_id);
`;

export function seedSert(db) {
  if (db.prepare("SELECT 1 FROM meta WHERE key='sert_seeded'").get()) return;
  tx(db, () => {
    for (const b of BLOCKS) db.prepare('INSERT OR IGNORE INTO sert_blocks VALUES(?,?)').run(b.id, b.body);
    const ins = db.prepare('INSERT INTO sert_questions(block,type,sub,data) VALUES(?,?,?,?)');
    let n = 0;
    for (const [block, list] of Object.entries(Y1)) for (const [text, right, a, b, c, why] of list) {
      const correct = (n * 7 + (n >> 2)) % 4, options = [a, b, c]; n++;
      options.splice(correct, 0, right);
      ins.run(Number(block), 'y1', null, JSON.stringify({ text, options, correct, why }));
    }
    for (const q of Y2) ins.run(8, 'y2', null, JSON.stringify(q));
    for (const { sub, ...q } of O1) ins.run(9, 'o1', sub, JSON.stringify(q));
    for (const { sub, slot, text, bands } of O2) ins.run(9, 'o2', sub, JSON.stringify({ slot, text, bands: bands.map(([kind, max, t, solution]) => ({ kind, max, text: t, solution })) }));
    db.prepare("INSERT INTO meta VALUES('sert_seeded', ?)").run(new Date().toISOString());
  });
}

/** Yozilishi har xil bo'lsa ham bir xil javob: "122.4 nm" = "122,4". */
export const norm = s => String(s ?? '').toLowerCase().replace(/[ʻʼ‘’`´]/g, "'").replace(/(\d)\s+(?=\d)/g, '$1').replace(/,/g, '.')
  .replace(/^([+-]?\d+(?:\.\d+)?)\s*(nm|mol|g|ta|%|foiz)?\.?$/, (_, n) => String(Number(n))).replace(/\s+/g, ' ').trim();
const isRight = (q, a) => q.type === 'o1' ? norm(a) !== '' && q.answers.some(x => norm(x) === norm(a)) : a === q.correct;

/** Bazadagi savolni imtihon bandlariga ajratadi: moslashtirish uchta alohida topshiriq bo'ladi. */
const expand = row => {
  const d = JSON.parse(row.data), base = { qid: row.id, block: row.block, type: row.type };
  return row.type === 'y2' ? d.items.map(([text, correct], part) => ({ ...base, part, lead: d.text, text, options: d.options, correct, why: d.why })) : [{ ...base, part: 0, ...d }];
};
const hide = ({ correct, answers, why, bands, ...q }) => ({ ...q, ...(bands ? { bands: bands.map(({ solution, ...b }) => b) } : {}) });

export function sertRoutes({ db, all, get, run, str, list, bad, HttpError, removeUnused, limits = {} }) {
  const parts = { ...PARTS, ...limits.parts };
  const uploads = new Limiter(40, 60 * MIN);
  const track = "u.track='sertifikat' AND u.role='student'";

  // Kam ko'rilgan savollar birinchi, ular ichida tasodifiy
  const pick = (user, where, args, n) => all(`SELECT q.* FROM sert_questions q WHERE ${where}
    ORDER BY (SELECT COUNT(*) FROM sert_answers a WHERE a.user_id=? AND a.question_id=q.id), RANDOM() LIMIT ?`, ...args, user, n);

  function buildExam(user) {
    const items = [];
    for (const b of BLOCKS.slice(0, 7)) for (const q of pick(user, "block=? AND type='y1'", [b.id], b.count)) items.push(...expand(q));
    for (const q of pick(user, "type='y2'", [], 1)) items.push(...expand(q));
    for (let sub = 1; sub <= 5; sub++) for (const q of pick(user, "type='o1' AND sub=?", [sub], 1)) items.push(...expand(q));
    items.forEach((q, i) => { q.n = i + 1; q.stage = 1; });
    // Yozma masalalarda oldin ishlanmaganlari birinchi
    const used = new Set(all('SELECT items FROM sert_exams WHERE user_id=?', user).flatMap(e => JSON.parse(e.items)).filter(q => q.type === 'o2').map(q => q.qid));
    const o2 = pick(user, "type='o2'", [], 1000).sort((a, b) => used.has(a.id) - used.has(b.id));
    for (const slot of [41, 42, 43]) { const q = o2.find(r => JSON.parse(r.data).slot === slot); if (q) items.push({ ...expand(q)[0], n: slot, stage: 2 }); }
    return items;
  }

  const open = e => ({ ...e, items: JSON.parse(e.items), answers: JSON.parse(e.answers), grades: e.grades && JSON.parse(e.grades) });
  const hasWork = a => !!a && (!!a.text?.trim() || a.photos?.length > 0);

  function closePart(e) {
    if (e.state === '1') {
      const qs = e.items.filter(q => q.stage === 1), score = qs.filter(q => isRight(q, e.answers[q.n])).length;
      tx(db, () => {
        for (const q of qs) if (e.answers[q.n] !== undefined && e.answers[q.n] !== '') run('INSERT INTO sert_answers(user_id,question_id,block,ok,at) VALUES(?,?,?,?,?)', e.user_id, q.qid, q.block, isRight(q, e.answers[q.n]) ? 1 : 0, Date.now());
        run("UPDATE sert_exams SET state='tanaffus', ends=NULL, score=?, total=? WHERE id=?", score, qs.length, e.id);
      });
    } else {
      const work = e.items.some(q => q.stage === 2 && hasWork(e.answers[q.n]));
      run("UPDATE sert_exams SET state='tugadi', ends=NULL, finished=?, written=? WHERE id=?", Date.now(), work ? null : 0, e.id);
    }
  }
  /** Vaqti o'tgan qismni yopib, imtihonning hozirgi holatini qaytaradi. */
  function load(id, user) {
    const read = () => get('SELECT * FROM sert_exams WHERE id=?', id);
    let e = read();
    if (!e || (user && e.user_id !== user)) throw new HttpError(404, 'Imtihon topilmadi');
    if (e.ends && Date.now() > e.ends + GRACE) { closePart(open(e)); e = read(); }
    return open(e);
  }
  const current = user => { const e = get("SELECT id FROM sert_exams WHERE user_id=? AND state<>'tugadi' ORDER BY id DESC", user); if (!e) return null; const x = load(e.id); return x.state === 'tugadi' ? null : x; };
  const summary = e => ({ id: e.id, started: e.started, finished: e.finished, state: e.state, score: e.score, total: e.total, written: e.written, waiting: e.state === 'tugadi' && e.written === null });

  function view(e, staff = false) {
    const done = e.state === 'tugadi';
    const items = e.items.filter(q => done || staff || (e.state === '1' ? q.stage === 1 : e.state === '2' && q.stage === 2));
    return { ...summary(e), now: Date.now(), ends: e.ends, note: e.note, grades: e.grades, names: blockName, minutes: { 1: parts[1] / MIN, 2: parts[2] / MIN },
      items: items.map(q => done || staff ? { ...q, ok: q.stage === 1 ? isRight(q, e.answers[q.n]) : undefined } : hide(q)),
      answers: Object.fromEntries(items.filter(q => e.answers[q.n] !== undefined).map(q => [q.n, e.answers[q.n]])) };
  }

  const stats = user => Object.fromEntries(all('SELECT block, COUNT(*) AS n, SUM(ok) AS ok FROM sert_answers WHERE user_id=? GROUP BY block', user).map(r => [r.block, { n: r.n, ok: r.ok }]));
  const blockOf = id => { const b = BLOCKS.find(b => b.id === id); if (!b) throw new HttpError(404, "Bo'lim topilmadi"); return b; };

  function cleanQuestion(b) {
    const block = blockOf(Number(b.block)).id, text = str(b.text, 3000, 'Savol matni', true), why = str(b.why, 2000, 'Izoh');
    const options = (max) => { const o = list(b.options, max, 'Javoblar').map(x => str(x, 400, 'Javob', true)); if (o.length < 2) throw bad("Kamida 2 ta javob bo'lsin"); return o; };
    if (block <= 7) {
      const o = options(6);
      if (!Number.isInteger(b.correct) || !o[b.correct]) throw bad("To'g'ri javob belgilanmagan");
      return { block, type: 'y1', sub: null, data: { text, options: o, correct: b.correct, why } };
    }
    if (block === 8) {
      const o = options(8), items = list(b.items, 3, 'Topshiriqlar').map(i => { if (!Array.isArray(i) || !Number.isInteger(i[1]) || !o[i[1]]) throw bad("Har bir topshiriqning javobini belgilang"); return [str(i[0], 500, 'Topshiriq', true), i[1]]; });
      if (items.length !== 3) throw bad("Moslashtirishda 3 ta topshiriq bo'lsin");
      return { block, type: 'y2', sub: null, data: { text, options: o, items, why } };
    }
    const sub = Number(b.sub); if (!Number.isInteger(sub) || sub < 1 || sub > 5) throw bad('Masala turini tanlang');
    if (b.type === 'o1') {
      const answers = list(b.answers, 10, "To'g'ri javoblar").map(x => str(x, 200, 'Javob', true)); if (!answers.length) throw bad("To'g'ri javob yozilmagan");
      return { block, type: 'o1', sub, data: { text, answers, why } };
    }
    const slot = Number(b.slot); if (!SLOTS[slot]) throw bad('41, 42 yoki 43-topshiriqni tanlang');
    const bands = list(b.bands, 7, 'Bandlar').map(x => { const max = Number(x?.max); if (!Number.isInteger(max) || max < 1) throw bad("Band balli butun son bo'lsin"); return { kind: x.kind === 'M' ? 'M' : 'A', max, text: str(x.text, 1000, 'Band matni', true), solution: str(x.solution, 2000, 'Band yechimi', true) }; });
    const sum = bands.reduce((a, x) => a + x.max, 0); if (sum !== SLOTS[slot]) throw bad(`${slot}-topshiriq bandlari jami ${SLOTS[slot]} ball bo'lishi kerak, hozir ${sum}`);
    return { block, type: 'o2', sub, data: { slot, text, bands } };
  }
  const question = r => ({ id: r.id, block: r.block, type: r.type, sub: r.sub, ...JSON.parse(r.data) });

  const routes = [
    ['GET', '/api/sert', 'sert', ({ user }) => {
      const cur = current(user.id), st = stats(user.id);
      return { blocks: BLOCKS.map(({ body, ...b }) => ({ ...b, stat: st[b.id] ?? null })), current: cur && summary(cur),
        exams: all("SELECT * FROM sert_exams WHERE user_id=? AND state='tugadi' ORDER BY id DESC LIMIT 50", user.id).map(summary) };
    }],
    ['GET', '/api/sert/blocks/:id', 'sert', ({ id, user }) => { const b = blockOf(id);
      return { ...b, body: get('SELECT body FROM sert_blocks WHERE id=?', id)?.body ?? b.body, stat: stats(user.id)[id] ?? null, total: get("SELECT COUNT(*) AS n FROM sert_questions WHERE block=? AND type<>'o2'", id).n,
        lessons: b.lessons.map(l => get('SELECT id, grade, title FROM lessons WHERE id=?', l)).filter(Boolean) }; }],
    ['POST', '/api/sert/practice', 'sert', ({ body, user }) => {
      if (current(user.id)?.state === '1') throw new HttpError(409, 'Avval sinov imtihonining test qismini yakunlang');
      const b = blockOf(Number(body.block));
      return { name: b.name, items: pick(user.id, "block=? AND type<>'o2'", [b.id], b.id === 8 ? 3 : 10).flatMap(expand).map(hide) };
    }],
    ['POST', '/api/sert/check', 'sert', ({ body, user }) => {
      if (current(user.id)?.state === '1') throw new HttpError(409, 'Avval sinov imtihonining test qismini yakunlang');
      const row = get("SELECT * FROM sert_questions WHERE id=? AND type<>'o2'", Number(body.qid) || 0), q = row && expand(row)[Number(body.part) || 0];
      if (!q) throw new HttpError(404, 'Savol topilmadi');
      const ok = isRight(q, body.answer);
      if (user.role === 'student') run('INSERT INTO sert_answers(user_id,question_id,block,ok,at) VALUES(?,?,?,?,?)', user.id, q.qid, q.block, ok ? 1 : 0, Date.now());
      return { ok, correct: q.correct, answers: q.answers, why: q.why };
    }],
    ['POST', '/api/sert/exams', 'sert', ({ user }) => {
      const cur = current(user.id); if (cur) return { id: cur.id };
      const now = Date.now();
      return { id: Number(run("INSERT INTO sert_exams(user_id,started,state,ends,items) VALUES(?,?,'1',?,?)", user.id, now, now + parts[1], JSON.stringify(buildExam(user.id))).lastInsertRowid) };
    }],
    ['GET', '/api/sert/exams/:id', 'sert', ({ id, user }) => view(load(id, user.id))],
    ['PUT', '/api/sert/exams/:id', 'sert', ({ id, body, user }) => {
      const e = load(id, user.id), stage = Number(e.state);
      if (!stage || body.stage !== stage) throw new HttpError(409, "Bu qismning vaqti tugagan");
      const q = e.items.find(q => q.n === body.n && q.stage === stage); if (!q) throw bad("Topshiriq topilmadi");
      let v = body.answer;
      if (stage === 2) v = { text: str(v?.text, 20000, 'Yechim'), photos: list(v?.photos, 6, 'Rasmlar').map(p => { if (!/^\/uploads\/[a-f0-9]+\.(png|jpg|webp)$/.test(p)) throw bad("Rasm noto'g'ri"); return p; }) };
      else if (q.type === 'o1') v = str(v, 200, 'Javob');
      else if (v !== null && !(Number.isInteger(v) && v >= 0 && v < q.options.length)) throw bad("Javob noto'g'ri");
      if (v === null) delete e.answers[q.n]; else e.answers[q.n] = v;
      run('UPDATE sert_exams SET answers=? WHERE id=?', JSON.stringify(e.answers), id);
      return { ok: true };
    }],
    ['POST', '/api/sert/exams/:id/next', 'sert', ({ id, body, user }) => {
      const e = load(id, user.id);
      // Ikki marta bosilsa yoki vaqt o'zi tugasa, keyingi qism bexosdan yopilib ketmasin
      if (e.state !== body.from) return view(e);
      if (e.state === '1' || e.state === '2') closePart(e);
      else if (e.state === 'tanaffus' && body.skip === true) closePart(e);
      else if (e.state === 'tanaffus') run("UPDATE sert_exams SET state='2', ends=? WHERE id=?", Date.now() + parts[2], id);
      return view(load(id, user.id));
    }],

    // ---------- Sertifikat ustozi ----------
    ['GET', '/api/admin/sert', 'sertUstoz', () => {
      for (const e of all(`SELECT id FROM sert_exams WHERE ends IS NOT NULL AND ends<?`, Date.now() - GRACE)) load(e.id);
      return { blocks: BLOCKS.map(({ body, ...b }) => ({ ...b, body: get('SELECT body FROM sert_blocks WHERE id=?', b.id)?.body ?? body })),
        exams: all(`SELECT e.*, u.name, u.class FROM sert_exams e JOIN users u ON u.id=e.user_id WHERE ${track} ORDER BY e.id DESC LIMIT 1000`).map(e => ({ ...summary(e), name: e.name, class: e.class, user: e.user_id })),
        students: all(`SELECT u.id, u.name, u.class FROM users u WHERE ${track} ORDER BY u.class, u.name`).map(u => ({ ...u, stat: stats(u.id) })) };
    }],
    ['GET', '/api/admin/sert/exams/:id', 'sertUstoz', ({ id }) => { const e = load(id); return { ...view(e, true), name: get('SELECT name FROM users WHERE id=?', e.user_id).name }; }],
    ['PUT', '/api/admin/sert/exams/:id', 'sertUstoz', ({ id, body }) => {
      const e = load(id); if (e.state !== 'tugadi') throw bad('Imtihon hali tugamagan');
      const grades = {}; let sum = 0;
      for (const q of e.items.filter(q => q.stage === 2)) grades[q.n] = q.bands.map((b, i) => { const p = Number(body.grades?.[q.n]?.[i]); if (!Number.isInteger(p) || p < 0 || p > b.max) throw bad(`${q.n}-topshiriq, ${i + 1}-band: 0 dan ${b.max} gacha ball qo'ying`); sum += p; return p; });
      run('UPDATE sert_exams SET grades=?, note=?, written=? WHERE id=?', JSON.stringify(grades), str(body.note, 3000, 'Izoh'), sum, id);
      return { written: sum };
    }],
    ['PUT', '/api/admin/sert/blocks/:id', 'sertUstoz', ({ id, body }) => { blockOf(id); run('INSERT INTO sert_blocks VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body', id, str(body.body, 50000, 'Konspekt', true)); return { ok: true }; }],
    ['GET', '/api/admin/sert/questions', 'sertUstoz', () => ({ questions: all('SELECT * FROM sert_questions ORDER BY block, type, id').map(question), names: blockName })],
    ['POST', '/api/admin/sert/questions', 'sertUstoz', ({ body }) => { const q = cleanQuestion(body); return { id: Number(run('INSERT INTO sert_questions(block,type,sub,data) VALUES(?,?,?,?)', q.block, q.type, q.sub, JSON.stringify(q.data)).lastInsertRowid) }; }],
    ['PUT', '/api/admin/sert/questions/:id', 'sertUstoz', ({ id, body }) => { const q = cleanQuestion(body); if (!run('UPDATE sert_questions SET block=?, type=?, sub=?, data=? WHERE id=?', q.block, q.type, q.sub, JSON.stringify(q.data), id).changes) throw new HttpError(404, 'Savol topilmadi'); return { id }; }],
    ['DELETE', '/api/admin/sert/questions/:id', 'sertUstoz', ({ id }) => { if (!run('DELETE FROM sert_questions WHERE id=?', id).changes) throw new HttpError(404, 'Savol topilmadi'); return { ok: true }; }],
  ];
  return { routes,
    canUpload(user) { const k = String(user.id); if (uploads.blocked(k)) throw new HttpError(429, "Rasm juda ko'p yuklandi, birozdan keyin urinib ko'ring"); if (current(user.id)?.state !== '2') throw new HttpError(409, 'Rasm faqat yozma ish paytida yuklanadi'); uploads.hit(k); },
    /** Profil uchun qisqa ma'lumot. */
    profile(user) { const st = stats(user), v = Object.values(st), ex = get("SELECT COUNT(*) AS n, MAX(score) AS best FROM sert_exams WHERE user_id=? AND state='tugadi'", user);
      return { n: v.reduce((a, s) => a + s.n, 0), ok: v.reduce((a, s) => a + s.ok, 0), exams: ex.n, best: ex.best, blocks: BLOCKS.map(b => ({ name: b.name, stat: st[b.id] ?? null })) }; },
    /** O'quvchi o'chirilganda uning yozma ish rasmlari ham o'chadi. */
    photosOf: user => all('SELECT answers FROM sert_exams WHERE user_id=?', user).flatMap(e => Object.values(JSON.parse(e.answers)).flatMap(a => a?.photos ?? [])) };
}
