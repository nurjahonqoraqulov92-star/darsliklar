// To'lov cheki: o'quvchi avval qaysi kartadan to'lashini belgilaydi, keyin chekni yuboradi, Jarvis ularni solishtiradi.
// Muhim: rasmga qarab pul haqiqatan tushganini isbotlab bo'lmaydi. Shuning uchun Jarvis xulosa beradi, pulni hisobga ustoz yozadi.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Limiter } from './auth.js';

export const CHEK_SCHEMA = `
-- ochiq: karta belgilandi, chek hali yo'q. kutmoqda: chek keldi, ustoz qarori kutilmoqda. card: kartaning oxirgi 4 raqami, to'liq raqam saqlanmaydi
CREATE TABLE IF NOT EXISTS cheks(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, card TEXT NOT NULL, amount INTEGER NOT NULL, at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'ochiq' CHECK(state IN ('ochiq','kutmoqda','qabul','rad')), file TEXT NOT NULL DEFAULT '', sha TEXT NOT NULL DEFAULT '', sent INTEGER, tries INTEGER NOT NULL DEFAULT 0,
  verdict TEXT NOT NULL DEFAULT '', checks TEXT NOT NULL DEFAULT '[]', txid TEXT NOT NULL DEFAULT '', stamp TEXT NOT NULL DEFAULT '', paid INTEGER, app TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '', payment_id INTEGER REFERENCES payments(id) ON DELETE SET NULL, decided INTEGER);
CREATE INDEX IF NOT EXISTS cheks_user ON cheks(user_id, id);
CREATE INDEX IF NOT EXISTS cheks_state ON cheks(state);
`;

const TZ = 5 * 36e5, MIN = 60e3, DAY = 864e5, TRIES = 5;
const two = n => String(n).padStart(2, '0');
const money = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + " so'm";
const when = t => { const s = new Date(t + TZ).toISOString(); return `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}, ${s.slice(11, 16)}`; };

