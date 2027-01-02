import { h, api, toast, act, parseBody, renderBlocks, figure, picClass, videoBox, confetti, countUp, badge, loadRequests, setCount, cover } from './ui.js';
import { SECTIONS, GROUPS, section, sections, setSections, look } from './bolim.js';
import { scene } from './scenes.js';
import { winter, winterScene, snow } from './winter.js';
import { backdrop } from './fon.js';
import { sertPage } from './sert.js';
import { avatar, peoplePage } from './profile.js';
import { cabinet, walletPage, lockPage, homeworkPage } from './kabinet.js';
import { settingsPage, applyView } from './sozlama.js';
import { syncChat, loadChats, supportPage, loadAsks, askBadge, asksPage } from './chat.js';
import { syncTests, testBadge, testsPage, watchTests } from './tests.js';
import { deck, slideView, swipe } from './slayd.js';

const main = document.getElementById('main'), top = document.getElementById('top');
let me = null, cleanup = null;
document.body.prepend(backdrop());
let homeworkOpen = 0; // menyudagi topshirilmagan vazifalar soni

/** Har bo'limning o'z rangi bor (style.css: body[data-grade]). g: rang raqami, bo'limniki look(id) dan olinadi. */
const theme = g => { if (g) document.body.dataset.grade = g; else delete document.body.dataset.grade; };
const hero = (g, pic, before, ...text) => { theme(g); return snow(h('section', { class: 'hero' }, before, h('div', { class: 'hero-row' }, h('div', { class: 'hero-text' }, text), pic instanceof Node ? pic : scene(pic)))); };

/** Kun va tun tugmasi bitta: kirgan odamda menyuda, kirmaganda kirish sahifasining burchagida turadi. Rejimning o'zi rejim.js da. */
const mode = h('button', { type: 'button', class: 'quiet rejim', onclick: () => rejim.set(rejim.night ? 'kun' : 'tun') });
mode.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="oy" d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/><g class="quyosh"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g></svg>';
const nameMode = () => { const t = rejim.night ? "Kunduzgi rejimga o'tish" : "Tungi rejimga o'tish"; mode.title = t; mode.setAttribute('aria-label', t); };
addEventListener('rejim', nameMode); nameMode();

const go = hash => { location.hash = hash; };
const link = (href, cls, ...k) => h('a', { href, class: cls }, ...k);

