import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';
import { isRight } from '../lib/tests.js';

const png = n => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40, n)]);
const Q = [{ t: 'y', n: 4, key: 0 }, { t: 'y', n: 4, key: 2 }, { t: 'y', n: 6, key: 5 }, { t: 'o', keys: ['mitoz'] }, { t: 'o', keys: ['122,4', '122.40 g'] }];
const HOUR = 36e5;

test('ochiq javob yozilishidagi mayda farqlar hisobga olinmaydi', () => {
  const o = (keys, a) => isRight({ t: 'o', keys }, a);
  for (const [k, a] of [['mitoz', ' Mitoz '], ['mitoz', 'митоз'], ['122,4', '122.4'], ["qon tomir", 'QON   TOMIR'], ["to'qima", 'to‘qima']]) assert.ok(o([k], a), a);
  for (const a of ['', '  ', 'meyoz', null, undefined, 0]) assert.ok(!o(['mitoz'], a)); assert.ok(o(['a', 'b'], 'B'));
});

test('test: vaqt, javob, topshirish, natija va ruxsatlar', async () => {
  const s = await start();
  try {
    const files = () => readdirSync(path.join(s.dir, 'uploads')).length, up = async n => ({ src: (await s.teacher('POST', '/api/admin/upload?kind=image', png(n))).body.url, w: 1000, h: 1400 });
    const a = await s.addStudent('Aliyev Vali 1-guruh'), b = await s.addStudent('Botirov Ali 1-guruh'), c = await s.addStudent('Chet Bola 9-B'), d = await s.addStudent('Dangasa Bola 1-guruh');
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); const op = s.client(); await op.login('support', 'support-parol-1');
    const now = Date.now(), pages = [await up(1), await up(2)], form = { title: 'Hujayra', pages, questions: Q, classes: ['1-guruh'], starts: now + HOUR, ends: now + 3 * HOUR };
    const make = o => s.teacher('POST', '/api/admin/tests', { ...form, ...o });
    for (const o of [{ title: '' }, { pages: [] }, { pages: [{ src: '/uploads/../sayt.db', w: 1, h: 1 }] }, { questions: [] }, { questions: [{ t: 'y', n: 4 }] }, { questions: [{ t: 'y', n: 4, key: 4 }] }, { questions: [{ t: 'o', keys: [' '] }] }, { questions: [null] }, { ends: now + HOUR }, { starts: now - 2 * HOUR, ends: now - HOUR }, { starts: 'x' }, { classes: [5] }]) assert.equal((await make(o)).status, 400, JSON.stringify(o));
    for (const x of [a, op, s.client()]) assert.ok([401, 403].includes((await x('POST', '/api/admin/tests', form)).status));
    const id = (await make()).body.id, url = '/api/tests/' + id, adm = '/api/admin/tests/' + id;
    const jump = (st, en) => s.app.db.prepare('UPDATE tests SET starts=?, ends=? WHERE id=?').run(st, en, id);

    // Boshlanmagan: sahifa ham, kalit ham yo'q
    let v = (await a('GET', url)).body; assert.equal(v.state, 'kutilmoqda'); assert.deepEqual(v.pages, []); assert.ok(!JSON.stringify(v).includes('key'));
    assert.equal((await a('POST', url + '/start', {})).status, 409); assert.equal((await c('GET', url)).status, 404); assert.equal((await c('GET', '/api/tests')).body.tests.length, 0);
    assert.equal((await t2('GET', adm)).status, 404); assert.equal((await t2('DELETE', adm)).status, 404); assert.equal((await t2('GET', '/api/admin/tests')).body.tests.length, 0);

    jump(now - HOUR, now + HOUR);
    v = (await a('GET', url)).body; assert.equal(v.state, 'ochiq'); assert.deepEqual(v.pages, [], 'boshlamaguncha sahifa yuborilmaydi');
    assert.equal((await a('PUT', url, { n: 1, answer: 0 })).status, 409); assert.equal((await a('GET', '/api/tests/open')).body.open.length, 1);
    v = (await a('POST', url + '/start', {})).body; assert.equal(v.pages.length, 2); assert.equal((await a('GET', v.pages[0].src)).status, 200); await b('POST', url + '/start', {});
    for (const x of [{ n: 0, answer: 0 }, { n: 6, answer: 0 }, { n: 1, answer: 4 }, { n: 1, answer: 'A' }, { n: '1', answer: 0 }, { n: 4, answer: 'x'.repeat(201) }]) assert.equal((await a('PUT', url, x)).status, 400, JSON.stringify(x));
    const put = async (who, ans) => { for (const [n, answer] of ans) assert.equal((await who('PUT', url, { n, answer })).status, 200); };
    await put(a, [[1, 1], [1, 0], [2, 3], [3, 5], [4, 'МИТОЗ'], [5, '122.4']]); await put(b, [[1, 0], [2, 2], [2, null], [4, 'meyoz']]);
    v = (await a('POST', url + '/submit', {})).body; assert.ok(v.submitted); assert.equal(v.result, undefined, 'natija vaqt tugagach'); assert.ok(!/"key|"ok/.test(JSON.stringify(v)));
    assert.equal((await a('PUT', url, { n: 2, answer: 2 })).status, 409, 'topshirgach qotadi'); assert.equal((await a('POST', url + '/submit', {})).status, 409);
    for (const u of [url, '/api/tests', '/api/tests/open', '/api/profile']) assert.ok(!/"key|"ok|"right/.test(JSON.stringify((await b('GET', u)).body)), u);

    let r = (await s.teacher('GET', adm)).body, st = n => r.people.find(p => p.name.startsWith(n)); assert.equal(r.people.length, 3); assert.deepEqual([st('Ali').state, st('Bot').state, st('Dan').state], ['topshirdi', 'ishlayapti', 'yoq']);
    assert.deepEqual(st('Ali').result, { right: 4, total: 5, wrong: [2], empty: [] });
    assert.equal((await s.teacher('PUT', adm, { ...form, questions: Q.slice(1) })).status, 409); assert.equal((await s.teacher('PUT', adm, { ...form, ends: now + 2 * HOUR })).status, 200);
    assert.equal((await s.teacher('GET', adm)).body.starts, now - HOUR, "boshlangan testning boshlanishi o'zgarmaydi");

    // Vaqt tugadi: topshirmagan o'quvchining javoblari ham hisoblanadi
    jump(now - 2 * HOUR, Date.now() - 1);
    assert.equal((await b('PUT', url, { n: 2, answer: 2 })).status, 409); assert.equal((await b('POST', url + '/submit', {})).status, 409); assert.equal((await d('POST', url + '/start', {})).status, 409);
    v = (await b('GET', url)).body; assert.deepEqual(v.result, { right: 1, total: 5, wrong: [4], empty: [2, 3, 5] }); assert.equal(v.questions[1].key, 2); assert.deepEqual(v.questions.map(q => q.ok), [true, false, false, false, false]);
    s.app.tests.tick(); await a('GET', '/api/tests'); assert.equal((await a('GET', '/api/chat/unread')).body.unread, 1, 'xabar bir marta keladi');
    let m = (await a('GET', '/api/chat')).body.messages; assert.equal(m.length, 1); assert.match(m[0].text, /qabul qilinmaydi[\s\S]*5 tadan 4 ta to'g'ri\. Xato: 2\./); assert.equal(m[0].links[0][0], '#/testlar/' + id);
    assert.match((await d('GET', '/api/chat')).body.messages[0].text, /qatnashmadingiz/); assert.equal((await c('GET', '/api/chat')).body.messages.length, 0); assert.match((await s.teacher('GET', '/api/chat')).body.messages[0].text, /3 o'quvchidan 2 tasi/);
    r = (await s.teacher('GET', adm)).body; assert.equal(st('Bot').state, 'vaqt');

    // Kalit tuzatildi: qayta hisob, faqat bali o'zgarganga xabar
    const fixed = Q.map((q, i) => i === 1 ? { ...q, key: 3 } : q); assert.equal((await s.teacher('PUT', adm, { title: 'Hujayra', questions: fixed, ends: Date.now() + HOUR })).status, 409);
    assert.equal((await s.teacher('PUT', adm, { title: 'Hujayra', questions: fixed })).status, 200); assert.equal((await a('GET', url)).body.result.right, 5);
    m = (await a('GET', '/api/chat')).body.messages; assert.match(m[1].text, /tuzatildi[\s\S]*5 tadan 5/); assert.equal((await b('GET', '/api/chat')).body.messages.length, 1);
    const p = (await a('GET', '/api/profile')).body.tests[0]; assert.deepEqual([p.title, p.right, p.total], ['Hujayra', 5, 5]);

    const aid = (await a('GET', '/api/me')).body.user.id; await s.teacher('DELETE', '/api/admin/students/' + aid); assert.equal((await s.teacher('GET', adm)).body.people.length, 2);
    assert.equal(files(), 2); assert.equal((await s.teacher('DELETE', adm)).status, 200); assert.equal(files(), 0); assert.equal(s.app.db.prepare('SELECT COUNT(*) AS n FROM test_works').get().n, 0);
  } finally { await s.stop(); }
});

test('40 o\'quvchi bir vaqtda ishlaydi, ustoz muddatidan oldin tugatadi', async () => {
  const s = await start();
  try {
    const src = (await s.teacher('POST', '/api/admin/upload?kind=image', png(1))).body.url, now = Date.now(), abc = 'abcdefghij';
    const added = (await s.teacher('POST', '/api/admin/students/import', { text: Array.from({ length: 40 }, (_, i) => `Bola ${abc[i / 10 | 0]}${abc[i % 10]}xon 8-A`).join('\n') })).body.added;
    const id = (await s.teacher('POST', '/api/admin/tests', { title: 'Katta', pages: [{ src, w: 10, h: 10 }], questions: Array.from({ length: 30 }, () => ({ t: 'y', n: 4, key: 1 })), classes: [], starts: now, ends: now + HOUR })).body.id, url = '/api/tests/' + id;
    await Promise.all(added.map(async (x, k) => { const c = s.client(); await c.login(x.login, x.password); await c('POST', url + '/start', {}); for (let i = 0; i < 30; i++) assert.equal((await c('PUT', url, { n: i + 1, answer: i < k % 31 ? 1 : 0 })).status, 200); if (k % 2) assert.equal((await c('POST', url + '/submit', {})).status, 200); }));
    assert.equal((await s.teacher('POST', `/api/admin/tests/${id}/finish`, {})).status, 200); assert.equal((await s.teacher('POST', `/api/admin/tests/${id}/finish`, {})).status, 409);
    const r = (await s.teacher('GET', '/api/admin/tests/' + id)).body; assert.equal(r.state, 'tugagan'); r.people.forEach((p, k) => assert.equal(p.result.right, k % 31, p.name)); assert.equal(r.people.filter(p => p.state === 'vaqt').length, 20);
  } finally { await s.stop(); }
});
