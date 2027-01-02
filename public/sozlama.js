// Profil va sozlamalar: shaxsiy ma'lumot, ustoz tanishtiruvi, ish tartibi, ko'rinish, bildirishnomalar, xavfsizlik.
import { h, fill, api, toast, act, field, input, area, check, select, fact, dialog, copy, download, moment, passwordForm, guard, payTag, balanceTag } from './ui.js';
import { photo, progress } from './profile.js';
import { teacherCard } from './kabinet.js';
import { decor } from './winter.js';
import { openChat } from './chat.js';

/** Matn o'lchami, bezak va harakat: hisobga kirganda va sozlama o'zgarganda qo'llanadi. */
export function applyView(p = {}) {
  const c = document.documentElement.classList; c.toggle('size-katta', p.size === 'katta'); c.toggle('size-juda', p.size === 'juda'); c.toggle('calm', !!p.calm); decor(p.decor !== false);
}
const save = (t = 'Saqlash') => h('button', { type: 'submit', class: 'primary' }, t);
const store = async (me, body) => { me.prefs = (await api('PUT', '/api/settings', body)).prefs; toast('Saqlandi'); };
const TABS = { student: [['', 'Natijalarim'], ['malumot', "Ma'lumotlarim"], ['korinish', "Ko'rinish"], ['bildirishnoma', 'Bildirishnomalar'], ['xavfsizlik', 'Xavfsizlik']], teacher: [['', 'Profilim'], ['tanishtiruv', 'Tanishtiruvim'], ['ish', 'Ish tartibi'], ['korinish', "Ko'rinish"], ['xavfsizlik', 'Xavfsizlik'], ['tarix', 'Amallar tarixi']], support: [['', 'Profilim'], ['korinish', "Ko'rinish"], ['xavfsizlik', 'Xavfsizlik']] };

export async function settingsPage({ main, me, hero, onChange }, arg = '') {
  const tabs = TABS[me.role], tab = tabs.some(([k]) => k === arg) ? arg : '', box = h('div', { class: 'settings' }), pic = photo(me, onChange), name = h('h1', {}, me.name);
  fill(main, hero(me.track === 'sertifikat' ? 's' : me.role === 'student' ? 5 : 6, pic.pic, null, name, h('p', { class: 'tags' }, h('span', {}, me.role === 'support' ? 'Operator' : me.role === 'teacher' ? 'Repetitor' : "O'quvchi"), me.class && h('span', {}, me.class), me.track === 'sertifikat' && h('span', {}, 'Sertifikatga tayyorlov')), h('p', {}, 'Login: ', h('strong', {}, me.login)), h('div', { class: 'row' }, pic.buttons)),
    h('nav', { class: 'tabs', 'aria-label': 'Sozlamalar' }, tabs.map(([k, t]) => h('a', { href: '#/hisob' + (k && '/' + k), 'aria-current': k === tab ? 'page' : undefined }, t))), box);
  await { '': home, malumot: personal, tanishtiruv: card, ish: work, korinish: view, bildirishnoma: notify, xavfsizlik: security, tarix: history }[tab](box, me, () => { name.textContent = me.name; onChange(); });
}

