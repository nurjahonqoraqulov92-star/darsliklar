// Repetitor ishi (ustoz tomoni): bugungi ishlar, davomat, guruhlar, uy vazifa, to'lovlar, e'lonlar, o'quvchi kartasi.
import { h, fill, api, toast, act, field, input, area, check, select, fact, tag, dialog, guard, download, attach, fileList, money, dayName, weekName, monthName, addMonths, moment, localTime, CAME, PAY, balanceTag, payTag, payTags, addDays } from './ui.js';
import { avatar } from './profile.js';
import { section } from './bolim.js';
import { cheksBox } from './chek.js';

const go = to => { location.hash = to; };
const btn = (t, fn, cls = 'btn') => h('button', { type: 'button', class: cls, onclick: act(fn) }, t);
const link = (href, t, cls) => h('a', { href, class: cls }, t);
const save = (t = 'Saqlash') => h('button', { type: 'submit', class: 'primary' }, t);
const empty = (...t) => h('p', { class: 'empty' }, t);
const head = (t, ...right) => h('div', { class: 'bar-head' }, h('h2', {}, t), h('div', { class: 'row' }, right));
const LIFE = { faol: 'Faol', tatil: "Ta'tilda", ketgan: 'Arxivda' };
const today = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10); // Toshkent kuni
export const number = v => Number(String(v).replace(/\D/g, '')) || 0;
/** Pul maydoni: yozayotganda uch xonadan ajratib turadi. */
export function moneyInput(value, props = {}) {
  const show = n => n ? String(n).replace(/\B(?=(\d{3})+$)/g, ' ') : '', el = h('input', { inputmode: 'numeric', autocomplete: 'off', maxlength: 13, placeholder: '300 000', ...props, value: show(value) });
  el.addEventListener('input', () => { el.value = show(number(el.value)); }); return el;
}
const lists = async () => { const [g, s] = await Promise.all([api('GET', '/api/admin/groups'), api('GET', '/api/admin/students')]); return { groups: g.groups, students: s.students }; };
let forGroup = null; // mashg'ulotdan "vazifa berish" bosilganda guruh tanlangan holda ochiladi

// ---------- Bugun ----------
async function dayTab(box, me) {
  const t = await api('GET', '/api/admin/today'), hour = new Date(t.now + 5 * 36e5).getUTCHours();
  const todo = [
    t.shut && ['#/ustoz/tolovlar', `${t.shut} ta o'quvchiga sayt yopiq`, "To'lamagani uchun. Naqd to'lagan bo'lsa, oching"],
    t.cheks && ['#/ustoz/tolovlar', `${t.cheks} ta to'lov cheki kutmoqda`, 'Pul tushganini tekshirib, tasdiqlang'],
    t.requests && ['#/ustoz/oquvchilar', `${t.requests} ta yangi ariza`, "Tasdiqlasangiz, o'quvchi saytga kira oladi"],
    t.homework && ['#/ustoz/vazifalar', `${t.homework} ta uy vazifa tekshirilmagan`, "O'quvchilar baho kutmoqda"],
    t.essays && ['#/ustoz/imtihonlar', `${t.essays} ta yozma ish baholanmagan`, 'Sinov imtihonlari'],
    ...t.absent.map(a => ['#/ustoz/oquvchi/' + a.id, `${a.name} ketma-ket 2 marta kelmadi`, "Ota-onasi bilan bog'laning"]),
    ...t.birthdays.map(b => ['#/ustoz/oquvchi/' + b.id, `${b.name}: tug'ilgan kun ${b.in === 0 ? 'bugun' : b.in === 1 ? 'ertaga' : `${b.in} kundan keyin`}`, 'Tabriklashni unutmang']),
  ].filter(Boolean);
  const steps = [[t.ready.groups, 'Guruh oching', '#/ustoz/guruhlar'], [t.ready.price, "Guruhga to'lov narxini yozing", '#/ustoz/guruhlar'], [t.ready.card, "O'zingizni tanishtiring: telefon, tajriba, karta raqami", '#/hisob/tanishtiruv']];
  const row = g => h('li', { class: 'meet' }, h('div', { class: 'grow' }, link('#/ustoz/mashgulot/' + g.key, h('strong', {}, g.name)), h('small', { class: 'muted' }, `${g.students} o'quvchi`)), g.marked ? tag(`${g.marked} tadan ${g.came} tasi keldi`, 'good') : null, link('#/ustoz/mashgulot/' + g.key, g.marked ? "Ko'rish" : "Davomat qo'yish", 'btn' + (g.marked ? '' : ' primary')));
  fill(box, 
    h('div', { class: 'hello' }, h('div', {}, h('h2', {}, `${hour < 5 ? 'Xayrli tun' : hour < 11 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech'}, ${me.name}!`), h('p', { class: 'muted' }, `${weekName(t.today)}, ${dayName(t.today)}`)),
      h('div', { class: 'row' }, link('#/ustoz/dars/yangi', '+ Mavzu', 'btn'), link('#/ustoz/vazifa/yangi', '+ Uy vazifa', 'btn'), btn("+ To'lov", () => payDialog({ after: () => dayTab(box, me) })), btn("+ E'lon", () => newsDialog()))),
    steps.some(s => !s[0]) && h('section', { class: 'panel start' }, h('h3', {}, 'Boshlash uchun 3 qadam'), h('ol', {}, steps.map(([ok, x, to]) => h('li', { class: ok ? 'ok' : '' }, ok ? h('span', {}, x) : link(to, x), ok && h('small', {}, 'Tayyor'))))),
    h('section', { class: 'facts' }, fact(t.students, "faol o'quvchi"), fact(money(t.income), 'shu oy tushgan'), fact(money(t.debtSum), t.debtCount ? `qarz, ${t.debtCount} ta o'quvchi` : "qarz yo'q", t.debtCount ? 'bad' : ''), fact(t.came === null ? '–' : t.came + '%', 'shu oy davomati')),
    h('div', { class: 'two' },
      h('section', { class: 'panel' }, h('h2', {}, 'Bugungi davomat'), t.groups.length ? h('ul', { class: 'meets' }, t.groups.map(row)) : h('p', { class: 'muted' }, "Guruhlarda hali o'quvchi yo'q."), h('div', { class: 'row' }, btn('Boshqa kun yoki yakka dars', () => pickDialog()), link('#/ustoz/davomat', 'Davomat jurnali'))),
      h('div', {}, h('section', { class: 'panel' }, h('h2', {}, 'Diqqat qiling'), todo.length ? h('ul', { class: 'todo' }, todo.map(([to, a, b]) => h('li', {}, link(to, [h('strong', {}, a), h('small', {}, b)])))) : h('p', { class: 'muted' }, "Hammasi joyida, kutayotgan ish yo'q.")),
        t.debts.length > 0 && h('section', { class: 'panel' }, h('h2', {}, 'Qarzdorlar'), h('ul', { class: 'rows tight' }, t.debts.map(d => h('li', {}, link('#/ustoz/oquvchi/' + d.id, d.name, 'grow'), h('b', { class: 'debt' }, money(-d.balance))))), link('#/ustoz/tolovlar', "Hamma to'lovlar"))))
  );
}

