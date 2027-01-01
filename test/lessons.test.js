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

test("slaydli mavzu: tartibi, muqovasi, fayllari va xato slaydlar", async () => {
  const s = await start();
  try {
    const st = await s.addStudent(), t = s.teacher, up = async () => (await t('POST', '/api/admin/upload?kind=image', PNG)).body.url, [a, b] = [await up(), await up()], has = u => existsSync(path.join(s.dir, 'uploads', path.basename(u)));
    const doc = { grade: 6, ord: 7, title: 'Ildiz', slides: [{ src: '', title: 'Reja', text: '- bir\n- ikki' }, { src: a }, { src: b, title: 'Kesma', text: '' }] }, make = o => t('POST', '/api/admin/lessons', { ...doc, ...o });
    for (const slides of [[{}], [{ src: 'https://x.uz/a.png' }], [{ src: '/uploads/../sayt.db' }], [{ title: 'x'.repeat(201) }], [{ text: 'x'.repeat(3001) }], 'x', Array(101).fill({ title: 'x' })]) assert.equal((await make({ slides })).status, 400);
    const { id } = (await make()).body, l = (await st('GET', '/api/lessons/' + id)).body; assert.deepEqual(l.slides, [{ src: '', title: 'Reja', text: '- bir\n- ikki' }, { src: a, title: '', text: '' }, { src: b, title: 'Kesma', text: '' }]);
    const card = (await st('GET', '/api/catalog')).body.lessons.find(x => x.id === id); assert.deepEqual([card.slides, card.cover], [3, a], 'muqova birinchi rasmli slayd');
    // Slayd olib tashlansa, fayli ham ketadi; boshqa mavzu ishlatsa, qoladi
    const twin = (await make({ title: 'Nusxa', slides: [{ src: b }] })).body.id; assert.equal((await t('PUT', '/api/admin/lessons/' + id, { ...l, slides: [l.slides[0]] })).status, 200); assert.ok(!has(a)); assert.ok(has(b)); await t('DELETE', '/api/admin/lessons/' + twin); assert.ok(!has(b));
    assert.deepEqual((await t('GET', '/api/admin/lessons/1')).body.slides, [], 'tayyor mavzularda slayd yo\'q');
  } finally { await s.stop(); }
});

test("bo'limlar: ustoz ochadi, nomlaydi, bo'shini o'chiradi", async () => {
  let s = await start();
  try {
    const st = await s.addStudent(), t = s.teacher, names = async () => (await st('GET', '/api/sections')).body.sections.map(x => x.name); assert.equal((await names()).length, 7);
    for (const o of [{}, { name: '', look: 5 }, { name: 'Yangi', look: 4 }, { name: 'Yangi' }, { name: 'x'.repeat(61), look: 5 }]) assert.equal((await t('POST', '/api/admin/sections', o)).status, 400); assert.equal((await t('POST', '/api/admin/sections', { name: 'botanika', look: 6 })).status, 409);
    const { id } = (await t('POST', '/api/admin/sections', { name: 'Mikrobiologiya', look: 9 })).body; assert.ok(id > 11); assert.deepEqual((await st('GET', '/api/catalog')).body.sections.at(-1), { id, name: 'Mikrobiologiya', look: 9 });
    const lesson = (await t('POST', '/api/admin/lessons', { grade: id, title: 'Mikoplazma', body: 'x' })).body.id; assert.equal((await t('DELETE', '/api/admin/sections/' + id)).status, 409); assert.match((await st('POST', '/api/chat', { text: 'mikoplazma nima' })).body.messages.at(-1).text, /«Mikoplazma» \(Mikrobiologiya\)/);
    // Videosi bilan boshqa bo'limga ko'chgan mavzu eski bo'limni ushlab turmaydi
    const v = (await t('POST', '/api/admin/videos', { lesson_id: lesson, title: 'V', url: 'https://youtu.be/dQw4w9WgXcQ' })).body.id, l = (await t('GET', '/api/admin/lessons/' + lesson)).body; await t('PUT', '/api/admin/lessons/' + lesson, { ...l, grade: 6 });
    assert.equal((await t('DELETE', '/api/admin/sections/' + id)).status, 200); await t('DELETE', '/api/admin/lessons/' + lesson); assert.equal((await st('GET', '/api/catalog')).body.videos.find(x => x.id === v).grade, 6);
    assert.equal((await t('PUT', '/api/admin/sections/6', { name: "O'simliklar", look: 6 })).status, 200); assert.equal((await t('PUT', '/api/admin/sections/99', { name: 'Yoq', look: 6 })).status, 404); assert.equal((await t('POST', '/api/admin/lessons', { grade: id, title: 'x' })).status, 400);
    await s.stop(true); s = await start({ dataDir: s.dir }); assert.ok((await s.teacher('GET', '/api/sections')).body.sections.some(x => x.name === "O'simliklar"), 'qayta ishga tushganda ham turadi');
  } finally { await s.stop(); }
});
