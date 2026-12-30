import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';
import { norm } from '../lib/sert.js';
import { BLOCKS } from '../content/sertifikat/bolimlar.mjs';
import { Y1, Y2 } from '../content/sertifikat/testlar.mjs';
import { O1, O2 } from '../content/sertifikat/masalalar.mjs';

const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(50)]);
const sertStart = async (opts = {}) => {
  const s = await start(opts), t = s.client();
  assert.equal((await t.login('ustoz.sertifikat', 'sert-parol-1')).status, 200);
  const add = async n => { const c = (await t('POST', '/api/admin/students/import', { text: n, class: '2-guruh' })).body.added[0]; const st = s.client(); await st.login(c.login, c.password); return st; };
  return { s, t, add };
};

test('sertifikat savollari spetsifikatsiyaga mos', () => {
  assert.equal(BLOCKS.reduce((a, b) => a + b.count, 0), 43);
  for (const b of BLOCKS.slice(0, 7)) { assert.ok(Y1[b.id].length >= b.count * 2, b.name); for (const q of Y1[b.id]) { assert.equal(q.length, 6, q[0]); assert.equal(new Set(q.slice(1, 5)).size, 4, q[0]); } }
  for (const q of Y2) { assert.equal(q.items.length, 3); for (const [, i] of q.items) assert.ok(q.options[i]); }
  for (let s = 1; s <= 5; s++) assert.ok(O1.some(q => q.sub === s));
  assert.ok(O1.every(q => !/NaN|undefined/.test(q.text + q.why + q.answers)));
  for (const q of O2) { assert.equal(q.bands.reduce((a, b) => a + b[1], 0), { 41: 30, 42: 35, 43: 10 }[q.slot]); assert.ok(!/NaN|undefined/.test(JSON.stringify(q))); }
  for (const [a, b] of [['122,4', '122.4 nm'], ['1536', '1 536 g'], ['37,5', '37.50 %'], ["so'z", 'So‘z ']]) assert.equal(norm(a), norm(b));
  assert.notEqual(norm('30'), norm('3'));
});

test("ikki profil bir-birining o'quvchisini ko'rmaydi", async () => {
  const { s, t, add } = await sertStart();
  try {
    const st = await add('Sert Bola'), odd = await s.addStudent('Oddiy Bola 8-A');
    const ids = async c => (await c('GET', '/api/admin/students')).body.students;
    const [mine, other] = [await ids(t), await ids(s.teacher)];
    assert.deepEqual([mine.map(x => x.name), other.map(x => x.name)], [['Sert Bola'], ['Oddiy Bola']]);
    assert.equal((await t('DELETE', '/api/admin/students/' + other[0].id)).status, 404);
    assert.equal((await t('POST', `/api/admin/students/${other[0].id}/reset`, {})).status, 404);
    assert.equal((await odd('GET', '/api/sert')).status, 403);
    assert.equal((await s.teacher('GET', '/api/admin/sert')).status, 403);
    for (const u of ['/api/admin/sert', '/api/admin/sert/questions']) assert.equal((await st('GET', u)).status, 403);
    assert.equal((await st('GET', '/api/sert')).status, 200);
    assert.equal((await s.teacher('PUT', `/api/admin/students/${other[0].id}/track`, {})).body.track, 'sertifikat');
    assert.equal((await odd('GET', '/api/sert')).status, 200);
    assert.equal((await ids(t)).length, 2);
  } finally { await s.stop(); }
});

