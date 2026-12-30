/** DOM yaratish. Matnlar doim textNode bo'ladi, shuning uchun HTML kiritib bo'lmaydi. */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false));
  return el;
}

/** Ustozga kutayotgan arizalar, operatorga o'qilmagan murojaatlar soni menyuda ko'rinadi. */
let waiting = 0;
export const badge = () => h('span', { class: 'count', title: 'Kutayotganlar', hidden: !waiting }, String(waiting));
export function setCount(n) {
  waiting = n;
  for (const b of document.querySelectorAll('.count')) { b.textContent = n; b.hidden = !n; }
}
export async function loadRequests() {
  const { requests } = await api('GET', '/api/admin/requests'); setCount(requests.length);
  dispatchEvent(new CustomEvent('requests', { detail: requests }));
  return requests;
}

export async function api(method, url, body) {
  let r;
  const raw = body instanceof Blob;
  try {
    r = await fetch(url, { method, headers: { 'X-Biologiya': '1', ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) },
      body: raw ? body : body ? JSON.stringify(body) : undefined });
  } catch { throw new Error("Internet bilan aloqa yo'q. Qayta urinib ko'ring."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && url !== '/api/login') dispatchEvent(new Event('signed-out'));
    throw Object.assign(new Error(j.error ?? 'Xato yuz berdi'), { status: r.status });
  }
  return j;
}

let timer;
export function toast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show' + (isError ? ' err' : '');
  clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, isError ? 6000 : 3000);
}

/** Tugma bosilganda ish tugaguncha uni o'chirib turadi va xatoni ko'rsatadi. */
export const act = fn => async e => {
  const b = e.currentTarget; e.preventDefault?.();
  const btn = b.tagName === 'FORM' ? b.querySelector('[type=submit]') : b;
  if (btn.disabled) return;
  btn.disabled = true;
  try { await fn(e); } catch (err) { toast(err.message, true); } finally { btn.disabled = false; }
};

/** Matn: "## sarlavha", "- ro'yxat", bo'sh qator bilan ajratilgan xatboshilar. */
export function parseBody(body) {
  const sections = []; let cur = null;
  const sec = title => { cur = { title, blocks: [] }; sections.push(cur); };
  for (const block of body.split(/\n\s*\n/)) {
    let list = null;
    for (const line of block.split('\n').map(s => s.trim()).filter(Boolean)) {
      if (line.startsWith('## ')) { sec(line.slice(3)); list = null; continue; }
      if (!cur) sec('');
      if (line.startsWith('- ')) { if (!list) cur.blocks.push(list = []); list.push(line.slice(2)); }
      else { cur.blocks.push(line); list = null; }
    }
  }
  return sections;
}
export const renderBlocks = blocks => blocks.map(b => Array.isArray(b) ? h('ul', {}, b.map(i => h('li', {}, i))) : h('p', {}, b));

/** Bosiladigan rasm. */
export function figure(im, { eager = false } = {}) {
  const info = h('div', { class: 'spot-info', 'aria-live': 'polite' });
  const dots = im.hotspots.map((s, i) => h('button', { class: 'dot', type: 'button', 'aria-label': `${i + 1}-nuqta`,
    style: { left: s.x + '%', top: s.y + '%', '--i': i }, onclick: () => pick(i) }, String(i + 1)));
  const names = im.hotspots.map((s, i) => h('button', { type: 'button', class: 'name', onclick: () => pick(i) }, h('b', {}, String(i + 1)), h('span', {}, s.label)));
  const fig = h('figure', { class: 'fig' },
    h('div', { class: 'stage' }, h('div', { class: picClass(im.src) }, h('img', { src: im.src, alt: im.caption || 'Dars rasmi', loading: eager ? 'eager' : 'lazy' }), dots)),
    h('div', { class: 'side' },
      im.caption && h('figcaption', {}, im.caption),
      dots.length > 0 && [h('div', { class: 'names' }, names), info],
      im.credit && h('small', { class: 'credit' }, 'Rasm: ' + im.credit)));
  let hidden = false, current = -1;
  function idle() {
    current = -1;
    [...dots, ...names].forEach(d => d.classList.remove('on'));
    info.replaceChildren(h('p', { class: 'muted' }, hidden ? 'Bu qismning nomi nima? Javobni ko\'rish uchun nuqtani bosing.' : 'Nuqtani bosing: nomi va vazifasi chiqadi.'));
  }
  function pick(i) {
    if (current === i) return idle();
    current = i;
    [dots, names].forEach(a => a.forEach((d, j) => d.classList.toggle('on', i === j)));
    const s = im.hotspots[i];
    info.replaceChildren(h('div', { class: 'swap' }, h('h4', {}, s.label), h('p', {}, s.info))); fig.classList.add('seen');
  }
  idle();
  fig.setHidden = v => { hidden = v; fig.classList.toggle('quizmode', v); idle(); };
  return fig;
}

