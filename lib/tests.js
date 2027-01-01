// Testlar: ustoz PDF (sahifalari rasm bo'lib keladi), kalit va vaqt kiritadi, o'quvchi javob varaqasini to'ldiradi.
// Ball saqlanmaydi, har safar kalitdan hisoblanadi: ustoz kalitni tuzatsa, hamma natija o'zi yangilanadi.
import { norm } from './sert.js';
import { latin } from './auth.js';

export const TESTS_SCHEMA = `
CREATE TABLE IF NOT EXISTS tests(
  id INTEGER PRIMARY KEY AUTOINCREMENT, track TEXT NOT NULL, title TEXT NOT NULL, pages TEXT NOT NULL, questions TEXT NOT NULL,
  classes TEXT NOT NULL DEFAULT '[]', starts INTEGER NOT NULL, ends INTEGER NOT NULL, notified INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS test_works(
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers TEXT NOT NULL DEFAULT '{}', started INTEGER NOT NULL, submitted INTEGER, PRIMARY KEY(test_id, user_id));
CREATE INDEX IF NOT EXISTS test_works_user ON test_works(user_id);
`;
const MIN = 60e3, DAY = 864e5, MAX_PAGES = 60, MAX_QUESTIONS = 200;
export const LETTERS = 'ABCDEF';

const plain = s => latin(norm(s));
export const isRight = (q, a) => q.t === 'y' ? a === q.key : plain(a) !== '' && q.keys.some(k => plain(k) === plain(a));
const blank = a => a === undefined || a === null || a === '';
export function check(questions, answers) {
  const wrong = [], empty = []; let right = 0;
  questions.forEach((q, i) => { const a = answers[i + 1]; if (blank(a)) empty.push(i + 1); else if (isRight(q, a)) right++; else wrong.push(i + 1); });
  return { right, total: questions.length, wrong, empty };
}

