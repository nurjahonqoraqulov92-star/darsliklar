// Slaydli mavzu: o'quvchi ko'radigan oyna va ustoz slayd qo'shadigan qism.
import { h, fill, toast, act, api, field, input, area, dialog, parseBody, renderBlocks, shrink } from './ui.js';
import { pdfPages } from './tests.js';

const MOST = 100;
/** Bitta slayd: rasm, matn yoki ikkalasi. Proyektorda ham shu ishlatiladi. */
export function slideView(s) {
  const words = (s.title || s.text) && h('div', { class: 's-words' }, s.title && h('h2', {}, s.title), s.text && parseBody(s.text).map(x => [x.title && h('h3', {}, x.title), renderBlocks(x.blocks)]));
  return h('div', { class: 'slide' + (s.src ? ' has-pic' : '') + (words ? ' has-words' : '') }, s.src && h('img', { src: s.src, alt: s.title || 'Slayd', draggable: 'false' }), words);
}

/** Telefonda barmoq bilan surish. Ikki barmoq bilan kattalashtirishga xalaqit bermaydi. */
export function swipe(el, go) {
  let from = null;
  el.addEventListener('touchstart', e => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  el.addEventListener('touchend', e => { if (!from) return; const t = e.changedTouches[0], x = t.clientX - from.clientX, y = t.clientY - from.clientY; from = null; if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) go(x < 0 ? 1 : -1); }, { passive: true });
}

/** Mavzu sahifasidagi slaydlar. full(n, qaytganda) to'liq ekranni ochadi. */
export function deck(slides, full) {
  let n = 0; const stage = h('div', { class: 'deck-stage', 'aria-live': 'polite' }), num = h('span', { class: 'muted' });
  const prev = h('button', { type: 'button', class: 'btn', 'aria-label': 'Oldingi slayd', onclick: () => move(-1) }, '←'), next = h('button', { type: 'button', class: 'btn', 'aria-label': 'Keyingi slayd', onclick: () => move(1) }, '→');
  const el = h('section', { class: 'deck' + (slides.some(s => s.title || s.text) ? ' words' : ''), 'aria-label': 'Slaydlar' }, stage, h('div', { class: 'deck-bar' }, prev, num, next, h('button', { type: 'button', class: 'btn', onclick: () => full(n, k => show(k)) }, "To'liq ekran")));
  function show(k, d = 0) {
    n = Math.min(slides.length - 1, Math.max(0, k)); const s = slideView(slides[n]); if (d) s.classList.add(d > 0 ? 'from-right' : 'from-left'); stage.replaceChildren(s); stage.scrollTop = 0;
    num.textContent = `${n + 1} / ${slides.length}`; prev.disabled = n === 0; next.disabled = n === slides.length - 1; el.style.setProperty('--done', (n + 1) / slides.length);
    const near = slides[n + 1]?.src; if (near) new Image().src = near; // keyingisi kutib qolmasin
  }
  const move = d => { if (n + d >= 0 && n + d < slides.length) show(n + d, d); };
  // Oyna shakli slaydlarnikiga moslashadi: PowerPoint yotiq, kitob sahifasi tik bo'ladi
  const first = slides.find(s => s.src); if (first) { const im = new Image(); im.onload = () => { if (im.height) stage.style.setProperty('--r', Math.min(1.9, Math.max(.72, im.width / im.height))); }; im.src = first.src; }
  addEventListener('keydown', function key(e) {
    if (!el.isConnected) return removeEventListener('keydown', key);
    if (document.querySelector('.projector,dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input,textarea,select,video')) return;
    if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); else return; e.preventDefault();
  });
  swipe(stage, move); show(0); return el;
}

const pick = props => new Promise(ok => { const i = h('input', { type: 'file', ...props }); i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); i.click(); });
const picture = async f => { const blob = f.type === 'image/gif' ? f : await shrink(f); return { blob, src: URL.createObjectURL(blob) }; };