async function home(box, me) {
  const p = await api('GET', '/api/profile'), help = me.role !== 'support' && h('section', { class: 'panel help' }, h('h2', {}, 'Yordam kerakmi?'), h('p', {}, "Saytda biror narsani tushunmasangiz, Jarvisdan so'rang. U tushuntira olmasa, operatorni chaqirasiz."), h('button', { type: 'button', class: 'primary', onclick: openChat }, "Jarvisdan so'rash"));
  if (me.role === 'student') return fill(box, h('div', { class: 'profile' }, h('div', {}, progress(p, '#/testlar/')), h('div', {}, h('section', { class: 'panel' }, h('h2', {}, "To'lov"), h('p', { class: 'row' }, payTag(p.pay) ?? h('span', { class: 'muted' }, 'Shu oy uchun oylik hisoblanmagan.')), h('a', { href: '#/tolov' }, "To'lovlarim")), help)));
  if (me.role === 'support') return fill(box, h('section', { class: 'facts' }, fact(p.waiting, 'ochiq murojaat')), h('p', {}, h('a', { class: 'btn', href: '#/murojaat' }, 'Murojaatlar')));
  const s = await api('GET', '/api/settings'), c = s.prefs.card ?? {};
  // Nima to'ldirilgani va nima qolgani bir qarashda ko'rinsin
  const done = [[!!me.avatar, "Profil rasmi qo'yilgan", "Profil rasmini qo'ying", null], [!!c.about, "O'zingiz haqingizda yozilgan", "O'zingiz haqingizda yozing", '#/hisob/tanishtiruv'], [!!c.phone, 'Telefon raqami bor', "Telefon raqamingizni yozing", '#/hisob/tanishtiruv'], [!!c.pay, "To'lov ma'lumoti bor", "To'lov ma'lumotini yozing (karta raqami)", '#/hisob/tanishtiruv'], [s.twofa, 'Ikki bosqichli kirish yoqilgan', 'Ikki bosqichli kirishni yoqing', '#/hisob/xavfsizlik']], n = done.filter(x => x[0]).length;
  fill(box, h('section', { class: 'facts' }, fact(p.students, "o'quvchi"), fact(p.lessons, 'dars'), fact(p.videos, 'video')), h('div', { class: 'two even' }, h('section', { class: 'panel start' }, h('h2', {}, `Profil ${Math.round(100 * n / done.length)}% to'ldirilgan`), h('div', { class: 'meter', style: { '--p': 100 * n / done.length + '%' } }), h('ol', {}, done.map(([ok, a, b, to]) => h('li', { class: ok ? 'ok' : '' }, ok || !to ? h('span', {}, ok ? a : b) : h('a', { href: to }, b), ok && h('small', {}, 'Tayyor'))))),
    h('div', {}, h('p', { class: 'muted cap' }, "O'quvchilar sizni shunday ko'radi:"), teacherCard({ ...me, ...c }), help)));
}

async function personal(box, me) {
  const { card: c } = await api('GET', '/api/settings'), f = { phone: input({ type: 'tel', maxlength: 20, autocomplete: 'tel', placeholder: '90 123 45 67' }, c.phone), birthday: input({ type: 'date' }, c.birthday), parent_name: input({ maxlength: 80 }, c.parent_name), parent_phone: input({ type: 'tel', maxlength: 20, placeholder: '90 123 45 67' }, c.parent_phone), school: input({ maxlength: 100 }, c.school), goal: input({ maxlength: 300, placeholder: 'masalan, Tibbiyot akademiyasiga kirish' }, c.goal) };
  fill(box, h('form', { class: 'panel', onsubmit: act(() => store(me, { card: Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value])) })) }, h('h2', {}, "Ma'lumotlarim"), h('p', { class: 'muted' }, "Bularni faqat siz va ustozingiz ko'radi. Ism va guruhni ustoz o'zgartiradi."), h('div', { class: 'row' }, field('Telefonim', f.phone), field("Tug'ilgan kunim", f.birthday)), h('div', { class: 'row' }, field('Ota-onamning ismi', f.parent_name), field('Ota-onamning telefoni', f.parent_phone)), h('div', { class: 'row' }, field('Maktabim', f.school), field('Maqsadim', f.goal)), save()));
}

