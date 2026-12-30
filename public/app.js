import { h, api, toast, act, parseBody, renderBlocks, figure, picClass, videoBox, confetti, countUp, badge, loadRequests, setCount } from './ui.js';

import { scene } from './scenes.js';
import { sertPage } from './sert.js';
import { avatar, myProfile, peoplePage } from './profile.js';
import { syncChat, loadChats, supportPage } from './chat.js';
import { syncTests, testBadge, testsPage, watchTests } from './tests.js';

const main = document.getElementById('main'), top = document.getElementById('top');
let me = null, cleanup = null;
export const GRADES = { 5: 'Tirik tabiat bilan tanishuv', 6: "Botanika: o'simliklar", 7: 'Zoologiya: hayvonlar', 8: 'Odam anatomiyasi', 9: 'Sitologiya va genetika', 10: 'Molekula va hujayra', 11: 'Evolyutsiya va ekologiya' };

/** Har sinfning o'z rangi bor (style.css: body[data-grade]). */
const theme = g => { if (g) document.body.dataset.grade = g; else delete document.body.dataset.grade; };
const hero = (g, pic, before, ...text) => { theme(g); return h('section', { class: 'hero' }, before, h('div', { class: 'hero-row' }, h('div', { class: 'hero-text' }, text), pic instanceof Node ? pic : scene(pic))); };

const go = hash => { location.hash = hash; };
const link = (href, cls, ...k) => h('a', { href, class: cls }, ...k);

