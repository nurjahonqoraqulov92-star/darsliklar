import { h, fill, api, toast, act, picClass, uploadFile, badge, loadRequests, field, input, select, tag, dialog, moment, guard, download, parseBody, renderBlocks } from './ui.js';
import { SECTIONS, section, sections, setSections } from './bolim.js';
import { scene } from './scenes.js';
import { slideEditor } from './slayd.js';
import { tutorTabs, studentCard } from './repetitor.js';
import { SERT_TABS, sertAdmin } from './sert.js';
import { avatar, progress, peopleList } from './profile.js';
import { testsAdmin, testEditor } from './tests.js';

let who = null;
const GROUPS = sert => [
  ['Har kuni', [['bugun', 'Bugun'], ['davomat', 'Davomat'], ['vazifalar', 'Uy vazifalar']]],
  ["O'quvchilar", [['oquvchilar', "O'quvchilar"], ['guruhlar', 'Guruhlar'], ['tolovlar', "To'lovlar"], ['elonlar', "E'lonlar"]]],
  ["O'quv materiallari", [['darslar', 'Mavzular'], ['testlar', 'Testlar'], ['natijalar', 'Natijalar'], ['videolar', 'Videolar']]],
  ...(sert ? [['Sertifikat', SERT_TABS]] : []),
];
/** Ichki sahifa qaysi bo'limga tegishli ekani. */
const PARENT = { dars: 'darslar', test: 'testlar', oquvchi: 'oquvchilar', vazifa: 'vazifalar', mashgulot: 'davomat' };
const gradeSelect = (v, props = {}) => select(sections().map(s => [s.id, s.name]), v ?? sections()[0].id, props);

export async function admin(main, tab, arg, me) {
  who = me;
  const sert = me.track === 'sertifikat', groups = GROUPS(sert), box = h('div', { class: 'admin' });
  if (tab === 'parol') { location.replace('#/hisob/xavfsizlik'); return; } // eski havola
  const pages = { ...(sert ? sertAdmin : {}), ...tutorTabs(me), darslar: lessonsTab, dars: editor, testlar: testsAdmin, test: testEditor, oquvchilar: students, oquvchi: student, natijalar: results, videolar: videos };
  if (!pages[tab]) tab = 'bugun'; const cur = PARENT[tab] ?? tab, name = groups.flatMap(g => g[1]).find(([k]) => k === cur)?.[1];
  // Telefonda menyu yopiq turadi, bosilganda ochiladi. Katta ekranda doim chapda
  const side = h('nav', { class: 'side-nav noprint', 'aria-label': 'Panel' }, groups.map(([t, tabs]) => h('div', {}, h('h2', {}, t), tabs.map(([k, x]) => h('a', { href: '#/ustoz/' + k, 'aria-current': k === cur ? 'page' : undefined, onclick: () => side.classList.remove('open') }, x, k === 'oquvchilar' && badge())))));
  const opener = h('button', { type: 'button', class: 'side-open noprint', 'aria-expanded': 'false', onclick: () => opener.setAttribute('aria-expanded', String(side.classList.toggle('open'))) }, h('span', {}, name), badge(), h('small', {}, "Bo'limlar"));
  main.replaceChildren(h('div', { class: 'desk-wrap' }, opener, side, box));
  await pages[tab](box, arg);
}

