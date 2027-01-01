import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';
import { DatabaseSync } from 'node:sqlite';

const PIC = readFileSync(path.join(import.meta.dirname, 'chek-namuna.png'));
const run = (dir, ...a) => { try { return [0, execFileSync(process.execPath, [path.join(import.meta.dirname, '..', 'scripts', 'oquvchilar.js'), ...a], { env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })]; } catch (e) { return [e.status, e.stdout]; } };

test("o'quvchilarni birdaniga o'chirish: avval zaxira, faqat aytilgan son, ustoz va ariza qoladi", async () => {
  const s = await start(), a = await s.addStudent('Aliyev Vali 1-guruh'); await s.addStudent('Karimova Nodira 1-guruh');
  const { body: file } = await a('POST', '/api/homework/upload', PIC); assert.match(file.url, /^\/uploads\//);
  const pic = (await s.teacher('POST', '/api/admin/upload?kind=image', PIC)).body.url;
  const lesson = (await s.teacher('GET', '/api/catalog')).body.lessons[0].id, { questions } = (await a('GET', '/api/lessons/' + lesson)).body;
  assert.equal((await a('POST', `/api/lessons/${lesson}/quiz`, { answers: Object.fromEntries(questions.map(q => [q.id, 0])) })).status, 200);
  assert.equal((await s.client()('POST', '/api/register', { name: 'Yangi Bola', class: '1-guruh', password: 'yurak-tomir-7' })).status, 200);
  await s.stop(true);
  try {
    const [c1, out] = run(s.dir, 'sanash'); assert.equal(c1, 0); assert.match(out, /2 ta o'quvchi/); assert.match(out, /results 1/); assert.doesNotMatch(out, /Aliyev|Nodira/);
    for (const wrong of [['ochir'], ['ochir', '3'], ['ochir', '0'], ['hammasi']]) assert.equal(run(s.dir, ...wrong)[0], 1);
    assert.ok(!readdirSync(s.dir).some(f => f.startsWith('zaxira')), "noto'g'ri sonda hech narsa qilinmaydi");
    const [c2, done] = run(s.dir, 'ochir', '2'); assert.equal(c2, 0, done); assert.match(done, /2 ta o'quvchi o'chirildi, 1 ta fayli/);
    const save = path.join(s.dir, readdirSync(s.dir).find(f => f.startsWith('zaxira'))), old = new DatabaseSync(path.join(save, 'sayt.db'), { readOnly: true });
    assert.equal(old.prepare("SELECT COUNT(*) AS n FROM users WHERE role='student'").get().n, 2); old.close();
    assert.ok(existsSync(path.join(save, file.url)) && !existsSync(path.join(s.dir, file.url)) && existsSync(path.join(s.dir, pic)));
    const again = await start({ dataDir: s.dir });
    try {
      const { body } = await again.teacher('GET', '/api/admin/students'); assert.equal(body.students.length, 0);
      assert.equal((await again.client().login(a.cred.login, a.cred.password)).status, 401);
      const [r] = (await again.teacher('GET', '/api/admin/requests')).body.requests; assert.equal(r.name, 'Yangi Bola');
      assert.equal((await again.teacher('POST', `/api/admin/requests/${r.id}/approve`, { name: r.name, class: r.class })).status, 200);
      // O'chirilgan o'quvchi o'sha ism bilan qaytadan ro'yxatdan o'ta oladi
      assert.equal((await again.client()('POST', '/api/register', { name: 'Aliyev Vali', class: '1-guruh', password: 'yurak-tomir-8' })).status, 200);
    } finally { await again.stop(true); }
  } finally { rmSync(s.dir, { recursive: true, force: true }); }
});
