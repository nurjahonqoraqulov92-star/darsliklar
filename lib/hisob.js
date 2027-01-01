// Hisob sozlamalari va xavfsizlik: shaxsiy ma'lumot, ko'rinish, ikki bosqichli kirish, qurilmalar, kirishlar va amallar tarixi.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const ACCOUNT_SCHEMA = `
CREATE TABLE IF NOT EXISTS twofa(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, secret TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, codes TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS logins(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, ok INTEGER NOT NULL, device TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS logins_user ON logins(user_id, id);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, what TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS audit_user ON audit(user_id, id);
`;

// ---------- Bir martalik kod (RFC 6238): Google Authenticator va shunga o'xshash ilovalar bilan ishlaydi ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => Array.from(randomBytes(32), b => B32[b & 31]).join('');
const decode = s => { let bits = ''; for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))); };
export function codeAt(secret, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', decode(secret)).update(msg).digest(), at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Kod to'g'ri bo'lsa, qaysi yarim daqiqaniki ekanini qaytaradi. Ishlatilgan kod ikkinchi marta o'tmaydi. */
export function verifyCode(secret, code, last = 0, now = Date.now()) {
  const step = Math.floor(now / 30e3);
  for (const s of [step, step - 1, step + 1]) if (s > last && same(codeAt(secret, s), code)) return s;
  return 0;
}
const sha = s => createHash('sha256').update(s).digest('hex');
const spare = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');

/** "Chrome, Windows" ko'rinishidagi tushunarli nom. */
export function deviceName(ua = '') {
  const b = /Telegram/i.test(ua) ? 'Telegram' : /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /YaBrowser/.test(ua) ? 'Yandex' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : "Noma'lum brauzer";
  const o = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return o ? `${b}, ${o}` : b;
}

export function accountRoutes({ db, tx, all, get, run, str, bad, HttpError, notice, tutor, verifyPassword, sessionRow }) {
  const prefsOf = id => JSON.parse(get('SELECT prefs FROM users WHERE id=?', id)?.prefs ?? '{}');
  const log = (id, what, detail = '') => { run('INSERT INTO audit(user_id,what,detail,at) VALUES(?,?,?,?)', id, what, String(detail).slice(0, 300), Date.now()); run('DELETE FROM audit WHERE user_id=? AND id<=(SELECT id FROM audit WHERE user_id=? ORDER BY id DESC LIMIT 1 OFFSET 500)', id, id); };
  const twofa = id => get('SELECT * FROM twofa WHERE user_id=? AND active=1', id);

  /** Kirishni yozadi (0 parol xato, 1 kirildi, 2 parol to'g'ri, lekin kod xato). Avval ko'rilmagan qurilma bo'lsa, egasini ogohlantiradi. */
  function entered(id, ok, ua, ip) {
    const device = deviceName(ua), before = get('SELECT COUNT(*) AS n, SUM(device=?) AS same FROM logins WHERE user_id=? AND ok=1', device, id);
    run('INSERT INTO logins(user_id,ok,device,ip,at) VALUES(?,?,?,?,?)', id, ok, device, ip ?? '', Date.now());
    // To'g'ri va xato kirishlar alohida sanaladi: ko'p xato urinish bilan tarixni siqib chiqarib bo'lmaydi
    run('DELETE FROM logins WHERE user_id=? AND ok=? AND id<=(SELECT id FROM logins WHERE user_id=? AND ok=? ORDER BY id DESC LIMIT 1 OFFSET 40)', id, ok, id, ok);
    if (ok === 1 && before.n && !before.same && get('SELECT role FROM users WHERE id=?', id).role !== 'support') notice(id, `Hisobingizga yangi qurilmadan kirildi: ${device}. Bu siz bo'lmasangiz, darrov parolni almashtiring.`, { links: [['#/hisob/xavfsizlik', 'Xavfsizlik']] });
    // Parol to'g'ri, kod xato: demak, parolni kimdir biladi. Bir marta ogohlantiramiz
    if (ok === 2 && get('SELECT COUNT(*) AS n FROM logins WHERE user_id=? AND ok=2 AND at>?', id, Date.now() - 864e5).n === 3) notice(id, "Kimdir to'g'ri parolingiz bilan kirmoqchi bo'ldi, lekin 3 marta kodni topa olmadi. Bu siz bo'lmasangiz, darrov parolni almashtiring.", { links: [['#/hisob/xavfsizlik', 'Xavfsizlik']] });
  }
  /** Kirishning ikkinchi bosqichi: ilovadagi kod yoki zaxira kod. */
  function secondStep(id, code) {
    const t = twofa(id), c = String(code).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    if (/^\d{6}$/.test(c)) { const step = verifyCode(t.secret, c, t.last); return !!step && run('UPDATE twofa SET last=? WHERE user_id=? AND last<?', step, id, step).changes > 0; }
    const codes = JSON.parse(t.codes), h = sha(c); if (!codes.includes(h)) return false;
    run('UPDATE twofa SET codes=? WHERE user_id=?', JSON.stringify(codes.filter(x => x !== h)), id); log(id, 'Zaxira kod ishlatildi', `${codes.length - 1} ta qoldi`); return true;
  }

  const flag = v => v !== false;
  function cleanCard(b) { // ustozning o'quvchilarga ko'rinadigan tanishtiruvi
    const tg = str(b.telegram, 60, 'Telegram').replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, ''); if (tg && !/^\w{4,32}$/.test(tg)) throw bad("Telegram nomi noto'g'ri. Masalan: @biologiya_ustoz");
    return { about: str(b.about, 1500, "O'zingiz haqingizda"), skill: str(b.skill, 200, 'Tajriba'), phone: tutor().phone(b.phone, 'Telefon'), telegram: tg, address: str(b.address, 200, 'Manzil'), hours: str(b.hours, 200, 'Ish vaqti'), pay: str(b.pay, 300, "To'lov ma'lumoti") };
  }

  const routes = [
    ['GET', '/api/settings', 'user', ({ user }) => { const p = prefsOf(user.id), t = twofa(user.id), base = { prefs: p, twofa: !!t, codes: t ? JSON.parse(t.codes).length : 0 };
      if (user.role !== 'student') return base; const { phone, parent_name, parent_phone, birthday, school, goal } = tutor().card(user.id); return { ...base, card: { phone, parent_name, parent_phone, birthday, school, goal } }; }],
    ['PUT', '/api/settings', 'user', ({ user, body }) => { const p = prefsOf(user.id);
      if (body.view) { p.size = ['katta', 'juda'].includes(body.view.size) ? body.view.size : 'oddiy'; p.decor = flag(body.view.decor); p.calm = body.view.calm === true; }
      if (body.notify) p.notify = Object.fromEntries(['vazifa', 'tolov', 'elon'].map(k => [k, flag(body.notify[k])]));
      if (body.card && user.role === 'teacher') { p.card = cleanCard(body.card); if (body.card.name !== undefined) run('UPDATE users SET name=? WHERE id=?', str(body.card.name, 80, 'Ismingiz', true), user.id); }
      if (body.work && user.role === 'teacher') { const w = body.work, day = (v, old, name) => { const n = Number(v ?? old); if (!Number.isInteger(n) || n < 1 || n > 28) throw bad(`${name} 1 dan 28 gacha bo'lsin`); return n; };
        p.autoDues = flag(w.autoDues); p.open = flag(w.open); p.lock = flag(w.lock ?? p.lock); p.payDay = day(w.payDay, p.payDay ?? 5, "To'lov kuni"); p.lockDay = day(w.lockDay, p.lockDay ?? 15, 'Yopiladigan kun'); if (p.lockDay < p.payDay) throw bad("Sayt yopiladigan kun to'lov kunidan oldin bo'lmasin"); }
      if (body.card && user.role === 'student') { const c = tutor().personal(body.card); tutor().card(user.id); run(`UPDATE cards SET ${Object.keys(c).map(k => k + '=?')} WHERE user_id=?`, ...Object.values(c), user.id); }
      run('UPDATE users SET prefs=? WHERE id=?', JSON.stringify(p), user.id); return { prefs: p }; }],

    ['GET', '/api/security', 'user', ({ user, sid }) => { const mine = sessionRow(sid); return {
      sessions: all('SELECT rowid AS id, ua, ip, created, seen FROM sessions WHERE user_id=? AND expires>? ORDER BY seen DESC', user.id, Date.now()).map(({ ua, ...s }) => ({ ...s, device: deviceName(ua), here: s.id === mine })),
      logins: all('SELECT ok,device,ip,at FROM logins WHERE user_id=? ORDER BY id DESC LIMIT 15', user.id), actions: user.role === 'teacher' ? all('SELECT what,detail,at FROM audit WHERE user_id=? ORDER BY id DESC LIMIT 60', user.id) : [] }; }],
    ['DELETE', '/api/security/sessions', 'user', ({ user, sid }) => { const n = run('DELETE FROM sessions WHERE user_id=? AND rowid<>?', user.id, sessionRow(sid)).changes; log(user.id, 'Boshqa qurilmalardan chiqildi', `${n} ta`); return { n }; }],
    ['DELETE', '/api/security/sessions/:id', 'user', ({ user, id }) => { if (!run('DELETE FROM sessions WHERE user_id=? AND rowid=?', user.id, id).changes) throw new HttpError(404, 'Qurilma topilmadi'); return { ok: true }; }],

    ['POST', '/api/security/login', 'user', async ({ user, body }) => { const login = str(body.login, 30, 'Login', true).toLowerCase(); if (!/^[a-z][a-z0-9._-]{3,29}$/.test(login)) throw bad("Login 4–30 ta lotin harfi, raqam, nuqta yoki chiziqchadan iborat bo'lsin va harfdan boshlansin");
      await verifyPassword(user, body.password);
      return tx(db, () => { if (login !== user.login && get('SELECT 1 FROM users WHERE login=? UNION SELECT 1 FROM requests WHERE login=?', login, login)) throw new HttpError(409, 'Bu login band'); run('UPDATE users SET login=? WHERE id=?', login, user.id); log(user.id, "Login o'zgartirildi", `${user.login} → ${login}`); return { login }; }); }],
    ['POST', '/api/security/2fa', 'user', async ({ user, body }) => { await verifyPassword(user, body.password); if (twofa(user.id)) throw new HttpError(409, 'Ikki bosqichli kirish yoqilgan');
      const secret = newSecret(); run('INSERT OR REPLACE INTO twofa(user_id,secret) VALUES(?,?)', user.id, secret);
      return { secret, uri: `otpauth://totp/Biologiya:${encodeURIComponent(user.login)}?secret=${secret}&issuer=Biologiya` }; }],
    ['POST', '/api/security/2fa/on', 'user', ({ user, body }) => { const t = get('SELECT * FROM twofa WHERE user_id=? AND active=0', user.id), step = t && verifyCode(t.secret, String(body.code ?? '').replace(/\D/g, '')); if (!t) throw new HttpError(409, 'Qaytadan boshlang'); if (!step) throw bad("Kod noto'g'ri. Ilovadagi yangi kodni yozing.");
      const codes = Array.from({ length: 8 }, spare); run('UPDATE twofa SET active=1, last=?, codes=? WHERE user_id=?', step, JSON.stringify(codes.map(sha)), user.id); log(user.id, 'Ikki bosqichli kirish yoqildi'); return { codes }; }],
    ['POST', '/api/security/2fa/off', 'user', async ({ user, body }) => { await verifyPassword(user, body.password); run('DELETE FROM twofa WHERE user_id=?', user.id); log(user.id, "Ikki bosqichli kirish o'chirildi"); return { ok: true }; }],
  ];
  return { routes, prefsOf, log, twofa, entered, secondStep };
}