function drawTop() {
  syncChat(me); syncTests(me?.lock ? null : me);
  document.body.classList.toggle('guest', !me);
  if (!me) { top.replaceChildren(); return; }
  const leave = h('button', { class: 'quiet', onclick: act(async () => { await api('POST', '/api/logout', {}); me = null; setCount(0); homeworkOpen = 0; applyView(); go(''); route(); }) }, 'Chiqish');
  if (me.lock) { top.replaceChildren(link('#/', 'brand', h('img', { src: '/img/barg.svg', alt: '' }), 'Biologiya'), h('span', { class: 'grow' }), h('div', { class: 'who' }, h('span', { class: 'me' }, avatar(me, { person: true }), h('span', { class: 'me-name' }, me.name)), mode, leave)); return; }
  const cur = location.hash, sert = me.track === 'sertifikat', operator = me.role === 'support', pupil = me.role === 'student', teacher = me.role === 'teacher';
  const item = (href, t, on, extra) => h('a', { href, 'aria-current': on ? 'page' : undefined }, t, extra);
  top.replaceChildren(
    link('#/', 'brand', h('img', { src: '/img/barg.svg', alt: '' }), 'Biologiya'),
    h('nav', {},
      operator && item('#/murojaat', 'Murojaatlar', cur === '' || cur.startsWith('#/murojaat'), badge()),
      operator && item('#/arizalar', 'Arizalar', cur.startsWith('#/arizalar'), askBadge()),
      operator && item('#/profillar', 'Profillar', cur.startsWith('#/profillar')),
      pupil && item('#/', 'Bosh sahifa', cur === '' || cur === '#/'),
      teacher && item('#/', 'Ustoz paneli', cur === '' || cur === '#/' || cur.startsWith('#/ustoz'), badge()),
      pupil && item('#/vazifalar', 'Vazifalar', cur.startsWith('#/vazifalar'), h('span', { class: 'hwcount', title: 'Topshirilmagan vazifalar', hidden: !homeworkOpen }, String(homeworkOpen))),
      pupil && item('#/testlar', 'Testlar', cur.startsWith('#/testlar'), testBadge()),
      sert && item('#/sert', 'Sertifikat', cur.startsWith('#/sert')),
      item('#/darslar', 'Mavzular', /^#\/(dars|bolim|sinf)/.test(cur)),
      item('#/oyin', 'Joyini top', cur.startsWith('#/oyin')),
      item('#/videolar', 'Videolar', cur.startsWith('#/video'))),
    h('div', { class: 'who' }, h('a', { href: '#/hisob', class: 'me', title: 'Profilim', 'aria-label': 'Profilim: ' + me.name, 'aria-current': cur.startsWith('#/hisob') ? 'page' : undefined }, avatar(me, { person: true }), h('span', { class: 'me-name' }, me.name, me.class && h('small', {}, ' ' + me.class))),
      mode, leave));
}

/** Kirish va ro'yxatdan o'tish sahifalarining umumiy ko'rinishi: chapda jonli rasm, o'ngda kartochka va uning tagidagi havola. */
function guestPage(form, ...alt) {
  const art = h('div', { class: 'login-art' });
  if (winter) { theme(7); art.append(winterScene()); snow(art, 170); }
  else {
    const order = [8, 6, 7, 9, 5, 11, 10]; let k = 0;
    const next = () => { const g = order[k++ % 7]; theme(g); art.replaceChildren(scene(g), h('p', {}, SECTIONS[g])); };
    next(); const timer = setInterval(() => { if (!document.hidden) next(); }, 6000); cleanup = () => clearInterval(timer);
  }
  form.classList.add('login-card');
  main.replaceChildren(h('div', { class: 'login' }, art, mode, h('div', { class: 'login-side' }, form, h('p', { class: 'login-alt' }, alt))));
}
const logo = (tag = 'p') => h(tag, { class: 'login-logo' }, h('img', { src: '/img/barg.svg', alt: '' }), 'Biologiya');

/** Nomi ichida turadigan maydon: yozganda nomi tepaga chiqadi. */
const float = (t, el, extra) => { if (!el.placeholder) el.placeholder = ' '; return h('div', { class: 'float' }, el, h('label', { for: el.id }, t), extra); };

/** Parol maydoni va "Ko'rsatish" tugmasi. */
function secret(t, id, autocomplete, props = {}) {
  const el = h('input', { id, type: 'password', autocomplete, required: true, maxlength: 200, ...props });
  const show = h('button', { type: 'button', class: 'quiet', onclick: () => { el.type = el.type === 'password' ? 'text' : 'password'; show.textContent = el.type === 'password' ? "Ko'rsatish" : 'Yashirish'; } }, "Ko'rsatish");
  const row = float(t, el, show); row.classList.add('has-show');
  return { el, row };
}

/** Kirish va ro'yxat shakllari: ish tugaguncha kartochkada belgi aylanadi. fn(c): c.say() yozuvni almashtiradi, c.rest(ms) shu vaqtgacha kutadi. */
const submit = (err, fn, text = 'Tekshirilmoqda…') => async e => {
  e.preventDefault(); err.textContent = '';
  const form = e.currentTarget, b = form.querySelector('[type=submit]'), at = document.activeElement; b.disabled = true;
  const c = cover(form, text), free = () => { c.off(); b.disabled = false; };
  try { await fn(c); } catch (x) { free(); err.textContent = x.message; if (form.contains(at)) at.focus({ preventScroll: true }); } finally { free(); }
};

const loadSections = async () => { try { setSections((await api('GET', '/api/sections')).sections); } catch {} }; // ochilmasa, boshlang'ich nomlar turadi

/** Shu qurilmada eslab qolinadigan kichik belgi. Brauzer xotirasi yopiq bo'lsa, shunchaki eslanmaydi. */
const memo = (key, value) => { try { if (value === undefined) return localStorage.getItem(key) ?? ''; if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch {} return ''; };
let newLogin = memo('ariza'); // shu qurilmadan yuborilgan, hali kirilmagan arizaning logini
function loginPage() {
  const login = h('input', { id: 'login', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, value: newLogin });
  const pass = secret('Parol', 'pass', 'current-password'), err = h('p', { class: 'error', role: 'alert' });
  const enter = async (c, code) => {
    const r = await api('POST', '/api/login', { login: login.value, password: pass.el.value, code }); if (r.code) return codeStep(enter);
    await c.rest(1500); c.say('Xush kelibsiz!'); await loadSections(); await c.rest(3000);
    me = r.user; newLogin = ''; memo('ariza', ''); memo('tanish', '1'); applyView(me.prefs); await route();
  };
  guestPage(h('form', { onsubmit: submit(err, c => enter(c)) },
    logo('h1'), h('p', { class: 'muted' }, 'Repetitor bilan biologiya va milliy sertifikatga tayyorlov.'),
    float('Login', login), pass.row, err, h('button', { type: 'submit', class: 'primary' }, 'Kirish')),
  "Loginingiz yo'qmi? ", h('a', { href: '#/royxat' }, "Ro'yxatdan o'tish"));
  (newLogin ? pass.el : login).focus({ preventScroll: true });
}

/** Ikkinchi bosqich: telefondagi ilova ko'rsatgan kod. */
function codeStep(enter) {
  const code = h('input', { id: 'code', autocomplete: 'one-time-code', autocapitalize: 'none', spellcheck: 'false', required: true, maxlength: 12 }), err = h('p', { class: 'error', role: 'alert' });
  guestPage(h('form', { onsubmit: submit(err, c => enter(c, code.value)) }, logo(), h('h1', {}, 'Kodni kiriting'), h('p', { class: 'muted' }, "Telefoningizdagi ilova ko'rsatgan 6 xonali kod. Telefon yoningizda bo'lmasa, zaxira kodni yozing."), float('Kod', code), err, h('button', { type: 'submit', class: 'primary' }, 'Kirish')),
    h('button', { type: 'button', class: 'quiet', onclick: () => route() }, '← Boshqa hisob bilan kirish')); code.focus({ preventScroll: true });
}

function registerPage() {
  const name = h('input', { id: 'name', autocomplete: 'name', required: true, maxlength: 80, placeholder: 'Aliyev Vali' });
  const pass = secret("Parol (kamida 8 belgi)", 'pass', 'new-password', { minlength: 8 }), err = h('p', { class: 'error', role: 'alert' });
  const form = h('form', { onsubmit: submit(err, async () => {
    const r = await api('POST', '/api/register', { name: name.value, class: form.querySelector('[name=guruh]:checked')?.value, password: pass.el.value });
    newLogin = r.login; memo('ariza', r.login); memo('tanish', '1');
    form.nextSibling?.remove();
    form.replaceWith(h('form', { class: 'login-card sent', onsubmit: e => { e.preventDefault(); go('#/kirish'); } }, logo(), h('h1', {}, 'Ariza yuborildi'),
      h('p', {}, 'Arizangiz tasdiqlangach, saytga kira olasiz. Loginingiz:'), h('p', { class: 'my-login' }, r.login),
      h('p', { class: 'muted' }, "Parol: hozir o'zingiz o'ylab topgan parol. Ikkalasini yozib oling."), h('button', { type: 'submit', class: 'primary' }, 'Kirish sahifasi')));
    scrollTo(0, 0);
  }, 'Arizangiz yuborilmoqda…') },
  logo(), h('h1', {}, "Ro'yxatdan o'tish"), h('p', { class: 'muted' }, 'Ismingizni yozing, guruhingizni tanlang va parol o\'ylab toping.'),
  float('Familiya va ism', name),
  h('fieldset', { class: 'kinds groups' }, h('legend', {}, 'Guruhingiz'), GROUPS.map(g => h('label', { class: 'kind' }, h('input', { type: 'radio', name: 'guruh', value: g.name, required: true }), h('span', {}, h('b', {}, g.name), h('small', {}, g.about))))),
  pass.row, err, h('button', { type: 'submit', class: 'primary' }, "Ro'yxatdan o'tish"));
  guestPage(form, 'Loginingiz bormi? ', h('a', { href: '#/kirish' }, 'Kirish')); name.focus({ preventScroll: true });
}

async function lessonsPage(gradeArg) {
  const { lessons, sections: all } = await api('GET', '/api/catalog'); setSections(all);
  const known = id => sections().some(s => s.id === Number(id)), kept = localStorage.getItem('bolim'), grade = known(gradeArg) ? Number(gradeArg) : known(kept) ? Number(kept) : sections()[0].id; localStorage.setItem('bolim', grade); // oxirgi ochilgan bo'lim
  const list = lessons.filter(l => l.grade === grade), teacher = me.role === 'teacher';
  const done = list.filter(l => l.best !== null).length;
  main.replaceChildren(
    hero(look(grade), look(grade), h('div', { class: 'grades', role: 'navigation', 'aria-label': "Bo'limlar" }, sections().map(s =>
      h('a', { href: '#/bolim/' + s.id, 'aria-current': s.id === grade ? 'page' : undefined }, s.name))),
    h('h1', {}, section(grade)),
      h('p', { class: 'muted' }, `${list.length} ta mavzu` + (me.role === 'student' && list.length ? `. Test ishlangan: ${done} ta` : '')),
      teacher && h('div', { class: 'row' }, link('#/ustoz/dars/yangi-' + grade, 'btn primary', "+ Mavzu qo'shish"), link('#/ustoz/darslar', 'btn', "Bo'limlarni boshqarish")),
      me.role === 'student' && list.length > 0 && h('div', { class: 'steps', 'aria-hidden': 'true' }, list.map((l, i) => h('i', { class: l.best !== null ? 'done' : '', style: { '--i': i } })))),
    list.length ? h('div', { class: 'cards' }, list.map((l, i) => h('a', { href: '#/dars/' + l.id, class: 'card', style: { '--i': i } },
      h('div', { class: 'cover' }, l.cover ? h('img', { src: l.cover, alt: '', loading: 'lazy' }) : null),
      h('div', { class: 'card-text' }, h('h2', {}, `${i + 1}. ${l.title}`), h('p', {}, l.summary), l.slides > 0 && h('span', { class: 'score done' }, `${l.slides} ta slayd`), ' ',
        l.best !== null && h('span', { class: 'score ' + (l.best >= 80 ? 'good' : l.best >= 50 ? 'mid' : 'low') }, `Test: ${l.best}%`)))))
      : h('p', { class: 'empty' }, teacher ? "Bu bo'lim hali bo'sh. «+ Mavzu qo'shish»ni bosing: matn yozasiz yoki tayyor slaydlarni yuklaysiz." : "Bu bo'limga hali mavzu qo'shilmagan."));
}

async function videos(gradeArg) {
  const { videos: all } = await api('GET', '/api/catalog');
  const grades = [...new Set(all.map(v => v.grade))], grade = grades.includes(Number(gradeArg)) ? Number(gradeArg) : grades[0];
  main.replaceChildren(hero(grade ? look(grade) : 7, grade ? look(grade) : 7, null, h('h1', {}, 'Videolar'), h('p', {}, "Ustozning video darslari. Istagan vaqtda to'xtatib, qayta ko'ring.")),
    all.length ? h('nav', { class: 'tabs', 'aria-label': "Bo'limlar" }, grades.map(g => h('a', { href: '#/videolar/' + g, 'aria-current': g === grade ? 'page' : undefined }, section(g)))) : '',
    all.length ? h('div', { class: 'videos' }, all.filter(v => v.grade === grade).map(v => videoBox(v, true)))
      : h('p', { class: 'empty' }, me.role === 'teacher' ? "Hali video yo'q. Ustoz paneli → Videolar bo'limida qo'shing." : "Ustoz hali video qo'shmagan."));
}

async function lesson(id) {
  const l = await api('GET', '/api/lessons/' + id);
  const parts = parseBody(l.body);
  main.replaceChildren(h('article', { class: 'lesson' }, h('div', { class: 'reading', 'aria-hidden': 'true' }),
    hero(look(l.grade), look(l.grade), link('#/bolim/' + l.grade, 'back', `← ${section(l.grade)}`),
      h('h1', {}, l.title), h('p', { class: 'lead' }, l.summary),
      h('div', { class: 'row' },
        h('button', { class: 'primary', onclick: () => projector(l, parts) }, 'Proyektorda ochish'),
        me.role === 'teacher' && link('#/ustoz/dars/' + l.id, 'btn', 'Tahrirlash'))),
    l.slides.length > 0 && deck(l.slides, (n, back) => projector(l, parts, n + 1, k => back(k - 1))),
    l.images.slice(0, 1).map(im => figure(im, { eager: true })),
    h('div', { class: 'prose' }, parts.map(s => h('section', {}, s.title && h('h2', {}, s.title), renderBlocks(s.blocks)))),
    l.videos.length > 0 && h('section', {}, h('h2', {}, 'Video dars'), h('div', { class: 'videos' }, l.videos.map(v => videoBox(v)))),
    l.images.slice(1).map(im => figure(im)),
    l.terms.length > 0 && h('section', { class: 'terms' }, h('h2', {}, 'Atamalar'), h('dl', {}, l.terms.map(t => h('div', {}, h('dt', {}, t.t), h('dd', {}, t.d))))),
    l.questions.length > 0 && quiz(l)));
}

function quiz(l) {
  const box = h('section', { class: 'quiz' });
  const draw = () => {
    const answers = {};
    const count = h('span', { class: 'muted' });
    const submit = h('button', { class: 'primary', onclick: act(async () => {
      const left = l.questions.length - Object.keys(answers).length;
      if (left) { toast(`Yana ${left} ta savolga javob bering`, true); return; }
      const r = await api('POST', `/api/lessons/${l.id}/quiz`, { answers });
      r.review.forEach(v => {
        const f = box.querySelector(`[data-q="${v.id}"]`);
        f.classList.add(v.ok ? 'ok' : 'no');
        f.querySelectorAll('label').forEach((lb, i) => { lb.classList.toggle('right', i === v.correct); lb.classList.toggle('wrong', !v.ok && i === answers[v.id]); lb.querySelector('input').disabled = true; });
      });
      const p = Math.round(100 * r.score / r.total);
      if (p >= 80) confetti();
      bar.classList.add('swap'); bar.replaceChildren(h('strong', { class: 'result' }, `${r.total} tadan ${r.score} ta to'g'ri`), h('span', {}, p >= 80 ? 'Barakalla!' : p >= 50 ? "Yaxshi, yana bir marta o'qib chiqing." : 'Mavzuni qayta o\'qib, yana urinib ko\'ring.'),
        h('button', { class: 'btn', onclick: () => { draw(); box.scrollIntoView(); } }, 'Qayta ishlash'));
    }) }, 'Tekshirish');
    const bar = h('div', { class: 'row bar' }, submit, count);
    const upd = () => { count.textContent = `${Object.keys(answers).length} / ${l.questions.length}`; };
    box.replaceChildren(h('h2', {}, "O'zingizni tekshiring"),
      ...l.questions.map((q, i) => h('fieldset', { 'data-q': q.id }, h('legend', {}, `${i + 1}. ${q.text}`),
        q.options.map((o, j) => h('label', {}, h('input', { type: 'radio', name: 'q' + q.id, onchange: () => { answers[q.id] = j; upd(); } }), h('span', {}, o))))), bar);
    upd();
  };
  draw();
  return box;
}

// ---------- Proyektor ----------
/** parts: matn bo'laklari, n: qaysi slayddan boshlash, back: yopilganda qaysi slaydda to'xtagani. */
function projector(l, parts, n = 0, back = null) {
  const slides = [() => h('div', { class: 's-title' }, h('p', {}, section(l.grade)), h('h1', {}, l.title), h('p', { class: 'lead' }, l.summary)), ...l.slides.map(s => () => slideView(s))];
  l.images.forEach((im, i) => {
    slides.push(() => { const f = figure(im, { eager: true }); f.setHidden(hidden); return f; });
    if (i === 0) parts.forEach(s => slides.push(textSlide(s)));
  });
  if (!l.images.length) parts.forEach(s => slides.push(textSlide(s)));
  if (l.terms.length) slides.push(() => h('div', { class: 's-text' }, h('h2', {}, 'Atamalar'), h('dl', {}, l.terms.map(t => h('div', {}, h('dt', {}, t.t), h('dd', {}, t.d))))));
  l.questions.forEach((q, i) => slides.push(() => h('div', { class: 's-text' }, h('p', { class: 'muted' }, `Savol ${i + 1}`), h('h2', {}, q.text), h('ol', { class: 'opts' }, q.options.map(o => h('li', {}, o))))));
  function textSlide(s) { return () => h('div', { class: 's-text' }, s.title && h('h2', {}, s.title), renderBlocks(s.blocks)); }

  let hidden = false;
  const body = h('div', { class: 's-body' }), num = h('span', { class: 'muted' });
  const hide = h('button', { onclick: () => toggle() }, 'Nomlarni yashirish');
  const prev = h('button', { 'aria-label': 'Oldingi', onclick: () => move(-1) }, '←'), next = h('button', { 'aria-label': 'Keyingi', onclick: () => move(1) }, '→');
  const box = h('div', { class: 'projector', role: 'dialog', 'aria-modal': 'true', 'aria-label': l.title, 'data-grade': look(l.grade) }, body,
    h('div', { class: 's-bar' }, prev, num, next, hide, h('button', { onclick: () => close() }, 'Yopish')));
  function draw(d = 1) {
    const el = slides[n](); el.classList.add(d > 0 ? 'from-right' : 'from-left'); body.replaceChildren(el);
    box.style.setProperty('--done', (n + 1) / slides.length); body.scrollTop = 0;
    num.textContent = `${n + 1} / ${slides.length}`; prev.disabled = n === 0; next.disabled = n === slides.length - 1;
    hide.style.visibility = el.querySelector('.dot') ? '' : 'hidden';
  }
  function move(d) { const k = Math.min(slides.length - 1, Math.max(0, n + d)); if (k !== n) { n = k; draw(d); } }
  function toggle() { hidden = !hidden; hide.textContent = hidden ? "Nomlarni ko'rsatish" : 'Nomlarni yashirish'; body.querySelector('.fig')?.setHidden?.(hidden); }
  function key(e) {
    if (['ArrowRight', 'PageDown'].includes(e.key)) move(1);
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) move(-1);
    else if (e.key.toLowerCase() === 'h') toggle();
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
  }
  // Brauzer Esc bosilganda faqat to'liq ekrandan chiqadi, shu bilan birga oynani ham yopamiz
  const fs = () => { if (!document.fullscreenElement) close(); };
  let open = true;
  function close() {
    if (!open) return; open = false;
    removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', fs);
    if (document.fullscreenElement) document.exitFullscreen();
    box.remove(); document.body.classList.remove('locked'); cleanup = null; back?.(n);
  }
  addEventListener('keydown', key); swipe(body, move);
  document.body.append(box); document.body.classList.add('locked'); cleanup = close;
  document.documentElement.requestFullscreen?.().then(() => document.addEventListener('fullscreenchange', fs)).catch(() => {});
  draw(); next.focus();
}

// ---------- O'yin ----------
const board = rows => h('section', { class: 'board' }, h('h2', {}, me.class ? `Guruh reytingi: ${me.class}` : 'Umumiy reyting'),
  rows.length ? h('ol', {}, rows.map(r => h('li', { class: r.name === me.name ? 'me' : '' }, h('span', {}, r.name, !me.class && h('small', {}, ' ' + r.class)), h('b', {}, String(r.score))))) : h('p', { class: 'muted' }, "Hali hech kim o'ynamagan. Birinchi bo'ling!"));

async function gameMenu() {
  const g = await api('GET', '/api/game');
  main.replaceChildren(hero(9, 5, null, h('h1', {}, 'Joyini top'), h('p', {}, "Sayt qism nomini aytadi, siz uni rasmdan topasiz. Qancha tez va xatosiz bo'lsa, shuncha ko'p ball. Har rasmdan eng yaxshi natija hisoblanadi.")),
    h('div', { class: 'split' }, h('div', { class: 'cards small' }, g.images.map((i, n) => h('a', { href: '#/oyin/' + i.id, class: 'card', 'data-grade': look(i.grade), style: { '--i': n } }, h('div', { class: 'cover' }, h('img', { src: i.src, alt: '', loading: 'lazy' })),
      h('div', { class: 'card-text' }, h('h2', {}, i.caption || i.title), h('p', {}, `${section(i.grade)}, ${i.points} ta qism`), i.best !== null && h('span', { class: 'score good' }, `${i.best} ball`))))), board(g.leaders)));
}

async function play(id) {
  const g = await api('POST', '/api/game/start', { imageId: Number(id) });
  const queue = [...g.spots]; for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
  theme(9);
  const picks = {}, t0 = Date.now(); let n = 0, wait = false, streak = 0;
  const ask = h('p', { class: 'ask', 'aria-live': 'polite' }), prog = h('span', { class: 'muted' }), clock = h('span', { class: 'clock' }, '0 s');
  const tick = setInterval(() => { clock.textContent = Math.round((Date.now() - t0) / 1000) + ' s'; }, 500);
  cleanup = () => clearInterval(tick);
  const dots = g.spots.map((s, i) => h('button', { type: 'button', class: 'dot blank', 'aria-label': `${i + 1}-nuqta`, style: { left: s.x + '%', top: s.y + '%', '--i': i }, onclick: () => choose(s, i) }));
  const say = () => { ask.className = 'ask'; ask.replaceChildren(h('span', {}, 'Toping: ', h('strong', {}, queue[n].label))); prog.textContent = `${n + 1} / ${queue.length}`; prog.parentElement?.style.setProperty('--done', n / queue.length); };
  async function choose(s) {
    if (wait) return; wait = true;
    const target = queue[n], ok = s.id === target.id;
    picks[target.id] = s.id;
    const right = dots[g.spots.indexOf(target)], mine = dots[g.spots.indexOf(s)];
    right.classList.add('hit'); if (!ok) mine.classList.add('miss');
    streak = ok ? streak + 1 : 0;
    if (ok) { const plus = h('span', { class: 'plus', 'aria-hidden': 'true', style: { left: s.x + '%', top: s.y + '%' } }, streak > 2 ? `${streak} ta ketma-ket!` : '+100'); right.after(plus); setTimeout(() => plus.remove(), 1000); }
    ask.className = 'ask ' + (ok ? 'ok' : 'no'); ask.replaceChildren(h('span', {}, ok ? "To'g'ri! " : `Yo'q, bu ${s.label}. `, ok ? target.info : h('strong', {}, target.label + ' yashil nuqtada.')));
    await new Promise(r => setTimeout(r, ok ? 700 : 1800));
    right.classList.remove('hit'); mine.classList.remove('miss');
    if (!ask.isConnected) return;
    n++; wait = false;
    if (n < queue.length) return say();
    clearInterval(tick); wait = true;
    try {
      const r = await api('POST', '/api/game/finish', { token: g.token, picks });
      const part = r.right / r.total, stars = part === 1 ? 3 : part >= .7 ? 2 : part >= .4 ? 1 : 0;
      if (stars > 1) confetti(stars === 3 ? 70 : 36);
      main.replaceChildren(h('div', { class: 'finish' }, h('div', { class: 'stars', role: 'img', 'aria-label': `3 yulduzdan ${stars} tasi` }, [0, 1, 2].map(i => h('i', { class: i < stars ? 'on' : '', style: { '--i': i } }))), countUp(h('p', { class: 'big' }), r.score), h('h1', {}, `${r.total} tadan ${r.right} tasini topdingiz`), h('p', { class: 'muted' }, `${r.seconds} soniya`),
        h('div', { class: 'row center' }, h('button', { class: 'primary', onclick: () => route() }, "Yana o'ynash"), link('#/oyin', 'btn', 'Boshqa rasm')), board(r.leaders)));
    } catch (e) { toast(e.message, true); go('#/oyin'); }
  }
  main.replaceChildren(link('#/oyin', 'back', '← Rasmlar'), h('div', { class: 'row gamebar' }, ask, prog, clock),
    h('div', { class: 'stage game' }, h('div', { class: picClass(g.image.src) }, h('img', { src: g.image.src, alt: g.image.caption }), dots)));
  say();
}

// ---------- Yo'naltirish ----------
/** Menyudagi qizil raqam. */
function watch() {
  if (me.role === 'teacher') loadRequests().catch(() => {});
  if (me.role === 'student') { watchTests().catch(() => {}); watchHomework().catch(() => {}); }
  if (me.role === 'support') { loadChats().catch(() => {}); loadAsks().catch(() => {}); }
}

async function watchHomework() { homeworkOpen = (await api('GET', '/api/homework/open')).n; for (const b of document.querySelectorAll('.hwcount')) { b.textContent = homeworkOpen; b.hidden = !homeworkOpen; } }
addEventListener('homework', () => watchHomework().catch(() => {}));

let turn = 0;
/** pause: bosilgan havola sezilishi uchun qisqa kutish (ms). */
export async function route(pause = 0) {
  const mine = ++turn;
  cleanup?.(); cleanup = null;
  if (me && /^#\/(kirish|royxat)$/.test(location.hash)) history.replaceState(null, '', '#/');
  drawTop();
  // Bu qurilmada hali kirilmagan bo'lsa, birinchi bo'lib ro'yxatdan o'tish ochiladi
  if (!me) { main.removeAttribute('aria-busy'); if (location.hash === '#/royxat' || (location.hash !== '#/kirish' && !memo('tanish'))) registerPage(); else loginPage(); scrollTo(0, 0); return; }
  const setCleanup = f => { if (mine === turn) cleanup = f; else f(); };
  if (!me.lock) watch();
  const [, page, a, b] = location.hash.split('/');
  main.setAttribute('aria-busy', 'true');
  try {
    if (pause) { await new Promise(r => setTimeout(r, pause)); if (mine !== turn) return; }
    if (me.lock) await (theme(), lockPage({ main, setCleanup, opened: () => { me.lock = false; toast('Sayt ochildi, xush kelibsiz!'); return route(); } }));
    else if (page === 'dars') await lesson(a);
    else if (page === 'oyin') await (a ? play(a) : gameMenu());
    else if (page === 'videolar') await videos(a);
    else if (page === 'testlar' && me.role === 'student') await testsPage({ main, me, hero, route, setCleanup: f => { cleanup = f; } }, a);
    else if (page === 'hisob') await settingsPage({ main, me, hero, onChange: drawTop }, a);
    else if (me.role === 'support' && page === 'profillar') await peoplePage(main, a);
    else if (me.role === 'support' && page === 'arizalar') await asksPage({ main, setCleanup });
    else if (me.role === 'support' && (page === 'murojaat' || page === undefined || page === '')) await supportPage({ main, go, setCleanup: f => { cleanup = f; } }, a);
    else if (me.track === 'sertifikat' && page === 'sert') await sertPage({ main, me, hero, theme, link, go, route, setCleanup: f => { cleanup = f; } }, a, b);
    else if (me.role === 'student' && page === 'tolov') await walletPage({ main, hero, setCleanup });
    else if (me.role === 'student' && page === 'vazifalar') await homeworkPage({ main, hero }, a);
    else if (me.role === 'teacher' && (!page || page === 'ustoz')) await (theme(), (await import('./admin.js')).admin(main, a, b, me));
    else if (me.role === 'student' && !page) await cabinet({ main, me, hero });
    else await lessonsPage(page === 'bolim' || page === 'sinf' ? a : null);
    if (mine === turn) { scrollTo(0, 0); for (const n of document.querySelectorAll('#top nav, .tabs, .grades')) { const c = n.querySelector('[aria-current]'); if (c) n.scrollLeft = c.offsetLeft - n.offsetLeft - n.clientWidth / 2 + c.offsetWidth / 2; } main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); }
  } catch (e) {
    if (mine === turn && me) main.replaceChildren(h('div', { class: 'empty' }, h('p', {}, e.message), h('button', { class: 'btn', onclick: () => route(300) }, 'Qayta urinish')));
  } finally { if (mine === turn) main.removeAttribute('aria-busy'); }
}
addEventListener('hashchange', () => route(300));
setInterval(() => { if (me && !me.lock && !document.hidden) watch(); }, 30e3);
addEventListener('locked', () => { if (me && !me.lock) { me.lock = true; homeworkOpen = 0; route(); } });
addEventListener('signed-out', () => { if (me) { me = null; homeworkOpen = 0; applyView(); route(); toast('Qaytadan kiring', true); } });
try { me = (await api('GET', '/api/me')).user; if (me) { memo('tanish', '1'); applyView(me.prefs); await loadSections(); } route(); }
catch (e) { main.removeAttribute('aria-busy'); main.replaceChildren(h('p', { class: 'empty' }, e.message)); }
