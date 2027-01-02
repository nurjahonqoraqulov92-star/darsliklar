// Yordam chati: Jarvis tugmasi va oynasi, operator uchun "Murojaatlar" va "Arizalar" sahifalari.
import { h, api, toast, act, setCount, moment, tag } from './ui.js';
import { GROUPS } from './bolim.js';
import { avatar } from './profile.js';

const BOT = '<path d="M12 6.500V3.500M12 3.500c1.800-2 4-1.700 5-1.200-.4 1.700-2.500 3-5 1.200z" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/><rect x="3.500" y="6.500" width="17" height="13" rx="5" fill="currentColor"/><circle cx="9" cy="12.300" r="1.700" fill="#fff"/><circle cx="15" cy="12.300" r="1.700" fill="#fff"/><path d="M9.500 16c1.500 1.100 3.500 1.100 5 0" fill="none" stroke="#fff" stroke-width="1.400" stroke-linecap="round"/>'.replace(/(\.\d)00/g, '$1');
const bot = size => { const s = h('span', { class: 'bot', 'aria-hidden': 'true', style: size ? { '--s': size } : {} }); s.innerHTML = `<svg viewBox="0 0 24 24">${BOT}</svg>`; return s; };
const clock = t => { const d = new Date(t); return (d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); };
const atEnd = el => el.scrollHeight - el.scrollTop - el.clientHeight < 80;

// O'z xabari yonidagi belgi: bitta — yuborildi, ikkita — qarshi tomon o'qidi
const TICKS = '<svg viewBox="0 0 18 12" aria-hidden="true"><path class="a" d="M1.2 6.8l3.3 3.5 6.7-8.5"/><path class="b" d="M8.6 9.5l.8.8 6.7-8.5"/></svg>';
const mark = (s, seen) => { const t = seen ? "O'qildi" : "Yuborildi, hali o'qilmagan"; s.classList.toggle('read', seen); s.title = t; s.setAttribute('aria-label', t); return s; };
const ticks = m => { const s = h('span', { class: 'ticks', role: 'img', 'data-id': m.id }); s.innerHTML = TICKS; return mark(s, m.seen); };
/** Xabar o'qilganda faqat belgisi almashadi: suhbat qayta chizilmaydi, ekran o'quvchi dastur uni boshidan o'qimaydi. */
const syncTicks = (log, messages) => { const seen = new Set(messages.filter(m => m.seen).map(m => m.id)); for (const s of log.querySelectorAll('.ticks:not(.read)')) if (seen.has(+s.dataset.id)) mark(s, true); };

/** Yozish joyi: Enter yuboradi, Shift+Enter yangi qator. */
function composer(label, max, send) {
  const ta = h('textarea', { rows: 1, maxlength: max, placeholder: label, 'aria-label': label, required: true });
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(130, ta.scrollHeight + 2) + 'px'; };
  const form = h('form', { onsubmit: act(async () => { const t = ta.value.trim(); if (!t) return; ta.value = ''; grow(); try { await send(t); } catch (e) { if (!ta.value) { ta.value = t; grow(); } throw e; } }) }, ta, h('button', { type: 'submit', class: 'primary' }, 'Yuborish'));
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  return { form, ta };
}

// ---------- O'quvchi va ustoz uchun oyna ----------
let who = null, ui = null, timer = null;

/** Kirgan foydalanuvchiga qarab tugmani ko'rsatadi yoki olib tashlaydi. */
export function syncChat(me) {
  const on = !!me && me.role !== 'support';
  if (on && who === me.id) return;
  clearInterval(timer); ui?.root.remove(); ui = null; who = on ? me.id : null;
  document.body.classList.toggle('has-chat', on);
  if (on) { ui = build(); document.body.append(ui.root); timer = setInterval(() => ui?.tick(), 4000); ui.unread(); }
}
export const openChat = () => ui?.open();