/** Ustoz slaydlarni tayyorlaydigan qism. list o'zgarib boradi; rasmlar faqat mavzu saqlanganda (upload) yuklanadi. */
export function slideEditor(list, changed, named) {
  const grid = h('ol', { class: 'slide-grid' }), say = h('p', { class: 'muted', 'aria-live': 'polite' }); let busy = false;
  const room = k => { if (list.length + k > MOST) throw new Error(`Bitta mavzuda ko'pi bilan ${MOST} ta slayd bo'ladi`); };
  const put = (...x) => { room(x.length); list.push(...x); changed(); draw(); };
  const small = (t, label, fn, cls = '') => h('button', { type: 'button', class: 'mini ' + cls, 'aria-label': label, title: label, onclick: fn }, t);
  function draw() {
    grid.replaceChildren(...list.map((s, i) => h('li', {}, h('button', { type: 'button', class: 'thumb', 'aria-label': `${i + 1}-slaydni tahrirlash`, onclick: () => edit(s) }, slideView(s)),
      h('div', { class: 'thumb-bar' }, h('b', {}, String(i + 1)), small('←', 'Oldinga surish', () => swap(i, -1)), small('→', 'Orqaga surish', () => swap(i, 1)), small('✎', 'Tahrirlash', () => edit(s)), small('✕', "O'chirish", () => { if (confirm(`${i + 1}-slayd o'chirilsinmi?`)) { list.splice(i, 1); changed(); draw(); } }, 'danger')))));
    if (!busy) say.textContent = list.length ? `${list.length} ta slayd. Joyini almashtirish uchun ← va → ni, yozuv qo'shish uchun slaydning o'zini bosing.` : '';
  }
  function swap(i, d) { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; changed(); draw(); }
  function edit(s) { // s bo'lmasa, yangi yozma slayd
    const x = { src: '', title: '', text: '', ...s }, pic = h('div'), title = input({ maxlength: 200, placeholder: 'masalan, Hujayra tuzilishi' }, x.title), text = area({ rows: 7, maxlength: 3000, placeholder: "Har fikrni yangi qatordan yozing.\n- chiziqcha bilan boshlansa, ro'yxat bo'ladi" }, x.text);
    const look = () => fill(pic, x.src && h('img', { class: 'slide-pic', src: x.src, alt: '' }), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: act(async () => { const [f] = await pick({ accept: 'image/*' }); if (f) { Object.assign(x, await picture(f)); look(); } }) }, x.src ? 'Rasmni almashtirish' : "+ Rasm qo'yish"), x.src && h('button', { type: 'button', class: 'quiet danger', onclick: () => { x.src = ''; delete x.blob; look(); } }, 'Rasmni olib tashlash')));
    const d = dialog(s ? 'Slaydni tahrirlash' : 'Yangi slayd', h('form', { onsubmit: act(async () => {
      x.title = title.value.trim(); x.text = text.value.trim(); if (!x.src && !x.title && !x.text) throw new Error("Slayd bo'sh: matn yozing yoki rasm qo'ying");
      if (s) { delete s.blob; Object.assign(s, x); changed(); draw(); } else put(x); d.close();
    }) }, field('Sarlavha', title), field('Matn', text), pic, h('button', { type: 'submit', class: 'primary' }, s ? 'Tayyor' : "Qo'shish"))); look();
  }
  const work = fn => act(async () => { if (busy) return; busy = true; try { await fn(); } finally { busy = false; draw(); } });
  const fromPdf = work(async () => {
    const [f] = await pick({ accept: '.pdf,.ppt,.pptx,.odp,application/pdf' }); if (!f) return;
    if (/\.(pptx?|odp)$/i.test(f.name)) { how(); return; }
    const pages = await pdfPages(f, t => { say.textContent = t; }); put(...pages.map(({ blob, src }) => ({ blob, src, title: '', text: '' }))); named(f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 200)); toast(`${pages.length} ta slayd qo'shildi`);
  });
  const fromPics = work(async () => { const files = await pick({ accept: 'image/*', multiple: true }); room(files.length); for (const [i, f] of files.entries()) { say.textContent = `Rasmlar tayyorlanmoqda: ${i + 1} / ${files.length}`; put({ ...await picture(f), title: '', text: '' }); } });
  const how = () => dialog('PowerPoint fayli', h('p', {}, "Sayt PowerPoint faylini to'g'ridan-to'g'ri ocha olmaydi, avval uni PDF qiling. Bir daqiqalik ish:"), h('ol', {}, ["Taqdimotni PowerPoint'da oching.", "Fayl → Saqlash (Save As) ni bosing, turini PDF qilib tanlang.", "Shu sahifaga qaytib, o'sha PDF faylni tanlang."].map(t => h('li', {}, t))), h('p', { class: 'muted' }, 'Har bir sahifa bitta slayd bo\'ladi. Animatsiyalar saqlanmaydi.'));
  draw();
  return {
    el: h('div', { class: 'slide-editor' }, h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn primary', onclick: fromPdf }, 'PDF yoki PowerPoint'), h('button', { type: 'button', class: 'btn', onclick: fromPics }, 'Rasmlar'), h('button', { type: 'button', class: 'btn', onclick: () => edit(null) }, 'Yozma slayd')), say, grid),
    busy: () => busy,
    /** Hali yuklanmagan rasmlarni serverga yuboradi. Uzilib qolsa, qayta bosilganda qolganidan davom etadi. */
    async upload(tell = () => {}) {
      const todo = list.filter(s => s.blob);
      for (const [i, s] of todo.entries()) { tell(`Slaydlar yuklanmoqda: ${i + 1} / ${todo.length}. Sahifani yopmang.`); const { url } = await api('POST', '/api/admin/upload?kind=image', s.blob); URL.revokeObjectURL(s.src); s.src = url; delete s.blob; }
      tell(''); draw(); return list.map(({ src, title, text }) => ({ src, title, text }));
    },
  };
}