async function card(box, me, renamed) {
  const { prefs } = await api('GET', '/api/settings'), c = prefs.card ?? {}, shown = h('div'); let dirty = false;
  const f = { name: input({ required: true, maxlength: 80, placeholder: 'masalan, Karimova Nodira' }, me.name), skill: input({ maxlength: 200, placeholder: 'masalan, 8 yillik tajriba, 40 dan ortiq sertifikat egasi' }, c.skill), about: area({ rows: 5, maxlength: 1500, placeholder: "Qanday o'qitasiz, darslar qanday o'tadi, natijalaringiz…" }, c.about), phone: input({ type: 'tel', maxlength: 20, placeholder: '90 123 45 67' }, c.phone), telegram: input({ maxlength: 60, placeholder: '@biologiya_ustoz' }, c.telegram && '@' + c.telegram), address: input({ maxlength: 200, placeholder: "masalan, Chilonzor 9-kvartal, 12-uy" }, c.address), hours: input({ maxlength: 200, placeholder: 'masalan, dushanba–shanba, 9:00–20:00' }, c.hours), pay: area({ rows: 3, maxlength: 300, placeholder: "masalan, 8600 0000 0000 0000, Karimova N." }, c.pay) };
  const read = () => Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value.trim()])), look = () => fill(shown, teacherCard({ ...me, ...read(), name: read().name || me.name, telegram: read().telegram.replace(/^(https?:\/\/)?(t\.me\/)?@?/i, '') }));
  fill(box, h('div', { class: 'two' }, h('form', { class: 'panel', oninput: () => { dirty = true; look(); }, onsubmit: act(async () => { await store(me, { card: read() }); me.name = read().name; dirty = false; renamed(); }) }, h('h2', {}, "O'zingizni tanishtiring"), h('p', { class: 'muted' }, "Buni o'quvchilar bosh sahifasida ko'radi. Istamagan joyni bo'sh qoldiring."), field('Ismingiz', f.name), field('Tajribangiz', f.skill), field("O'zingiz haqingizda", f.about), h('div', { class: 'row' }, field('Telefon', f.phone), field('Telegram', f.telegram)), h('div', { class: 'row' }, field('Dars joyi', f.address), field('Ish vaqti', f.hours)), field("To'lov uchun karta yoki hisob raqami", f.pay, "O'quvchi «To'lovlarim» sahifasida ko'radi va nusxa oladi"), save()),
    h('div', {}, h('p', { class: 'muted cap' }, "O'quvchilar shunday ko'radi:"), shown))); look(); guard(box, () => dirty);
}

async function work(box, me) {
  const { prefs: p } = await api('GET', '/api/settings'), dues = check("Oylik to'lovni har oy boshida o'zi hisoblasin", p.autoDues !== false), open = check("Yangi o'quvchilar ro'yxatdan o'ta olsin", p.open !== false), lock = check("To'lamagan o'quvchiga sayt yopilsin", p.lock !== false), days = (v, name) => select(Array.from({ length: 28 }, (_, i) => [i + 1, `${i + 1}-kun`]), v, { 'aria-label': name }), payDay = days(p.payDay ?? 5, "To'lov kuni"), lockDay = days(p.lockDay ?? 15, 'Oxirgi kun');
  fill(box, h('form', { class: 'panel', onsubmit: act(() => store(me, { work: { autoDues: dues.el.checked, open: open.el.checked, lock: lock.el.checked, payDay: +payDay.value, lockDay: +lockDay.value } })) }, h('h2', {}, 'Ish tartibi'),
    h('div', { class: 'opt-row' }, dues.row, h('p', { class: 'muted' }, "Guruh narxi yozilgan bo'lsa, har oyning birinchi kuni o'quvchi hisobiga shu oy puli yoziladi. O'chirsangiz, pulni o'zingiz qo'shasiz.")), h('div', { class: 'opt-row' }, field("To'lov kuni", payDay), h('p', { class: 'muted' }, "Jarvis 2 kun oldin, shu kuni va qarz yopilguncha har 3 kunda eslatadi.")),
    h('div', { class: 'opt-row' }, lock.row, h('p', { class: 'muted' }, "Oylikni oxirgi kungacha to'lamagan o'quvchi ertasiga ertalab faqat «To'lov qiling» oynasini ko'radi. To'lov tushsa, o'zi ochiladi. Yoqsangiz, muddati o'tganlarga darrov yopiladi."), field('Oxirgi kun', lockDay)), h('div', { class: 'opt-row' }, open.row, h('p', { class: 'muted' }, "Joy qolmagan bo'lsa, o'chirib qo'ying: yangi ariza qabul qilinmaydi. Eski o'quvchilar bemalol kiraveradi.")), save()));
}

