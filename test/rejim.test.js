import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { start } from './helper.js';

const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const plain = f => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("[^"]*"\)/g, 'none');
/** [selektor, qoida] juftliklari, @media ichidagilari bilan. */
const rules = css => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);

/** Selektorlar ro'yxatini bo'ladi, qavs ichidagi vergulga tegmaydi. */
function parts(s) { const out = ['']; let deep = 0; for (const c of s) { if (c === '(') deep++; if (c === ')') deep--; if (c === ',' && !deep) out.push(''); else out[out.length - 1] += c; } return out.map(x => x.trim()); }

/** rejim.js ni soxta brauzerda ishga tushiradi. saved: eslab qolingan tanlov, os: qurilma tungi rejimdami. */
function open({ saved = null, os = false, closed = false } = {}) {
  const classes = new Set(), on = {}, media = { matches: os }, store = { rejim: saved }, meta = {}; let events = 0;
  const box = {
    document: { documentElement: { classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, v) => v ? classes.add(c) : classes.delete(c) }, offsetWidth: 0 }, querySelector: () => ({ setAttribute: (k, v) => { meta[k] = v; } }) },
    matchMedia: () => Object.assign(media, { addEventListener: (_, f) => { on.os = f; } }), addEventListener: (k, f) => { on[k] = f; }, Event: class {}, dispatchEvent: () => { events++; },
    localStorage: { getItem: k => { if (closed) throw new Error('yopiq'); return store[k] ?? null; }, setItem: (k, v) => { if (closed) throw new Error('yopiq'); store[k] = v; }, removeItem: k => { if (closed) throw new Error('yopiq'); delete store[k]; } },
  };
  vm.runInNewContext(read('rejim.js'), box);
  return { rejim: box.rejim, store, meta, night: () => classes.has('tun'), left: () => classes.has('almash'), events: () => events, os: v => { media.matches = v; on.os(); }, other: v => { store.rejim = v; on.storage({ key: 'rejim' }); } };
}

test("tungi rejim: qurilmaga ergashadi, tanlov eslab qolinadi, avtomatikka qaytadi", () => {
  assert.equal(open().night(), false); const p = open({ os: true }); assert.equal(p.night(), true, "tanlanmagan bo'lsa, telefon sozlamasi"); assert.equal(p.rejim.choice, '');
  p.os(false); assert.equal(p.night(), false, 'telefon rejimi almashsa, sayt ham almashadi');
  p.rejim.set('tun'); assert.equal(p.night(), true); assert.equal(p.store.rejim, 'tun'); assert.equal(p.meta.content, '#17212e'); p.os(true); p.os(false); assert.equal(p.night(), true, "o'zi tanlagani ustun");
  p.rejim.set(''); assert.equal(p.night(), false); assert.ok(!('rejim' in p.store)); assert.equal(p.meta.content, '#ffffff'); assert.equal(p.left(), false, "harakatlarni to'xtatadigan klass qolib ketmaydi"); assert.ok(p.events() >= 4);
  assert.equal(open({ saved: 'kun', os: true }).night(), false); assert.equal(open({ saved: 'tun' }).night(), true); assert.equal(open({ saved: '<b>', os: false }).rejim.choice, '');
  const q = open(); q.other('tun'); assert.equal(q.night(), true, 'boshqa oynada almashtirilsa');
  const c = open({ closed: true }); c.rejim.set('tun'); assert.equal(c.night(), true, "brauzer xotirasi yopiq bo'lsa ham ishlaydi");
});

