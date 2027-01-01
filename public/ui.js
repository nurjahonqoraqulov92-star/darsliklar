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

/** Element ichini almashtiradi. h() kabi shartli (false) va ichma-ich ro'yxatlarni tushunadi. */
export const fill = (el, ...kids) => { el.replaceChildren(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return el; };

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

// ---------- Kutish belgisi ----------
/** Har bir tugmaning ishi kamida shuncha davom etadi (ms). Server uzoqroq ishlasa, ustiga vaqt qo'shilmaydi. */
const PACE = [
  [/^\/api\/chek\/upload\b/, 5000], [/^\/api\/register$/, 2000],
  [/^\/api\/support\/requests\b/, 800], // ariza tasdiqlash suhbat emas, boshqa tugmalardek kutadi
  [/^\/api\/login$/, 1000], // parol to'g'ri bo'lsa, kirish sahifasining o'zi 3 soniyagacha kutadi
  [/^\/api\/(pay\/order|password|security|admin\/(payments|cheks))\b/, 1500],
  [/^\/api\/(lessons\/\d+\/quiz|tests\/\d+\/submit)$/, 1200],
  [/^\/api\/(chat|support|game|sert|tests\/\d+)\b|\/upload\b/, 0], // suhbat, o'yin va vaqti ketayotgan imtihon kutdirmaydi
];
export const paceOf = (method, url) => method === 'GET' ? 0 : PACE.find(([re]) => re.test(url))?.[1] ?? 800;
/** rest(ms): boshlanganidan beri ms o'tguncha kutadi. */
const pace = () => { const t0 = performance.now(); return ms => new Promise(r => setTimeout(r, Math.max(0, ms - (performance.now() - t0)))); };

/** Kartochka ustida aylanadigan belgi. Ichidagisi joyida qoladi, off() chaqirilganda qaytib chiqadi. */
export function cover(box, title, note) {
  const rest = pace(), head = h('strong'), text = h('p', { class: 'muted' }), el = h('div', { class: 'wait', role: 'status' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), head, text);
  const say = (t, n = '') => { head.textContent = t; text.textContent = n; };
  box.classList.add('loading'); box.append(el); say(title, note);
  for (const x of [text, el.firstChild]) x.scrollIntoView({ block: 'nearest' }); // baland oynada belgi ekrandan tashqarida qolmasin
  return { say, rest, off: () => { box.classList.remove('loading'); el.remove(); } };
}
/** Tugmani o'chirib turadi, ish cho'zilsa yozuvi o'rnida belgi aylanadi. Qaytgan funksiya asliga qaytaradi. */
function hold(btn) {
  btn.disabled = true; const t = setTimeout(() => btn.setAttribute('aria-busy', 'true'), 150);
  return () => { clearTimeout(t); btn.removeAttribute('aria-busy'); btn.disabled = false; };
}

export async function api(method, url, body) {
  const ms = paceOf(method, url), rest = pace(), late = async n => { if (n) await rest(n); };
  let r;
  const raw = body instanceof Blob;
  try {
    r = await fetch(url, { method, headers: { 'X-Biologiya': '1', ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) },
      body: raw ? body : body ? JSON.stringify(body) : undefined });
  } catch { await late(Math.min(ms, 1000)); throw new Error("Internet bilan aloqa yo'q. Qayta urinib ko'ring."); }
  const j = await r.json().catch(() => ({}));
  await late(r.ok ? ms : Math.min(ms, 1000));
  if (!r.ok) {
    if (r.status === 401 && url !== '/api/login') dispatchEvent(new Event('signed-out'));
    if (r.status === 423) dispatchEvent(new Event('locked'));
    throw Object.assign(new Error(j.error ?? 'Xato yuz berdi'), { status: r.status });
  }
  return j;
}

let timer, bar;
export function toast(msg, isError = false) {
  const t = bar ??= document.getElementById('toast');
  const place = document.querySelector('dialog[open]') ?? document.body; if (t.parentNode !== place) place.append(t); // ochiq oyna ustida ham ko'rinsin
  t.textContent = msg; t.className = 'show' + (isError ? ' err' : '');
  clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, isError ? 6000 : 3000);
}

