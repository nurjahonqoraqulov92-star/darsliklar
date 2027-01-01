// Testlar: o'quvchining javob varaqasi va tahlili, ustozning test tuzish va natijalar sahifalari.
import { h, api, toast, act, confetti, countUp } from './ui.js';
import { avatar } from './profile.js';

const LET = 'ABCDEF', MAX_PAGES = 60;
const shown = (q, a) => a === undefined || a === null || a === '' ? '–' : q.t === 'y' ? LET[a] : a;
const keyOf = q => q.t === 'y' ? LET[q.key] : q.keys.join(' yoki ');
const hm = t => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const day = t => { const d = new Date(t).toDateString(), k = n => new Date(Date.now() + n * 864e5).toDateString(); return d === k(0) ? 'bugun' : d === k(1) ? 'ertaga' : d === k(-1) ? 'kecha' : new Date(t).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }); };
const span = t => new Date(t.starts).toDateString() === new Date(t.ends).toDateString() ? `${day(t.starts)}, ${hm(t.starts)}–${hm(t.ends)}` : `${day(t.starts)} ${hm(t.starts)} dan ${day(t.ends)} ${hm(t.ends)} gacha`;
const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), p = n => String(n).padStart(2, '0'); return s >= 86400 ? `${Math.floor(s / 86400)} kun ${Math.floor(s % 86400 / 3600)} soat` : s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`; };
const tone = r => { const p = r.right / r.total; return p >= .8 ? 'good' : p >= .5 ? 'mid' : 'low'; };

// ---------- Menyudagi raqam, tugash xabari, javoblarni yetkazish ----------
let owner = null, count = 0, seen = new Map(), soon = null; const told = new Set(), savers = new Map();
export const testBadge = () => h('span', { class: 'tcount', title: 'Ochiq testlar', hidden: !count }, String(count));
const setBadge = n => { count = n; for (const b of document.querySelectorAll('.tcount')) { b.textContent = n; b.hidden = !n; } };

/** Foydalanuvchi almashganda oldingisining navbati to'xtaydi: javoblar birovning nomidan ketmasin. */
export function syncTests(me) {
  const id = me?.role === 'student' ? me.id : null; if (id === owner) return;
  owner = id; count = 0; seen = new Map(); told.clear(); clearTimeout(soon);
  for (const s of savers.values()) s.stop(); savers.clear();
}

const stored = (uid, id) => { try { return JSON.parse(localStorage.getItem(`test:${uid}:${id}`)) ?? {}; } catch { return {}; } };
/** Javob avval shu qurilmaga yoziladi, keyin serverga boradi. Internet uzilsa, ulanguncha qayta uriniladi. */
function saver(id) {
  if (savers.has(id)) return savers.get(id);
  const uid = owner, name = `test:${uid}:${id}`, pending = stored(uid, id); let busy = null, timer = null, stopped = false, delay = null;
  const keep = () => { try { if (Object.keys(pending).length) localStorage.setItem(name, JSON.stringify(pending)); else localStorage.removeItem(name); } catch { /* xotira yopiq bo'lsa, faqat serverga yoziladi */ } };
  const s = {
    pending, onstate: () => {}, onclosed: () => {},
    put(n, v, wait = 0) { pending[n] = v; keep(); s.onstate('wait'); clearTimeout(delay); delay = setTimeout(s.flush, wait); },
    flush: () => busy ??= (async () => {
      await null; clearTimeout(timer); clearTimeout(delay);
      try {
        for (let n; !stopped && (n = Object.keys(pending)[0]);) {
          const v = pending[n]; s.onstate('wait');
          try { await api('PUT', '/api/tests/' + id, { n: Number(n), answer: v }); }
          catch (e) {
            if (stopped) return false;
            if (e.status === 409 || e.status === 404) { for (const k in pending) delete pending[k]; keep(); s.onclosed(e); return false; }
            if (e.status === 400) toast(e.message, true);
            else { s.onstate('off'); timer = setTimeout(s.flush, 3000); return false; }
          }
          if (pending[n] === v) delete pending[n]; keep();
        }
        s.onstate('ok'); return !stopped;
      } finally { busy = null; }
    })(),
    stop() { stopped = true; clearTimeout(timer); clearTimeout(delay); },
  };
  savers.set(id, s); return s;
}

async function tell(id) {
  if (told.has(id)) return; told.add(id);
  const v = await api('GET', '/api/tests/' + id).catch(() => null);
  if (v?.state !== 'tugagan') { told.delete(id); return; }
  const box = h('dialog', { class: 'ended', 'aria-label': 'Vaqt tugadi' }, h('h2', {}, 'Vaqt tugadi'), h('p', {}, `«${v.title}» testining javoblari endi qabul qilinmaydi.`),
    v.result && h('p', {}, `Jarvis tekshirdi: ${v.result.total} tadan `, h('strong', {}, `${v.result.right} ta to'g'ri`), '.'),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', onclick: () => { box.close(); location.hash = '#/testlar/' + id; } }, "Xatolarimni ko'rish"), h('button', { type: 'button', onclick: () => box.close() }, 'Yopish')));
  box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
}

/** Har 30 soniyada va test tugaydigan paytda chaqiriladi. */
export async function watchTests() {
  const me = owner; if (!me) return;
  const { now, open } = await api('GET', '/api/tests/open'); if (me !== owner) return;
  setBadge(open.filter(t => !t.submitted).length);
  for (const t of open) if (t.started && !t.submitted && Object.keys(stored(me, t.id)).length) saver(t.id).flush();
  const gone = [...seen.values()].filter(t => t.started && !open.some(o => o.id === t.id));
  seen = new Map(open.map(t => [t.id, t]));
  const next = Math.min(...open.filter(t => t.started).map(t => t.ends - now)); clearTimeout(soon);
  if (next < 35e3) soon = setTimeout(() => watchTests().catch(() => {}), next + 250);
  for (const t of gone) await tell(t.id);
}

// ---------- PDF oynasi ----------
/** Sahifalar rasm bo'lib ketma-ket turadi: har qanday telefonda ochiladi. */
function viewer(pages) {
  const sheets = pages.map((p, i) => h('img', { src: p.src, alt: `${i + 1}-sahifa`, width: p.w, height: p.h, loading: i ? 'lazy' : 'eager', onerror: e => { const im = e.target; setTimeout(() => { if (im.isConnected) im.src = p.src; }, 3000); } }));
  const strip = h('div', { class: 'strip' }, sheets), win = h('div', { class: 'win', tabindex: '0', 'aria-label': 'Test sahifalari' }, strip);
  const zooms = [.6, .8, 1, 1.25, 1.5, 2, 2.5, 3]; let z = 2;
  const pct = h('span', {}, '100%'), num = h('span', {}, `1 / ${pages.length}`);
  const at = () => { const y = win.scrollTop + win.clientHeight / 3; let k = 0; sheets.forEach((s, i) => { if (s.offsetTop <= y) k = i; }); return k; };
  const zoom = d => {
    const k = Math.min(zooms.length - 1, Math.max(0, z + d)); if (k === z) return;
    const fx = (win.scrollLeft + win.clientWidth / 2) / win.scrollWidth, fy = (win.scrollTop + win.clientHeight / 2) / win.scrollHeight;
    z = k; strip.style.setProperty('--z', zooms[z]); pct.textContent = Math.round(zooms[z] * 100) + '%';
    win.scrollLeft = fx * win.scrollWidth - win.clientWidth / 2; win.scrollTop = fy * win.scrollHeight - win.clientHeight / 2;
  };
  const jump = d => { win.scrollTop = sheets[Math.min(pages.length - 1, Math.max(0, at() + d))].offsetTop; };
  win.addEventListener('scroll', () => { num.textContent = `${at() + 1} / ${pages.length}`; }, { passive: true });
  const b = (t, label, fn) => h('button', { type: 'button', 'aria-label': label, onclick: fn }, t);
  return h('div', { class: 'pdf' }, win, h('div', { class: 'pdf-bar' }, b('−', 'Kichraytirish', () => zoom(-1)), pct, b('+', 'Kattalashtirish', () => zoom(1)),
    pages.length > 1 && [h('i'), b('↑', 'Oldingi sahifa', () => jump(-1)), num, b('↓', 'Keyingi sahifa', () => jump(1))]));
}

// ---------- O'quvchi ----------
export async function testsPage(ctx, id) {
  const at = location.hash, { setCleanup } = ctx, data = await api('GET', '/api/tests' + (id ? '/' + id : '')); if (location.hash !== at) return;
  const now = (skew => () => Date.now() + skew)(data.now - Date.now());
  const every = fn => { fn(); const t = setInterval(fn, 500); setCleanup(() => clearInterval(t)); };
  if (!id) return list(ctx, data.tests, now, every);
  const { main, hero, route } = ctx, v = data, back = h('a', { class: 'back', href: '#/testlar' }, '← Testlar');
  if (v.state === 'tugagan') return review(ctx, v, back);
  if (v.started && !v.submitted) return work(ctx, v, now);
  const clock = h('strong', { class: 'wait-clock' }), wait = v.state === 'kutilmoqda', until = wait ? v.starts : v.ends; let fired = false;
  const facts = h('p', {}, `${v.count} ta savol. Vaqti: ${span(v)}.`);
  main.replaceChildren(hero(10, 10, back, h('h1', {}, v.title), facts,
    v.submitted ? [h('p', { class: 'lead' }, `Javoblaringiz qabul qilindi: ${v.count} tadan ${v.answered} tasi belgilangan.`), h('p', {}, `Natija va xatolar soat ${hm(v.ends)} dan keyin ochiladi. Qolgan vaqt: `, clock)]
      : wait ? h('p', {}, 'Boshlanishiga: ', clock)
      : [h('p', {}, 'Qolgan vaqt: ', clock), h('div', { class: 'row' }, h('button', { class: 'primary', onclick: act(async () => { await api('POST', `/api/tests/${v.id}/start`, {}); route(); }) }, 'Testni boshlash'))]),
  v.submitted ? h('section', { class: 'panel' }, h('h2', {}, 'Siz belgilagan javoblar'), h('div', { class: 'marks' }, v.questions.map((q, i) => h('span', {}, h('b', {}, i + 1), shown(q, v.answers[i + 1])))))
    : h('section', { class: 'panel rules' }, h('h2', {}, 'Qoidalar'), h('ul', {}, h('li', {}, "Javobni «Topshirish»ni bosguningizcha o'zgartirishingiz mumkin. Topshirgach, qayta ishlab bo'lmaydi."), h('li', {}, 'Har bir javob darrov saqlanadi.'),
      h('li', {}, `Soat ${hm(v.ends)} da javoblar qabul qilinmay qo'yadi. Topshirmagan bo'lsangiz ham, belgilaganlaringiz hisoblanadi.`), h('li', {}, 'Xatolar va to\'g\'ri javoblar vaqt tugagach ochiladi.'))));
  every(() => { const ms = until - now(); clock.textContent = left(ms); if (ms <= -300 && !fired) { fired = true; route(); } });
}

function list({ main, hero, route }, tests, now, every) {
  const block = (state, title, line) => { const own = tests.filter(t => t.state === state); if (state !== 'tugagan') own.reverse(); return own.length > 0 && h('section', {}, h('h2', {}, title), h('div', { class: 'cards' }, own.map((t, i) => h('a', { class: 'card test ' + (state === 'ochiq' && !t.submitted ? 'live' : ''), href: '#/testlar/' + t.id, style: { '--i': i } },
    h('h3', {}, t.title), h('p', {}, `${t.count} ta savol, ${span(t)}`), line(t))))); };
  const soonest = Math.min(...tests.flatMap(t => [t.starts, t.ends]).filter(x => x > now())); let fired = false;
  const clocks = new Map(), clock = (t, to) => { const el = h('b', {}); clocks.set(el, to); return el; };
  main.replaceChildren(hero(10, 10, null, h('h1', {}, 'Testlar'), h('p', {}, 'Ustoz tayyorlagan testlar. Har biri faqat belgilangan vaqtda ochiladi va bir marta ishlanadi.')),
    ...(tests.length ? [block('ochiq', 'Hozir ochiq', t => h('span', { class: 'score ' + (t.submitted ? 'good' : 'mid') }, t.submitted ? 'Topshirildi' : [t.started ? `${t.answered} / ${t.count} belgilandi. Qoldi: ` : 'Boshlanmagan. Qoldi: ', clock(t, t.ends)])),
      block('kutilmoqda', 'Kutilmoqda', t => h('span', { class: 'muted' }, 'Boshlanishiga: ', clock(t, t.starts))),
      block('tugagan', 'Tugagan', t => t.result ? h('span', { class: 'score ' + tone(t.result) }, `${t.result.total} tadan ${t.result.right} ta to'g'ri`) : h('span', { class: 'muted' }, 'Qatnashmagansiz'))].filter(Boolean)
      : [h('p', { class: 'empty' }, "Ustoz hali test qo'ymagan.")]));
  every(() => { for (const [el, to] of clocks) el.textContent = left(to - now()); if (soonest <= now() - 300 && !fired) { fired = true; route(); } });
}

function work({ main, me, route, setCleanup }, v, now) {
  const s = saver(v.id), answers = { ...v.answers }; let ends = v.ends, over = false;
  for (const [n, a] of Object.entries(s.pending)) if (a === null) delete answers[n]; else answers[n] = a;
  const clock = h('strong', { class: 'clock' }), state = h('small', { 'aria-live': 'polite' }), num = h('b', {});
  const marked = () => { num.textContent = `Javoblar: ${Object.keys(answers).length} / ${v.count}`; };
  const set = (n, a, wait) => { if (a === null || a === '') { delete answers[n]; a = null; } else answers[n] = a; s.put(n, a, wait); marked(); };
  const rows = v.questions.map((q, i) => {
    const n = i + 1;
    if (q.t === 'o') return h('label', { class: 'ans open' }, h('b', {}, n), h('input', { value: answers[n] ?? '', maxlength: 200, placeholder: 'Javobni yozing', 'aria-label': `${n}-savol javobi`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      oninput: e => set(n, e.target.value.trim(), 700), onblur: () => { if (n in s.pending) s.flush(); } }));
    const bs = Array.from({ length: q.n }, (_, k) => h('button', { type: 'button', 'aria-pressed': String(answers[n] === k), 'aria-label': `${n}-savol: ${LET[k]}`, onclick: () => { set(n, answers[n] === k ? null : k); bs.forEach((b, j) => b.setAttribute('aria-pressed', String(answers[n] === j))); } }, LET[k]));
    return h('div', { class: 'ans', role: 'group', 'aria-label': `${n}-savol` }, h('b', {}, n), bs);
  });
  const finish = async () => { if (over) return; over = true; await watchTests().catch(() => {}); route(); };
  s.onstate = k => { state.textContent = { ok: 'Saqlandi', wait: 'Saqlanmoqda…', off: "Internet yo'q. Javoblar shu qurilmada turibdi, ulanganda yuboriladi." }[k]; state.className = k; };
  s.onclosed = e => { toast(e.message, true); finish(); };
  const submit = h('button', { type: 'button', class: 'primary', onclick: act(async () => {
    const no = v.count - Object.keys(answers).length;
    if (!confirm((no ? `${no} ta savolga javob belgilanmagan. ` : '') + "Javoblar topshirilsinmi? Keyin o'zgartirib bo'lmaydi.")) return;
    if (!await s.flush()) { if (over) return; throw new Error("Javoblar hali serverga bormadi. Internetni tekshirib, qayta bosing."); }
    await api('POST', `/api/tests/${v.id}/submit`, {}); toast('Javoblaringiz qabul qilindi'); watchTests().catch(() => {}); route();
  }) }, 'Topshirish');
  const top = h('button', { type: 'button', class: 'sheet-top', 'aria-expanded': 'true', onclick: () => { const shut = box.classList.toggle('shut'); top.setAttribute('aria-expanded', String(!shut)); } }, num, state);
  const box = h('div', { class: 'work' }, h('header', {}, h('a', { class: 'btn', href: '#/testlar', 'aria-label': 'Testdan chiqish. Javoblar saqlanadi' }, '×'), h('h1', {}, v.title), clock, submit), viewer(v.pages), h('section', { class: 'sheet', 'aria-label': 'Javoblar varaqasi' }, top, h('div', { class: 'answers' }, rows)));
  main.replaceChildren(box); document.body.classList.add('locked', 'testing'); marked(); s.onstate('ok'); if (Object.keys(s.pending).length) s.flush();
  let last = 0;
  const tick = () => {
    const ms = ends - now(); clock.textContent = left(ms); clock.classList.toggle('low-time', ms < 5 * 60e3);
    if (ms < 2500 && Object.keys(s.pending).length) s.flush();
    if (ms <= -300) return void finish();
    // Ustoz vaqtni o'zgartirgan yoki testni tugatgan bo'lishi mumkin
    if (Date.now() - last > 10e3) { last = Date.now(); watchTests().then(() => { const t = seen.get(v.id); if (!box.isConnected) return; if (!t || t.submitted) finish(); else ends = t.ends; }).catch(() => {}); }
  };
  const iv = setInterval(tick, 500); tick();
  setCleanup(() => { clearInterval(iv); s.onstate = s.onclosed = () => {}; if (Object.keys(s.pending).length) s.flush(); document.body.classList.remove('locked', 'testing'); });
}

/** Bitta savol natijasi: ikkala tomonda ham bir xil. */
const verdict = (q, i, a) => { const none = shown(q, a) === '–', ok = q.ok; return h('li', { class: ok ? 'yes' : 'nope' }, h('b', {}, i + 1), h('span', {}, shown(q, a)), !ok && h('span', { class: 'fix' }, "to'g'risi: ", h('strong', {}, keyOf(q))), h('small', {}, ok ? "to'g'ri" : none ? 'javobsiz' : 'xato')); };
function review({ main, hero }, v, back) {
  const r = v.result, ul = h('ol', { class: 'verdicts' }, v.questions.map((q, i) => verdict(q, i, v.answers[i + 1])));
  const only = h('input', { type: 'checkbox', onchange: () => ul.classList.toggle('only-wrong', only.checked) });
  main.replaceChildren(hero(10, 10, back, h('h1', {}, v.title), r ? [h('p', { class: 'lead' }, countUp(h('strong', {}), r.right), ` / ${r.total} ta to'g'ri, ${Math.round(100 * r.right / r.total)}%`),
    h('p', {}, r.wrong.length ? `Xato savollar: ${r.wrong.join(', ')}.` : r.empty.length ? "Belgilaganlaringizda xato yo'q." : "Hammasi to'g'ri, barakalla!", r.empty.length ? ` Javobsiz: ${r.empty.join(', ')}.` : '')] : h('p', {}, "Siz bu testda qatnashmagansiz. Savollar va to'g'ri javoblar bilan tanishishingiz mumkin.")),
  h('div', { class: 'after' }, viewer(v.pages), h('section', {}, h('h2', {}, 'Tahlil'), r && r.right < r.total && h('label', { class: 'check' }, only, ' Faqat xatolar'), ul)));
  if (r && r.right / r.total >= .8) confetti();
}

// ---------- Ustoz: ro'yxat va natijalar ----------
const STATES = { yoq: ['Qatnashmadi', ''], ishlayapti: ['Ishlayapti', 'mid'], topshirdi: ['Topshirdi', 'good'], vaqt: ['Vaqti tugadi', 'mid'] };
const testState = t => h('span', { class: 'score ' + { ochiq: 'good', kutilmoqda: 'mid', tugagan: 'done' }[t.state] }, { ochiq: 'Hozir ochiq', kutilmoqda: 'Kutilmoqda', tugagan: 'Tugagan' }[t.state]);
const poll = (box, el, fn) => { const iv = setInterval(() => { if (!el.isConnected) clearInterval(iv); else if (!document.hidden) fn().catch(() => {}); }, 8000); };

export async function testsAdmin(box, id) {
  if (id) return results(box, id);
  const { tests } = await api('GET', '/api/admin/tests');
  box.replaceChildren(h('a', { href: '#/ustoz/test/yangi', class: 'btn primary' }, "Yangi test qo'yish"), tests.length ? h('ul', { class: 'rows tests' }, tests.map(t => h('li', {}, testState(t),
    h('div', { class: 'grow' }, h('a', { href: '#/ustoz/testlar/' + t.id }, h('strong', {}, t.title)), h('small', { class: 'muted' }, `${t.count} ta savol, ${span(t)}. ${t.classes.length ? t.classes.join(', ') : "Hamma o'quvchilar"}`)),
    h('span', {}, `${t.took} / ${t.invited} qatnashdi`), h('a', { href: '#/ustoz/testlar/' + t.id }, 'Natijalar'), h('a', { href: '#/ustoz/test/' + t.id }, 'Tahrirlash'))))
    : h('p', { class: 'empty' }, "Hali test qo'yilmagan. PDF fayl, kalit va vaqtni kiritsangiz, javoblarni sayt o'zi tekshiradi."));
}

async function results(box, id) {
  const root = h('div', { class: 'results' }), opened = new Set(); let was = '';
  box.replaceChildren(root);
  async function draw(force) {
    const t = await api('GET', '/api/admin/tests/' + id), key = JSON.stringify([t.people, t.state, t.ends, t.questions]); if (key === was && !force) return; was = key;
    const took = t.people.filter(p => p.result), avg = took.length ? Math.round(took.reduce((a, p) => a + 100 * p.result.right / p.result.total, 0) / took.length) + '%' : '–';
    const miss = t.questions.map((q, i) => ({ n: i + 1, k: took.filter(p => p.result.wrong.includes(i + 1) || (t.state === 'tugagan' && p.result.empty.includes(i + 1))).length })).filter(x => x.k).sort((a, b) => b.k - a.k).slice(0, 8);
    const big = (n, s) => h('div', {}, h('b', {}, n), h('span', {}, s));
    const row = p => {
      const more = h('tr', { class: 'more', hidden: !opened.has(p.id) }, h('td', { colspan: 5 }, p.result && h('ol', { class: 'verdicts' }, t.questions.map((q, i) => verdict({ ...q, ok: !p.result.wrong.includes(i + 1) && !p.result.empty.includes(i + 1) }, i, p.answers[i + 1])))));
      const btn = p.result && h('button', { type: 'button', class: 'quiet', 'aria-expanded': String(opened.has(p.id)), onclick: () => { more.hidden = !more.hidden; btn.setAttribute('aria-expanded', String(!more.hidden)); if (more.hidden) opened.delete(p.id); else opened.add(p.id); } }, 'Javoblari');
      const [text, cls] = p.state === 'yoq' && t.state !== 'tugagan' ? ['Hali kirmagan', ''] : STATES[p.state];
      return [h('tr', { 'data-user': p.id }, h('td', {}, h('a', { class: 'by', href: '#/ustoz/oquvchi/' + p.id }, avatar(p), h('span', {}, h('strong', {}, p.name), h('small', {}, p.class)))), h('td', {}, h('span', { class: 'score ' + cls }, text), p.submitted && h('small', { class: 'muted' }, ' ' + hm(p.submitted))),
        h('td', {}, p.result ? h('span', { class: 'score ' + tone(p.result) }, `${p.result.right} / ${p.result.total}`) : '–'), h('td', { class: 'wrongs' }, p.result ? [h('span', { class: 'only-tel' }, 'Xato: '), p.result.wrong.join(', ') || "yo'q", p.result.empty.length > 0 && h('small', { class: 'muted' }, ` javobsiz: ${p.result.empty.length} ta`)] : ''), h('td', {}, btn)), more];
    };
    const sorted = [...t.people].sort((a, b) => !a.result - !b.result || (b.result?.right ?? 0) - (a.result?.right ?? 0));
    root.replaceChildren(h('a', { class: 'back', href: '#/ustoz/testlar' }, '← Barcha testlar'), h('div', { class: 'row' }, h('h2', { class: 'grow' }, t.title), testState(t)),
      h('p', { class: 'muted' }, `${span(t)}. ${t.classes.length ? t.classes.join(', ') : "Hamma o'quvchilar"}.`, t.state === 'ochiq' && " Jadval o'zi yangilanib turadi."),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/ustoz/test/' + id }, { kutilmoqda: 'Tahrirlash', ochiq: 'Kalit va vaqtni tahrirlash', tugagan: 'Kalitni tahrirlash' }[t.state]),
        t.state === 'ochiq' && h('button', { onclick: act(async () => { if (!confirm("Test hozir tugatilsinmi? O'quvchilar boshqa javob yubora olmaydi, natija va to'g'ri javoblar ularga ochiladi.")) return; await api('POST', `/api/admin/tests/${id}/finish`, {}); toast('Test tugatildi'); await draw(true); }) }, 'Hozir tugatish'),
        h('button', { class: 'danger', onclick: act(async () => { if (!confirm(`"${t.title}" testi va uning barcha javoblari o'chirilsinmi? Qaytarib bo'lmaydi.`)) return; await api('DELETE', '/api/admin/tests/' + id); toast("Test o'chirildi"); location.hash = '#/ustoz/testlar'; }) }, "O'chirish")),
      h('section', { class: 'facts' }, big(`${took.length} / ${t.people.length}`, 'qatnashdi'), big(String(t.people.filter(p => p.submitted).length), 'topshirdi'), big(avg, "o'rtacha natija")),
      miss.length ? h('p', {}, h('strong', {}, "Eng ko'p xato qilingan savollar: "), miss.map(x => `${x.n} (${x.k} kishi)`).join(', ')) : '',
      sorted.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ["O'quvchi", 'Holati', 'Bali', 'Xato savollar', ''].map(x => h('th', {}, x)))), h('tbody', {}, sorted.flatMap(row)))) : h('p', { class: 'empty' }, "Tanlangan guruhlarda o'quvchi yo'q."),
      h('details', { class: 'adder' }, h('summary', {}, 'Test sahifalari'), viewer(t.pages)));
  }
  await draw(); poll(box, root, draw);
}

// ---------- Ustoz: test tuzish ----------
/** "ABCDA…" yoki "1-A 2-C 36-mitoz" ko'rinishidagi kalit. Kirill harflari ham tushuniladi. */
export function parseKey(text) {
  const s = text.trim(), cyr = /[бг]/i.test(s) ? 'АБВГДЕ' : 'АВСДЕ';
  const letter = c => { const u = c.toUpperCase(), k = LET.indexOf(u); return k >= 0 ? k : cyr.indexOf(u); };
  const marks = [...s.matchAll(/(?:^|[\s,;])(\d{1,3})\s*(?:[-–—):=]|\.(?!\d))\s*/g)], out = [];
  if (marks.length) {
    let prev = 0; const ok = marks.filter(m => { const n = Number(m[1]); if (n <= prev || n > 200) return false; prev = n; return true; });
    ok.forEach((m, i) => { const v = s.slice(m.index + m[0].length, ok[i + 1]?.index).replace(/^[\s,;]+|[\s,;]+$/g, ''); if (!v) return; const k = v.length === 1 ? letter(v) : -1; out.push([Number(m[1]), k >= 0 ? { key: k } : { text: v }]); });
    return out;
  }
  const run = [...s.replace(/[\s,;.]+/g, '')]; if (!run.length || run.length > 200 || run.some(c => letter(c) < 0)) return [];
  return run.map((c, i) => [i + 1, { key: letter(c) }]);
}

/** PDF sahifalarini ustozning brauzerida rasmga aylantiradi. */
export async function pdfPages(file, say) {
  let pdf; try { pdf = await import('/vendor/pdfjs/pdf.min.mjs'); } catch { throw new Error('PDF ochadigan qism yuklanmadi. Internetni tekshiring yoki brauzerni yangilang.'); }
  pdf.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
  let data; try { data = new Uint8Array(await file.arrayBuffer()); } catch { throw new Error("Fayl o'qilmadi. Uni qayta tanlang."); }
  const task = pdf.getDocument({ data, standardFontDataUrl: '/vendor/pdfjs/standard_fonts/', wasmUrl: '/vendor/pdfjs/wasm/', isEvalSupported: false });
  try {
    let doc; try { doc = await task.promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? 'Bu PDF parol bilan himoyalangan. Parolsiz nusxasini tanlang.' : 'Bu fayl ochilmadi: PDF emas yoki buzilgan.'); }
    if (doc.numPages > MAX_PAGES) throw new Error(`PDF ${doc.numPages} sahifa. Ko'pi bilan ${MAX_PAGES} sahifa bo'lsin.`);
    const out = [], canvas = document.createElement('canvas');
    for (let i = 1; i <= doc.numPages; i++) {
      say(`Sahifalar tayyorlanmoqda: ${i} / ${doc.numPages}`);
      const page = await doc.getPage(i), one = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: Math.min(1600 / one.width, 4000 / one.height) });
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise; page.cleanup();
      const blob = await new Promise(r => canvas.toBlob(r, 'image/webp', .85)); if (!blob) throw new Error("Sahifa rasmga aylanmadi. Boshqa brauzerda urinib ko'ring.");
      out.push({ blob, src: URL.createObjectURL(blob), w: canvas.width, h: canvas.height });
    }
    return out;
  } finally { task.destroy(); }
}

const field = (label, el) => h('label', { class: 'field' }, h('span', {}, label), el);
const local = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60e3); return d.toISOString().slice(0, 16); };

export async function testEditor(box, arg) {
  const isNew = !Number(arg), [{ classes }, t] = await Promise.all([api('GET', '/api/admin/tests'), isNew ? null : api('GET', '/api/admin/tests/' + arg)]);
  const state = t?.state ?? 'kutilmoqda', locked = state !== 'kutilmoqda', done = state === 'tugagan';
  let pages = t?.pages ?? [], dirty = false, reading = false, named = '';
  // n: variantlar soni, 0 bo'lsa yozma javob
  const qs = (t?.questions ?? []).map(q => q.t === 'y' ? { n: q.n, key: q.key, text: '' } : { n: 0, key: null, text: q.keys.join('; ') });
  const title = h('input', { required: true, maxlength: 200, value: t?.title ?? '', placeholder: "masalan, Hujayra bo'linishi" });
  const at = (h1, d = 0) => { const x = new Date(); x.setHours(h1, 0, 0, 0); return x.getTime() + d * 864e5; }, late = Date.now() >= at(19) ? 1 : 0;
  const starts = h('input', { type: 'datetime-local', required: true, value: local(t?.starts ?? at(19, late)), disabled: locked }), ends = h('input', { type: 'datetime-local', required: true, value: local(t?.ends ?? at(21, late)), disabled: done });
  const first = { starts: starts.value, ends: ends.value }, time = (el, k) => t && el.value === first[k] ? t[k] : new Date(el.value).getTime();
  starts.addEventListener('change', () => { const a = new Date(starts.value).getTime(); if (a && !(new Date(ends.value).getTime() > a)) ends.value = local(a + 2 * 36e5); });
  const picks = classes.map(c => { const i = h('input', { type: 'checkbox', value: c.class, disabled: done }); i.checked = !!t?.classes.includes(c.class); return h('label', { class: 'pick' }, i, h('span', {}, `${c.class || 'Guruhsiz'} `, h('small', {}, `${c.n} ta`))); });

  const file = h('input', { type: 'file', accept: 'application/pdf,.pdf' }), say = h('p', { class: 'muted', 'aria-live': 'polite' }, pages.length ? `${pages.length} sahifa` : ''), look = h('div');
  const preview = () => look.replaceChildren(...(pages.length ? [viewer(pages)] : [])); preview();
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f || reading) return; reading = file.disabled = true;
    try { const next = await pdfPages(f, m => { say.textContent = m; }); pages.forEach(p => p.blob && URL.revokeObjectURL(p.src)); pages = next; dirty = true; preview(); say.textContent = `${pages.length} sahifa tayyor`; if (!title.value || title.value === named) title.value = named = f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 200); }
    catch (e) { toast(e.message, true); say.textContent = e.message; file.value = ''; } finally { reading = file.disabled = false; }
  });

  const grid = h('div', { class: 'keys' }), info = h('p', { class: 'muted', 'aria-live': 'polite' });
  const total = h('input', { type: 'number', min: 1, max: 200, disabled: locked, value: qs.length || '', placeholder: '30' }), quick = h('textarea', { rows: 3, placeholder: 'ABCDDACB…   yoki   1-A 2-C 3-D 36-mitoz' });
  const empty = () => qs.flatMap((q, i) => (q.n ? q.key === null : !q.text.replace(/;/g, '').trim()) ? [i + 1] : []);
  const upd = () => { const e = empty(); info.textContent = !qs.length ? 'Savollar sonini yozing yoki kalitni joylang.' : e.length ? `${qs.length} ta savol. Kaliti kiritilmagan: ${e.slice(0, 30).join(', ')}${e.length > 30 ? ' …' : ''}.` : `${qs.length} ta savolning hammasida kalit bor.`; };
  const line = i => {
    const q = qs[i], n = i + 1, kind = h('select', { 'aria-label': `${n}-savol turi`, disabled: locked, onchange: () => { q.n = Number(kind.value); if (q.key >= q.n) q.key = null; dirty = true; el.replaceWith(line(i)); upd(); } }, [[2, 'A–B'], [3, 'A–C'], [4, 'A–D'], [5, 'A–E'], [6, 'A–F'], [0, 'Yozma']].map(([v, s]) => h('option', { value: String(v) }, s))); kind.value = String(q.n);
    const bs = Array.from({ length: q.n }, (_, k) => h('button', { type: 'button', 'aria-pressed': String(q.key === k), 'aria-label': `${n}-savol kaliti: ${LET[k]}`, onclick: () => { q.key = k; dirty = true; bs.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k))); upd(); } }, LET[k]));
    const el = h('div', { class: 'ans' }, h('b', {}, n), q.n ? bs : h('input', { value: q.text, maxlength: 1000, placeholder: "to'g'ri javob; boshqa yozilishi", 'aria-label': `${n}-savolning to'g'ri javobi`, oninput: e => { q.text = e.target.value; dirty = true; upd(); } }), kind);
    return el;
  };
  const drawKeys = () => { grid.replaceChildren(...qs.map((_, i) => line(i))); if (!locked) total.value = qs.length || ''; upd(); };
  const resize = n => { while (qs.length < n) qs.push({ n: 4, key: null, text: '' }); qs.length = n; };
  total.addEventListener('change', () => { const n = Math.min(200, Math.max(0, Math.trunc(Number(total.value)) || 0)); if (n < qs.length && qs.slice(n).some(q => q.key !== null || q.text) && !confirm(`${n + 1}-savoldan keyingi kalitlar o'chadi. Davom etasizmi?`)) { total.value = qs.length; return; } resize(n); dirty = true; drawKeys(); });
  const fill = h('button', { type: 'button', class: 'btn', onclick: () => {
    const got = parseKey(quick.value); if (!got.length) return toast("Kalitni tushunmadim. ABCDA… yoki 1-A 2-C 36-mitoz ko'rinishida yozing.", true);
    const max = Math.max(...got.map(g => g[0])); if (max > qs.length) { if (locked) return toast(`Bu testda ${qs.length} ta savol bor`, true); resize(max); }
    let skip = 0;
    for (const [n, v] of got) { const q = qs[n - 1];
      if (v.text !== undefined) { if (locked && q.n) { skip++; continue; } q.n = 0; q.key = null; q.text = v.text; }
      else { if (locked && v.key >= q.n) { if (q.n) skip++; else q.text = LET[v.key]; continue; } if (q.n <= v.key) q.n = Math.max(4, v.key + 1); q.key = v.key; q.text = ''; } }
    dirty = true; quick.value = ''; drawKeys(); toast(skip ? `${skip} ta javob savol turiga mos kelmadi` : `${got.length} ta kalit joylandi`, !!skip);
  } }, 'Kalitni joylash');
  drawKeys();

  addEventListener('beforeunload', function warn(e) { if (!box.isConnected || !form.isConnected) removeEventListener('beforeunload', warn); else if (dirty) e.preventDefault(); });
  const form = h('form', { class: 'editor test-editor', oninput: () => { dirty = true; }, onsubmit: act(async () => {
    if (reading) throw new Error('PDF sahifalari hali tayyorlanmoqda');
    if (!pages.length) throw new Error('PDF fayl tanlang');
    const e = empty(); if (!qs.length) throw new Error('Kalitni kiriting'); if (e.length) throw new Error(`Kaliti kiritilmagan savollar: ${e.slice(0, 20).join(', ')}`);
    const body = { title: title.value, questions: qs.map(q => q.n ? { t: 'y', n: q.n, key: q.key } : { t: 'o', keys: q.text.split(';').map(s => s.trim()).filter(Boolean) }) };
    if (!done) { Object.assign(body, { starts: time(starts, 'starts'), ends: time(ends, 'ends'), classes: picks.map(p => p.firstChild).filter(i => i.checked).map(i => i.value) }); if (!(body.ends > body.starts)) throw new Error("Tugash vaqti boshlanishdan keyin bo'lsin"); if (body.ends <= Date.now()) throw new Error("Tugash vaqti o'tib ketgan"); }
    for (const [i, p] of pages.entries()) if (p.blob) { say.textContent = `Sahifalar yuklanmoqda: ${i + 1} / ${pages.length}`; const { url } = await api('POST', '/api/admin/upload?kind=image', p.blob); URL.revokeObjectURL(p.src); pages[i] = { src: url, w: p.w, h: p.h }; }
    if (!locked) body.pages = pages.map(({ src, w, h }) => ({ src, w, h }));
    const r = await api(isNew ? 'POST' : 'PUT', '/api/admin/tests' + (isNew ? '' : '/' + arg), body); dirty = false; toast(isNew ? "Test qo'yildi" : 'Saqlandi'); location.hash = '#/ustoz/testlar/' + (isNew ? r.id : arg);
  }) }, h('h2', {}, isNew ? 'Yangi test' : 'Testni tahrirlash'),
  locked && h('p', { class: 'warn' }, done ? "Test tugagan. Kalitni tuzatsangiz, hamma natija qayta hisoblanadi." : "Test boshlangan. Kalit, tugash vaqti va guruhlarni o'zgartirish mumkin, savollar soni va turini esa yo'q."),
  field('Test nomi', title), !locked && field('Test fayli (PDF, 60 sahifagacha)', file), !locked && say, look,
  h('div', { class: 'row when' }, field('Boshlanishi', starts), field('Tugashi', ends)),
  classes.length > 0 && h('fieldset', { class: 'picks-in' }, h('legend', {}, "Kimlar uchun? Hech biri belgilanmasa, hamma o'quvchilaringiz uchun"), picks),
  h('h2', {}, 'Kalit'), h('div', { class: 'row key-in' }, field('Savollar soni', total), field('Kalitni birdaniga joylash', quick), fill), info,
  h('p', { class: 'muted' }, "Yozma savolda bir nechta to'g'ri yozilishini nuqta-vergul bilan ajrating: mitoz; mitozis. Katta-kichik harf farqi hisobga olinmaydi."), grid,
  h('div', { class: 'row bar sticky' }, h('button', { type: 'submit', class: 'primary' }, isNew ? "Testni qo'yish" : 'Saqlash'), h('a', { class: 'btn', href: '#/ustoz/testlar' + (isNew ? '' : '/' + arg) }, 'Bekor qilish')));
  box.replaceChildren(form);
}