function drawTop() {
  syncChat(me); syncTests(me);
  document.body.classList.toggle('guest', !me);
  if (!me) { top.replaceChildren(); return; }
  const cur = location.hash, sert = me.track === 'sertifikat', operator = me.role === 'support';
  const item = (href, t, on, extra) => h('a', { href, 'aria-current': on ? 'page' : undefined }, t, extra);
  top.replaceChildren(
    link('#/', 'brand', h('img', { src: '/img/barg.svg', alt: '' }), 'Biologiya'),
    h('nav', {},
      operator && item('#/murojaat', 'Murojaatlar', cur === '' || cur.startsWith('#/murojaat'), badge()),
      operator && item('#/profillar', 'Profillar', cur.startsWith('#/profillar')),
      sert && item('#/sert', 'Sertifikat', cur === '' || cur.startsWith('#/sert')),
      item('#/', 'Darslar', !/^#\/(oyin|kitob|video|ustoz|hisob|sert|murojaat|profillar|testlar)/.test(cur) && !((sert || operator) && cur === '')),
      me.role === 'student' && item('#/testlar', 'Testlar', cur.startsWith('#/testlar'), testBadge()),
      item('#/oyin', 'Joyini top', cur.startsWith('#/oyin')),
      item('#/kitoblar', 'Kitoblar', cur.startsWith('#/kitob')),
      item('#/videolar', 'Videolar', cur.startsWith('#/video')),
      me.role === 'teacher' && item('#/ustoz', 'Ustoz paneli', cur.startsWith('#/ustoz'), badge())),
    h('div', { class: 'who' }, h('a', { href: '#/hisob', class: 'me', title: 'Profilim', 'aria-label': 'Profilim: ' + me.name, 'aria-current': cur.startsWith('#/hisob') ? 'page' : undefined }, avatar(me, { person: true }), h('span', { class: 'me-name' }, me.name, me.class && h('small', {}, ' ' + me.class))),
      h('button', { class: 'quiet', onclick: act(async () => { await api('POST', '/api/logout', {}); me = null; setCount(0); go(''); route(); }) }, 'Chiqish')));
}

/** Kirish va ro'yxatdan o'tish sahifalarining umumiy ko'rinishi. */
function guestPage(form) {
  const art = h('div', { class: 'login-art' }), order = [8, 6, 7, 9, 5, 11, 10]; let k = 0;
  const next = () => { const g = order[k++ % 7]; theme(g); art.replaceChildren(scene(g), h('p', {}, h('b', {}, `${g}-sinf`), GRADES[g])); };
  next(); const timer = setInterval(() => { if (!document.hidden) next(); }, 6000); cleanup = () => clearInterval(timer);
  main.replaceChildren(h('div', { class: 'login' }, art, form));
}

/** Parol maydoni va "Ko'rsatish" tugmasi. */
function secret(id, autocomplete, props = {}) {
  const el = h('input', { id, type: 'password', autocomplete, required: true, maxlength: 200, ...props });
  const show = h('button', { type: 'button', class: 'quiet', onclick: () => { el.type = el.type === 'password' ? 'text' : 'password'; show.textContent = el.type === 'password' ? "Ko'rsatish" : 'Yashirish'; } }, "Ko'rsatish");
  return { el, row: h('div', { class: 'row tight' }, el, show) };
}

const submit = (err, fn) => async e => {
  e.preventDefault(); err.textContent = '';
  const b = e.currentTarget.querySelector('[type=submit]'); b.disabled = true;
  try { await fn(); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
};

let newLogin = ''; // hozirgina yuborilgan arizaning logini
function loginPage() {
  const login = h('input', { id: 'login', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, value: newLogin });
  const pass = secret('pass', 'current-password'), err = h('p', { class: 'error', role: 'alert' });
  guestPage(h('form', { onsubmit: submit(err, async () => { me = (await api('POST', '/api/login', { login: login.value, password: pass.el.value })).user; newLogin = ''; route(); }) },
    h('h1', {}, 'Biologiya'), h('p', { class: 'muted' }, '5–11-sinf darslari. Milliy sertifikatga tayyorlov.'),
    h('label', { for: 'login' }, 'Login'), login, h('label', { for: 'pass' }, 'Parol'), pass.row,
    err, h('button', { type: 'submit', class: 'primary' }, 'Kirish'),
    h('p', { class: 'swap-form' }, "Loginingiz yo'qmi? ", h('a', { href: '#/royxat' }, "Ro'yxatdan o'tish"))));
  (newLogin ? pass.el : login).focus();
}

function registerPage() {
  const name = h('input', { id: 'name', autocomplete: 'name', required: true, maxlength: 80, placeholder: 'Aliyev Vali' });
  const cls = h('input', { id: 'cls', required: true, maxlength: 10, placeholder: '8-A yoki 1-guruh', autocomplete: 'off' });
  const pass = secret('pass', 'new-password', { minlength: 8 }), err = h('p', { class: 'error', role: 'alert' });
  const kind = (v, t, d) => h('label', { class: 'kind' }, h('input', { type: 'radio', name: 'track', value: v, required: true }), h('span', {}, h('b', {}, t), h('small', {}, d)));
  const form = h('form', { onsubmit: submit(err, async () => {
    const r = await api('POST', '/api/register', { name: name.value, class: cls.value, password: pass.el.value, track: form.querySelector('[name=track]:checked')?.value });
    newLogin = r.login;
    form.replaceWith(h('form', { class: 'sent', onsubmit: e => { e.preventDefault(); go(''); } }, h('h1', {}, 'Ariza yuborildi'),
      h('p', {}, 'Ustoz tasdiqlagach, saytga kira olasiz. Loginingizni yozib oling:'), h('p', { class: 'my-login' }, r.login),
      h('p', { class: 'muted' }, "Parol: hozir o'zingiz o'ylab topgan parol."), h('button', { type: 'submit', class: 'primary' }, 'Kirish sahifasi')));
    scrollTo(0, 0);
  }) },
  h('h1', {}, "Ro'yxatdan o'tish"), h('p', { class: 'muted' }, 'Arizangizni ustoz tasdiqlaydi.'),
  h('label', { for: 'name' }, 'Familiya va ism'), name, h('label', { for: 'cls' }, 'Sinf yoki guruh'), cls,
  h('fieldset', { class: 'kinds' }, h('legend', {}, "Nimani o'rganasiz?"), kind('oddiy', 'Maktab darslari', '5–11-sinf mavzulari'), kind('sertifikat', 'Milliy sertifikat', 'Darslar va imtihonga tayyorlov')),
  h('label', { for: 'pass' }, "Parol o'ylab toping (kamida 8 belgi)"), pass.row,
  err, h('button', { type: 'submit', class: 'primary' }, 'Ariza yuborish'),
  h('p', { class: 'swap-form' }, 'Loginingiz bormi? ', h('a', { href: '#/' }, 'Kirish')));
  guestPage(form); name.focus();
}

async function home(gradeArg) {
  const { lessons, textbooks } = await api('GET', '/api/catalog');
  const own = /guruh/.test(me.class) ? 0 : parseInt(me.class) || 0;
  const grade = Number(gradeArg) || own || 5;
  const list = lessons.filter(l => l.grade === grade), books = textbooks.filter(b => b.grade === grade);
  const done = list.filter(l => l.best !== null).length;
  main.replaceChildren(
    hero(grade, grade, h('div', { class: 'grades', role: 'navigation', 'aria-label': 'Sinflar' }, Object.keys(GRADES).map(g =>
      h('a', { href: '#/sinf/' + g, 'aria-current': +g === grade ? 'page' : undefined }, h('b', {}, g), h('span', {}, +g === own ? 'sening sinfing' : 'sinf')))),
    h('h1', {}, GRADES[grade]),
      h('p', { class: 'muted' }, `${grade}-sinf, ${list.length} ta mavzu` + (me.role === 'student' && list.length ? `. Test ishlangan: ${done} ta` : '')),
      me.role === 'student' && list.length > 0 && h('div', { class: 'steps', 'aria-hidden': 'true' }, list.map((l, i) => h('i', { class: l.best !== null ? 'done' : '', style: { '--i': i } })))),
    list.length ? h('div', { class: 'cards' }, list.map((l, i) => h('a', { href: '#/dars/' + l.id, class: 'card', style: { '--i': i } },
      h('div', { class: 'cover' }, l.cover ? h('img', { src: l.cover, alt: '', loading: 'lazy' }) : null),
      h('div', { class: 'card-text' }, h('h2', {}, `${i + 1}. ${l.title}`), h('p', {}, l.summary),
        l.best !== null && h('span', { class: 'score ' + (l.best >= 80 ? 'good' : l.best >= 50 ? 'mid' : 'low') }, `Test: ${l.best}%`)))))
      : h('p', { class: 'empty' }, "Bu sinfga hali dars qo'shilmagan."),
    books.length ? h('section', {}, h('h2', {}, 'Darsliklar'), bookList(books)) : '');
}

const bookList = books => h('ul', { class: 'books' }, books.map(b => h('li', {}, h('a', { href: b.url, target: '_blank', rel: 'noopener' }, b.title),
  h('span', { class: 'muted' }, `${b.grade}-sinf, ${b.url.startsWith('/') ? 'PDF' : 'tashqi havola'}`))));

async function books() {
  const { textbooks } = await api('GET', '/api/catalog');
  main.replaceChildren(hero(6, 6, null, h('h1', {}, 'Darsliklar'), h('p', {}, "Ustoz qo'ygan kitoblar. Ustiga bosing, yangi oynada ochiladi.")),
    textbooks.length ? bookList(textbooks) : h('p', { class: 'empty' }, me.role === 'teacher' ? "Hali kitob yo'q. Ustoz paneli → Kitoblar bo'limida PDF yuklang." : "Ustoz hali kitob qo'shmagan."));
}

async function videos(gradeArg) {
  const { videos: all } = await api('GET', '/api/catalog');
  const grades = [...new Set(all.map(v => v.grade))], own = parseInt(me.class);
  const grade = grades.includes(Number(gradeArg)) ? Number(gradeArg) : !/guruh/.test(me.class) && grades.includes(own) ? own : grades[0];
  main.replaceChildren(hero(grade ?? 7, grade ?? 7, null, h('h1', {}, 'Videolar'), h('p', {}, "Ustozning video darslari. Istagan vaqtda to'xtatib, qayta ko'ring.")),
    all.length ? h('nav', { class: 'tabs', 'aria-label': 'Sinflar' }, grades.map(g => h('a', { href: '#/videolar/' + g, 'aria-current': g === grade ? 'page' : undefined }, `${g}-sinf`))) : '',
    all.length ? h('div', { class: 'videos' }, all.filter(v => v.grade === grade).map(v => videoBox(v, true)))
      : h('p', { class: 'empty' }, me.role === 'teacher' ? "Hali video yo'q. Ustoz paneli → Videolar bo'limida qo'shing." : "Ustoz hali video qo'shmagan."));
}

async function lesson(id) {
  const l = await api('GET', '/api/lessons/' + id);
  const sections = parseBody(l.body);
  main.replaceChildren(h('article', { class: 'lesson' }, h('div', { class: 'reading', 'aria-hidden': 'true' }),
    hero(l.grade, l.grade, link('#/sinf/' + l.grade, 'back', `← ${l.grade}-sinf mavzulari`),
      h('h1', {}, l.title), h('p', { class: 'lead' }, l.summary),
      h('div', { class: 'row' },
        h('button', { class: 'primary', onclick: () => projector(l, sections) }, 'Proyektorda ochish'),
        me.role === 'teacher' && link('#/ustoz/dars/' + l.id, 'btn', 'Tahrirlash'))),
    l.images.slice(0, 1).map(im => figure(im, { eager: true })),
    h('div', { class: 'prose' }, sections.map(s => h('section', {}, s.title && h('h2', {}, s.title), renderBlocks(s.blocks)))),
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
function projector(l, sections) {
  const slides = [() => h('div', { class: 's-title' }, h('p', {}, `${l.grade}-sinf`), h('h1', {}, l.title), h('p', { class: 'lead' }, l.summary))];
  l.images.forEach((im, i) => {
    slides.push(() => { const f = figure(im, { eager: true }); f.setHidden(hidden); return f; });
    if (i === 0) sections.forEach(s => slides.push(textSlide(s)));
  });
  if (!l.images.length) sections.forEach(s => slides.push(textSlide(s)));
  if (l.terms.length) slides.push(() => h('div', { class: 's-text' }, h('h2', {}, 'Atamalar'), h('dl', {}, l.terms.map(t => h('div', {}, h('dt', {}, t.t), h('dd', {}, t.d))))));
  l.questions.forEach((q, i) => slides.push(() => h('div', { class: 's-text' }, h('p', { class: 'muted' }, `Savol ${i + 1}`), h('h2', {}, q.text), h('ol', { class: 'opts' }, q.options.map(o => h('li', {}, o))))));
  function textSlide(s) { return () => h('div', { class: 's-text' }, s.title && h('h2', {}, s.title), renderBlocks(s.blocks)); }

  let n = 0, hidden = false;
  const body = h('div', { class: 's-body' }), num = h('span', { class: 'muted' });
  const hide = h('button', { onclick: () => toggle() }, 'Nomlarni yashirish');
  const prev = h('button', { 'aria-label': 'Oldingi', onclick: () => move(-1) }, '←'), next = h('button', { 'aria-label': 'Keyingi', onclick: () => move(1) }, '→');
  const box = h('div', { class: 'projector', role: 'dialog', 'aria-modal': 'true', 'aria-label': l.title, 'data-grade': l.grade }, body,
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
    box.remove(); document.body.classList.remove('locked'); cleanup = null;
  }
  addEventListener('keydown', key);
  document.body.append(box); document.body.classList.add('locked'); cleanup = close;
  document.documentElement.requestFullscreen?.().then(() => document.addEventListener('fullscreenchange', fs)).catch(() => {});
  draw(); next.focus();
}

// ---------- O'yin ----------
const board = rows => h('section', { class: 'board' }, h('h2', {}, me.class ? /guruh/.test(me.class) ? `${me.class} reytingi` : `${me.class} sinfi reytingi` : 'Umumiy reyting'),
  rows.length ? h('ol', {}, rows.map(r => h('li', { class: r.name === me.name ? 'me' : '' }, h('span', {}, r.name, !me.class && h('small', {}, ' ' + r.class)), h('b', {}, String(r.score))))) : h('p', { class: 'muted' }, "Hali hech kim o'ynamagan. Birinchi bo'ling!"));

async function gameMenu() {
  const g = await api('GET', '/api/game');
  main.replaceChildren(hero(9, 5, null, h('h1', {}, 'Joyini top'), h('p', {}, "Sayt qism nomini aytadi, siz uni rasmdan topasiz. Qancha tez va xatosiz bo'lsa, shuncha ko'p ball. Har rasmdan eng yaxshi natija hisoblanadi.")),
    h('div', { class: 'split' }, h('div', { class: 'cards small' }, g.images.map((i, n) => h('a', { href: '#/oyin/' + i.id, class: 'card', 'data-grade': i.grade, style: { '--i': n } }, h('div', { class: 'cover' }, h('img', { src: i.src, alt: '', loading: 'lazy' })),
      h('div', { class: 'card-text' }, h('h2', {}, i.caption || i.title), h('p', {}, `${i.grade}-sinf, ${i.points} ta qism`), i.best !== null && h('span', { class: 'score good' }, `${i.best} ball`))))), board(g.leaders)));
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
  if (me.role === 'student') watchTests().catch(() => {});
  if (me.role === 'support') loadChats().catch(() => {});
}

let turn = 0;
export async function route() {
  const mine = ++turn;
  cleanup?.(); cleanup = null;
  drawTop();
  if (!me) { if (location.hash === '#/royxat') registerPage(); else loginPage(); scrollTo(0, 0); return; }
  watch();
  const [, page, a, b] = location.hash.split('/');
  main.setAttribute('aria-busy', 'true');
  try {
    if (page === 'dars') await lesson(a);
    else if (page === 'oyin') await (a ? play(a) : gameMenu());
    else if (page === 'kitoblar') await books();
    else if (page === 'videolar') await videos(a);
    else if (page === 'testlar' && me.role === 'student') await testsPage({ main, me, hero, route, setCleanup: f => { cleanup = f; } }, a);
    else if (page === 'hisob') await myProfile({ main, me, hero, onChange: drawTop });
    else if (me.role === 'support' && page === 'profillar') await peoplePage(main, a);
    else if (me.role === 'support' && (page === 'murojaat' || page === undefined || page === '')) await supportPage({ main, go, setCleanup: f => { cleanup = f; } }, a);
    else if (me.track === 'sertifikat' && (page === 'sert' || page === undefined)) await sertPage({ main, me, hero, theme, link, go, route, setCleanup: f => { cleanup = f; } }, a, b);
    else if (page === 'ustoz' && me.role === 'teacher') await (theme(), (await import('./admin.js')).admin(main, a, b, me));
    else await home(page === 'sinf' ? a : null);
    if (mine === turn) { scrollTo(0, 0); for (const n of document.querySelectorAll('#top nav, .tabs')) { const c = n.querySelector('[aria-current]'); if (c) n.scrollLeft = c.offsetLeft - n.offsetLeft - n.clientWidth / 2 + c.offsetWidth / 2; } main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); }
  } catch (e) {
    if (mine === turn && me) main.replaceChildren(h('div', { class: 'empty' }, h('p', {}, e.message), h('button', { class: 'btn', onclick: () => route() }, 'Qayta urinish')));
  } finally { main.removeAttribute('aria-busy'); }
}
addEventListener('hashchange', route);
setInterval(() => { if (me && !document.hidden) watch(); }, 30e3);
addEventListener('signed-out', () => { if (me) { me = null; route(); toast('Qaytadan kiring', true); } });
try { me = (await api('GET', '/api/me')).user; route(); }
catch (e) { main.replaceChildren(h('p', { class: 'empty' }, e.message)); }
