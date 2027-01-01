import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helper.js';
import { dayOf, addDays, cleanPhone } from '../lib/repetitor.js';
import { cleanGroup } from '../lib/auth.js';

const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]), pdf = Buffer.from('%PDF-1.4\n' + 'x'.repeat(60));
const today = () => dayOf(), month = () => today().slice(0, 7);
const ok = r => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const no = (r, status = 400) => assert.equal(r.status, status, JSON.stringify(r.body));
async function setup(names = ['Aliyev Vali', 'Karimova Nodira', 'Toshev Jasur']) {
  const s = await start(), t = s.teacher; ok(await t('POST', '/api/admin/groups', { name: '1 guruh' })); const g = ok(await t('GET', '/api/admin/groups')).groups[0], st = [];
  for (const n of names) { const c = await s.addStudent(n + ' 1-guruh'); c.id = ok(await c('GET', '/api/me')).user.id; st.push(c); }
  return { s, t, g, st, put: (o = {}) => t('PUT', '/api/admin/groups/' + g.id, { name: '1-guruh', price: 300000, mode: 'oy', ...o }), key: `g${g.id}-${today()}` };
}

test('sana, telefon va guruh nomi yordamchilari', () => {
  assert.equal(dayOf(Date.parse('2027-01-01T19:30:00Z')), '2027-01-02', 'Toshkentda kun oldinroq boshlanadi');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(cleanPhone('90 123-45-67'), '+998901234567'); assert.equal(cleanPhone('+998 (90) 1234567'), '+998901234567'); assert.equal(cleanPhone(''), ''); assert.equal(cleanPhone('12'), null);
  assert.equal(cleanGroup('Tibbiyot, kechki (B)'), 'Tibbiyot, kechki (B)'); assert.equal(cleanGroup(' 2  guruh'), '2-guruh'); for (const x of ['', '<b>', '=1+1', 'x'.repeat(31), '1' + ' '.repeat(200) + 'x']) assert.equal(cleanGroup(x), '', x.slice(0, 9));
});

