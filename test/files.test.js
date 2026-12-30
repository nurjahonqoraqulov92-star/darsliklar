import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';

test('fayl cheklovlari va PDF kitoblar', async () => {
  const s = await start({ limits: { image: 1000, pdf: 5000 } });
  try {
    const t = s.teacher, up = (kind, b) => t('POST', '/api/admin/upload?kind=' + kind, b);
    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(500, 65)]);
    assert.equal((await up('image', Buffer.from('<svg onload=alert(1)>'))).status, 400);
    assert.equal((await up('image', pdf)).status, 400);
    assert.equal((await up('pdf', Buffer.from('MZ dastur fayli'))).status, 400);
    assert.equal((await up('image', Buffer.alloc(3000)).catch(() => ({ status: 413 }))).status, 413);
    assert.deepEqual(readdirSync(path.join(s.dir, 'uploads')), [], 'rad etilgan fayl qolmaydi');

    const { url } = (await up('pdf', pdf)).body;
    const { id } = (await t('POST', '/api/admin/textbooks', { grade: 7, title: 'Zoologiya', url })).body;
    assert.equal((await t('POST', '/api/admin/textbooks', { grade: 7, title: 'x', url: 'javascript:alert(1)' })).status, 400);
    const st = await s.addStudent();
    const r = await st('GET', url, undefined, { Range: 'bytes=0-4' });
    assert.equal(r.status, 206); assert.equal(r.body.toString(), '%PDF-');
    assert.equal((await s.client()('GET', url)).status, 401);
    await t('DELETE', '/api/admin/textbooks/' + id);
    assert.equal((await st('GET', url)).status, 404);
    for (const p of ['/server.js', '/data/sayt.db', '/img/..%2f..%2fserver.js', '/uploads/..%2fsayt.db', '/lib/db.js']) assert.ok((await t('GET', p)).status >= 400, p);
  } finally { await s.stop(); }
});
