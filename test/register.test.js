import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helper.js';

const form = (o = {}) => ({ name: 'Yangi Bola', class: '1-guruh', password: 'mening-parolim', ...o });

test("ro'yxatdan o'tish: tasdiqlanmaguncha kirib bo'lmaydi", async () => {
  const s = await start();
  try {
    const g = s.client(), reg = o => g('POST', '/api/register', form(o));
    for (const o of [{ name: 'Yangi' }, { name: 'Yangi Bola7' }, { name: '<b>Yangi Bola' }, { class: '' }, { class: undefined }, { class: '3-guruh' }, { class: '8-A' }, { class: '<b>1-guruh' }, { phone: '12' }, { password: 'qisqa' }]) assert.equal((await reg(o)).status, 400, JSON.stringify(o));
    const r = await reg({ role: 'teacher', track: 'sertifikat' }); assert.equal(r.status, 200); assert.equal(r.body.login, 'yangi.bola'); assert.equal(r.headers.get('set-cookie'), null);
    assert.equal((await reg({ name: 'yangi  bola' })).status, 409);
    assert.equal((await reg({ class: '2 guruh' })).body.login, 'yangi.bola2');

    // Telefon yozilsa, ustozga ko'rinadi
    assert.equal((await reg({ name: 'Telefonli Bola', phone: '90 123 45 67' })).status, 200); const fq = (await s.teacher('GET', '/api/admin/requests')).body.requests.at(-1);
    assert.deepEqual([fq.class, fq.phone], ['1-guruh', '+998901234567']); assert.equal((await s.teacher('POST', `/api/admin/requests/${fq.id}/approve`, { name: fq.name, class: '' })).status, 400); assert.equal((await s.teacher('DELETE', `/api/admin/requests/${fq.id}`)).status, 200);

    assert.equal((await g.login('yangi.bola', 'xato-parol')).status, 401);
    assert.equal((await g.login('yangi.bola', 'mening-parolim')).status, 403); assert.equal((await g('GET', '/api/catalog')).status, 401);
    assert.equal((await s.teacher('GET', '/api/admin/students')).body.students.length, 0);
    const imp = await s.addStudent('Yangi Bola 10-A'); assert.equal(imp.cred.login, 'yangi.bola3', "kutayotgan login band");

    const list = (await s.teacher('GET', '/api/admin/requests')).body.requests; assert.equal(list.length, 1, "yo'nalishni guruh belgilaydi, yuborilgan track emas");
    assert.ok(!('pass' in list[0])); assert.equal(list[0].class, '1-guruh'); assert.equal(list[0].same, '10-A');
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); const url = `/api/admin/requests/${list[0].id}`;
    const two = (await t2('GET', '/api/admin/requests')).body.requests; assert.deepEqual(two.map(q => [q.login, q.class]), [['yangi.bola2', '2-guruh']], '2-guruh sertifikat ustoziga boradi'); assert.equal((await s.teacher('DELETE', `/api/admin/requests/${two[0].id}`)).status, 404);
    for (const c of [g, imp]) for (const [m, u] of [['GET', '/api/admin/requests'], ['POST', url + '/approve'], ['DELETE', url]]) assert.ok([401, 403].includes((await c(m, u, m === 'POST' ? form() : undefined)).status));
    assert.equal((await t2('POST', url + '/approve', form())).status, 404); assert.equal((await t2('DELETE', url)).status, 404);

    assert.equal((await s.teacher('POST', url + '/approve', form({ class: '10-A' }))).status, 409, "ro'yxatda bor");
    assert.equal((await s.teacher('POST', url + '/approve', { name: 'Yangi Bolaxon', class: '8-B' })).status, 200);
    assert.equal((await s.teacher('POST', url + '/approve', form())).status, 404);
    const ok = await g.login('yangi.bola', 'mening-parolim'); assert.equal(ok.status, 200);
    assert.deepEqual([ok.body.user.name, ok.body.user.class, ok.body.user.role, ok.body.user.track], ['Yangi Bolaxon', '8-B', 'student', 'oddiy']);

    assert.equal((await t2('DELETE', `/api/admin/requests/${two[0].id}`)).status, 200);
    assert.equal((await s.client().login('yangi.bola2', 'mening-parolim')).status, 401);

    await reg({ name: 'Sinov Sertifikat', class: '2-guruh' });
    const q = (await t2('GET', '/api/admin/requests')).body.requests[0]; await t2('POST', `/api/admin/requests/${q.id}/approve`, q);
    const c = s.client(); assert.equal((await c.login(q.login, 'mening-parolim')).body.user.track, 'sertifikat'); assert.equal((await c('GET', '/api/profile')).body.sert.n, 0);
  } finally { await s.stop(); }
});