test('tungi rejim fayllari ochiladi, oq chaqnamaydi, chop etishga tushmaydi', async () => {
  const s = await start();
  try { for (const [p, type] of [['/rejim.js', /javascript/], ['/tun.css', /css/]]) { const r = await s.client()('GET', p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type'), type); } } finally { await s.stop(); }
  const html = read('index.html'), at = x => { const i = html.indexOf(x); assert.ok(i > 0, x); return i; };
  assert.ok(at('<script src="/rejim.js"></script>') < at('<link rel="stylesheet"'), 'skript ranglardan oldin va kutib ishlaydi, aks holda tunda oq chaqnaydi');
  assert.ok(at('/winter.css') < at('<link rel="stylesheet" href="/tun.css" media="screen">'), "tungi ranglar hammasining ustidan tushadi, qog'ozga esa kunduzgisi chiqadi");
});

test("tun.css faqat .tun ichida ishlaydi", () => {
  const all = rules(plain('tun.css')).flatMap(([s]) => parts(s)); assert.ok(all.length > 30);
  for (const s of all) assert.match(s, /^\.tun(?![\w-])/, s);
});

test("CSS dagi har bir o'zgaruvchi e'lon qilingan", () => {
  const dir = new URL('../public/', import.meta.url), files = readdirSync(dir).filter(f => /\.(css|js)$/.test(f)), text = files.map(read).join('\n');
  const known = new Set([...text.matchAll(/(--[\w-]+)['"]?\s*:/g)].map(m => m[1]).concat([...text.matchAll(/setProperty\('(--[\w-]+)'/g)].map(m => m[1])));
  // var(--x) ning zaxira qiymati bo'lmasa va x hech qayerda yozilmagan bo'lsa, rang jimgina yo'qoladi
  for (const f of files) for (const [, v] of read(f).matchAll(/var\((--[\w-]+)\)/g)) assert.ok(known.has(v), `${f}: ${v}`);
});

test("yozuvlar ikkala rejimda, hamma bo'lim rangida o'qiladi", () => {
  const vars = body => Object.fromEntries([...body.matchAll(/(--[\w-]+):([^;}]+)/g)].map(m => [m[1], m[2].trim()]));
  const pick = (css, ...sels) => Object.assign({}, ...rules(css).filter(([s]) => s.split(',').some(x => sels.includes(x.trim()))).map(([, b]) => vars(b)));
  const day = plain('style.css'), tun = plain('tun.css'), snow = plain('winter.css');
  const lum = c => { const h = c.slice(1), x = h.length < 6 ? [...h].map(a => a + a) : h.match(/../g), [r, g, b] = x.map(a => (a = parseInt(a, 16) / 255) <= .03928 ? a / 12.92 : ((a + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const pairs = [['ink', 'bg'], ['ink', 'card'], ['ink', 'mint'], ['ink', 'field'], ['soft', 'bg'], ['soft', 'card'], ['soft', 'idle'], ['soft-in', 'card'], ['soft-out', 'bg'], ['acc', 'bg'], ['acc', 'card'], ['acc-d', 'mint'], ['ok', 'ok-bg'], ['ok', 'card'], ['bad', 'bad-bg'], ['bad', 'card'], ['red', 'card'], ['amber', 'warn-bg'], ['warn', 'warn-bg'],
    ['#ffffff', 'green'], ['#ffffff', 'band'], ['#ffffff', 'green-d'], ['#ffffff', 'deep'], ['#ffffff', 'yes'], ['#ffffff', 'alert']];
  for (const night of [false, true]) for (const winter of [false, true]) for (const g of ['', 5, 6, 7, 8, 9, 10, 11, 's']) {
    const own = `[data-grade="${g}"]`, v = { ...pick(day, ':root', '[data-grade]'), ...(g ? pick(day, own) : {}), ...(winter ? pick(snow, '.winter') : {}), ...(night ? { ...pick(tun, '.tun', '.tun body'), ...(g ? pick(tun, '.tun ' + own) : {}), ...(winter ? pick(tun, '.tun .winter') : {}) } : {}) };
    const get = k => { let c = k[0] === '#' ? k : v['--' + k]; for (let i = 0; i < 5 && c?.startsWith('var('); i++) c = v[c.slice(4, -1)]; assert.match(c ?? '', /^#[0-9a-f]{3,6}$/i, `${k}: ${c}`); return c; };
    for (const [a, b] of pairs) { const r = ratio(get(a), get(b)); assert.ok(r >= 4.5, `${night ? 'tun' : 'kun'}${winter ? ', qish' : ''}, bo'lim ${g || '-'}: ${a} / ${b} = ${r.toFixed(2)}`); }
  }
});
