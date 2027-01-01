import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { start } from './helper.js';
import { codeAt, verifyCode, deviceName, newSecret } from '../lib/hisob.js';

const ok = r => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const no = (r, status = 400) => assert.equal(r.status, status, JSON.stringify(r.body));
const now = () => Math.floor(Date.now() / 30e3), PASS = 'ustoz-parol-1';

test('bir martalik kod: RFC 6238 namunalari, takror va muddat', () => {
  const k = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; for (const [t, c] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [2000000000, '279037']]) assert.equal(codeAt(k, Math.floor(t / 30)), c);
  const at = 1234567890e3, s = Math.floor(at / 30e3); assert.equal(verifyCode(k, '005924', 0, at), s); assert.equal(verifyCode(k, '005924', s, at), 0, 'takror'); assert.equal(verifyCode(k, '005924', 0, at + 30e3), s); assert.equal(verifyCode(k, '005924', 0, at + 90e3), 0, 'eskirgan'); assert.match(newSecret(), /^[A-Z2-7]{32}$/);
  assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130.0 Safari/537.36'), 'Chrome, Windows'); assert.equal(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1'), 'Safari, iPhone'); assert.equal(deviceName(''), "Noma'lum brauzer");
});

test('ikki bosqichli kirish: yoqish, kod, zaxira kod, chegara, o\'chirish', async () => {
  const s = await start();
  try {
    const t = s.teacher; no(await t('POST', '/api/security/2fa', { password: 'xato' })); const { secret, uri } = ok(await t('POST', '/api/security/2fa', { password: PASS })); assert.ok(uri.includes(secret));
    ok(await s.client().login('ustoz', PASS)); no(await t('POST', '/api/security/2fa/on', { code: '000000x' })); const { codes } = ok(await t('POST', '/api/security/2fa/on', { code: codeAt(secret, now() - 1) })); assert.equal(codes.length, 8);
    const c = s.client(), go = code => c('POST', '/api/login', { login: 'ustoz', password: PASS, code }), first = await go(); assert.deepEqual(ok(first), { code: true }); assert.equal(first.headers.get('set-cookie'), null); no(await c('GET', '/api/profile'), 401);
    no(await go('000000'), 401); no(await c('POST', '/api/login', { login: 'ustoz', password: 'xato', code: codes[0] }), 401); const code = codeAt(secret, now()); ok(await go(code)); no(await go(code), 401); ok(await go(codes[0].toUpperCase())); no(await go(codes[0]), 401);
    const view = ok(await t('GET', '/api/settings')); assert.deepEqual([view.twofa, view.codes], [true, 7]); assert.ok(!JSON.stringify([view, ok(await t('GET', '/api/security')), ok(await t('GET', '/api/me'))]).includes(secret));
    let last; for (let i = 0; i < 9; i++) last = await go('111111'); no(last, 429); no(await go(codes[1]), 429); assert.equal(ok(await t('GET', '/api/chat')).messages.filter(x => /to'g'ri parolingiz bilan/.test(x.text)).length, 1, 'parolni kimdir bilishi haqida bir marta ogohlantiradi');
    no(await t('POST', '/api/security/2fa/off', { password: 'xato' })); ok(await t('POST', '/api/security/2fa/off', { password: PASS })); assert.equal(ok(await s.client().login('ustoz', PASS)).user.role, 'teacher');
    // O'quvchi telefonini yo'qotsa: ustoz yangi parol beradi, kod ham o'chadi
    const st = await s.addStudent(), x = ok(await st('POST', '/api/security/2fa', { password: st.cred.password })); ok(await st('POST', '/api/security/2fa/on', { code: codeAt(x.secret, now()) })); assert.deepEqual(ok(await s.client().login(st.cred.login, st.cred.password)), { code: true });
    const id = ok(await st('GET', '/api/me')).user.id, fresh = ok(await t('POST', `/api/admin/students/${id}/reset`, {})).password; assert.equal(ok(await s.client().login(st.cred.login, fresh)).user.id, id);
  } finally { await s.stop(); }
});