test('davomat: guruh va yakka dars, jurnal, boshqa kun, o\'chirish', async () => {
  const { s, t, g, st: [a, b] } = await setup();
  try {
    for (const link of ['javascript:alert(1)', 'http://x.uz']) no(await t('PUT', '/api/admin/groups/' + g.id, { name: '1-guruh', link })); ok(await t('PUT', '/api/admin/groups/' + g.id, { name: '1-guruh', link: 'https://meet.example/x' })); assert.equal(ok(await a('GET', '/api/cabinet')).link, 'https://meet.example/x');
    const day = async () => ok(await t('GET', '/api/admin/today')).groups.map(x => [x.name, x.students, x.marked, x.came]), key = `g${g.id}-${today()}`; assert.deepEqual(await day(), [['1-guruh', 3, 0, 0]]); assert.equal(ok(await t('GET', '/api/admin/today')).groups[0].key, key);
    const sheet = ok(await t('GET', '/api/admin/meeting?key=' + key)); assert.equal(sheet.id, null); assert.equal(sheet.people.length, 3); assert.ok(sheet.people.every(p => p.state === null));
    for (const [k, status] of [['g999-' + today(), 404], ['u1-' + today(), 404], ['s1-' + today(), 404], ['', 404], ['12', 404], [`g${g.id}-2027-02-31`, 400], [`g${g.id}-${addDays(today(), 1)}`, 400]]) { no(await t('GET', '/api/admin/meeting?key=' + k), status); no(await t('PUT', '/api/admin/meeting', { key: k, topic: 'x' }), status); }
    const marks = [{ id: a.id, state: 'keldi' }, { id: b.id, state: 'yoq', note: 'ogohlantirmadi' }], put = o => t('PUT', '/api/admin/meeting', { key, marks, ...o });
    for (const x of [[{ id: 1, state: 'keldi' }], [{ id: a.id, state: 'uxladi' }], []]) no(await put({ marks: x })); assert.equal(s.app.db.prepare('SELECT COUNT(*) AS n FROM meetings').get().n, 0, "xato so'rov bo'sh yozuv qoldirmaydi");
    const saved = ok(await put({ topic: 'Hujayra' })); assert.equal(ok(await put({ topic: 'Hujayra' })).key, saved.key, 'ikkinchi marta yangi yozuv ochilmaydi'); assert.deepEqual(await day(), [['1-guruh', 3, 2, 1]]);
    // O'tgan kun va yakka dars
    const old = ok(await put({ key: `g${g.id}-${addDays(today(), -40)}`, topic: 'Kirish' })), solo = ok(await put({ key: `u${a.id}-${today()}`, topic: 'Takror', marks: [{ id: a.id, state: 'kech' }] })); no(await put({ key: `u${a.id}-${today()}` })); assert.notEqual(solo.key, saved.key);
    const cab = ok(await a('GET', '/api/cabinet')); assert.deepEqual(cab.visits.map(v => [v.topic, v.state]), [['Takror', 'kech'], ['Hujayra', 'keldi'], ['Kirish', 'keldi']]); assert.deepEqual([cab.attendance.total, cab.attendance.percent], [3, 100]); assert.equal(ok(await b('GET', '/api/cabinet')).attendance.percent, 0);
    const j = ok(await t('GET', `/api/admin/journal?group=${g.id}&month=${month()}`)); assert.equal(j.meetings.length, 1); assert.equal(j.people.find(p => p.id === a.id).marks[j.meetings[0].id].state, 'keldi');
    // Maktab emas: davomatda baho yo'q, yuborilsa ham saqlanmaydi
    ok(await put({ topic: 'Hujayra', marks: [{ ...marks[0], mark: 5 }, marks[1]] })); for (const r of [await a('GET', '/api/cabinet'), await t('GET', '/api/admin/meeting?key=' + key), await t('GET', `/api/admin/journal?group=${g.id}&month=${month()}`), await t('GET', `/api/admin/students/${a.id}/card`)]) assert.doesNotMatch(JSON.stringify(ok(r)), /"mark"/); assert.doesNotMatch(ok(await t('GET', '/api/admin/export?kind=davomat')).csv, /Baho/);
    // Ustozning o'ziga yozgan eslatmasi o'quvchiga chiqmaydi
    ok(await put({ topic: 'Hujayra', note: 'maxfiy-gap' })); const seen = ok(await a('GET', '/api/cabinet'));
    assert.equal(seen.visits.length, 3); assert.ok(!JSON.stringify(seen).includes('maxfiy-gap')); assert.equal(ok(await t('GET', '/api/admin/meeting?key=' + key)).note, 'maxfiy-gap');
    // Boshqa ustoz bularning birortasiga tega olmaydi
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1');
    for (const k of [saved.key, key, `u${a.id}-${today()}`]) { no(await t2('GET', '/api/admin/meeting?key=' + k), 404); no(await t2('PUT', '/api/admin/meeting', { key: k, topic: 'x' }), 404); } no(await t2('DELETE', '/api/admin/meetings/' + saved.key), 404); no(await a('DELETE', '/api/admin/meetings/' + saved.key), 403);
    no(await t2('PUT', '/api/admin/groups/' + g.id, { name: 'x1' }), 404); no(await t2('GET', `/api/admin/students/${a.id}/card`), 404); no(await t2('POST', '/api/admin/payments', { user_id: a.id, amount: 1, method: 'naqd' }), 404); assert.equal(ok(await t2('GET', '/api/admin/groups')).groups.length, 0);
    // Adashib qo'yilgani o'chadi
    ok(await t('DELETE', '/api/admin/meetings/' + old.key)); no(await t('DELETE', '/api/admin/meetings/' + old.key), 404); assert.equal(ok(await a('GET', '/api/cabinet')).visits.length, 2);
    for (const u of ['/api/schedule', '/api/admin/schedule']) assert.equal((await t('GET', u)).status, 404, "jadval olib tashlangan");
  } finally { await s.stop(); }
});

