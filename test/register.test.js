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

test("ro'yxatdan o'tish: ko'p ariza cheklanadi", async () => {
  const s = await start();
  try {
    const g = s.client(), name = i => 'Bola ' + String.fromCharCode(97 + i % 26, 97 + (i / 26 | 0)) + 'xon';
    const st = await Promise.all(Array.from({ length: 65 }, (_, i) => g('POST', '/api/register', form({ name: name(i) })).then(r => r.status)));
    assert.equal(st.filter(x => x === 200).length, 60); assert.equal(st.filter(x => x === 429).length, 5);
  } finally { await s.stop(); }
});
