import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { start } from './helper.js';
import { parse, judge, editor, ownCards } from '../lib/chek.js';
import { createReader, pixels } from '../lib/oqish.js';

// Matnlar namunaviy cheklarni rasmdan o'qish natijasi: "q" o'rnida "g", yulduzcha o'rnida "соо." kabi xatolar ataylab qoldirilgan
const UZ = "12:41\nO'tkazma muvaffaqiyatli bajarildi\n300 000 so'm\nYuboruvchi karta 8600 12** **** 3456\nQabul giluvchi karta 9860 01** **** 7788\nQabul giluvchi KARIMOVA N.\nSana va vaqt 01.01.2027 12:40:15\nKomissiya 3 000 so'm\nTranzaksiya гадат! 4481920375\n";
const RU = '12:41\n\nПеревод выполнен успешно\n\n300 000.00 сум\nКарта отправителя соо. 3456\nКарта получателя с... 7788\nДата и время 1 января 2027, 12:40\nСумма комиссии 0 сум\nНомер чека 66fla2b3c4d5e6f708192a3b\n';
const EN = 'Payment successful a\n300,000.00 UZS\nFrom *3456\nTo *7788\nDate 2027-01-01 12:40\nTransaction ID 918273645546\n';
const STACK = "Yuboruvchi\nALIYEV VALI\n860012******3456\nOluvchi\nKARIMOVA NODIRA\n•••• 7788\nO'tkazma summasi\n300 000,00 UZS\nBugun, 12:40\nChek raqami\n4481920375";
const at = s => Date.parse(s + ':00Z') - 5 * 36e5, NOW = at('2027-01-01T12:45'), want = { card: '3456', amount: 300000, at: at('2027-01-01T12:30') }, own = ['7788'];
const run = (text, o = {}, w = {}, mine = own) => { const j = judge(parse(text, o.now ?? NOW), { ...want, ...w }, mine, { now: NOW, ...o }); return { v: j.verdict, bad: j.checks.filter(c => c.ok === false).map(c => c.k), skip: j.checks.filter(c => c.ok === null).map(c => c.k), paid: j.paid, checks: j.checks }; };

test("chek: to'rt xil ko'rinishdagi haqiqiy chek oldindan belgilangan karta bilan mos keladi", () => {
  for (const [name, t] of Object.entries({ UZ, RU, EN, STACK })) { const r = run(t); assert.equal(r.v, 'mos', `${name}: ${JSON.stringify(r.checks)}`); assert.equal(Math.floor(r.paid / 60e3), at('2027-01-01T12:40') / 60e3, name); }
  assert.equal(parse(UZ, NOW).txid, '4481920375'); assert.equal(parse(RU, NOW).txid, parse(RU.replace('66fl', '66f1'), NOW).txid, "l va 1 bir xil o'qiladi"); assert.deepEqual(parse(UZ, NOW).amounts, [300000, 3000]);
  assert.deepEqual(parse(UZ, NOW).cards.map(c => [c.n, c.role]), [['3456', 'from'], ['7788', 'to']]); assert.deepEqual(parse(STACK, NOW).cards.map(c => [c.n, c.role]), [['3456', 'from'], ['7788', 'to']]);
});

test('chek: soxta yoki boshqa to\'lovniki ushlanadi', () => {
  for (const [why, t, bad, o, w] of [
    ['boshqa kartadan', UZ.replace('3456', '9012'), ['karta']], ['boshqa odamga', UZ.replace('7788', '1299'), ['qabul']], ['ruscha, boshqa odamga', RU.replace('7788', '1299'), ['qabul']],
    ['summasi kam', UZ.replace('300 000', '30 000'), ['summa']], ['eski chek', UZ.replace('01.01.2027', '05.12.2026'), ['vaqt']], ['kartadan oldin to\'langan', UZ.replace('12:40:15', '09:15:00'), ['vaqt']], ['kelajakdagi vaqt', UZ.replace('12:40:15', '23:50:00'), ['vaqt']],
    ['rad etilgan', UZ.replace('muvaffaqiyatli bajarildi', 'rad etildi'), ['holat']], ['ruscha bajarilmagan', RU.replace('выполнен успешно', 'не выполнен'), ['holat']], ['kutilmoqda', RU.replace('выполнен успешно', 'в обработке'), ['holat']],
    ['takror', UZ, ['raqam'], { dup: true }], ['tahrirlangan', UZ, ['tahrir'], { trace: 'PicsArt' }],
  ]) { const r = run(t, o, w); assert.equal(r.v, 'shubhali', why); assert.deepEqual(r.bad, bad, `${why}: ${JSON.stringify(r.checks)}`); }
});

