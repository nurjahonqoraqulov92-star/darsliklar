// To'lov cheki: o'quvchi kartasini belgilab, chekni yuboradi, Jarvis solishtiradi, ustoz pul tushganini tasdiqlaydi.
// O'quvchi faqat "o'tdi" yoki "o'qilmadi"ni ko'radi, solishtirish natijasi ustozga chiqadi.
import { h, fill, api, toast, act, field, input, tag, dialog, copy, shrink, fileList, money, moment, cover } from './ui.js';
import { avatar } from './profile.js';
import { moneyInput, number } from './repetitor.js';

const btn = (t, fn, cls = 'btn') => h('button', { type: 'button', class: cls, onclick: act(fn) }, t);
const THEIRS = { mos: ['Jarvis: hammasi mos', 'good'], shubhali: ["Jarvis: soxta bo'lishi mumkin", 'low'], noaniq: ["Jarvis: to'liq o'qilmadi", 'mid'] };
const list = checks => h('ul', { class: 'verdicts' }, checks.map(c => h('li', { class: c.ok === true ? 'yes' : c.ok === false ? 'nope' : '' }, h('b', { 'aria-label': c.ok === true ? 'Mos' : c.ok === false ? 'Mos emas' : 'Aniqlanmadi' }, c.ok === true ? '✓' : c.ok === false ? '✕' : '?'), h('span', { class: 'grow' }, c.text))));

// ---------- O'quvchi ----------
/** Skrinshot o'zgartirilmay yuboriladi: kichraytirilsa, raqamlar yomon o'qiladi. Faqat juda katta yoki boshqa turdagi rasm tayyorlanadi. */
const ready = async f => /^image\/(png|jpeg|webp)$/.test(f.type) && f.size < 8e6 ? f : shrink(f);
function picker(text, done, cls = 'primary') {
  const inp = h('input', { type: 'file', accept: 'image/*,application/pdf,.pdf', hidden: true }), b = h('button', { type: 'button', class: cls, onclick: () => inp.click() }, text);
  inp.onchange = async () => {
    const f = inp.files[0]; inp.value = ''; if (!f) return; const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name); const c = cover(b.closest('.panel'), "To'lov tekshirilmoqda", "Jarvis chekni tekshiryapti. Bir daqiqagacha vaqt olishi mumkin, sahifani yopmang.");
    try { const r = await api('POST', '/api/chek/upload' + (pdf ? '?kind=pdf' : ''), pdf ? f : await ready(f)); toast(r.chek.ok ? "To'lov o'tdi, ustoz tasdiqlashini kuting" : "Chek o'qilmadi, pul tushmadi", !r.chek.ok); await done(); }
    catch (e) { toast(e.message, true); } finally { c.off(); }
  };
  return h('div', {}, b, inp);
}

/** w: /api/wallet javobi. Karta orqali to'lash qismi: «To'lovlarim»da va sayt yopilgan sahifada turadi, o'zini o'zi yangilaydi. */
export function chekBlock(w) { const el = block(w, async () => el.replaceWith(chekBlock(await api('GET', '/api/wallet')))); return el; }
function block(w, again) {
  const { chek: c, rejected, card } = w.chek;
  // Mos kelmagan joyi o'quvchiga aytilmaydi: sababini faqat ustoz ko'radi
  if (c?.state === 'kutmoqda') { const sent = [h('p', { class: 'muted' }, `${money(c.amount)}, *${c.card} kartadan. Yuborilgan: ${moment(c.sent)}`), fileList([c.file])];
    if (c.ok) return h('section', { class: 'panel' }, h('div', { class: 'bar-head' }, h('h2', {}, "To'lov o'tdi"), tag('Ustoz tasdiqlashi kutilmoqda', 'good')), h('p', {}, "Ustoz tasdiqlashini kutib turing. Tasdiqlagach, to'lov hisobingizga yoziladi."), sent);
    return h('section', { class: 'panel' }, h('h2', {}, "Chek o'qilmadi, pul tushmadi"), h('p', {}, c.more ? "Asl chekni kesmasdan, to'liq holda qayta yuboring." : "Chekni boshqa yuborib bo'lmaydi, ustozingizga murojaat qiling."), h('p', { class: 'muted' }, "Kartangizdan pul yechilgan bo'lsa, qayta to'lamang, ustozingizga ayting."), sent, c.more && picker('Chekni qayta yuborish', again)); }
  if (c) return h('section', { class: 'panel' }, h('h2', {}, `*${c.card} kartadan ${money(c.amount)} o'tkazing`), h('p', { class: 'muted cap' }, 'Ustozning kartasi:'), h('p', { class: 'pre pay-to' }, w.card), h('div', { class: 'row' }, btn('Kartadan nusxa olish', () => copy(/(?:\d[ -]?){15}\d/.exec(w.card)?.[0].replace(/\D/g, '') ?? w.card)), btn("Karta yoki summani o'zgartirish", async () => { await api('DELETE', '/api/chek'); await again(); }, 'quiet')),
    h('ol', { class: 'how' }, h('li', {}, "Click, Payme yoki bank ilovasida shu kartaga pul o'tkazing."), h('li', {}, "Chekni oching: ikkala karta, summa, sana va vaqt ko'rinib tursin. Skrinshot oling yoki PDF qilib saqlang."), h('li', {}, "Chekni kesmasdan va o'zgartirmasdan shu yerga yuboring. Jarvis uni bir necha soniyada tekshiradi.")), picker('Chekni yuborish', again));
  const no = rejected && h('div', { class: 'warn' }, `Chekingiz qabul qilinmadi (${money(rejected.amount)}). Sababi: ${rejected.reason}`);
  if (!w.card) return h('section', { class: 'panel' }, h('h2', {}, "Karta orqali to'lash"), no, h('p', { class: 'muted' }, "Ustoz hali karta raqamini yozmagan. To'lovni undan so'rang."));
  const four = input({ required: true, inputmode: 'numeric', autocomplete: 'off', maxlength: 4, pattern: '\\d{4}', title: 'Kartaning oxirgi 4 raqami', placeholder: '1234' }, card), sum = moneyInput(w.balance < 0 ? -w.balance : w.fee, { required: true });
  return h('section', { class: 'panel' }, h('h2', {}, "Karta orqali to'lash"), no, h('p', { class: 'muted' }, "Avval qaysi kartadan to'lashingizni belgilang, shunda ustozning karta raqami chiqadi. Aynan shu kartadan to'lab, chekni yuboring."),
    h('form', { class: 'stack', onsubmit: act(async () => { await api('POST', '/api/chek', { card: four.value.trim(), amount: number(sum.value) }); await again(); }) }, h('div', { class: 'row' }, field('Kartangizning oxirgi 4 raqami', four), field("Qancha to'laysiz (so'm)", sum)), h('p', { class: 'muted' }, "Kartaning to'liq raqami, muddati va SMS kodini saytga yozmang, hech kimga aytmang."), h('button', { type: 'submit', class: 'primary' }, 'Davom etish')));
}

