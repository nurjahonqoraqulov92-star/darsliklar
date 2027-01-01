// Onlayn to'lov: Payme (Merchant API) va Click (SHOP API). Pul tushganini ularning serveri aytadi, sayt kalit, buyurtma va summani tekshirib yozadi.
// Hujjatlar: developer.help.paycom.uz, docs.click.uz/en/shop-api. Kalitlar faqat server sozlamasida (README), bazada va kodda turmaydi.
import { createHash, timingSafeEqual } from 'node:crypto';
import { Limiter } from './auth.js';
import { money, monthWord, dayOf, dayWord } from './repetitor.js';
import { norm, near } from './jarvis.js';

// state Payme'niki bilan bir xil: 0 havola ochilgan, 1 to'lanmoqda, 2 to'landi, -1 bekor, -2 puli qaytarilgan. ptime: tranzaksiyaning Payme'dagi vaqti
export const PAY_SCHEMA = `
CREATE TABLE IF NOT EXISTS pay_orders(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, provider TEXT NOT NULL CHECK(provider IN ('payme','click')), amount INTEGER NOT NULL,
  state INTEGER NOT NULL DEFAULT 0, ext_id TEXT, ptime INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0, performed INTEGER NOT NULL DEFAULT 0, canceled INTEGER NOT NULL DEFAULT 0, reason INTEGER, payment_id INTEGER, at INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS pay_orders_ext ON pay_orders(ext_id) WHERE provider='payme';
CREATE INDEX IF NOT EXISTS pay_orders_user ON pay_orders(user_id, id);
`;
const NAMES = { payme: 'Payme', click: 'Click' }, LIMIT = 12 * 36e5, MIN = 1000, MAX = 1e8;
const same = (a, b) => { const x = createHash('sha256').update(String(a)).digest(), y = createHash('sha256').update(String(b)).digest(); return timingSafeEqual(x, y); };
const md5 = s => createHash('md5').update(s).digest('hex');

/** Server sozlamasidan kalitlarni o'qiydi. Chala kiritilgan tizim o'chiq turadi: tugmasi chiqmaydi. */
export const payKeys = env => ({
  payme: env.PAYME_ID && env.PAYME_KEY ? { id: env.PAYME_ID.trim(), key: env.PAYME_KEY.trim(), url: (env.PAYME_URL || 'https://checkout.paycom.uz').replace(/\/+$/, ''), ikpu: env.PAYME_IKPU?.trim(), pack: env.PAYME_PACKAGE?.trim(), vat: Number(env.PAYME_VAT) || 0 } : null,
  click: env.CLICK_MERCHANT && env.CLICK_SERVICE && env.CLICK_SECRET ? { merchant: env.CLICK_MERCHANT.trim(), service: env.CLICK_SERVICE.trim(), secret: env.CLICK_SECRET.trim() } : null,
});