test('qurilmalar, kirishlar tarixi, login almashtirish va amallar tarixi', async () => {
  const s = await start();
  try {
    const t = s.teacher, st = await s.addStudent(), phone = s.client(), UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36' };
    ok(await phone('POST', '/api/login', { login: 'ustoz', password: PASS }, UA)); assert.match(ok(await t('GET', '/api/chat')).messages.at(-1).text, /yangi qurilmadan kirildi: Chrome, Android/);
    for (let i = 0; i < 3; i++) no(await s.client().login('ustoz', 'xato'), 401); const sec = ok(await t('GET', '/api/security')); assert.equal(sec.sessions.length, 2); assert.equal(sec.sessions.filter(x => x.here).length, 1); assert.equal(sec.logins.filter(x => !x.ok).length, 3); assert.ok(!/token|"ua"/.test(JSON.stringify(sec)));
    const other = sec.sessions.find(x => !x.here); no(await st('DELETE', '/api/security/sessions/' + other.id), 404); ok(await t('DELETE', '/api/security/sessions/' + other.id)); no(await phone('GET', '/api/profile'), 401);
    ok(await phone.login('ustoz', PASS)); assert.equal(ok(await t('DELETE', '/api/security/sessions')).n, 1); no(await phone('GET', '/api/profile'), 401); ok(await t('GET', '/api/profile'));
    const name = (login, password = PASS) => t('POST', '/api/security/login', { login, password }); for (const l of ['ab', '1ustoz', 'u s t o z', 'устоз']) no(await name(l)); no(await name('support'), 409); no(await name('nodira.ustoz', 'xato')); ok(await name('Nodira.Ustoz')); no(await s.client().login('ustoz', PASS), 401); ok(await s.client().login('nodira.ustoz', PASS));
    const acts = ok(await t('GET', '/api/security')).actions.map(a => a.what); assert.ok(acts.includes("Login o'zgartirildi")); assert.deepEqual(ok(await st('GET', '/api/security')).actions, []);
    // Uzoq ishlatilmagan ustoz qurilmasi o'zi chiqib ketadi, o'quvchiniki esa yo'q
    s.app.db.prepare('UPDATE sessions SET seen=?').run(Date.now() - 15 * 864e5); no(await t('GET', '/api/profile'), 401); ok(await st('GET', '/api/profile'));
  } finally { await s.stop(); }
});

test('sozlamalar: tanishtiruv, bildirishnoma, ko\'rinish, qabulni yopish', async () => {
  const s = await start();
  try {
    const t = s.teacher, st = await s.addStudent(); no(await t('PUT', '/api/settings', { card: { telegram: 'https://evil.example/x' } })); ok(await t('PUT', '/api/settings', { card: { about: 'Salom', phone: '901234567', telegram: 'https://t.me/bio_ustoz', pay: '8600 …' } }));
    const who = ok(await st('GET', '/api/cabinet')).teacher; assert.deepEqual([who.about, who.phone, who.telegram], ['Salom', '+998901234567', 'bio_ustoz']); assert.ok(!('login' in who));
    ok(await st('PUT', '/api/settings', { view: { size: 'juda', decor: false, calm: true }, work: { open: false }, role: 'teacher' })); const me = ok(await st('GET', '/api/me')).user; assert.deepEqual(me.prefs, { size: 'juda', decor: false, calm: true }); assert.equal(me.role, 'student');
    const reg = track => s.client()('POST', '/api/register', { name: 'Yangi Bola', class: track === 'oddiy' ? '1-guruh' : '2-guruh', password: 'mening-parolim' }); ok(await t('PUT', '/api/settings', { work: { open: false, minutes: 60 } })); no(await reg('oddiy'), 403); ok(await reg('sertifikat')); assert.equal(ok(await t('GET', '/api/settings')).prefs.card.about, 'Salom', "boshqa bo'lim saqlansa, eskisi o'chmaydi");
  } finally { await s.stop(); }
});

test('eski baza yangilanadi: guruhlar o\'zi ochiladi, kirganlar chiqib ketmaydi', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bio-')); let s = await start({ dataDir: dir });
  try {
    const st = await s.addStudent('Aliyev Vali 2-guruh'); await s.stop(true);
    const db = new DatabaseSync(path.join(dir, 'sayt.db')); db.exec('PRAGMA foreign_keys=OFF'); for (const t of ['attendance', 'dues', 'payments', 'hw_works', 'homework', 'meetings', 'cards', 'groups', 'twofa', 'logins', 'audit', 'news', 'expenses', 'sent', 'hw_files']) db.exec('DROP TABLE ' + t);
    for (const c of ['ua', 'ip', 'created', 'seen']) db.exec('ALTER TABLE sessions DROP COLUMN ' + c); db.exec('ALTER TABLE users DROP COLUMN prefs'); db.exec('ALTER TABLE requests DROP COLUMN phone'); const n = db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n; db.close(); assert.ok(n >= 2);
    s = await start({ dataDir: dir }); assert.deepEqual(ok(await s.teacher('GET', '/api/admin/groups')).groups.map(g => [g.name, g.students]), [['2-guruh', 1]]); assert.ok(s.app.db.prepare('SELECT MIN(seen) AS m FROM sessions').get().m > Date.now() - 60e3); ok(await s.client().login(st.cred.login, st.cred.password));
  } finally { await s.stop(true); rmSync(dir, { recursive: true, force: true }); }
});
