// O'quvchi kabineti: bosh sahifa, davomat, uy vazifa, to'lovlar.
import { h, fill, api, toast, act, area, fact, tag, guard, attach, fileList, money, dayName, moment, PAY, balanceTag, payTag, confetti, field, monthName, cover } from './ui.js';
import { avatar } from './profile.js';
import { chekBlock } from './chek.js';
import { HW, visitsBlock, dueName, moneyInput, number } from './repetitor.js';

const link = (href, t, cls) => h('a', { href, class: cls }, t);
const NAMES = { ...HW, yangi: ['Topshirilmagan', 'mid'], otgan: ["Muddati o'tgan", 'low'], topshirildi: ['Tekshirilmoqda', 'done'], qaytarildi: ['Qayta ishlang', 'low'], tekshirildi: ['Baholangan', 'good'] };
const hwTag = x => tag(x.state === 'tekshirildi' ? `${x.score} ball` : NAMES[x.state][0], x.state === 'tekshirildi' && x.score < 50 ? 'mid' : NAMES[x.state][1]);
/** "3 soat qoldi" kabi: o'quvchi sanani hisoblab o'tirmasin. */
const left = (t, now) => { const m = Math.round((t - now) / 60e3); return m <= 0 ? '' : m < 60 ? `${m} daqiqa qoldi` : m < 48 * 60 ? `${Math.round(m / 60)} soat qoldi` : `${Math.round(m / 1440)} kun qoldi`; };
const hwRow = now => x => h('li', {}, h('div', { class: 'grow' }, link('#/vazifalar/' + x.id, h('strong', {}, x.title)), h('small', { class: 'muted block' }, `Muddati: ${moment(x.due)}`, (x.state === 'yangi' || x.state === 'qaytarildi') && x.due > now && `, ${left(x.due, now)}`)), hwTag(x));

/** Ustoz tanishtiruvi: o'quvchi va ustozning o'zi (sozlamalarda namuna) ko'radi. */
export function teacherCard(t) {
  if (!t) return null; const rows = [t.phone && ['Telefon', h('a', { href: 'tel:' + t.phone }, t.phone)], t.telegram && ['Telegram', h('a', { href: 'https://t.me/' + t.telegram, target: '_blank', rel: 'noopener' }, '@' + t.telegram)], t.address && ['Manzil', t.address], t.hours && ['Ish vaqti', t.hours]].filter(Boolean);
  return h('section', { class: 'panel teacher-card' }, h('div', { class: 'by' }, avatar(t, { size: 'lg' }), h('div', {}, h('small', { class: 'muted' }, 'Ustozingiz'), h('h2', {}, t.name), t.skill && h('p', { class: 'muted' }, t.skill))), t.about && h('p', { class: 'pre' }, t.about), rows.length > 0 && h('dl', { class: 'facts-list' }, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));
}

/** Oxirgi darslar qisqa turadi, qolgani so'ralganda ochiladi. */
function came(c, all = false) { const box = h('div'), some = c.visits.slice(0, all ? undefined : 5); return fill(box, visitsBlock(c.attendance, some), c.visits.length > some.length && h('button', { type: 'button', class: 'quiet', onclick: () => box.replaceWith(came(c, true)) }, `Yana ${c.visits.length - some.length} ta dars`)); }

