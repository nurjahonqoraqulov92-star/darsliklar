// Repetitor ishi: guruhlar, davomat, uy vazifa, to'lov va qarz, e'lonlar.
// Kunlar doim Toshkent vaqtida: server boshqa mamlakatda (UTC) tursa ham kun siljimaydi.
import { cleanGroup, cleanName, Limiter } from './auth.js';

export const TUTOR_SCHEMA = `
CREATE TABLE IF NOT EXISTS groups(
  id INTEGER PRIMARY KEY, track TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'oy' CHECK(mode IN ('oy','dars')), absent INTEGER NOT NULL DEFAULT 0,
  link TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', UNIQUE(track, name));
-- O'quvchi kartasi. note faqat ustozga ko'rinadi. fee bo'sh bo'lsa, guruh narxi olinadi
CREATE TABLE IF NOT EXISTS cards(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, phone TEXT NOT NULL DEFAULT '', parent_name TEXT NOT NULL DEFAULT '',
  parent_phone TEXT NOT NULL DEFAULT '', birthday TEXT NOT NULL DEFAULT '', school TEXT NOT NULL DEFAULT '', goal TEXT NOT NULL DEFAULT '',
  joined TEXT NOT NULL DEFAULT '', grace TEXT NOT NULL DEFAULT '', fee INTEGER, note TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'faol' CHECK(state IN ('faol','tatil','ketgan')));
-- Mashg'ulot davomat, mavzu yoki eslatma yozilganda ochiladi. Bir guruh (yoki yakka o'quvchi) uchun kuniga bitta
CREATE TABLE IF NOT EXISTS meetings(
  id INTEGER PRIMARY KEY AUTOINCREMENT, track TEXT NOT NULL, title TEXT NOT NULL, group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL, topic TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', UNIQUE(track, group_id, day), UNIQUE(track, user_id, day));
CREATE INDEX IF NOT EXISTS meetings_day ON meetings(track, day);
CREATE TABLE IF NOT EXISTS attendance(
  meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK(state IN ('keldi','kech','sababli','yoq')), mark INTEGER, note TEXT NOT NULL DEFAULT '', PRIMARY KEY(meeting_id, user_id));
CREATE INDEX IF NOT EXISTS attendance_user ON attendance(user_id);
CREATE TABLE IF NOT EXISTS homework(
  id INTEGER PRIMARY KEY AUTOINCREMENT, track TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', files TEXT NOT NULL DEFAULT '[]', lesson_id INTEGER REFERENCES lessons(id) ON DELETE SET NULL,
  classes TEXT NOT NULL DEFAULT '[]', people TEXT NOT NULL DEFAULT '[]', due INTEGER NOT NULL, late INTEGER NOT NULL DEFAULT 1, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hw_works(
  hw_id INTEGER NOT NULL REFERENCES homework(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL DEFAULT '', files TEXT NOT NULL DEFAULT '[]',
  at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'topshirildi' CHECK(state IN ('topshirildi','qaytarildi','tekshirildi')), score INTEGER, comment TEXT NOT NULL DEFAULT '', checked INTEGER, PRIMARY KEY(hw_id, user_id));
-- Vazifa fayllarining egasi: birovning ishini havolasini bilgan boshqa o'quvchi ham ocha olmaydi
CREATE TABLE IF NOT EXISTS hw_files(name TEXT PRIMARY KEY, user_id INTEGER NOT NULL, at INTEGER NOT NULL);
-- Hisoblangan pul (oylik, dars uchun yoki qo'shimcha). Qarz = dues - payments
CREATE TABLE IF NOT EXISTS dues(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('oy','dars','boshqa')),
  month TEXT NOT NULL, meeting_id INTEGER REFERENCES meetings(id) ON DELETE CASCADE, amount INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS dues_month ON dues(user_id, month) WHERE kind='oy';
CREATE INDEX IF NOT EXISTS dues_user ON dues(user_id);
CREATE TABLE IF NOT EXISTS payments(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, amount INTEGER NOT NULL, method TEXT NOT NULL, day TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id);
CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY AUTOINCREMENT, track TEXT NOT NULL, amount INTEGER NOT NULL, day TEXT NOT NULL, note TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY AUTOINCREMENT, track TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', classes TEXT NOT NULL DEFAULT '[]', pinned INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sent(key TEXT PRIMARY KEY, at INTEGER NOT NULL);
`;

const DAY = 864e5, TZ = 5 * 36e5;
export const METHODS = ['naqd', 'karta', 'click', 'payme', 'bank'];
export const dayOf = (t = Date.now()) => new Date(t + TZ).toISOString().slice(0, 10);
export const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const isDay = v => /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const nice = day => day.split('-').reverse().join('.');
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const monthWord = m => MONTHS[+m.slice(5, 7) - 1];
export const dayWord = day => `${+day.slice(8)}-${monthWord(day)}`;
export const money = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + " so'm";
const parse = r => r && { ...r, files: JSON.parse(r.files ?? '[]'), ...(r.classes !== undefined ? { classes: JSON.parse(r.classes) } : {}), ...(r.people !== undefined ? { people: JSON.parse(r.people) } : {}) };

/** "90 123 45 67", "+998901234567" kabi yozuvlarni bir xil qiladi. Bo'sh bo'lsa bo'sh, noto'g'ri bo'lsa null. */
export function cleanPhone(v) {
  const s = String(v ?? '').slice(0, 40).replace(/[^\d+]/g, ''); if (!s) return '';
  const d = s.replace(/\+/g, ''), full = d.length === 9 ? '998' + d : d;
  return /^\d{10,15}$/.test(full) ? '+' + full : null;
}