test("arizani operator ham tasdiqlaydi: faqat yuborilgan holicha, ustoz tarixida qoladi", async () => {
  const s = await start();
  try {
    const g = s.client(), op = s.client(), t2 = s.client(), reg = o => g('POST', '/api/register', form(o)), all = async () => (await op('GET', '/api/support/requests')).body.requests, url = id => `/api/support/requests/${id}/approve`;
    await op.login('support', 'support-parol-1'); await t2.login('ustoz.sertifikat', 'sert-parol-1'); const st = await s.addStudent('Eski Bola 1-guruh');
    await reg({ phone: '90 123 45 67' }); await reg({ name: 'Sertifikat Bola', class: '2-guruh' }); await reg({ name: 'Eski Bola' });
    const [one, two, old] = await all(); assert.deepEqual([one, two, old].map(q => [q.name, q.class, q.track, q.same]), [['Yangi Bola', '1-guruh', 'oddiy', null], ['Sertifikat Bola', '2-guruh', 'sertifikat', null], ['Eski Bola', '1-guruh', 'oddiy', '1-guruh']], 'ikkala ustozniki ham');
    const hash = s.app.db.prepare('SELECT pass FROM requests WHERE id=?').get(one.id).pass; assert.ok(!JSON.stringify(await all()).includes(hash) && !('pass' in one));

    // Operatorning yo'li boshqalarga, ustozniki operatorga yopiq. Rad etish yo'li operatorda yo'q
    for (const [c, code] of [[g, 401], [st, 403], [s.teacher, 403]]) { assert.equal((await c('GET', '/api/support/requests')).status, code); assert.equal((await c('POST', url(one.id), {})).status, code); }
    for (const [m, u] of [['GET', '/api/admin/requests'], ['POST', `/api/admin/requests/${one.id}/approve`], ['DELETE', `/api/admin/requests/${one.id}`]]) assert.equal((await op(m, u, m === 'POST' ? form() : undefined)).status, 403);
    assert.equal((await op('DELETE', '/api/support/requests/' + one.id)).status, 404); assert.equal((await op('POST', url(one.id), {}, { 'X-Biologiya': '' })).status, 403); assert.equal((await all()).length, 3);

    // Yuborilgan qo'shimcha ma'lumot e'tiborga olinmaydi
    const r = await op('POST', url(one.id), { name: 'Boshqa Odam', class: 'Maxfiy', login: 'ustoz2', role: 'teacher', track: 'sertifikat', pass: 'x' }); assert.equal(r.status, 200); assert.deepEqual(r.body, { name: 'Yangi Bola', login: 'yangi.bola' });
    const me = (await g.login('yangi.bola', 'mening-parolim')).body.user; assert.deepEqual([me.name, me.class, me.role, me.track], ['Yangi Bola', '1-guruh', 'student', 'oddiy']);
    const card = (await s.teacher('GET', `/api/admin/students/${me.id}/card`)).body; assert.equal(card.phone, '+998901234567'); assert.match(card.joined, /^\d{4}-\d\d-\d\d$/);
    assert.equal((await op('POST', url(two.id), {})).status, 200); assert.equal((await s.client().login(two.login, 'mening-parolim')).body.user.track, 'sertifikat');

    const same = await op('POST', url(old.id), {}); assert.equal(same.status, 409); assert.doesNotMatch(same.body.error, /rad etib/); assert.equal((await all()).length, 1, "ro'yxatda bori ariza bo'lib qoladi");
    const log = async t => (await t('GET', '/api/security')).body.actions.filter(a => /operator/.test(a.what)).map(a => a.detail); assert.deepEqual([await log(s.teacher), await log(t2)], [['Yangi Bola (1-guruh)'], ['Sertifikat Bola (2-guruh)']]);

    // Ikkalasi bir vaqtda bossa, hisob bitta ochiladi
    await reg({ name: 'Bir Vaqt' }); const q = (await all()).at(-1), both = await Promise.all([op('POST', url(q.id), {}), s.teacher('POST', `/api/admin/requests/${q.id}/approve`, { name: q.name, class: q.class })]);
    assert.deepEqual(both.map(x => x.status).sort(), [200, 404]); assert.equal(s.app.db.prepare("SELECT COUNT(*) AS n FROM users WHERE name='Bir Vaqt'").get().n, 1);
  } finally { await s.stop(); }
});

test("ro'yxatdan o'tish: ko'p ariza cheklanadi", async () => {
  const s = await start();
  try {
    const g = s.client(), name = i => 'Bola ' + String.fromCharCode(97 + i % 26, 97 + (i / 26 | 0)) + 'xon';
    const st = await Promise.all(Array.from({ length: 65 }, (_, i) => g('POST', '/api/register', form({ name: name(i) })).then(r => r.status)));
    assert.equal(st.filter(x => x === 200).length, 60); assert.equal(st.filter(x => x === 429).length, 5);
  } finally { await s.stop(); }
});