// ---------- Chek matnini tushunish ----------
// Yulduzcha va nuqtalarni rasmdan o'qishda ko'pincha o'xshash harfga almashtirib yuboradi: "•••• 3456" → "соо. 3456"
const MASK = '[*•●∙·.…°#xXхХoOоОcCсСeEеЕ"«»\'~-]';
const FROM = /yubor|jo.?nat|kimdan|to.?lovchi|kartadan|отправ|плательщ|с карты|откуда|списан|\bfrom\b|sender|payer/iu;
const TO = /qabul|oluvchi|kimga|kartaga|получат|на карту|куда|зачислен|\bto\b|recipient|receiver|beneficiary/iu;
const OTHER = /tele?fon|телефон|phone|\+?\s?998[\s(]?\d\d|terminal|терминал|merchant|мерчант|stir\b|инн\b|mfo\b|мфо\b|hisob raqam|р\/с|счет|счёт/iu;
const near = (a, b) => [...a].filter((c, i) => c !== b[i]).length <= 1; // bitta raqami noto'g'ri o'qilgan bo'lishi mumkin

/** Kartalarning oxirgi 4 raqami va roli ('from', 'to' yoki noma'lum). */
function cardsOf(lines) {
  const out = [], full = /(?<!\d)(?:8600|9860|5614|6262|4\d{3}|5[1-5]\d\d)(?:[ -]?\d{4}){2}[ -]?(\d{4})(?!\d)/g;
  const masked = new RegExp(`(?<!\\d)(?:\\d{4})[ ]?(?:\\d{0,4})(?:${MASK}|\\s){2,20}(\\d{4})(?![\\d:])`, 'gu'), short = new RegExp(`(?:^|[\\s(:])(?:[*•●]|${MASK}{2,12})\\s{0,2}(\\d{4})(?![\\d:]|[ .,]\\d{3}(?!\\d))`, 'gu');
  const roleAt = (i, before = '') => {
    const at = s => { const f = s.search(FROM), t = s.search(TO); return f < 0 && t < 0 ? null : f < 0 ? 'to' : t < 0 ? 'from' : f < t ? 'from' : 'to'; };
    if (before && at(before)) return at(before); if (at(lines[i])) return at(lines[i]);
    for (let j = i - 1; j >= Math.max(0, i - 3); j--) { if (at(lines[j])) return at(lines[j]); if (out.some(c => c.line === j)) return null; }
    return null;
  };
  lines.forEach((l, i) => {
    if (OTHER.test(l)) return; const seen = new Set(), put = m => { const n = m[1]; if (!seen.has(n)) { seen.add(n); out.push({ n, line: i, role: roleAt(i, l.slice(0, m.index)) }); } };
    for (const re of [full, masked, short]) for (const m of l.matchAll(re)) put(m);
    // Yulduzchasi umuman o'qilmagan qator: "Yuboruvchi karta 3456"
    if (!seen.size && /kart|карт|card/iu.test(l) && !/:\d\d|№|номер чека/u.test(l)) { const m = /(?:^|\D)(\d{4})\s*$/.exec(l); if (m) put(m); }
  });
  return out;
}

const CUR = "(?:s[o0]\\s?[‘’ʻʼ`'\"]?\\s?(?:m|rn)|[sс][uу][mм]|[сc][уyў][мm]|uzs)(?!\\p{L})", NUM = "(\\d{1,3}(?:[ .,’']\\d{3})+|\\d+)(?:[.,]\\d{2})?(?!\\d)";
const toNumber = s => Number(s.replace(/\D/g, ''));
/** Chekdagi pul miqdorlari. Kartadagi qoldiq hisobga olinmaydi. */
function amountsOf(lines) {
  const out = [], use = lines.filter(l => !/balans|qoldiq|остаток|баланс|доступно|balance/iu.test(l));
  for (const l of use) for (const m of l.matchAll(new RegExp(`(?<![\\d.,*])${NUM}\\s*${CUR}|(?<!\\p{L})${CUR}\\s*${NUM}`, 'giu'))) out.push(toNumber(m[1] ?? m[2]));
  if (!out.length) use.forEach((l, i) => { if (/summa|сумма|amount|jami|итого|total/iu.test(l)) for (const x of [l, use[i + 1] ?? '']) { const m = new RegExp(`(?<![\\d.,*:])${NUM}(?![:.])`, 'u').exec(x); if (m) { out.push(toNumber(m[1])); break; } } });
  return [...new Set(out.filter(n => n >= 100 && n <= 1e9))];
}

const MONTHS = [/^(yan|янв|jan)/, /^(fev|фев|feb)/, /^(mar|мар)/, /^(apr|апр)/, /^(may|ма[йя])/, /^(iyun|июн|jun)/, /^(iyul|июл|jul)/, /^(avg|авг|aug)/, /^(sen|сен|sep)/, /^(okt|окт|oct)/, /^(noy|ноя|nov)/, /^(dek|дек|dec)/];
/** To'lov vaqti (Toshkent soati). Telefon tepasidagi soat emas, sana bilan birga yozilgani olinadi. */
function timesOf(lines, now) {
  const today = new Date(now + TZ).toISOString().slice(0, 10), out = [];
  const day = (y, m, d) => { const s = `${y}-${two(m)}-${two(d)}`, t = Date.parse(s + 'T00:00:00Z'); return m >= 1 && m <= 12 && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s ? s : null; };
  const word = w => MONTHS.findIndex(re => re.test(w.toLowerCase())) + 1;
  const guess = (m, d) => { const y = +today.slice(0, 4), s = day(y, m, d); return s && Date.parse(s) > Date.parse(today) + DAY ? day(y - 1, m, d) : s; };
  const KINDS = [
    [/(?<!\d)(20\d\d)[./-](\d{1,2})[./-](\d{1,2})(?!\d)/gu, m => day(+m[1], +m[2], +m[3])],
    [/(?<![\d.])(\d{1,2})[./-](\d{1,2})[./-](20\d\d|\d\d)(?![\d.])/gu, m => day(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1])],
    [/(?<!\d)(\d{1,2})[\s-]{0,2}(\p{L}{3,10})\.?,?(?:\s*(20\d\d))?/gu, m => { const k = word(m[2]); return k ? m[3] ? day(+m[3], k, +m[1]) : guess(k, +m[1]) : null; }],
    [/(?<!\p{L})(\p{L}{3,10})\.?\s+(\d{1,2}),?\s+(20\d\d)/gu, m => { const k = word(m[1]); return k ? day(+m[3], k, +m[2]) : null; }],
    [/(?<!\p{L})(bugun|сегодня|today)(?!\p{L})/giu, () => today],
  ];
  const clock = s => /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?![\d:])/.exec(s);
  lines.forEach((l, i) => {
    for (const [re, get] of KINDS) for (const m of l.matchAll(re)) {
      const d = get(m); if (!d) continue;
      const c = clock(l.slice(0, m.index) + ' | ' + l.slice(m.index + m[0].length)) ?? clock(lines[i + 1] ?? '');
      out.push(c ? { day: d, t: Date.parse(`${d}T${two(c[1])}:${c[2]}:${c[3] ?? '00'}Z`) - TZ, exact: !!c[3] } : { day: d, t: null });
    }
  });
  return out.sort((a, b) => (b.t !== null) - (a.t !== null));
}