test("chek: o'qilmagan narsa soxta deyilmaydi, lekin mos ham deyilmaydi", () => {
  for (const [why, t, skip] of [
    ['bitta raqam xato o\'qilgan', UZ.replace('3456', '3458'), 'karta'], ['karta ko\'rinmaydi', UZ.replace(/Yuboruvchi.*\n/, ''), 'karta'], ['oluvchi kartasi ko\'rinmaydi', UZ.replace('9860 01** **** 7788', 'NODIRA K.'), 'qabul'],
    ['soati yo\'q', UZ.replace(' 12:40:15', ''), 'vaqt'], ['summa yo\'q', UZ.replace("300 000 so'm\n", '').replace(/Komissiya.*\n/, ''), 'summa'],
  ]) { const r = run(t); assert.equal(r.v, 'noaniq', `${why}: ${JSON.stringify(r.checks)}`); assert.ok(r.skip.includes(skip), why); }
  for (const t of ['', 'Mushukcha rasmi', '12:41\nTelegram\n2027']) { const r = run(t); assert.equal(r.v, 'noaniq', JSON.stringify(r.checks)); assert.deepEqual(r.bad, []); }
  assert.equal(run(UZ, {}, {}, []).v, 'noaniq', "ustoz kartasi yozilmagan bo'lsa, mos deyilmaydi");
  // Telefon, qoldiq va telefon tepasidagi soat chalg'itmaydi
  const extra = UZ + "Telefon +998 90 *** 1299\nKarta balansi 5 000 000 so'm\nTerminal ID 99887766\n"; assert.equal(run(extra).v, 'mos', JSON.stringify(run(extra).checks)); assert.ok(!parse(extra, NOW).amounts.includes(5000000));
});

test('chek: sana yozilishlari, ustoz kartasi, tahrir izi va rasm o\'lchami', () => {
  for (const s of ['01.01.2027 12:40', '01/01/2027, 12:40', '01.01.27 12:40:59', '12:40 01.01.2027', '12:40, 1-yanvar', '1 yanvar 2027 yil 12:40', '2027-01-01T12:40'.replace('T', ' '), 'Jan 1, 2027 12:40', '01 янв. 2027 в 12:40', 'Сегодня, 12:40', '01.01.2027\n12:40']) assert.equal(Math.floor(parse(s, NOW).times[0]?.t / 60e3), at('2027-01-01T12:40') / 60e3, s);
  assert.equal(parse('31-dekabr, 23:59', NOW).times[0].day, '2026-12-31', "yili yozilmasa, o'tgan sana olinadi"); assert.deepEqual(parse('45.13.2027 12:40', NOW).times, []);
  assert.deepEqual(ownCards('8600 1234 5678 7788, Karimova N.\nHumo: 9860123412341299, tel +998901234567'), ['7788', '1299']); assert.deepEqual(ownCards(''), []); assert.deepEqual(ownCards('Click: 90 123 45 67'), []);
  assert.equal(editor(Buffer.from('xx Adobe Photoshop 25.0 (Windows) xx')), 'Adobe Photoshop'); assert.equal(editor(Buffer.from('Photoshop 3.0 8BIM')), '', "oddiy JPEG'dagi belgi tahrir izi emas"); assert.equal(editor(Buffer.from('a'), 'Canva | Canva'), 'Canva'); assert.equal(editor(Buffer.from('a'), 'Skia/PDF m159'), ''); assert.match(editor(Buffer.from('digitalSourceType/trainedAlgorithmicMedia')), /intellekt/);
  const png = Buffer.alloc(40); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(800, 16); png.writeUInt32BE(600, 20); assert.equal(pixels(png), 480000); assert.equal(pixels(Buffer.from('ffd8ffc0001108025803200000000000', 'hex')), 480000); assert.equal(pixels(Buffer.from('salom')), 0);
});

