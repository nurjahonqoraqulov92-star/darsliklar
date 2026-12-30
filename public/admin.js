import { h, api, toast, act, picClass, passwordForm, uploadFile, badge, loadRequests } from './ui.js';

import { SERT_TABS, sertAdmin } from './sert.js';
import { avatar, progress } from './profile.js';

let who = null;
const TABS = [['darslar', 'Darslar'], ['oquvchilar', "O'quvchilar"], ['natijalar', 'Natijalar'], ['videolar', 'Videolar'], ['kitoblar', 'Kitoblar'], ['parol', 'Parolim']];
const gradeSelect = (v, props = {}) => { const s = h('select', props, [5, 6, 7, 8, 9, 10, 11].map(g => h('option', { value: String(g) }, `${g}-sinf`))); s.value = String(v); return s; };
const field = (label, el) => h('label', { class: 'field' }, h('span', {}, label), el);

export async function admin(main, tab, arg, me) {
  who = me;
  const sert = me.track === 'sertifikat', tabs = sert ? [...SERT_TABS, ...TABS] : TABS;
  tab ??= tabs[0][0];
  const box = h('div', { class: 'admin' });
  main.replaceChildren(h('div', { class: 'head' }, h('h1', {}, sert ? 'Sertifikat ustozi paneli' : 'Ustoz paneli')),
    h('nav', { class: 'tabs' }, tabs.map(([k, t]) => h('a', { href: '#/ustoz/' + k, 'aria-current': k === tab || (tab === 'dars' && k === 'darslar') || (tab === 'oquvchi' && k === 'oquvchilar') ? 'page' : undefined }, t, k === 'oquvchilar' && badge()))), box);
  await ({ ...(sert ? sertAdmin : {}), darslar: lessonsTab, dars: editor, oquvchilar: students, oquvchi: student, natijalar: results, videolar: videos, kitoblar: books, parol: async b => b.replaceChildren(passwordForm(who.login)) }[tab] ?? lessonsTab)(box, arg);
}

async function lessonsTab(box) {
  const { lessons } = await api('GET', '/api/catalog');
  box.replaceChildren(h('a', { href: '#/ustoz/dars/yangi', class: 'btn primary' }, "Yangi dars qo'shish"),
    ...[5, 6, 7, 8, 9, 10, 11].map(g => h('section', {}, h('h2', {}, `${g}-sinf`), h('ul', { class: 'rows' }, lessons.filter(l => l.grade === g).map(l => h('li', {},
      h('span', { class: 'grow' }, `${l.ord}. ${l.title}`), h('a', { href: '#/dars/' + l.id }, "Ko'rish"), h('a', { href: '#/ustoz/dars/' + l.id }, 'Tahrirlash'),
      h('button', { class: 'quiet danger', onclick: act(async () => {
        if (!confirm(`"${l.title}" darsi, uning testi va o'quvchilar natijalari o'chiriladi. Davom etasizmi?`)) return;
        await api('DELETE', '/api/admin/lessons/' + l.id); toast("Dars o'chirildi"); await lessonsTab(box);
      }) }, "O'chirish")))))));
}


const pickFile = accept => new Promise(res => { const i = h('input', { type: 'file', accept }); i.onchange = () => res(i.files[0]); i.oncancel = () => res(null); i.click(); });