async function lessonsTab(box) {
  const { lessons, sections: rows } = await api('GET', '/api/catalog'), again = () => lessonsTab(box); setSections(rows);
  const kept = Number(localStorage.getItem('bolim')), first = rows.some(s => s.id === kept) ? kept : rows[0].id;
  const line = l => h('li', {}, h('span', { class: 'grow' }, `${l.ord}. ${l.title}`, ' ', l.slides > 0 && tag(`${l.slides} ta slayd`, 'done')), h('a', { href: '#/dars/' + l.id }, "Ko'rish"), h('a', { href: '#/ustoz/dars/' + l.id }, 'Tahrirlash'),
    h('button', { class: 'quiet danger', onclick: act(async () => {
      if (!confirm(`"${l.title}" mavzusi, uning testi va o'quvchilar natijalari o'chiriladi. Davom etasizmi?`)) return;
      await api('DELETE', '/api/admin/lessons/' + l.id); toast("Mavzu o'chirildi"); await again();
    }) }, "O'chirish"));
  fill(box, h('div', { class: 'bar-head' }, h('h2', {}, 'Mavzular'), h('div', { class: 'row' }, h('a', { href: '#/ustoz/dars/yangi', class: 'btn primary' }, "+ Mavzu qo'shish"), h('button', { type: 'button', class: 'btn', onclick: () => sectionDialog(null, again) }, "+ Yangi bo'lim"))),
    rows.map(s => { const list = lessons.filter(l => l.grade === s.id);
      return h('details', { class: 'adder', open: s.id === first, ontoggle: e => { if (e.target.open) localStorage.setItem('bolim', s.id); } }, h('summary', {}, h('i', { class: 'swatch', 'data-grade': s.look }), h('span', { class: 'grow' }, s.name), h('small', { class: 'muted' }, list.length ? `${list.length} ta mavzu` : "bo'sh")),
        list.length > 0 && h('ul', { class: 'rows' }, list.map(line)), h('div', { class: 'row under' }, h('a', { href: '#/ustoz/dars/yangi-' + s.id, class: 'btn' }, "+ Shu bo'limga mavzu"), h('button', { type: 'button', class: 'quiet', onclick: () => sectionDialog(s, again, !list.length) }, "Bo'lim nomi va rangi"))); }));
}