// ---------- Server orqali ----------
const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40)]), one = () => Buffer.concat([png, randomBytes(8)]);
const ok = r => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; }, no = (r, status = 400) => assert.equal(r.status, status, JSON.stringify(r.body));
/** Haqiqiy chekdagi kabi matn, hozirgi vaqt bilan. */
const text = (o = {}) => { const t = new Date((o.t ?? Date.now()) + 5 * 36e5).toISOString(), x = { from: '3456', to: '7788', sum: '300 000', id: '44819' + String(Math.random()).slice(2, 9), ...o }; return `O'tkazma muvaffaqiyatli bajarildi\n${x.sum} so'm\nYuboruvchi karta 8600 12** **** ${x.from}\nQabul qiluvchi karta 9860 01** **** ${x.to}\nSana va vaqt ${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)} ${t.slice(11, 19)}\nTranzaksiya raqami ${x.id}`; };
async function site() {
  let next = ''; const s = await start({ reader: { read: async () => ({ text: typeof next === 'function' ? await next() : next, info: '' }), close: async () => {} } }), t = s.teacher;
  const card = pay => t('PUT', '/api/settings', { card: { pay } }); ok(await card('8600 1111 2222 7788, Karimova N.')); ok(await t('POST', '/api/admin/groups', { name: '1-guruh', price: 300000 }));
  const st = []; for (const n of ['Aliyev Vali', 'Karimova Nodira']) { const c = await s.addStudent(n + ' 1-guruh'); c.id = ok(await c('GET', '/api/me')).user.id; st.push(c); }
  s.app.tutor.tick(true); // oylik hisoblanadi
  return { s, t, st, card, mine: async c => ok(await c('GET', '/api/wallet')), begin: (c, o) => c('POST', '/api/chek', { card: '3456', amount: 300000, ...o }), send: (c, x, file = one()) => { next = x; return c('POST', '/api/chek/upload', file); }, full: async c => ok(await t('GET', '/api/admin/cheks')).cheks.find(x => x.user_id === c.id) };
}

