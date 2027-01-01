import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { start } from './helper.js';
import { payKeys } from '../lib/tolov.js';

const ok = r => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const no = (r, status = 400) => assert.equal(r.status, status, JSON.stringify(r.body));
const at = (day, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00+05:00`);
const KEYS = { PAYME_ID: 'kassa1', PAYME_KEY: 'maxfiy:kalit&1', CLICK_MERCHANT: '77', CLICK_SERVICE: '88', CLICK_SECRET: 'click-siri' };

/** Soxta taqvim bilan sayt: day(kun, soat) o'sha paytga o'tadi va Jarvisning navbatdagi ishini bajartiradi. */
async function setup(first = '2027-02-01', names = ['Aliyev Vali', 'Karimova Nodira'], opts = {}) {
  mock.timers.enable({ apis: ['Date'], now: at(first) });
  try {
    const s = await start({ pay: KEYS, ...opts }), st = []; ok(await s.teacher('POST', '/api/admin/groups', { name: '1-guruh', price: 300000 }));
    for (const n of names) { const c = await s.addStudent(n + ' 1-guruh'); c.id = ok(await c('GET', '/api/me')).user.id; st.push(c); }
    s.app.tutor.tick(true);
    const day = async (d, hour = 12) => { mock.timers.setTime(at(d, hour)); s.app.tutor.tick(true); s.app.pay.tick(); await s.teacher.login('ustoz', 'ustoz-parol-1'); };
    const notes = async c => ok(await c('GET', '/api/chat')).messages.filter(m => m.notice && !/yangi qurilma/.test(m.text)).map(m => m.text);
    const pay = (c, o = {}) => s.teacher('POST', '/api/admin/payments', { user_id: c.id, amount: 300000, method: 'naqd', ...o });
    const me = async c => ok(await c('GET', '/api/wallet')).pay;
    return { s, t: s.teacher, st, day, notes, pay, me, stop: async () => { mock.timers.reset(); await s.stop(); } };
  } catch (e) { mock.timers.reset(); throw e; }
}

test("Jarvis oy davomida: hisoblaydi, eslatadi, qulflaydi, naqd to'lovda ochiladi", async () => {
  const { s, t, st: [a, b], day, notes, pay, me, stop } = await setup();
  try {
    await day('2027-02-01', 13); let n = await notes(a); assert.equal(n.length, 1, n.join('|')); assert.match(n[0], /Fevral oyi uchun to'lov: 300 000 so'm\. 5-fevralgacha/);
    s.app.tutor.tick(true); assert.equal((await notes(a)).length, 1, 'bir xabar ikki marta bormaydi');
    ok(await pay(b)); assert.equal((await me(b)).state, 'tolangan'); assert.equal((await me(a)).state, 'tolanmagan');
    const count = (await notes(b)).length; const seen = [];
    for (let d = 2; d <= 15; d++) { const was = (await notes(a)).length; await day(`2027-02-${String(d).padStart(2, '0')}`); if ((await notes(a)).length > was) seen.push(d); }
    assert.deepEqual(seen, [3, 5, 8, 11, 14]); assert.equal((await notes(b)).length, count, "to'laganga eslatma bormaydi");
    n = await notes(a); assert.match(n[1], /To'lov kuni: 5-fevral/); assert.match(n.at(-1), /16-fevralgacha to'lanmasa, sayt yopiladi/);
    // 16-kuni ertalab 6 gacha ochiq, keyin yopiq
    await day('2027-02-16', 5); assert.equal((await a('GET', '/api/catalog')).status, 200); await day('2027-02-16', 7);
    for (const u of ['/api/catalog', '/api/cabinet', '/api/homework', '/api/tests', '/api/profile', '/api/game']) no(await a('GET', u), 423); no(await a('POST', '/api/homework/upload', Buffer.from('x')), 423); no(await a('POST', '/api/avatar', Buffer.from('x')), 423);
    for (const u of ['/api/me', '/api/wallet', '/api/chat', '/api/chat/unread', '/api/settings', '/api/security']) ok(await a('GET', u)); assert.equal(ok(await a('GET', '/api/me')).user.lock, true);
    const x = s.client(); assert.equal(ok(await x.login(a.cred.login, a.cred.password)).user.lock, true); assert.equal((await b('GET', '/api/catalog')).status, 200); assert.equal(ok(await b('GET', '/api/me')).user.lock, false);
    assert.match((await notes(a)).at(-1), /sayt vaqtincha yopildi/); const told = (await notes(t)).at(-1); assert.match(told, /1 ta o'quvchiga saytni yopdim:\n• Aliyev Vali \(1-guruh\): 300 000 so'm/); await day('2027-02-17'); assert.equal((await notes(t)).at(-1), told); assert.equal(ok(await t('GET', '/api/admin/today')).shut, 1);
    // Chala to'lov ochmaydi, to'liq to'lov ochadi
    let r = ok(await pay(a, { amount: 100000 })); assert.equal(r.locked, true); assert.equal((await me(a)).state, 'qisman'); no(await a('GET', '/api/catalog'), 423);
    r = ok(await pay(a, { amount: 200000 })); assert.equal(r.locked, false); ok(await a('GET', '/api/catalog')); assert.match((await notes(a)).at(-1), /Sayt yana ochildi/);
    const list = ok(await t('GET', '/api/admin/students')).students; assert.deepEqual(list.map(p => [p.pay.state, p.pay.locked]), [['tolangan', false], ['tolangan', false]]);
    // Yangi oy: yangi hisob, belgi yangidan boshlanadi
    await day('2027-03-01'); await day('2027-03-01', 13); assert.deepEqual([(await me(a)).month, (await me(a)).state], ['2027-03', 'tolanmagan']); assert.match((await notes(b)).at(-1), /Mart oyi uchun to'lov/);
  } finally { await stop(); }
});

test("muhlat, sozlama va qulflanmaydiganlar", async () => {
  const { s, t, st: [a, b, c], day, pay, me, stop } = await setup('2027-02-02', ['Aliyev Vali', 'Karimova Nodira', 'Toshev Jasur']);
  try {
    const grace = (x, until, who = t) => who('PUT', `/api/admin/students/${x.id}/grace`, { until }), card = (x, name, o) => t('PUT', `/api/admin/students/${x.id}/card`, { name, class: '1-guruh', state: 'faol', ...o });
    ok(await card(b, 'Karimova Nodira', { fee: 0 })); ok(await card(c, 'Toshev Jasur', { state: 'tatil' })); await day('2027-02-20');
    assert.deepEqual([(await me(a)).locked, (await me(b)).locked, (await me(c)).locked], [true, false, false], "bepul va ta'tildagi qulflanmaydi");
    for (const d of ['2027-02-19', '2027-06-01', 'x']) no(await grace(a, d)); no(await grace(a, '2027-02-25', a), 423); const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); no(await grace(a, '2027-02-25', t2), 404); no(await grace(b, '2027-02-25', b), 403);
    ok(await grace(a, '2027-02-25')); ok(await a('GET', '/api/catalog')); await day('2027-02-25'); assert.equal((await me(a)).locked, false); await day('2027-02-26'); assert.equal((await me(a)).locked, true, 'muhlat tugadi');
    ok(await grace(a, '2027-03-05')); ok(await grace(a, '')); assert.equal((await me(a)).locked, true);
    // Kitob puli belgini buzmaydi, lekin oylik to'lanmaguncha belgi ham chiqmaydi
    ok(await t('POST', '/api/admin/dues', { user_id: a.id, amount: 60000, note: 'Kitob' })); assert.equal((await me(a)).state, 'tolanmagan'); ok(await pay(a)); assert.deepEqual([(await me(a)).state, (await me(a)).locked, ok(await a('GET', '/api/wallet')).balance], ['tolangan', false, -60000]);
    // Oy o'rtasida qo'shilgan o'quvchining kamida 7 kuni bor
    const d = await s.addStudent('Yangi Bola 1-guruh'); d.id = ok(await d('GET', '/api/me')).user.id; s.app.tutor.tick(true); assert.equal((await me(d)).state, 'tolanmagan'); await day('2027-03-05'); assert.equal((await me(d)).locked, false); await day('2027-03-06'); assert.equal((await me(d)).locked, true);
    // Qulfni o'chirish va kunni almashtirish
    const work = o => t('PUT', '/api/settings', { work: o }); for (const o of [{ payDay: 0 }, { payDay: 29 }, { lockDay: 'x' }, { payDay: 20, lockDay: 10 }]) no(await work(o));
    ok(await work({ lock: false })); assert.equal((await me(d)).locked, false); const p = ok(await work({ payDay: 10, lockDay: 20 })).prefs; assert.deepEqual([p.lock, p.payDay, p.lockDay, p.autoDues], [false, 10, 20, true]); ok(await work({ lock: true })); assert.equal((await me(d)).locked, true);
    // Har dars uchun to'laydigan guruhda oylik yo'q, qulf ham yo'q
    const g = ok(await t('GET', '/api/admin/groups')).groups[0]; ok(await t('PUT', '/api/admin/groups/' + g.id, { name: '1-guruh', price: 40000, mode: 'dars' })); assert.equal((await me(d)).locked, false);
  } finally { await stop(); }
});

test("eski qarz uchun hech kim qulflanmaydi, narx ko'tarilsa ham vaqt beriladi", async () => {
  let x = await setup('2027-02-12', ['Aliyev Vali']);
  try { assert.equal((await x.me(x.st[0])).state, 'tolanmagan'); await x.day('2027-02-27'); assert.equal((await x.me(x.st[0])).locked, false, 'oyning 10-kunidan keyin ishga tushgan: fevral uchun yopilmaydi'); await x.day('2027-03-01'); await x.day('2027-03-16'); ok(await x.st[0].login(x.st[0].cred.login, x.st[0].cred.password)); assert.equal((await x.me(x.st[0])).locked, true);
    ok(await x.pay(x.st[0])); ok(await x.pay(x.st[0])); assert.equal((await x.me(x.st[0])).state, 'tolangan'); } finally { await x.stop(); }
  x = await setup('2027-02-02', ['Aliyev Vali']); const { s, t, st: [a], day, pay, me, stop } = x;
  try {
    const old = s.app.db.prepare("INSERT INTO dues(user_id,kind,month,amount,at) VALUES(?,'oy',?,300000,?)"); old.run(a.id, '2026-12', at('2026-12-01')); old.run(a.id, '2027-01', at('2027-01-01'));
    ok(await pay(a)); await day('2027-02-20'); assert.deepEqual([(await me(a)).state, (await me(a)).locked, ok(await a('GET', '/api/wallet')).balance], ['tolangan', false, -600000], "yangi to'lov eski qarzga singib ketmaydi");
    const g = ok(await t('GET', '/api/admin/groups')).groups[0]; ok(await t('PUT', '/api/admin/groups/' + g.id, { name: '1-guruh', price: 350000 })); assert.deepEqual([(await me(a)).state, (await me(a)).locked], ['qisman', false]); await day('2027-02-28'); assert.equal((await me(a)).locked, true);
  } finally { await stop(); }
});

const order = async (c, provider, amount = 300000) => { const url = ok(await c('POST', '/api/pay/order', { provider, amount })).url; return provider === 'payme' ? { url, p: Object.fromEntries(Buffer.from(url.split('/').at(-1), 'base64').toString().split(';').map(x => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)])) } : { url, p: Object.fromEntries(new URL(url).searchParams) }; };

test("Payme: to'lov o'zi tushadi, takror yozilmaydi, xato so'rov o'tmaydi, qaytarilsa o'chadi", async () => {
  const { s, t, st: [a, b], day, notes, me, stop } = await setup();
  try {
    await day('2027-02-16'); assert.equal((await me(a)).locked, true); assert.deepEqual(ok(await a('GET', '/api/wallet')).online, ['payme', 'click']);
    for (const o of [{ provider: 'payme', amount: 5 }, { provider: 'payme', amount: 1.5 }, { provider: 'payme', amount: 1e12 }, { provider: 'uzum', amount: 5000 }, { provider: 'constructor', amount: 5000 }]) no(await a('POST', '/api/pay/order', o)); no(await t('POST', '/api/pay/order', { provider: 'payme', amount: 5000 }), 403);
    const { url, p } = await order(a, 'payme'); assert.ok(url.startsWith('https://checkout.paycom.uz/')); assert.deepEqual([p.m, p.a, p.c], ['kassa1', '30000000', s.base + '/#/tolov']); const id = p['ac.order_id']; assert.equal((await order(a, 'payme')).p['ac.order_id'], id, "ikki marta bosilsa, o'sha buyurtma"); assert.ok(ok(await a('GET', '/api/wallet')).waiting);
    let n = 0; const rpc = async (method, params, key = KEYS.PAYME_KEY) => { const r = await fetch(s.base + '/api/pay/payme', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('Paycom:' + key).toString('base64') }, body: JSON.stringify({ id: ++n, method, params }) }); assert.equal(r.status, 200); const j = await r.json(); assert.equal(j.id, n); return j; }, err = async (code, ...x) => { const r = await rpc(...x); assert.equal(r.error?.code, code, JSON.stringify(r)); assert.ok(r.error.message.ru); return r; };
    const account = { order_id: id }, amount = 30000000, T = 'a'.repeat(24), time = Date.now(), bal = async c => ok(await c('GET', '/api/wallet')).balance;
    for (const k of ['', 'xato', KEYS.PAYME_KEY + 'x']) await err(-32504, 'CheckPerformTransaction', { account, amount }, k); assert.equal((await (await fetch(s.base + '/api/pay/payme')).json()).error.code, -32300); await err(-32601, 'constructor', {}); await err(-32600, 'CreateTransaction', { account, amount, id: 5, time });
    await err(-31001, 'CheckPerformTransaction', { account, amount: amount - 1 }); for (const x of ['999', 'x', '', null]) assert.equal((await err(-31050, 'CheckPerformTransaction', { account: { order_id: x }, amount })).error.data, 'order_id'); await err(-31003, 'PerformTransaction', { id: T }); await err(-31003, 'CheckTransaction', { id: T });
    assert.deepEqual((await rpc('CheckPerformTransaction', { account, amount })).result, { allow: true });
    const made = (await rpc('CreateTransaction', { id: T, time, amount, account })).result; assert.equal(made.state, 1); assert.deepEqual((await rpc('CreateTransaction', { id: T, time, amount, account })).result, made, 'takroriy javob bir xil'); await err(-31008, 'CreateTransaction', { id: 'b'.repeat(24), time, amount, account });
    assert.equal(await bal(a), -300000); const done = (await rpc('PerformTransaction', { id: T })).result; assert.equal(done.state, 2); assert.deepEqual((await rpc('PerformTransaction', { id: T })).result, done); assert.equal(await bal(a), 0, 'bir marta yoziladi'); ok(await a('GET', '/api/catalog'));
    assert.match((await notes(a)).at(-1), /Sayt yana ochildi/); assert.match((await notes(t)).at(-1), /Aliyev Vali \(1-guruh\) Payme orqali 300 000 so'm to'ladi.*Sayt unga ochildi/); assert.equal((await me(a)).state, 'tolangan'); assert.equal(await bal(b), -300000); await err(-31050, 'CheckPerformTransaction', { account, amount });
    const st = (await rpc('GetStatement', { from: time, to: time })).result.transactions; assert.deepEqual([st.length, st[0].id, st[0].amount, st[0].state], [1, T, amount, 2]); assert.deepEqual((await rpc('GetStatement', { from: 1, to: 2 })).result.transactions, []);
    const row = ok(await t('GET', '/api/admin/money')).payments[0]; assert.equal(row.method, 'payme'); no(await t('DELETE', '/api/admin/payments/' + row.id), 409);
    const back = (await rpc('CancelTransaction', { id: T, reason: 5 })).result; assert.equal(back.state, -2); assert.deepEqual((await rpc('CancelTransaction', { id: T, reason: 5 })).result, back); assert.equal(await bal(a), -300000); assert.equal((await me(a)).locked, true); assert.match((await notes(t)).at(-1), /qaytardi/); await err(-31008, 'PerformTransaction', { id: T }); assert.equal((await rpc('CheckTransaction', { id: T })).result.reason, 5);
    // To'lanmay qolgan tranzaksiya 12 soatdan keyin bekor bo'ladi
    const two = (await order(a, 'payme', 50000)).p['ac.order_id'], U = 'c'.repeat(24); assert.notEqual(two, id); assert.equal((await rpc('CreateTransaction', { id: U, time: Date.now(), amount: 5000000, account: { order_id: two } })).result.state, 1); await day('2027-02-17', 1);
    await err(-31008, 'PerformTransaction', { id: U }); const c = (await rpc('CheckTransaction', { id: U })).result; assert.deepEqual([c.state, c.reason], [-1, 4]); assert.equal(await bal(a), -300000);
    // Kutilayotganini bekor qilish va o'chirilgan o'quvchi
    const three = (await order(a, 'payme', 60000)).p['ac.order_id'], V = 'd'.repeat(24); await rpc('CreateTransaction', { id: V, time: Date.now(), amount: 6000000, account: { order_id: three } }); ok(await t('DELETE', '/api/admin/students/' + a.id)); await err(-31008, 'PerformTransaction', { id: V }); assert.equal((await rpc('CancelTransaction', { id: V, reason: 3 })).result.state, -1);
    assert.equal((await fetch(s.base + '/api/pay/payme', { method: 'POST', body: 'x'.repeat(70000) })).status, 413);
  } finally { await stop(); }
});

test("Click: Prepare va Complete, imzo, summa, takror va bekor qilish", async () => {
  const { s, t, st: [a], day, me, notes, stop } = await setup();
  try {
    await day('2027-02-16'); const { url, p } = await order(a, 'click'); assert.ok(url.startsWith('https://my.click.uz/services/pay/?')); assert.deepEqual([p.service_id, p.merchant_id, p.amount], ['88', '77', '300000.00']); let trans = 100;
    const send = async (action, o = {}, sign) => { const q = { click_trans_id: String(trans), service_id: '88', click_paydoc_id: '5', merchant_trans_id: p.transaction_param, ...(action === 1 ? { merchant_prepare_id: p.transaction_param } : {}), amount: '300000', action: String(action), error: '0', error_note: 'Success', sign_time: '2027-02-16 12:00:00', ...o };
      q.sign_string = sign ?? createHash('md5').update(q.click_trans_id + q.service_id + KEYS.CLICK_SECRET + q.merchant_trans_id + (action === 1 ? q.merchant_prepare_id : '') + q.amount + q.action + q.sign_time).digest('hex'); const r = await fetch(s.base + '/api/pay/click', { method: 'POST', body: new URLSearchParams({ ...q, param2: 'x' }) }); assert.equal(r.status, 200); return r.json(); };
    const code = async (want, ...x) => { const r = await send(...x); assert.equal(r.error, want, JSON.stringify(r)); return r; };
    await code(-1, 0, {}, 'x'.repeat(32)); await code(-1, 0, { service_id: '89' }); await code(-3, 5); await code(-5, 0, { merchant_trans_id: '999' }); await code(-5, 0, { merchant_trans_id: 'x' }); for (const amount of ['300001', '0', '-5', 'abc']) await code(-2, 0, { amount }); await code(-6, 1);
    const r = await code(0, 0); assert.equal(r.merchant_prepare_id, Number(p.transaction_param)); assert.equal(r.click_trans_id, 100); assert.equal((await me(a)).locked, true, "Prepare hali to'lov emas"); await code(-1, 1, {}, 'bad'); await code(-6, 1, { merchant_prepare_id: '999' });
    await code(0, 1, { amount: '300000.00' }); await code(-4, 1); await code(-4, 0); assert.equal(ok(await a('GET', '/api/wallet')).balance, 0); assert.equal((await me(a)).locked, false); const pays = ok(await t('GET', '/api/admin/money')).payments; assert.deepEqual(pays.map(x => [x.method, x.amount]), [['click', 300000]]);
    trans = 101; await code(-4, 1); assert.match((await notes(t)).at(-1), /ikkinchi marta/); ok(await t('DELETE', '/api/admin/payments/' + pays[0].id)); assert.equal((await me(a)).locked, true);
    // Kartadan pul yechilmadi: Click xato yuboradi, hisob o'zgarmaydi
    p.transaction_param = (await order(a, 'click')).p.transaction_param; await code(0, 0); await code(-9, 1, { error: '-5017' }); await code(-9, 1); assert.equal(ok(await a('GET', '/api/wallet')).balance, -300000);
    // Birining buyurtmasini ikkinchisi orqali to'lab bo'lmaydi
    p.transaction_param = (await order(a, 'payme')).p['ac.order_id']; await code(-5, 0);
  } finally { await stop(); }
});

test("kalit kiritilmagan bo'lsa, onlayn to'lov butunlay o'chiq; fiskal ma'lumot ixtiyoriy", async () => {
  const s = await start({ pay: { PAYME_ID: 'x' } });
  try {
    for (const u of ['payme', 'click']) assert.equal((await fetch(`${s.base}/api/pay/${u}`, { method: 'POST', body: '{}' })).status, 404); const a = await s.addStudent(); assert.deepEqual(ok(await a('GET', '/api/wallet')).online, []); no(await a('POST', '/api/pay/order', { provider: 'payme', amount: 5000 }));
  } finally { await s.stop(); }
  assert.deepEqual(payKeys({}), { payme: null, click: null }); const f = await start({ pay: { ...KEYS, PAYME_IKPU: '123', PAYME_PACKAGE: '456' } });
  try { const a = await f.addStudent(), id = (await order(a, 'payme', 5000)).p['ac.order_id'], r = await (await fetch(f.base + '/api/pay/payme', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('Paycom:' + KEYS.PAYME_KEY).toString('base64') }, body: JSON.stringify({ id: 1, method: 'CheckPerformTransaction', params: { amount: 500000, account: { order_id: id } } }) })).json(); assert.deepEqual(r.result.detail.items[0], { title: 'Biologiya darslari', price: 500000, count: 1, code: '123', package_code: '456', vat_percent: 0 }); } finally { await f.stop(); }
});

test("Jarvis pul savollariga bazadan javob beradi, birovnikini aytmaydi", async () => {
  const { s, t, st: [a], day, pay, stop } = await setup('2027-02-01', ['Aliyev Vali', 'Aliyev Sardor', 'Kim Alina']);
  try {
    const ask = async (c, text) => ok(await c('POST', '/api/chat', { text })).messages.at(-1); await day('2027-02-16'); ok(await pay(a, { amount: 300000, method: 'karta' }));
    let m = await ask(t, "Kim to'lamadi?"); assert.match(m.text, /oyligini to'laganlar: 1 \/ 3.*Qarzi borlar 2 ta, jami 600 000 so'm/); assert.match(m.text, /• Kim Alina \(1-guruh\): 300 000 so'm, sayt yopiq/); assert.ok(!m.text.includes('Aliyev Vali')); assert.equal(m.live, undefined);
    assert.match((await ask(t, 'shu oy qancha tushdi')).text, /Fevralda tushdi: 300 000 so'm \(karta: 300 000 so'm\)/); assert.match((await ask(t, "Aliyev Vali to'ladimi?")).text, /^Aliyev Vali \(1-guruh\): fevral uchun to'lov qilingan\. Oxirgi to'lov: 16-fevral/); m = await ask(t, 'Aliyevlar tuladimi'); assert.equal(m.text.split('\n').length, 2, m.text);
    assert.match((await ask(t, "Alinaning to'lovini qanday yozaman")).text, /^1\. Ustoz paneli/);
    const b = s.client(), list = ok(await t('GET', '/api/admin/students')).students, sardor = list.find(x => x.name === 'Aliyev Sardor'), pass = ok(await t('POST', `/api/admin/students/${sardor.id}/reset`, {})).password; await b.login(sardor.login, pass);
    m = await ask(b, "qancha to'lashim kerak"); assert.match(m.text, /Jami qarzingiz: 300 000 so'm.*Payme yoki Click orqali/); assert.deepEqual(m.links, [['#/tolov', "To'lovlarim"]]); m = await ask(b, "Aliyev Vali to'ladimi"); assert.ok(!/Vali/.test(m.text), m.text);
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); assert.ok(!/Aliyev|Alina/.test((await ask(t2, "Kim to'lamadi?")).text + (await ask(t2, "Aliyev Vali to'ladimi")).text));
  } finally { await stop(); }
});