/** Bo'lim ochish yoki o'zgartirish. Rangi va jonli rasmi tayyor yettitadan tanlanadi. */
function sectionDialog(s, done, empty = false) {
  const name = input({ required: true, maxlength: 60, placeholder: 'masalan, Mikrobiologiya' }, s?.name);
  const looks = Object.keys(SECTIONS).map(g => { const r = h('input', { type: 'radio', name: 'look', value: g, required: true, 'aria-label': 'Rang ' + (g - 4) }); r.checked = Number(g) === (s?.look ?? 5); return h('label', { class: 'look', 'data-grade': g }, r, scene(g)); });
  const d = dialog(s ? "Bo'limni o'zgartirish" : "Yangi bo'lim", h('form', { onsubmit: act(async () => {
    const r = await api(s ? 'PUT' : 'POST', '/api/admin/sections' + (s ? '/' + s.id : ''), { name: name.value, look: Number(looks.find(l => l.firstChild.checked).firstChild.value) });
    d.close(); localStorage.setItem('bolim', r.id); toast("Bo'lim saqlandi"); await done();
  }) }, field("Bo'lim nomi", name), h('fieldset', { class: 'looks' }, h('legend', {}, 'Rangi va rasmi'), looks), h('div', { class: 'row' }, h('button', { type: 'submit', class: 'primary' }, 'Saqlash'),
    empty && h('button', { type: 'button', class: 'danger', onclick: act(async () => { if (!confirm(`"${s.name}" bo'limi o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/sections/' + s.id); d.close(); toast("Bo'lim o'chirildi"); await done(); }) }, "Bo'limni o'chirish"))));
}
const pickFile = accept => new Promise(res => { const i = h('input', { type: 'file', accept }); i.onchange = () => res(i.files[0]); i.oncancel = () => res(null); i.click(); });

async function editor(box, id) {
  const fresh = /^yangi(?:-(\d+))?$/.exec(id ?? ''), isNew = !!fresh, { lessons } = await api('GET', '/api/catalog'), kept = Number(fresh?.[1] ?? localStorage.getItem('bolim'));
  const nextOrd = g => Math.max(0, ...lessons.filter(x => x.grade === g).map(x => x.ord)) + 1, start = sections().some(s => s.id === kept) ? kept : sections()[0].id;
  const l = isNew ? { grade: start, ord: nextOrd(start), title: '', summary: '', body: '', terms: [], images: [], questions: [], slides: [] } : await api('GET', '/api/admin/lessons/' + id);
  let dirty = false;
  const bind = (el, obj, key, num) => { el.value = obj[key]; el.addEventListener('input', () => { obj[key] = num ? Number(el.value) : el.value; dirty = true; }); return el; };
  const imgs = h('div'), terms = h('div'), qs = h('div');

  function drawImages() {
    imgs.replaceChildren(...l.images.map((im, n) => {
      const pic = h('div', { class: picClass(im.src) + ' edit' }), spots = h('div');
      const draw = () => {
        pic.replaceChildren(h('img', { src: im.src, alt: '' }), ...im.hotspots.map((s, i) => h('span', { class: 'dot', style: { left: s.x + '%', top: s.y + '%' } }, String(i + 1))));
        spots.replaceChildren(...im.hotspots.map((s, i) => h('div', { class: 'row spot' }, h('b', {}, String(i + 1)), bind(h('input', { placeholder: 'Nomi', 'aria-label': 'Nomi', maxlength: 100 }), s, 'label'),
          bind(h('input', { class: 'grow', placeholder: 'Vazifasi yoki izohi', 'aria-label': 'Izohi', maxlength: 600 }), s, 'info'),
          h('button', { type: 'button', class: 'quiet danger', onclick: () => { im.hotspots.splice(i, 1); dirty = true; draw(); } }, "O'chirish"))));
      };
      pic.addEventListener('click', e => {
        const r = pic.getBoundingClientRect();
        const at = (v, a, b) => Math.round(Math.min(100, Math.max(0, (v - a) / b * 100)) * 10) / 10;
        im.hotspots.push({ x: at(e.clientX, r.left, r.width), y: at(e.clientY, r.top, r.height), label: '', info: '' });
        dirty = true; draw(); spots.lastElementChild.querySelector('input').focus();
      });
      draw();
      return h('div', { class: 'panel' }, h('div', { class: 'row' }, field('Rasm izohi', bind(h('input', { maxlength: 300 }), im, 'caption')), field('Muallif yoki manba', bind(h('input', { maxlength: 300 }), im, 'credit'))),
        h('p', { class: 'muted' }, 'Nuqta qo\'yish uchun rasmning kerakli joyini bosing.'), h('div', { class: 'stage' }, pic), spots,
        h('div', { class: 'row' }, n > 0 && h('button', { type: 'button', class: 'btn', onclick: () => { l.images.splice(n - 1, 0, l.images.splice(n, 1)[0]); dirty = true; drawImages(); } }, 'Yuqoriga'),
          h('button', { type: 'button', class: 'quiet danger', onclick: () => { if (confirm("Rasm va uning nuqtalari olib tashlansinmi?")) { l.images.splice(n, 1); dirty = true; drawImages(); } } }, 'Rasmni olib tashlash')));
    }));
  }
  function drawTerms() {
    terms.replaceChildren(...l.terms.map((t, i) => h('div', { class: 'row spot' }, bind(h('input', { placeholder: 'Atama', 'aria-label': 'Atama', maxlength: 100 }), t, 't'), bind(h('input', { class: 'grow', placeholder: "Ma'nosi", 'aria-label': "Ma'nosi", maxlength: 600 }), t, 'd'),
      h('button', { type: 'button', class: 'quiet danger', onclick: () => { l.terms.splice(i, 1); dirty = true; drawTerms(); } }, "O'chirish"))));
  }
  function drawQs() {
    qs.replaceChildren(...l.questions.map((q, i) => h('div', { class: 'panel' }, field(`${i + 1}-savol`, bind(h('input', { maxlength: 500 }), q, 'text')),
      h('p', { class: 'muted' }, "To'g'ri javobni doiracha bilan belgilang."),
      q.options.map((o, j) => { const r = h('input', { type: 'radio', name: 'c' + i, 'aria-label': "To'g'ri javob", onchange: () => { q.correct = j; dirty = true; } }); r.checked = q.correct === j;
        return h('div', { class: 'row spot' }, r, bind(h('input', { class: 'grow', 'aria-label': `${j + 1}-javob`, maxlength: 300 }), q.options, j),
          q.options.length > 2 && h('button', { type: 'button', class: 'quiet danger', onclick: () => { q.options.splice(j, 1); if (q.correct === j) q.correct = 0; else if (q.correct > j) q.correct--; dirty = true; drawQs(); } }, "O'chirish")); }),
      h('div', { class: 'row' }, q.options.length < 6 && h('button', { type: 'button', class: 'btn', onclick: () => { q.options.push(''); drawQs(); } }, "Javob qo'shish"),
        h('button', { type: 'button', class: 'quiet danger', onclick: () => { l.questions.splice(i, 1); dirty = true; drawQs(); } }, "Savolni o'chirish")))));
  }
  drawImages(); drawTerms(); drawQs();
  guard(box, () => dirty);

  const title = bind(h('input', { required: true, maxlength: 200, placeholder: 'masalan, Fotosintez' }), l, 'title'), ord = bind(h('input', { type: 'number', min: 1, max: 999 }), l, 'ord', true), info = h('span', { class: 'muted', 'aria-live': 'polite' });
  const slides = slideEditor(l.slides, () => { dirty = true; }, t => { if (!title.value.trim()) { title.value = l.title = t; } });
  // Belgilarni yodlab o'tirmaslik uchun: tugma tanlangan qatorlar boshiga ## yoki - qo'yadi
  const text = bind(h('textarea', { rows: 14, maxlength: 50000, 'aria-label': 'Mavzu matni', placeholder: "Mavzu matnini yozing yoki Word'dan nusxalab qo'ying. Xatboshilarni bo'sh qator bilan ajrating." }), l, 'body');
  const mark = m => { const v = text.value, a = v.lastIndexOf('\n', text.selectionStart - 1) + 1, b = Math.max(a, text.selectionEnd); text.setRangeText(v.slice(a, b).split('\n').map(x => m + x.replace(/^(##|-) /, '')).join('\n'), a, b, 'end'); text.dispatchEvent(new Event('input')); text.focus(); };
  const tool = (t, fn) => h('button', { type: 'button', class: 'mini', onclick: fn }, t), view = () => dialog("O'quvchi shunday ko'radi", h('div', { class: 'prose' }, parseBody(l.body).map(s => h('section', {}, s.title && h('h2', {}, s.title), renderBlocks(s.blocks))), !l.body.trim() && h('p', { class: 'muted' }, 'Matn hali yozilmagan.')));
  const slidesPart = h('section', { class: 'part' }, h('h2', {}, 'Slaydlar'), slides.el);
  const textPart = h('section', { class: 'part' }, h('h2', {}, 'Matn'), h('div', { class: 'row' }, tool('Sarlavha', () => mark('## ')), tool("Ro'yxat", () => mark('- ')), tool("Ko'rinishi", view)), text,
    h('h2', {}, 'Rasmlar'), imgs, h('button', { type: 'button', class: 'btn', onclick: act(async () => {
    const f = await pickFile('image/png,image/jpeg,image/webp,image/gif'); if (!f) return;
    const { url } = await api('POST', '/api/admin/upload?kind=image', f);
    l.images.push({ src: url, caption: '', credit: '', hotspots: [] }); dirty = true; drawImages();
  }) }, 'Rasm yuklash'));
  const termsPart = h('div', {}, terms, h('button', { type: 'button', class: 'btn', onclick: () => { l.terms.push({ t: '', d: '' }); drawTerms(); } }, "Atama qo'shish"));
  const testPart = h('div', {}, qs, h('button', { type: 'button', class: 'btn', onclick: () => { l.questions.push({ text: '', options: ['', '', '', ''], correct: 0 }); drawQs(); } }, "Savol qo'shish"));
  // Tanlangan ko'rinishga keragi ochiq turadi, qolgani pastda yopiq: hech narsa yo'qolmaydi
  const parts = h('div', { class: 'editor' }), more = (t, open, el) => h('details', { class: 'adder more', open }, h('summary', {}, t), el);
  const arrange = slide => fill(parts, slide ? [slidesPart, more("Matn va rasm qo'shish (shart emas)", !!l.body || l.images.length > 0, textPart)] : [textPart, more("Slayd qo'shish (shart emas)", l.slides.length > 0, slidesPart)],
    more('Atamalar (shart emas)', l.terms.length > 0, termsPart), more('Mavzu oxiridagi test (shart emas)', l.questions.length > 0, testPart));
  const kind = (slide, t, d) => { const r = h('input', { type: 'radio', name: 'kind', onchange: () => arrange(slide) }); r.checked = slide === l.slides.length > 0; return h('label', { class: 'kind' }, r, h('span', {}, h('b', {}, t), h('small', {}, d))); };
  arrange(l.slides.length > 0);

  fill(box, h('form', { class: 'editor', onsubmit: act(async () => {
    if (slides.busy()) throw new Error('Slaydlar hali tayyorlanmoqda, biroz kuting');
    if (!l.body.trim() && !l.images.length && !l.slides.length) throw new Error("Mavzu bo'sh: matn yozing yoki slayd qo'shing");
    const r = await api(isNew ? 'POST' : 'PUT', '/api/admin/lessons' + (isNew ? '' : '/' + id), { ...l, slides: await slides.upload(t => { info.textContent = t; }) });
    dirty = false; localStorage.setItem('bolim', l.grade); toast('Mavzu saqlandi'); location.hash = '#/dars/' + r.id;
  }) },
  h('h2', {}, isNew ? 'Yangi mavzu' : 'Mavzuni tahrirlash'),
  h('fieldset', { class: 'kinds pair' }, h('legend', {}, "Qanday ko'rinishda?"), kind(false, 'Matnli mavzu', "Matn yozasiz, rasm qo'yasiz"), kind(true, 'Slaydli mavzu', "PDF, PowerPoint yoki rasmlardan slayd bo'ladi")),
  field('Mavzu nomi', title), h('div', { class: 'row' }, field("Bo'lim", gradeSelect(l.grade, { onchange: e => { const auto = isNew && l.ord === nextOrd(l.grade); l.grade = Number(e.target.value); if (auto) ord.value = l.ord = nextOrd(l.grade); dirty = true; } })), field('Nechanchi mavzu', ord)),
  field('Qisqacha (1–2 gap, shart emas)', bind(h('textarea', { rows: 2, maxlength: 1000 }), l, 'summary')), parts,
  h('div', { class: 'row bar sticky' }, h('button', { type: 'submit', class: 'primary' }, 'Saqlash'), h('a', { href: '#/ustoz/darslar', class: 'btn' }, 'Bekor qilish'), info)));
}

/** Parollar faqat shu yerda bir marta ko'rinadi. */
function credentials(rows) {
  const text = rows.map(r => [r.name, r.class, r.login, r.password].join('\t')).join('\n');
  return h('section', { class: 'panel creds' }, h('h2', {}, `Login va parollar (${rows.length} ta)`),
    h('p', { class: 'warn noprint' }, "Parollar faqat hozir ko'rinadi. Sahifadan chiqishdan oldin chop eting yoki nusxa oling."),
    h('div', { class: 'row noprint' }, h('button', { class: 'primary', onclick: () => print() }, 'Chop etish'),
      h('button', { class: 'btn', onclick: act(async () => { try { await navigator.clipboard.writeText(text); toast('Nusxa olindi'); } catch { throw new Error("Nusxa olinmadi. Jadvalni belgilab, o'zingiz nusxa oling."); } }) }, 'Nusxa olish')),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Ism', 'Guruh', 'Login', 'Parol'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.name), h('td', {}, r.class), h('td', { class: 'mono' }, r.login), h('td', { class: 'mono' }, r.password)))))));
}

/** Ro'yxatdan o'tganlar: ustoz tasdiqlaydi yoki rad etadi. Sahifa ochiq tursa, yangilari o'zi qo'shiladi. */
function requests(changed) {
  const cards = new Map(), list = h('div', { class: 'asks' }), box = h('section', { class: 'noprint waiting', hidden: true }, h('h2', {}, 'Yangi arizalar'), h('p', { class: 'muted' }, "Tasdiqlasangiz, o'quvchi o'zi tanlagan parol bilan kira oladi."), list);
  const make = q => {
    const name = h('input', { value: q.name, maxlength: 80 }), cls = h('input', { value: q.class, maxlength: 30, required: true, list: 'guruh-nomlari', placeholder: 'Guruhni tanlang' });
    return h('form', { class: 'panel ask-in', onsubmit: act(async () => {
      const r = await api('POST', `/api/admin/requests/${q.id}/approve`, { name: name.value, class: cls.value }); toast(`${r.name} qo'shildi`); await loadRequests(); await changed();
    }) }, field('Familiya va ism', name), field('Guruhi', cls),
    h('p', { class: 'muted' }, q.phone && ['Telefon: ', h('a', { href: 'tel:' + q.phone }, q.phone), '. '], 'Login: ', h('code', {}, q.login), `. Yuborilgan: ${moment(q.at)}`),
    q.same && h('p', { class: 'warn' }, `Shu ismli o'quvchi ro'yxatda bor (${q.same}). Parolini unutgan bo'lishi mumkin.`),
    h('div', { class: 'row' }, h('button', { type: 'submit', class: 'primary' }, 'Tasdiqlash'), h('button', { type: 'button', class: 'danger', onclick: act(async () => {
      if (!confirm(`${q.name}ning arizasi rad etilsinmi? Ariza o'chadi.`)) return; await api('DELETE', '/api/admin/requests/' + q.id); toast('Ariza rad etildi'); await loadRequests();
    }) }, 'Rad etish')));
  };
  const draw = rows => {
    for (const [id, el] of cards) if (!rows.some(q => q.id === id)) { el.remove(); cards.delete(id); }
    for (const q of rows) if (!cards.has(q.id)) { cards.set(q.id, make(q)); list.append(cards.get(q.id)); }
    box.hidden = !rows.length;
  };
  const on = e => { if (box.isConnected) draw(e.detail); else removeEventListener('requests', on); };
  addEventListener('requests', on); setTimeout(() => loadRequests().catch(e => toast(e.message, true)));
  return box;
}

async function students(box) {
  const ta = h('textarea', { rows: 8, placeholder: 'Aliyev Vali\nKarimova Nodira\nToshmatov Jasur' }), { groups } = await api('GET', '/api/admin/groups');
  const cls = h('input', { placeholder: 'masalan, 1-guruh', maxlength: 30, list: 'guruh-nomlari' }), names = h('datalist', { id: 'guruh-nomlari' }, groups.map(g => h('option', { value: g.name })));
  const out = h('div'), cards = peopleList('#/ustoz/oquvchi/', "Hali o'quvchi yo'q. Yuqoridagi tugma bilan qo'shing.");
  const draw = async () => cards.set((await api('GET', '/api/admin/students')).students);
  fill(box, names, h('div', { class: 'bar-head noprint' }, h('h2', {}, "O'quvchilar"), h('button', { type: 'button', class: 'btn', onclick: act(async () => { const r = await api('GET', '/api/admin/export?kind=oquvchilar'); download(r.name, r.csv); toast('Fayl yuklandi'); }) }, 'Excel uchun yuklab olish')), requests(draw), h('div', { class: 'noprint' }, cards.find, h('details', { class: 'adder' }, h('summary', {}, "+ O'quvchi qo'shish"), h('form', { class: 'panel', onsubmit: act(async () => {
    const r = await api('POST', '/api/admin/students/import', { text: ta.value, class: cls.value });
    out.replaceChildren(...[r.added.length > 0 && credentials(r.added), r.errors.length > 0 && h('div', { class: 'panel' }, h('h3', {}, `Qo'shilmadi (${r.errors.length} ta)`), h('ul', {}, r.errors.map(e => h('li', {}, `${e.line}: ${e.why}`))))].filter(Boolean));
    ta.value = r.errors.map(e => e.line).join('\n'); out.scrollIntoView(); await draw();
  }) }, field("Qaysi guruhga?", cls, "Yangi nom yozsangiz, guruh o'zi ochiladi"), field("Har qatorga bitta o'quvchi: familiya va ism. Excel'dan ham nusxalab qo'yish mumkin.", ta),
  h('button', { type: 'submit', class: 'primary' }, 'Login va parol yaratish')))), out, h('div', { class: 'noprint' }, cards.list));
  await draw();
}

/** Bitta o'quvchining profili. */
async function student(box, id) {
  const p = await api('GET', '/api/admin/students/' + id), again = () => student(box, id), x = await studentCard(p, again), out = h('div'), to = who.track === 'sertifikat' ? 'oddiy' : 'sertifikat';
  const back = () => { location.hash = '#/ustoz/oquvchilar'; };
  box.replaceChildren(h('a', { class: 'back noprint', href: '#/ustoz/oquvchilar' }, "← Barcha o'quvchilar"),
    h('section', { class: 'panel person-head noprint' }, avatar(p, { size: 'xl' }), h('div', {}, h('h2', {}, p.name), h('p', { class: 'muted' }, p.class, '. Login: ', h('code', {}, p.login)), h('div', { class: 'row' }, x.tags), h('div', { class: 'row' }, x.actions),
      h('details', { class: 'more-actions' }, h('summary', {}, 'Boshqa amallar'), h('div', { class: 'row' },
        h('button', { onclick: act(async () => { if (!confirm(`${p.name} uchun yangi parol yaratilsinmi? Eskisi ishlamay qoladi.`)) return; out.replaceChildren(credentials([await api('POST', `/api/admin/students/${id}/reset`, {})])); out.scrollIntoView(); }) }, 'Yangi parol'),
        h('button', { onclick: act(async () => { if (!confirm(`${p.name} ${to} profilga o'tkazilsinmi? Login, parol va natijalari saqlanadi, lekin u endi ${to} ustozi ro'yxatida bo'ladi.`)) return; await api('PUT', `/api/admin/students/${id}/track`, {}); toast("O'tkazildi"); back(); }) }, to === 'oddiy' ? "Oddiyga o'tkazish" : "Sertifikatga o'tkazish"),
        p.avatar && h('button', { onclick: act(async () => { if (!confirm(`${p.name}ning profil rasmi olib tashlansinmi?`)) return; await api('DELETE', `/api/admin/students/${id}/avatar`); toast('Rasm olib tashlandi'); await again(); }) }, 'Rasmni olib tashlash'),
        h('button', { class: 'danger', onclick: act(async () => { if (!confirm(`${p.name} butunlay o'chirilsinmi? Natijalari, davomati va to'lovlari ham o'chadi, qaytarib bo'lmaydi. O'qishni to'xtatgan bo'lsa, o'chirmay, holatini «Arxivda» qiling.`)) return; await api('DELETE', '/api/admin/students/' + id); toast("O'quvchi o'chirildi"); back(); }) }, "O'chirish"))))),
    out, h('div', { class: 'noprint' }, x.body, h('h2', { class: 'cap' }, 'Test va mashq natijalari'), progress(p, '#/ustoz/testlar/')));
}

async function results(box) {
  const { results } = await api('GET', '/api/admin/results');
  if (!results.length) { box.replaceChildren(h('p', { class: 'empty' }, "Hali hech kim test ishlamagan.")); return; }
  const classes = [...new Set(results.map(r => r.class))].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const topics = [...new Map(results.map(r => [r.lesson_id, r.title]))];
  const c = h('select', { onchange: () => draw() }, h('option', { value: '' }, 'Barcha guruhlar'), classes.map(k => h('option', { value: k }, k)));
  const t = h('select', { onchange: () => draw() }, h('option', { value: '' }, 'Barcha mavzular'), topics.map(([k, n]) => h('option', { value: String(k) }, n)));
  const table = h('div', { class: 'scroll' }), sum = h('p', { class: 'muted' });
  function draw() {
    const rows = results.filter(r => (!c.value || r.class === c.value) && (!t.value || String(r.lesson_id) === t.value));
    sum.textContent = rows.length ? `${rows.length} ta natija, o'rtacha ${Math.round(rows.reduce((a, r) => a + r.best, 0) / rows.length)}%` : 'Natija topilmadi';
    table.replaceChildren(h('table', { class: 'res' }, h('thead', {}, h('tr', {}, ["O'quvchi", 'Guruh', 'Mavzu', 'Eng yaxshi', 'Urinish', 'Oxirgi marta'].map(x => h('th', {}, x)))), h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.name), h('td', {}, r.class), h('td', {}, r.title),
      h('td', {}, h('span', { class: 'score ' + (r.best >= 80 ? 'good' : r.best >= 50 ? 'mid' : 'low') }, r.best + '%')), h('td', { 'data-t': 'Urinish' }, String(r.tries)), h('td', {}, new Date(r.last).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })))))));
  }
  box.replaceChildren(h('div', { class: 'row' }, field('Guruh', c), field('Mavzu', t)), sum, table); draw();
}