function build() {
  let data = null, shown = '', beat = 0, busy = false;
  const fresh = h('span', { class: 'new', hidden: true });
  const opener = h('button', { type: 'button', class: 'open', 'aria-label': "Jarvis: yordam so'rash", onclick: () => open() }, bot(), h('span', { class: 't' }, 'Jarvis'), fresh);
  const sub = h('small'), log = h('div', { class: 'log', role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': 'Suhbat' }), state = h('div', { class: 'state' });
  const { form, ta } = composer('Savolingizni yozing', 1000, say);
  const box = h('section', { class: 'chat-box', role: 'dialog', 'aria-label': 'Jarvis bilan suhbat', hidden: true, onkeydown: e => { if (e.key === 'Escape') close(); } },
    h('div', { class: 'chat-head' }, bot(), h('div', {}, h('b', {}, 'Jarvis'), sub), h('button', { type: 'button', 'aria-label': 'Yopish', onclick: () => close() }, '×')), log, h('div', { class: 'chat-foot' }, state, form));
  const root = h('div', { id: 'chat' }, opener, box);
  const call = act(async () => { draw(await api('POST', '/api/chat/operator', {})); ta.focus(); });
  const mine = t => h('div', { class: 'msg mine' }, h('p', {}, t));

  function draw(d) {
    data = d; const key = `${who}|${d.state}|${d.online}|${d.messages.at(-1)?.id}`; if (key === shown) return syncTicks(log, d.messages);
    const stick = !shown || atEnd(log) || d.messages.at(-1)?.who === 'user'; shown = key; const op = d.state === 'operator', last = d.messages.at(-1);
    sub.textContent = op ? (d.online ? 'Operator hozir saytda' : 'Operator hali kirmagan') : "Saytdan foydalanishni o'rgataman";
    const picks = list => h('div', { class: 'picks' }, list.map(c => h('button', { type: 'button', onclick: () => say(c).catch(e => toast(e.message, true)) }, c)));
    log.replaceChildren(
      h('div', { class: 'msg' }, h('p', {}, "Salom! Men Jarvisman, saytda nima qilishni o'rgataman. Savolingizni yozing yoki tanlang.\nParolingizni bu yerga yozmang."), !d.messages.some(m => m.who === 'user') && picks(d.chips)),
      ...d.messages.map(m => m.who === 'user' ? h('div', { class: 'msg mine' }, h('p', {}, m.text), h('small', {}, clock(m.at), ticks(m)))
        : h('div', { class: 'msg ' + m.who }, h('p', {}, m.text), (m.links || (m === last && !op && m.operator)) && h('div', { class: 'row' },
          (m.links ?? []).map(([href, t]) => h('a', { class: 'btn', href, onclick: () => { if (innerWidth <= 560) close(); } }, t)),
          m === last && !op && m.operator && h('button', { type: 'button', onclick: call }, 'Operatorni chaqirish')),
        m === last && !op && m.chips && picks(m.chips), h('small', {}, `${m.who === 'operator' ? 'Operator' : 'Jarvis'}, ${clock(m.at)}`))));
    state.replaceChildren(...(op ? [h('span', {}, 'Operator bilan suhbat'), h('button', { type: 'button', class: 'quiet', onclick: act(async () => draw(await api('POST', '/api/chat/jarvis', {}))) }, 'Jarvisga qaytish')]
      : [h('span', {}, "Tushunmadingizmi?"), h('button', { type: 'button', class: 'quiet', onclick: call }, 'Operatorni chaqirish')]));
    if (stick) log.scrollTop = log.scrollHeight;
  }
  async function say(text) {
    const wait = data?.state === 'operator' ? null : h('div', { class: 'msg typing', 'aria-hidden': 'true' }, h('p', {}, '•••'));
    const temp = [mine(text), wait].filter(Boolean); log.append(...temp); log.scrollTop = log.scrollHeight; busy = true;
    try { const [d] = await Promise.all([api('POST', '/api/chat', { text }), new Promise(r => setTimeout(r, wait ? 450 : 0))]); if (root.isConnected) draw(d); }
    finally { busy = false; temp.forEach(t => t.remove()); }
  }
  async function load() { const d = await api('GET', '/api/chat'); if (!busy && root.isConnected) draw(d); }
  async function unread() { const { unread: n } = await api('GET', '/api/chat/unread').catch(() => ({ unread: 0 })); fresh.textContent = n; fresh.hidden = !n; opener.setAttribute('aria-label', n ? `Jarvis: ${n} ta yangi xabar` : "Jarvis: yordam so'rash"); }
  function open() { if (!box.hidden) return; box.hidden = false; opener.hidden = true; fresh.hidden = true; load().then(() => { log.scrollTop = log.scrollHeight; }).catch(e => toast(e.message, true)); ta.focus(); }
  function close() { box.hidden = true; opener.hidden = false; opener.focus(); }
  function tick() { if (document.hidden || busy) return; beat++; if (!box.hidden) load().catch(() => {}); else if (beat % 5 === 0) unread(); }
  return { root, open, tick, unread };
}

// ---------- Operator: yangi arizalar ----------
let asks = 0, drawAsks = null;
export const askBadge = () => h('span', { class: 'count-asks', title: 'Kutayotgan arizalar', hidden: !asks }, String(asks));
/** Menyudagi sonni yangilaydi. Arizalar sahifasi ochiq bo'lsa, ro'yxat ham yangilanadi. */
export async function loadAsks() {
  const { requests } = await api('GET', '/api/support/requests'); asks = requests.length;
  for (const b of document.querySelectorAll('.count-asks')) { b.textContent = asks; b.hidden = !asks; }
  drawAsks?.(requests);
}
export async function asksPage({ main, setCleanup }) {
  const box = h('div'); let shown = null;
  const card = q => h('article', { class: 'panel' }, h('h2', {}, q.name), h('p', {}, tag(q.class, 'good'), ' ', GROUPS.find(g => g.name === q.class)?.about),
    h('p', { class: 'muted' }, q.phone && ['Telefon: ', h('a', { href: 'tel:' + q.phone }, q.phone), '. '], 'Login: ', h('code', {}, q.login), `. Yuborilgan: ${moment(q.at)}`),
    q.same && h('p', { class: 'warn' }, `Shu ismli o'quvchi ro'yxatda bor (${q.same}). Parolini unutgan bo'lishi mumkin, tasdiqlashdan oldin ustozdan so'rang.`),
    h('button', { type: 'button', class: 'primary', onclick: act(async () => {
      try { toast(`${(await api('POST', `/api/support/requests/${q.id}/approve`, {})).name} qo'shildi`); } finally { await loadAsks().catch(() => {}); }
    }) }, 'Tasdiqlash'));
  drawAsks = rows => {
    const key = JSON.stringify(rows); if (key === shown) return; shown = key; // o'zgarmagan bo'lsa, bosilayotgan tugma joyida qolsin
    box.replaceChildren(rows.length ? h('div', { class: 'asks' }, rows.map(card)) : h('p', { class: 'empty' }, "Yangi ariza yo'q. Kimdir ro'yxatdan o'tsa, shu yerda chiqadi."));
  };
  const mine = drawAsks; setCleanup(() => { if (drawAsks === mine) drawAsks = null; });
  main.replaceChildren(h('div', { class: 'head' }, h('h1', {}, 'Arizalar')), h('p', { class: 'muted' }, "Tasdiqlasangiz, o'quvchi o'zi tanlagan parol bilan kira oladi. Ismi yoki guruhi xato bo'lsa, tasdiqlamang: uni ustoz tuzatadi yoki rad etadi."), box);
  await loadAsks();
}

// ---------- Operator sahifasi ----------
const kind = u => [u.role === 'teacher' ? 'Ustoz' : u.class, u.track === 'sertifikat' && 'sertifikat'].filter(Boolean).join(', ');
export async function loadChats() {
  const { chats } = await api('GET', '/api/support/chats'); setCount(chats.filter(c => c.unread).length); return chats;
}

export async function supportPage({ main, go, setCleanup }, arg) {
  const id = Number(arg) || 0, list = h('nav', { class: 'asks-list', 'aria-label': 'Murojaatlar' }), side = h('div', { class: 'side-list' }, list), pane = h('div');
  let alive = true, key = ''; const iv = setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, 4000);
  setCleanup(() => { alive = false; clearInterval(iv); });
  const drawList = chats => list.replaceChildren(...(chats.length ? chats.map(c => h('a', { href: '#/murojaat/' + c.id, class: c.state === 'operator' ? '' : 'closed', 'aria-current': c.id === id ? 'page' : undefined }, avatar(c), h('strong', {}, c.name), c.unread ? h('span', { class: 'score low' }, `${c.unread} yangi`) : h('small', { class: 'muted' }, c.state === 'operator' ? clock(c.at) : 'Yakunlangan'), h('p', {}, `${kind(c)}. ${c.last}`)))
    : [h('p', { class: 'empty' }, "Hozircha murojaat yo'q. Kimdir operatorni chaqirsa, shu yerda chiqadi.")]));

  let log, head, finish;
  if (id) {
    log = h('div', { class: 'log', role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': 'Suhbat' }); head = h('div');
    finish = h('button', { type: 'button', onclick: act(async () => { if (!confirm('Suhbat yakunlansinmi? Keyingi savollarga yana Jarvis javob beradi.')) return; await api('POST', `/api/support/chats/${id}/close`, {}); toast('Suhbat yakunlandi'); await refresh(); }) }, 'Yakunlash');
    const { form } = composer('Javobingizni yozing', 2000, async text => { await api('POST', '/api/support/chats/' + id, { text }); await refresh(); log.scrollTop = log.scrollHeight; });
    pane.append(h('section', { class: 'talk' }, h('header', {}, head, finish), log, h('div', { class: 'chat-foot' }, form)));
  } else pane.append(h('p', { class: 'empty' }, "Javob berish uchun murojaatni tanlang."));

  async function refresh() {
    if (id) {
      const { user: u, messages } = await api('GET', '/api/support/chats/' + id); if (!alive) return;
      const k = `${u.state}|${messages.at(-1)?.id}`;
      if (k !== key) {
        const stick = !key || atEnd(log); key = k; finish.hidden = u.state !== 'operator';
        head.replaceChildren(h('a', { class: 'back', href: '#/murojaat' }, '← Murojaatlar'), h('h2', {}, u.name), h('p', { class: 'muted' }, `${kind(u)}. Login: ${u.login}. `, h('a', { href: '#/profillar/' + u.id }, 'Profili')));
        log.replaceChildren(...messages.map(m => h('div', { class: 'msg ' + (m.who === 'operator' ? 'mine' : m.who) }, h('p', {}, m.text), h('small', {}, `${{ user: u.name, jarvis: 'Jarvis', operator: 'Siz' }[m.who]}, ${clock(m.at)}`, m.who === 'operator' && ticks(m)))));
        if (stick) log.scrollTop = log.scrollHeight;
      } else syncTicks(log, messages);
    }
    const chats = await loadChats(); if (alive) drawList(chats);
  }
  main.replaceChildren(h('div', { class: 'head' }, h('h1', {}, 'Murojaatlar')), h('div', { class: 'desk' + (id ? ' one' : '') }, side, pane));
  await refresh(); if (log) log.scrollTop = log.scrollHeight;
}