test('chek: karta belgilash, yuborish, ustoz tasdiqlashi va hisob', async () => {
  const { s, t, st: [a, b], card, mine, begin, send, full } = await site();
  try {
    no(await send(a, text()), 409); for (const o of [{ card: '123' }, { card: '8600123412343456' }, { card: 'abcd' }, { card: '7788' }, { amount: 0 }, { amount: 1.5 }, { amount: 'x' }]) no(await begin(a, o));
    const old = ok(await begin(a, { card: '1111' })).chek; assert.equal(old.state, 'ochiq'); assert.equal(ok(await a('DELETE', '/api/chek')).chek, null); ok(await begin(a)); assert.equal((await mine(a)).chek.chek.card, '3456');
    no(await send(a, text(), Buffer.from('<html>'))); assert.equal((await mine(a)).chek.chek.state, 'ochiq', "xato fayl urinish hisoblanmaydi");
    const r = ok(await send(a, text())).chek; assert.deepEqual([r.state, r.ok, r.more, (await full(a)).verdict], ['kutmoqda', true, false, 'mos'], JSON.stringify(r)); assert.equal((await mine(a)).balance, -300000, "ustoz tasdiqlamaguncha hisobga yozilmaydi");
    no(await send(a, text()), 409); no(await begin(a), 409); assert.match(ok(await t('GET', '/api/chat')).messages.at(-1).text, /Aliyev Vali 300 000 so'm uchun to'lov chekini yubordi/); assert.equal(ok(await t('GET', '/api/admin/today')).cheks, 1);
    // Chekni faqat egasi va o'z ustozi ko'radi
    const t2 = s.client(); await t2.login('ustoz.sertifikat', 'sert-parol-1'); const see = async c => (await c('GET', r.file)).status; assert.deepEqual([await see(a), await see(t), await see(b), await see(t2), await see(s.client())], [200, 200, 404, 404, 401]);
    const list = ok(await t('GET', '/api/admin/cheks')); assert.equal(list.cards, true); const id = list.cheks[0].id, url = `/api/admin/cheks/${id}`; assert.equal(ok(await t2('GET', '/api/admin/cheks')).cheks.length, 0);
    for (const x of ['accept', 'reject']) { no(await t2('POST', `${url}/${x}`, { reason: 'x' }), 404); no(await a('POST', `${url}/${x}`, { reason: 'x' }), 403); } no(await a('GET', '/api/admin/cheks'), 403); no(await t('POST', '/api/chek', { card: '3456', amount: 5000 }), 403); no(await t('POST', `${url}/accept`, { amount: -5 })); no(await t('POST', `${url}/reject`, {}));
    const got = ok(await t('POST', `${url}/accept`, {})); assert.equal(got.balance, 0); no(await t('POST', `${url}/accept`, {}), 409); const w = await mine(a); assert.deepEqual([w.balance, w.payments.length, w.payments[0].method, w.payments[0].amount, w.chek.chek], [0, 1, 'karta', 300000, null]); assert.match(w.payments[0].note, /\*3456/);
    // Yozuv o'chirilsa, chek tarixda qoladi
    ok(await t('DELETE', '/api/admin/payments/' + got.id)); assert.equal(ok(await t('GET', '/api/admin/cheks')).done[0].gone, true); assert.equal((await a('GET', r.file)).status, 200);
    ok(await card('Click orqali')); ok(await begin(a)); assert.equal(ok(await send(a, text())).chek.ok, false); assert.equal((await full(a)).verdict, 'noaniq', "ustoz kartasi to'liq yozilmagan"); ok(await card('')); no(await begin(b), 409);
    // O'quvchi o'chirilsa, cheki ham diskdan o'chadi
    const f = (await mine(a)).chek.chek.file; ok(await t('DELETE', '/api/admin/students/' + a.id)); assert.equal((await t('GET', f)).status, 404); assert.ok(!existsSync(path.join(s.dir, f)));
  } finally { await s.stop(); }
});