/** Brauzer ocholmaydigan videoni (masalan, iPhone HEVC) yuklashdan oldin aniqlaydi. */
const playable = file => new Promise(done => {
  const v = document.createElement('video'), u = URL.createObjectURL(file);
  const end = ok => { clearTimeout(t); URL.revokeObjectURL(u); done(ok); };
  const t = setTimeout(() => end(true), 15000); // sekin kompyuterda to'sib qo'ymaymiz
  v.preload = 'metadata'; v.muted = true;
  v.onloadedmetadata = () => end(v.videoWidth > 0); v.onerror = () => end(false); v.src = u;
});

async function videos(box, _arg, edit = null) {
  const { lessons, videos: list } = await api('GET', '/api/catalog');
  const g = gradeSelect(edit?.grade), ls = h('select');
  const fill = id => { ls.replaceChildren(h('option', { value: '' }, 'Darsga biriktirmasdan'), ...lessons.filter(l => l.grade === Number(g.value)).map(l => h('option', { value: String(l.id) }, l.title))); ls.value = id ? String(id) : ''; };
  g.addEventListener('change', () => fill()); fill(edit?.lesson_id);
  const title = h('input', { required: true, maxlength: 200, value: edit?.title ?? '', placeholder: 'masalan, Yurak qanday ishlaydi' });
  const url = h('input', { type: 'url', placeholder: 'https://www.youtube.com/watch?v=…' }), file = h('input', { type: 'file', accept: 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov' });
  const bar = h('progress', { max: '100', value: 0, 'aria-label': 'Yuklash' }), pct = h('span'), prog = h('div', { class: 'row', hidden: true }, bar, pct);
  const save = act(async () => {
    const data = { grade: Number(g.value), lesson_id: Number(ls.value) || null, title: title.value };
    if (edit) { await api('PUT', '/api/admin/videos/' + edit.id, data); toast('Saqlandi'); return videos(box); }
    const f = file.files[0];
    if (f && url.value) throw new Error('Fayl yoki havoladan bittasini tanlang');
    if (!f && !url.value) throw new Error('Video fayl tanlang yoki havola yozing');
    let u = url.value;
    if (f) {
      if (f.size > 2048 * 1024 * 1024) throw new Error("Video 2 GB dan katta. Uni YouTube'ga qo'yib, havolasini yozing.");
      if (!await playable(f)) throw new Error("Brauzer bu videoni ocha olmaydi. Uni MP4 (H.264) qilib saqlang yoki YouTube'ga qo'ying.");
      prog.hidden = false; addEventListener('beforeunload', warn);
      try { u = await uploadFile(f, 'video', p => { bar.value = p; pct.textContent = p < 100 ? `${p}% yuklandi, sahifani yopmang` : 'Saqlanmoqda…'; }); }
      finally { prog.hidden = true; removeEventListener('beforeunload', warn); }
    }
    await api('POST', '/api/admin/videos', { ...data, url: u }); toast("Video qo'shildi");
    if (box.isConnected) await videos(box);
  });
  box.replaceChildren(h('form', { class: 'panel', onsubmit: save }, h('h2', {}, edit ? 'Videoni tahrirlash' : "Video qo'shish"),
    h('div', { class: 'row' }, field("Bo'lim", g), field('Mavzu', ls)), field('Video nomi', title),
    !edit && [field('Kompyuterdagi video (MP4 yoki WebM, 2 GB gacha)', file), field('yoki YouTube / boshqa havola', url), prog],
    h('div', { class: 'row' }, h('button', { type: 'submit', class: 'primary' }, edit ? 'Saqlash' : "Qo'shish"), edit && h('button', { type: 'button', class: 'quiet', onclick: act(() => videos(box)) }, 'Bekor qilish'))),
  list.length ? h('ul', { class: 'rows' }, list.map(v => h('li', {}, h('span', { class: 'grow' }, `${section(v.grade)}: ${v.title}`, v.lesson && h('small', { class: 'muted' }, ` (mavzu: ${v.lesson})`)),
    h('a', { href: v.lesson_id ? '#/dars/' + v.lesson_id : '#/videolar/' + v.grade }, "Ko'rish"),
    h('button', { class: 'quiet', onclick: act(async () => { await videos(box, null, v); scrollTo(0, 0); }) }, 'Tahrirlash'),
    h('button', { class: 'quiet danger', onclick: act(async () => { if (!confirm(`"${v.title}" o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/videos/' + v.id); await videos(box); }) }, "O'chirish")))) : h('p', { class: 'empty' }, "Hali video qo'shilmagan."));
}
const warn = e => e.preventDefault();