async function editor(box, id) {
  const isNew = id === 'yangi';
  const l = isNew ? { grade: 5, ord: 1, title: '', summary: '', body: '', terms: [], images: [], questions: [] } : await api('GET', '/api/admin/lessons/' + id);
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
  addEventListener('beforeunload', function warn(e) { if (!box.isConnected) removeEventListener('beforeunload', warn); else if (dirty) e.preventDefault(); });

  box.replaceChildren(h('form', { class: 'editor', onsubmit: act(async () => {
    const r = await api(isNew ? 'POST' : 'PUT', '/api/admin/lessons' + (isNew ? '' : '/' + id), l);
    dirty = false; toast('Dars saqlandi'); location.hash = '#/dars/' + r.id;
  }) },
  h('h2', {}, isNew ? 'Yangi dars' : 'Darsni tahrirlash'),
  h('div', { class: 'row' }, field('Sinf', gradeSelect(l.grade, { onchange: e => { l.grade = Number(e.target.value); dirty = true; } })), field('Tartib raqami', bind(h('input', { type: 'number', min: 1, max: 999 }), l, 'ord', true))),
  field('Mavzu nomi', bind(h('input', { required: true, maxlength: 200 }), l, 'title')), field('Qisqacha (1–2 gap)', bind(h('textarea', { rows: 2, maxlength: 1000 }), l, 'summary')),
  field("Dars matni. Sarlavha: qator boshida ##, ro'yxat: qator boshida -, yangi xatboshi: bo'sh qator", bind(h('textarea', { rows: 16 }), l, 'body')),
  h('h2', {}, 'Rasmlar'), imgs, h('button', { type: 'button', class: 'btn', onclick: act(async () => {
    const f = await pickFile('image/png,image/jpeg,image/webp,image/gif'); if (!f) return;
    const { url } = await api('POST', '/api/admin/upload?kind=image', f);
    l.images.push({ src: url, caption: '', credit: '', hotspots: [] }); dirty = true; drawImages();
  }) }, 'Rasm yuklash'),
  h('h2', {}, 'Atamalar'), terms, h('button', { type: 'button', class: 'btn', onclick: () => { l.terms.push({ t: '', d: '' }); drawTerms(); } }, "Atama qo'shish"),
  h('h2', {}, 'Test'), qs, h('button', { type: 'button', class: 'btn', onclick: () => { l.questions.push({ text: '', options: ['', '', '', ''], correct: 0 }); drawQs(); } }, "Savol qo'shish"),
  h('div', { class: 'row bar sticky' }, h('button', { type: 'submit', class: 'primary' }, 'Saqlash'), h('a', { href: '#/ustoz', class: 'btn' }, 'Bekor qilish'))));
}