export function testRoutes({ db, tx, all, get, run, str, list, bad, HttpError, removeUnused, notice }) {
  const open = t => t && { ...t, pages: JSON.parse(t.pages), questions: JSON.parse(t.questions), classes: JSON.parse(t.classes) };
  const stateOf = (t, now = Date.now()) => now < t.starts ? 'kutilmoqda' : now < t.ends ? 'ochiq' : 'tugagan';
  const invited = (t, u) => u.role === 'student' && u.track === t.track && (!t.classes.length || t.classes.includes(u.class));
  const workOf = (id, user) => { const w = get('SELECT * FROM test_works WHERE test_id=? AND user_id=?', id, user); return w && { ...w, answers: JSON.parse(w.answers) }; };
  const clip = (a, max = 40) => a.length > max ? a.slice(0, max).join(', ') + ' …' : a.join(', ');
  const sum = r => `${r.total} tadan ${r.right} ta to'g'ri.` + (r.wrong.length ? ` Xato: ${clip(r.wrong)}.` : '') + (r.empty.length ? ` Javobsiz: ${clip(r.empty)}.` : '');

  // ---------- O'quvchi ----------
  function mine(id, user) {
    const t = open(get('SELECT * FROM tests WHERE id=?', id)), w = t && workOf(id, user.id);
    if (!t || !(invited(t, user) || w)) throw new HttpError(404, 'Test topilmadi');
    return { t, w };
  }
  const brief = (t, w) => { const state = stateOf(t); return { id: t.id, title: t.title, starts: t.starts, ends: t.ends, count: t.questions.length, state, started: !!w, submitted: w?.submitted ?? null, answered: w ? Object.keys(w.answers).length : 0,
    result: state === 'tugagan' && w ? check(t.questions, w.answers) : undefined }; };
  /** Kalit faqat tugagach, sahifalar esa faqat ish boshlangach yuboriladi. */
  function view({ t, w }) {
    const b = brief(t, w), done = b.state === 'tugagan';
    return { ...b, now: Date.now(), pages: done || w ? t.pages : [], answers: w?.answers ?? {},
      questions: t.questions.map((q, i) => ({ t: q.t, n: q.n, ...(done ? { key: q.key, keys: q.keys, ok: isRight(q, w?.answers[i + 1]) } : {}) })) };
  }
  const forStudent = user => all('SELECT * FROM tests WHERE track=? OR id IN (SELECT test_id FROM test_works WHERE user_id=?) ORDER BY starts DESC', user.track, user.id).map(open)
    .map(t => ({ t, w: workOf(t.id, user.id) })).filter(({ t, w }) => w || invited(t, user));
  function writable(id, user) {
    const m = mine(id, user);
    if (stateOf(m.t) === 'kutilmoqda') throw new HttpError(409, 'Test hali boshlanmagan');
    if (stateOf(m.t) === 'tugagan') throw new HttpError(409, 'Vaqt tugadi, javoblar endi qabul qilinmaydi');
    if (m.w?.submitted) throw new HttpError(409, "Javoblaringiz topshirilgan, endi o'zgartirib bo'lmaydi");
    return m;
  }

  // ---------- Ustoz ----------
  const own = (id, user) => { const t = open(get('SELECT * FROM tests WHERE id=? AND track=?', id, user.track)); if (!t) throw new HttpError(404, 'Test topilmadi'); return t; };
  function people(t) {
    const works = new Map(all('SELECT * FROM test_works WHERE test_id=?', t.id).map(w => [w.user_id, { ...w, answers: JSON.parse(w.answers) }])), done = stateOf(t) === 'tugagan';
    return all("SELECT id,name,class,avatar,role,track FROM users WHERE role='student' ORDER BY CAST(class AS INTEGER), class, name").filter(u => works.has(u.id) || invited(t, u)).map(({ role, track, ...u }) => {
      const w = works.get(u.id);
      return { ...u, state: !w ? 'yoq' : w.submitted ? 'topshirdi' : done ? 'vaqt' : 'ishlayapti', started: w?.started, submitted: w?.submitted, answers: w?.answers, result: w && check(t.questions, w.answers) };
    });
  }
  function cleanQuestions(v) {
    const qs = list(v, MAX_QUESTIONS, 'Savollar').map((q, i) => {
      if (q?.t === 'y') {
        if (!Number.isInteger(q.n) || q.n < 2 || q.n > LETTERS.length) throw bad(`${i + 1}-savol: variantlar soni noto'g'ri`);
        if (!Number.isInteger(q.key) || q.key < 0 || q.key >= q.n) throw bad(`${i + 1}-savolning to'g'ri javobi belgilanmagan`);
        return { t: 'y', n: q.n, key: q.key };
      }
      if (q?.t === 'o') {
        const keys = list(q.keys, 10, `${i + 1}-savol javoblari`).map(k => str(k, 200, `${i + 1}-savol javobi`)).filter(k => plain(k));
        if (!keys.length) throw bad(`${i + 1}-savolning to'g'ri javobi yozilmagan`);
        return { t: 'o', keys };
      }
      throw bad(`${i + 1}-savol turi noto'g'ri`);
    });
    if (!qs.length) throw bad("Kamida bitta savol bo'lsin");
    return qs;
  }
  const time = (v, name) => { if (!Number.isSafeInteger(v) || v < 0 || v > 4e12) throw bad(`${name} noto'g'ri`); return v; };
  function times(b) {
    const starts = time(b.starts, 'Boshlanish vaqti'), ends = time(b.ends, 'Tugash vaqti');
    if (ends - starts < MIN) throw bad("Tugash vaqti boshlanishdan keyin bo'lsin");
    if (ends - starts > 31 * DAY) throw bad("Test 31 kundan uzoq bo'lmasin");
    if (ends <= Date.now()) throw bad("Tugash vaqti o'tib ketgan");
    return { starts, ends };
  }
  const cleanClasses = v => [...new Set(list(v, 100, 'Guruhlar').map(c => str(c, 20, 'Guruh', true)))];
  function cleanPages(v) {
    const p = list(v, MAX_PAGES, 'Sahifalar').map(x => {
      if (!/^\/uploads\/[a-f0-9]+\.(png|jpg|webp)$/.test(x?.src)) throw bad("Sahifa rasmi noto'g'ri");
      const w = Math.trunc(x.w), h = Math.trunc(x.h); if (!(w > 0 && w < 1e4 && h > 0 && h < 4e4)) throw bad("Sahifa o'lchami noto'g'ri");
      return { src: x.src, w, h };
    });
    if (!p.length) throw bad('PDF fayl tanlanmagan');
    return p;
  }

  /** Tugagan testlar haqida Jarvis bir marta xabar beradi. Server o'chib yongan bo'lsa, keyin yuboriladi. */
  function tick() {
    for (const row of all('SELECT * FROM tests WHERE notified=0 AND ends<=?', Date.now())) tx(db, () => {
      if (!run('UPDATE tests SET notified=1 WHERE id=? AND notified=0', row.id).changes) return;
      const t = open(row), ps = people(t), took = ps.filter(p => p.result), link = [['#/testlar/' + t.id, "Natijani ko'rish"]];
      for (const p of ps) notice(p.id, `«${t.title}» testining vaqti tugadi, javoblar endi qabul qilinmaydi.\n` + (p.result ? `Javoblaringizni tekshirdim: ${sum(p.result)}` : 'Siz bu testda qatnashmadingiz.'), { links: link });
      const avg = took.length && Math.round(took.reduce((a, p) => a + 100 * p.result.right / p.result.total, 0) / took.length);
      for (const u of all("SELECT id FROM users WHERE role='teacher' AND track=?", t.track)) notice(u.id, `«${t.title}» testi tugadi, javoblarni tekshirdim. ${ps.length} o'quvchidan ${took.length} tasi qatnashdi` + (took.length ? `, o'rtacha natija ${avg}%.` : '.'), { links: [['#/ustoz/testlar/' + t.id, 'Natijalar']] });
    });
  }

  const routes = [
    ['GET', '/api/tests', 'user', ({ user }) => { tick(); return { now: Date.now(), tests: forStudent(user).map(({ t, w }) => brief(t, w)) }; }],
    // Menyudagi raqam va tugash xabari uchun: yengil, tez-tez so'raladi
    ['GET', '/api/tests/open', 'user', ({ user }) => { tick(); const now = Date.now();
      return { now, open: user.role !== 'student' ? [] : forStudent(user).filter(({ t }) => stateOf(t, now) === 'ochiq').map(({ t, w }) => ({ id: t.id, title: t.title, ends: t.ends, started: !!w, submitted: !!w?.submitted })) }; }],
    ['GET', '/api/tests/:id', 'user', ({ id, user }) => { tick(); return view(mine(id, user)); }],
    ['POST', '/api/tests/:id/start', 'user', ({ id, user }) => {
      const m = writable(id, user); run('INSERT OR IGNORE INTO test_works(test_id,user_id,started) VALUES(?,?,?)', id, user.id, Date.now());
      return view(mine(m.t.id, user));
    }],
    ['PUT', '/api/tests/:id', 'user', ({ id, user, body }) => tx(db, () => {
      const { t, w } = writable(id, user); if (!w) throw new HttpError(409, 'Avval testni boshlang');
      const q = t.questions[body.n - 1]; if (!Number.isInteger(body.n) || !q) throw bad('Savol topilmadi');
      let v = body.answer ?? null;
      if (q.t === 'o' && v !== null) v = str(v, 200, 'Javob') || null;
      else if (v !== null && !(Number.isInteger(v) && v >= 0 && v < q.n)) throw bad("Javob noto'g'ri");
      if (v === null) delete w.answers[body.n]; else w.answers[body.n] = v;
      run('UPDATE test_works SET answers=? WHERE test_id=? AND user_id=?', JSON.stringify(w.answers), id, user.id);
      return { ok: true };
    })],
    ['POST', '/api/tests/:id/submit', 'user', ({ id, user }) => {
      const { w } = writable(id, user); if (!w) throw new HttpError(409, 'Avval testni boshlang');
      run('UPDATE test_works SET submitted=? WHERE test_id=? AND user_id=? AND submitted IS NULL', Date.now(), id, user.id);
      return view(mine(id, user));
    }],

    ['GET', '/api/admin/tests', 'teacher', ({ user }) => { tick(); return { now: Date.now(),
      classes: all("SELECT class, COUNT(*) AS n FROM users WHERE role='student' AND track=? GROUP BY class ORDER BY CAST(class AS INTEGER)=0, CAST(class AS INTEGER), class", user.track),
      tests: all('SELECT * FROM tests WHERE track=? ORDER BY starts DESC', user.track).map(open).map(t => { const ps = people(t); return { id: t.id, title: t.title, starts: t.starts, ends: t.ends, classes: t.classes, count: t.questions.length, state: stateOf(t), invited: ps.length, took: ps.filter(p => p.result).length, submitted: ps.filter(p => p.submitted).length }; }) }; }],
    ['GET', '/api/admin/tests/:id', 'teacher', ({ id, user }) => { tick(); const t = own(id, user); return { ...t, state: stateOf(t), now: Date.now(), people: people(t) }; }],
    ['POST', '/api/admin/tests', 'teacher', ({ body, user }) => {
      const { starts, ends } = times(body), title = str(body.title, 200, 'Test nomi', true), questions = cleanQuestions(body.questions), pages = cleanPages(body.pages);
      return { id: Number(run('INSERT INTO tests(track,title,pages,questions,classes,starts,ends) VALUES(?,?,?,?,?,?,?)', user.track, title, JSON.stringify(pages), JSON.stringify(questions), JSON.stringify(cleanClasses(body.classes)), starts, ends).lastInsertRowid) };
    }],
    ['PUT', '/api/admin/tests/:id', 'teacher', ({ id, body, user }) => {
      const { old, next } = tx(db, () => {
        const t = own(id, user), state = stateOf(t), title = str(body.title, 200, 'Test nomi', true), questions = cleanQuestions(body.questions);
        let { pages, classes, starts, ends } = t;
        if (state !== 'kutilmoqda' && (questions.length !== t.questions.length || questions.some((q, i) => q.t !== t.questions[i].t || q.n !== t.questions[i].n))) throw new HttpError(409, "Test boshlangan: savollar soni va turini o'zgartirib bo'lmaydi, faqat kalitni tuzatish mumkin");
        if (state !== 'tugagan') {
          ({ starts, ends } = times({ starts: state === 'ochiq' ? t.starts : body.starts, ends: body.ends })); classes = cleanClasses(body.classes);
          if (state === 'kutilmoqda' && body.pages) pages = cleanPages(body.pages);
        } else if (body.ends !== undefined && body.ends !== t.ends) throw new HttpError(409, "Test tugagan, javoblar ochilgan: vaqtini uzaytirib bo'lmaydi");
        const old = state === 'tugagan' ? people(t) : null;
        run('UPDATE tests SET title=?, questions=?, pages=?, classes=?, starts=?, ends=? WHERE id=?', title, JSON.stringify(questions), JSON.stringify(pages), JSON.stringify(classes), starts, ends, id);
        const next = own(id, user);
        // Kalit tuzatilib, kimningdir bali o'zgarsa, unga aytamiz
        if (old && t.notified) for (const p of people(next)) { const was = old.find(o => o.id === p.id)?.result; if (was && was.right !== p.result.right) notice(p.id, `«${next.title}» testining kaliti tuzatildi, natijangiz yangilandi: ${sum(p.result)}`, { links: [['#/testlar/' + id, "Natijani ko'rish"]] }); }
        return { old: t, next };
      });
      removeUnused(old.pages.filter(p => !next.pages.some(x => x.src === p.src)).map(p => p.src));
      return { ok: true };
    }],
    ['POST', '/api/admin/tests/:id/finish', 'teacher', ({ id, user }) => {
      if (stateOf(own(id, user)) !== 'ochiq') throw new HttpError(409, 'Bu test hozir ochiq emas');
      run('UPDATE tests SET ends=? WHERE id=?', Date.now(), id); tick(); return { ok: true };
    }],
    ['DELETE', '/api/admin/tests/:id', 'teacher', ({ id, user }) => { const t = own(id, user); run('DELETE FROM tests WHERE id=?', id); removeUnused(t.pages.map(p => p.src)); return { ok: true }; }],
  ];

  /** Profil uchun: tugagan testlardagi natijalar. */
  const results = user => all('SELECT t.id,t.title,t.ends,t.questions,w.answers FROM test_works w JOIN tests t ON t.id=w.test_id WHERE w.user_id=? AND t.ends<=? ORDER BY t.ends DESC LIMIT 20', user, Date.now())
    .map(({ questions, answers, ...t }) => { const { right, total } = check(JSON.parse(questions), JSON.parse(answers)); return { ...t, right, total }; });
  return { routes, tick, results };
}