export async function cabinet({ main, me, hero }) {
  const c = await api('GET', '/api/cabinet'), sert = me.track === 'sertifikat', first = me.name.split(' ')[1] ?? me.name;
  fill(main, hero(sert ? 's' : 5, sert ? 's' : 9, null, h('h1', {}, `Salom, ${first}!`), h('p', {}, c.homework.length ? `Topshiriladigan vazifa: ${c.homework.length} ta.` : "Topshiriladigan vazifa yo'q, barakalla!"),
    h('div', { class: 'row' }, c.link && h('a', { href: c.link, class: 'btn primary', target: '_blank', rel: 'noopener' }, 'Onlayn darsga kirish'), c.homework.length > 0 && link('#/vazifalar/' + c.homework[0].id, 'Vazifani ochish', 'btn primary'), link('#/darslar', 'Mavzularni takrorlash', 'btn'), sert && link('#/sert', 'Sertifikat mashqi', 'btn'))),
  h('section', { class: 'facts' }, fact(c.attendance.percent === null ? '–' : c.attendance.percent + '%', 'davomat'), fact(c.attendance.mark ?? '–', "o'rtacha baho"), fact(c.homework.length, 'topshirilmagan vazifa', c.homework.length ? 'warm' : ''), fact(c.wallet.balance ? money(Math.abs(c.wallet.balance)) : '0', c.wallet.balance < 0 ? "to'lanmagan" : c.wallet.balance > 0 ? "oldindan to'langan" : 'qarz', c.wallet.balance < 0 ? 'bad' : '')),
  h('div', { class: 'two' }, h('div', {}, c.news.length > 0 && h('section', { class: 'panel' }, h('h2', {}, "E'lonlar"), h('div', { class: 'news-in' }, c.news.map(n => h('article', {}, h('h3', {}, n.title), h('small', { class: 'muted' }, moment(n.at)), n.text && h('p', { class: 'pre' }, n.text))))),
    h('section', { class: 'panel' }, h('h2', {}, 'Uy vazifa'), c.homework.length || c.checked.length ? h('ul', { class: 'rows' }, [...c.homework, ...c.checked].map(hwRow(c.now))) : h('p', { class: 'muted' }, "Hozircha topshiriladigan vazifa yo'q."), link('#/vazifalar', 'Hamma vazifalar')),
    h('section', { class: 'panel' }, h('h2', {}, 'Davomatim'), came(c))),
  h('div', {}, teacherCard(c.teacher), h('section', { class: 'panel' }, h('h2', {}, "To'lov"), h('p', { class: 'row' }, payTag(c.pay), (c.wallet.balance !== 0 || !c.pay.state) && balanceTag(c.wallet.balance)), c.pay.until && h('p', { class: 'muted' }, `${dayName(c.pay.until)}gacha to'lang, keyin sayt vaqtincha yopiladi.`), link('#/tolov', c.wallet.balance < 0 ? "To'lash" : "To'lovlarim", c.wallet.balance < 0 ? 'btn primary' : undefined)))));
}

/** Payme va Click tugmalari. Kaliti kiritilmagan bo'lsa, chiqmaydi. */
function onlinePay(w) {
  if (!w.online.length) return null; const sum = moneyInput(w.balance < 0 ? -w.balance : w.fee, { required: true });
  return h('section', { class: 'panel online' }, h('h2', {}, "Onlayn to'lash"), w.waiting && h('p', { class: 'checking', role: 'status' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), h('span', {}, h('b', {}, "To'lov tekshirilmoqda. "), "To'lagan bo'lsangiz, kuting: pul tushishi bilan shu yerda chiqadi.")), field("Summa (so'm)", sum), h('div', { class: 'row' }, w.online.map(k => h('button', { type: 'button', class: 'primary ' + k, onclick: act(async e => { const c = cover(e.currentTarget.closest('.panel'), `${PAY[k]} sahifasi ochilmoqda…`); try { const { url } = await api('POST', '/api/pay/order', { provider: k, amount: number(sum.value) }); location.assign(url); await new Promise(r => setTimeout(r, 4000)); } finally { c.off(); } }) }, `${PAY[k]} orqali to'lash`))),
    h('p', { class: 'muted' }, w.waiting ? "To'lamagan bo'lsangiz, qaytadan urinib ko'ring. Pulni ikki marta to'lamang." : "Kartangizdan to'laysiz. Pul tushganini Jarvis o'zi tekshirib yozadi, chek yuborish shart emas."));
}
/** Pul tushishini kutadi: server javobi o'zgarsa, sahifa o'zi yangilanadi. */
function follow(w, { setCleanup }, ms, changed) {
  const key = x => JSON.stringify([x.balance, x.payments[0]?.id, x.pay.locked, x.waiting]), was = key(w), iv = setInterval(async () => { const wait = () => document.hidden || document.querySelector('.loading'); if (wait()) return; const x = await api('GET', '/api/wallet').catch(() => null); if (live && x && !wait() && key(x) !== was) { stop(); await changed(x); } }, ms); let live = true;
  const stop = () => { live = false; clearInterval(iv); }; setCleanup(stop);
}