test('chek: takror, rad etish, qayta yuborish va o\'qilmagan rasm', async () => {
  const { s, t, st: [a, b], mine, begin, send, full } = await site();
  try {
    const same = text(), file = one(), bad = async c => (await full(c)).checks.filter(x => x.ok === false).map(x => x.k); ok(await begin(a)); ok(await begin(b)); assert.equal(ok(await send(a, same, file)).chek.ok, true);
    // Birovning cheki: o'sha fayl, o'sha raqamli boshqa skrinshot, raqami o'qilmagan nusxa
    let r = ok(await send(b, same, file)).chek; assert.deepEqual([r.ok, await bad(b), r.more, (await full(b)).verdict], [false, ['raqam'], true, 'shubhali']);
    // Soxta deb topilgani ham, sababi ham o'quvchiga bormaydi: javob o'qilmagan chekniki bilan bir xil ko'rinadi
    const keys = ['amount', 'at', 'card', 'decided', 'file', 'gone', 'id', 'more', 'ok', 'reason', 'sent', 'state', 'tries'], fake = (await mine(b)).chek.chek; assert.deepEqual(Object.keys(fake).sort(), keys); assert.deepEqual(Object.keys(r).sort(), keys); assert.doesNotMatch(JSON.stringify([r, await mine(b), ok(await b('GET', '/api/chat'))]), /shubhali|soxta|Aliyev|verdict|checks/i);
    const first = r.file; r = ok(await send(b, same)).chek; assert.deepEqual(await bad(b), ['raqam']); assert.equal((await b('GET', first)).status, 404, 'almashtirilgan rasm saqlanmaydi'); r = ok(await send(b, same.replace(/Tranz.*/, ''))).chek; assert.deepEqual(await bad(b), ['raqam']);
    const x = ok(await t('GET', '/api/admin/cheks')).cheks.find(c => c.user_id === b.id); assert.match(x.twin, /^Aliyev Vali, /); assert.equal(x.tries, 3);
    ok(await send(b, text({ from: '9012', sum: '30 000' }))); assert.deepEqual(await bad(b), ['karta', 'summa']); assert.equal(ok(await t('GET', '/api/admin/cheks')).cheks.find(c => c.user_id === b.id).seen, 30000, 'ustozga chekdagi summa chiqadi'); r = ok(await send(b, '')).chek; assert.deepEqual([r.ok, r.more, r.tries, (await full(b)).verdict], [false, false, 5, 'noaniq']); assert.deepEqual(Object.keys(r).sort(), keys); no(await send(b, text()), 409);
    ok(await t('POST', `/api/admin/cheks/${x.id}/reject`, { reason: 'Pul tushmagan' })); const w = await mine(b); assert.deepEqual([w.chek.chek, w.chek.rejected.reason, w.balance], [null, 'Pul tushmagan', -300000]); assert.deepEqual(Object.keys(w.chek.rejected).sort(), keys); assert.match(ok(await b('GET', '/api/chat')).messages.at(-1).text, /qabul qilinmadi.*Pul tushmagan/);
    // Karta belgilashdan oldin to'langan eski chek
    ok(await begin(b)); ok(await send(b, text({ t: Date.now() - 36e5 }))); assert.deepEqual(await bad(b), ['vaqt']);
    // O'qilayotganda o'quvchi bekor qilsa yoki ikki marta bossa, bittasi o'tadi
    ok(await t('POST', `/api/admin/cheks/${ok(await t('GET', '/api/admin/cheks')).cheks.find(c => c.user_id === a.id).id}/accept`, { amount: 250000 })); assert.equal((await mine(a)).balance, -50000);
    ok(await begin(a)); const slow = () => new Promise(r => setTimeout(() => r(text()), 150)), two = await Promise.all([send(a, slow), send(a, slow)]); assert.deepEqual(two.map(r => r.status).sort(), [200, 409]);
    // Biriktirilmagan fayllar tozalanadi, cheklar qoladi
    const f = (await mine(a)).chek.chek.file; s.app.db.prepare('UPDATE hw_files SET at=?').run(Date.now() - 2 * 864e5); s.app.tutor.tick(true); assert.deepEqual([(await a('GET', f)).status, (await b('GET', f)).status], [200, 404]);
    assert.equal(readdirSync(path.join(s.dir, 'uploads')).length, s.app.db.prepare("SELECT COUNT(*) AS n FROM cheks WHERE file<>''").get().n, 'ortiqcha fayl qolmaydi');
  } finally { await s.stop(); }
});

test('chek: muddati o\'tib yopilgan o\'quvchi ham chek yubora oladi, tasdiqlansa sayt ochiladi', async () => {
  const { s, t, st: [a], mine, begin, send } = await site();
  try {
    // Qulf qoidasi kunga bog'liq, bu yerda esa qarzi bor o'quvchi yopilgan deb olinadi
    const real = s.app.tutor.payOf; s.app.tutor.payOf = id => ({ ...real(id), locked: s.app.tutor.balance(id) < 0 }); no(await a('GET', '/api/homework'), 423);
    const debt = -(await mine(a)).balance; ok(await begin(a, { amount: debt })); const r = ok(await send(a, text({ sum: String(debt) }))).chek; assert.equal(r.ok, true); assert.equal((await a('GET', r.file)).status, 200);
    ok(await t('POST', `/api/admin/cheks/${r.id}/accept`, {})); assert.equal((await a('GET', '/api/homework')).status, 200);
  } finally { await s.stop(); }
});

test('chek: haqiqiy rasmdan o\'qish (Tesseract)', async () => {
  const r = createReader({ timeout: 30e3 });
  try {
    const { text: t } = await r.read(path.join(import.meta.dirname, 'chek-namuna.png')), p = parse(t, NOW); assert.deepEqual(p.cards.map(c => [c.n, c.role]), [['3456', 'from'], ['7788', 'to']], t); assert.ok(p.amounts.includes(300000)); assert.equal(judge(p, want, own, { now: NOW }).verdict, 'mos', t);
    const broken = path.join(mkdtempSync(path.join(tmpdir(), 'bio-')), 'x.png'); writeFileSync(broken, one()); assert.equal((await r.read(broken)).text, '', "buzuq rasm xato bermaydi"); rmSync(path.dirname(broken), { recursive: true });
  } finally { await r.close(); }
});