test("mashq va sinov imtihoni to'liq yo'li", async () => {
  const { s, t, add } = await sertStart();
  try {
    const st = await add('Sert Bola'), begona = await add('Begona Bola');
    const pr = (await st('POST', '/api/sert/practice', { block: 2 })).body.items;
    assert.equal(pr.length, 10); assert.ok(!/"(correct|why|answers)"/.test(JSON.stringify(pr)), 'javob oldindan bormaydi');
    const c = (await st('POST', '/api/sert/check', { qid: pr[0].qid, part: 0, answer: 0 })).body;
    assert.equal(c.ok, c.correct === 0); assert.ok(c.why);

    const id = (await st('POST', '/api/sert/exams', {})).body.id;
    assert.equal((await st('POST', '/api/sert/exams', {})).body.id, id, 'ikkinchi imtihon ochilmaydi');
    assert.equal((await begona('GET', '/api/sert/exams/' + id)).status, 404);
    assert.equal((await st('POST', '/api/sert/check', { qid: pr[0].qid, answer: 0 })).status, 409);
    const e = (await st('GET', '/api/sert/exams/' + id)).body;
    assert.deepEqual(e.items.map(q => q.n), Array.from({ length: 40 }, (_, i) => i + 1));
    assert.deepEqual(BLOCKS.slice(0, 7).map(b => e.items.filter(q => q.block === b.id).length), [1, 10, 1, 7, 4, 5, 4]);
    assert.deepEqual([33, 36].map(n => e.items[n - 1].type), ['y2', 'o1']);
    assert.ok(!/"(correct|why|answers|solution)":[^{]/.test(JSON.stringify(e.items)));
    const full = JSON.parse(s.app.db.prepare('SELECT items FROM sert_exams WHERE id=?').get(id).items);
    const save = (n, answer, stage = 1) => st('PUT', '/api/sert/exams/' + id, { n, answer, stage });
    for (const q of full.filter(q => q.stage === 1 && q.n > 5)) assert.equal((await save(q.n, q.type === 'o1' ? q.answers[0].replace(',', '.') : q.correct)).status, 200);
    await save(1, (full[0].correct + 1) % 4);
    assert.equal((await save(41, { text: 'x' })).status, 400);
    assert.equal((await st('POST', '/api/sert/upload', png)).status, 409);

    let v = (await st('POST', `/api/sert/exams/${id}/next`, { from: '1' })).body;
    assert.deepEqual([v.state, v.score, v.total, v.items.length], ['tanaffus', 35, 40, 0]);
    assert.equal((await save(1, 0)).status, 409);
    v = (await st('POST', `/api/sert/exams/${id}/next`, { from: '1' })).body; assert.equal(v.state, 'tanaffus', 'ikki marta bosish xavfsiz');
    v = (await st('POST', `/api/sert/exams/${id}/next`, { from: 'tanaffus' })).body;
    assert.deepEqual(v.items.map(q => q.n), [41, 42, 43]); assert.ok(!JSON.stringify(v).includes('"solution"'));
    const url = (await st('POST', '/api/sert/upload', png)).body.url; assert.ok(url);
    assert.equal((await save(41, { text: 'Yechim', photos: [url] }, 2)).status, 200);
    assert.equal((await save(42, { photos: ['/uploads/../sayt.db'] }, 2)).status, 400);
    v = (await st('POST', `/api/sert/exams/${id}/next`, { from: '2' })).body;
    assert.equal(v.state, 'tugadi'); assert.equal(v.waiting, true); assert.ok(v.items.find(q => q.n === 41).bands[0].solution);

    const ex = (await t('GET', '/api/admin/sert/exams/' + id)).body, w = ex.items.filter(q => q.stage === 2);
    const grades = Object.fromEntries(w.map(q => [q.n, q.bands.map(b => b.max)]));
    assert.equal((await t('PUT', '/api/admin/sert/exams/' + id, { grades: { ...grades, 43: [99, 0, 0] } })).status, 400);
    assert.equal((await t('PUT', '/api/admin/sert/exams/' + id, { grades, note: 'Barakalla' })).body.written, 75);
    v = (await st('GET', '/api/sert/exams/' + id)).body; assert.deepEqual([v.written, v.note, v.waiting], [75, 'Barakalla', false]);
    const me = (await t('GET', '/api/admin/sert')).body.students.find(x => x.name === 'Sert Bola'); assert.ok(me.stat[2].n >= 7);

    await t('DELETE', '/api/admin/students/' + me.id);
    assert.ok(!existsSync(path.join(s.dir, url)), "yozma ish rasmi ham o'chadi");
  } finally { await s.stop(); }
});

test('vaqt tugasa, qism server tomonda yopiladi', async () => {
  const { s, add } = await sertStart();
  try {
    const st = await add('Sert Bola'), id = (await st('POST', '/api/sert/exams', {})).body.id, late = () => s.app.db.prepare('UPDATE sert_exams SET ends=? WHERE id=?').run(Date.now() - 60e3, id);
    late();
    assert.equal((await st('PUT', '/api/sert/exams/' + id, { n: 1, answer: 0, stage: 1 })).status, 409);
    assert.equal((await st('GET', '/api/sert')).body.current.state, 'tanaffus');
    await st('POST', `/api/sert/exams/${id}/next`, { from: 'tanaffus' }); late();
    const v = (await st('GET', '/api/sert/exams/' + id)).body;
    assert.deepEqual([v.state, v.written, v.waiting], ['tugadi', 0, false]);
  } finally { await s.stop(); }
});

test('sertifikat savollarini ustoz boshqaradi', async () => {
  const { s, t } = await sertStart();
  try {
    const U = '/api/admin/sert/questions', post = q => t('POST', U, q);
    const y1 = { block: 3, text: 'Savol?', options: ['a', 'b', 'c', 'd'], correct: 2, why: 'izoh' };
    const id = (await post(y1)).body.id; assert.ok(id);
    assert.equal((await t('PUT', `${U}/${id}`, { ...y1, text: 'Yangi?' })).status, 200);
    assert.equal((await t('GET', U)).body.questions.find(q => q.id === id).text, 'Yangi?');
    for (const q of [{ ...y1, correct: 9 }, { ...y1, block: 44 }, { block: 8, text: 'x', options: ['a', 'b'], items: [['1', 0]] }, { block: 9, type: 'o1', sub: 1, text: 'x', answers: [] }, { block: 9, type: 'o2', sub: 1, slot: 43, text: 'x', bands: [{ kind: 'M', max: 9, text: 'a', solution: 'b' }] }]) assert.ok((await post(q)).status >= 400, JSON.stringify(q));
    assert.equal((await post({ block: 9, type: 'o2', sub: 1, slot: 43, text: 'x', bands: [{ kind: 'M', max: 5, text: 'a', solution: 'b' }, { kind: 'A', max: 5, text: 'a', solution: 'b' }] })).status, 200);
    assert.equal((await t('DELETE', `${U}/${id}`)).status, 200);
    assert.equal((await t('PUT', '/api/admin/sert/blocks/1', { body: '## Yangi' })).status, 200);
    assert.equal((await t('GET', '/api/sert/blocks/1')).body.body, '## Yangi');
  } finally { await s.stop(); }
});
