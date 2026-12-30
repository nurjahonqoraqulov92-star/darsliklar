import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { start } from './helper.js';

const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(3000, 7)]);

test('video: yuklash, havola, dars, ruxsat', async () => {
  const s = await start({ limits: { video: 5000 } });
  try {
    const t = s.teacher, st = await s.addStudent(), up = b => t('POST', '/api/admin/upload?kind=video', b);
    for (const [m, u] of [['POST', '/api/admin/videos'], ['PUT', '/api/admin/videos/1'], ['DELETE', '/api/admin/videos/1']]) assert.equal((await st(m, u, {})).status, 403);
    assert.equal((await st('POST', '/api/admin/upload?kind=video', mp4)).status, 403);

    assert.equal((await up(Buffer.from('<html>video emas</html>'))).status, 400);
    assert.equal((await up(Buffer.from('%PDF-1.4 kitob'))).status, 400);
    assert.equal((await t('POST', '/api/admin/upload?kind=image', mp4)).status, 400);
    assert.equal((await up(Buffer.concat([mp4, mp4]))).status, 413);
    assert.deepEqual(readdirSync(path.join(s.dir, 'uploads')), [], 'rad etilgan fayl qolmaydi');

    const { url } = (await up(mp4)).body;
    const r = await t('POST', '/api/admin/videos', { title: 'Yurak', lesson_id: 20, grade: 5, url });
    assert.equal(r.status, 200);
    const v = (await st('GET', '/api/lessons/20')).body.videos[0];
    assert.equal(v.url, url); assert.equal(v.grade, 8, 'sinf darsdan olinadi');
    const part = await st('GET', url, undefined, { Range: 'bytes=0-9' });
    assert.equal(part.status, 206); assert.equal(part.headers.get('content-type'), 'video/mp4');
    assert.equal((await s.client()('GET', url)).status, 401);

    const id = 'dQw4w9WgXcQ', want = 'https://www.youtube.com/watch?v=' + id;
    for (const u of [`https://youtu.be/${id}?si=x`, `https://m.youtube.com/watch?t=5&v=${id}`, `https://youtube.com/shorts/${id}`]) {
      const n = (await t('POST', '/api/admin/videos', { title: 'YT', grade: 6, url: u })).body.id;
      assert.equal((await st('GET', '/api/catalog')).body.videos.find(x => x.id === n).url, want);
    }
    for (const u of ['javascript:alert(1)', 'https://youtube.com/@kanal', '/uploads/aa.mp4', '/uploads/../sayt.db', '']) assert.equal((await t('POST', '/api/admin/videos', { title: 'X', grade: 6, url: u })).status, 400, u);
    assert.equal((await t('POST', '/api/admin/videos', { title: 'X', lesson_id: 9999, url: want })).status, 400);

    await t('PUT', '/api/admin/videos/' + v.id, { title: 'Yangi nom', grade: 9, lesson_id: null });
    assert.equal((await st('GET', '/api/lessons/20')).body.videos.length, 0);
    const moved = (await st('GET', '/api/catalog')).body.videos.find(x => x.id === v.id);
    assert.deepEqual([moved.title, moved.grade, moved.url], ['Yangi nom', 9, url]);

    await t('PUT', '/api/admin/videos/' + v.id, { title: 'Yurak', lesson_id: 20 });
    await t('DELETE', '/api/admin/lessons/20');
    assert.equal((await st('GET', '/api/catalog')).body.videos.find(x => x.id === v.id).grade, 8, "dars o'chsa ham video qoladi");
    await t('DELETE', '/api/admin/videos/' + v.id);
    assert.ok(!existsSync(path.join(s.dir, url)), "fayl ham o'chadi");

    writeFileSync(path.join(s.dir, 'uploads', 'chala.tmp'), 'x');
    await s.stop(true);
    const again = await start({ dataDir: s.dir });
    assert.ok(!existsSync(path.join(s.dir, 'uploads', 'chala.tmp')));
    s.stop = again.stop;
  } finally { await s.stop(); }
});