/** Kun va tun: tanlov darrov qo'llanadi va shu qurilmada qoladi (rejim.js). Menyudagi tugma bosilsa, bu yerda ham almashadi. */
function modePanel() {
  const rows = [['', 'Avtomatik', "Telefon yoki kompyuteringizning o'z sozlamasiga qarab almashadi"], ['kun', 'Kunduzgi', 'Och fon, yorug\' joyda qulay'], ['tun', 'Tungi', "To'q fon, kechqurun ko'zni charchatmaydi"]].map(([v, t, d]) => { const el = h('input', { type: 'radio', name: 'rejim', value: v, onchange: () => rejim.set(v) }); return { v, el, row: h('label', { class: 'kind' }, el, h('span', {}, h('b', {}, t), h('small', {}, d))) }; });
  const mark = () => { for (const r of rows) r.el.checked = r.v === rejim.choice; }, panel = h('section', { class: 'panel' }, h('h2', {}, 'Kunduzgi va tungi rejim'), h('fieldset', { class: 'kinds', 'aria-label': 'Rejim' }, rows.map(r => r.row)), h('p', { class: 'muted' }, 'Tanlov darrov ishlaydi va shu qurilmada saqlanadi.'));
  const sync = () => { if (panel.isConnected) mark(); else removeEventListener('rejim', sync); };
  addEventListener('rejim', sync); mark(); return panel;
}

async function view(box, me) {
  const p = me.prefs ?? {}, size = select([['oddiy', 'Oddiy'], ['katta', 'Katta'], ['juda', 'Juda katta']], p.size ?? 'oddiy'), dec = check('Qishki bezak (qor, muz, qorli o\'rmon)', p.decor !== false), quiet = check('Harakatlarni kamaytirish', p.calm);
  const now = () => ({ size: size.value, decor: dec.el.checked, calm: quiet.el.checked });
  fill(box, modePanel(), h('form', { class: 'panel', oninput: () => applyView(now()), onsubmit: act(async () => { await store(me, { view: now() }); applyView(me.prefs); }) }, h('h2', {}, "Sayt ko'rinishi"), field("Yozuvlar o'lchami", size), h('div', { class: 'opt-row' }, dec.row, h('p', { class: 'muted' }, "Bezak 1-martda o'zi o'chadi. Sizga xalaqit bersa, hozir olib tashlang.")), h('div', { class: 'opt-row' }, quiet.row, h('p', { class: 'muted' }, 'Telefon sekin ishlasa yoki harakatlar chalg\'itsa, yoqing.')), h('p', { class: 'muted' }, 'Bu sozlama faqat sizning hisobingizga tegishli.'), save()));
}

async function notify(box, me) {
  const n = me.prefs?.notify ?? {}, rows = [['vazifa', 'Uy vazifa', 'Yangi vazifa, muddat yaqinlashsa va ustoz baholasa'], ['tolov', "To'lov qabul qilingani", "Ustoz to'lovingizni yozganda"], ['elon', "Ustoz e'lonlari", 'Bosh sahifada baribir ko\'rinadi']].map(([k, t, d]) => ({ k, d, ...check(t, n[k] !== false) }));
  fill(box, h('form', { class: 'panel', onsubmit: act(() => store(me, { notify: Object.fromEntries(rows.map(r => [r.k, r.el.checked])) })) }, h('h2', {}, 'Qaysi xabarlar kelsin?'), h('p', { class: 'muted' }, "Xabarlar Jarvis chatiga keladi va o'qilmagani qizil raqam bilan turadi."), rows.map(r => h('div', { class: 'opt-row' }, r.row, h('p', { class: 'muted' }, r.d))), save()));
}