test("to'lov: oylik o'zi hisoblanadi, dars bo'yicha hisob, qarz va tuzatish", async () => {
  const { s, t, g, st: [a, b, c], put, key } = await setup();
  try {
    const bal = async x => ok(await x('GET', '/api/wallet')).balance; assert.equal(await bal(a), 0);
    ok(await put()); assert.equal(await bal(a), -300000); s.app.tutor.tick(true); s.app.tutor.tick(true); assert.equal(await bal(a), -300000, 'bir oy uchun bir marta');
    ok(await put({ price: 350000 })); assert.equal(await bal(a), -350000, 'narx tuzatilsa, shu oy ham yangilanadi'); no(await put({ price: -5 })); no(await put({ price: 'x' }));
    for (const o of [{ amount: 0 }, { amount: 1.5 }, { amount: 1e12 }, { method: 'tilla' }, { day: addDays(today(), 1) }]) no(await t('POST', '/api/admin/payments', { user_id: a.id, amount: 100000, method: 'naqd', ...o }));
    const p = ok(await t('POST', '/api/admin/payments', { user_id: a.id, amount: 400000, method: 'click' })); assert.equal(p.balance, 50000); assert.match(ok(await a('GET', '/api/chat')).messages.at(-1).text, /400 000 so'm.*Oldindan to'langan: 50 000/);
    const money = ok(await t('GET', '/api/admin/money?month=' + month())); assert.deepEqual(money.people.map(x => [x.due, x.paid, x.balance]), [[350000, 400000, 50000], [350000, 0, -350000], [350000, 0, -350000]]);
    assert.equal(ok(await t('POST', '/api/admin/money/remind', { ids: [a.id, b.id, c.id] })).n, 2); assert.equal(ok(await t('POST', '/api/admin/money/remind', { ids: [b.id] })).n, 0, 'kuniga bir marta');
    // Oylikni kechirish: qayta hisoblanib qolmaydi
    const d = ok(await t('GET', `/api/admin/students/${b.id}/money`)).dues[0]; ok(await t('PUT', '/api/admin/dues/' + d.id, { amount: 0 })); s.app.tutor.tick(true); assert.equal(await bal(b), 0);
    // Shaxsiy narx va ta'til
    const card = o => ({ name: 'Toshev Jasur', class: '1-guruh', state: 'faol', ...o }); ok(await t('PUT', `/api/admin/students/${c.id}/card`, card({ fee: 200000 }))); assert.equal(await bal(c), -200000);
    ok(await t('DELETE', '/api/admin/payments/' + p.id)); assert.equal(await bal(a), -350000);
    // Dars bo'yicha: kelgani uchun, sababsiz kelmagani esa faqat ustoz xohlasa
    ok(await put({ price: 40000, mode: 'dars', absent: true })); const marks = [{ id: a.id, state: 'kech' }, { id: b.id, state: 'yoq' }, { id: c.id, state: 'sababli' }], k = key, before = [await bal(a), await bal(b), await bal(c)];
    ok(await t('PUT', '/api/admin/meeting', { key: k, marks })); assert.deepEqual([await bal(a), await bal(b), await bal(c)], [before[0] - 40000, -40000, before[2]]);
    ok(await put({ price: 90000, mode: 'dars', absent: true })); ok(await t('PUT', '/api/admin/meeting', { key: k, marks })); assert.equal(await bal(b), -40000, "o'tgan dars narxi o'zgarmaydi"); ok(await t('PUT', '/api/admin/meeting', { key: k, topic: 'x', marks: [] })); assert.equal(await bal(b), 0); ok(await t('PUT', '/api/admin/meeting', { key: k, marks })); assert.ok(await bal(b) < 0); ok(await t('DELETE', '/api/admin/meetings/' + ok(await t('GET', '/api/admin/meeting?key=' + k)).id)); assert.equal(await bal(b), 0, "davomat o'chirilsa, qarzi ham ketadi");
    ok(await t('POST', '/api/admin/dues', { user_id: b.id, amount: 60000, note: 'Kitob' })); assert.equal(await bal(b), -60000); ok(await t('POST', '/api/admin/expenses', { amount: 100000, note: 'Ijara' })); assert.equal(ok(await t('GET', '/api/admin/money')).expenses.length, 1);
    for (const u of ['/api/admin/money', '/api/admin/export?kind=tolovlar', `/api/admin/students/${b.id}/money`]) no(await a('GET', u), 403);
    // Excel ro'yxati: formula sifatida ishlab ketadigan yozuv zararsizlantiriladi
    ok(await t('POST', '/api/admin/payments', { user_id: a.id, amount: 1000, method: 'naqd', note: '=HYPERLINK("http://x")' })); const x = ok(await t('GET', '/api/admin/export?kind=tolovlar')); assert.match(x.csv, /"'=HYPERLINK\(""http:\/\/x""\)"/); for (const kind of ['oquvchilar', 'davomat']) assert.match(ok(await t('GET', '/api/admin/export?kind=' + kind)).csv, /^\ufeff"/); no(await t('GET', '/api/admin/export?kind=parollar'));
  } finally { await s.stop(); }
});

test('avtomatik oylikni ustoz o\'chirib qo\'yishi mumkin', async () => {
  const { s, t, st: [a], put } = await setup(['Aliyev Vali']);
  try { ok(await t('PUT', '/api/settings', { work: { autoDues: false } })); ok(await put()); s.app.tutor.tick(true); assert.equal(ok(await a('GET', '/api/wallet')).balance, 0); } finally { await s.stop(); }
});

test('uy vazifa: topshirish, qaytarish, baholash va fayllar maxfiyligi', async () => {
  const { s, t, st: [a, b] } = await setup();
  try {
    const up = async (c, body, kind = '') => c('POST', '/api/homework/upload' + kind, body), sheet = ok(await up(t, pdf, '?kind=pdf')).url, due = Date.now() + 864e5;
    const make = o => t('POST', '/api/admin/homework', { title: 'Hujayra', text: '12-bet', files: [sheet], classes: ['1-guruh'], due, ...o });
    for (const o of [{ title: '' }, { due: Date.now() - 1 }, { due: 'x' }, { files: ['/uploads/aaaa.png'] }, { files: ['/etc/passwd'] }, { lesson_id: 99999 }]) no(await make(o)); no(await make({ people: [99999] }), 404);
    const id = ok(await make()).id, url = '/api/homework/' + id; assert.match(ok(await a('GET', '/api/chat')).messages.at(-1).text, /Yangi uy vazifa: «Hujayra»/); assert.equal(ok(await a('GET', '/api/homework/open')).n, 1);
    const only = ok(await make({ title: 'Faqat Valiga', classes: [], people: [a.id], files: [] })).id; assert.equal(ok(await a('GET', '/api/homework')).homework.length, 2); assert.equal(ok(await b('GET', '/api/homework')).homework.length, 1); no(await b('GET', '/api/homework/' + only), 404); no(await b('POST', '/api/homework/' + only, { text: 'x' }), 404);
    const f = ok(await up(a, png)).url; no(await up(a, Buffer.from('<html>'))); no(await b('POST', url, { files: [f] })); no(await a('POST', url, {}));
    ok(await a('POST', url, { text: 'Javobim', files: [f] }));
    const see = async (c, u) => (await c('GET', u)).status, t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); const op = s.client(); await op.login('support', 'support-parol-1');
    assert.deepEqual([await see(a, f), await see(t, f), await see(b, f), await see(t2, f), await see(op, f), await see(s.client(), f)], [200, 200, 404, 404, 404, 401], 'ishni faqat egasi va ustozi ochadi'); assert.deepEqual([await see(b, sheet), await see(t2, sheet)], [200, 404]);
    const full = ok(await t('GET', '/api/admin/homework/' + id)); assert.deepEqual(full.people.map(p => p.state), ['topshirildi', 'yangi', 'yangi']); assert.equal(ok(await t('GET', '/api/admin/today')).homework, 1); const check = o => t('POST', `/api/admin/homework/${id}/check`, { user: a.id, ...o });
    for (const o of [{}, { score: 101 }, { back: true }, { score: 5, user: 'x' }]) no(await check(o), o.user ? 404 : 400);
    ok(await check({ back: true, comment: "Rasmni to'liq ol" })); assert.equal(ok(await a('GET', url)).work.comment, "Rasmni to'liq ol"); const f2 = ok(await up(a, png)).url; ok(await a('POST', url, { text: 'Tuzatdim', files: [f2] })); assert.equal(await see(a, f), 404, 'almashtirilgan fayl diskda qolmaydi');
    ok(await check({ score: 95, comment: 'Zo\'r' })); no(await a('POST', url, { text: 'yana' }), 409); assert.deepEqual([ok(await a('GET', url)).work.score, ok(await a('GET', '/api/cabinet')).checked[0].score], [95, 95]);
    // Muddati o'tgan, kech qabul qilinmaydigan vazifa
    const strict = ok(await make({ title: 'Qat\'iy', late: false, files: [] })).id; s.app.db.prepare('UPDATE homework SET due=? WHERE id=?').run(Date.now() - 1, strict); no(await a('POST', '/api/homework/' + strict, { text: 'kech' }), 409);
    no(await a('GET', '/api/admin/homework/' + id), 403); no(await t2('GET', '/api/admin/homework/' + id), 404); ok(await t('DELETE', '/api/admin/homework/' + id)); assert.equal(await see(t, f2), 404); assert.equal(await see(t, sheet), 404);
    const f3 = ok(await up(b, png)).url; ok(await t('DELETE', '/api/admin/students/' + b.id)); assert.equal(await see(t, f3), 404, "o'chirilgan o'quvchining fayllari ham o'chadi");
  } finally { await s.stop(); }
});

