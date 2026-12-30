// Profil: rasm, natijalar. O'quvchining o'zi ham, ustoz ham shu ko'rinishdan foydalanadi.
import { h, api, toast, act, passwordForm } from './ui.js';
import { openChat } from './chat.js';

const COLORS = ['#0b7a75', '#2f7d32', '#1466a8', '#c2334d', '#9b2c7e', '#4647b8', '#9a5412'];
const icon = d => { const s = h('span', { class: 'ico', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24">${d}</svg>`; return s; };
const PERSON = '<circle cx="12" cy="8.2" r="4.4" fill="currentColor"/><path d="M2.6 24c.4-6.6 4.4-10.2 9.4-10.2s9 3.6 9.4 10.2z" fill="currentColor"/>';
const CAMERA = '<path d="M4 7h3.5l1.6-2.5h5.8L16.5 7H20a1.5 1.5 0 011.5 1.5v9.5A1.5 1.5 0 0120 19.5H4A1.5 1.5 0 012.5 18V8.5A1.5 1.5 0 014 7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/>';

/** Profil belgisi: rasm bo'lsa rasm, bo'lmasa ism bosh harfi yoki odam belgisi. */
export function avatar(u, { size = '', person = false } = {}) {
  const el = h('span', { class: 'avatar ' + size, style: { '--c': COLORS[u.id % COLORS.length] }, 'aria-hidden': 'true' });
  const plain = () => el.replaceChildren(person ? icon(PERSON) : u.name.trim()[0].toUpperCase());
  if (u.avatar) el.append(h('img', { src: u.avatar, alt: '', onerror: plain })); else plain();
  return el;
}

/** Suratdan kvadrat qirqib, kichraytiradi: yuz odatda yuqoriroqda bo'ladi. */
async function square(file) {
  let b; try { b = await createImageBitmap(file); } catch { throw new Error('Bu rasm ochilmadi. JPG yoki PNG tanlang.'); }
  const s = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = Math.min(480, s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(b, (b.width - s) / 2, (b.height - s) * .3, s, s, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Rasm tayyorlanmadi')), 'image/jpeg', .88));
}

const tone = p => p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low';
const when = t => t ? new Date(t).toLocaleDateString('ru-RU') : '';
const meter = p => h('div', { class: 'meter', style: { '--p': p + '%' } });
const big = (n, t) => h('div', {}, h('b', {}, n), h('span', {}, t));

/** Natijalar: ikkala tomonga bir xil ko'rinadi. */
export function progress(p, testLink = '') {
  const total = p.grades.reduce((a, g) => a + g.total, 0), done = p.grades.reduce((a, g) => a + g.done, 0);
  const s = p.sert, started = p.grades.filter(g => g.done);
  return [
    h('section', { class: 'facts' }, big(`${done} / ${total}`, 'mavzu testi ishlangan'), big(p.average === null ? '–' : p.average + '%', "o'rtacha natija"), big(String(p.game.score), `o'yin balli, ${p.game.images} ta rasm`),
      s && big(s.n ? Math.round(100 * s.ok / s.n) + '%' : '–', `sertifikat mashqi, ${s.n} ta javob`), s && big(s.best === null ? '–' : `${s.best} / 40`, `eng yaxshi sinov, ${s.exams} ta imtihon`)),
    h('section', { class: 'panel' }, h('h2', {}, "Sinflar bo'yicha"), started.length ? h('div', { class: 'bars short' }, started.map(g => h('div', {}, h('span', {}, `${g.grade}-sinf`), meter(100 * g.done / g.total), h('b', {}, `${g.done} / ${g.total}`)))) : h('p', { class: 'muted' }, 'Hali birorta mavzu testi ishlanmagan.')),
    s?.n > 0 && h('section', { class: 'panel' }, h('h2', {}, "Sertifikat bo'limlari"), h('div', { class: 'bars' }, s.blocks.filter(b => b.stat).map(b => { const k = Math.round(100 * b.stat.ok / b.stat.n); return h('div', {}, h('span', {}, b.name), meter(k), h('b', {}, k + '%')); }))),
    p.tests?.length > 0 && h('section', { class: 'panel' }, h('h2', {}, 'Ustoz testlari'), h('ul', { class: 'rows tight' }, p.tests.map(t => h('li', {}, h(testLink ? 'a' : 'span', { class: 'grow', href: testLink ? testLink + t.id : undefined }, t.title), h('small', { class: 'muted' }, when(t.ends)), h('span', { class: 'score ' + tone(100 * t.right / t.total) }, `${t.right} / ${t.total}`))))),
    p.recent.length > 0 && h('section', { class: 'panel' }, h('h2', {}, 'Oxirgi testlar'), h('ul', { class: 'rows tight' }, p.recent.map(r => h('li', {}, h('a', { class: 'grow', href: '#/dars/' + r.lesson_id }, r.title), h('small', { class: 'muted' }, when(r.at)), h('span', { class: 'score ' + tone(r.best) }, r.best + '%'))))),
  ];
}

/** Qidiruvli profil kartochkalari: sinf yoki guruh bo'yicha bo'linadi. */
export function peopleList(link, empty) {
  let all = []; const list = h('div', { class: 'groups' }), find = h('input', { type: 'search', placeholder: 'Ism yoki login', oninput: () => draw() });
  const group = s => s.role === 'teacher' ? 'Ustozlar' : s.class || 'Sinfsiz';
  const card = (s, i) => h('a', { class: 'card person', href: link + s.id, style: { '--i': i } }, avatar(s, { size: 'lg' }), h('strong', {}, s.name), h('code', {}, s.login),
    h('small', { class: 'muted' }, s.role === 'teacher' ? (s.track === 'sertifikat' ? 'Sertifikat ustozi' : 'Ustoz') : s.done ? `${s.done} ta test, o'rtacha ${s.average}%` : 'Hali test ishlamagan'));
  function draw() {
    const q = find.value.trim().toLowerCase(), hit = all.filter(s => (s.name + ' ' + s.login).toLowerCase().includes(q));
    list.replaceChildren(...[...new Set(hit.map(group))].map(c => { const g = hit.filter(s => group(s) === c); return h('section', {}, h('h2', {}, c, h('small', { class: 'muted' }, ` ${g.length} ta`)), h('div', { class: 'people' }, g.map(card))); }));
    if (!hit.length) list.replaceChildren(h('p', { class: 'empty' }, all.length ? 'Bunday odam topilmadi.' : empty));
  }
  return { find: h('label', { class: 'field' }, h('span', {}, 'Qidirish'), find), list, set: rows => { all = rows; draw(); } };
}

/** Operator uchun: hamma o'quvchi va ustozlar, faqat ko'rish. */
export async function peoplePage(main, id) {
  if (!id) {
    const p = peopleList('#/profillar/', "Hali hech kim yo'q."); p.set((await api('GET', '/api/support/people')).people);
    main.replaceChildren(h('div', { class: 'head' }, h('h1', {}, 'Profillar')), p.find, p.list); return;
  }
  const p = await api('GET', '/api/support/people/' + id), staff = p.role === 'teacher';
  main.replaceChildren(h('p', {}, h('a', { class: 'back', href: '#/profillar' }, '← Barcha profillar')),
    h('section', { class: 'panel person-head' }, avatar(p, { size: 'xl' }), h('div', {}, h('h1', {}, p.name),
      h('p', { class: 'muted' }, [staff ? 'Ustoz' : p.class, p.track === 'sertifikat' && 'sertifikat'].filter(Boolean).join(', '), '. Login: ', h('code', {}, p.login)),
      p.chat && h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/murojaat/' + p.id }, "Murojaatini ko'rish")))),
    h('div', {}, staff ? h('section', { class: 'facts' }, big(String(p.students), "o'quvchi")) : progress(p)));
}

/** O'z profili. onChange(rasm manzili) tepadagi belgini yangilaydi. */
export async function myProfile({ main, me, hero, onChange }) {
  const p = await api('GET', '/api/profile');
  const pic = h('div', { class: 'me-pic' }), file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const set = url => { me.avatar = p.avatar = url; onChange(url); draw(); };
  const choose = () => file.click();
  const drop = h('button', { type: 'button', onclick: act(async () => { if (!confirm("Profil rasmi olib tashlansinmi?")) return; await api('DELETE', '/api/avatar'); set(''); toast('Rasm olib tashlandi'); }) }, 'Rasmni olib tashlash');
  const pick = h('button', { type: 'button', class: 'primary', onclick: choose }, "Rasm qo'yish");
  function draw() {
    pic.replaceChildren(avatar(me, { size: 'xl', person: true }), h('button', { type: 'button', class: 'cam', 'aria-label': 'Profil rasmini almashtirish', title: 'Profil rasmini almashtirish', onclick: choose }, icon(CAMERA)));
    pick.textContent = me.avatar ? 'Rasmni almashtirish' : "Rasm qo'yish"; drop.hidden = !me.avatar;
  }
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    pick.disabled = true; pic.classList.add('busy');
    try { set((await api('POST', '/api/avatar', await square(f))).url); toast("Profil rasmi qo'yildi"); }
    catch (e) { toast(e.message, true); } finally { file.value = ''; pick.disabled = false; pic.classList.remove('busy'); }
  };
  draw();
  const operator = me.role === 'support', staff = operator || me.role === 'teacher';
  main.replaceChildren(
    hero(me.track === 'sertifikat' ? 's' : staff ? 6 : 5, pic, null, h('h1', {}, me.name),
      h('p', { class: 'tags' }, h('span', {}, operator ? 'Operator' : staff ? 'Ustoz profili' : "O'quvchi"), me.class && h('span', {}, me.class), me.track === 'sertifikat' && h('span', {}, 'Sertifikatga tayyorlov')),
      h('p', {}, 'Login: ', h('strong', {}, me.login)), h('div', { class: 'row' }, pick, drop, file)),
    h('div', { class: 'profile' }, h('div', {}, operator
      ? [h('section', { class: 'facts' }, big(String(p.waiting), 'ochiq murojaat')), h('p', {}, h('a', { class: 'btn', href: '#/murojaat' }, 'Murojaatlar'))]
      : staff ? [h('section', { class: 'facts' }, big(String(p.students), "o'quvchi"), big(String(p.lessons), 'dars'), big(String(p.videos), 'video')), h('p', {}, h('a', { class: 'btn', href: '#/ustoz/oquvchilar' }, "O'quvchilar profillari"))]
      : progress(p, '#/testlar/')),
    h('div', {}, !operator && h('section', { class: 'panel help' }, h('h2', {}, 'Yordam kerakmi?'), h('p', {}, "Saytda biror narsani tushunmasangiz, Jarvisdan so'rang. U tushuntira olmasa, operatorni chaqirasiz."), h('button', { type: 'button', class: 'primary', onclick: openChat }, "Jarvisdan so'rash")),
      passwordForm(me.login), h('p', { class: 'muted' }, operator ? '' : staff ? 'Profil rasmingizni operator ham ko\'radi.' : "Profil rasmingizni o'zingiz, ustozingiz va operator ko'radi. Parolni unutsangiz, ustoz yangisini yaratib beradi."))));
}