// ---------- Xavfsizlik ----------
/** Parolni so'rab, tasdiqlangach ishni bajaradi. */
function askPassword(title, text, me, fn, extra) {
  const pass = h('input', { type: 'password', autocomplete: 'current-password', required: true, maxlength: 200 });
  const d = dialog(title, h('form', { onsubmit: act(() => fn(pass.value, d)) }, text && h('p', {}, text), extra, h('input', { type: 'text', autocomplete: 'username', value: me.login, hidden: true, readonly: true }), field('Hozirgi parolingiz', pass), save('Davom etish')));
}
async function security(box, me, renamed) {
  const [s, x] = await Promise.all([api('GET', '/api/settings'), api('GET', '/api/security')]), again = () => security(box, me, renamed), staff = me.role !== 'student';
  const out = (label, fn, cls = 'quiet danger') => h('button', { type: 'button', class: cls, onclick: act(fn) }, label);
  const rename = () => { const login = input({ required: true, maxlength: 30, autocapitalize: 'none', spellcheck: 'false' }, me.login); askPassword("Loginni o'zgartirish", "Lotin harflari, raqam va nuqta, kamida 4 belgi. Keyingi safar yangi login bilan kirasiz.", me, async (password, d) => { me.login = (await api('POST', '/api/security/login', { login: login.value, password })).login; d.close(); toast("Login o'zgardi"); renamed(); dispatchEvent(new HashChangeEvent('hashchange')); }, field('Yangi login', login)); };
  fill(box, h('div', { class: 'two even' }, h('div', {},
    h('section', { class: 'panel' }, h('div', { class: 'bar-head' }, h('h2', {}, 'Ikki bosqichli kirish'), h('span', { class: 'score ' + (s.twofa ? 'good' : 'mid') }, s.twofa ? 'Yoqilgan' : "O'chiq")), h('p', {}, "Paroldan keyin telefoningizdagi ilova ko'rsatgan 6 xonali kod so'raladi. Parolingizni kimdir bilib qolsa ham, hisobingizga kira olmaydi." + (staff && !s.twofa ? ` Sizda o'quvchilar ma'lumoti${me.role === 'teacher' ? " va to'lovlar" : ''} bor, shuning uchun yoqishni maslahat beramiz.` : '')),
      s.twofa ? [h('p', { class: 'muted' }, `Qolgan zaxira kodlar: ${s.codes} ta.` + (s.codes < 3 ? " Yangilash uchun o'chirib, qayta yoqing." : '')), h('div', {}, out("O'chirish", async () => askPassword("Ikki bosqichli kirishni o'chirish", '', me, async (password, d) => { await api('POST', '/api/security/2fa/off', { password }); d.close(); toast("O'chirildi"); await again(); }), 'danger'))]
        : h('div', {}, out('Yoqish', async () => askPassword('Ikki bosqichli kirishni yoqish', "Avval telefoningizga Google Authenticator yoki shunga o'xshash ilovani o'rnating.", me, (password, d) => setup(password, d, again)), 'primary'))),
    passwordForm(me.login), h('section', { class: 'panel' }, h('h2', {}, 'Login'), h('p', {}, 'Hozirgi login: ', h('code', {}, me.login)), h('div', {}, out("O'zgartirish", async () => rename(), 'btn')))),
  h('div', {}, h('section', { class: 'panel' }, h('h2', {}, 'Kirilgan qurilmalar'), h('ul', { class: 'rows' }, x.sessions.map(d => h('li', {}, h('span', { class: 'grow' }, h('strong', {}, d.device), h('small', { class: 'muted block' }, [d.ip, d.here ? 'hozir shu qurilmadasiz' : `oxirgi marta: ${moment(d.seen)}`].filter(Boolean).join(', '))), d.here ? h('span', { class: 'score good' }, 'Shu qurilma') : out('Chiqarish', async () => { await api('DELETE', '/api/security/sessions/' + d.id); toast('Qurilmadan chiqildi'); await again(); })))),
      x.sessions.length > 1 && h('div', {}, out('Boshqa hammasidan chiqish', async () => { if (!confirm('Shu qurilmadan boshqa hammasidan chiqilsinmi?')) return; const { n } = await api('DELETE', '/api/security/sessions'); toast(`${n} ta qurilmadan chiqildi`); await again(); }, 'danger')), staff && h('p', { class: 'muted' }, "14 kun ishlatilmagan qurilmadan sayt o'zi chiqib ketadi.")),
    h('section', { class: 'panel' }, h('h2', {}, 'Oxirgi kirishlar'), x.logins.length ? h('ul', { class: 'rows' }, x.logins.map(l => h('li', {}, h('span', { class: 'grow' }, l.device, h('small', { class: 'muted block' }, [moment(l.at), l.ip].filter(Boolean).join(', '))), h('span', { class: 'score ' + ['low', 'good', 'low'][l.ok] }, ['Parol xato', 'Kirildi', 'Kod xato'][l.ok])))) : h('p', { class: 'muted' }, "Hali yozuv yo'q."), h('p', { class: 'muted' }, "Tanimagan qurilma yoki ko'p xato urinish bo'lsa, parolni almashtiring.")))));
}
async function setup(password, d, again) {
  const { secret, uri } = await api('POST', '/api/security/2fa', { password }), { qrcode } = await import('/vendor/qr.mjs'), q = qrcode(0, 'M'); q.addData(uri); q.make();
  const n = q.getModuleCount(), k = 6, cv = h('canvas', { width: (n + 8) * k, height: (n + 8) * k, class: 'qr', role: 'img', 'aria-label': 'QR kod' }), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) g.fillRect((j + 4) * k, (i + 4) * k, k, k);
  const code = h('input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, required: true, placeholder: '000000' });
  d.set(h('form', { onsubmit: act(async () => {
    const { codes } = await api('POST', '/api/security/2fa/on', { code: code.value }), text = codes.map(c => c.slice(0, 5) + '-' + c.slice(5)).join('\n');
    d.set(h('div', { class: 'stack' }, h('p', {}, "Yoqildi. Endi zaxira kodlarni saqlab qo'ying: telefoningiz yo'qolsa, shulardan biri bilan kirasiz. Har biri bir marta ishlaydi."), h('p', { class: 'warn' }, 'Kodlar faqat hozir ko\'rinadi.'), h('pre', { class: 'spare' }, text), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: act(() => copy(text)) }, 'Nusxa olish'), h('button', { type: 'button', class: 'btn', onclick: () => download('zaxira-kodlar.txt', `Biologiya sayti zaxira kodlari\n\n${text}\n`, 'text/plain') }, 'Faylga saqlash'), h('button', { type: 'button', class: 'primary', onclick: d.close }, "Saqlab qo'ydim")))); await again();
  }) }, h('ol', { class: 'how' }, h('li', {}, "Ilovani oching va «+» belgisini bosing."), h('li', {}, 'QR kodni skanerlang.', cv, h('details', {}, h('summary', {}, 'Skanerlay olmayapman'), h('p', {}, "Ilovada «Kalitni kiritish»ni tanlab, shuni yozing:"), h('code', { class: 'key' }, secret.match(/.{4}/g).join(' ')))), h('li', {}, field("Ilovada chiqqan 6 xonali kodni yozing", code))), save('Tasdiqlash'))); code.focus();
}
async function history(box) {
  const { actions } = await api('GET', '/api/security');
  fill(box, h('section', { class: 'panel' }, h('h2', {}, 'Amallar tarixi'), h('p', { class: 'muted' }, "To'lov, qarz, parol va o'chirish kabi muhim ishlar shu yerda yozilib boradi. Uni o'chirib bo'lmaydi."), actions.length ? h('ul', { class: 'rows' }, actions.map(a => h('li', {}, h('span', { class: 'grow' }, h('strong', {}, a.what), a.detail && h('small', { class: 'muted block' }, a.detail)), h('small', { class: 'muted' }, moment(a.at))))) : h('p', { class: 'muted' }, "Hali yozuv yo'q.")));
}
