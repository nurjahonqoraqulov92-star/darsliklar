import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { start } from './helper.js';

const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');

test('fon fayllari ochiladi va sahifaga ulangan', async () => {
  const s = await start();
  try {
    for (const [p, type] of [['/fon.js', /javascript/], ['/fon.css', /css/]]) {
      const r = await s.client()('GET', p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type'), type);
    }
  } finally { await s.stop(); }
  const html = read('index.html');
  // Qishki ranglar fon.css dagi yozgi ranglar ustidan tushadi, shuning uchun tartib muhim
  assert.ok(html.indexOf('/style.css') < html.indexOf('/fon.css') && html.indexOf('/fon.css') < html.indexOf('/winter.css'));
  assert.match(read('app.js'), /document\.body\.prepend\(backdrop\(\)\)/);
});

test("fon bosishga xalaqit bermaydi, chop etishda chiqmaydi, qimirlamaydi", () => {
  const css = read('fon.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /#fon\{[^}]*z-index:-1[^}]*pointer-events:none/);
  assert.match(css, /@media print\{#fon\{display:none\}\}/);
  assert.doesNotMatch(css, /animation:/, 'fon qimirlamasin: telefon batareyasini yeydi');
  // Matn o'qilishi uchun rasm ustida parda turadi
  for (const [, v] of css.matchAll(/--veil:([\d.]+)/g)) assert.ok(+v >= .7, 'parda juda shaffof: matn rasmga aralashib ketadi');
  assert.match(css, /#fon::after\{[^}]*opacity:var\(--veil\)/);
});

test('manzara rasmlari bor, ochiladi va yengil', async () => {
  const used = new Set([...(read('fon.css') + read('winter.css')).matchAll(/url\((\/img\/[^)]+)\)/g)].map(m => m[1]));
  for (const n of ['bahor', 'qish', 'oqshom']) for (const k of ['', '-kichik']) assert.ok(used.has(`/img/fon-${n}${k}.webp`), n + k);
  const s = await start();
  try {
    for (const p of used) {
      // Kirmagan odamga ham ochiladi: kirish sahifasining foni shu yerda
      const r = await s.client()('GET', p); assert.equal(r.status, 200, p); assert.equal(r.headers.get('content-type'), 'image/webp');
      const kb = statSync(new URL('../public' + p, import.meta.url)).size / 1024;
      assert.ok(kb < (p.includes('-kichik') ? 200 : 700), `${p}: ${Math.round(kb)} KB, sekin internetda og'ir`);
    }
  } finally { await s.stop(); }
});