/** To'lov muddati o'tganda butun sayt o'rnida shu oyna turadi. To'lov tushsa yoki ustoz ochsa, o'zi yopiladi. */
export async function lockPage(ctx) {
  const { main, opened } = ctx, w = await api('GET', '/api/wallet'); if (!w.pay.locked) return opened(); const t = w.teacher ?? {};
  fill(main, h('div', { class: 'shut-page' }, h('section', { class: 'panel shut-head' }, h('h1', {}, "To'lov qiling"), h('p', {}, `${monthName(w.pay.since).split(' ')[0]} oyi uchun to'lov muddati o'tdi, shuning uchun sayt vaqtincha yopildi.`), h('p', { class: 'big-sum' }, money(-w.balance)), h('p', { class: 'muted' }, "To'lov tushishi bilan sayt o'zi ochiladi. Natijalaringiz va vazifalaringiz joyida turibdi.")),
    onlinePay(w), chekBlock(w),
    h('section', { class: 'panel' }, h('h2', {}, "Naqd to'laganmisiz?"), h('p', {}, "Ustozingizga ayting, u saytni ochib beradi. Kechroq to'lamoqchi bo'lsangiz ham, undan muhlat so'rang."), (t.phone || t.telegram) && h('div', { class: 'row' }, t.phone && h('a', { class: 'btn', href: 'tel:' + t.phone }, "Qo'ng'iroq qilish"), t.telegram && h('a', { class: 'btn', href: 'https://t.me/' + t.telegram, target: '_blank', rel: 'noopener' }, 'Telegramda yozish')))));
  follow(w, ctx, 8000, x => x.pay.locked ? lockPage(ctx) : opened());
}

export async function walletPage(ctx) {
  const { main, hero } = ctx, w = await api('GET', '/api/wallet');
  fill(main, hero(6, 6, null, h('h1', {}, "To'lovlarim"), h('p', {}, w.balance < 0 ? `To'lanmagan: ${money(-w.balance)}.` : w.balance > 0 ? `Oldindan to'langan: ${money(w.balance)}.` : "Qarzingiz yo'q.", w.fee ? ` Narxi: ${money(w.fee)} ${w.mode === 'oy' ? 'oyiga' : 'har dars uchun'}.` : '')),
    (w.pay.state || w.pay.until) && h('p', { class: 'row pay-state' }, payTag(w.pay), w.pay.until && h('span', { class: 'muted' }, `${dayName(w.pay.until)}gacha to'lang, keyin sayt vaqtincha yopiladi.`)),
    onlinePay(w), chekBlock(w),
    h('div', { class: 'two even' }, h('section', { class: 'panel' }, h('h2', {}, "To'laganlarim"), w.payments.length ? h('ul', { class: 'rows' }, w.payments.map(p => h('li', {}, h('span', { class: 'grow' }, `${dayName(p.day)}, ${PAY[p.method]}`), h('b', { class: 'plus-sum' }, '+' + money(p.amount))))) : h('p', { class: 'muted' }, "Hali to'lov yozilmagan.")),
      h('section', { class: 'panel' }, h('h2', {}, 'Hisoblangan'), w.dues.length ? h('ul', { class: 'rows' }, w.dues.map(d => h('li', {}, h('span', { class: 'grow' }, dueName(d)), h('b', {}, money(d.amount))))) : h('p', { class: 'muted' }, "Hali hech narsa hisoblanmagan."))));
  if (w.waiting) follow(w, ctx, 5000, async x => { if (x.payments[0]?.id !== w.payments[0]?.id) { confetti(40); toast("To'lovingiz tushdi, rahmat!"); } await walletPage(ctx); });
}