export function payRoutes({ db, tx, all, get, run, HttpError, bad, tutor, notice, keys }) {
  const perUser = new Limiter(30, 60 * 60e3);
  const order = id => get('SELECT * FROM pay_orders WHERE id=?', id);
  const owner = o => o.user_id && get("SELECT id,name,class,track FROM users WHERE id=? AND role='student'", o.user_id);
  const set = (id, row) => run(`UPDATE pay_orders SET ${Object.keys(row).map(k => k + '=?')} WHERE id=?`, ...Object.values(row), id);
  const teach = (s, text, links = [['#/ustoz/oquvchi/' + s.id, "O'quvchi kartasi"]]) => { const t = tutor.teacherId(s.track); if (t) notice(t, text, { links }); return t; };

  /** Pul tushdi: hisobga yoziladi, o'quvchi va ustozga xabar boradi, qulf bo'lsa ochiladi. */
  function paid(o, s, more = {}) {
    const now = Date.now(), was = tutor.payOf(s.id).locked, name = NAMES[o.provider], r = tutor.addPayment(s, { amount: o.amount, method: o.provider, note: `Onlayn, buyurtma ${o.id}` });
    set(o.id, { state: 2, performed: now, payment_id: r.id, ...more });
    const t = teach(s, `${s.name} (${s.class}) ${name} orqali ${money(o.amount)} to'ladi. Tekshirib, hisobiga yozdim.` + (was && !r.locked ? ' Sayt unga ochildi.' : r.locked ? " Oyligi hali to'liq yopilmadi, sayt yopiq turibdi." : ''));
    if (t) tutor.log(t, `${name} orqali to'lov tushdi`, `${s.name}: ${money(o.amount)}`);
    return now;
  }
  /** Payme pulni qaytardi: hisobdan ham olib tashlanadi. */
  function refunded(o) {
    const s = owner(o), name = NAMES[o.provider]; run('DELETE FROM payments WHERE id=?', o.payment_id); if (!s) return;
    notice(s.id, `${name} orqali to'langan ${money(o.amount)} qaytarildi, hisobingizdan olib tashlandi.`, { links: [['#/tolov', "To'lovlarim"]] });
    const t = teach(s, `${name} ${s.name}ning ${money(o.amount)} to'lovini qaytardi. Hisobidan olib tashladim.`); if (t) tutor.log(t, `${name} to'lovni qaytardi`, `${s.name}: ${money(o.amount)}`);
  }

  // ---------- Payme: JSON-RPC, javob doim HTTP 200, summa tiyinda ----------
  class Rpc extends Error { constructor(code, text = "Amalni bajarib bo'lmaydi", data) { super(text); this.code = code; this.data = data; } }
  const lost = text => new Rpc(-31050, text, 'order_id');
  const late = o => { if (o.state === 1 && Date.now() - o.created > LIMIT) { set(o.id, { state: -1, canceled: Date.now(), reason: 4 }); return order(o.id); } return o; };
  const byExt = id => { const o = get("SELECT * FROM pay_orders WHERE provider='payme' AND ext_id=?", String(id ?? '')); if (!o) throw new Rpc(-31003, 'Tranzaksiya topilmadi'); return late(o); };
  function payable(p) {
    const key = String(p.account?.order_id ?? ''), o = /^\d{1,12}$/.test(key) && order(Number(key)); if (!o || o.provider !== 'payme' || !owner(o)) throw lost('Buyurtma topilmadi');
    if (p.amount !== o.amount * 100) throw new Rpc(-31001, "Summa noto'g'ri");
    if (o.state === 2) throw lost("Buyurtma to'langan"); if (o.state < 0) throw lost('Buyurtma bekor qilingan. Saytdan qaytadan boshlang'); return late(o);
  }
  const METHODS = {
    CheckPerformTransaction(p) { const o = payable(p), k = keys.payme; if (o.state) throw lost("Buyurtma to'lanmoqda");
      return { allow: true, ...(k.ikpu && k.pack ? { detail: { receipt_type: 0, items: [{ title: 'Biologiya darslari', price: p.amount, count: 1, code: k.ikpu, package_code: k.pack, vat_percent: k.vat }] } } : {}) }; },
    CreateTransaction(p) {
      if (typeof p.id !== 'string' || !p.id || p.id.length > 64 || !Number.isSafeInteger(p.time) || p.time <= 0) throw new Rpc(-32600, "So'rov noto'g'ri");
      let o = get("SELECT * FROM pay_orders WHERE provider='payme' AND ext_id=?", p.id);
      if (o) { o = late(o); if (o.state !== 1) throw new Rpc(-31008); } // takroriy so'rov: birinchi javob qaytadi
      else { o = payable(p); if (o.state !== 0) throw new Rpc(-31008); set(o.id, { state: 1, ext_id: p.id, ptime: p.time, created: Date.now() }); o = order(o.id); }
      return { create_time: o.created, transaction: String(o.id), state: 1 };
    },
    PerformTransaction(p) { const o = byExt(p.id); if (o.state === 2) return { transaction: String(o.id), perform_time: o.performed, state: 2 }; const s = owner(o); if (o.state !== 1 || !s) throw new Rpc(-31008); return { transaction: String(o.id), perform_time: paid(o, s), state: 2 }; },
    CancelTransaction(p) { let o = byExt(p.id); if (o.state > 0) { if (o.state === 2) refunded(o); set(o.id, { state: -o.state, canceled: Date.now(), reason: Number.isInteger(p.reason) ? p.reason : null }); o = order(o.id); } return { transaction: String(o.id), cancel_time: o.canceled, state: o.state }; },
    CheckTransaction(p) { const o = byExt(p.id); return { create_time: o.created, perform_time: o.performed, cancel_time: o.canceled, transaction: String(o.id), state: o.state, reason: o.reason }; },
    GetStatement(p) { if (!Number.isFinite(p.from) || !Number.isFinite(p.to)) throw new Rpc(-32600, "So'rov noto'g'ri");
      return { transactions: all("SELECT * FROM pay_orders WHERE provider='payme' AND ext_id IS NOT NULL AND ptime BETWEEN ? AND ? ORDER BY ptime, id", p.from, p.to).map(o => ({ id: o.ext_id, time: o.ptime, amount: o.amount * 100, account: { order_id: String(o.id) }, create_time: o.created, perform_time: o.performed, cancel_time: o.canceled, transaction: String(o.id), state: o.state, reason: o.reason })) }; },
  };
  function payme(method, authorization, raw) {
    let id = null; const fail = e => ({ error: { code: e.code, message: { uz: e.message, ru: e.message, en: e.message }, ...(e.data ? { data: e.data } : {}) }, id });
    try {
      if (method !== 'POST') throw new Rpc(-32300, "So'rov POST bo'lishi kerak");
      let q; try { q = JSON.parse(raw); } catch { throw new Rpc(-32700, "JSON noto'g'ri"); } id = q?.id ?? null;
      const pass = Buffer.from(/^Basic\s+([\w+/=-]+)$/i.exec(authorization ?? '')?.[1] ?? '', 'base64').toString('utf8').replace(/^[^:]*:/, '');
      if (!pass || !same(pass, keys.payme.key)) throw new Rpc(-32504, "Ruxsat yo'q");
      if (typeof q?.method !== 'string' || !q.params || typeof q.params !== 'object') throw new Rpc(-32600, "So'rov noto'g'ri");
      if (!Object.hasOwn(METHODS, q.method)) throw new Rpc(-32601, 'Bunday usul yo\'q', q.method);
      // Muddati o'tgan tranzaksiyaning bekor bo'lgani xato qaytganda ham saqlanib qolsin: xato tx ichidan qiymat bo'lib chiqadi
      const r = tx(db, () => { try { return { ok: METHODS[q.method](q.params) }; } catch (e) { if (e instanceof Rpc) return { no: e }; throw e; } });
      return r.no ? fail(r.no) : { result: r.ok, id };
    } catch (e) { if (e instanceof Rpc) return fail(e); console.error(e); return fail(new Rpc(-32400, 'Serverda xato')); }
  }

  // ---------- Click: avval Prepare (action=0), pul yechilgach Complete (action=1), summa so'mda ----------
  function click(raw) {
    const q = Object.fromEntries(new URLSearchParams(raw)), v = k => q[k] ?? '', k = keys.click, base = { click_trans_id: Number(v('click_trans_id')) || 0, merchant_trans_id: v('merchant_trans_id') }, no = (error, error_note) => ({ ...base, error, error_note });
    try {
      if (v('action') !== '0' && v('action') !== '1') return no(-3, 'Action not found');
      const done = v('action') === '1', sign = md5(v('click_trans_id') + v('service_id') + k.secret + v('merchant_trans_id') + (done ? v('merchant_prepare_id') : '') + v('amount') + v('action') + v('sign_time'));
      if (v('service_id') !== k.service || !same(v('sign_string').toLowerCase(), sign)) return no(-1, 'SIGN CHECK FAILED!');
      return tx(db, () => {
        const o = /^\d{1,12}$/.test(v('merchant_trans_id')) && order(Number(v('merchant_trans_id'))), s = o && o.provider === 'click' && owner(o); if (!s) return no(-5, 'Order does not exist');
        if (o.state === 2) { if (done && o.ext_id !== v('click_trans_id') && Number(v('error')) >= 0) teach(s, `${s.name}: Click ${o.id}-buyurtma uchun ikkinchi marta to'lov yubordi (Click raqami ${v('click_trans_id').slice(0, 30)}). Uni qabul qilmadim, Click kabinetida tekshirib ko'ring.`); return no(-4, 'Already paid'); }
        if (o.state < 0) return no(-9, 'Transaction cancelled');
        if (Number(v('amount')) !== o.amount) return no(-2, 'Incorrect parameter amount');
        if (!done) { set(o.id, { state: 1, ext_id: v('click_trans_id'), created: Date.now() }); return { ...base, merchant_prepare_id: o.id, error: 0, error_note: 'Success' }; }
        if (o.state !== 1 || v('merchant_prepare_id') !== String(o.id)) return no(-6, 'Transaction does not exist');
        if (Number(v('error')) < 0) { set(o.id, { state: -1, canceled: Date.now(), reason: Number(v('error')) }); return no(-9, 'Transaction cancelled'); }
        paid(o, s, { ext_id: v('click_trans_id') }); return { ...base, merchant_confirm_id: o.id, error: 0, error_note: 'Success' };
      });
    } catch (e) { console.error(e); return no(-7, 'Failed to update'); }
  }

  function link(o, origin) {
    const back = origin ? origin + '/#/tolov' : '';
    if (o.provider === 'payme') return `${keys.payme.url}/${Buffer.from([`m=${keys.payme.id}`, `ac.order_id=${o.id}`, `a=${o.amount * 100}`, 'l=uz', back && `c=${back}`].filter(Boolean).join(';')).toString('base64')}`;
    return 'https://my.click.uz/services/pay/?' + new URLSearchParams({ service_id: keys.click.service, merchant_id: keys.click.merchant, amount: o.amount.toFixed(2), transaction_param: String(o.id), ...(back ? { return_url: back } : {}) });
  }

  // ---------- Jarvisning pul haqidagi javoblari: raqamlar bazadan olinadi ----------
  const cap = s => s[0].toUpperCase() + s.slice(1), to = (href, t) => [[href, t]];
  const word = p => p.state === 'tolangan' ? `${monthWord(p.month)} uchun to'lov qilingan` : p.state ? `${monthWord(p.month)} oyligidan ${money(p.left)} to'lanmagan` : `${monthWord(p.month)} uchun oylik hisoblanmagan`;
  const active = track => tutor.people(track).filter(p => p.state === 'faol');
  const LIVE = {
    men(u) { const p = tutor.payOf(u.id), b = tutor.balance(u.id), ways = Object.keys(NAMES).filter(k => keys[k]).map(k => NAMES[k]);
      return { text: cap(word(p)) + '. ' + (b < 0 ? `Jami qarzingiz: ${money(-b)}. ${p.locked ? 'Sayt shu sababli yopilgan, to\'lasangiz ochiladi. ' : p.until ? `${cap(dayWord(p.until))}dan keyin sayt yopiladi. ` : ''}` + (ways.length ? `«To'lovlarim»da ${ways.join(' yoki ')} orqali to'lang: tushganini o'zim tekshirib yozaman. Naqd to'lasangiz, ustozga ayting.` : "Kartadan to'lasangiz, «To'lovlarim»da kartangizni belgilab, chekni yuboring. Naqd to'lasangiz, ustozga ayting.")
        : b > 0 ? `Qarzingiz yo'q, oldindan to'langan: ${money(b)}.` : "Qarzingiz yo'q."), links: to('#/tolov', "To'lovlarim") }; },
    qarz(u) { const ps = active(u.track).map(s => ({ ...s, b: tutor.balance(s.id), p: tutor.payOf(s.id) })), owe = ps.filter(s => s.b < 0).sort((a, b) => a.b - b.b), month = ps.filter(s => s.p.state), full = month.filter(s => s.p.state === 'tolangan').length;
      const top = month.length ? `${cap(monthWord(dayOf()))} oyligini to'laganlar: ${full} / ${month.length}. ` : '';
      return { text: top + (owe.length ? `Qarzi borlar ${owe.length} ta, jami ${money(-owe.reduce((a, s) => a + s.b, 0))}:\n` + owe.slice(0, 25).map(s => `• ${s.name} (${s.class}): ${money(-s.b)}${s.p.locked ? ', sayt yopiq' : ''}`).join('\n') + (owe.length > 25 ? `\nva yana ${owe.length - 25} ta` : '') : "Hozir hech kimning qarzi yo'q."), links: to('#/ustoz/tolovlar', "To'lovlar") }; },
    tushum(u) { const m = dayOf().slice(0, 7), rows = all("SELECT p.method, COUNT(*) AS c, SUM(p.amount) AS n FROM payments p JOIN users u ON u.id=p.user_id WHERE u.track=? AND substr(p.day,1,7)=? GROUP BY p.method ORDER BY n DESC", u.track, m), sum = rows.reduce((a, r) => a + r.n, 0), spent = get('SELECT COALESCE(SUM(amount),0) AS n FROM expenses WHERE track=? AND substr(day,1,7)=?', u.track, m).n, owe = -active(u.track).map(s => tutor.balance(s.id)).filter(b => b < 0).reduce((a, b) => a + b, 0);
      return { text: `${cap(monthWord(m))}da tushdi: ${money(sum)}` + (rows.length ? ` (${rows.map(r => `${NAMES[r.method] ?? r.method}: ${money(r.n)}`).join(', ')}).` : '.') + (spent ? `\nXarajat: ${money(spent)}, qoldi: ${money(sum - spent)}.` : '') + (owe ? `\nHali to'lanmagan qarz: ${money(owe)}.` : "\nQarzdor yo'q."), links: to('#/ustoz/tolovlar', "To'lovlar") }; },
  };
  /** "Aliyev Vali to'ladimi?": ustoz o'quvchining ismini yozib so'rasa. Topilmasa, oddiy javob beriladi. */
  function about(text, user) {
    const words = norm(text).filter(w => w !== 'kim'); if (user.role !== 'teacher' || !words.some(w => /^(tola|tolo|qarz)/.test(w)) || words.some(w => /^(qanday|qanaqa|qaer|qayer)/.test(w))) return null;
    const hit = tutor.people(user.track).map(s => ({ s, n: norm(s.name).filter(t => t.length > 2 && words.some(w => w.startsWith(t) || (t.length > 4 && near(w.slice(0, t.length), t)))).length })).filter(x => x.n), best = Math.max(0, ...hit.map(x => x.n)), list = hit.filter(x => x.n === best).map(x => x.s);
    if (!list.length) return null;
    const line = s => { const p = tutor.payOf(s.id), b = tutor.balance(s.id), last = get('SELECT amount,day,method FROM payments WHERE user_id=? ORDER BY day DESC, id DESC LIMIT 1', s.id); return `${s.name} (${s.class}): ${word(p)}.` + (b < 0 ? ` Jami qarzi ${money(-b)}.` : b > 0 ? ` Oldindan to'lagani ${money(b)}.` : '') + (p.locked ? ' Sayt yopiq.' : '') + (last ? ` Oxirgi to'lov: ${dayWord(last.day)}, ${money(last.amount)}, ${NAMES[last.method] ?? last.method}.` : " Hali to'lov yozilmagan."); };
    return { text: list.slice(0, 6).map(line).join('\n'), links: list.length === 1 ? to('#/ustoz/oquvchi/' + list[0].id, "O'quvchi kartasi") : to('#/ustoz/tolovlar', "To'lovlar") };
  }

  const routes = [
    ['POST', '/api/pay/order', 'user', ({ user, body, origin }) => { if (user.role !== 'student') throw new HttpError(403, "Bu bo'lim o'quvchilar uchun");
      const amount = Number(body.amount), p = body.provider; if (!Object.hasOwn(NAMES, p) || !keys[p]) throw bad("Bu to'lov turi hali ulanmagan"); if (!Number.isInteger(amount) || amount < MIN || amount > MAX) throw bad(`Summa kamida ${money(MIN)} bo'lsin`);
      const k = String(user.id); if (perUser.blocked(k)) throw new HttpError(429, "Juda ko'p urinish bo'ldi, birozdan keyin qayta urinib ko'ring"); perUser.hit(k);
      const old = get('SELECT * FROM pay_orders WHERE user_id=? AND provider=? AND amount=? AND state=0 AND at>? ORDER BY id DESC LIMIT 1', user.id, p, amount, Date.now() - 864e5);
      if (old) run('UPDATE pay_orders SET at=? WHERE id=?', Date.now(), old.id);
      return { url: link(old ?? order(Number(run('INSERT INTO pay_orders(user_id,provider,amount,at) VALUES(?,?,?,?)', user.id, p, amount, Date.now()).lastInsertRowid)), origin) }; }],
  ];
  return { routes, payme, click, on: name => !!keys[name], live: (kind, user) => LIVE[kind](user), about,
    /** O'quvchi sahifasi uchun: qaysi tugmalar chiqadi va javobi kutilayotgan to'lov bormi. */
    online: user => ({ online: Object.keys(NAMES).filter(k => keys[k]), waiting: !!get('SELECT 1 FROM pay_orders WHERE user_id=? AND state IN (0,1) AND at>?', user.id, Date.now() - 15 * 60e3) }),
    /** Ustoz to'lovni qo'lda o'chirayotganda: Payme'niki faqat Payme'da qaytariladi, aks holda ikki hisob har xil bo'lib qoladi. */
    dropped(paymentId) { const o = get('SELECT * FROM pay_orders WHERE payment_id=? AND state=2', paymentId); if (!o) return; if (o.provider === 'payme') throw new HttpError(409, "Bu pul Payme orqali kelgan. Uni Payme kabinetida qaytaring, saytdan o'zi o'chadi."); set(o.id, { state: -2, canceled: Date.now() }); },
    tick() { run('DELETE FROM pay_orders WHERE state=0 AND at<?', Date.now() - 7 * 864e5); for (const o of all("SELECT * FROM pay_orders WHERE provider='payme' AND state=1")) late(o); } };
}
