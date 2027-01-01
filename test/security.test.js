import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { start } from './helper.js';
import { ipKey, normalizeClass, weakPassword } from '../lib/auth.js';

const json = (s, url, body, headers = {}, method = 'POST') => fetch(s.base + url, { method, headers: { 'X-Biologiya': '1', 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]);

test('har bir marshrut: kirmagan, o\'quvchi va operator faqat o\'ziga tegishlisiga kiradi', async () => {
  const s = await start({ limits: { writes: 1e6 } });
  try {
    const st = await s.addStudent(), op = s.client(), t2 = s.client(), sert = s.client(); await op.login('support', 'support-parol-1'); await t2.login('ustoz.sertifikat', 'sert-parol-1');
    const a = (await t2('POST', '/api/admin/students/import', { text: 'Sertov Bola 2-guruh' })).body.added[0]; await sert.login(a.login, a.password);
    const who = [[s.client(), null], [st, 'student'], [op, 'support'], [sert, 'sert'], [s.teacher, 'teacher'], [t2, 'sertUstoz']];
    const may = { user: ['student', 'support', 'sert', 'teacher', 'sertUstoz'], teacher: ['teacher', 'sertUstoz'], support: ['support'], sert: ['sert', 'sertUstoz'], sertUstoz: ['sertUstoz'] };
    let n = 0;
    for (const r of s.app.routes) { if (r.role === 'any') continue; const url = r.re.source.slice(1, -1).replaceAll('\\/', '/').replace(/\(.*\)/, '999999');
      for (const [c, role] of who) { if (may[r.role].includes(role)) continue; const x = await c(r.m, url, r.m === 'GET' ? undefined : {}); assert.equal(x.status, role ? 403 : 401, `${r.m} ${url} ${role}`); n++; } }
    assert.ok(n > 150, String(n)); assert.deepEqual(s.app.routes.filter(r => r.role === 'any').map(r => r.re.source.slice(1, -1).replaceAll('\\/', '/')), ['/api/me', '/api/login', '/api/register'], "login'siz ochiq marshrutlar ro'yxati");
    for (const u of ['/api/avatar', '/api/sert/upload', '/api/admin/upload', '/api/homework/upload']) assert.equal((await s.client()('POST', u, png)).status, 401); assert.equal((await st('POST', '/api/admin/upload', png)).status, 403);
    // Boshqa saytdan yuborilgan so'rov (maxsus sarlavhasiz)
    assert.equal((await st('DELETE', '/api/avatar', undefined, { 'X-Biologiya': '' })).status, 403);
  } finally { await s.stop(); }
});

test('birovning ma\'lumoti: ustozlar va o\'quvchilar bir-birinikiga kira olmaydi, parol hech qayerda chiqmaydi', async () => {
  const s = await start();
  try {
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); const add = async n => { const a = (await t2('POST', '/api/admin/students/import', { text: n + ' 2-guruh' })).body.added[0], c = s.client(); await c.login(a.login, a.password); return c; };
    const a = await add('Birinchi Bola'), b = await add('Ikkinchi Bola'), o = await s.addStudent(), op = s.client(); await op.login('support', 'support-parol-1');
    const exam = (await a('POST', '/api/sert/exams', {})).body.id; assert.equal((await b('GET', '/api/sert/exams/' + exam)).status, 404); assert.equal((await b('PUT', '/api/sert/exams/' + exam, { stage: 1, n: 1, answer: 0 })).status, 404); assert.equal((await b('POST', `/api/sert/exams/${exam}/next`, { from: '1' })).status, 404);
    assert.ok(!/"correct"|"solution"|"why"/.test(JSON.stringify((await a('GET', '/api/sert/exams/' + exam)).body)));
    const aid = (await a('GET', '/api/me')).body.user.id, oid = (await o('GET', '/api/me')).body.user.id;
    for (const [t, id] of [[s.teacher, aid], [t2, oid]]) for (const [m, x] of [['GET', ''], ['POST', '/reset'], ['PUT', '/track'], ['DELETE', '/avatar'], ['DELETE', '']]) assert.equal((await t(m, `/api/admin/students/${id}${x}`, m === 'GET' ? undefined : {})).status, 404, m + x);
    const hashes = s.app.db.prepare('SELECT pass FROM users').all().map(u => u.pass), body = [];
    for (const [c, urls] of [[s.teacher, ['/api/me', '/api/profile', '/api/admin/students', '/api/admin/students/' + oid, '/api/admin/requests', '/api/admin/results']], [op, ['/api/support/requests', '/api/support/people', '/api/support/people/' + oid, '/api/support/chats']], [a, ['/api/me', '/api/profile', '/api/game', '/api/catalog']]]) for (const u of urls) { const r = await c('GET', u); assert.equal(r.status, 200, u); body.push(JSON.stringify(r.body)); }
    assert.ok(!hashes.some(x => body.join().includes(x)) && !/"pass"/.test(body.join()));
  } finally { await s.stop(); }
});

test('uzun matn saytni qotirmaydi', async () => {
  const s = await start();
  try {
    const t0 = Date.now(), gap = ' '.repeat(1e6); for (const v of ['1' + gap + 'x', '10' + gap + '-' + gap + 'guruhx', gap + '8' + gap]) normalizeClass(v); assert.ok(Date.now() - t0 < 300);
    for (const body of [{ class: '1' + ' '.repeat(12e3) + 'x', name: 'Aliyev Vali' }, { class: '1-guruh', name: 'A' + ' '.repeat(12e3) + '1' }]) { const t = Date.now(); assert.equal((await json(s, '/api/register', { password: 'parol-parol', ...body })).status, 400); assert.ok(Date.now() - t < 500); }
    assert.equal((await json(s, '/api/register', { class: '1' + gap + 'x' })).status, 413, "kirmagan odam katta so'rov yubora olmaydi");
    assert.equal(normalizeClass(' 8 - a '), '8-A'); assert.equal(normalizeClass('1  guruh'), '1-guruh');
  } finally { await s.stop(); }
});

