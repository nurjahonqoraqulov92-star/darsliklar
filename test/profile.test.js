import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';

const png = n => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40, n)]);

test('profil: rasm, natija, ustoz ko\'rishi va ruxsat', async () => {
  const s = await start();
  try {
    const files = () => readdirSync(path.join(s.dir, 'uploads')).length;
    assert.equal((await s.client()('POST', '/api/avatar', png(1))).status, 401);
    const st = await s.addStudent('Aliyev Vali 8-A'), other = await s.addStudent('Boshqa Bola 8-A');
    assert.equal((await st('POST', '/api/avatar', Buffer.from('<svg onload=1>'))).status, 400);
    const a = (await st('POST', '/api/avatar', png(1))).body.url;
    assert.equal((await st('GET', '/api/me')).body.user.avatar, a);
    const b = (await st('POST', '/api/avatar', png(2))).body.url;
    assert.equal(files(), 1, "eski rasm o'chadi"); assert.equal((await st('GET', b)).status, 200);

    const l = (await st('GET', '/api/lessons/20')).body;
    await st('POST', '/api/lessons/20/quiz', { answers: Object.fromEntries(l.questions.map(q => [q.id, 0])) });
    const p = (await st('GET', '/api/profile')).body;
    assert.deepEqual(p.grades.find(g => g.grade === 8), { grade: 8, total: 6, done: 1 }); assert.equal(p.recent.length, 1); assert.equal(p.average, p.recent[0].best); assert.equal(p.sert, null);

    const list = (await s.teacher('GET', '/api/admin/students')).body.students, me = list.find(x => x.name === 'Aliyev Vali');
    assert.deepEqual([me.avatar, me.done, list.find(x => x !== me).done], [b, 1, 0]);
    const seen = (await s.teacher('GET', '/api/admin/students/' + me.id)).body;
    assert.equal(seen.average, p.average); assert.ok(!('pass' in seen));
    assert.equal((await other('GET', '/api/admin/students/' + me.id)).status, 403);
    assert.equal((await other('DELETE', `/api/admin/students/${me.id}/avatar`)).status, 403);
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1');
    assert.equal((await t2('GET', '/api/admin/students/' + me.id)).status, 404);
    assert.equal((await t2('GET', '/api/profile')).body.students, 0);
    await s.teacher('PUT', `/api/admin/students/${me.id}/track`, {});
    assert.deepEqual((({ n, exams, best }) => ({ n, exams, best }))((await st('GET', '/api/profile')).body.sert), { n: 0, exams: 0, best: null });

    await t2('DELETE', `/api/admin/students/${me.id}/avatar`); assert.equal(files(), 0);
    await st('POST', '/api/avatar', png(3)); await st('DELETE', '/api/avatar'); assert.equal(files(), 0);
    await st('POST', '/api/avatar', png(4)); await t2('DELETE', '/api/admin/students/' + me.id); assert.equal(files(), 0, "o'quvchi bilan rasmi ham o'chadi");
  } finally { await s.stop(); }
});
