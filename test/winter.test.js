import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { start } from './helper.js';
import { isWinter, winterOn } from '../public/winter.js';

test("qishki bezak 1-dekabrda yoqilib, 1-martda o'chadi", () => {
  const on = (y, m, d) => isWinter(new Date(y, m - 1, d, 12));
  for (const d of [[2026, 12, 1], [2026, 12, 31], [2027, 1, 1], [2027, 2, 28], [2028, 2, 29]]) assert.equal(on(...d), true, d.join('-'));
  for (const d of [[2026, 11, 30], [2027, 3, 1], [2028, 3, 1], [2027, 7, 15]]) assert.equal(on(...d), false, d.join('-'));
  assert.equal(winterOn(new Date(2027, 6, 1), '?qish=1'), true);
  assert.equal(winterOn(new Date(2027, 0, 1), '?qish=0'), false);
  assert.equal(winterOn(new Date(2027, 0, 1), '?qish=boshqa'), true);
});

test("qish tugagach winter.css hech narsaga ta'sir qilmaydi", () => {
  const css = readFileSync(new URL('../public/winter.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("[^"]*"\)/g, 'none').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '');
  const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(m => m[1].split(/,(?![^(]*\))/)).map(s => s.trim());
  assert.ok(selectors.length > 40);
  for (const s of selectors) assert.match(s, /^\.winter(?![\w])|^\.winter-scene/, s);
});

test('qishki fayllar ochiladi', async () => {
  const s = await start();
  try {
    // Biror sahifa fayli ruxsat ro'yxatidan tushib qolsa, butun sayt ochilmaydi
    const dir = new URL('../public/', import.meta.url), used = new Set(readdirSync(dir).filter(f => f.endsWith('.js')).flatMap(f => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/(?:from |import\()'\.?(\/[\w./-]+)'/g)].map(m => m[1])));
    assert.ok(used.has('/repetitor.js') && used.has('/vendor/qr.mjs')); for (const p of used) assert.equal((await s.client()('GET', p)).status, 200, p);
    for (const [p, type] of [['/winter.js', /javascript/], ['/winter.css', /css/]]) {
      const r = await s.client()('GET', p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type'), type);
    }
  } finally { await s.stop(); }
});