/** Parollar faqat shu yerda bir marta ko'rinadi. */
function credentials(rows) {
  const text = rows.map(r => [r.name, r.class, r.login, r.password].join('\t')).join('\n');
  return h('section', { class: 'panel creds' }, h('h2', {}, `Login va parollar (${rows.length} ta)`),
    h('p', { class: 'warn noprint' }, "Parollar faqat hozir ko'rinadi. Sahifadan chiqishdan oldin chop eting yoki nusxa oling."),
    h('div', { class: 'row noprint' }, h('button', { class: 'primary', onclick: () => print() }, 'Chop etish'),
      h('button', { class: 'btn', onclick: act(async () => { try { await navigator.clipboard.writeText(text); toast('Nusxa olindi'); } catch { throw new Error("Nusxa olinmadi. Jadvalni belgilab, o'zingiz nusxa oling."); } }) }, 'Nusxa olish')),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Ism', 'Sinf', 'Login', 'Parol'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.name), h('td', {}, r.class), h('td', { class: 'mono' }, r.login), h('td', { class: 'mono' }, r.password)))))));
}

/** Ro'yxatdan o'tganlar: ustoz tasdiqlaydi yoki rad etadi. Sahifa ochiq tursa, yangilari o'zi qo'shiladi. */
function requests(changed) {
  const cards = new Map(), list = h('div', { class: 'asks' }), box = h('section', { class: 'noprint waiting', hidden: true }, h('h2', {}, 'Yangi arizalar'), h('p', { class: 'muted' }, "Tasdiqlasangiz, o'quvchi o'zi tanlagan parol bilan kira oladi."), list);
  const make = q => {
    const name = h('input', { value: q.name, maxlength: 80 }), cls = h('input', { value: q.class, maxlength: 10 });
    return h('form', { class: 'panel ask-in', onsubmit: act(async () => {
      const r = await api('POST', `/api/admin/requests/${q.id}/approve`, { name: name.value, class: cls.value }); toast(`${r.name} qo'shildi`); await loadRequests(); await changed();
    }) }, field('Familiya va ism', name), field('Sinf yoki guruh', cls),
    h('p', { class: 'muted' }, 'Login: ', h('code', {}, q.login), `. Yuborilgan: ${new Date(q.at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}`),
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
  const ta = h('textarea', { rows: 8, placeholder: 'Aliyev Vali 8-A\nKarimova Nodira 8-A\nToshmatov Jasur 9-B' });
  const cls = h('input', { placeholder: 'masalan, 8-A yoki 1-guruh', maxlength: 10 });
  const out = h('div'), list = h('div'), find = h('input', { type: 'search', placeholder: 'Ism yoki login', 'aria-label': "O'quvchini qidirish", oninput: () => show() });
  let all = [];
  const card = (s, i) => h('a', { class: 'card person', href: '#/ustoz/oquvchi/' + s.id, style: { '--i': i } }, avatar(s, { size: 'lg' }), h('strong', {}, s.name), h('code', {}, s.login),
    h('small', { class: 'muted' }, s.done ? `${s.done} ta test, o'rtacha ${s.average}%` : 'Hali test ishlamagan'));
  function show() {
    const q = find.value.trim().toLowerCase(), hit = all.filter(s => (s.name + ' ' + s.login).toLowerCase().includes(q));
    list.replaceChildren(...[...new Set(hit.map(s => s.class))].map(c => { const g = hit.filter(s => s.class === c); return h('section', {}, h('h2', {}, c, h('small', { class: 'muted' }, ` ${g.length} ta o'quvchi`)), h('div', { class: 'people' }, g.map(card))); }));
    if (!hit.length) list.replaceChildren(h('p', { class: 'empty' }, all.length ? 'Bunday o\'quvchi topilmadi.' : "Hali o'quvchi yo'q. Yuqoridagi tugma bilan qo'shing."));
  }
  const draw = async () => { all = (await api('GET', '/api/admin/students')).students; show(); };
  box.replaceChildren(requests(draw), h('div', { class: 'noprint' }, field("O'quvchini qidirish", find), h('details', { class: 'adder' }, h('summary', {}, "+ O'quvchi qo'shish"), h('form', { class: 'panel', onsubmit: act(async () => {
    const r = await api('POST', '/api/admin/students/import', { text: ta.value, class: cls.value });
    out.replaceChildren(...[r.added.length > 0 && credentials(r.added), r.errors.length > 0 && h('div', { class: 'panel' }, h('h3', {}, `Qo'shilmadi (${r.errors.length} ta)`), h('ul', {}, r.errors.map(e => h('li', {}, `${e.line}: ${e.why}`))))].filter(Boolean));
    ta.value = r.errors.map(e => e.line).join('\n'); out.scrollIntoView(); await draw();
  }) }, field("Har qatorga bitta o'quvchi: familiya, ism, sinf yoki guruh (8-A, 1-guruh). Excel'dan ham nusxalab qo'yish mumkin.", ta), field("Hammasi bir sinf yoki guruhdan bo'lsa, shu yerga yozing", cls),
  h('button', { type: 'submit', class: 'primary' }, 'Login va parol yaratish')))), out, h('div', { class: 'noprint' }, list));
  await draw();
}

/** Bitta o'quvchining profili. */
async function student(box, id) {
  const p = await api('GET', '/api/admin/students/' + id), out = h('div'), to = who.track === 'sertifikat' ? 'oddiy' : 'sertifikat';
  const back = () => { location.hash = '#/ustoz/oquvchilar'; };
  box.replaceChildren(h('a', { class: 'back noprint', href: '#/ustoz/oquvchilar' }, "← Barcha o'quvchilar"),
    h('section', { class: 'panel person-head noprint' }, avatar(p, { size: 'xl' }), h('div', {}, h('h2', {}, p.name), h('p', { class: 'muted' }, p.class, '. Login: ', h('code', {}, p.login)),
      h('div', { class: 'row' },
        h('button', { onclick: act(async () => { if (!confirm(`${p.name} uchun yangi parol yaratilsinmi? Eskisi ishlamay qoladi.`)) return; out.replaceChildren(credentials([await api('POST', `/api/admin/students/${id}/reset`, {})])); out.scrollIntoView(); }) }, 'Yangi parol'),
        h('button', { onclick: act(async () => { if (!confirm(`${p.name} ${to} profilga o'tkazilsinmi? Login, parol va natijalari saqlanadi, lekin u endi ${to} ustozi ro'yxatida bo'ladi.`)) return; await api('PUT', `/api/admin/students/${id}/track`, {}); toast("O'tkazildi"); back(); }) }, to === 'oddiy' ? "Oddiyga o'tkazish" : "Sertifikatga o'tkazish"),
        p.avatar && h('button', { onclick: act(async () => { if (!confirm(`${p.name}ning profil rasmi olib tashlansinmi?`)) return; await api('DELETE', `/api/admin/students/${id}/avatar`); toast('Rasm olib tashlandi'); await student(box, id); }) }, 'Rasmni olib tashlash'),
        h('button', { class: 'danger', onclick: act(async () => { if (!confirm(`${p.name} va uning barcha natijalari o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/students/' + id); toast("O'quvchi o'chirildi"); back(); }) }, "O'chirish")))),
    out, h('div', { class: 'noprint' }, progress(p)));
}

async function results(box) {
  const { results } = await api('GET', '/api/admin/results');
  if (!results.length) { box.replaceChildren(h('p', { class: 'empty' }, "Hali hech kim test ishlamagan.")); return; }
  const classes = [...new Set(results.map(r => r.class))].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const topics = [...new Map(results.map(r => [r.lesson_id, `${r.grade}-sinf: ${r.title}`]))];
  const c = h('select', { onchange: () => draw() }, h('option', { value: '' }, 'Barcha sinf va guruhlar'), classes.map(k => h('option', { value: k }, k)));
  const t = h('select', { onchange: () => draw() }, h('option', { value: '' }, 'Barcha mavzular'), topics.map(([k, n]) => h('option', { value: String(k) }, n)));
  const table = h('div', { class: 'scroll' }), sum = h('p', { class: 'muted' });
  function draw() {
    const rows = results.filter(r => (!c.value || r.class === c.value) && (!t.value || String(r.lesson_id) === t.value));
    sum.textContent = rows.length ? `${rows.length} ta natija, o'rtacha ${Math.round(rows.reduce((a, r) => a + r.best, 0) / rows.length)}%` : 'Natija topilmadi';
    table.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, ["O'quvchi", 'Sinf', 'Mavzu', 'Eng yaxshi', 'Urinish', 'Oxirgi marta'].map(x => h('th', {}, x)))), h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.name), h('td', {}, r.class), h('td', {}, r.title),
      h('td', {}, h('span', { class: 'score ' + (r.best >= 80 ? 'good' : r.best >= 50 ? 'mid' : 'low') }, r.best + '%')), h('td', {}, String(r.tries)), h('td', {}, new Date(r.last).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })))))));
  }
  box.replaceChildren(h('div', { class: 'row' }, field('Sinf', c), field('Mavzu', t)), sum, table); draw();
}

async function books(box) {
  const { textbooks } = await api('GET', '/api/catalog');
  const g = gradeSelect(5), title = h('input', { required: true, maxlength: 200, placeholder: 'masalan, Biologiya 7-sinf' }), url = h('input', { type: 'url', placeholder: 'https://…' }), file = h('input', { type: 'file', accept: 'application/pdf' });
  box.replaceChildren(h('form', { class: 'panel', onsubmit: act(async () => {
    let u = url.value.trim();
    if (file.files[0]) { toast('PDF yuklanmoqda…'); u = (await api('POST', '/api/admin/upload?kind=pdf', file.files[0])).url; }
    if (!u) throw new Error('PDF tanlang yoki havola yozing');
    await api('POST', '/api/admin/textbooks', { grade: Number(g.value), title: title.value, url: u }); toast("Kitob qo'shildi"); await books(box);
  }) }, h('h2', {}, "Kitob qo'shish"), h('div', { class: 'row' }, field('Sinf', g), field('Kitob nomi', title)), field("PDF fayl (150 MB gacha)", file), field('yoki internetdagi havola', url), h('button', { type: 'submit', class: 'primary' }, "Qo'shish")),
  h('ul', { class: 'rows' }, textbooks.map(b => h('li', {}, h('span', { class: 'grow' }, `${b.grade}-sinf: ${b.title}`), h('a', { href: b.url, target: '_blank', rel: 'noopener' }, 'Ochish'),
    h('button', { class: 'quiet danger', onclick: act(async () => { if (!confirm(`"${b.title}" o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/textbooks/' + b.id); await books(box); }) }, "O'chirish")))));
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
  const g = gradeSelect(edit?.grade ?? 5), ls = h('select');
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
    h('div', { class: 'row' }, field('Sinf', g), field('Dars', ls)), field('Video nomi', title),
    !edit && [field('Kompyuterdagi video (MP4 yoki WebM, 2 GB gacha)', file), field('yoki YouTube / boshqa havola', url), prog],
    h('div', { class: 'row' }, h('button', { type: 'submit', class: 'primary' }, edit ? 'Saqlash' : "Qo'shish"), edit && h('button', { type: 'button', class: 'quiet', onclick: act(() => videos(box)) }, 'Bekor qilish'))),
  list.length ? h('ul', { class: 'rows' }, list.map(v => h('li', {}, h('span', { class: 'grow' }, `${v.grade}-sinf: ${v.title}`, v.lesson && h('small', { class: 'muted' }, ` (dars: ${v.lesson})`)),
    h('a', { href: v.lesson_id ? '#/dars/' + v.lesson_id : '#/videolar/' + v.grade }, "Ko'rish"),
    h('button', { class: 'quiet', onclick: act(async () => { await videos(box, null, v); scrollTo(0, 0); }) }, 'Tahrirlash'),
    h('button', { class: 'quiet danger', onclick: act(async () => { if (!confirm(`"${v.title}" o'chirilsinmi?`)) return; await api('DELETE', '/api/admin/videos/' + v.id); await videos(box); }) }, "O'chirish")))) : h('p', { class: 'empty' }, "Hali video qo'shilmagan."));
}
const warn = e => e.preventDefault();
