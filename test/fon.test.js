import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test("fon bosishga xalaqit bermaydi, chop etishda chiqmaydi, animatsiyasi faqat keng ekranda", () => {
  const css = read('fon.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /#fon\{[^}]*z-index:-1[^}]*pointer-events:none/);
  assert.match(css, /@media print\{#fon\{display:none\}\}/);
  const wide = css.match(/@media\(min-width:1340px\)\{\n(?:#fon[^\n]*\n)*\}/g).join('');
  assert.equal((css.match(/animation:/g) ?? []).length, (wide.match(/animation:/g) ?? []).length, 'telefonda fon qimirlamasin: batareyani yeydi');
});