/** Tugma bosilganda ish tugaguncha uni o'chirib turadi, kutish belgisini va xatoni ko'rsatadi. */
export const act = fn => async e => {
  const b = e.currentTarget; e.preventDefault?.();
  const btn = b.tagName === 'FORM' ? b.querySelector('[type=submit]') : b;
  if (btn.disabled) return;
  const free = hold(btn);
  try { await fn(e); } catch (err) { toast(err.message, true); } finally { free(); }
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
    const free = hold(e.currentTarget.querySelector('[type=submit]'));
    try { await api('POST', '/api/password', { current: cur.value, next: next.value }); cur.value = next.value = again.value = ''; toast('Parol yangilandi'); }
    catch (x) { err.textContent = x.message; } finally { free(); }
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

export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('calm');

// ---------- Umumiy qismlar ----------
export const field = (t, el, note) => h('label', { class: 'field' }, h('span', {}, t), el, note && h('small', { class: 'muted' }, note));
export const input = (props, value = '') => h('input', { ...props, value: value ?? '' });
export const area = (props, value = '') => h('textarea', { rows: 3, ...props, value: value ?? '' });
export const check = (t, on, props = {}) => { const el = h('input', { type: 'checkbox', ...props }); el.checked = !!on; return { el, row: h('label', { class: 'check' }, el, h('span', {}, t)) }; };
export const select = (rows, value, props = {}) => { const s = h('select', props, rows.map(([v, t]) => h('option', { value: String(v) }, t))); if (value !== undefined && value !== null) s.value = String(value); return s; };
export const fact = (n, t, cls = '') => h('div', { class: cls }, h('b', {}, String(n)), h('span', {}, t));
export const tag = (t, tone = '') => h('span', { class: 'score ' + tone }, t);

/** Oyna. Ichidagi ish tugagach close() chaqiriladi, boshqa sahifaga o'tilsa o'zi yopiladi. */
export function dialog(title, ...kids) {
  const box = h('dialog', { class: 'ended pop', 'aria-label': title }, h('div', { class: 'pop-head' }, h('h2', { tabindex: -1, autofocus: true }, title), h('button', { type: 'button', class: 'quiet', 'aria-label': 'Yopish', onclick: () => box.close() }, '✕')), ...kids);
  const gone = () => box.close();
  box.addEventListener('close', () => { removeEventListener('hashchange', gone); if (bar && box.contains(bar)) document.body.append(bar); box.remove(); });
  addEventListener('hashchange', gone); document.body.append(box); box.showModal();
  // Sichqonchali qurilmada darrov yozsa bo'ladi; telefonda klaviatura o'zi chiqib, oynani yopib qo'ymasin
  if (matchMedia('(hover:hover)').matches) box.querySelector('form :is(input:not([hidden],[type=checkbox]),select,textarea)')?.focus();
  return { box, close: gone, set: (...x) => { [...box.children].slice(1).forEach(k => k !== bar && k.remove()); box.append(...x.flat(9).filter(Boolean)); } };
}
/** Saqlanmagan ish bo'lsa, sahifadan chiqishdan oldin so'raydi. */
export function guard(box, dirty) {
  const off = () => { removeEventListener('beforeunload', leave); document.removeEventListener('click', link, true); };
  const leave = e => { if (!box.isConnected) off(); else if (dirty()) e.preventDefault(); };
  const link = e => { if (!box.isConnected) return off(); const a = e.target.closest?.('a[href^="#"]'); if (a && dirty() && !confirm("O'zgarishlar saqlanmagan. Saqlamasdan chiqasizmi?")) { e.preventDefault(); e.stopPropagation(); } };
  addEventListener('beforeunload', leave); document.addEventListener('click', link, true);
}
export async function copy(text, done = 'Nusxa olindi') { try { await navigator.clipboard.writeText(text); } catch { throw new Error("Nusxa olinmadi. Matnni belgilab, o'zingiz nusxa oling."); } toast(done); }
export function download(name, text, type = 'text/csv;charset=utf-8') { const u = URL.createObjectURL(new Blob([text], { type })), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }

// ---------- Sana va pul ----------
const WEEK = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const money = n => (n < 0 ? '−' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + "\u00a0so'm";
export const dayName = d => `${+d.slice(8)}-${MONTHS[+d.slice(5, 7) - 1]}`;
export const weekName = d => WEEK[(new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7];
export const monthName = m => { const t = MONTHS[+m.slice(5) - 1]; return `${t[0].toUpperCase() + t.slice(1)} ${m.slice(0, 4)}`; };
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const addMonths = (m, n) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
export const moment = t => new Date(t).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
export const localTime = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60e3); return d.toISOString().slice(0, 16); };
export const CAME = { keldi: ['Keldi', 'good', '+'], kech: ['Kechikdi', 'mid', 'K'], sababli: ['Sababli', 'done', 'S'], yoq: ['Kelmadi', 'low', '–'] };
export const PAY = { naqd: 'Naqd', karta: 'Karta', click: 'Click', payme: 'Payme', bank: 'Bank' };
/** Balans: musbat bo'lsa oldindan to'langan, manfiy bo'lsa qarz. */
export const balanceTag = b => b < 0 ? tag('Qarz: ' + money(-b), 'low') : b > 0 ? tag('Oldindan: ' + money(b), 'good') : tag("Qarzi yo'q", 'done');
/** Shu oyning oyligi: "Fevral: to'lov qilingan". Oylik hisoblanmagan o'quvchida (dars soniga to'laydigan, bepul) belgi yo'q. */
export const payTag = p => p?.state ? tag(monthName(p.month).split(' ')[0] + ': ' + (p.state === 'tolangan' ? "to'lov qilingan" : p.state === 'qisman' ? money(p.left) + ' qoldi' : "to'lanmagan"), { tolangan: 'good', qisman: 'mid', tolanmagan: 'low' }[p.state]) : null;
/** Ustoz ko'radigan to'liq holat: oylik, qulf, muhlat va umumiy qarz. */
export const payTags = (p, balance) => [payTag(p), p?.locked && tag('Sayt yopiq', 'low'), p?.grace && p.left > 0 && tag(`Muhlat: ${dayName(p.grace)}gacha`, 'mid'), (balance || !p?.state) && balanceTag(balance)];

// ---------- Vazifa fayllari ----------
/** Telefondagi surat 5–10 MB bo'ladi: yuborishdan oldin kichraytiramiz. */
export async function shrink(file) {
  let b; try { b = await createImageBitmap(file); } catch { throw new Error(`${file.name}: bu rasm ochilmadi. JPG, PNG yoki PDF tanlang.`); }
  const k = Math.min(1, 2000 / Math.max(b.width, b.height)); if (k === 1 && file.size < 1.5e6 && /jpeg|png|webp/.test(file.type)) return file;
  const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Rasm tayyorlanmadi')), 'image/jpeg', .85));
}
export const fileList = (files, drop) => files.length ? h('div', { class: 'files' }, files.map((u, i) => h('div', { class: 'file' }, h('a', { href: u, target: '_blank', rel: 'noopener' }, u.endsWith('.pdf') ? h('span', { class: 'pdf-mark' }, 'PDF') : h('img', { src: u, alt: `${i + 1}-fayl`, loading: 'lazy' })),
  drop && h('button', { type: 'button', class: 'quiet danger', 'aria-label': `${i + 1}-faylni olib tashlash`, onclick: () => drop(i) }, 'Olib tashlash')))) : null;
/** Fayl biriktirish: rasm yoki PDF, 10 tagacha. files ro'yxati o'zi yangilanadi. */
export function attach(files, changed = () => {}) {
  const list = h('div'), draw = () => list.replaceChildren(fileList(files, i => { files.splice(i, 1); changed(); draw(); }) ?? '');
  const inp = h('input', { type: 'file', accept: 'image/*,application/pdf,.pdf', multiple: true, hidden: true }), btn = h('button', { type: 'button', class: 'btn', onclick: () => inp.click() }, "+ Rasm yoki PDF qo'shish");
  inp.onchange = async () => {
    const all = [...inp.files]; inp.value = ''; btn.disabled = true;
    try { for (const f of all) { if (files.length >= 10) throw new Error("10 tadan ko'p fayl qo'shib bo'lmaydi"); btn.textContent = 'Yuklanmoqda…'; const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name); files.push((await api('POST', '/api/homework/upload' + (pdf ? '?kind=pdf' : ''), pdf ? f : await shrink(f))).url); changed(); draw(); } }
    catch (e) { toast(e.message, true); } finally { btn.disabled = false; btn.textContent = "+ Rasm yoki PDF qo'shish"; }
  };
  draw(); return h('div', { class: 'attach' }, list, btn, inp);
}

/** Yutuq uchun rangli barg va hujayralar yog'ilishi. */
export function confetti(n = 46) {
  if (calm()) return;
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(box);
  const colors = ['#ffc940', '#ff6b6b', '#55c795', '#4aa8f0', '#ff8fb4', '#fff'], cold = document.body.classList.contains('winter');
  for (let i = 0; i < n; i++) {
    const flake = cold && i % 2 === 0, s = (flake ? 16 : 9) + Math.random() * 13, dx = (Math.random() - .5) * innerWidth * .95, up = -innerHeight * (.35 + Math.random() * .5);
    const p = h('i', flake ? { class: 'flake', style: { width: s + 'px', height: s + 'px', background: ['#4aa8f0', '#8cc8f2', '#2f7fc4'][i % 3] } }
      : { style: { width: s + 'px', height: s + 'px', background: colors[i % 6], 'border-radius': i % 3 ? '0 100% 0 100%' : '50%' } });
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
