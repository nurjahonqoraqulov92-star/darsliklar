// Milliy sertifikatga tayyorlov sahifalari: o'quvchi va sertifikat ustozi uchun.
import { h, api, toast, act, parseBody, renderBlocks, confetti, countUp } from './ui.js';
import { section } from './bolim.js';

const LET = 'ABCDEFGH';
const SUBS = ['Nuklein kislotalar', 'Moddalar almashinuvi va fotosintez', "Irsiylanish va genlar ta'siri", 'Birikkan irsiylanish va jins', 'Mitoz, meyoz, gametogenez'];
const pct = s => Math.round(100 * s.ok / s.n);
const tone = p => p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low';
const day = t => new Date(t).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
const field = (t, el) => h('label', { class: 'field' }, h('span', {}, t), el);
const lines = t => String(t).split('\n').map((x, i) => [i > 0 && h('br'), x]);
const STATE = { 1: 'Test qismi davom etmoqda', tanaffus: 'Yozma ish kutilmoqda', 2: 'Yozma ish davom etmoqda', tugadi: 'Tugagan' };
const written = e => e.waiting ? 'yozma ish tekshirilmoqda' : e.written === null ? '' : `yozma ish ${e.written} / 75`;

/** Bitta test savoli. onPick(javob) chaqiriladi. */
function asker(q, value, onPick) {
  if (q.type === 'o1') {
    const i = h('input', { value: value ?? '', maxlength: 200, autocomplete: 'off', 'aria-label': 'Javob', placeholder: 'Javobni yozing (masalan, 122,4)', oninput: () => onPick(i.value) });
    return h('div', { class: 'opts2' }, i);
  }
  const btns = q.options.map((o, i) => h('button', { type: 'button', class: 'opt' + (value === i ? ' on' : ''), 'aria-pressed': String(value === i), onclick: () => {
    btns.forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-pressed', String(i === j)); }); onPick(i); } }, h('b', {}, LET[i]), h('span', {}, o)));
  return h('div', { class: 'opts2' }, btns);
}
const head = q => [q.lead && h('p', { class: 'muted' }, q.lead), h('h2', { class: 'ask2' }, q.text)];
const rightText = q => q.type === 'o1' ? q.answers.join(' yoki ') : `${LET[q.correct]}) ${q.options[q.correct]}`;

export async function sertPage(ctx, page, id) {
  if (page === 'bolim') return block(ctx, id);
  if (page === 'mashq') return practice(ctx, id);
  if (page === 'imtihon') return exam(ctx, id);
  return home(ctx);
}

async function home({ main, me, hero, go }) {
  const d = await api('GET', '/api/sert');
  const all = d.blocks.reduce((a, b) => b.stat ? { n: a.n + b.stat.n, ok: a.ok + b.stat.ok } : a, { n: 0, ok: 0 });
  const weak = d.blocks.filter(b => b.stat?.n >= 5).sort((a, b) => pct(a.stat) - pct(b.stat))[0];
  const begin = act(async () => {
    if (!d.current && !confirm("Sinov imtihoni boshlansinmi?\n\nTest qismi 100 daqiqa, yozma ish 80 daqiqa. Vaqt darrov yuradi, sahifani yopsangiz ham to'xtamaydi.")) return;
    go('#/sert/imtihon/' + (d.current?.id ?? (await api('POST', '/api/sert/exams', {})).id));
  });
  main.replaceChildren(
    hero('s', 's', null, h('h1', {}, 'Milliy sertifikatga tayyorlov'),
      h('p', {}, all.n ? `${all.n} ta savolga javob berdingiz, ${pct(all)}% to'g'ri.` : "Bo'limni o'qing, mashq qiling, keyin haqiqiy tartibdagi sinov imtihonini topshiring."),
      weak && pct(weak.stat) < 80 && h('p', {}, 'Hozir eng foydali bo\'lim: ', h('a', { href: '#/sert/bolim/' + weak.id }, weak.name)),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: begin }, d.current ? 'Imtihonni davom ettirish' : 'Sinov imtihonini boshlash'), d.current && h('span', {}, STATE[d.current.state]))),
    h('section', { class: 'facts' }, [['43', 'topshiriq'], ['100', 'daqiqa test'], ['80', 'daqiqa yozma ish'], ['75', 'ball yozma ishda']].map(([n, t]) => h('div', {}, h('b', {}, n), h('span', {}, t)))),
    h('h2', {}, "Imtihon bo'limlari"),
    h('div', { class: 'cards blocks' }, d.blocks.map((b, i) => h('a', { class: 'card', href: '#/sert/bolim/' + b.id, style: { '--i': i } },
      h('div', { class: 'card-text' }, h('span', { class: 'how-many' }, h('b', {}, String(b.count)), ' ta topshiriq'), h('h2', {}, b.name), h('p', {}, `Imtihonda ${b.nums}-topshiriqlar`.replace(/ (\d+)-topshiriqlar/, ' $1-topshiriq')),
        h('div', { class: 'meter', style: { '--p': b.stat ? pct(b.stat) + '%' : '0%' } }), h('small', { class: 'muted' }, b.stat ? `${pct(b.stat)}% to'g'ri, ${b.stat.n} ta javob` : 'Hali mashq qilinmagan'))))),
    h('h2', {}, 'Sinov imtihonlarim'),
    d.exams.length ? h('ul', { class: 'rows' }, d.exams.map(e => h('li', {}, h('span', { class: 'grow' }, day(e.started)), h('span', { class: 'score ' + tone(100 * e.score / e.total) }, `Test ${e.score} / ${e.total}`), h('span', {}, written(e)), h('a', { href: '#/sert/imtihon/' + e.id }, "Tahlilni ko'rish"))))
      : h('p', { class: 'muted' }, 'Hali sinov imtihoni topshirilmagan.'),
    h('p', { class: 'muted note' }, "Haqiqiy imtihonda test qismi Rash modeli bilan baholanadi: ball savollarning qiyinligiga bog'liq. Shuning uchun bu yerdagi to'g'ri javoblar soni sertifikat balli emas, tayyorgarlik ko'rsatkichi. Sertifikat 46 balldan beriladi: C 46, C+ 50, B 55, B+ 60, A 65, A+ 70 balldan."));
}

async function block({ main, hero, link }, id) {
  const b = await api('GET', '/api/sert/blocks/' + id), secs = parseBody(b.body);
  main.replaceChildren(h('article', { class: 'lesson' }, hero('s', 's', link('#/sert', 'back', "← Sertifikat bo'limlari"), h('h1', {}, b.name), h('p', {}, `Imtihonda ${b.count} ta topshiriq (${b.nums})`),
    h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/sert/mashq/' + b.id }, 'Mashq qilish'), h('span', {}, `Bazada ${b.total} ta savol`))),
    h('div', { class: 'notes' }, secs.map(s => h('section', { class: 'panel' }, s.title && h('h2', {}, s.title), renderBlocks(s.blocks)))),
    b.lessons.length > 0 && h('section', {}, h('h2', {}, 'Batafsil darslar'), h('ul', { class: 'books' }, b.lessons.map(l => h('li', {}, h('a', { href: '#/dars/' + l.id }, l.title), h('span', { class: 'muted' }, section(l.grade))))))));
}

async function practice({ main, theme, link, route }, id) {
  const p = await api('POST', '/api/sert/practice', { block: Number(id) }); theme('s');
  if (!p.items.length) { main.replaceChildren(link('#/sert/bolim/' + id, 'back', '← Orqaga'), h('p', { class: 'empty' }, "Bu bo'limda hali savol yo'q.")); return; }
  let n = 0, right = 0, streak = 0;
  const box = h('div', { class: 'exam-one' }), bar = h('div', { class: 'meter big-meter' });
  main.replaceChildren(link('#/sert/bolim/' + id, 'back', '← ' + p.name), bar, box);
  function draw() {
    const q = p.items[n]; let val, done = false; bar.style.setProperty('--p', 100 * n / p.items.length + '%');
    const out = h('div', { 'aria-live': 'polite' });
    const ok = h('button', { class: 'primary', disabled: true, onclick: act(async () => {
      if (done) { n++; return n < p.items.length ? draw() : finish(); }
      const r = await api('POST', '/api/sert/check', { qid: q.qid, part: q.part, answer: val }); done = true;
      if (r.ok) { right++; streak++; } else streak = 0;
      body.querySelectorAll('button,input').forEach(x => { x.disabled = true; });
      body.querySelectorAll('.opt').forEach((x, i) => { x.classList.toggle('right', i === r.correct); x.classList.toggle('wrong', !r.ok && i === val); });
      out.replaceChildren(h('div', { class: 'why swap ' + (r.ok ? 'yes' : 'nope') }, h('strong', {}, r.ok ? streak > 2 ? `To'g'ri! ${streak} ta ketma-ket` : "To'g'ri!" : r.answers ? `Noto'g'ri. Javob: ${r.answers[0]}` : "Noto'g'ri."), h('p', {}, r.why)));
      ok.textContent = n + 1 < p.items.length ? 'Keyingi savol' : 'Natija';
    }) }, 'Tekshirish');
    const body = asker(q, undefined, v => { val = v; ok.disabled = v === ''; });
    box.replaceChildren(h('form', { class: 'panel swap', onsubmit: e => { e.preventDefault(); if (!ok.disabled) ok.click(); } }, h('p', { class: 'muted' }, `Savol ${n + 1} / ${p.items.length}`), head(q), body, out, h('div', { class: 'row' }, ok)));
    // Shakl ichidagi tugma Enter bilan ikki marta bosilmasin
    ok.type = 'button';
  }
  function finish() {
    bar.style.setProperty('--p', '100%'); const k = Math.round(100 * right / p.items.length); if (k >= 80) confetti();
    box.replaceChildren(h('div', { class: 'finish' }, countUp(h('p', { class: 'big' }), right), h('h1', {}, `${p.items.length} tadan ${right} tasi to'g'ri`), h('p', { class: 'muted' }, k >= 80 ? "Bu bo'limni yaxshi bilasiz." : "Konspektni qayta o'qib, yana mashq qiling."),
      h('div', { class: 'row center' }, h('button', { class: 'primary', onclick: () => route() }, 'Yana mashq'), link('#/sert/bolim/' + id, 'btn', 'Konspekt'), link('#/sert', 'btn', "Bo'limlar"))));
  }
  draw();
}

async function exam(ctx, id) {
  const { main, theme, link } = ctx; theme('s');
  show(await api('GET', '/api/sert/exams/' + id));
  function show(e) {
    ctx.setCleanup(null); scrollTo(0, 0);
    if (e.state === 'tugadi') return review(main, e, link('#/sert', 'back', '← Sertifikat'));
    if (e.state === 'tanaffus') return pause(e);
    work(e);
  }
  const next = async (from, skip) => show(await api('POST', `/api/sert/exams/${id}/next`, { from, skip }));
  function pause(e) {
    main.replaceChildren(h('div', { class: 'finish' }, h('h1', {}, 'Test qismi topshirildi'), h('p', {}, "Endi yozma ish: 3 ta masala, 80 daqiqa. Yechimni daftarga yozib, telefonda rasmga olib yuklang yoki shu yerda yozing."),
      h('p', { class: 'muted' }, "Yechish usuli va hisob alohida baholanadi. Faqat javob yozilsa, 0 ball beriladi. Test natijasi imtihon oxirida ko'rinadi."),
      h('div', { class: 'row center' }, h('button', { class: 'primary', onclick: act(() => next('tanaffus')) }, 'Yozma ishni boshlash'),
        h('button', { onclick: act(async () => { if (confirm("Yozma ishsiz yakunlansinmi? Yozma ish 0 ball bo'ladi.")) await next('tanaffus', true); }) }, 'Yozma ishsiz yakunlash'))));
  }
  function work(e) {
    const stage = Number(e.state), shift = e.now - Date.now(), ans = e.answers; let cur = 0, chain = Promise.resolve(), pending = null, closing = false;
    const clock = h('strong', { class: 'clock', role: 'timer' }), saved = h('span', { class: 'muted', 'aria-live': 'polite' }), box = h('div', { class: 'exam-one' });
    const filled = q => stage === 1 ? ans[q.n] !== undefined && ans[q.n] !== '' : !!(ans[q.n]?.text?.trim() || ans[q.n]?.photos?.length);
    const dots = e.items.map((q, i) => h('button', { type: 'button', onclick: () => draw(i) }, String(q.n)));
    const paint = () => dots.forEach((b, i) => { b.className = 'num' + (filled(e.items[i]) ? ' done' : '') + (i === cur ? ' cur' : ''); if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    const follow = () => { const b = dots[cur], n = b.parentElement; if (n) n.scrollTo({ left: b.offsetLeft - n.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); };
    const send = q => { chain = chain.then(async () => { try { await api('PUT', '/api/sert/exams/' + id, { n: q.n, stage, answer: ans[q.n] ?? null }); saved.textContent = 'Saqlandi'; saved.className = 'muted'; q.dirty = false; } catch (x) { q.dirty = true; saved.textContent = 'Saqlanmadi: ' + x.message; saved.className = 'error'; } }); return chain; };
    const later = q => { q.dirty = true; clearTimeout(pending?.t); if (pending && pending.q !== q) send(pending.q); saved.textContent = 'Saqlanmoqda…'; pending = { q, t: setTimeout(() => { pending = null; send(q); }, 900) }; };
    const flush = async () => { if (pending) { clearTimeout(pending.t); pending = null; } await chain; for (const q of e.items) if (q.dirty) await send(q); };
    const finish = async ask => {
      const left = e.items.filter(q => !filled(q)).length;
      if (ask && !confirm((left ? `${left} ta topshiriq javobsiz qoldi. ` : '') + (stage === 1 ? 'Test qismi topshirilsinmi? Keyin unga qaytib bo\'lmaydi.' : 'Yozma ish topshirilsinmi?'))) return;
      await flush();
      if (ask && e.items.some(q => q.dirty)) throw new Error("Javoblar saqlanmadi. Internetni tekshirib, qayta bosing.");
      closing = true; await next(String(stage)); };
    const tick = () => {
      const s = Math.max(0, Math.round((e.ends - Date.now() - shift) / 1000));
      clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; clock.classList.toggle('low-time', s < 300);
      if (s === 0 && !closing) { closing = true; toast('Vaqt tugadi'); finish(false).catch(x => { closing = false; toast(x.message, true); }); }
    };
    function draw(i) {
      cur = i; const q = e.items[i]; paint(); follow();
      box.replaceChildren(h('div', { class: 'panel swap' }, h('p', { class: 'muted' }, `${q.n}-topshiriq` + (stage === 2 ? `, ${q.bands.reduce((a, b) => a + b.max, 0)} ball` : '')), head(q), stage === 1 ? asker(q, ans[q.n], v => { ans[q.n] = v; paint(); q.type === 'o1' ? later(q) : send(q); }) : essay(q)),
        h('div', { class: 'row' }, h('button', { disabled: i === 0, onclick: () => draw(i - 1) }, '← Oldingi'), i + 1 < e.items.length ? h('button', { class: 'primary', onclick: () => draw(i + 1) }, 'Keyingi →') : h('button', { class: 'primary', onclick: act(() => finish(true)) }, 'Yakunlash')));
    }
    function essay(q) {
      const a = ans[q.n] ??= { text: '', photos: [] }; a.photos ??= [];
      const t = h('textarea', { rows: '10', maxlength: 20000, 'aria-label': 'Yechim', placeholder: "Yechimni band raqamlari bilan yozing yoki daftardagi yechimni rasmga olib yuklang", oninput: () => { a.text = t.value; paint(); later(q); } }); t.value = a.text ?? '';
      const pics = h('div', { class: 'shots' }), file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
      const show = () => { pics.replaceChildren(...a.photos.map((p, i) => h('figure', {}, h('a', { href: p, target: '_blank', rel: 'noopener' }, h('img', { src: p, alt: `${i + 1}-rasm` })), h('button', { type: 'button', class: 'quiet danger', onclick: () => { a.photos.splice(i, 1); show(); send(q); } }, 'Olib tashlash')))); paint(); };
      const add = h('button', { type: 'button', onclick: () => file.click() }, 'Yechim rasmini yuklash');
      file.onchange = async () => { add.disabled = true; try { for (const f of [...file.files]) { if (a.photos.length >= 6) throw new Error("Bitta masalaga 6 tagacha rasm yuklanadi"); add.textContent = 'Yuklanmoqda…'; a.photos.push((await api('POST', '/api/sert/upload', await shrink(f))).url); await send(q); show(); } } catch (x) { toast(x.message, true); } finally { file.value = ''; add.disabled = false; add.textContent = 'Yechim rasmini yuklash'; } };
      show();
      return h('div', { class: 'essay' }, h('ol', {}, q.bands.map(b => h('li', {}, b.text, ' ', h('small', { class: 'muted' }, `(${b.max} ball, ${b.kind === 'M' ? 'usul' : 'hisob'})`)))), t, pics, file, add);
    }
    main.replaceChildren(h('div', { class: 'exam-bar' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, stage === 1 ? 'Test qismi' : 'Yozma ish'), saved, clock, h('button', { onclick: act(() => finish(true)) }, 'Yakunlash')), h('nav', { class: 'nums', 'aria-label': 'Topshiriqlar' }, dots)), box);
    draw(0); tick(); const iv = setInterval(tick, 500);
    const warn = x => { if (pending || e.items.some(q => q.dirty)) x.preventDefault(); }; addEventListener('beforeunload', warn);
    ctx.setCleanup(() => { clearInterval(iv); removeEventListener('beforeunload', warn); if (!closing) flush(); });
  }
}

/** Telefon surati bir necha MB bo'ladi: o'qiladigan holda kichraytiramiz. */
async function shrink(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error("Bu rasm ochilmadi. JPG yoki PNG yuklang."); }
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Rasm tayyorlanmadi')), 'image/jpeg', .85));
}

const work = a => [a?.text?.trim() && h('p', { class: 'answer' }, lines(a.text)), a?.photos?.length > 0 && h('div', { class: 'shots' }, a.photos.map((p, i) => h('a', { href: p, target: '_blank', rel: 'noopener' }, h('img', { src: p, alt: `Yechim, ${i + 1}-rasm` }))))];

/** Tugagan imtihon tahlili. grade berilsa, ustoz ball qo'yadi. */
function review(main, e, back, grade) {
  const test = e.items.filter(q => q.stage === 1), wr = e.items.filter(q => q.stage === 2), by = {};
  for (const q of test) { const s = by[q.block] ??= { n: 0, ok: 0 }; s.n++; if (q.ok) s.ok++; }
  const only = h('input', { type: 'checkbox', onchange: () => list.classList.toggle('only-wrong', only.checked) });
  const inputs = {}, note = h('textarea', { rows: '3', maxlength: 3000 }); note.value = e.note ?? '';
  const list = h('div', { class: 'review' }, test.map(q => { const a = e.answers[q.n], none = a === undefined || a === '';
    return h('details', { class: q.ok ? 'yes' : 'nope' }, h('summary', {}, h('b', {}, String(q.n)), h('span', { class: 'grow' }, q.text), h('small', {}, q.ok ? "to'g'ri" : none ? 'javobsiz' : 'xato')),
      q.lead && h('p', { class: 'muted' }, q.lead), !q.ok && !none && h('p', {}, 'Berilgan javob: ', q.type === 'o1' ? a : `${LET[a]}) ${q.options[a]}`), h('p', {}, h('strong', {}, "To'g'ri javob: "), rightText(q)), q.why && h('p', {}, q.why)); }));
  main.replaceChildren(back, h('div', { class: 'head' }, h('h1', {}, grade ? `${e.name}: sinov imtihoni` : 'Imtihon tahlili'), h('p', { class: 'muted' }, day(e.started))),
    h('section', { class: 'facts' }, h('div', {}, h('b', {}, `${e.score} / ${e.total}`), h('span', {}, 'test qismi')), h('div', {}, h('b', {}, e.written === null ? '…' : `${e.written} / 75`), h('span', {}, e.written === null ? 'yozma ish tekshirilmoqda' : 'yozma ish'))),
    e.note && !grade && h('p', { class: 'warn' }, h('strong', {}, 'Ustoz izohi: '), lines(e.note)),
    h('h2', {}, "Bo'limlar bo'yicha"), h('div', { class: 'bars' }, Object.entries(by).map(([b, s]) => h('div', {}, grade ? h('span', {}, e.names[b]) : h('a', { href: '#/sert/bolim/' + b }, e.names[b]), h('div', { class: 'meter', style: { '--p': pct(s) + '%' } }), h('b', {}, `${s.ok} / ${s.n}`)))),
    h('h2', {}, 'Yozma ish'), h('form', { class: 'written', onsubmit: act(async () => {
      const r = await api('PUT', '/api/admin/sert/exams/' + e.id, { note: note.value, grades: Object.fromEntries(wr.map(q => [q.n, inputs[q.n].map(i => i.value === '' ? null : Number(i.value))])) });
      toast(`Baholandi: ${r.written} / 75`); review(main, { ...e, written: r.written, note: note.value }, back, grade); main.querySelector('.written').scrollIntoView();
    }) }, wr.map(q => { inputs[q.n] = []; const a = e.answers[q.n];
      return h('section', { class: 'panel' }, h('h3', {}, `${q.n}-topshiriq`), h('p', {}, q.text), work(a).some(Boolean) ? work(a) : h('p', { class: 'muted' }, 'Yechim yozilmagan.'),
        h('ol', { class: 'bands' }, q.bands.map((b, i) => { const g = e.grades?.[q.n]?.[i];
          return h('li', {}, h('strong', {}, b.text), h('p', {}, 'Namuna: ', b.solution), grade ? h('label', { class: 'row' }, `Ball (0–${b.max}, ${b.kind === 'M' ? 'usul' : 'hisob'})`, inputs[q.n][i] = h('input', { type: 'number', min: '0', max: String(b.max), required: true, value: g ?? (work(a).some(Boolean) ? '' : 0) })) : h('small', { class: 'muted' }, g === undefined ? `${b.max} ball` : `${g} / ${b.max} ball`)); }))); }),
      grade && [field("O'quvchiga izoh", note), h('button', { type: 'submit', class: 'primary' }, 'Bahoni saqlash')]),
    h('h2', {}, 'Test savollari'), h('label', { class: 'check' }, only, ' Faqat xatolar'), list);
}

// ---------- Sertifikat ustozi ----------
export const SERT_TABS = [['imtihonlar', 'Imtihonlar'], ['osish', "O'sish"], ['savollar', 'Savollar'], ['konspekt', 'Konspekt']];

async function exams(box, id) {
  if (id) return review(box, await api('GET', '/api/admin/sert/exams/' + id), h('a', { class: 'back', href: '#/ustoz/imtihonlar' }, '← Imtihonlar'), true);
  const { exams: all } = await api('GET', '/api/admin/sert'), wait = all.filter(e => e.waiting);
  const row = e => h('li', {}, h('span', { class: 'grow' }, h('strong', {}, e.name), h('small', { class: 'muted' }, ` ${e.class}, ${day(e.started)}`)), e.state === 'tugadi' ? [h('span', { class: 'score ' + tone(100 * e.score / e.total) }, `Test ${e.score} / ${e.total}`), h('span', {}, written(e)), h('a', { href: '#/ustoz/imtihonlar/' + e.id }, e.waiting ? 'Baholash' : "Ko'rish")] : h('span', { class: 'muted' }, STATE[e.state]));
  box.replaceChildren(h('h2', {}, `Baholash kerak (${wait.length} ta)`), wait.length ? h('ul', { class: 'rows' }, wait.map(row)) : h('p', { class: 'muted' }, "Hozir tekshiriladigan yozma ish yo'q."),
    h('h2', {}, 'Barcha imtihonlar'), all.length ? h('ul', { class: 'rows' }, all.map(row)) : h('p', { class: 'empty' }, "Hali hech kim sinov imtihoni topshirmagan."));
}

async function growth(box) {
  const { students, blocks, exams: all } = await api('GET', '/api/admin/sert');
  if (!students.length) { box.replaceChildren(h('p', { class: 'empty' }, "Sertifikat o'quvchilari hali yo'q.")); return; }
  box.replaceChildren(h('p', { class: 'muted' }, "Har bir bo'limda to'g'ri javoblar ulushi (mashq va imtihonlar birga). Qizil: shu bo'limni qayta tushuntirish kerak."),
    h('div', { class: 'scroll' }, h('table', { class: 'heat' }, h('thead', {}, h('tr', {}, h('th', {}, "O'quvchi"), blocks.map(b => h('th', { title: b.name }, `${b.id}-bo'lim`)), h('th', {}, 'Eng yaxshi test'))),
      h('tbody', {}, students.map(s => { const best = Math.max(-1, ...all.filter(e => e.user === s.id && e.state === 'tugadi').map(e => e.score)); return h('tr', {}, h('td', {}, h('a', { href: '#/ustoz/oquvchi/' + s.id }, s.name)), blocks.map(b => h('td', {}, s.stat[b.id] ? h('span', { class: 'score ' + tone(pct(s.stat[b.id])) }, pct(s.stat[b.id]) + '%') : h('span', { class: 'muted' }, 'yo\'q'))), h('td', {}, best < 0 ? h('span', { class: 'muted' }, "yo'q") : `${best} / 40`)); })))),
    h('ol', { class: 'legend' }, blocks.map(b => h('li', {}, b.name))));
}

async function notes(box) {
  const { blocks } = await api('GET', '/api/admin/sert'), t = h('textarea', { rows: '22' });
  const s = h('select', {}, blocks.map(b => h('option', { value: String(b.id) }, `${b.id}. ${b.name}`))), fill = () => { t.value = blocks.find(b => b.id === Number(s.value)).body; };
  s.onchange = fill; fill();
  box.replaceChildren(h('form', { class: 'panel', onsubmit: act(async () => { await api('PUT', '/api/admin/sert/blocks/' + s.value, { body: t.value }); blocks.find(b => b.id === Number(s.value)).body = t.value; toast('Konspekt saqlandi'); }) },
    field("Bo'lim", s), field('Matn. Sarlavha oldiga ## qo\'ying, ro\'yxat qatori oldiga - belgisini.', t), h('button', { type: 'submit', class: 'primary' }, 'Saqlash')));
}

async function questions(box, arg, state = { block: 1, edit: null }) {
  const { questions: all, names } = await api('GET', '/api/admin/sert/questions'), q = state.edit;
  const sel = h('select', {}, Object.entries(names).map(([k, n]) => h('option', { value: k }, `${k}. ${n}`))); sel.value = String(state.block);
  sel.onchange = () => questions(box, arg, { block: Number(sel.value), edit: null });
  const list = all.filter(x => x.block === state.block), TYPE = { y1: 'Test', y2: 'Moslashtirish', o1: 'Qisqa javob', o2: 'Yozma ish' };
  const redo = edit => questions(box, arg, { block: state.block, edit });
  box.replaceChildren(field("Bo'lim", sel), questionForm(state.block, q, () => redo(null)),
    h('h2', {}, `Savollar (${list.length} ta)`), h('ul', { class: 'rows' }, list.map(x => h('li', {}, h('span', { class: 'grow' }, x.text, h('small', { class: 'muted' }, ` ${TYPE[x.type]}${x.slot ? ', ' + x.slot + '-topshiriq' : ''}`)),
      h('button', { class: 'quiet', onclick: act(async () => { await redo(x); box.scrollIntoView(); }) }, 'Tahrirlash'),
      h('button', { class: 'quiet danger', onclick: act(async () => { if (!confirm("Savol o'chirilsinmi? Topshirilgan imtihonlardagi nusxasi saqlanadi.")) return; await api('DELETE', '/api/admin/sert/questions/' + x.id); await redo(null); }) }, "O'chirish")))));
}

function questionForm(block, q, done) {
  const area = (v, rows = 2) => { const t = h('textarea', { rows: String(rows) }); t.value = v ?? ''; return t; }, inp = (v, p) => h('input', { value: v ?? '', placeholder: p, maxlength: 400 });
  const text = area(q?.text, 3), why = area(q?.why), parts = h('div', { class: 'editor' }); let read;
  const pick = (opts, v) => { const s = h('select', {}, opts.map((o, i) => h('option', { value: String(i) }, o))); s.value = String(v ?? 0); return s; };
  function y1() { const o = [0, 1, 2, 3].map(i => inp(q?.options?.[i], `${LET[i]} javob`)), c = pick(['A', 'B', 'C', 'D'], q?.correct);
    parts.replaceChildren(...o.map((x, i) => field(LET[i], x)), field("To'g'ri javob", c)); read = () => ({ options: o.map(x => x.value), correct: Number(c.value) }); }
  function y2() { const L = [...'ABCDEF'], o = L.map((_, i) => inp(q?.options?.[i], `${L[i]} variant`)), it = [0, 1, 2].map(i => [inp(q?.items?.[i]?.[0], `${33 + i}-topshiriq`), pick(L, q?.items?.[i]?.[1])]);
    parts.replaceChildren(...o.map((x, i) => field(L[i], x)), ...it.map(([a, b], i) => h('div', { class: 'row' }, field(`${33 + i}-topshiriq matni`, a), field('Javobi', b)))); read = () => ({ options: o.map(x => x.value), items: it.map(([a, b]) => [a.value, Number(b.value)]) }); }
  function p9() {
    const type = pick(['Qisqa javobli (36–40)', 'Yozma ish: 41-topshiriq, 30 ball', 'Yozma ish: 42-topshiriq, 35 ball', 'Yozma ish: 43-topshiriq, 10 ball'], q?.slot ? q.slot - 40 : 0), sub = pick(SUBS, (q?.sub ?? 1) - 1), in2 = h('div', { class: 'editor' }); let get;
    const body = () => {
      if (type.value === '0') { const a = inp(q?.answers?.join(' | '), "masalan, 122,4. Bir nechta bo'lsa | bilan ajrating"); in2.replaceChildren(field("To'g'ri javob", a)); get = () => ({ type: 'o1', answers: a.value.split('|').map(x => x.trim()).filter(Boolean) }); return; }
      const rows = [], wrap = h('div', { class: 'editor' }), addBand = b => { const r = { kind: pick(['Usul (M)', 'Hisob (A)'], b?.kind === 'A' ? 1 : 0), max: h('input', { type: 'number', min: '1', max: '35', value: b?.max ?? '' }), text: area(b?.text), sol: area(b?.solution) }; rows.push(r);
        const el = h('div', { class: 'panel' }, h('div', { class: 'row' }, field('Turi', r.kind), field('Ball', r.max), h('button', { type: 'button', class: 'quiet danger', onclick: () => { rows.splice(rows.indexOf(r), 1); el.remove(); } }, 'Bandni olib tashlash')), field('Band sharti', r.text), field('Namuna yechim', r.sol)); wrap.append(el); };
      (q?.bands ?? [null, null, null]).forEach(addBand); in2.replaceChildren(wrap, h('button', { type: 'button', onclick: () => addBand() }, "Band qo'shish"));
      get = () => ({ type: 'o2', slot: 40 + Number(type.value), bands: rows.map(r => ({ kind: r.kind.value === '0' ? 'M' : 'A', max: Number(r.max.value), text: r.text.value, solution: r.sol.value })) });
    };
    type.onchange = body; parts.replaceChildren(h('div', { class: 'row' }, field('Turi', type), field('Mavzusi', sub)), in2); body(); read = () => ({ ...get(), sub: Number(sub.value) + 1 });
  }
  block <= 7 ? y1() : block === 8 ? y2() : p9();
  const form = h('form', { class: 'panel', onsubmit: act(async () => { const d = { block, text: text.value, why: why.value, ...read() }; q ? await api('PUT', '/api/admin/sert/questions/' + q.id, d) : await api('POST', '/api/admin/sert/questions', d); toast(q ? 'Saqlandi' : "Savol qo'shildi"); await done(); }) },
    h('h2', {}, q ? 'Savolni tahrirlash' : 'Yangi savol'), field('Savol matni', text), parts, field("Izoh (javobdan keyin ko'rinadi)", why), h('div', { class: 'row' }, h('button', { type: 'submit', class: 'primary' }, q ? 'Saqlash' : "Qo'shish"), q && h('button', { type: 'button', class: 'quiet', onclick: act(done) }, 'Bekor qilish')));
  return q ? form : h('details', { class: 'adder' }, h('summary', {}, "+ Yangi savol qo'shish"), form);
}
export const sertAdmin = { imtihonlar: exams, osish: growth, savollar: questions, konspekt: notes };