/** Chizmalar (SVG) joyni to'ldirib kattalashadi, suratlar o'z o'lchamidan oshmaydi. */
export const picClass = src => 'pic' + (src.endsWith('.svg') ? ' vector' : '');

/** Parolni almashtirish shakli: o'quvchi ham, ustoz ham ishlatadi. */
export function passwordForm(login) {
  const inp = ac => h('input', { type: 'password', autocomplete: ac, required: true, maxlength: 200 });
  const cur = inp('current-password'), next = inp('new-password'), again = inp('new-password');
  next.minLength = 8;
  const err = h('p', { class: 'error', role: 'alert' });
  const show = h('input', { type: 'checkbox', onchange: () => { for (const i of [cur, next, again]) i.type = show.checked ? 'text' : 'password'; } });
  const field = (t, el) => h('label', { class: 'field' }, h('span', {}, t), el);
  return h('form', { class: 'panel narrow', onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    if (next.value.trim() !== again.value.trim()) { err.textContent = 'Yangi parollar bir xil emas'; again.focus(); return; }
    const b = e.currentTarget.querySelector('[type=submit]'); b.disabled = true;
    try { await api('POST', '/api/password', { current: cur.value, next: next.value }); cur.value = next.value = again.value = ''; toast('Parol yangilandi'); }
    catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
  } }, h('h2', {}, 'Parolni almashtirish'),
  h('input', { type: 'text', autocomplete: 'username', value: login, hidden: true, readonly: true }),
  field('Hozirgi parol', cur), field('Yangi parol (kamida 8 belgi)', next), field('Yangi parolni takrorlang', again),
  h('label', { class: 'check' }, show, " Parollarni ko'rsatish"), err, h('button', { type: 'submit', class: 'primary' }, 'Saqlash'));
}

/** Video: yuklangan fayl va YouTube shu yerda o'ynaydi, boshqa havola yangi oynada ochiladi. */
export function videoBox(v, withLesson = false) {
  const yt = /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/.exec(v.url)?.[1];
  const player = yt ? h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + yt, title: v.title, loading: 'lazy', allow: 'fullscreen; encrypted-media; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' })
    : v.url.startsWith('/uploads/') ? h('video', { src: v.url, controls: true, preload: 'metadata', playsinline: true, 'aria-label': v.title, onerror: e => e.target.replaceWith(h('p', { class: 'empty' }, "Video ochilmadi. Sahifani yangilab ko'ring.")) })
    : h('a', { class: 'video-link', href: v.url, target: '_blank', rel: 'noopener' }, '▶ Videoni yangi oynada ochish');
  return h('figure', { class: 'video' }, h('div', { class: 'screen' }, player),
    h('figcaption', {}, h('strong', {}, v.title), withLesson && v.lesson_id && h('a', { href: '#/dars/' + v.lesson_id }, 'Dars: ' + v.lesson)));
}

/** Katta fayl uchun: yuklash foizini bildiradi. */
export const uploadFile = (file, kind, onProgress) => new Promise((ok, no) => {
  const x = new XMLHttpRequest();
  x.open('POST', '/api/admin/upload?kind=' + kind); x.setRequestHeader('X-Biologiya', '1'); x.responseType = 'json';
  x.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.floor(100 * e.loaded / e.total)); };
  x.onload = () => { if (x.status === 200) ok(x.response.url); else { if (x.status === 401) dispatchEvent(new Event('signed-out')); no(new Error(x.response?.error ?? 'Yuklab bo\'lmadi')); } };
  x.onerror = () => no(new Error("Yuklash uzilib qoldi. Internetni tekshirib, qayta urinib ko'ring."));
  x.send(file);
});

export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Yutuq uchun rangli barg va hujayralar yog'ilishi. */
export function confetti(n = 46) {
  if (calm()) return;
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(box);
  const colors = ['#ffc940', '#ff6b6b', '#55c795', '#4aa8f0', '#ff8fb4', '#fff'];
  for (let i = 0; i < n; i++) {
    const s = 9 + Math.random() * 13, dx = (Math.random() - .5) * innerWidth * .95, up = -innerHeight * (.35 + Math.random() * .5);
    const p = h('i', { style: { width: s + 'px', height: s + 'px', background: colors[i % 6], 'border-radius': i % 3 ? '0 100% 0 100%' : '50%' } });
    box.append(p);
    p.animate([{ transform: 'translate(0,0) scale(.3)' }, { transform: `translate(${dx * .7}px,${up}px) rotate(${Math.random() * 360}deg)`, offset: .35, easing: 'ease-in' },
      { transform: `translate(${dx}px,${innerHeight * .3}px) rotate(${Math.random() * 1080 - 540}deg)` }], { duration: 1900 + Math.random() * 1300, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 3400);
}

/** Sonni noldan sanab chiqaradi. */
export function countUp(el, to) {
  el.textContent = String(to);
  if (calm()) return el;
  const t0 = performance.now(), step = t => {
    const k = Math.min(1, Math.max(0, (t - t0) / 1000));
    el.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return el;
}