test('parol terish: bir vaqtda yuborilsa ham, IPv6 manzil almashtirilsa ham chegara ishlaydi', async () => {
  const s = await start({ trustProxy: true });
  try {
    const go = (login, ip, password = 'x') => json(s, '/api/login', { login, password }, { 'x-forwarded-for': ip }).then(r => r.status);
    const many = []; for (let k = 0; k < 4; k++) many.push(...await Promise.all(Array.from({ length: 65 }, (_, i) => go(`yoq${k}-${i}`, '9.9.9.9')))); assert.equal(many.filter(x => x === 401).length, 200); assert.equal(many.filter(x => x === 429).length, 60);
    let n = 0; for (let i = 1; i <= 12; i++) if (await go('ustoz', '2001:db8:1:2::' + i.toString(16)) === 401) n++; assert.equal(n, 8);
    assert.equal(await go('ustoz', '1.2.3.4', 'ustoz-parol-1'), 200, 'boshqa manzildan ustoz bemalol kiradi');
    assert.equal(await go('ustoz', '5.5.5.5, 9.9.9.9', 'ustoz-parol-1'), 429, 'manzilni soxtalashtirib bo\'lmaydi');
    // To'g'ri kirganlar umumiy chegarani to'ldirmaydi
    for (let i = 0; i < 3; i++) assert.equal((await Promise.all(Array.from({ length: 8 }, () => go('support', '7.7.7.' + i, 'support-parol-1')))).every(x => x === 200), true);
  } finally { await s.stop(); }
  assert.equal(ipKey('::ffff:10.0.0.1'), '10.0.0.1'); assert.equal(ipKey('2001:0db8:0001:0002:a:b:c:d'), ipKey('2001:db8:1:2::9')); assert.notEqual(ipKey('2001:db8:1:3::9'), ipKey('2001:db8:1:2::9')); assert.equal(ipKey('::1'), '0:0:0:0');
});

test('proksi manzilni X-Real-IP da bersa, shu ishlatiladi', async () => {
  const s = await start({ trustProxy: true, ipHeader: 'x-real-ip' });
  try { const st = []; for (let i = 0; i < 10; i++) st.push((await json(s, '/api/login', { login: 'ustoz', password: 'x' }, { 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '9.9.9.9, 10.0.0.' + i })).status); assert.deepEqual(st.slice(7), [401, 429, 429]); } finally { await s.stop(); }
});

test('oson parol, chala so\'rov, o\'yin va yozish chegarasi, sarlavhalar', async () => {
  for (const p of ['12345678', '87654321', '00000000', 'password', 'Parol123', 'qwerty123', 'qwertyui', 'abcdabcd', '12341234', 'aliyev.vali']) assert.ok(weakPassword(p, 'aliyev.vali'), p);
  for (const p of ['parol-parol', 'yurak-tomir-7', 'k7m2xq9p', 'ustoz-parol-1']) assert.ok(!weakPassword(p, 'aliyev.vali'), p);
  const s = await start({ trustProxy: true, limits: { bodyMs: 400, writes: 30 } });
  try {
    assert.equal((await json(s, '/api/register', { name: 'Aliyev Vali', class: '1-guruh', password: '12345678' })).status, 400);
    const st = await s.addStudent(); assert.equal((await st('POST', '/api/password', { current: st.cred.password, next: 'qwerty123' })).status, 400);
    for (const head of ['POST /api/login', 'POST /api/avatar']) { const c = net.connect(new URL(s.base).port, '127.0.0.1'), gone = new Promise(r => c.on('close', () => r(true)).on('error', () => {})); c.resume(); c.write(head + ' HTTP/1.1\r\nHost: x\r\nX-Biologiya: 1\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{'); assert.ok(await Promise.race([gone, new Promise(r => setTimeout(r, 3000, false))]), head); }
    const im = (await st('GET', '/api/game')).body.images[0].id, tokens = []; for (let i = 0; i < 5; i++) tokens.push((await st('POST', '/api/game/start', { imageId: im })).body.token);
    assert.deepEqual(await Promise.all(tokens.map(async token => (await st('POST', '/api/game/finish', { token, picks: {} })).status)), [400, 400, 200, 200, 200]);
    let last; for (let i = 0; i < 30; i++) last = await st('DELETE', '/api/avatar'); assert.equal(last.status, 429); assert.equal((await st('GET', '/api/me')).status, 200);
    const r = await fetch(s.base, { headers: { 'x-forwarded-proto': 'https' } }); assert.match(r.headers.get('strict-transport-security'), /max-age=/); assert.match(r.headers.get('content-security-policy'), /default-src 'self'/); assert.doesNotMatch(r.headers.get('content-security-policy'), /script-src|unsafe-eval/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    const l = await json(s, '/api/login', { login: 'ustoz', password: 'ustoz-parol-1' }, { 'x-forwarded-proto': 'https' }); assert.match(l.headers.get('set-cookie'), /HttpOnly; SameSite=Lax;.*Secure/);
    for (const p of ['/server.js', '/data/sayt.db', '/../data/sayt.db', '/..%2fdata%2fsayt.db', '/vendor/pdfjs/../../../server.js', '/vendor/pdfjs/%2e%2e/%2e%2e/server.js', '/uploads/..%5csayt.db', '/.git/config', '/package.json', '/lib/auth.js', '/content/5-sinf.json']) assert.ok([401, 404].includes((await fetch(s.base + p)).status), p);
  } finally { await s.stop(); }
});