export function tutorRoutes({ db, tx, all, get, run, str, list, bad, HttpError, removeUnused, notice, log, prefsOf, online = () => ({}), dropped = () => {} }) {
  const date = (v, name) => { if (!isDay(v)) throw bad(`${name} noto'g'ri`); return v; };
  const month = v => { if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(v ?? '')) throw bad("Oy noto'g'ri"); return v; };
  const sum = (v, name, zero = false) => { const n = Number(v); if (!Number.isInteger(n) || n < (zero ? 0 : 1) || n > 1e9) throw bad(`${name} noto'g'ri`); return n; };
  const web = v => { const s = str(v, 500, 'Havola'); if (!s) return ''; let u; try { u = new URL(s); } catch {} if (u?.protocol !== 'https:') throw bad("Havola https:// bilan boshlansin"); return u.href; };
  const phone = (v, name) => { const p = cleanPhone(v); if (p === null) throw bad(`${name} noto'g'ri. Masalan: +998 90 123 45 67`); return p; };
  const insert = (table, row) => Number(run(`INSERT INTO ${table}(${Object.keys(row)}) VALUES(${Object.keys(row).map(() => '?')})`, ...Object.values(row)).lastInsertRowid);

  /** Bildirishnoma Jarvis chatiga tushadi. O'quvchi sozlamada o'chirgan turi yuborilmaydi. */
  const tell = (id, kind, text, links) => { if (prefsOf(id).notify?.[kind] !== false) notice(id, text, links ? { links } : {}); };

  // ---------- Guruh va o'quvchi ----------
  const ensureGroup = (track, name) => { if (name) run('INSERT OR IGNORE INTO groups(track,name) VALUES(?,?)', track, name); };
  for (const g of all("SELECT DISTINCT track, class FROM users WHERE role='student'")) ensureGroup(g.track, g.class);
  const groupOf = (id, user) => { const g = get('SELECT * FROM groups WHERE id=? AND track=?', id, user.track); if (!g) throw new HttpError(404, 'Guruh topilmadi'); return g; };
  const groupsOf = track => all(`SELECT g.id,g.name,g.price,g.mode,g.absent,g.link,g.note, (SELECT COUNT(*) FROM users u LEFT JOIN cards c ON c.user_id=u.id WHERE u.role='student' AND u.track=g.track AND u.class=g.name AND COALESCE(c.state,'faol')<>'ketgan') AS students FROM groups g WHERE g.track=? ORDER BY CAST(g.name AS INTEGER)=0, CAST(g.name AS INTEGER), g.name`, track);
  const student = (id, user) => { const u = get("SELECT id,name,class,login,track,avatar FROM users WHERE id=? AND role='student' AND track=?", Number(id) || 0, user.track); if (!u) throw new HttpError(404, "O'quvchi topilmadi"); return u; };
  const card = id => { run('INSERT OR IGNORE INTO cards(user_id) VALUES(?)', id); return get('SELECT * FROM cards WHERE user_id=?', id); };
  const fees = `SELECT u.id, COALESCE(c.fee, g.price, 0) AS fee, COALESCE(g.mode,'oy') AS mode, COALESCE(g.absent,0) AS absent, COALESCE(c.state,'faol') AS state, COALESCE(c.joined,'') AS joined, COALESCE(c.grace,'') AS grace, u.track
    FROM users u LEFT JOIN cards c ON c.user_id=u.id LEFT JOIN groups g ON g.track=u.track AND g.name=u.class WHERE u.role='student'`;
  const feeOf = id => get(fees + ' AND u.id=?', id);
  const balance = id => get('SELECT COALESCE((SELECT SUM(amount) FROM payments WHERE user_id=?),0)-COALESCE((SELECT SUM(amount) FROM dues WHERE user_id=?),0) AS n', id, id).n;
  /** Narx yoki guruh o'zgarsa, joriy oyning hali qo'lda tuzatilmagan qarzi ham yangilanadi. */
  function repriced(ids, change) {
    const old = new Map(ids.map(id => [id, feeOf(id)])); change();
    for (const id of ids) { const a = old.get(id), b = feeOf(id); if (a.fee > 0 && a.fee !== b.fee && a.mode === 'oy' && b.mode === 'oy') run("UPDATE dues SET at=CASE WHEN amount<? THEN ? ELSE at END, amount=? WHERE user_id=? AND month=? AND kind='oy' AND amount=?", b.fee, Date.now(), b.fee, id, dayOf().slice(0, 7), a.fee); }
    monthly();
  }
  /** Oylik to'lovni har oy boshida (yoki narx qo'yilganda) bir marta hisobga yozadi. */
  function monthly() {
    const m = dayOf().slice(0, 7);
    for (const t of all("SELECT id, track FROM users WHERE role='teacher'")) {
      if (prefsOf(t.id).autoDues === false) continue;
      for (const s of all(fees + " AND u.track=? AND NOT EXISTS(SELECT 1 FROM dues d WHERE d.user_id=u.id AND d.month=? AND d.kind='oy')", t.track, m))
        if (s.mode === 'oy' && s.fee > 0 && s.state === 'faol' && s.joined.slice(0, 7) <= m) insert('dues', { user_id: s.id, kind: 'oy', month: m, amount: s.fee, at: Date.now() });
    }
  }

  // ---------- Oylik holati va qulf ----------
  // Shu tizim ishga tushgunicha yig'ilgan eski qarz uchun hech kim qulflanmaydi
  run("INSERT OR IGNORE INTO meta VALUES('tolov_boshi',?)", dayOf());
  const began = get("SELECT value FROM meta WHERE key='tolov_boshi'").value, payFrom = began.slice(0, 7), lockFrom = (+began.slice(8) <= 10 ? began : addDays(payFrom + '-28', 7)).slice(0, 7);
  /** Ustoz sozlagan kunlar: to'lov kuni va shu kundan keyin sayt yopiladigan kun. */
  const rulesOf = track => { const t = teacherId(track), p = t ? prefsOf(t) : {}; return { payDay: p.payDay ?? 5, lockDay: p.lockDay ?? 15, lock: p.lock !== false }; };
  const teacherId = track => get("SELECT id FROM users WHERE role='teacher' AND track=? ORDER BY id LIMIT 1", track)?.id;
  /** Shu oyning holati va qulf. To'lovlar avval oyliklarni eskisidan boshlab yopadi: kitob kabi qo'shimcha qarz belgini buzmaydi.
   *  Har safar hisobdan chiqariladi, shuning uchun to'lov yozilishi bilan sayt o'zi ochiladi. */
  function payOf(id, now = Date.now()) {
    const f = feeOf(id), r = rulesOf(f.track), month = dayOf(now).slice(0, 7), day = dayOf(now - 6 * 36e5); // qulf ertalab 6 da tushadi: kechasi boshlangan test uzilmaydi
    // Tizimgacha bo'lgan qarz alohida turadi: yangi to'lov avval yangi oylikni yopadi. Oldindan to'langani esa o'tadi
    const before = get('SELECT COALESCE((SELECT SUM(amount) FROM payments WHERE user_id=? AND day<?),0)-COALESCE((SELECT SUM(amount) FROM dues WHERE user_id=? AND month<?),0) AS n', id, payFrom + '-01', id, payFrom).n;
    let rest = Math.max(0, before) + get('SELECT COALESCE(SUM(amount),0) AS n FROM payments WHERE user_id=? AND day>=?', id, payFrom + '-01').n;
    const rows = all("SELECT kind,month,amount,at FROM dues WHERE user_id=? AND month>=? ORDER BY kind='boshqa', month, kind='dars', id", id, payFrom).map(d => { const got = Math.min(rest, d.amount); rest -= got; return { ...d, left: d.amount - got }; }).filter(d => d.kind === 'oy');
    const cur = rows.find(d => d.month === month && d.amount > 0), bound = r.lock && f.state === 'faol' && f.mode === 'oy' && f.fee > 0;
    // Hisob yozilganidan keyin kamida 7 kun vaqt bor: oy o'rtasida qo'shilgan o'quvchi darrov qulflanmaydi
    const risk = !bound ? [] : rows.filter(d => d.left && d.month >= lockFrom).map(d => ({ ...d, until: [`${d.month}-${String(r.lockDay).padStart(2, '0')}`, addDays(dayOf(d.at), 7), f.grace].sort().at(-1) })), late = risk.filter(d => day > d.until);
    return { month, state: !cur ? null : !cur.left ? 'tolangan' : cur.left < cur.amount ? 'qisman' : 'tolanmagan', left: cur?.left ?? 0, until: risk.map(d => d.until).sort()[0] ?? null, locked: late.length > 0, since: late[0]?.month ?? null, need: late.reduce((a, d) => a + d.left, 0), grace: f.grace >= day ? f.grace : '' };
  }
  /** To'lovni yozadi va o'quvchiga aytadi. Ustoz ham, Payme va Click ham shu yerdan o'tadi. */
  function addPayment(s, { amount, method, day = dayOf(), note = '' }) {
    const was = payOf(s.id).locked, id = insert('payments', { user_id: s.id, amount, method, day, note, at: Date.now() }), left = balance(s.id), open = was && !payOf(s.id).locked;
    const text = `To'lov qabul qilindi: ${money(amount)}, ${nice(day)}. ` + (left < 0 ? `Qolgan qarz: ${money(-left)}.` : left > 0 ? `Oldindan to'langan: ${money(left)}.` : "Qarzingiz yo'q.") + (open ? ' Sayt yana ochildi.' : ''), links = [['#/tolov', "To'lovlarim"]];
    if (open) notice(s.id, text, { links }); else tell(s.id, 'tolov', text, links);
    return { id, balance: left, locked: was && !open };
  }
  const debtText = (id, b, today) => { const p = payOf(id), r = rulesOf(feeOf(id).track), payDate = `${today.slice(0, 7)}-${String(r.payDay).padStart(2, '0')}`;
    return `To'lov eslatmasi: ${money(-b)} to'lanmagan.` + (today <= payDate ? ` To'lov kuni: ${dayWord(payDate)}.` : '') + (p.locked ? ' Sayt shu sababli yopilgan.' : p.until && today > payDate ? ` ${dayWord(addDays(p.until, 1))}gacha to'lanmasa, sayt yopiladi.` : ''); };
  /** Har kungi ish: yangi oylikni aytish, eslatish, muddati o'tganni qulflash. */
  function watchPay() {
    const now = Date.now(), today = dayOf(now), d = +today.slice(8), links = [['#/tolov', "To'lovlarim"]];
    for (const track of new Set(all("SELECT track FROM users WHERE role='teacher'").map(t => t.track))) {
      const r = rulesOf(track), turn = d === r.payDay - 2 || (d >= r.payDay && (d - r.payDay) % 3 === 0), payDate = `${today.slice(0, 7)}-${String(r.payDay).padStart(2, '0')}`, shut = [];
      for (const s of people(track).filter(p => p.state === 'faol')) {
        const b = balance(s.id); if (b >= 0) continue; const p = payOf(s.id, now);
        if (p.locked) { if (once(`q|${s.id}|${p.until}`)) { shut.push(`${s.name} (${s.class}): ${money(p.need)}`); notice(s.id, `To'lov muddati o'tdi, sayt vaqtincha yopildi. To'lanmagan: ${money(-b)}. To'lov tushishi bilan o'zi ochiladi. Naqd to'lagan bo'lsangiz, ustozingizga ayting.`, { links }); } continue; }
        // Narxni adashib yozgan ustoz 10 daqiqada tuzatib olsin: noto'g'ri summa hammaga ketib qolmasin
        if (p.left && get("SELECT 1 FROM dues WHERE user_id=? AND kind='oy' AND month=? AND at<?", s.id, p.month, now - 600e3) && once(`oy|${s.id}|${p.month}`)) { once(`t|${s.id}|${today}`);
          notice(s.id, `${monthWord(p.month).replace(/^./, c => c.toUpperCase())} oyi uchun to'lov: ${money(p.left)}. ` + (today <= payDate ? `${dayWord(payDate)}gacha to'lang.` : "To'lov kuni o'tgan, iloji boricha tezroq to'lang."), { links }); continue; }
        if (turn && once(`t|${s.id}|${today}`)) notice(s.id, debtText(s.id, b, today), { links });
      }
      if (shut.length) notice(teacherId(track), `To'lov muddati o'tdi, ${shut.length} ta o'quvchiga saytni yopdim:\n${shut.slice(0, 30).map(x => '• ' + x).join('\n')}${shut.length > 30 ? `\nva yana ${shut.length - 30} ta` : ''}\nNaqd to'lagan bo'lsa, «To'lovlar»da «Naqd to'ladi»ni bosing: sayt ochiladi.`, { links: [['#/ustoz/tolovlar', "To'lovlar"]] });
    }
  }
  const attendanceOf = id => { const r = get("SELECT COUNT(*) AS total, SUM(a.state IN ('keldi','kech')) AS came, SUM(a.state='kech') AS late, SUM(a.state='yoq') AS missed, ROUND(AVG(a.mark),1) AS mark FROM attendance a WHERE a.user_id=?", id);
    return { total: r.total, came: r.came ?? 0, late: r.late ?? 0, missed: r.missed ?? 0, mark: r.mark, percent: r.total ? Math.round(100 * r.came / r.total) : null }; };
  const visits = (id, n) => all("SELECT m.day, m.title, m.topic, a.state, a.mark, a.note FROM attendance a JOIN meetings m ON m.id=a.meeting_id WHERE a.user_id=? ORDER BY m.day DESC, m.id DESC LIMIT ?", id, n);

  // ---------- Davomat ----------
  const MEETING = 'SELECT m.id, m.day, m.title, m.group_id, m.user_id, m.topic, m.note, g.name AS class FROM meetings m LEFT JOIN groups g ON g.id=m.group_id WHERE m.track=?';
  /** Kalit: bazadagi raqam, "g<guruh>-<kun>" yoki "u<o'quvchi>-<kun>". make bo'lsa, hali yozilmagan mashg'ulot bazaga yoziladi. */
  function meeting(key, user, make = false) {
    const k = /^(?:(\d{1,12})|([gu])(\d{1,12})-(\d{4}-\d\d-\d\d))$/.exec(String(key ?? '')), lost = () => new HttpError(404, "Mashg'ulot topilmadi");
    if (!k) throw lost();
    if (k[1]) { const m = get(MEETING + ' AND m.id=?', user.track, Number(k[1])); if (!m) throw lost(); return { ...m, key: String(m.id) }; }
    const g = k[2] === 'g' ? groupOf(Number(k[3]), user) : null, u = g ? null : student(k[3], user), day = date(k[4], 'Sana');
    if (day > dayOf()) throw bad("Hali kelmagan kunga davomat qo'yib bo'lmaydi");
    const m = get(MEETING + ` AND m.day=? AND m.${g ? 'group_id' : 'user_id'}=?`, user.track, day, (g ?? u).id); if (m) return { ...m, key: String(m.id) };
    const row = { title: (g ?? u).name, group_id: g?.id ?? null, user_id: u?.id ?? null, day }, id = make ? insert('meetings', { track: user.track, ...row }) : null;
    return { id, key: id ? String(id) : k[0], ...row, topic: '', note: '', class: g?.name ?? null };
  }
  const roster = (m, track) => m.user_id ? all('SELECT id,name,class,avatar FROM users WHERE id=?', m.user_id)
    : all(`SELECT u.id,u.name,u.class,u.avatar FROM users u LEFT JOIN cards c ON c.user_id=u.id WHERE u.role='student' AND u.track=? AND ((u.class=(SELECT name FROM groups WHERE id=?)
        AND COALESCE(c.state,'faol')='faol' AND COALESCE(c.joined,'')<=?) OR u.id IN (SELECT user_id FROM attendance WHERE meeting_id=?)) ORDER BY u.name`, track, m.group_id, m.day, m.id);
  /** Dars bo'yicha to'laydiganlar uchun hisob. Qayta saqlansa, avval yozilgan narx o'zgarmaydi. */
  function charge(m) {
    const was = new Map(all("SELECT user_id, amount FROM dues WHERE meeting_id=?", m.id).map(d => [d.user_id, d.amount])); run('DELETE FROM dues WHERE meeting_id=?', m.id);
    for (const a of all('SELECT * FROM attendance WHERE meeting_id=?', m.id)) { const f = feeOf(a.user_id);
      if (!was.has(a.user_id) && (f.mode !== 'dars' || !f.fee)) continue;
      if (a.state === 'keldi' || a.state === 'kech' || (a.state === 'yoq' && f.absent)) insert('dues', { user_id: a.user_id, kind: 'dars', month: m.day.slice(0, 7), meeting_id: m.id, amount: was.get(a.user_id) ?? f.fee, note: `${nice(m.day)} mashg'uloti`, at: Date.now() }); }
  }

  // ---------- Uy vazifa ----------
  const invited = (hw, u) => hw.track === u.track && ((!hw.classes.length && !hw.people.length) || hw.classes.includes(u.class) || hw.people.includes(u.id));
  const hwOf = (id, user) => { const hw = parse(get('SELECT * FROM homework WHERE id=? AND track=?', id, user.track)); if (!hw) throw new HttpError(404, 'Vazifa topilmadi'); return hw; };
  const work = (hw, u) => parse(get('SELECT * FROM hw_works WHERE hw_id=? AND user_id=?', hw, u));
  const hwState = (hw, w) => w ? w.state : Date.now() > hw.due ? 'otgan' : 'yangi';
  const hwFor = u => { const joined = get('SELECT joined FROM cards WHERE user_id=?', u.id)?.joined ?? '';
    return all('SELECT h.*, l.title AS lesson FROM homework h LEFT JOIN lessons l ON l.id=h.lesson_id WHERE h.track=? ORDER BY h.due DESC LIMIT 300', u.track).map(parse).map(hw => ({ hw, w: work(hw.id, u.id) })).filter(({ hw, w }) => w || (invited(hw, u) && dayOf(hw.due) >= joined)); };
  const hwBrief = ({ hw, w }) => ({ id: hw.id, title: hw.title, due: hw.due, late: !!hw.late, lesson: hw.lesson, lesson_id: hw.lesson_id, state: hwState(hw, w), at: w?.at, score: w?.state === 'tekshirildi' ? w.score : null });
  const hwPeople = hw => { const works = new Map(all('SELECT * FROM hw_works WHERE hw_id=?', hw.id).map(w => [w.user_id, parse(w)]));
    return all("SELECT u.id,u.name,u.class,u.avatar,u.track,COALESCE(c.state,'faol') AS life,COALESCE(c.joined,'') AS joined FROM users u LEFT JOIN cards c ON c.user_id=u.id WHERE u.role='student' AND u.track=? ORDER BY u.class,u.name", hw.track)
      .filter(u => works.has(u.id) || (invited(hw, u) && u.life === 'faol' && dayOf(hw.due) >= u.joined)).map(({ track, life, joined, ...u }) => ({ ...u, work: works.get(u.id) ?? null, state: hwState(hw, works.get(u.id)) })); };
  /** Faylni faqat o'zi yuklagan odam ishiga biriktira oladi. */
  const files = (v, user, had = []) => [...new Set(list(v, 10, 'Fayllar'))].map(u => { const m = /^\/uploads\/([a-f0-9]+\.(png|jpg|webp|gif|pdf))$/.exec(u);
    if (!m || !(had.includes(u) || get('SELECT 1 FROM hw_files WHERE name=? AND user_id=?', m[1], user.id))) throw bad("Fayl noto'g'ri, qayta yuklang"); return u; });
  const target = (b, user) => ({ classes: [...new Set(list(b.classes, 100, 'Guruhlar').map(c => str(c, 30, 'Guruh', true)))], people: [...new Set(list(b.people, 200, "O'quvchilar").map(id => student(id, user).id))] });
  function cleanHomework(b, user, had) {
    const due = Number(b.due); if (!Number.isSafeInteger(due) || due > Date.now() + 366 * DAY) throw bad("Topshirish muddati noto'g'ri");
    const lesson = Number(b.lesson_id) || null; if (lesson && !get('SELECT 1 FROM lessons WHERE id=?', lesson)) throw bad('Dars topilmadi');
    const t = target(b, user);
    return { title: str(b.title, 200, 'Vazifa nomi', true), text: str(b.text, 10000, 'Vazifa matni'), files: JSON.stringify(files(b.files, user, had)), lesson_id: lesson, classes: JSON.stringify(t.classes), people: JSON.stringify(t.people), due, late: b.late === false ? 0 : 1 };
  }
  /** Fayl vazifa yoki to'lov chekiga tegishlimi: tegishli bo'lsa, o'chirilmaydi. */
  const uses = url => !!(get('SELECT 1 FROM homework WHERE instr(files,?)', url) || get('SELECT 1 FROM hw_works WHERE instr(files,?)', url) || get('SELECT 1 FROM cheks WHERE file=?', url));
  const uploads = new Limiter(60, 60 * 60e3);
  /** Fayl vazifaga tegishlimi va shu odam ko'ra oladimi. */
  function mayOpen(name, user) {
    const f = get('SELECT h.user_id, u.role, u.track FROM hw_files h LEFT JOIN users u ON u.id=h.user_id WHERE h.name=?', name);
    return !f || f.user_id === user.id || (user.track === f.track && (user.role === 'teacher' || (user.role === 'student' && f.role === 'teacher')));
  }

  // ---------- Umumiy hisobotlar ----------
  const teacherOf = track => { const t = get('SELECT id,name,avatar FROM users WHERE id=?', teacherId(track) ?? 0); return t && { ...t, ...(prefsOf(t.id).card ?? {}) }; };
  const wallet = id => ({ balance: balance(id), ...(({ fee, mode }) => ({ fee, mode }))(feeOf(id)), dues: all('SELECT id,kind,month,amount,note FROM dues WHERE user_id=? AND amount>0 ORDER BY month DESC, id DESC LIMIT 24', id), payments: all('SELECT id,amount,method,day,note FROM payments WHERE user_id=? ORDER BY day DESC, id DESC LIMIT 24', id) });
  const newsFor = u => all('SELECT * FROM news WHERE track=? ORDER BY pinned DESC, id DESC LIMIT 100', u.track).map(n => ({ ...n, classes: JSON.parse(n.classes) })).filter(n => !n.classes.length || n.classes.includes(u.class)).slice(0, 20).map(({ track, classes, ...n }) => n);
  const only = (user, role = 'student') => { if (user.role !== role) throw new HttpError(403, "Bu bo'lim o'quvchilar uchun"); };

  // ---------- Eslatmalar ----------
  const once = key => run('INSERT OR IGNORE INTO sent(key,at) VALUES(?,?)', key, Date.now()).changes > 0;
  let lastTick = 0;
  function tick(force = false) {
    const now = Date.now(); if (!force && now - lastTick < 60e3) return; lastTick = now;
    tx(db, () => {
      monthly();
      for (const row of all('SELECT * FROM homework WHERE due BETWEEN ? AND ?', now, now + DAY)) { const hw = parse(row);
        for (const p of hwPeople(hw)) if ((p.state === 'yangi' || p.state === 'qaytarildi') && hw.at < now - 2 * 36e5 && once(`h|${hw.id}|${hw.due}|${p.id}`)) tell(p.id, 'vazifa', `Eslatma: «${hw.title}» vazifasini topshirish muddati yaqinlashdi.`, [['#/vazifalar/' + hw.id, 'Vazifani ochish']]); }
      watchPay();
      run('DELETE FROM sent WHERE at<?', now - 40 * DAY); // oylik xabar bir oyda takrorlanmasin
      // Yuklanib, hech qayerga biriktirilmagan fayllar bir kundan keyin o'chadi
      for (const f of all('SELECT name FROM hw_files WHERE at<? AND at>?', now - DAY, now - 3 * DAY)) { const u = '/uploads/' + f.name;
        if (!uses(u)) { run('DELETE FROM hw_files WHERE name=?', f.name); removeUnused([u]); } }
    });
  }

  // ---------- Pul ----------
  const people = track => all(`SELECT u.id,u.name,u.class,u.avatar,COALESCE(c.state,'faol') AS state,c.phone,c.parent_phone,c.birthday FROM users u LEFT JOIN cards c ON c.user_id=u.id WHERE u.role='student' AND u.track=? ORDER BY u.class,u.name`, track);
  const csv = rows => '\ufeff' + rows.map(r => r.map(v => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+$/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; }).join(';')).join('\r\n');
  const STATE = { keldi: 'Keldi', kech: 'Kech keldi', sababli: 'Sababli', yoq: 'Kelmadi' };

  const routes = [
    // ---- O'quvchi
    ['GET', '/api/cabinet', 'user', ({ user }) => { only(user); const w = wallet(user.id);
      return { now: Date.now(), today: dayOf(), link: get('SELECT link FROM groups WHERE track=? AND name=?', user.track, user.class)?.link ?? '',
        homework: hwFor(user).filter(({ hw, w }) => hwState(hw, w) === 'yangi' || hwState(hw, w) === 'qaytarildi').reverse().map(hwBrief), checked: hwFor(user).filter(({ w }) => w?.state === 'tekshirildi').slice(0, 3).map(hwBrief),
        attendance: attendanceOf(user.id), visits: visits(user.id, 30), wallet: { balance: w.balance, fee: w.fee, mode: w.mode }, pay: payOf(user.id), news: newsFor(user).slice(0, 5), teacher: teacherOf(user.track) }; }],
    ['GET', '/api/wallet', 'user', ({ user }) => { only(user); return { ...wallet(user.id), card: teacherOf(user.track)?.pay ?? '', teacher: (({ phone = '', telegram = '' }) => ({ phone, telegram }))(teacherOf(user.track) ?? {}), pay: payOf(user.id), ...online(user) }; }],
    ['GET', '/api/homework', 'user', ({ user }) => { only(user); return { now: Date.now(), homework: hwFor(user).map(hwBrief) }; }],
    // Menyudagi raqam uchun
    ['GET', '/api/homework/open', 'user', ({ user }) => ({ n: user.role === 'student' ? hwFor(user).filter(({ hw, w }) => ['yangi', 'qaytarildi'].includes(hwState(hw, w))).length : 0 })],
    ['GET', '/api/homework/:id', 'user', ({ id, user }) => { only(user); const x = hwFor(user).find(({ hw }) => hw.id === id); if (!x) throw new HttpError(404, 'Vazifa topilmadi'); const { hw, w } = x;
      return { ...hwBrief(x), now: Date.now(), text: hw.text, files: hw.files, work: w && { text: w.text, files: w.files, at: w.at, state: w.state, score: w.state === 'topshirildi' ? null : w.score, comment: w.state === 'topshirildi' ? '' : w.comment }, open: w?.state !== 'tekshirildi' && (Date.now() <= hw.due || !!hw.late || w?.state === 'qaytarildi') }; }],
    ['POST', '/api/homework/:id', 'user', ({ id, user, body }) => { only(user);
      const old = tx(db, () => {
        const x = hwFor(user).find(({ hw }) => hw.id === id); if (!x) throw new HttpError(404, 'Vazifa topilmadi'); const { hw, w } = x;
        if (w?.state === 'tekshirildi') throw new HttpError(409, "Vazifa tekshirilgan, endi o'zgartirib bo'lmaydi");
        if (Date.now() > hw.due && !hw.late && w?.state !== 'qaytarildi') throw new HttpError(409, "Topshirish muddati o'tgan");
        const text = str(body.text, 10000, 'Javob'), f = files(body.files, user, w?.files); if (!text && !f.length) throw bad('Javob yozing yoki fayl qo\'shing');
        run("INSERT INTO hw_works(hw_id,user_id,text,files,at) VALUES(?,?,?,?,?) ON CONFLICT(hw_id,user_id) DO UPDATE SET text=excluded.text, files=excluded.files, at=excluded.at, state='topshirildi'", id, user.id, text, JSON.stringify(f), Date.now());
        return (w?.files ?? []).filter(u => !f.includes(u));
      });
      removeUnused(old); return { ok: true }; }],

    // ---- Ustoz: bugun
    ['GET', '/api/admin/today', 'teacher', ({ user }) => { const today = dayOf(), t = user.track, m = today.slice(0, 7), ps = people(t).filter(p => p.state === 'faol');
      const debts = ps.map(p => ({ id: p.id, name: p.name, class: p.class, balance: balance(p.id) })).filter(p => p.balance < 0).sort((a, b) => a.balance - b.balance);
      const soon = p => { if (!p.birthday) return null; const k = [0, 1, 2, 3, 4, 5, 6, 7].find(d => addDays(today, d).slice(5) === p.birthday.slice(5)); return k === undefined ? null : { id: p.id, name: p.name, in: k }; };
      return { now: Date.now(), today, groups: groupsOf(t).map(g => { const x = get('SELECT m.id, COUNT(a.user_id) AS marked, SUM(a.state IN (\'keldi\',\'kech\')) AS came FROM meetings m JOIN attendance a ON a.meeting_id=m.id WHERE m.track=? AND m.group_id=? AND m.day=? GROUP BY m.id', t, g.id, today); return { id: g.id, name: g.name, students: g.students, key: `g${g.id}-${today}`, marked: x?.marked ?? 0, came: x?.came ?? 0 }; }).filter(g => g.students),
        requests: get('SELECT COUNT(*) AS n FROM requests WHERE track=?', t).n, cheks: get("SELECT COUNT(*) AS n FROM cheks c JOIN users u ON u.id=c.user_id WHERE u.track=? AND c.state='kutmoqda'", t).n,
        homework: get("SELECT COUNT(*) AS n FROM hw_works w JOIN homework h ON h.id=w.hw_id WHERE h.track=? AND w.state='topshirildi'", t).n,
        essays: t === 'sertifikat' ? get("SELECT COUNT(*) AS n FROM sert_exams e JOIN users u ON u.id=e.user_id WHERE u.track=? AND e.state='tugadi' AND e.written IS NULL", t).n : 0,
        absent: ps.filter(p => { const v = visits(p.id, 2); return v.length === 2 && v.every(x => x.state === 'yoq'); }).map(({ id, name, class: c }) => ({ id, name, class: c })),
        shut: ps.filter(p => payOf(p.id).locked).length, debts: debts.slice(0, 6), debtCount: debts.length, debtSum: -debts.reduce((a, d) => a + d.balance, 0), birthdays: ps.map(soon).filter(Boolean).sort((a, b) => a.in - b.in), students: ps.length,
        income: get('SELECT COALESCE(SUM(p.amount),0) AS n FROM payments p JOIN users u ON u.id=p.user_id WHERE u.track=? AND substr(p.day,1,7)=?', t, m).n,
        came: get("SELECT ROUND(100.0*SUM(a.state IN ('keldi','kech'))/COUNT(*)) AS n FROM attendance a JOIN meetings x ON x.id=a.meeting_id WHERE x.track=? AND substr(x.day,1,7)=?", t, m).n,
        ready: { groups: get('SELECT COUNT(*) AS n FROM groups WHERE track=?', t).n > 0, price: get('SELECT COUNT(*) AS n FROM groups WHERE track=? AND price>0', t).n > 0, card: !!prefsOf(user.id).card?.phone } }; }],

    // ---- Guruhlar
    ['GET', '/api/admin/groups', 'teacher', ({ user }) => ({ groups: groupsOf(user.track) })],
    ['POST', '/api/admin/groups', 'teacher', ({ user, body }) => { const name = cleanGroup(body.name); if (!name) throw bad("Guruh nomini yozing (30 belgigacha), masalan: 1-guruh");
      if (get('SELECT 1 FROM groups WHERE track=? AND name=? COLLATE NOCASE', user.track, name)) throw new HttpError(409, 'Bu nomli guruh bor');
      return { id: insert('groups', { track: user.track, name, ...groupData(body) }) }; }],
    ['PUT', '/api/admin/groups/:id', 'teacher', ({ id, user, body }) => tx(db, () => { const g = groupOf(id, user), name = cleanGroup(body.name), d = groupData(body); if (!name) throw bad("Guruh nomini yozing (30 belgigacha), masalan: 1-guruh");
      if (get('SELECT 1 FROM groups WHERE track=? AND name=? COLLATE NOCASE AND id<>?', user.track, name, id)) throw new HttpError(409, 'Bu nomli guruh bor');
      repriced(all("SELECT id FROM users WHERE role='student' AND track=? AND class=?", user.track, g.name).map(u => u.id), () => {
        run('UPDATE groups SET name=?, price=?, mode=?, absent=?, link=?, note=? WHERE id=?', name, d.price, d.mode, d.absent, d.link, d.note, id);
        if (name !== g.name) { run("UPDATE users SET class=? WHERE role='student' AND track=? AND class=?", name, user.track, g.name); run('UPDATE meetings SET title=? WHERE group_id=?', name, id);
          for (const t of ['tests', 'homework', 'news']) for (const r of all(`SELECT id, classes FROM ${t} WHERE track=? AND instr(classes,?)`, user.track, JSON.stringify(g.name))) run(`UPDATE ${t} SET classes=? WHERE id=?`, JSON.stringify(JSON.parse(r.classes).map(c => c === g.name ? name : c)), r.id); }
      });
      return { ok: true }; })],
    ['DELETE', '/api/admin/groups/:id', 'teacher', ({ id, user }) => { const g = groupOf(id, user); if (get("SELECT 1 FROM users WHERE role='student' AND track=? AND class=?", user.track, g.name)) throw new HttpError(409, "Guruhda o'quvchilar bor (arxivdagilar ham hisobga olinadi). Avval ularni boshqa guruhga o'tkazing.");
      run('DELETE FROM meetings WHERE group_id=? AND NOT EXISTS(SELECT 1 FROM attendance a WHERE a.meeting_id=meetings.id)', id); run('DELETE FROM groups WHERE id=?', id); log(user.id, "Guruh o'chirildi", g.name); return { ok: true }; }],

    // ---- Davomat
    ['GET', '/api/admin/meeting', 'teacher', ({ user, q }) => { const m = meeting(q.get('key'), user), marks = new Map(m.id ? all('SELECT * FROM attendance WHERE meeting_id=?', m.id).map(a => [a.user_id, a]) : []);
      return { ...m, today: dayOf(), people: roster(m, user.track).map(u => { const a = marks.get(u.id); return { ...u, state: a?.state ?? null, mark: a?.mark ?? null, note: a?.note ?? '', balance: balance(u.id) }; }) }; }],
    // Davomat, baho va mavzu
    ['PUT', '/api/admin/meeting', 'teacher', ({ user, body }) => tx(db, () => { const m = meeting(body.key, user, true), topic = str(body.topic, 200, 'Mavzu'), note = str(body.note, 1000, 'Izoh'), ids = new Set(roster(m, user.track).map(u => u.id));
      const marks = list(body.marks, 500, 'Davomat').map(a => { if (!ids.has(a?.id) || !STATE[a.state]) throw bad("Davomat noto'g'ri"); const mark = a.mark === null || a.mark === undefined || a.mark === '' ? null : Number(a.mark); if (mark !== null && !(Number.isInteger(mark) && mark >= 1 && mark <= 5)) throw bad("Baho 1 dan 5 gacha bo'lsin"); return { id: a.id, state: a.state, mark, note: str(a.note, 300, 'Izoh') }; });
      if (!marks.length && !topic && !note) throw bad("Kim kelganini belgilang yoki mavzuni yozing");
      run('DELETE FROM attendance WHERE meeting_id=?', m.id); for (const a of marks) run('INSERT OR REPLACE INTO attendance VALUES(?,?,?,?,?)', m.id, a.id, a.state, a.mark, a.note);
      run('UPDATE meetings SET topic=?, note=? WHERE id=?', topic, note, m.id); charge(m);
      return { key: m.key }; })],
    // Adashib qo'yilgan davomat: bahosi va shu dars uchun yozilgan qarz ham o'chadi
    ['DELETE', '/api/admin/meetings/:id', 'teacher', ({ id, user }) => { const m = meeting(id, user); run('DELETE FROM meetings WHERE id=?', id); log(user.id, "Davomat o'chirildi", `${m.title}, ${nice(m.day)}`); return { ok: true }; }],
    ['GET', '/api/admin/journal', 'teacher', ({ user, q }) => { const g = groupOf(Number(q.get('group')) || 0, user), m = month(q.get('month') ?? dayOf().slice(0, 7)), rows = all('SELECT id,day,topic FROM meetings WHERE group_id=? AND substr(day,1,7)=? ORDER BY day', g.id, m);
      const marks = all("SELECT a.* FROM attendance a JOIN meetings m ON m.id=a.meeting_id WHERE m.group_id=? AND substr(m.day,1,7)=?", g.id, m), seen = new Set(marks.map(a => a.user_id));
      return { group: g.name, month: m, meetings: rows, people: people(user.track).filter(p => (p.class === g.name && p.state !== 'ketgan') || seen.has(p.id)).map(p => ({ id: p.id, name: p.name, marks: Object.fromEntries(marks.filter(a => a.user_id === p.id).map(a => [a.meeting_id, { state: a.state, mark: a.mark, note: a.note }])) })) }; }],

    // ---- O'quvchi kartasi
    ['GET', '/api/admin/students/:id/card', 'teacher', ({ id, user }) => { const u = student(id, user), { user_id, ...c } = card(id); return { ...c, wallet: wallet(id), pay: payOf(id), attendance: attendanceOf(id), visits: visits(id, 12), homework: hwFor(u).slice(0, 10).map(hwBrief) }; }],
    ['PUT', '/api/admin/students/:id/card', 'teacher', ({ id, user, body }) => tx(db, () => { const u = student(id, user), name = cleanName(body.name), cls = cleanGroup(body.class); if (!name) throw bad("Familiya va ismni to'liq yozing, masalan: Aliyev Vali"); if (!cls) throw bad('Guruhni tanlang');
      if (get("SELECT 1 FROM users WHERE role='student' AND name=? COLLATE NOCASE AND class=? AND track=? AND id<>?", name, cls, user.track, id)) throw new HttpError(409, `${name} (${cls}) ro'yxatda bor`);
      if (!['faol', 'tatil', 'ketgan'].includes(body.state)) throw bad("Holati noto'g'ri"); const c = personal(body), fee = body.fee === null || body.fee === undefined || body.fee === '' ? null : sum(body.fee, 'Narx', true), joined = body.joined ? date(body.joined, "Boshlagan kuni") : '', was = card(id);
      ensureGroup(user.track, cls);
      repriced([id], () => { run('UPDATE users SET name=?, class=? WHERE id=?', name, cls, id); run('UPDATE meetings SET title=? WHERE user_id=?', name, id);
        run('UPDATE cards SET phone=?, parent_name=?, parent_phone=?, birthday=?, school=?, goal=?, joined=?, fee=?, note=?, state=? WHERE user_id=?', c.phone, c.parent_name, c.parent_phone, c.birthday, c.school, c.goal, joined, fee, str(body.note, 3000, 'Izoh'), body.state, id); });
      if (body.state === 'ketgan' && was.state !== 'ketgan') { run('DELETE FROM sessions WHERE user_id=?', id); log(user.id, "O'quvchi arxivga olindi", u.name); }
      return { ok: true }; })],

    // ---- Uy vazifa
    ['GET', '/api/admin/homework', 'teacher', ({ user }) => ({ now: Date.now(), homework: all('SELECT * FROM homework WHERE track=? ORDER BY due DESC LIMIT 200', user.track).map(parse).map(hw => { const ps = hwPeople(hw); return { id: hw.id, title: hw.title, due: hw.due, classes: hw.classes, one: hw.people.length, total: ps.length, done: ps.filter(p => p.work).length, wait: ps.filter(p => p.state === 'topshirildi').length }; }) })],
    ['GET', '/api/admin/homework/:id', 'teacher', ({ id, user }) => { const hw = hwOf(id, user); return { ...hw, late: !!hw.late, now: Date.now(), peopleIds: hw.people, people: hwPeople(hw) }; }],
    ['POST', '/api/admin/homework', 'teacher', ({ user, body }) => tx(db, () => { const h = cleanHomework(body, user); if (h.due <= Date.now()) throw bad("Topshirish muddati o'tib ketgan"); const id = insert('homework', { track: user.track, ...h, at: Date.now() });
      for (const p of hwPeople(hwOf(id, user))) tell(p.id, 'vazifa', `Yangi uy vazifa: «${h.title}». Topshirish muddati: ${nice(dayOf(h.due))}, ${new Date(h.due + TZ).toISOString().slice(11, 16)}.`, [['#/vazifalar/' + id, 'Vazifani ochish']]);
      return { id }; })],
    ['PUT', '/api/admin/homework/:id', 'teacher', ({ id, user, body }) => { const old = hwOf(id, user), h = cleanHomework(body, user, old.files); run(`UPDATE homework SET ${Object.keys(h).map(k => k + '=?')} WHERE id=?`, ...Object.values(h), id); removeUnused(old.files.filter(f => !h.files.includes(f))); return { id }; }],
    ['DELETE', '/api/admin/homework/:id', 'teacher', ({ id, user }) => { const hw = hwOf(id, user), f = [...hw.files, ...all('SELECT files FROM hw_works WHERE hw_id=?', id).flatMap(w => JSON.parse(w.files))]; run('DELETE FROM homework WHERE id=?', id); removeUnused(f); log(user.id, "Uy vazifa o'chirildi", hw.title); return { ok: true }; }],
    ['POST', '/api/admin/homework/:id/check', 'teacher', ({ id, user, body }) => { const hw = hwOf(id, user), w = work(id, Number(body.user) || 0); if (!w) throw new HttpError(404, 'Ish topilmadi'); const back = body.back === true, comment = str(body.comment, 3000, 'Izoh'), score = body.score === '' || body.score === null || body.score === undefined ? null : sum(body.score, 'Ball', true); if (score > 100) throw bad("Ball 0 dan 100 gacha bo'lsin");
      if (back && !comment) throw bad("Nimani tuzatish kerakligini yozing"); if (!back && score === null) throw bad("Ball qo'ying (0–100)");
      run('UPDATE hw_works SET state=?, score=?, comment=?, checked=? WHERE hw_id=? AND user_id=?', back ? 'qaytarildi' : 'tekshirildi', back ? null : score, comment, Date.now(), id, w.user_id);
      tell(w.user_id, 'vazifa', back ? `«${hw.title}» vazifangiz qayta ishlashga qaytarildi: ${comment.slice(0, 300)}` : `«${hw.title}» vazifangiz tekshirildi: ${score} ball.${comment ? ' Izoh: ' + comment.slice(0, 300) : ''}`, [['#/vazifalar/' + id, 'Vazifani ochish']]);
      return { ok: true }; }],

    // ---- To'lovlar
    ['GET', '/api/admin/money', 'teacher', ({ user, q }) => { monthly(); const m = month(q.get('month') ?? dayOf().slice(0, 7)), sums = (sql) => new Map(all(sql, user.track, m).map(r => [r.id, r.n]));
      const due = sums('SELECT u.id, SUM(d.amount) AS n FROM dues d JOIN users u ON u.id=d.user_id WHERE u.track=? AND d.month=? GROUP BY u.id'), paid = sums('SELECT u.id, SUM(p.amount) AS n FROM payments p JOIN users u ON u.id=p.user_id WHERE u.track=? AND substr(p.day,1,7)=? GROUP BY u.id');
      const rows = people(user.track).map(p => ({ id: p.id, name: p.name, class: p.class, avatar: p.avatar, state: p.state, due: due.get(p.id) ?? 0, paid: paid.get(p.id) ?? 0, balance: balance(p.id), fee: feeOf(p.id).fee, pay: payOf(p.id) })).filter(p => p.state !== 'ketgan' || p.due || p.paid || p.balance);
      const spent = all('SELECT id,amount,day,note FROM expenses WHERE track=? AND substr(day,1,7)=? ORDER BY day DESC,id DESC', user.track, m);
      const recent = all('SELECT p.id,p.user_id,p.amount,p.method,p.day,p.note,u.name,u.class FROM payments p JOIN users u ON u.id=p.user_id WHERE u.track=? AND substr(p.day,1,7)=? ORDER BY p.day DESC, p.id DESC', user.track, m);
      const months = all('SELECT substr(p.day,1,7) AS month, SUM(p.amount) AS income FROM payments p JOIN users u ON u.id=p.user_id WHERE u.track=? GROUP BY 1 ORDER BY 1 DESC LIMIT 12', user.track).map(r => ({ ...r, spent: get('SELECT COALESCE(SUM(amount),0) AS n FROM expenses WHERE track=? AND substr(day,1,7)=?', user.track, r.month).n }));
      return { month: m, today: dayOf(), people: rows, payments: recent, expenses: spent, months }; }],
    ['GET', '/api/admin/students/:id/money', 'teacher', ({ id, user }) => { const s = student(id, user); return { name: s.name, class: s.class, ...wallet(id) }; }],
    ['POST', '/api/admin/payments', 'teacher', ({ user, body }) => tx(db, () => { const s = student(body.user_id, user), amount = sum(body.amount, "To'lov summasi"), day = date(body.day ?? dayOf(), 'Sana'); if (day > dayOf()) throw bad("Kelajakdagi sanani yozib bo'lmaydi"); if (!METHODS.includes(body.method)) throw bad("To'lov turini tanlang");
      const r = addPayment(s, { amount, method: body.method, day, note: str(body.note, 200, 'Izoh') }); log(user.id, "To'lov yozildi", `${s.name}: ${money(amount)}`); return r; })],
    // Muhlat: to'lovsiz, tanlangan kungacha ochib turadi. Bo'sh bo'lsa, muhlat bekor bo'ladi
    ['PUT', '/api/admin/students/:id/grace', 'teacher', ({ id, user, body }) => tx(db, () => { const s = student(id, user), until = body.until ? date(body.until, 'Sana') : '', was = payOf(id).locked; if (until && (until < dayOf() || until > addDays(dayOf(), 60))) throw bad("Muhlat bugundan boshlab 60 kungacha bo'lsin");
      card(id); run('UPDATE cards SET grace=? WHERE user_id=?', until, id); log(user.id, until ? "To'lovga muhlat berildi" : "To'lov muhlati bekor qilindi", until ? `${s.name}: ${nice(until)}` : s.name);
      if (until) notice(id, `Ustozingiz to'lov uchun ${dayWord(until)}gacha muhlat berdi.${was ? ' Sayt ochildi.' : ''}`, { links: [['#/tolov', "To'lovlarim"]] }); return { pay: payOf(id) }; })],
    ['DELETE', '/api/admin/payments/:id', 'teacher', ({ id, user }) => { const p = get('SELECT p.*, u.name FROM payments p JOIN users u ON u.id=p.user_id WHERE p.id=? AND u.track=?', id, user.track); if (!p) throw new HttpError(404, "To'lov topilmadi"); dropped(id); run('DELETE FROM payments WHERE id=?', id); log(user.id, "To'lov o'chirildi", `${p.name}: ${money(p.amount)}, ${nice(p.day)}`); return { ok: true }; }],
    ['POST', '/api/admin/dues', 'teacher', ({ user, body }) => { const s = student(body.user_id, user), amount = sum(body.amount, 'Summa'), note = str(body.note, 200, 'Nima uchun', true); log(user.id, 'Qarz yozildi', `${s.name}: ${money(amount)}, ${note}`); return { id: insert('dues', { user_id: s.id, kind: 'boshqa', month: month(body.month ?? dayOf().slice(0, 7)), amount, note, at: Date.now() }) }; }],
    // Oylikni 0 qilish: shu oy uchun kechirildi. Yozuv qoladi, aks holda sayt uni qayta hisoblaydi
    ['PUT', '/api/admin/dues/:id', 'teacher', ({ id, user, body }) => { const d = get('SELECT d.*, u.name FROM dues d JOIN users u ON u.id=d.user_id WHERE d.id=? AND u.track=?', id, user.track); if (!d) throw new HttpError(404, 'Yozuv topilmadi'); const amount = sum(body.amount, 'Summa', true);
      if (!amount && d.kind === 'boshqa') run('DELETE FROM dues WHERE id=?', id); else run('UPDATE dues SET at=CASE WHEN amount<? THEN ? ELSE at END, amount=? WHERE id=?', amount, Date.now(), amount, id); log(user.id, "Qarz o'zgartirildi", `${d.name}, ${d.month}: ${money(d.amount)} → ${money(amount)}`); return { ok: true }; }],
    ['POST', '/api/admin/money/remind', 'teacher', ({ user, body }) => { let n = 0; for (const id of [...new Set(list(body.ids, 500, "O'quvchilar"))]) { const s = student(id, user), b = balance(s.id); if (b >= 0 || !once(`t|${s.id}|${dayOf()}`)) continue; n++; notice(s.id, debtText(s.id, b, dayOf()) + " To'lagan bo'lsangiz, ustozingizga ayting.", { links: [['#/tolov', "To'lovlarim"]] }); } return { n }; }],
    ['POST', '/api/admin/expenses', 'teacher', ({ user, body }) => ({ id: insert('expenses', { track: user.track, amount: sum(body.amount, 'Summa'), day: date(body.day ?? dayOf(), 'Sana'), note: str(body.note, 200, 'Nima uchun', true) }) })],
    ['DELETE', '/api/admin/expenses/:id', 'teacher', ({ id, user }) => { if (!run('DELETE FROM expenses WHERE id=? AND track=?', id, user.track).changes) throw new HttpError(404, 'Xarajat topilmadi'); return { ok: true }; }],

    // ---- E'lonlar
    ['GET', '/api/admin/news', 'teacher', ({ user }) => ({ news: all('SELECT * FROM news WHERE track=? ORDER BY pinned DESC, id DESC LIMIT 100', user.track).map(({ track, ...n }) => ({ ...n, classes: JSON.parse(n.classes) })) })],
    ['POST', '/api/admin/news', 'teacher', ({ user, body }) => tx(db, () => { const { classes } = target({ classes: body.classes }, user), title = str(body.title, 200, "E'lon nomi", true), text = str(body.text, 5000, 'Matn'), id = insert('news', { track: user.track, title, text, classes: JSON.stringify(classes), pinned: body.pinned === true ? 1 : 0, at: Date.now() });
      for (const p of people(user.track)) if (p.state !== 'ketgan' && (!classes.length || classes.includes(p.class))) tell(p.id, 'elon', `E'lon: ${title}${text ? '\n' + text.slice(0, 600) : ''}`);
      return { id }; })],
    ['PUT', '/api/admin/news/:id', 'teacher', ({ id, user, body }) => { if (!run('UPDATE news SET pinned=? WHERE id=? AND track=?', body.pinned === true ? 1 : 0, id, user.track).changes) throw new HttpError(404, "E'lon topilmadi"); return { ok: true }; }],
    ['DELETE', '/api/admin/news/:id', 'teacher', ({ id, user }) => { if (!run('DELETE FROM news WHERE id=? AND track=?', id, user.track).changes) throw new HttpError(404, "E'lon topilmadi"); return { ok: true }; }],

    // ---- Excel uchun ro'yxatlar
    ['GET', '/api/admin/export', 'teacher', ({ user, q }) => { const kind = q.get('kind'), ps = people(user.track); let rows;
      if (kind === 'oquvchilar') rows = [['Ism', 'Guruh', 'Telefon', 'Ota-ona telefoni', "Tug'ilgan kun", 'Holati', 'Davomat %', "Balans (so'm)"], ...ps.map(p => [p.name, p.class, p.phone, p.parent_phone, p.birthday ? nice(p.birthday) : '', { faol: 'Faol', tatil: "Ta'tilda", ketgan: 'Arxivda' }[p.state], attendanceOf(p.id).percent, balance(p.id)])];
      else if (kind === 'tolovlar') rows = [['Sana', 'Ism', 'Guruh', "Summa (so'm)", 'Turi', 'Izoh'], ...all('SELECT p.*,u.name,u.class FROM payments p JOIN users u ON u.id=p.user_id WHERE u.track=? ORDER BY p.day,p.id', user.track).map(p => [nice(p.day), p.name, p.class, p.amount, p.method, p.note])];
      else if (kind === 'davomat') rows = [['Sana', "Mashg'ulot", 'Mavzu', 'Ism', 'Holati', 'Baho', 'Izoh'], ...all('SELECT m.day,m.title,m.topic,u.name,a.state,a.mark,a.note FROM attendance a JOIN meetings m ON m.id=a.meeting_id JOIN users u ON u.id=a.user_id WHERE m.track=? ORDER BY m.day,m.id,u.name', user.track).map(a => [nice(a.day), a.title, a.topic, a.name, STATE[a.state], a.mark, a.note])];
      else throw bad("Ro'yxat turi noto'g'ri");
      log(user.id, "Ro'yxat yuklab olindi", kind); return { name: `${kind}-${dayOf()}.csv`, csv: csv(rows) }; }],
  ];

  function groupData(b) { return { price: sum(b.price || 0, 'Narx', true), mode: b.mode === 'dars' ? 'dars' : 'oy', absent: b.absent === true ? 1 : 0, link: web(b.link), note: str(b.note, 1000, 'Izoh') }; }
  /** O'quvchining o'zi ham, ustoz ham to'ldiradigan maydonlar. */
  function personal(b) { return { phone: phone(b.phone, 'Telefon'), parent_name: str(b.parent_name, 80, 'Ota-ona ismi'), parent_phone: phone(b.parent_phone, 'Ota-ona telefoni'), birthday: b.birthday ? birth(b.birthday) : '', school: str(b.school, 100, 'Maktab'), goal: str(b.goal, 300, 'Maqsad') }; }
  function birth(v) { if (!/^(19|20)\d\d-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) !== v || v >= dayOf()) throw bad("Tug'ilgan kun noto'g'ri"); return v; }

  return { routes, tick, ensureGroup, card, personal, phone, mayOpen, attendanceOf, balance, teacherOf, teacherId, payOf, addPayment, people, log,
    groupNames: track => all('SELECT name FROM groups WHERE track=?', track).map(g => g.name),
    state: id => get('SELECT state FROM cards WHERE user_id=?', id)?.state ?? 'faol',
    canUpload(user) { const k = String(user.id); if (user.role === 'support') throw new HttpError(403, "Bu bo'lim o'quvchi va ustozlar uchun"); if (uploads.blocked(k)) throw new HttpError(429, "Fayl juda ko'p yuklandi, birozdan keyin urinib ko'ring"); uploads.hit(k); },
    uploaded: (url, user) => run('INSERT INTO hw_files(name,user_id,at) VALUES(?,?,?)', url.slice(9), user.id, Date.now()),
    filesOf: id => all('SELECT name FROM hw_files WHERE user_id=?', id).map(f => '/uploads/' + f.name),
    uses };
}