// ---------- Davomat ----------
/** Qaysi guruh (yoki yakka o'quvchi) va qaysi kun uchun davomat qo'yishni so'raydi. */
async function pickDialog(groupId) {
  const { groups, students } = await lists(), live = students.filter(s => s.state === 'faol'), who = h('select', { required: true }, h('option', { value: '' }, 'Tanlang')), day = input({ type: 'date', required: true, max: today() }, today());
  if (groups.length) who.append(h('optgroup', { label: 'Guruhlar' }, groups.map(g => h('option', { value: 'g' + g.id }, g.name))));
  if (live.length) who.append(h('optgroup', { label: 'Yakka dars' }, live.map(u => h('option', { value: 'u' + u.id }, `${u.name} (${u.class})`))));
  if (groupId) who.value = 'g' + groupId;
  const d = dialog("Davomat qo'yish", h('form', { onsubmit: act(async () => { d.close(); go(`#/ustoz/mashgulot/${who.value}-${day.value}`); }) }, h('div', { class: 'row' }, field('Kim bilan dars?', who), field('Qaysi kun?', day)), save('Davom etish')));
}

// ---------- Bitta mashg'ulot: davomat, baho, mavzu ----------
async function meetTab(box, me, key) {
  const [m, cat] = await Promise.all([api('GET', '/api/admin/meeting?key=' + encodeURIComponent(key)), api('GET', '/api/catalog')]); let dirty = false;
  const topic = input({ maxlength: 200, list: 'mavzular', placeholder: "Bugun nima o'tildi?" }, m.topic), note = area({ rows: 2, maxlength: 1000, placeholder: "Faqat o'zingizga: qayerda to'xtadingiz, keyingi safar nima qilish kerak" }, m.note), info = h('span', { class: 'muted', 'aria-live': 'polite' });
  const rows = m.people.map(p => ({ ...p })), touch = () => { dirty = true; count(); };
  const count = () => { const n = k => rows.filter(r => r.state === k).length, left = rows.filter(r => !r.state).length; info.textContent = `Keldi ${n('keldi') + n('kech')}, kelmadi ${n('yoq') + n('sababli')}` + (left ? `, belgilanmagan ${left}` : '') + (dirty ? '. Saqlanmagan' : ''); };
  const line = r => {
    const seg = Object.entries(CAME).map(([k, [t]]) => h('button', { type: 'button', class: 'seg ' + k, 'aria-pressed': String(r.state === k), onclick: () => { r.state = r.state === k ? null : k; draw(); touch(); } }, t));
    const draw = () => { seg.forEach((b, i) => b.setAttribute('aria-pressed', String(r.state === Object.keys(CAME)[i]))); mark.disabled = r.state === 'yoq' || r.state === 'sababli'; if (mark.disabled) { mark.value = ''; r.mark = null; } };
    const mark = select([['', 'Baho'], [5, '5'], [4, '4'], [3, '3'], [2, '2'], [1, '1']], r.mark ?? '', { 'aria-label': `${r.name}: baho`, onchange: () => { r.mark = mark.value || null; if (r.mark && !r.state) { r.state = 'keldi'; draw(); } touch(); } });
    const n = input({ maxlength: 300, placeholder: 'Izoh', 'aria-label': `${r.name}: izoh`, oninput: () => { r.note = n.value; touch(); } }, r.note);
    r.draw = draw; draw();
    return h('li', {}, h('a', { class: 'by', href: '#/ustoz/oquvchi/' + r.id }, avatar(r), h('span', {}, h('strong', {}, r.name), r.balance < 0 && h('small', { class: 'debt' }, 'Qarz: ' + money(-r.balance)))), h('div', { class: 'segs', role: 'group', 'aria-label': `${r.name}: davomat` }, seg), mark, n);
  };
  const again = k => k === key ? meetTab(box, me, key) : go('#/ustoz/mashgulot/' + k);
  const store = act(async () => {
    const left = rows.filter(r => !r.state), marks = rows.filter(r => r.state).map(({ id, state, mark, note }) => ({ id, state, mark, note }));
    if (marks.length && left.length && !confirm(`${left.length} ta o'quvchi belgilanmagan: ${left.slice(0, 5).map(r => r.name).join(', ')}. Shundayligicha saqlansinmi?`)) return;
    const r = await api('PUT', '/api/admin/meeting', { key, topic: topic.value, note: note.value, marks }); dirty = false; toast('Saqlandi'); await again(r.key);
  });
  for (const el of [topic, note]) el.addEventListener('input', touch);
  const whose = m.group_id ? 'g' + m.group_id : m.user_id ? 'u' + m.user_id : '', day = input({ type: 'date', max: m.today, 'aria-label': 'Boshqa kun', min: '2020-01-01', onchange: () => { if (day.value < '2020-01-01') return; if (day.value > m.today || (dirty && !confirm("O'zgarishlar saqlanmagan. Boshqa kunga o'tasizmi?"))) { day.value = m.day; return; } dirty = false; go(`#/ustoz/mashgulot/${whose}-${day.value}`); } }, m.day);
  fill(box, link('#/ustoz/davomat' + (m.group_id ? '/' + m.group_id : ''), '← Davomat', 'back'),
    h('section', { class: 'panel meet-head' }, h('div', {}, h('h2', {}, m.title), h('p', { class: 'muted' }, `${weekName(m.day)}, ${dayName(m.day)}`)),
      h('div', { class: 'row' }, whose && day, m.class && btn("Vazifa berish", () => { forGroup = m.class; go('#/ustoz/vazifa/yangi'); }),
        m.id && btn("Davomatni o'chirish", async () => { if (!confirm(`${m.title}, ${dayName(m.day)}: davomat, baholar va shu dars uchun yozilgan qarz o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/meetings/' + m.id); dirty = false; toast("O'chirildi"); go('#/ustoz/davomat' + (m.group_id ? '/' + m.group_id : '')); }, 'danger'))),
    h('form', { class: 'panel', onsubmit: store }, field('Mavzu', topic), h('datalist', { id: 'mavzular' }, cat.lessons.map(l => h('option', { value: l.title }))),
      rows.length ? [h('div', { class: 'row' }, h('h3', { class: 'grow' }, 'Davomat va baho'), btn('Hammasi keldi', async () => { for (const r of rows) if (!r.state) { r.state = 'keldi'; r.draw(); } touch(); })), h('p', { class: 'muted' }, "Baho va izohni o'quvchi ham ko'radi."), h('ul', { class: 'roll' }, rows.map(line))] : h('p', { class: 'empty' }, "Bu guruhda faol o'quvchi yo'q."),
      field('Eslatma', note), h('div', { class: 'row bar sticky' }, save(), info)));
  count(); guard(box, () => dirty);
}

// ---------- Davomat jurnali ----------
async function journalTab(box, _me, pick) {
  const { groups } = await api('GET', '/api/admin/groups'); if (!groups.length) { fill(box, head('Davomat'), empty("Avval guruh oching. ", link('#/ustoz/guruhlar', 'Guruhlar'))); return; }
  let month = today().slice(0, 7); const g = select(groups.map(x => [x.id, x.name]), groups.some(x => String(x.id) === pick) ? pick : (groups.find(x => x.students) ?? groups[0]).id, { onchange: () => draw().catch(e => toast(e.message, true)), 'aria-label': 'Guruh' }), body = h('div'), name = h('strong');
  async function draw() {
    const j = await api('GET', `/api/admin/journal?group=${g.value}&month=${month}`); name.textContent = monthName(month);
    const cell = a => !a ? h('td', {}) : h('td', { title: [CAME[a.state][0], a.note].filter(Boolean).join(': ') }, h('span', { class: 'jm ' + CAME[a.state][1] }, a.mark ? (a.state === 'kech' ? 'K ' : '') + a.mark : CAME[a.state][2]));
    const part = p => { const v = Object.values(p.marks), came = v.filter(a => a.state === 'keldi' || a.state === 'kech').length; return v.length ? Math.round(100 * came / v.length) + '%' : '–'; };
    const avg = p => { const v = Object.values(p.marks).filter(a => a.mark).map(a => a.mark); return v.length ? (v.reduce((a, b) => a + b) / v.length).toFixed(1) : '–'; };
    fill(body, j.meetings.length ? h('div', { class: 'scroll' }, h('table', { class: 'journal' }, h('thead', {}, h('tr', {}, h('th', {}, "O'quvchi"), j.meetings.map(m => h('th', { title: m.topic || 'Mavzu yozilmagan' }, link('#/ustoz/mashgulot/' + m.id, `${+m.day.slice(8)}`))), h('th', {}, 'Keldi'), h('th', {}, "O'rtacha"))),
      h('tbody', {}, j.people.map(p => h('tr', {}, h('th', {}, link('#/ustoz/oquvchi/' + p.id, p.name)), j.meetings.map(m => cell(p.marks[m.id])), h('td', {}, h('b', {}, part(p))), h('td', {}, avg(p))))))) : empty("Bu oyda davomat qo'yilmagan."),
    j.meetings.length ? h('details', { class: 'adder' }, h('summary', {}, "O'tilgan mavzular"), h('ul', { class: 'rows' }, j.meetings.map(m => h('li', {}, h('b', { class: 'wd' }, dayName(m.day)), h('span', { class: 'grow' }, m.topic || 'Mavzu yozilmagan'))))) : '');
  }
  const step = n => async () => { month = addMonths(month, n); await draw(); };
  fill(box, head('Davomat', btn("+ Davomat qo'yish", () => pickDialog(+g.value), 'btn primary'), btn('Excel uchun yuklab olish', () => exportList('davomat'))), h('div', { class: 'pager' }, g, btn('←', step(-1)), name, btn('→', step(1))), h('p', { class: 'muted' }, "Raqam: baho. + keldi, K kechikdi, S sababli, – kelmadi. Sanani bossangiz, o'sha dars ochiladi."), body); await draw();
}
const exportList = async kind => { const r = await api('GET', '/api/admin/export?kind=' + kind); download(r.name, r.csv); toast('Fayl yuklandi'); };

// ---------- Guruhlar ----------
function groupDialog(g, done) {
  const name = input({ required: true, maxlength: 30, placeholder: '1-guruh yoki Tibbiyot, kechki' }, g?.name), mode = select([['oy', 'Har oy bir xil summa'], ['dars', 'Har bir dars uchun']], g?.mode ?? 'oy'), price = moneyInput(g?.price), absent = check("Sababsiz kelmagan dars uchun ham hisoblansin", g?.absent);
  const url = input({ type: 'url', maxlength: 500, placeholder: 'https://meet.google.com/…' }, g?.link), note = area({ rows: 2, maxlength: 1000 }, g?.note), label = h('span'), sync = () => { absent.row.hidden = mode.value !== 'dars'; label.textContent = mode.value === 'dars' ? "Bir dars narxi (so'm)" : "Oylik narx (so'm)"; }; mode.addEventListener('change', sync); sync();
  const d = dialog(g ? 'Guruhni tahrirlash' : 'Yangi guruh', h('form', { onsubmit: act(async () => {
    const body = { name: name.value, mode: mode.value, price: number(price.value), absent: absent.el.checked, link: url.value.trim(), note: note.value }; await api(g ? 'PUT' : 'POST', '/api/admin/groups' + (g ? '/' + g.id : ''), body); d.close(); toast('Guruh saqlandi'); await done();
  }) }, field('Guruh nomi', name), h('div', { class: 'row' }, field("To'lov turi", mode), h('label', { class: 'field' }, label, price)), absent.row, h('p', { class: 'muted' }, "Narx yozilsa, qarz o'zi hisoblanadi: oylik to'lov shu oydan boshlab har oy qo'shiladi. Alohida kelishilgan o'quvchining narxini uning kartasida yozasiz."),
  field("Onlayn dars havolasi (bo'lsa)", url, "O'quvchining bosh sahifasida «Onlayn darsga kirish» tugmasi bo'lib chiqadi"), field("Eslatma (faqat o'zingizga)", note), save()));
}
/** Guruhdagi o'quvchilar ro'yxati: kim shu oy uchun to'lagani yonida ko'rinadi. */
function members(people) {
  if (!people.length) return null; const due = people.filter(p => p.pay.state), full = due.filter(p => p.pay.state === 'tolangan').length;
  return h('details', { class: 'members' }, h('summary', {}, "O'quvchilar", due.length > 0 && tag(`${full} / ${due.length} to'ladi`, full === due.length ? 'good' : 'mid')), h('ul', { class: 'rows tight' }, people.map(p => h('li', {}, link('#/ustoz/oquvchi/' + p.id, p.name, 'grow'), h('span', { class: 'tags-in' }, p.state === 'tatil' ? tag("Ta'tilda", 'mid') : payTags(p.pay, p.balance).slice(0, 2), p.state !== 'tatil' && !p.pay.state && balanceTag(p.balance))))));
}
async function groupsTab(box, me) {
  const { groups, students } = await lists(), again = () => groupsTab(box, me);
  fill(box, head('Guruhlar', btn('+ Yangi guruh', async () => groupDialog(null, again), 'btn primary')), groups.length ? h('div', { class: 'tiles' }, groups.map(g => h('section', { class: 'panel' }, h('h3', {}, g.name), h('p', { class: 'muted' }, `${g.students} o'quvchi. `, g.price ? `${money(g.price)} ${g.mode === 'oy' ? 'oyiga' : 'har dars uchun'}` : "Narx yozilmagan"),
    g.link && h('p', {}, h('a', { href: g.link, target: '_blank', rel: 'noopener' }, 'Onlayn dars havolasi')), g.note && h('p', {}, g.note), members(students.filter(s => s.class === g.name && s.state !== 'ketgan')),
    h('div', { class: 'row' }, g.students > 0 && link(`#/ustoz/mashgulot/g${g.id}-${today()}`, 'Davomat', 'btn'), btn('Tahrirlash', async () => groupDialog(g, again), 'quiet'), !g.students && btn("O'chirish", async () => { if (!confirm(`"${g.name}" guruhi o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/groups/' + g.id); toast("Guruh o'chirildi"); await again(); }, 'quiet danger'))))) : empty("Hali guruh yo'q. Guruh oching va narxini yozing: davomat va to'lov shunga qarab ishlaydi."));
}

// ---------- Uy vazifa ----------
const HW = { yangi: ['Topshirmagan', 'done'], otgan: ["Topshirmadi, muddati o'tgan", 'low'], topshirildi: ['Tekshirish kerak', 'mid'], qaytarildi: ['Qayta ishlashga berilgan', 'mid'], tekshirildi: ['Tekshirilgan', 'good'] };
async function homeworkTab(box, me, id) {
  if (id) return homeworkView(box, me, id);
  const { homework, now } = await api('GET', '/api/admin/homework'), line = x => h('li', {}, h('div', { class: 'grow' }, link('#/ustoz/vazifalar/' + x.id, h('strong', {}, x.title)), h('small', { class: 'muted' }, `Muddati: ${moment(x.due)}. ${x.classes.join(', ')}${x.one ? `${x.classes.length ? ' va ' : ''}${x.one} ta o'quvchi` : x.classes.length ? '' : 'Hammaga'}`)), h('span', {}, `${x.done} / ${x.total} topshirdi`), x.wait > 0 && tag(`${x.wait} ta tekshirilmagan`, 'mid'), link('#/ustoz/vazifa/' + x.id, 'Tahrirlash'));
  const live = homework.filter(x => x.due > now || x.wait), old = homework.filter(x => !live.includes(x));
  fill(box, head('Uy vazifalar', link('#/ustoz/vazifa/yangi', '+ Yangi vazifa', 'btn primary')), homework.length ? [live.length > 0 && h('ul', { class: 'rows tests' }, live.map(line)), old.length > 0 && h('details', { class: 'adder', open: !live.length }, h('summary', {}, `Tugaganlari (${old.length} ta)`), h('ul', { class: 'rows tests' }, old.map(line)))] : empty("Hali vazifa berilmagan. O'quvchi javobini yozadi yoki daftarini rasmga olib yuboradi, siz shu yerda baholaysiz."));
}
async function homeworkEdit(box, me, id) {
  const isNew = id === 'yangi', [data, cat, x] = await Promise.all([lists(), api('GET', '/api/catalog'), isNew ? null : api('GET', '/api/admin/homework/' + id)]); let dirty = false;
  const start = forGroup; forGroup = null; const t2 = new Date(); t2.setDate(t2.getDate() + 2); t2.setHours(20, 0, 0, 0);
  const title = input({ required: true, maxlength: 200, placeholder: "masalan, Hujayra bo'linishi, 12–15-mashqlar" }, x?.title), text = area({ rows: 6, maxlength: 10000, placeholder: 'Nima qilish kerak? Kitob beti, savollar, havola…' }, x?.text), files = [...(x?.files ?? [])], due = input({ type: 'datetime-local', required: true }, localTime(x?.due ?? t2.getTime()));
  const lesson = h('select', {}, h('option', { value: '' }, 'Biriktirilmagan'), [...new Set(cat.lessons.map(l => l.grade))].map(g => h('optgroup', { label: section(g) }, cat.lessons.filter(l => l.grade === g).map(l => h('option', { value: String(l.id) }, l.title))))); lesson.value = String(x?.lesson_id ?? '');
  const late = check("Muddatidan keyin ham topshirsa bo'ladi", x?.late ?? true), pick = (v, t, on) => { const c = h('input', { type: 'checkbox', value: v }); c.checked = on; return h('label', { class: 'pick' }, c, h('span', {}, t)); };
  const groups = data.groups.map(g => pick(g.name, g.name, x ? x.classes.includes(g.name) : g.name === start)), people = data.students.filter(s => s.state === 'faol').map(s => pick(String(s.id), `${s.name} (${s.class})`, !!x?.peopleIds.includes(s.id))), on = a => a.map(l => l.firstChild).filter(c => c.checked).map(c => c.value);
  fill(box, link('#/ustoz/vazifalar', '← Uy vazifalar', 'back'), h('form', { class: 'panel', oninput: () => { dirty = true; }, onsubmit: act(async () => {
    const r = await api(isNew ? 'POST' : 'PUT', '/api/admin/homework' + (isNew ? '' : '/' + id), { title: title.value, text: text.value, files, lesson_id: +lesson.value || null, classes: on(groups), people: on(people).map(Number), due: new Date(due.value).getTime(), late: late.el.checked }); dirty = false; toast(isNew ? "Vazifa berildi, o'quvchilarga xabar bordi" : 'Saqlandi'); go('#/ustoz/vazifalar/' + r.id);
  }) }, h('h2', {}, isNew ? 'Yangi uy vazifa' : 'Vazifani tahrirlash'), field('Nomi', title), field('Topshiriq matni', text), h('div', {}, h('b', {}, 'Fayllar'), attach(files, () => { dirty = true; })), h('div', { class: 'row' }, field('Topshirish muddati', due), field('Saytdagi dars', lesson)), late.row,
  h('fieldset', { class: 'picks-in' }, h('legend', {}, "Kimlar uchun? Hech biri belgilanmasa, hamma o'quvchilaringiz uchun"), groups), people.length > 0 && h('details', { class: 'adder', open: !!x?.peopleIds.length }, h('summary', {}, "Alohida o'quvchilarni tanlash"), h('div', { class: 'picks-in' }, people)),
  h('div', { class: 'row' }, save(isNew ? 'Vazifa berish' : 'Saqlash'), !isNew && btn("O'chirish", async () => { if (!confirm("Vazifa va o'quvchilar yuborgan ishlar o'chirilsinmi?")) return; await api('DELETE', '/api/admin/homework/' + id); dirty = false; toast("Vazifa o'chirildi"); go('#/ustoz/vazifalar'); }, 'danger'))));
  guard(box, () => dirty);
}
async function homeworkView(box, me, id) {
  const x = await api('GET', '/api/admin/homework/' + id), order = { topshirildi: 0, qaytarildi: 1, yangi: 2, otgan: 3, tekshirildi: 4 }, people = [...x.people].sort((a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name)), n = k => x.people.filter(p => p.state === k).length;
  const row = p => { const w = p.work, top = [avatar(p), h('span', { class: 'grow' }, h('strong', {}, p.name), h('small', { class: 'muted' }, [p.class, w && `yubordi: ${moment(w.at)}${w.at > x.due ? ' (kechikib)' : ''}`].filter(Boolean).join(', '))), tag(p.state === 'tekshirildi' ? `${w.score} ball` : HW[p.state][0], HW[p.state][1])];
    if (!w) return h('div', { class: 'work-row' }, top);
    const score = h('input', { type: 'number', min: 0, max: 100, step: 1, value: w.score ?? '', placeholder: '0–100', 'aria-label': 'Ball' }), note = area({ rows: 2, maxlength: 3000, placeholder: "Nimasi yaxshi, nimani tuzatish kerak?" }, w.comment);
    const send = back => async () => { await api('POST', `/api/admin/homework/${id}/check`, { user: p.id, back, score: back ? null : score.value, comment: note.value }); toast(back ? 'Qaytarildi' : 'Baholandi'); const y = scrollY; await homeworkView(box, me, id); scrollTo(0, y); };
    return h('details', { class: 'work-row', open: p.state === 'topshirildi' && n('topshirildi') < 4 }, h('summary', {}, top), h('div', { class: 'work-body' }, w.text && h('p', { class: 'answer pre' }, w.text), fileList(w.files), h('div', { class: 'row' }, [100, 90, 80, 70, 60].map(v => h('button', { type: 'button', class: 'btn mini', onclick: () => { score.value = v; } }, String(v))), h('label', { class: 'field score-in' }, h('span', {}, 'Ball'), score)), field('Izoh', note), h('div', { class: 'row' }, btn('Baholash', send(false), 'btn primary'), btn('Qayta ishlashga berish', send(true)))));
  };
  fill(box, link('#/ustoz/vazifalar', '← Uy vazifalar', 'back'), h('section', { class: 'panel' }, h('div', { class: 'bar-head' }, h('h2', {}, x.title), link('#/ustoz/vazifa/' + id, 'Tahrirlash', 'btn')), h('p', { class: 'muted' }, `Muddati: ${moment(x.due)}. ${[...x.classes, x.peopleIds.length && `${x.peopleIds.length} ta o'quvchi`].filter(Boolean).join(', ') || "Hamma o'quvchilar"}.`), x.text && h('p', { class: 'pre' }, x.text), fileList(x.files)),
    h('section', { class: 'facts' }, fact(`${x.people.filter(p => p.work).length} / ${x.people.length}`, 'topshirdi'), fact(n('topshirildi'), 'tekshirish kerak', n('topshirildi') ? 'warm' : ''), fact(n('yangi') + n('otgan'), 'topshirmagan')), people.length ? h('div', { class: 'works' }, people.map(row)) : empty("Tanlangan guruhda faol o'quvchi yo'q."));
}

// ---------- To'lovlar ----------
async function payDialog({ user, after }) {
  let who = null; if (!user) { const { students } = await api('GET', '/api/admin/students'); who = h('select', { required: true }, h('option', { value: '' }, 'Tanlang'), students.filter(s => s.state !== 'ketgan').map(s => h('option', { value: String(s.id) }, `${s.name} (${s.class})${s.balance < 0 ? ', qarzi ' + money(-s.balance) : ''}`))); who.addEventListener('change', () => { const s = students.find(x => String(x.id) === who.value); if (s?.balance < 0) sum.value = String(-s.balance).replace(/\B(?=(\d{3})+$)/g, ' '); }); }
  const sum = moneyInput(user?.balance < 0 ? -user.balance : user?.fee, { required: true }), how = select(Object.entries(PAY), 'naqd'), day = input({ type: 'date', required: true, max: today() }, today()), note = input({ maxlength: 200, placeholder: 'ixtiyoriy' });
  const d = dialog(user ? `${user.name}: to'lov` : "To'lov qabul qilish", h('form', { onsubmit: act(async () => { const shut = user?.pay?.locked, r = await api('POST', '/api/admin/payments', { user_id: user?.id ?? +who.value, amount: number(sum.value), method: how.value, day: day.value, note: note.value }); d.close(); toast(r.locked ? `Yozildi, lekin oylik to'liq yopilmadi: sayt hali yopiq. Ochish uchun muhlat bering.` : (r.balance < 0 ? `Yozildi. Qolgan qarz: ${money(-r.balance)}` : "To'lov yozildi") + (shut ? '. Sayt ochildi' : ''), r.locked); await after(); }) },
    user?.pay?.locked && h('p', { class: 'warn' }, `Sayt ochilishi uchun kamida ${money(user.pay.need)} kerak. Kam bo'lsa, yozib, keyin muhlat bering.`), who && field("O'quvchi", who), field("Summa (so'm)", sum), h('div', { class: 'row' }, field('Turi', how), field('Sanasi', day)), field('Izoh', note), h('p', { class: 'muted' }, "O'quvchiga to'lov qabul qilingani haqida xabar boradi."), save("To'lovni yozish")));
}
/** To'lovsiz, tanlangan kungacha ochib turish. */
function graceDialog({ user, after }) {
  const day = input({ type: 'date', required: true, min: today(), max: addDays(today(), 60) }, user.pay.grace || addDays(today(), 7)), send = async until => { await api('PUT', `/api/admin/students/${user.id}/grace`, { until }); d.close(); toast(until ? `Muhlat berildi: ${dayName(until)}gacha` : 'Muhlat bekor qilindi'); await after(); };
  const d = dialog(`${user.name}: muhlat berish`, h('form', { onsubmit: act(() => send(day.value)) }, h('p', {}, "Qarzi qoladi, lekin shu kungacha sayt ochiq turadi. To'lamasa, ertasiga yana yopiladi."), field('Qaysi kungacha?', day), h('div', { class: 'row' }, save('Muhlat berish'), user.pay.grace && btn('Muhlatni bekor qilish', () => send(''), 'quiet danger'))));
}
/** Qulflangan o'quvchida ochish tugmalari, qolganida oddiy to'lov. */
const payButtons = (user, after, main = 'btn') => user.pay.locked ? [btn("Naqd to'ladi", () => payDialog({ user, after }), 'btn primary'), btn('Muhlat berish', async () => graceDialog({ user, after }))] : [btn(main === 'btn' ? "To'lov" : "+ To'lov", () => payDialog({ user, after }), main), user.pay.grace && user.pay.left > 0 && btn('Muhlat', async () => graceDialog({ user, after }), 'quiet')];
async function moneyTab(box, me, arg) {
  const month = /^20\d\d-\d\d$/.test(arg ?? '') ? arg : today().slice(0, 7), t = await api('GET', '/api/admin/money?month=' + month), again = () => moneyTab(box, me, arg), cheks = await cheksBox(again), total = (a, k) => a.reduce((s, x) => s + x[k], 0);
  const income = total(t.payments, 'amount'), spent = total(t.expenses, 'amount'), owe = t.people.filter(p => p.balance < 0), filter = select([['', 'Hamma guruhlar'], ...[...new Set(t.people.map(p => p.class))].map(c => [c, c])], '', { onchange: () => draw(), 'aria-label': 'Guruh' }), shut = t.people.filter(p => p.pay.locked).length, only = select([['', 'Hamma holatlar'], ['yopiq', `Sayt yopiq (${shut})`], ['qarz', `Qarzi bor (${owe.length})`], ['tolangan', "Shu oy to'lagan"]], '', { onchange: () => draw(), 'aria-label': "To'lov holati" }), fits = p => ({ '': true, yopiq: p.pay.locked, qarz: p.balance < 0, tolangan: p.pay.state === 'tolangan' })[only.value], table = h('div', { class: 'scroll' });
  const draw = () => { const rows = t.people.filter(p => (!filter.value || p.class === filter.value) && fits(p)); fill(table, rows.length ? h('table', { class: 'cash' }, h('thead', {}, h('tr', {}, ["O'quvchi", 'Shu oy hisoblandi', "Shu oy to'ladi", 'Umumiy hisob', ''].map(x => h('th', {}, x)))), h('tbody', {}, rows.map(p => h('tr', {}, h('td', {}, h('a', { class: 'by', href: '#/ustoz/oquvchi/' + p.id }, avatar(p), h('span', {}, h('strong', {}, p.name), h('small', {}, p.class + (p.state === 'faol' ? '' : ', ' + LIFE[p.state].toLowerCase()))))), h('td', { 'data-t': 'Hisoblandi' }, p.due ? money(p.due) : '–'), h('td', { 'data-t': "To'ladi" }, p.paid ? money(p.paid) : '–'), h('td', {}, h('span', { class: 'tags-in' }, payTags(p.pay, p.balance))), h('td', {}, h('div', { class: 'row pay-do' }, payButtons(p, again))))))) : empty(t.people.length ? 'Bu tanlovda hech kim yo\'q.' : "Hali o'quvchi yo'q.")); };
  const spend = () => { const sum = moneyInput(0, { required: true }), day = input({ type: 'date', required: true }, today()), note = input({ required: true, maxlength: 200, placeholder: 'masalan, xona ijarasi' }); const d = dialog("Xarajat qo'shish", h('form', { onsubmit: act(async () => { await api('POST', '/api/admin/expenses', { amount: number(sum.value), day: day.value, note: note.value }); d.close(); toast('Xarajat yozildi'); await again(); }) }, field('Nima uchun', note), h('div', { class: 'row' }, field("Summa (so'm)", sum), field('Sanasi', day)), save())); };
  fill(box, head("To'lovlar", btn("+ To'lov", () => payDialog({ after: again }), 'btn primary'), btn('+ Xarajat', async () => spend()), btn('Excel uchun yuklab olish', () => exportList('tolovlar'))),
    h('div', { class: 'pager' }, link('#/ustoz/tolovlar/' + addMonths(month, -1), '←', 'btn'), h('strong', {}, monthName(month)), link('#/ustoz/tolovlar/' + addMonths(month, 1), '→', 'btn')),
    h('section', { class: 'facts' }, fact(money(income), 'tushdi'), fact(money(spent), 'xarajat'), fact(money(income - spent), 'sof daromad'), fact(money(-total(owe, 'balance')), owe.length ? `umumiy qarz, ${owe.length} ta o'quvchi` : "qarz yo'q", owe.length ? 'bad' : '')),
    !t.people.some(p => p.fee) && t.people.length > 0 && h('p', { class: 'warn' }, 'Guruh narxi yozilmagan, shuning uchun qarz hisoblanmayapti. ', link('#/ustoz/guruhlar', 'Narxni yozish')),
    shut > 0 && h('p', { class: 'warn' }, `${shut} ta o'quvchiga sayt yopiq. Naqd to'lagan bo'lsa, ismi yonidagi «Naqd to'ladi»ni bosing.`),
    cheks,
    h('div', { class: 'row filters' }, filter, only, owe.length > 0 && btn('Qarzdorlarga eslatma yuborish', async () => { if (!confirm(`${owe.length} ta o'quvchiga qarzi haqida xabar yuborilsinmi? Xabar ularning saytdagi chatiga boradi.`)) return; const { n } = await api('POST', '/api/admin/money/remind', { ids: owe.map(p => p.id) }); toast(n ? `${n} ta o'quvchiga yuborildi` : 'Bugun hammasiga yuborilgan'); })), table,
    h('div', { class: 'two' }, h('section', { class: 'panel' }, h('h2', {}, `${monthName(month)}: tushumlar`), t.payments.length ? h('ul', { class: 'rows' }, t.payments.map(p => h('li', {}, h('span', { class: 'grow' }, link('#/ustoz/oquvchi/' + p.user_id, p.name), h('small', { class: 'muted block' }, [dayName(p.day), PAY[p.method], p.note].filter(Boolean).join(', '))), h('b', {}, money(p.amount)), btn("O'chirish", async () => { if (!confirm(`${p.name}ning ${money(p.amount)} to'lovi o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/payments/' + p.id); toast("To'lov o'chirildi"); await again(); }, 'quiet danger')))) : h('p', { class: 'muted' }, "Bu oyda to'lov yozilmagan.")),
      h('div', {}, h('section', { class: 'panel' }, h('h2', {}, 'Xarajatlar'), t.expenses.length ? h('ul', { class: 'rows' }, t.expenses.map(x => h('li', {}, h('span', { class: 'grow' }, x.note, h('small', { class: 'muted block' }, dayName(x.day))), h('b', {}, money(x.amount)), btn("O'chirish", async () => { if (!confirm(`"${x.note}" xarajati o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/expenses/' + x.id); await again(); }, 'quiet danger')))) : h('p', { class: 'muted' }, "Bu oyda xarajat yozilmagan.")),
        t.months.length > 0 && h('section', { class: 'panel' }, h('h2', {}, "Oylar bo'yicha"), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Oy', 'Tushdi', 'Xarajat', 'Qoldi'].map(x => h('th', {}, x)))), h('tbody', {}, t.months.map(x => h('tr', {}, h('td', {}, link('#/ustoz/tolovlar/' + x.month, monthName(x.month))), h('td', {}, money(x.income)), h('td', {}, money(x.spent)), h('td', {}, h('b', {}, money(x.income - x.spent))))))))))));
  draw();
}

// ---------- E'lonlar ----------
async function newsDialog(done = async () => go('#/ustoz/elonlar')) {
  const { groups } = await api('GET', '/api/admin/groups'), title = input({ required: true, maxlength: 200, placeholder: "masalan, Ertangi dars soat 16:00 da" }), text = area({ rows: 5, maxlength: 5000 }), pin = check("Tepada ushlab turish", false), picks = groups.map(g => h('label', { class: 'pick' }, h('input', { type: 'checkbox', value: g.name }), h('span', {}, g.name)));
  const d = dialog("Yangi e'lon", h('form', { onsubmit: act(async () => { await api('POST', '/api/admin/news', { title: title.value, text: text.value, pinned: pin.el.checked, classes: picks.map(p => p.firstChild).filter(c => c.checked).map(c => c.value) }); d.close(); toast("E'lon yuborildi"); await done(); }) }, field('Sarlavha', title), field('Matn', text), groups.length > 0 && h('fieldset', { class: 'picks-in' }, h('legend', {}, 'Kimlar uchun? Belgilanmasa, hammaga'), picks), pin.row, save('Yuborish')));
}
async function newsTab(box) {
  const { news } = await api('GET', '/api/admin/news'), again = () => newsTab(box);
  fill(box, head("E'lonlar", btn("+ Yangi e'lon", () => newsDialog(again), 'btn primary')), news.length ? h('div', { class: 'news' }, news.map(n => h('article', { class: 'panel' }, h('h3', {}, n.pinned ? tag('Tepada', 'good') : '', ' ', n.title), h('p', { class: 'muted' }, `${moment(n.at)}. ${n.classes.length ? n.classes.join(', ') : 'Hammaga'}`), n.text && h('p', { class: 'pre' }, n.text),
    h('div', { class: 'row' }, btn(n.pinned ? 'Tepadan olish' : 'Tepaga chiqarish', async () => { await api('PUT', '/api/admin/news/' + n.id, { pinned: !n.pinned }); await again(); }, 'quiet'), btn("O'chirish", async () => { if (!confirm(`"${n.title}" e'loni o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/news/' + n.id); await again(); }, 'quiet danger'))))) : empty("Hali e'lon yo'q. Dars vaqti o'zgarsa yoki muhim gap bo'lsa, shu yerdan yozing: o'quvchilar bosh sahifasida va chatida ko'radi."));
}

// ---------- O'quvchi kartasi ----------
/** p: umumiy profil. Karta, to'lov, davomat va vazifa. */
export async function studentCard(p, again) {
  const [c, { groups }] = await Promise.all([api('GET', `/api/admin/students/${p.id}/card`), api('GET', '/api/admin/groups')]), w = c.wallet, a = c.attendance, tel = v => v ? h('a', { href: 'tel:' + v }, v) : h('span', { class: 'muted' }, 'yozilmagan');
  const edit = () => {
    const f = { name: input({ required: true, maxlength: 80 }, p.name), phone: input({ type: 'tel', maxlength: 20, placeholder: '90 123 45 67' }, c.phone), parent_name: input({ maxlength: 80 }, c.parent_name), parent_phone: input({ type: 'tel', maxlength: 20, placeholder: '90 123 45 67' }, c.parent_phone), birthday: input({ type: 'date', max: today() }, c.birthday), school: input({ maxlength: 100 }, c.school), goal: input({ maxlength: 300, placeholder: 'masalan, Tibbiyot akademiyasiga kirish' }, c.goal), joined: input({ type: 'date' }, c.joined), note: area({ rows: 3, maxlength: 3000 }, c.note) };
    const cls = select([...new Set([...groups.map(g => g.name), p.class])].map(x => [x, x]), p.class), st = select(Object.entries(LIFE), c.state), own = moneyInput(c.fee, { placeholder: 'guruh narxi' }), free = check("Bepul o'qiydi", c.fee === 0, { onchange: () => { own.disabled = free.el.checked; } }); own.disabled = c.fee === 0;
    const d = dialog("O'quvchi ma'lumotlari", h('form', { onsubmit: act(async () => { if (st.value === 'ketgan' && c.state !== 'ketgan' && !confirm(`${p.name} arxivga olinsinmi? Saytga kira olmaydi, lekin to'lov, davomat va natijalari saqlanadi.`)) return; await api('PUT', `/api/admin/students/${p.id}/card`, { ...Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value])), class: cls.value, state: st.value, fee: free.el.checked ? 0 : number(own.value) || null }); d.close(); toast('Saqlandi'); await again(); }) },
      field('Familiya va ism', f.name), h('div', { class: 'row' }, field('Guruhi', cls), field('Holati', st)), h('div', { class: 'row' }, field('Telefoni', f.phone), field("Tug'ilgan kuni", f.birthday)), h('div', { class: 'row' }, field('Ota-onasining ismi', f.parent_name), field('Ota-onasining telefoni', f.parent_phone)), h('div', { class: 'row' }, field('Maktabi', f.school), field('Maqsadi', f.goal)),
      h('div', { class: 'row' }, field('Kelishilgan narx', own, "Bo'sh qolsa, guruh narxi olinadi"), field('Boshlagan kuni', f.joined)), free.row, field("Ustoz izohi (faqat siz ko'rasiz)", f.note), save()));
  };
  const extra = () => { const sum = moneyInput(0, { required: true }), note = input({ required: true, maxlength: 200, placeholder: 'masalan, qo\'llanma' }); const d = dialog("Qo'shimcha hisob", h('form', { onsubmit: act(async () => { await api('POST', '/api/admin/dues', { user_id: p.id, amount: number(sum.value), note: note.value }); d.close(); toast("Qarzga qo'shildi"); await again(); }) }, h('p', { class: 'muted' }, "Kitob, imtihon yoki boshqa narsa uchun pul. O'quvchining qarziga qo'shiladi."), field('Nima uchun', note), field("Summa (so'm)", sum), save("Qo'shish"))); };
  const fix = x => { const sum = moneyInput(x.amount), d = dialog("Hisobni o'zgartirish", h('form', { onsubmit: act(async () => { await api('PUT', '/api/admin/dues/' + x.id, { amount: number(sum.value) }); d.close(); toast('Saqlandi'); await again(); }) }, h('p', { class: 'muted' }, `${dueName(x)}. Chegirma bersangiz, yangi summani yozing. Kechirsangiz, bo'sh qoldiring.`), field("Summa (so'm)", sum), save())); };
  return {
    tags: [c.state !== 'faol' && tag(LIFE[c.state], c.state === 'tatil' ? 'mid' : 'low'), payTags(c.pay, w.balance)],
    actions: [payButtons({ id: p.id, name: p.name, balance: w.balance, fee: w.fee, pay: c.pay }, again, 'btn primary'), btn("Ma'lumotlarini tahrirlash", async () => edit())],
    body: h('div', { class: 'two' },
      h('div', {}, h('section', { class: 'panel' }, h('h2', {}, "To'lov"), h('p', {}, w.fee ? `Narxi: ${money(w.fee)} ${w.mode === 'oy' ? 'oyiga' : 'har dars uchun'}${c.fee === null ? '' : ' (alohida kelishilgan)'}` : c.fee === 0 ? "Bepul o'qiydi" : 'Guruh narxi yozilmagan'), w.dues.length > 0 && h('ul', { class: 'rows' }, w.dues.slice(0, 6).map(x => h('li', {}, h('span', { class: 'grow' }, dueName(x)), h('b', {}, money(x.amount)), btn("O'zgartirish", async () => fix(x), 'quiet')))),
        w.payments.length > 0 && [h('h3', {}, "To'lovlari"), h('ul', { class: 'rows' }, w.payments.slice(0, 6).map(x => h('li', {}, h('span', { class: 'grow' }, `${dayName(x.day)}, ${PAY[x.method]}`, x.note && h('small', { class: 'muted block' }, x.note)), h('b', { class: 'plus-sum' }, '+' + money(x.amount)))))], h('div', { class: 'row' }, btn("Qo'shimcha hisob", async () => extra(), 'quiet'))),
        h('section', { class: 'panel' }, h('h2', {}, 'Davomat'), visitsBlock(a, c.visits)), c.homework.length > 0 && h('section', { class: 'panel' }, h('h2', {}, 'Uy vazifalari'), h('ul', { class: 'rows' }, c.homework.map(x => h('li', {}, link('#/ustoz/vazifalar/' + x.id, x.title, 'grow'), tag(x.state === 'tekshirildi' ? `${x.score} ball` : HW[x.state][0], HW[x.state][1])))))),
      h('div', {}, h('section', { class: 'panel' }, h('h2', {}, "Bog'lanish"), h('dl', { class: 'facts-list' }, [['Telefoni', tel(c.phone)], ['Ota-onasi', h('span', {}, c.parent_name && c.parent_name + ' ', tel(c.parent_phone))], c.birthday && ["Tug'ilgan kuni", `${dayName(c.birthday)}, ${c.birthday.slice(0, 4)}`], c.school && ['Maktabi', c.school], c.goal && ['Maqsadi', c.goal], c.joined && ['Boshlagan', `${dayName(c.joined)}, ${c.joined.slice(0, 4)}`]].filter(Boolean).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))),
        c.note && h('section', { class: 'panel' }, h('h2', {}, 'Ustoz izohi'), h('p', { class: 'pre' }, c.note), h('small', { class: 'muted' }, "Faqat siz ko'rasiz")))),
  };
}
export const dueName = x => x.kind === 'oy' ? `${monthName(x.month)} uchun` : x.note;
/** Davomat xulosasi va oxirgi darslar: ustoz va o'quvchiga bir xil ko'rinadi. */
export const visitsBlock = (a, visits) => a.total ? [h('p', {}, `${a.total} ta darsdan ${a.came} tasiga keldi (${a.percent}%)` + (a.late ? `, ${a.late} marta kechikdi` : '') + (a.missed ? `, ${a.missed} marta sababsiz kelmadi` : '') + '.' + (a.mark ? ` O'rtacha baho: ${a.mark}.` : '')),
  h('ul', { class: 'rows' }, visits.map(v => h('li', {}, h('b', { class: 'wd' }, dayName(v.day)), h('span', { class: 'grow' }, v.topic || v.title, v.note && h('small', { class: 'muted block' }, v.note)), v.mark && tag('Baho: ' + v.mark, 'good'), tag(...CAME[v.state].slice(0, 2)))))] : h('p', { class: 'muted' }, "Hali davomat qo'yilmagan.");
export { HW };

export const tutorTabs = me => ({ bugun: b => dayTab(b, me), davomat: (b, a) => journalTab(b, me, a), mashgulot: (b, a) => meetTab(b, me, a), guruhlar: b => groupsTab(b, me), vazifalar: (b, a) => homeworkTab(b, me, a), vazifa: (b, a) => homeworkEdit(b, me, a), tolovlar: (b, a) => moneyTab(b, me, a), elonlar: b => newsTab(b) });
