import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]);

test('test: javob oldindan yuborilmaydi, ball serverda hisoblanadi', async () => {
  const s = await start();
  try {
    const st = await s.addStudent(), id = 1;
    const open = (await st('GET', '/api/lessons/' + id)).body;
    assert.ok(open.questions.every(q => !('correct' in q)));
    const full = (await s.teacher('GET', '/api/admin/lessons/' + id)).body;
    const answers = Object.fromEntries(full.questions.map(q => [q.id, q.correct]));
    const last = full.questions.at(-1); answers[last.id] = (last.correct + 1) % last.options.length;
    const r = (await st('POST', `/api/lessons/${id}/quiz`, { answers })).body;
    assert.deepEqual([r.score, r.total], [4, 5]);
    await st('POST', `/api/lessons/${id}/quiz`, { answers: {} });
    const [row] = (await s.teacher('GET', '/api/admin/results')).body.results;
    assert.deepEqual([row.name, row.best, row.tries], ['Aliyev Vali', 80, 2]);
    assert.equal((await st('GET', '/api/catalog')).body.lessons.find(l => l.id === id).best, 80);
    assert.equal((await st('POST', `/api/lessons/${id}/quiz`, { answers: { 999999: 0 } })).status, 409);
  } finally { await s.stop(); }
});

test("dars va rasm: qo'shish, tahrirlash, o'chirish, o'yin", async () => {
  const s = await start();
  try {
    const st = await s.addStudent(), t = s.teacher;
    const { url } = (await t('POST', '/api/admin/upload?kind=image', PNG)).body;
    const spots = ['A', 'B', 'C'].map((label, i) => ({ x: 10 + i * 30, y: 50, label, info: '' }));
    const doc = { grade: 8, ord: 9, title: 'Yangi', body: '<b>x</b>', images: [{ src: url, hotspots: spots }], questions: [{ text: '?', options: ['1', '2'], correct: 1 }] };
    const { id } = (await t('POST', '/api/admin/lessons', doc)).body;
    const l = (await t('GET', '/api/admin/lessons/' + id)).body, imageId = l.images[0].id;

    const g = (await st('POST', '/api/game/start', { imageId })).body;
    const picks = { [g.spots[0].id]: g.spots[0].id, [g.spots[1].id]: g.spots[1].id, [g.spots[2].id]: g.spots[0].id };
    const f = (await st('POST', '/api/game/finish', { token: g.token, picks })).body;
    assert.equal(f.right, 2); assert.ok(f.score >= 200 && f.score <= 280);
    assert.equal((await st('POST', '/api/game/finish', { token: g.token, picks })).status, 400, 'ikki marta topshirib bo\'lmaydi');
    assert.equal(f.leaders[0].name, 'Aliyev Vali');

    l.title = 'Yangilandi';
    assert.equal((await t('PUT', '/api/admin/lessons/' + id, l)).status, 200);
    assert.equal((await t('GET', '/api/admin/lessons/' + id)).body.images[0].id, imageId);
    assert.equal((await st('GET', '/api/game')).body.leaders.length, 1, 'tahrirdan keyin ball saqlanadi');

    for (const bad of [{ ...doc, title: '' }, { ...doc, grade: 4 }, { ...doc, images: [{ src: 'https://x.uz/a.png' }] }, { ...doc, images: [{ src: '/uploads/../sayt.db' }] }, { ...doc, questions: [{ text: '?', options: ['1', '2'], correct: 5 }] }])
      assert.equal((await t('POST', '/api/admin/lessons', bad)).status, 400);

    const file = path.join(s.dir, 'uploads', path.basename(url));
    assert.ok(existsSync(file));
    await t('DELETE', '/api/admin/lessons/' + id);
    assert.ok(!existsSync(file), "keraksiz rasm fayli ham o'chadi");
  } finally { await s.stop(); }
});

test("saqlangan ma'lumot qayta ishga tushganda qoladi", async () => {
  const a = await start();
  await a.addStudent(); await a.teacher('DELETE', '/api/admin/lessons/1'); await a.stop(true);
  const b = await start({ dataDir: a.dir });
  try {
    assert.equal((await b.teacher('GET', '/api/admin/students')).body.students.length, 1);
    assert.equal((await b.teacher('GET', '/api/lessons/1')).status, 404, "o'chirilgan dars qayta paydo bo'lmaydi");
  } finally { await b.stop(); }
});