/** To'lov raqami. O va 0, l va 1 rasmda bir xil ko'ringani uchun tenglashtiriladi. */
function idOf(lines) {
  const label = /tran[sz]a[kc]|транзакц|чек|\bchek|kvitan|квитанц|(?:to.?lov|o.?tkazma|operatsiya|amaliyot)\s+(?:id|raqam)|номер\s+(?:операц|плат|перев|докум)|\bid\b|\brrn\b|\bref|receipt|№/iu, token = /(?<![\p{L}\d*•.:])([a-z\d]{6,40}(?:-[a-z\d]{2,20}){0,5})(?![\p{L}\d*•:]|\.\d)/giu;
  const pick = l => { if (!l || OTHER.test(l)) return ''; for (const m of l.matchAll(token)) if (m[1].replace(/\D/g, '').length >= 6) return m[1].toLowerCase().replace(/-/g, '').replace(/o/g, '0').replace(/[li]/g, '1'); return ''; };
  for (let i = 0; i < lines.length; i++) if (label.test(lines[i])) { const n = pick(lines[i]) || pick(lines[i + 1]); if (n) return n; }
  return '';
}

const BAD = /rad etil|bekor qilin|muvaffaqiyatsiz|отклон|отмен[её]н|неуспеш|не\s?(?:был\s)?(?:выполнен|провед|исполнен)|failed|declined|cancell?ed|kutilmoqda|jarayonda|в обработке|в ожидании|ожидает|pending|processing/iu;
const GOOD = /muvaff?aq|muvofaq|муваффақ|успеш|выполнен|исполнен|провед[её]н|bajarildi|oshirildi|o.?tkazildi|to.?landi|оплачен|success|completed/iu;
const APPS = [['Click', /\bclick\b/iu], ['Payme', /\bpay\s?me\b/iu], ['Uzum Bank', /\buzum\b/iu], ['Paynet', /\bpaynet\b/iu], ['Anorbank', /anor\s?bank/iu], ['TBC', /\btbc\b/iu], ['Hamkorbank', /hamkor/iu], ['Ipak Yo\'li', /ipak\s?yo/iu], ['Kapitalbank', /kapital\s?bank/iu]];

/** Chek matnidan kerakli ma'lumotlarni ajratadi. */
export function parse(text, now = Date.now()) {
  const lines = String(text).slice(0, 20000).replace(/[\u00a0\u2000-\u200b\u202f]/g, ' ').split('\n').map(s => s.trim()).filter(Boolean), all = lines.join('\n');
  return { cards: cardsOf(lines), amounts: amountsOf(lines), times: timesOf(lines, now), txid: idOf(lines), done: BAD.test(all) ? false : GOOD.test(all) ? true : null, app: APPS.find(([, re]) => re.test(all))?.[0] ?? '' };
}

