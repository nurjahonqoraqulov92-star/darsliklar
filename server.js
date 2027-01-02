import http from 'node:http';
import { createReadStream, createWriteStream, statSync, statfsSync, readdirSync, unlinkSync, renameSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { openDb, seed, saveLesson, tx, importAccounts } from './lib/db.js';
import * as auth from './lib/auth.js';
import { sertRoutes, seedSert } from './lib/sert.js';
import { supportRoutes } from './lib/support.js';
import { testRoutes } from './lib/tests.js';
import { tutorRoutes, dayOf } from './lib/repetitor.js';
import { chekRoutes } from './lib/chek.js';
import { createReader } from './lib/oqish.js';
import { accountRoutes } from './lib/hisob.js';
import { payRoutes, payKeys } from './lib/tolov.js';
import { SECTIONS, GROUPS } from './public/bolim.js';

const ROOT = import.meta.dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2',
  '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.pfb': 'application/octet-stream' };
const MB = 1024 * 1024;
const SRC_RE = /^\/(img|uploads)\/[a-zA-Z0-9_-]+\.(svg|png|jpg|webp|gif)$/;

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = msg => new HttpError(400, msg);

export async function createApp({ reader: givenReader, dataDir, contentDir = path.join(ROOT, 'content'), trustProxy = false, ipHeader = 'x-forwarded-for', teacherPassword, sertPassword, supportPassword, accounts, pay: payEnv = {}, limits = {} }) {
  const maxImage = limits.image ?? 10 * MB, maxPdf = limits.pdf ?? 150 * MB, maxVideo = limits.video ?? 2048 * MB;
  const db = openDb(dataDir);
  // Yuklash paytida server o'chib qolgan bo'lsa, chala fayllar qoladi
  for (const f of readdirSync(path.join(dataDir, 'uploads'))) if (f.endsWith('.tmp')) try { unlinkSync(path.join(dataDir, 'uploads', f)); } catch {}
  seed(db, contentDir);
  seedSert(db);
  const imported = importAccounts(db, accounts);
  let firstPassword = null, firstSertPassword = null, firstSupport = null;
  if (!db.prepare("SELECT 1 FROM users WHERE role='teacher'").get()) {
    firstPassword = teacherPassword || auth.randomPassword(10);
    db.prepare("INSERT INTO users(name,login,pass,role) VALUES('Ustoz','ustoz',?,'teacher')").run(await auth.hashPassword(firstPassword));
  }
  if (!db.prepare("SELECT 1 FROM users WHERE role='teacher' AND track='sertifikat'").get()) {
    firstSertPassword = sertPassword || auth.randomPassword(10);
    db.prepare("INSERT INTO users(name,login,pass,role,track) VALUES('Ustoz (sertifikat)','ustoz.sertifikat',?,'teacher','sertifikat')").run(await auth.hashPassword(firstSertPassword));
  }
  if (!db.prepare("SELECT 1 FROM users WHERE role='support'").get()) {
    const taken = l => db.prepare('SELECT 1 FROM users WHERE login=? UNION SELECT 1 FROM requests WHERE login=?').get(l, l);
    let login = 'support'; for (let i = 2; taken(login); i++) login = 'support' + i;
    firstSupport = { login, password: supportPassword || auth.randomPassword(10) };
    db.prepare("INSERT INTO users(name,login,pass,role) VALUES('Support',?,?,'support')").run(login, await auth.hashPassword(firstSupport.password));
  }
  const dummyHash = await auth.hashPassword(randomBytes(16).toString('hex'));
  // Bir maktab bitta IP orqali chiqadi, shuning uchun umumiy IP chegarasi yuqori
  const byLogin = new auth.Limiter(8, 5 * 60e3), byIp = new auth.Limiter(200, 5 * 60e3), byAvatar = new auth.Limiter(20, 60 * 60e3), byRegister = new auth.Limiter(60, 60 * 60e3), byWriter = new auth.Limiter(limits.writes ?? 600, 60e3);
  const bodyMs = limits.bodyMs ?? 60e3;
  const MAX_REQUESTS = 300;
  const EASY = "Bu parolni topish juda oson. Boshqasini o'ylab toping.";
  const games = new Map();

  const all = (q, ...a) => db.prepare(q).all(...a);
  const get = (q, ...a) => db.prepare(q).get(...a);
  const run = (q, ...a) => db.prepare(q).run(...a);

  function lessonFull(id, withAnswers) {
    const l = get('SELECT * FROM lessons WHERE id=?', id);
    if (!l) throw new HttpError(404, 'Dars topilmadi');
    l.terms = JSON.parse(l.terms); l.slides = JSON.parse(l.slides);
    l.images = all('SELECT id,src,caption,credit FROM images WHERE lesson_id=? ORDER BY ord', id)
      .map(im => ({ ...im, hotspots: all('SELECT id,x,y,label,info FROM hotspots WHERE image_id=? ORDER BY id', im.id) }));
    l.questions = all('SELECT id,text,options,correct FROM questions WHERE lesson_id=? ORDER BY ord', id).map(q => {
      const r = { id: q.id, text: q.text, options: JSON.parse(q.options) };
      if (withAnswers) r.correct = q.correct;
      return r;
    });
    l.videos = all(VIDEOS + ' WHERE v.lesson_id=? ORDER BY v.id', id);
    return l;
  }

  // Darsga biriktirilgan videoning bo'limi doim darsnikidan olinadi
  const VIDEOS = 'SELECT v.id, COALESCE(l.grade, v.grade) AS grade, v.lesson_id, l.title AS lesson, v.title, v.url FROM videos v LEFT JOIN lessons l ON l.id=v.lesson_id';

  function cleanVideo(b) {
    const lessonId = b.lesson_id ? Number(b.lesson_id) : null;
    const l = lessonId && get('SELECT grade FROM lessons WHERE id=?', Number.isInteger(lessonId) ? lessonId : 0);
    if (lessonId !== null && !l) throw bad('Dars topilmadi');
    return { title: str(b.title, 200, 'Video nomi', true), grade: l ? l.grade : gradeOf(b.grade), lessonId };
  }

  /** Yuklangan fayl, YouTube (bir xil ko'rinishga keltiriladi) yoki boshqa havola. */
  function videoUrl(v) {
    const s = str(v, 1000, 'Video yoki havola', true);
    if (/^\/uploads\/[a-f0-9]+\.(mp4|webm)$/.test(s)) {
      if (!statSync(path.join(dataDir, 'uploads', path.basename(s)), { throwIfNoEntry: false })) throw bad('Video fayl topilmadi');
      return s;
    }
    let u; try { u = new URL(s); } catch {}
    if (!u || !/^https?:$/.test(u.protocol)) throw bad('Havola https:// bilan boshlanishi kerak');
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const id = host === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v') ?? /^\/(?:shorts|embed|live)\/([^/]+)/.exec(u.pathname)?.[1];
      if (!/^[\w-]{11}$/.test(id ?? '')) throw bad("YouTube havolasi bitta videoniki bo'lsin");
      return 'https://www.youtube.com/watch?v=' + id;
    }
    return u.href;
  }

  function removeUnused(urls) {
    for (const u of new Set(urls)) {
      if (!u.startsWith('/uploads/')) continue;
      if (get('SELECT 1 FROM images WHERE src=?', u) || get('SELECT 1 FROM textbooks WHERE url=?', u) || get('SELECT 1 FROM videos WHERE url=?', u) || get('SELECT 1 FROM users WHERE avatar=?', u) || get('SELECT 1 FROM lessons WHERE instr(slides, ?)', u) || get('SELECT 1 FROM tests WHERE instr(pages, ?)', u) || tutor.uses(u)) continue;
      try { unlinkSync(path.join(dataDir, 'uploads', path.basename(u))); } catch {}
      run('DELETE FROM hw_files WHERE name=?', path.basename(u));
    }
  }

  const str = (v, max, name, required = false) => {
    const s = typeof v === 'string' ? v.trim() : '';
    if (required && !s) throw bad(`${name} yozilmagan`);
    if (s.length > max) throw bad(`${name} juda uzun`);
    return s;
  };
  const list = (v, max, name) => {
    if (v === undefined) return [];
    if (!Array.isArray(v) || v.length > max) throw bad(`${name}: ro'yxat noto'g'ri`);
    return v;
  };
  const sections = () => all('SELECT id, name, look FROM sections ORDER BY id');
  const gradeOf = v => { const g = Number(v); if (!Number.isInteger(g) || !get('SELECT 1 FROM sections WHERE id=?', g)) throw bad("Bo'limni tanlang"); return g; };
  const image = v => { if (!SRC_RE.test(v)) throw bad("Rasm manzili noto'g'ri"); return v; };
  function cleanSection(b, id = 0) {
    const name = str(b.name, 60, "Bo'lim nomi", true), look = Number(b.look); if (!SECTIONS[look]) throw bad('Rangini tanlang');
    if (get('SELECT 1 FROM sections WHERE name=? COLLATE NOCASE AND id<>?', name, id)) throw new HttpError(409, "Bu nomli bo'lim bor");
    return [name, look];
  }

  function cleanLesson(b) {
    return {
      grade: gradeOf(b.grade), ord: Math.min(999, Math.max(1, Math.trunc(Number(b.ord)) || 1)),
      title: str(b.title, 200, 'Mavzu nomi', true), summary: str(b.summary, 1000, 'Qisqacha'), body: str(b.body, 50000, 'Matn'),
      terms: list(b.terms, 60, 'Atamalar').map(t => ({ t: str(t?.t, 100, 'Atama', true), d: str(t?.d, 600, 'Atama izohi') })),
      images: list(b.images, 20, 'Rasmlar').map(im => {
        return { id: im?.id, src: image(im?.src), caption: str(im.caption, 300, 'Rasm izohi'), credit: str(im.credit, 300, 'Muallif'),
          hotspots: list(im.hotspots, 40, 'Nuqtalar').map(h => {
            const x = Number(h?.x), y = Number(h?.y);
            if (!(x >= 0 && x <= 100 && y >= 0 && y <= 100)) throw bad("Nuqta o'rni noto'g'ri");
            return { x, y, label: str(h.label, 100, 'Nuqta nomi', true), info: str(h.info, 600, 'Nuqta izohi') };
          }) };
      }),
      questions: list(b.questions, 50, 'Savollar').map((q, i) => {
        const options = list(q?.options, 6, 'Javoblar').map(o => str(o, 300, `${i + 1}-savol javobi`, true));
        if (options.length < 2) throw bad(`${i + 1}-savolda kamida 2 ta javob bo'lsin`);
        if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= options.length) throw bad(`${i + 1}-savolda to'g'ri javob belgilanmagan`);
        return { text: str(q.text, 500, `${i + 1}-savol`, true), options, correct: q.correct };
      }),
      slides: list(b.slides, 80, 'Slaydlar').map((s, i) => {
        const x = { src: s?.src ? image(s.src) : '', title: str(s?.title, 200, `${i + 1}-slayd sarlavhasi`), text: str(s?.text, 3000, `${i + 1}-slayd matni`) };
        if (!x.src && !x.title && !x.text) throw bad(`${i + 1}-slayd bo'sh. Rasm qo'ying yoki matn yozing.`);
        return x;
      }),
    };
  }

  async function readRaw(req, max) {
    let size = 0; const chunks = [];
    for await (const c of req) { if ((size += c.length) > max) throw new HttpError(413, "So'rov juda katta"); chunks.push(c); }
    return Buffer.concat(chunks).toString('utf8');
  }
  async function readJson(req, max) {
    if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'JSON kutilgan edi');
    let v; try { v = JSON.parse(await readRaw(req, max)); } catch (e) { throw e instanceof HttpError ? e : bad("JSON noto'g'ri"); }
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad("JSON noto'g'ri");
    return v;
  }

  // Turini fayl nomidan emas, birinchi baytlaridan aniqlaymiz
  function sniff(b) {
    if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
    if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
    if (/^GIF8[79]a/.test(b.subarray(0, 6).toString('latin1'))) return 'gif';
    if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
    if (b.subarray(4, 8).toString('latin1') === 'ftyp' && !/^(hei|hev|mif|msf|avi|crx)/.test(b.subarray(8, 12).toString('latin1'))) return 'mp4';
    if (b.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex')) && b.includes('webm')) return 'webm';
    return null;
  }
  const kindOf = ext => ext === 'pdf' ? 'pdf' : ext === 'mp4' || ext === 'webm' ? 'video' : 'image';
  const WRONG = { pdf: 'Bu PDF fayl emas', video: "Video MP4 yoki WebM bo'lishi kerak", image: "Rasm PNG, JPG, WEBP yoki GIF bo'lishi kerak" };

  async function upload(req, kind, most = Infinity) {
    const max = Math.min(most, { pdf: maxPdf, video: maxVideo, image: maxImage }[kind]);
    const tooBig = () => new HttpError(413, `Fayl juda katta (eng ko'pi ${Math.round(max / MB)} MB)`);
    const length = Number(req.headers['content-length']) || 0;
    if (length > max) throw tooBig();
    const disk = statfsSync(dataDir);
    if (disk.bavail * disk.bsize < length + 200 * MB) throw new HttpError(507, "Serverda joy yetmaydi. Keraksiz videolarni o'chiring.");
    const base = randomBytes(12).toString('hex');
    const tmp = path.join(dataDir, 'uploads', base + '.tmp');
    let size = 0, head = Buffer.alloc(0);
    try {
      await pipeline(req, new Transform({ transform(c, _e, cb) {
        size += c.length;
        if (head.length < 64) head = Buffer.concat([head, c.subarray(0, 64)]);
        cb(size > max ? tooBig() : null, c);
      } }), createWriteStream(tmp));
      const ext = sniff(head);
      if (!ext || kindOf(ext) !== kind) throw bad(WRONG[kind]);
      renameSync(tmp, path.join(dataDir, 'uploads', `${base}.${ext}`));
      return { url: `/uploads/${base}.${ext}` };
    } catch (e) { try { unlinkSync(tmp); } catch {} throw e; }
  }

  const support = supportRoutes({ db, tx, all, get, run, str, HttpError, pay: () => pay });
  const tests = testRoutes({ db, tx, all, get, run, str, list, bad, HttpError, removeUnused, notice: support.notice });
  async function verifyPassword(user, password) {
    const key = 'parol|' + user.id;
    if (byLogin.blocked(key)) throw new HttpError(429, "Urinishlar ko'payib ketdi. 5 daqiqadan keyin qayta urinib ko'ring.");
    byLogin.hit(key);
    if (!await auth.checkPassword(String(password ?? '').trim().slice(0, 200), get('SELECT pass FROM users WHERE id=?', user.id).pass)) throw bad("Hozirgi parol noto'g'ri");
    byLogin.clear(key);
  }
  const account = accountRoutes({ db, tx, all, get, run, str, bad, HttpError, notice: support.notice, tutor: () => tutor, verifyPassword, sessionRow: sid => auth.sessionId(db, sid) });
  const tutor = tutorRoutes({ db, tx, all, get, run, str, list, bad, HttpError, removeUnused, notice: support.notice, log: account.log, prefsOf: account.prefsOf, online: u => ({ ...pay.online(u), chek: chek.mine(u) }), dropped: id => pay.dropped(id) });
  const pay = payRoutes({ db, tx, all, get, run, HttpError, bad, tutor, notice: support.notice, keys: payKeys(payEnv) });
  const reader = givenReader ?? createReader(), chek = chekRoutes({ db, tx, all, get, run, str, bad, HttpError, tutor, notice: support.notice, log: account.log, removeUnused, dataDir, reader });
  const timer = setInterval(() => { for (const x of [tests, tutor, pay, chek]) try { x.tick(); } catch (e) { console.error(e); } }, 15e3); timer.unref();
  const sert = sertRoutes({ db, all, get, run, str, list, bad, HttpError, removeUnused, limits });

  function profile(u) {
    const best = all('SELECT r.lesson_id, l.title, MAX(100*r.score/r.total) AS best, MAX(r.at) AS at FROM results r JOIN lessons l ON l.id=r.lesson_id WHERE r.user_id=? GROUP BY r.lesson_id ORDER BY at DESC', u.id);
    return { id: u.id, name: u.name, class: u.class, login: u.login, track: u.track, avatar: u.avatar,
      grades: all('SELECT l.grade, COUNT(*) AS total, SUM(EXISTS(SELECT 1 FROM results r WHERE r.lesson_id=l.id AND r.user_id=?)) AS done FROM lessons l GROUP BY l.grade ORDER BY l.grade', u.id),
      average: best.length ? Math.round(best.reduce((a, r) => a + r.best, 0) / best.length) : null, recent: best.slice(0, 8),
      game: get('SELECT COALESCE(SUM(s),0) AS score, COUNT(*) AS images FROM (SELECT MAX(score) AS s FROM game_scores WHERE user_id=? GROUP BY image_id)', u.id),
      tests: tests.results(u.id), sert: u.track === 'sertifikat' ? sert.profile(u.id) : null };
  }
  const people = (where, ...a) => all(`SELECT u.id, u.name, u.class, u.login, u.avatar, u.role, u.track, COUNT(r.best) AS done, ROUND(AVG(r.best)) AS average FROM users u
    LEFT JOIN (SELECT user_id, MAX(100*score/total) AS best FROM results GROUP BY user_id, lesson_id) r ON r.user_id=u.id
    WHERE ${where} GROUP BY u.id ORDER BY u.role DESC, CAST(u.class AS INTEGER), u.class, u.name`, ...a);
  const setAvatar = (id, url) => { const old = get('SELECT avatar FROM users WHERE id=?', id).avatar; run('UPDATE users SET avatar=? WHERE id=?', url, id); if (old) removeUnused([old]); };
  const freeLogin = name => { const base = auth.makeLogin(name); let login = base;
    for (let i = 2; get('SELECT 1 FROM users WHERE login=? UNION SELECT 1 FROM requests WHERE login=?', login, login); i++) login = base + i;
    return login; };
  const person = b => {
    const name = auth.cleanName(b.name), cls = auth.cleanGroup(b.class);
    if (!name) throw bad("Familiya va ismni to'liq yozing, masalan: Aliyev Vali");
    if (!cls) throw bad("Guruh nomini yozing (30 belgigacha), masalan: 1-guruh");
    return { name, cls };
  };
  const myStudent = (id, user) => { const u = get("SELECT * FROM users WHERE id=? AND role='student' AND track=?", id, user.track); if (!u) throw new HttpError(404, "O'quvchi topilmadi"); return u; };

  const requests = (where, ...a) => all(`SELECT q.id, q.name, q.class, q.login, q.at, q.phone, q.track,
    (SELECT u.class FROM users u WHERE u.role='student' AND u.name=q.name COLLATE NOCASE LIMIT 1) AS same
    FROM requests q WHERE ${where} ORDER BY q.id`, ...a);
  /** Arizadan o'quvchi hisobi ochiladi. Login, parol va yo'nalish doim arizaning o'zidan olinadi. tx ichida chaqiriladi. */
  function accept(q, name, cls, taken) {
    if (get("SELECT 1 FROM users WHERE role='student' AND name=? COLLATE NOCASE AND class=?", name, cls)) throw new HttpError(409, `${name} (${cls}) ro'yxatda bor. ${taken}`);
    const uid = Number(run("INSERT INTO users(name,class,login,pass,role,track) VALUES(?,?,?,?,'student',?)", name, cls, q.login, q.pass, q.track).lastInsertRowid);
    tutor.ensureGroup(q.track, cls); run('INSERT INTO cards(user_id,phone,joined) VALUES(?,?,?)', uid, q.phone, dayOf());
    run('DELETE FROM requests WHERE id=?', q.id);
    return { name, login: q.login };
  }

  /** To'lov muddati o'tgan o'quvchiga faqat shular ochiq: to'lash, chek yuborish, Jarvis, hisob xavfsizligi va chiqish. */
  const UNLOCKED = /^\/api\/(me|login|logout|register|wallet|pay\/order|chek(\/upload)?|chat(\/\w+)?|settings|security(\/.*)?|password)$/;
  const isLocked = u => u?.role === 'student' && tutor.payOf(u.id).locked;
  // ---------- Marshrutlar: [usul, yo'l, ruxsat, funksiya] ----------
  const routes = [
    ['GET', '/api/me', 'any', ({ user }) => ({ user: user ? { ...user, lock: isLocked(user) } : null })],
    ['GET', '/api/sections', 'user', () => ({ sections: sections() })],
    ['POST', '/api/login', 'any', async ({ body, ip, ua, res, secure }) => {
      const login = str(body.login, 60, 'Login', true).toLowerCase(), password = typeof body.password === 'string' ? body.password.trim() : '';
      const key = ip + '|' + login;
      if (byLogin.blocked(key) || byIp.blocked(ip)) throw new HttpError(429, "Urinishlar ko'payib ketdi. 5 daqiqadan keyin qayta kiring.");
      byLogin.hit(key); byIp.hit(ip); // tekshiruv tugashini kutmay sanaymiz, aks holda bir vaqtda yuborilganlari chegaradan o'tib ketadi
      const u = get('SELECT * FROM users WHERE login=?', login), wait = !u && get('SELECT pass FROM requests WHERE login=?', login);
      const ok = await auth.checkPassword(password.slice(0, 200), (u || wait)?.pass ?? dummyHash);
      if (ok && (u || wait)) byIp.undo(ip);
      if (wait && ok) { byLogin.clear(key); throw new HttpError(403, "Arizangiz hali tasdiqlanmagan. Tasdiqlangach, shu login va parol bilan kirasiz."); }
      // Tekshiruv paytida ustoz parolni almashtirgan bo'lsa, eskisi bilan kirilmasin
      if (!u || !ok || get('SELECT pass FROM users WHERE id=?', u.id)?.pass !== u.pass) { if (u) account.entered(u.id, 0, ua, ip); throw new HttpError(401, "Login yoki parol noto'g'ri"); }
      byLogin.clear(key);
      if (u.role === 'student' && tutor.state(u.id) === 'ketgan') throw new HttpError(403, 'Hisobingiz arxivga olingan. Qayta ochish uchun ustozingizga ayting.');
      if (account.twofa(u.id)) {
        const code = str(body.code, 40, 'Kod'), k = 'kod|' + u.id; if (!code) return { code: true };
        if (byLogin.blocked(k)) throw new HttpError(429, "Urinishlar ko'payib ketdi. 5 daqiqadan keyin qayta kiring."); byLogin.hit(k);
        if (!account.secondStep(u.id, code)) { account.entered(u.id, 2, ua, ip); throw new HttpError(401, "Kod noto'g'ri. Ilovadagi yangi kodni yozing."); }
        byLogin.clear(k);
      }
      account.entered(u.id, 1, ua, ip);
      const s = auth.createSession(db, u.id, { ua, ip });
      res.setHeader('Set-Cookie', `sid=${s.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${s.maxAge}${secure ? '; Secure' : ''}`);
      return { user: { id: u.id, name: u.name, class: u.class, login: u.login, role: u.role, track: u.track, avatar: u.avatar, prefs: JSON.parse(u.prefs), lock: isLocked(u) } };
    }],
    // Ro'yxatdan o'tish: ariza ustoz yoki operator tasdiqlaguncha kutadi
    ['POST', '/api/register', 'any', async ({ body, ip }) => {
      const group = GROUPS.find(g => g.name === auth.cleanGroup(body.class)); if (!group) throw bad(`Guruhingizni tanlang: ${GROUPS.map(g => g.name).join(' yoki ')}`);
      const { track } = group, { name, cls } = person(body), phone = tutor.phone(body.phone, 'Telefon'), password = str(body.password, 200, 'Parol', true);
      if (password.length < 8) throw bad("Parol kamida 8 belgi bo'lsin");
      if (auth.weakPassword(password, auth.makeLogin(name))) throw bad(EASY);
      if (all("SELECT prefs FROM users WHERE role='teacher' AND track=?", track).some(t => JSON.parse(t.prefs).open === false)) throw new HttpError(403, "Hozircha yangi o'quvchi qabul qilinmayapti. Ustozga murojaat qiling.");
      if (byRegister.blocked(ip)) throw new HttpError(429, "Arizalar ko'payib ketdi. Bir soatdan keyin qayta urinib ko'ring.");
      byRegister.hit(ip);
      const pass = await auth.hashPassword(password);
      return tx(db, () => {
        if (get('SELECT COUNT(*) AS n FROM requests').n >= MAX_REQUESTS) throw new HttpError(429, "Kutayotgan arizalar juda ko'p. Ustozga ayting.");
        if (get('SELECT 1 FROM requests WHERE name=? COLLATE NOCASE AND class=? AND track=?', name, cls, track)) throw new HttpError(409, 'Bu ism bilan ariza yuborilgan. Tasdiqlanishini kuting.');
        const login = freeLogin(name);
        run('INSERT INTO requests(name,class,login,pass,track,at,phone) VALUES(?,?,?,?,?,?,?)', name, cls, login, pass, track, Date.now(), phone);
        return { login };
      });
    }],
    ['POST', '/api/logout', 'user', ({ sid, res }) => {
      auth.endSession(db, sid);
      res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      return { ok: true };
    }],
    ['GET', '/api/profile', 'user', ({ user }) => user.role === 'student' ? { ...profile(user), pay: tutor.payOf(user.id) } : user.role === 'support' ? { avatar: user.avatar, waiting: support.waiting() } : { avatar: user.avatar, students: get("SELECT COUNT(*) AS n FROM users WHERE role='student' AND track=?", user.track).n, lessons: get('SELECT COUNT(*) AS n FROM lessons').n, videos: get('SELECT COUNT(*) AS n FROM videos').n }],
    ['DELETE', '/api/avatar', 'user', ({ user }) => { setAvatar(user.id, ''); return { ok: true }; }],
    ['GET', '/api/catalog', 'user', ({ user }) => ({
      lessons: all(`SELECT l.id, l.grade, l.ord, l.title, l.summary,
          json_array_length(l.slides) AS slides,
          COALESCE((SELECT src FROM images WHERE lesson_id=l.id ORDER BY ord LIMIT 1), (SELECT value->>'$.src' FROM json_each(l.slides) WHERE value->>'$.src'<>'' ORDER BY key LIMIT 1)) AS cover,
          (SELECT MAX(100*score/total) FROM results WHERE lesson_id=l.id AND user_id=?) AS best
        FROM lessons l ORDER BY l.grade, l.ord, l.id`, user.id),
      sections: sections(),
      videos: all(VIDEOS + ' ORDER BY 2, l.ord, v.id'),
    })],
    ['GET', '/api/lessons/:id', 'user', ({ id }) => lessonFull(id, false)],
    ['POST', '/api/lessons/:id/quiz', 'user', ({ id, body, user }) => {
      const qs = lessonFull(id, true).questions;
      if (!qs.length) throw bad("Bu darsda test yo'q");
      const answers = body.answers && typeof body.answers === 'object' ? body.answers : {};
      if (Object.keys(answers).some(k => !qs.some(q => String(q.id) === k))) throw new HttpError(409, 'Test yangilangan. Sahifani qayta oching.');
      const review = qs.map(q => ({ id: q.id, correct: q.correct, ok: answers[q.id] === q.correct }));
      const score = review.filter(r => r.ok).length;
      if (user.role === 'student') run('INSERT INTO results(user_id,lesson_id,score,total,at) VALUES(?,?,?,?,?)', user.id, id, score, qs.length, Date.now());
      return { score, total: qs.length, review };
    }],

    ['GET', '/api/game', 'user', ({ user }) => ({
      images: all(`SELECT i.id, i.src, i.caption, l.grade, l.title, COUNT(h.id) AS points,
          (SELECT MAX(score) FROM game_scores g WHERE g.image_id=i.id AND g.user_id=?) AS best
        FROM images i JOIN lessons l ON l.id=i.lesson_id JOIN hotspots h ON h.image_id=i.id
        GROUP BY i.id HAVING points >= 3 ORDER BY l.grade, l.ord, i.ord`, user.id),
      leaders: leaders(user.class),
    })],
    ['POST', '/api/game/start', 'user', ({ body, user }) => {
      const im = get('SELECT id, src, caption FROM images WHERE id=?', Number(body.imageId) || 0);
      if (!im) throw new HttpError(404, 'Rasm topilmadi');
      const spots = all('SELECT id,x,y,label,info FROM hotspots WHERE image_id=?', im.id);
      if (spots.length < 3) throw bad("Bu rasmda nuqtalar kam");
      for (const [k, g] of games) if (g.at < Date.now() - 36e5) games.delete(k);
      const mine = [...games].filter(([, g]) => g.user === user.id); for (const [k] of mine.slice(0, -2)) games.delete(k); // bitta odamda ko'pi bilan uchta ochiq o'yin
      const token = randomBytes(12).toString('hex');
      games.set(token, { user: user.id, image: im.id, spots: spots.map(s => s.id), at: Date.now() });
      return { token, image: im, spots };
    }],
    ['POST', '/api/game/finish', 'user', ({ body, user }) => {
      const g = games.get(body.token);
      if (!g || g.user !== user.id) throw bad("O'yin topilmadi, qayta boshlang");
      games.delete(body.token);
      const picks = body.picks && typeof body.picks === 'object' ? body.picks : {};
      const n = g.spots.length, right = g.spots.filter(id => picks[id] === id).length;
      const seconds = Math.round((Date.now() - g.at) / 1000);
      // Har topilgan qism 100 ball; tezlik uchun qo'shimcha ball topilganlar ulushiga bog'liq
      const score = right * 100 + Math.round(Math.max(0, n * 8 - seconds) * 5 * right / n);
      if (user.role === 'student') run('INSERT INTO game_scores(user_id,image_id,score,at) VALUES(?,?,?,?)', user.id, g.image, score, Date.now());
      return { score, right, total: n, seconds, leaders: leaders(user.class) };
    }],

    // ---------- Ustoz ----------
    ['GET', '/api/admin/lessons/:id', 'teacher', ({ id }) => lessonFull(id, true)],
    ['POST', '/api/admin/lessons', 'teacher', ({ body }) => { const l = cleanLesson(body); return { id: tx(db, () => saveLesson(db, l)) }; }],
    ['PUT', '/api/admin/lessons/:id', 'teacher', ({ id, body }) => {
      const before = lessonFull(id, false), l = cleanLesson(body);
      tx(db, () => saveLesson(db, l, id));
      removeUnused([...before.images, ...before.slides].map(i => i.src));
      return { id };
    }],
    ['DELETE', '/api/admin/lessons/:id', 'teacher', ({ id }) => {
      const before = lessonFull(id, false);
      run('DELETE FROM lessons WHERE id=?', id);
      removeUnused([...before.images, ...before.slides].map(i => i.src));
      return { ok: true };
    }],
    ['POST', '/api/admin/sections', 'teacher', ({ body }) => { const v = cleanSection(body); if (sections().length >= 40) throw bad("Bo'limlar soni 40 tadan oshmasin"); return { id: Number(run('INSERT INTO sections(name,look) VALUES(?,?)', ...v).lastInsertRowid) }; }],
    ['PUT', '/api/admin/sections/:id', 'teacher', ({ id, body }) => { if (!run('UPDATE sections SET name=?, look=? WHERE id=?', ...cleanSection(body, id), id).changes) throw new HttpError(404, "Bo'lim topilmadi"); return { id }; }],
    ['DELETE', '/api/admin/sections/:id', 'teacher', ({ id }) => {
      if (get('SELECT 1 FROM lessons WHERE grade=?', id) || get('SELECT 1 FROM videos v LEFT JOIN lessons l ON l.id=v.lesson_id WHERE COALESCE(l.grade, v.grade)=?', id)) throw new HttpError(409, "Bo'limda mavzu yoki video bor. Avval ularni boshqa bo'limga o'tkazing yoki o'chiring.");
      if (sections().length === 1) throw bad("Kamida bitta bo'lim qolsin");
      if (!run('DELETE FROM sections WHERE id=?', id).changes) throw new HttpError(404, "Bo'lim topilmadi");
      run('UPDATE videos SET grade=(SELECT grade FROM lessons WHERE id=lesson_id) WHERE grade=? AND lesson_id IS NOT NULL', id); // mavzusi boshqa bo'limga ko'chgan video
      return { ok: true };
    }],
    ['POST', '/api/admin/videos', 'teacher', ({ body }) => {
      const v = cleanVideo(body), url = videoUrl(body.url);
      return { id: Number(run('INSERT INTO videos(grade,lesson_id,title,url) VALUES(?,?,?,?)', v.grade, v.lessonId, v.title, url).lastInsertRowid) };
    }],
    ['PUT', '/api/admin/videos/:id', 'teacher', ({ id, body }) => {
      const v = cleanVideo(body);
      if (!run('UPDATE videos SET grade=?, lesson_id=?, title=? WHERE id=?', v.grade, v.lessonId, v.title, id).changes) throw new HttpError(404, 'Video topilmadi');
      return { id };
    }],
    ['DELETE', '/api/admin/videos/:id', 'teacher', ({ id }) => {
      const v = get('SELECT url FROM videos WHERE id=?', id);
      if (!v) throw new HttpError(404, 'Video topilmadi');
      run('DELETE FROM videos WHERE id=?', id); removeUnused([v.url]);
      return { ok: true };
    }],
    ['GET', '/api/admin/students', 'teacher', ({ user }) => ({ students: people("u.role='student' AND u.track=?", user.track).map(u => ({ ...u, state: tutor.state(u.id), balance: tutor.balance(u.id), pay: tutor.payOf(u.id) })) })],
    ['GET', '/api/admin/students/:id', 'teacher', ({ id, user }) => profile(myStudent(id, user))],
    ['DELETE', '/api/admin/students/:id/avatar', 'teacher', ({ id, user }) => { myStudent(id, user); setAvatar(id, ''); return { ok: true }; }],
    ['GET', '/api/admin/requests', 'teacher', ({ user }) => ({ requests: requests('q.track=?', user.track) })],
    ['POST', '/api/admin/requests/:id/approve', 'teacher', ({ id, body, user }) => tx(db, () => {
      const q = get('SELECT * FROM requests WHERE id=? AND track=?', id, user.track);
      if (!q) throw new HttpError(404, 'Ariza topilmadi');
      const { name, cls } = person(body);
      return accept(q, name, cls, "Paroli unutilgan bo'lsa, arizani rad etib, profilidan yangi parol bering.");
    })],
    ['DELETE', '/api/admin/requests/:id', 'teacher', ({ id, user }) => {
      if (!run('DELETE FROM requests WHERE id=? AND track=?', id, user.track).changes) throw new HttpError(404, 'Ariza topilmadi');
      return { ok: true };
    }],
    ['POST', '/api/admin/students/import', 'teacher', async ({ body, user }) => {
      const { rows, errors } = auth.parseRoster(str(body.text, 100000, "Ro'yxat", true), body.class);
      if (rows.length > 500) throw bad("Bir martada 500 tagacha o'quvchi qo'shing");
      const created = await Promise.all(rows.map(async r => { const password = auth.randomPassword(); return { ...r, password, hash: await auth.hashPassword(password) }; }));
      const added = [];
      tx(db, () => {
        for (const c of created) {
          if (get("SELECT 1 FROM users WHERE role='student' AND name=? AND class=?", c.name, c.class)) { errors.push({ line: `${c.name} ${c.class}`, why: "Bu o'quvchi ro'yxatda bor" }); continue; }
          const login = freeLogin(c.name);
          run("INSERT INTO users(name,class,login,pass,role,track) VALUES(?,?,?,?,'student',?)", c.name, c.class, login, c.hash, user.track); tutor.ensureGroup(user.track, c.class);
          added.push({ name: c.name, class: c.class, login, password: c.password });
        }
      });
      return { added, errors };
    }],
    ['POST', '/api/admin/students/:id/reset', 'teacher', async ({ id, user }) => {
      const u = get("SELECT name,class,login FROM users WHERE id=? AND role='student' AND track=?", id, user.track);
      if (!u) throw new HttpError(404, "O'quvchi topilmadi");
      const password = auth.randomPassword();
      run('UPDATE users SET pass=? WHERE id=?', await auth.hashPassword(password), id);
      run('DELETE FROM sessions WHERE user_id=?', id); run('DELETE FROM twofa WHERE user_id=?', id); account.log(user.id, 'Yangi parol berildi', u.name);
      return { ...u, password };
    }],
    // O'quvchini boshqa profilga o'tkazish: natijalari saqlanadi
    ['PUT', '/api/admin/students/:id/track', 'teacher', ({ id, user }) => {
      const next = user.track === 'sertifikat' ? 'oddiy' : 'sertifikat';
      const u = myStudent(id, user); run('UPDATE users SET track=? WHERE id=?', next, id); tutor.ensureGroup(next, u.class); account.log(user.id, "O'quvchi boshqa ustozga o'tkazildi", u.name);
      return { track: next };
    }],
    ['DELETE', '/api/admin/students/:id', 'teacher', ({ id, user }) => {
      const u = myStudent(id, user), photos = [...sert.photosOf(id), u.avatar, ...tutor.filesOf(id)];
      if (!run("DELETE FROM users WHERE id=? AND role='student' AND track=?", id, user.track).changes) throw new HttpError(404, "O'quvchi topilmadi");
      removeUnused(photos); account.log(user.id, "O'quvchi o'chirildi", `${u.name} (${u.class})`);
      return { ok: true };
    }],
    ['GET', '/api/admin/results', 'teacher', ({ user }) => ({
      results: all(`SELECT u.id AS user_id, u.name, u.class, l.id AS lesson_id, l.grade, l.title,
          MAX(100*r.score/r.total) AS best, COUNT(*) AS tries, MAX(r.at) AS last
        FROM results r JOIN users u ON u.id=r.user_id JOIN lessons l ON l.id=r.lesson_id
        WHERE u.track=? GROUP BY u.id, l.id ORDER BY last DESC`, user.track),
    })],
    ['POST', '/api/password', 'user', async ({ body, user, ip, ua }) => {
      const next = str(body.next, 200, 'Yangi parol', true);
      if (next.length < 8) throw bad("Yangi parol kamida 8 belgi bo'lsin");
      if (auth.weakPassword(next, user.login)) throw bad(EASY);
      await verifyPassword(user, body.current);
      run('UPDATE users SET pass=? WHERE id=?', await auth.hashPassword(next), user.id);
      run('DELETE FROM sessions WHERE user_id=?', user.id);
      account.log(user.id, 'Parol almashtirildi');
      return { ok: true, _session: auth.createSession(db, user.id, { ua, ip }) };
    }],
    // Operator ikkala ustozning arizasini tasdiqlay oladi, lekin faqat yuborilgan holicha: ism va guruhni tuzatish, rad etish ustozda
    ['GET', '/api/support/requests', 'support', () => ({ requests: requests('1') })],
    ['POST', '/api/support/requests/:id/approve', 'support', ({ id }) => tx(db, () => {
      const q = get('SELECT * FROM requests WHERE id=?', id); if (!q) throw new HttpError(404, "Ariza topilmadi. Ustoz uni ko'rib chiqqan bo'lishi mumkin.");
      const r = accept(q, q.name, q.class, "Paroli unutilgan bo'lishi mumkin, buni ustoz hal qiladi."), t = tutor.teacherId(q.track);
      if (t) account.log(t, 'Arizani operator tasdiqladi', `${q.name} (${q.class})`);
      return r;
    })],
    // Operator hamma profilni ko'radi, lekin ularni o'zgartira olmaydi
    ['GET', '/api/support/people', 'support', () => ({ people: people("u.role<>'support'") })],
    ['GET', '/api/support/people/:id', 'support', ({ id }) => {
      const u = get("SELECT * FROM users WHERE id=? AND role<>'support'", id); if (!u) throw new HttpError(404, 'Profil topilmadi');
      const base = u.role === 'student' ? profile(u) : { id: u.id, name: u.name, class: u.class, login: u.login, track: u.track, avatar: u.avatar, students: get("SELECT COUNT(*) AS n FROM users WHERE role='student' AND track=?", u.track).n };
      return { ...base, role: u.role, chat: !!get('SELECT 1 FROM chats WHERE user_id=? AND asked IS NOT NULL', id) };
    }],
    ...sert.routes, ...support.routes, ...tests.routes, ...tutor.routes, ...chek.routes, ...account.routes, ...pay.routes,
  ].map(([m, p, role, fn]) => ({ m, role, fn, re: new RegExp('^' + p.replace(':id', '(?<id>\\d{1,12})') + '$') }));

  function leaders(cls) {
    if (!cls) return all(`SELECT u.name, u.class, SUM(b.s) AS score FROM (SELECT user_id, MAX(score) s FROM game_scores GROUP BY user_id, image_id) b
      JOIN users u ON u.id=b.user_id GROUP BY u.id ORDER BY score DESC LIMIT 20`);
    return all(`SELECT u.name, u.class, SUM(b.s) AS score FROM (SELECT user_id, MAX(score) s FROM game_scores GROUP BY user_id, image_id) b
      JOIN users u ON u.id=b.user_id WHERE u.class=? GROUP BY u.id ORDER BY score DESC LIMIT 20`, cls);
  }

  function sendFile(req, res, file, cache) {
    const st = statSync(file, { throwIfNoEntry: false });
    if (!st?.isFile()) throw new HttpError(404, 'Topilmadi');
    const etag = `"${st.size.toString(36)}-${Math.trunc(st.mtimeMs).toString(36)}"`;
    res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', cache);
    res.setHeader('ETag', etag);
    res.setHeader('Accept-Ranges', 'bytes');
    if (req.headers['if-none-match'] === etag) { res.writeHead(304).end(); return; }
    let start = 0, end = st.size - 1, status = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(end, +m[2]); } else start = Math.max(0, st.size - +m[2]);
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
      status = 206; res.setHeader('Content-Range', `bytes ${start}-${end}/${st.size}`);
    }
    res.writeHead(status, { 'Content-Length': st.size ? end - start + 1 : 0 });
    if (req.method === 'HEAD' || !st.size) { res.end(); return; }
    // Videoni oldinga surganda brauzer ulanishni uzadi: fayl ochiq qolmasin
    const rs = createReadStream(file, { start, end }).on('error', () => res.destroy());
    res.on('close', () => rs.destroy());
    rs.pipe(res);
  }

  async function handle(req, res) {
    let url; try { url = new URL(req.url, 'http://x'); } catch { throw bad("Manzil noto'g'ri"); }
    const fwd = trustProxy ? String(req.headers[ipHeader] ?? '').split(',').pop().trim() : '';
    const ip = auth.ipKey(fwd || req.socket.remoteAddress);
    const secure = trustProxy && req.headers['x-forwarded-proto'] === 'https';
    const cookie = s => `sid=${s.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${s.maxAge}${secure ? '; Secure' : ''}`;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    const sid = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1];
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const p = url.pathname;
    // Chala so'rov yuborib ulanishni band qilib turish mumkin emas; katta fayl yuklash bundan mustasno
    const slow = setTimeout(() => { if (!req.complete) req.destroy(); }, bodyMs); slow.unref(); res.once('close', () => { if (req.complete) clearTimeout(slow); });
    const file = (kind, most) => { clearTimeout(slow); return upload(req, kind, most); };
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 300);

    // Payme va Click serverlari: login yo'q, har bir so'rovning kaliti yoki imzosi tekshiriladi
    const gate = /^\/api\/pay\/(payme|click)$/.exec(p)?.[1];
    if (gate) {
      if (!pay.on(gate)) throw new HttpError(404, 'Topilmadi');
      const raw = await readRaw(req, 64 * 1024), out = gate === 'payme' ? pay.payme(req.method, req.headers.authorization, raw) : pay.click(raw);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(out)); return;
    }
    if (p.startsWith('/api/')) {
      const user = auth.sessionUser(db, sid);
      const write = req.method !== 'GET';
      // Boshqa saytdan yuborilgan so'rovlar bu sarlavhani qo'sha olmaydi
      if (write && req.headers['x-biologiya'] !== '1') throw new HttpError(403, "So'rov rad etildi");
      const need = role => {
        if (role !== 'any' && !user) throw new HttpError(401, 'Avval tizimga kiring');
        if (role === 'teacher' && user.role !== 'teacher') throw new HttpError(403, 'Bu bo\'lim faqat ustoz uchun');
        if (role === 'support' && user.role !== 'support') throw new HttpError(403, "Bu bo'lim faqat operator uchun");
        if (role === 'sert' && user.track !== 'sertifikat') throw new HttpError(403, "Bu bo'lim sertifikatga tayyorlanuvchilar uchun");
        if (role === 'sertUstoz' && (user.role !== 'teacher' || user.track !== 'sertifikat')) throw new HttpError(403, "Bu bo'lim faqat sertifikat ustozi uchun");
      };
      if (write && user) { const k = String(user.id); if (byWriter.blocked(k)) throw new HttpError(429, "Juda ko'p so'rov yuborildi. Bir daqiqa kuting."); byWriter.hit(k); }
      if (user && !UNLOCKED.test(p) && isLocked(user)) throw new HttpError(423, "To'lov muddati o'tgan, sayt vaqtincha yopilgan");
      let out;
      if (p === '/api/avatar' && req.method === 'POST') {
        need('user'); const k = String(user.id);
        if (byAvatar.blocked(k)) throw new HttpError(429, "Rasm juda ko'p almashtirildi, birozdan keyin urinib ko'ring");
        byAvatar.hit(k); out = await file('image'); setAvatar(user.id, out.url);
      } else if (p === '/api/sert/upload' && req.method === 'POST') { need('sert'); sert.canUpload(user); out = await file('image'); }
      else if (p === '/api/homework/upload' && req.method === 'POST') { need('user'); tutor.canUpload(user); out = await file(url.searchParams.get('kind') === 'pdf' ? 'pdf' : 'image', 20 * MB); tutor.uploaded(out.url, user); }
      else if (p === '/api/chek/upload' && req.method === 'POST') { need('user'); out = await chek.send(user, () => file(url.searchParams.get('kind') === 'pdf' ? 'pdf' : 'image', 10 * MB)); }
      else if (p === '/api/admin/upload' && req.method === 'POST') { need('teacher'); out = await file(['pdf', 'video'].find(k => k === url.searchParams.get('kind')) ?? 'image'); }
      else {
        const r = routes.find(r => r.m === req.method && r.re.test(p));
        if (!r) throw new HttpError(404, 'Topilmadi');
        need(r.role);
        const id = Number(r.re.exec(p).groups?.id);
        const body = req.method === 'POST' || req.method === 'PUT' ? await readJson(req, r.role === 'any' ? 16 * 1024 : user.role === 'teacher' ? 2 * MB : 256 * 1024) : undefined;
        out = await r.fn({ user, id, body, ip, ua, res, sid, secure, origin: /^[\w.:-]+$/.test(req.headers.host ?? '') ? `${secure ? 'https' : 'http'}://${req.headers.host}` : '', q: url.searchParams });
      }
      if (out._session) { res.setHeader('Set-Cookie', cookie(out._session)); delete out._session; }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(out));
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Mumkin emas');
    const name = path.basename(p);
    if (p.startsWith('/uploads/')) {
      const user = auth.sessionUser(db, sid); if (!user) throw new HttpError(401, 'Avval tizimga kiring');
      if (p !== `/uploads/${name}` || !/^[a-f0-9]+\.(png|jpg|webp|gif|pdf|mp4|webm)$/.test(name) || !tutor.mayOpen(name, user)) throw new HttpError(404, 'Topilmadi');
      if (isLocked(user) && !get('SELECT 1 FROM users WHERE avatar=? UNION SELECT 1 FROM cheks WHERE file=? AND user_id=?', p, p, user.id)) throw new HttpError(423, "To'lov muddati o'tgan, sayt vaqtincha yopilgan");
      return sendFile(req, res, path.join(dataDir, 'uploads', name), 'private, max-age=86400');
    }
    if (/^\/img\/[a-zA-Z0-9_-]+\.(svg|png|jpg|webp)$/.test(p)) return sendFile(req, res, path.join(ROOT, 'public', 'img', name), 'public, max-age=3600');
    if (/^\/vendor\/pdfjs\/((wasm|standard_fonts)\/)?[\w-]+(\.[\w-]+)*\.(mjs|js|wasm|ttf|pfb)$/.test(p)) return sendFile(req, res, path.join(ROOT, 'public', p), 'public, max-age=86400');
    if (/^\/fonts\/[a-z-]+\.(woff2|css)$/.test(p)) return sendFile(req, res, path.join(ROOT, 'public', 'fonts', name), 'public, max-age=86400');
    if (p === '/vendor/qr.mjs') return sendFile(req, res, path.join(ROOT, 'public', 'vendor', name), 'public, max-age=86400');
    if (['/bolim.js', '/slayd.js', '/repetitor.js', '/kabinet.js', '/chek.js', '/sozlama.js', '/winter.js', '/winter.css', '/rejim.js', '/tun.css', '/fon.js', '/fon.css', '/scenes.js', '/sert.js', '/profile.js', '/chat.js', '/tests.js', '/app.js', '/admin.js', '/ui.js', '/style.css'].includes(p)) return sendFile(req, res, path.join(ROOT, 'public', name), 'no-cache');
    if (p === '/') {
      res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
      return sendFile(req, res, path.join(ROOT, 'public', 'index.html'), 'no-cache');
    }
    throw new HttpError(404, 'Topilmadi');
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch(e => {
      const status = e.status ?? 500;
      if (status === 500) console.error(e);
      if (res.headersSent || res.destroyed) { res.destroy(); return; }
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...(status === 413 ? { Connection: 'close' } : {}) });
      res.end(JSON.stringify({ error: status === 500 ? 'Serverda xato yuz berdi' : e.message }));
    });
  });
  server.requestTimeout = 3 * 3600e3; // katta video sekin internetda ham yuklansin
  return { server, db, routes, imported, firstPassword, firstSertPassword, firstSupport, tests, tutor, pay, close: () => new Promise(r => { clearInterval(timer); server.closeAllConnections(); server.close(() => { reader.close().finally(() => { db.close(); r(); }); }); }) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  process.umask(0o077); // serverda baza va fayllarni faqat sayt ishlayotgan hisob o'qiy olsin
  const port = Number(process.env.PORT) || 3000;
  // Proksi ortida port tashqariga ochilmaydi, aks holda uni chetlab o'tib, manzilni soxtalashtirish mumkin
  const host = process.env.HOST || (process.env.TRUST_PROXY === '1' ? '127.0.0.1' : undefined);
  const app = await createApp({
    dataDir: process.env.DATA_DIR || path.join(ROOT, 'data'),
    trustProxy: process.env.TRUST_PROXY === '1',
    // Railway foydalanuvchi manzilini X-Real-IP da beradi, X-Forwarded-For oxirida esa o'zining oraliq serveri turadi
    ipHeader: (process.env.IP_HEADER || (process.env.RAILWAY_ENVIRONMENT_ID ? 'x-real-ip' : 'x-forwarded-for')).toLowerCase(),
    teacherPassword: process.env.TEACHER_PASSWORD,
    sertPassword: process.env.SERT_PASSWORD, supportPassword: process.env.SUPPORT_PASSWORD, accounts: process.env.ACCOUNTS, pay: process.env,
  });
  app.server.listen(port, host, () => {
    console.log(`Sayt ishlayapti: http://localhost:${port}`);
    if (app.imported) console.log(`${app.imported} ta hisob ko'chirildi. Endi ACCOUNTS o'zgaruvchisini o'chiring.`);
    if (app.firstPassword) console.log(`\nUSTOZ UCHUN (faqat bir marta ko'rinadi, yozib oling)\n  Login: ustoz\n  Parol: ${app.firstPassword}\n`);
    if (app.firstSertPassword) console.log(`\nSERTIFIKAT USTOZI UCHUN (faqat bir marta ko'rinadi)\n  Login: ustoz.sertifikat\n  Parol: ${app.firstSertPassword}\n`);
    if (app.firstSupport) console.log(`\nOPERATOR (SUPPORT) UCHUN (faqat bir marta ko'rinadi)\n  Login: ${app.firstSupport.login}\n  Parol: ${app.firstSupport.password}\n`);
  });
  const stop = () => app.close().then(() => process.exit(0));
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