test('guruh nomi o\'zgarsa, hammasi ergashadi; karta va arxiv', async () => {
  const { s, t, g, st: [a], put } = await setup();
  try {
    ok(await t('POST', '/api/admin/homework', { title: 'V', classes: ['1-guruh'], due: Date.now() + 864e5 })); ok(await t('POST', '/api/admin/news', { title: 'Bayram', text: 'Dam olamiz', classes: ['1-guruh'], pinned: true })); no(await t('POST', '/api/admin/groups', { name: '1-GURUH' }), 409);
    ok(await put({ name: 'Tibbiyot, kechki' })); assert.equal(ok(await a('GET', '/api/me')).user.class, 'Tibbiyot, kechki'); assert.equal(ok(await a('GET', '/api/homework')).homework.length, 1); assert.equal(ok(await a('GET', '/api/cabinet')).news[0].title, 'Bayram'); no(await t('DELETE', '/api/admin/groups/' + g.id), 409);
    // Karta: ustoz izohi o'quvchiga chiqmaydi
    const u = `/api/admin/students/${a.id}`, card = { name: 'Aliyev Vali', class: 'Tibbiyot, kechki', state: 'faol', phone: '901234567', parent_name: 'Aliyev Said', parent_phone: '911234567', birthday: '2010-05-06', note: 'maxfiy-izoh' };
    for (const o of [{ phone: '1' }, { birthday: '2010-02-31' }, { state: 'x' }, { name: 'Vali' }, { class: '' }, { fee: -1 }]) no(await t('PUT', u + '/card', { ...card, ...o })); ok(await t('PUT', u + '/card', card)); assert.equal(ok(await t('GET', u + '/card')).note, 'maxfiy-izoh');
    const mine = ok(await a('GET', '/api/settings')); assert.equal(mine.card.parent_phone, '+998911234567'); assert.ok(!JSON.stringify([mine, ok(await a('GET', '/api/cabinet')), ok(await a('GET', '/api/profile'))]).includes('maxfiy-izoh'));
    ok(await a('PUT', '/api/settings', { card: { ...mine.card, goal: 'Tibbiyot' } })); assert.equal(ok(await t('GET', u + '/card')).goal, 'Tibbiyot'); assert.equal(ok(await t('GET', u + '/card')).note, 'maxfiy-izoh');
    // Arxiv: kira olmaydi, to'lovlari saqlanadi; qaytarilsa yana kiradi
    ok(await t('POST', '/api/admin/payments', { user_id: a.id, amount: 5000, method: 'naqd' })); ok(await t('PUT', u + '/card', { ...card, state: 'ketgan' })); no(await a('GET', '/api/profile'), 401); no(await a.login(a.cred.login, a.cred.password), 403); assert.equal(ok(await t('GET', '/api/admin/money')).payments.length, 1);
    ok(await t('PUT', u + '/card', card)); ok(await a.login(a.cred.login, a.cred.password));
  } finally { await s.stop(); }
});

test('eslatmalar bir martadan boradi, o\'chirilgani bormaydi', async () => {
  const { s, t, g, st: [a, b] } = await setup();
  try {
    ok(await b('PUT', '/api/settings', { notify: { vazifa: false } })); const id = ok(await t('POST', '/api/admin/homework', { title: 'Tez', classes: [], due: Date.now() + 36e5 })).id; s.app.db.prepare('UPDATE homework SET at=? WHERE id=?').run(Date.now() - 864e5, id);
    s.app.tutor.tick(true); s.app.tutor.tick(true); const texts = async c => ok(await c('GET', '/api/chat')).messages.map(m => m.text).filter(x => /^Eslatma/.test(x));
    const x = await texts(a); assert.equal(x.length, 1, x.join('|')); assert.match(x[0], /«Tez»/); assert.deepEqual(await texts(b), []);
  } finally { await s.stop(); }
});