/** Faylda rasm muharriri qoldirgan iz. Iz yo'qligi hech narsani isbotlamaydi: skrinshot izni o'chiradi. */
export function editor(bytes, info = '') {
  const s = bytes.toString('latin1') + '\n' + info;
  if (/trainedAlgorithmicMedia/i.test(s)) return "sun'iy intellekt";
  return /Adobe Photoshop|PicsArt|Snapseed|Pixelmator|Photopea|Paint\.NET|Adobe Lightroom|Adobe Illustrator|CorelDRAW|Affinity Photo|PhotoDirector|Figma|Inkscape/i.exec(s)?.[0] ?? /\b(GIMP) \d/.exec(s)?.[1] ?? /\b(Canva|iLovePDF|Sejda|PDFescape|Smallpdf|Microsoft® Word|LibreOffice|Foxit PDF Editor|Acrobat Pro)\b/i.exec(info)?.[1] ?? '';
}

/** Ustozning to'lov ma'lumotidan kartalarining oxirgi 4 raqami. */
export const ownCards = pay => [...String(pay ?? '').matchAll(/(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?(\d{4})(?!\d)|[*•]\s?(\d{4})(?!\d)/g)].map(m => m[1] ?? m[2]);

/** p: parse() natijasi. want: { card, amount, at } oldindan belgilangani. dup: shu chek avval yuborilganmi. */
export function judge(p, want, own, { now = Date.now(), dup = false, trace = '' } = {}) {
  const checks = [], put = (k, ok, text, more) => checks.push({ k, ok, text, ...more }), all = [...new Set(p.cards.map(c => c.n))], by = r => p.cards.find(c => c.role === r)?.n;
  const has = all.includes(want.card), mine = all.find(n => own.includes(n)), rest = p.cards.filter(c => c.n !== want.card && !own.includes(c.n));

  const sender = by('from') && !own.includes(by('from')) ? by('from') : rest.find(c => c.role !== 'to' && (mine || rest.length > 1))?.n;
  if (has) put('karta', true, `Yuborgan karta mos: *${want.card}`);
  else if (sender && !near(sender, want.card)) put('karta', false, `Chekda *${sender} karta turibdi, oldindan esa *${want.card} belgilangan`);
  else put('karta', null, `Chekda *${want.card} karta ko'rinmadi yoki o'qilmadi`);

  const receiver = by('to') && by('to') !== want.card ? by('to') : rest.find(c => c.role !== 'from' && (has || rest.length > 1))?.n;
  if (!own.length) put('qabul', null, "Ustozning karta raqami saytda to'liq yozilmagan, pul kimga ketgani tekshirilmadi");
  else if (mine) put('qabul', true, `Pul ustozning *${mine} kartasiga yuborilgan`);
  else if (receiver && !own.some(n => near(receiver, n))) put('qabul', false, `Pul *${receiver} kartaga ketgan, bu ustozning kartasi emas`);
  else put('qabul', null, "Pul qaysi kartaga ketgani ko'rinmadi yoki o'qilmadi");

  if (p.amounts.includes(want.amount)) put('summa', true, `Summa mos: ${money(want.amount)}`);
  else if (p.amounts.length) put('summa', false, `Chekda ${money(Math.max(...p.amounts))}, oldindan esa ${money(want.amount)} belgilangan`, { seen: Math.max(...p.amounts) });
  else put('summa', null, "Summa o'qilmadi");

  // Bank va server soati biroz farq qilishi mumkin
  const exact = p.times.filter(x => x.t !== null), fits = exact.find(x => x.t >= Math.floor(want.at / MIN) * MIN - 3 * MIN && x.t <= now + 5 * MIN), dayOf = t => new Date(t + TZ).toISOString().slice(0, 10), only = p.times[0];
  if (fits) put('vaqt', true, `To'lov vaqti mos: ${when(fits.t)}`);
  else if (exact.length) put('vaqt', false, exact[0].t > now ? `Chekdagi vaqt hali kelmagan: ${when(exact[0].t)}` : `To'lov ${when(exact[0].t)} da qilingan, karta esa keyin, ${when(want.at)} da belgilangan`);
  else if (only && (only.day < dayOf(want.at) || only.day > dayOf(now))) put('vaqt', false, `Chekdagi sana mos emas: ${only.day.split('-').reverse().join('.')}`);
  else put('vaqt', null, only ? "Sanasi mos, lekin soati ko'rinmadi" : "To'lov vaqti o'qilmadi");

  if (dup) put('raqam', false, 'Bu chek saytga oldin ham yuborilgan'); else put('raqam', p.txid ? true : null, p.txid ? 'Chek raqami saytda birinchi marta uchradi' : "Chek raqami o'qilmadi");
  if (p.done === false) put('holat', false, "Chekda to'lov tugamagani yoki rad etilgani yozilgan"); else if (p.done) put('holat', true, "Chekda to'lov bajarilgani yozilgan");
  if (trace) put('tahrir', false, `Fayl tahrirlangan (${trace}). Asl skrinshot yoki ilovadan olingan chek kerak`);

  const good = k => checks.find(c => c.k === k).ok === true;
  return { verdict: checks.some(c => c.ok === false) ? 'shubhali' : ['karta', 'qabul', 'summa', 'vaqt'].every(good) ? 'mos' : 'noaniq', checks, paid: fits?.t ?? null };
}

// ---------- Marshrutlar ----------
export function chekRoutes({ db, tx, all, get, run, str, bad, HttpError, tutor, notice, log, removeUnused, dataDir, reader }) {
  const reads = new Limiter(15, 36e5), missing = () => new HttpError(409, "To'lov kartasini qaytadan belgilang");
  const only = user => { if (user.role !== 'student') throw new HttpError(403, "Bu bo'lim o'quvchilar uchun"); };
  const live = id => get("SELECT * FROM cheks WHERE user_id=? AND state IN ('ochiq','kutmoqda') ORDER BY id DESC LIMIT 1", id);
  const view = c => !c ? null : { id: c.id, card: c.card, amount: c.amount, at: c.at, state: c.state, file: c.file, sent: c.sent, verdict: c.verdict, app: c.app, reason: c.reason, decided: c.decided, tries: c.tries, gone: c.state === 'qabul' && !c.payment_id, more: c.state === 'kutmoqda' && c.verdict !== 'mos' && c.tries < TRIES, checks: JSON.parse(c.checks).map(({ k, ok, text }) => ({ k, ok, text })) };
  /** O'quvchi ko'radigani. Nimasi mos kelmagani unga aytilmaydi: javobda ham bo'lmaydi, faqat "o'tdi" yoki "o'qilmadi". Sababini ustoz ko'radi. */
  const short = c => { const v = view(c); if (!v) return v; const { verdict, checks, app, ...rest } = v; return { ...rest, ok: verdict === 'mos' }; };
  /** O'quvchining "To'lovlarim" sahifasi uchun. Ustoz kartasi faqat to'lov kartasi belgilangandan keyin chiqadi. */
  const mine = user => { const now = live(user.id), last = now ? null : get("SELECT * FROM cheks WHERE user_id=? ORDER BY id DESC LIMIT 1", user.id);
    return { chek: short(now), rejected: last?.state === 'rad' && last.decided > Date.now() - 7 * DAY ? short(last) : null, card: get('SELECT card FROM cheks WHERE user_id=? ORDER BY id DESC LIMIT 1', user.id)?.card ?? '' }; };

  /** Shu chek boshqa to'lov uchun ishlatilganmi: fayli, raqami yoki vaqti va summasi bir xil. */
  function used(c, sha, p, stamp) {
    const others = all("SELECT id, user_id, sha, txid, stamp, state FROM cheks WHERE id<>? AND state IN ('kutmoqda','qabul','rad') AND (sha=? OR (txid<>'' AND txid=?) OR (stamp<>'' AND stamp=?)) ORDER BY id", c.id, sha, p.txid, stamp);
    return others.find(o => !(o.state === 'rad' && o.user_id === c.user_id) && (o.sha === sha
      || (p.txid && o.txid === p.txid && !(stamp && o.stamp && o.stamp !== stamp)) // vaqti boshqa bo'lsa, bu to'lov emas, xizmat raqami
      || (stamp && o.stamp === stamp && !(p.txid && o.txid && o.txid !== p.txid))));
  }

  /** Yuklangan chekni o'qiydi, tekshiradi va ustozga yuboradi. */
  async function send(user, upload) {
    only(user); const c = live(user.id); if (!c) throw missing();
    if (c.state === 'kutmoqda' && c.verdict === 'mos') throw new HttpError(409, 'Chekingiz qabul qilingan, ustoz tasdiqlashini kuting');
    if (c.tries >= TRIES) throw new HttpError(409, "Chek ko'p marta almashtirildi. Endi ustoz o'zi ko'radi.");
    const k = String(user.id); if (reads.blocked(k)) throw new HttpError(429, "Chek juda ko'p yuborildi. Bir soatdan keyin urinib ko'ring."); reads.hit(k);
    const { url } = await upload(); tutor.uploaded(url, user); let kept = false;
    try {
      if (url.endsWith('.gif')) throw bad('Chekni PNG, JPG yoki PDF qilib yuboring');
      const file = path.join(dataDir, 'uploads', path.basename(url)), bytes = readFileSync(file), sha = createHash('sha256').update(bytes).digest('hex');
      const { text, info } = await reader.read(file), now = Date.now(), p = parse(text, now), at = p.times.find(x => x.t !== null);
      const stamp = at && p.amounts.length ? `${at.t}|${Math.max(...p.amounts)}|${[...new Set(p.cards.map(x => x.n))].sort()}` : '';
      const r = tx(db, () => {
        const c = live(user.id); if (!c) throw missing(); if (c.tries >= TRIES || (c.state === 'kutmoqda' && c.verdict === 'mos')) throw new HttpError(409, 'Bu chek allaqachon yuborilgan');
        const dup = used(c, sha, p, stamp), j = judge(p, c, ownCards(tutor.teacherOf(user.track)?.pay), { now, dup: !!dup, trace: editor(bytes, info) });
        if (dup) j.checks.find(x => x.k === 'raqam').dup = dup.id;
        run("UPDATE cheks SET state='kutmoqda', file=?, sha=?, sent=?, tries=tries+1, verdict=?, checks=?, txid=?, stamp=?, paid=?, app=? WHERE id=?", url, sha, now, j.verdict, JSON.stringify(j.checks), p.txid, stamp, j.paid, p.app, c.id);
        if (!c.tries) { const t = tutor.teacherId(user.track); if (t) notice(t, `${user.name} ${money(c.amount)} uchun to'lov chekini yubordi. Tekshirib qo'ydim, pul tushganini ko'rib, tasdiqlang.`, { links: [['#/ustoz/tolovlar', "To'lovlar"]] }); }
        return { old: c.file };
      });
      kept = true; if (r.old) removeUnused([r.old]); return mine(user);
    } finally { if (!kept) removeUnused([url]); }
  }

  const theirs = (id, user) => { const c = get("SELECT c.*, u.name FROM cheks c JOIN users u ON u.id=c.user_id WHERE c.id=? AND u.track=? AND c.state<>'ochiq'", id, user.track); if (!c) throw new HttpError(404, 'Chek topilmadi'); if (c.state !== 'kutmoqda') throw new HttpError(409, "Bu chek bo'yicha qaror berilgan"); return c; };
  const routes = [
    ['POST', '/api/chek', 'user', ({ user, body }) => tx(db, () => { only(user);
      const card = String(body.card ?? '').trim(), amount = Number(body.amount), pay = tutor.teacherOf(user.track)?.pay; if (!/^\d{4}$/.test(card)) throw bad('Kartaning faqat oxirgi 4 raqamini yozing');
      if (!Number.isInteger(amount) || amount < 1000 || amount > 1e8) throw bad("To'lov summasini yozing"); if (!pay) throw new HttpError(409, "Ustoz hali karta raqamini yozmagan. To'lovni undan so'rang.");
      if (ownCards(pay).includes(card)) throw bad("Bu ustozning kartasi. O'zingiz to'laydigan kartaning oxirgi 4 raqamini yozing.");
      if (live(user.id)?.state === 'kutmoqda') throw new HttpError(409, 'Avvalgi chekingiz tekshirilmoqda');
      run("DELETE FROM cheks WHERE user_id=? AND state='ochiq'", user.id); run('INSERT INTO cheks(user_id,card,amount,at) VALUES(?,?,?,?)', user.id, card, amount, Date.now()); return mine(user); })],
    ['DELETE', '/api/chek', 'user', ({ user }) => { only(user); run("DELETE FROM cheks WHERE user_id=? AND state='ochiq'", user.id); return mine(user); }],

    ['GET', '/api/admin/cheks', 'teacher', ({ user }) => { const row = "SELECT c.*, u.name, u.class, u.avatar FROM cheks c JOIN users u ON u.id=c.user_id WHERE u.track=? AND c.state", full = c => {
      // Takror chek kimniki ekanini faqat ustoz ko'radi
      const dup = JSON.parse(c.checks).find(x => x.dup)?.dup, who = dup && get('SELECT u.name, c.sent FROM cheks c JOIN users u ON u.id=c.user_id WHERE c.id=? AND u.track=?', dup, user.track);
      return { ...view(c), user_id: c.user_id, name: c.name, class: c.class, avatar: c.avatar, seen: JSON.parse(c.checks).find(x => x.seen)?.seen ?? c.amount, balance: tutor.balance(c.user_id), twin: who ? `${who.name}, ${when(who.sent)}` : '' }; };
      return { cheks: all(row + "='kutmoqda' ORDER BY c.sent", user.track).map(full), done: all(row + " IN ('qabul','rad') ORDER BY c.decided DESC LIMIT 15", user.track).map(full), cards: ownCards(tutor.teacherOf(user.track)?.pay).length > 0 }; }],
    ['POST', '/api/admin/cheks/:id/accept', 'teacher', ({ id, user, body }) => tx(db, () => { const c = theirs(id, user), amount = body.amount === undefined ? c.amount : Number(body.amount), day = new Date((c.paid ?? c.sent) + TZ).toISOString().slice(0, 10);
      if (!Number.isInteger(amount) || amount < 1 || amount > 1e9) throw bad("To'lov summasi noto'g'ri");
      const r = tutor.addPayment({ id: c.user_id, name: c.name }, { amount, method: { Click: 'click', Payme: 'payme' }[c.app] ?? 'karta', day, note: `Chek, *${c.card} kartadan` }); log(user.id, 'Chek qabul qilindi', `${c.name}: ${money(amount)}`);
      run("UPDATE cheks SET state='qabul', payment_id=?, decided=? WHERE id=?", r.id, Date.now(), id); return r; })],
    ['POST', '/api/admin/cheks/:id/reject', 'teacher', ({ id, user, body }) => tx(db, () => { const c = theirs(id, user), reason = str(body.reason, 300, 'Sababi', true);
      run("UPDATE cheks SET state='rad', reason=?, decided=? WHERE id=?", reason, Date.now(), id); log(user.id, 'Chek rad etildi', `${c.name}: ${money(c.amount)}, ${reason}`);
      notice(c.user_id, `Chekingiz qabul qilinmadi (${money(c.amount)}). Sababi: ${reason}`, { links: [['#/tolov', "To'lovlarim"]] }); return { ok: true }; })],
  ];
  return { routes, send, mine, tick: () => { run("DELETE FROM cheks WHERE state='ochiq' AND at<?", Date.now() - 3 * DAY); } };
}