export async function homeworkPage(ctx, id) {
  const { main, hero } = ctx; if (id) return homeworkOne(ctx, id);
  const { homework, now } = await api('GET', '/api/homework'), todo = homework.filter(x => x.state === 'yangi' || x.state === 'qaytarildi').reverse(), rest = homework.filter(x => !todo.includes(x));
  fill(main, hero(8, 8, null, h('h1', {}, 'Uy vazifalar'), h('p', {}, todo.length ? `Topshirilmagan: ${todo.length} ta.` : 'Hammasi topshirilgan, barakalla!')), todo.length > 0 && h('section', { class: 'panel' }, h('h2', {}, 'Topshirish kerak'), h('ul', { class: 'rows' }, todo.map(hwRow(now)))),
    rest.length > 0 && h('section', { class: 'panel' }, h('h2', {}, 'Oldingi vazifalar'), h('ul', { class: 'rows' }, rest.map(hwRow(now)))), !homework.length && h('p', { class: 'empty' }, 'Ustoz hali vazifa bermagan.'));
}
async function homeworkOne(ctx, id) {
  const { main, hero } = ctx, x = await api('GET', '/api/homework/' + id), w = x.work, files = [...(w?.files ?? [])]; let dirty = false;
  const text = area({ rows: 7, maxlength: 10000, placeholder: "Javobingizni shu yerga yozing yoki daftaringizni rasmga olib qo'shing", 'aria-label': 'Javobim' }, w?.text);
  fill(main, hero(8, 8, link('#/vazifalar', '← Hamma vazifalar', 'back'), h('h1', {}, x.title), h('p', {}, `Muddati: ${moment(x.due)}`, x.due > x.now && !w ? `, ${left(x.due, x.now)}` : '', '. ', NAMES[x.state][0] + '.')),
    h('div', { class: 'two even' }, h('section', { class: 'panel' }, h('h2', {}, 'Topshiriq'), x.text && h('p', { class: 'pre' }, x.text), fileList(x.files), x.lesson_id && h('p', {}, 'Mavzu: ', link('#/dars/' + x.lesson_id, x.lesson)), !x.text && !x.files.length && !x.lesson_id && h('p', { class: 'muted' }, "Izoh yozilmagan. Tushunmasangiz, ustozingizdan so'rang.")),
      h('div', {}, w && x.state !== 'topshirildi' && h('section', { class: 'panel verdict ' + (x.state === 'tekshirildi' ? 'yes' : 'redo') }, h('h2', {}, x.state === 'tekshirildi' ? `${w.score} ball` : 'Ustoz qayta ishlashga berdi'), w.comment && h('p', { class: 'pre' }, w.comment)),
        x.open ? h('form', { class: 'panel', oninput: () => { dirty = true; }, onsubmit: act(async () => { await api('POST', '/api/homework/' + id, { text: text.value, files }); dirty = false; if (!w) confetti(30); toast('Topshirildi'); await homeworkOne(ctx, id); dispatchEvent(new Event('homework')); }) }, h('h2', {}, w ? 'Javobim' : 'Javob berish'), w && x.state === 'topshirildi' && h('p', { class: 'muted' }, `Yuborilgan: ${moment(w.at)}. Ustoz tekshirguncha o'zgartirishingiz mumkin.`), text, attach(files, () => { dirty = true; }), x.due < x.now && x.state !== 'topshirildi' && h('p', { class: 'warn' }, "Muddati o'tgan, lekin hali topshirsa bo'ladi."), h('button', { type: 'submit', class: 'primary' }, w ? 'Qayta yuborish' : 'Topshirish'))
          : w ? h('section', { class: 'panel' }, h('h2', {}, 'Javobim'), w.text && h('p', { class: 'pre' }, w.text), fileList(w.files)) : h('section', { class: 'panel' }, h('p', {}, "Topshirish muddati o'tgan, javob qabul qilinmaydi. Sababi bo'lsa, ustozingizga ayting.")))));
  guard(main.firstChild, () => dirty);
}