// ---------- Ustoz ----------
function one(c, again) {
  const sum = moneyInput(c.seen, { 'aria-label': "Hisobga yoziladigan summa (so'm)" }), bad = c.checks.filter(x => x.ok === false);
  const take = async () => { if (c.verdict === 'shubhali' && !confirm(`Jarvis mos kelmagan joy topdi:\n${bad.map(x => '• ' + x.text).join('\n')}\n\nPul kartangizga aniq tushganini ko'rdingizmi?`)) return;
    const r = await api('POST', `/api/admin/cheks/${c.id}/accept`, { amount: number(sum.value) }); toast(r.balance < 0 ? `Yozildi. Qolgan qarz: ${money(-r.balance)}` : "To'lov hisobiga yozildi"); await again(); };
  const refuse = async () => { const why = input({ required: true, maxlength: 300 }), d = dialog('Chekni rad etish', h('form', { onsubmit: act(async () => { await api('POST', `/api/admin/cheks/${c.id}/reject`, { reason: why.value }); d.close(); toast("Rad etildi, o'quvchiga xabar bordi"); await again(); }) },
    field("Sababi (o'quvchi ko'radi)", why), h('div', { class: 'row' }, ['Pul kartamga tushmagan', 'Summasi mos emas', "Boshqa to'lovning cheki"].map(t => h('button', { type: 'button', class: 'btn mini', onclick: () => { why.value = t; } }, t))), h('button', { type: 'submit', class: 'primary' }, 'Rad etish'))); };
  return h('article', { class: 'chek' }, h('div', { class: 'bar-head' }, h('a', { class: 'by', href: '#/ustoz/oquvchi/' + c.user_id }, avatar({ ...c, id: c.user_id }), h('span', {}, h('strong', {}, c.name), h('small', {}, `${c.class}. ${money(c.amount)}, *${c.card} kartadan. ${moment(c.sent)}`))), tag(...THEIRS[c.verdict])),
    h('div', { class: 'chek-in' }, fileList([c.file]), h('div', {}, list(c.checks), c.twin && h('p', { class: 'debt' }, `Shu chekni avval yuborgan: ${c.twin}`), c.tries > 1 && h('p', { class: 'muted' }, `O'quvchi chekni ${c.tries} marta yuborgan, bu oxirgisi.`))),
    h('div', { class: 'row' }, h('label', { class: 'field chek-sum' }, h('span', {}, "Summa (so'm)"), sum), btn('Pul tushdi, hisobga yozish', take, 'btn primary'), btn('Rad etish', refuse, 'quiet danger')));
}
/** Ustozning «To'lovlar» sahifasi tepasidagi cheklar. Chek bo'lmasa, hech narsa chiqmaydi. */
export async function cheksBox(again) {
  const { cheks, done, cards } = await api('GET', '/api/admin/cheks'); if (!cheks.length && !done.length) return null;
  const old = done.length > 0 && h('details', { class: 'adder' }, h('summary', {}, `Ko'rib chiqilgan cheklar (oxirgi ${done.length} ta)`), h('ul', { class: 'rows' }, done.map(c => h('li', {}, h('span', { class: 'grow' }, h('a', { href: c.file, target: '_blank', rel: 'noopener' }, `${c.name}: ${money(c.amount)}`), h('small', { class: 'muted block' }, [moment(c.decided), c.reason, c.gone && "to'lov yozuvi keyin o'chirilgan"].filter(Boolean).join('. '))), tag(c.state === 'qabul' ? 'Qabul qilingan' : 'Rad etilgan', c.state === 'qabul' ? 'good' : 'low')))));
  if (!cheks.length) return old;
  return h('div', {}, h('section', { class: 'panel' }, h('h2', {}, `Kelgan cheklar (${cheks.length} ta)`), h('p', { class: 'warn' }, "Tasdiqlashdan oldin kartangizga pul tushganini SMS yoki ilovadan ko'ring. Ustalik bilan yasalgan soxta chekni rasmdan ajratib bo'lmaydi."),
    !cards && h('p', { class: 'muted' }, 'Jarvis pul sizga kelganini tekshira olishi uchun kartangizning 16 raqamini to\'liq yozing: ', h('a', { href: '#/hisob/tanishtiruv' }, 'Tanishtiruvim')), cheks.map(c => one(c, again))), old);
}
