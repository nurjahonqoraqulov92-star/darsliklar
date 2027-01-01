import { exportAccounts } from '../lib/db.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helper.js';
import { parseRoster, makeLogin } from '../lib/auth.js';

test("ro'yxat va login ajratiladi", () => {
  const { rows, errors } = parseRoster("1. Aliyev Vali 8-A\nO'rinov G'ani\t9 b\nКаримова Нодира, 10-Б\nToshmatov Jasur 7\nBegona Odam 3-A\nSinfsiz Odam");
  assert.deepEqual(rows.map(r => r.class), ['8-A', '9-B', '10-B', '7']);
  assert.equal(rows[1].name, "O'rinov G'ani");
  assert.equal(errors.length, 2);
  assert.equal(parseRoster('Sinfsiz Odam', '8a').rows[0].class, '8-A');
  assert.deepEqual(parseRoster('5. B. Namuna 1-guruh\nSinov Y 2 guruh').rows, [{ name: 'B. Namuna', class: '1-guruh' }, { name: 'Sinov Y', class: '2-guruh' }]);
  assert.equal(parseRoster('Namuna', '1-guruh').rows[0].class, '1-guruh');
  assert.equal(makeLogin("O'rinov G'ani"), 'orinov.gani');
  assert.equal(makeLogin('Каримова Нодира'), 'karimova.nodira');
});

test('kirish, ruxsat va sessiya', async () => {
  const s = await start();
  try {
    const guest = s.client();
    for (const u of ['/api/catalog', '/api/lessons/1', '/api/game', '/api/admin/students', '/uploads/aa.pdf']) assert.equal((await guest('GET', u)).status, 401, u);
    assert.equal((await guest.login('ustoz', 'xato')).status, 401);
    assert.equal((await guest.login('yoq', 'xato')).status, 401);

    const st = await s.addStudent();
    assert.equal((await st('GET', '/api/me')).body.user.name, 'Aliyev Vali');
    for (const [m, u, b] of [['GET', '/api/admin/students'], ['GET', '/api/admin/results'], ['GET', '/api/admin/lessons/1'], ['POST', '/api/admin/lessons', {}], ['PUT', '/api/admin/lessons/1', {}], ['DELETE', '/api/admin/lessons/1'], ['POST', '/api/admin/students/import', { text: 'x' }], ['POST', '/api/admin/sections', {}], ['PUT', '/api/admin/sections/5', {}], ['DELETE', '/api/admin/sections/5'], ['POST', '/api/admin/upload?kind=image', Buffer.from('x')]])
      assert.equal((await st(m, u, b)).status, 403, m + u);
    assert.equal((await s.teacher('GET', '/api/lessons/1')).status, 200, "dars o'chmagan");

    assert.equal((await s.teacher('POST', '/api/logout', {}, { 'X-Biologiya': '' })).status, 403, 'boshqa saytdan kelgan so\'rov');
    const dump = JSON.stringify(s.app.db.prepare('SELECT * FROM users').all());
    assert.ok(!dump.includes(st.cred.password), 'parol ochiq saqlanmaydi');

    const list = (await s.teacher('GET', '/api/admin/students')).body.students;
    const { body: reset } = await s.teacher('POST', `/api/admin/students/${list[0].id}/reset`, {});
    assert.equal((await st('GET', '/api/catalog')).status, 401, 'eski sessiya yopiladi');
    assert.equal((await st.login(st.cred.login, st.cred.password)).status, 401);
    assert.equal((await st.login(st.cred.login, reset.password)).status, 200);
    await s.teacher('DELETE', '/api/admin/students/' + list[0].id);
    assert.equal((await st('GET', '/api/catalog')).status, 401);
    assert.equal((await s.teacher('DELETE', '/api/admin/students/1')).status, 404, "ustozni o'chirib bo'lmaydi");
  } finally { await s.stop(); }
});

test("ko'p xato urinish to'xtatiladi, boshqalar kira oladi", async () => {
  const s = await start();
  try {
    const st = await s.addStudent(), g = s.client();
    for (let i = 0; i < 8; i++) assert.equal((await g.login(st.cred.login, 'xato')).status, 401);
    assert.equal((await g.login(st.cred.login, st.cred.password)).status, 429);
    assert.equal((await g.login('ustoz', 'ustoz-parol-1')).status, 200);
  } finally { await s.stop(); }
});

test("bir xil ismlar, takror va parol almashtirish", async () => {
  const s = await start();
  try {
    const r = (await s.teacher('POST', '/api/admin/students/import', { text: 'Aliyev Vali 8-A\nAliyev Vali 9-A\nAliyev Vali 8-A' })).body;
    assert.deepEqual(r.added.map(a => a.login), ['aliyev.vali', 'aliyev.vali2']);
    assert.equal(r.errors.length, 1);
    assert.equal((await s.teacher('POST', '/api/password', { current: 'xato', next: 'yangi-parol-2' })).status, 400);
    assert.equal((await s.teacher('POST', '/api/password', { current: 'ustoz-parol-1', next: 'yangi-parol-2' })).status, 200);
    assert.equal((await s.teacher('GET', '/api/admin/students')).status, 200, 'ustoz tizimda qoladi');
    assert.equal((await s.client().login('ustoz', 'yangi-parol-2')).status, 200);
  } finally { await s.stop(); }
});

test("o'quvchi parolini o'zi almashtiradi", async () => {
  const s = await start();
  try {
    assert.equal((await s.client()('POST', '/api/password', { current: 'x', next: 'yangi-parol' })).status, 401);
    const st = await s.addStudent(), { login, password } = st.cred;
    const other = s.client(); await other.login(login, password);
    assert.equal((await st('POST', '/api/password', { current: password, next: 'qisqa' })).status, 400);
    assert.equal((await st('POST', '/api/password', { current: password, next: 'mening-parolim' })).status, 200);
    assert.equal((await st('GET', '/api/catalog')).status, 200, "o'zi tizimda qoladi");
    assert.equal((await other('GET', '/api/catalog')).status, 401, 'boshqa qurilmalardan chiqadi');
    assert.equal((await s.client().login(login, password)).status, 401);
    assert.equal((await s.client().login(login, 'mening-parolim')).status, 200);
    assert.equal((await s.client().login('ustoz', 'ustoz-parol-1')).status, 200, "ustoz paroli o'zgarmagan");
    let last; for (let i = 0; i < 30; i++) last = (await st('POST', '/api/password', { current: 'xato', next: 'yana-yangi-1' })).status;
    assert.equal(last, 429);
  } finally { await s.stop(); }
});

test('hisoblar boshqa serverga ko\'chadi: eski parollar ishlaydi, bor bazaga tegilmaydi', async () => {
  const a = await start(); let b, c;
  try {
    const st = await a.addStudent('Aliyev Vali 8-A'), text = exportAccounts(a.app.db);
    b = await start({ accounts: text, teacherPassword: undefined, sertPassword: undefined, supportPassword: undefined }); assert.equal(b.app.imported, 4); assert.ok(!b.app.firstPassword && !b.app.firstSertPassword && !b.app.firstSupport);
    for (const [l, p] of [['ustoz', 'ustoz-parol-1'], ['ustoz.sertifikat', 'sert-parol-1'], ['support', 'support-parol-1'], [st.cred.login, st.cred.password]]) assert.equal((await b.client().login(l, p)).status, 200, l);
    await b.stop(true); c = await start({ dataDir: b.dir, accounts: text }); b = null; assert.equal(c.app.imported, 0); assert.equal(c.app.db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 4);
  } finally { await a.stop(); await b?.stop(); await c?.stop(); }
});
