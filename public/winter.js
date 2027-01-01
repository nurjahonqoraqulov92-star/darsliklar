/** Qishki bezak: 1-dekabrdan fevral oxirigacha o'zi yoqiladi. Ko'rinishi winter.css da, hammasi .winter ichida. */
import { h, calm } from './ui.js';

export const isWinter = d => [11, 0, 1].includes(d.getMonth());

/** Manzilga ?qish=0 yoki ?qish=1 qo'shib, ikkala ko'rinishni istalgan kuni solishtirish mumkin. */
export const winterOn = (d, search = '') => { const q = new URLSearchParams(search).get('qish'); return q === '1' || (q !== '0' && isWinter(d)); };

const season = typeof document !== 'undefined' && winterOn(new Date(), location.search);
export let winter = season;
/** Har kim bezakni o'zi uchun sozlamalardan o'chirib qo'ya oladi. */
export function decor(on) { winter = season && on; document.body.classList.toggle('winter', winter); }
if (season) decor(true);

/** el ichida, matn ortida qor yog'diradi. Ekrandan chiqsa yoki sahifa almashsa, o'zi to'xtaydi. */
export function snow(el, max = 90) {
  if (!winter || calm()) return el;
  const cv = h('canvas', { class: 'snow', 'aria-hidden': 'true' }), c = cv.getContext('2d');
  let W = 0, H = 0, flakes = [], raf = 0, last = 0, wasIn = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  // Yaqin qor yirik va tez, uzoqdagisi mayda va sekin
  const make = y => { const z = Math.random() ** 2; return { x: rnd(0, W), y, z, r: .9 + z * 2.6, v: 16 + z * 46, a: rnd(4, 16), f: rnd(.3, .9), p: rnd(0, 6.3) }; };
  const size = () => {
    const w = cv.clientWidth, t = cv.clientHeight; if (!w || !t || (w === W && t === H)) return;
    const k = Math.min(devicePixelRatio || 1, 1.5);
    W = w; H = t; cv.width = W * k; cv.height = H * k; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#fff';
    flakes = Array.from({ length: Math.min(max, Math.round(W * H / 5200)) }, () => make(rnd(0, H)));
  };
  const frame = t => {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    c.clearRect(0, 0, W, H);
    for (const s of flakes) {
      s.y += s.v * dt; s.x += (6 + s.z * 10) * dt;
      if (s.y > H + 5) Object.assign(s, make(-5));
      if (s.x > W + 20) s.x = -20;
      c.globalAlpha = .45 + s.z * .5;
      c.beginPath(); c.arc(s.x + Math.sin(t / 1000 * s.f + s.p) * s.a, s.y, s.r, 0, 6.3); c.fill();
    }
    raf = requestAnimationFrame(frame);
  };
  const ro = new ResizeObserver(size);
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) { wasIn = true; size(); last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (wasIn && !cv.isConnected) { io.disconnect(); ro.disconnect(); }
  });
  io.observe(cv); ro.observe(cv);
  el.prepend(cv);
  return el;
}

// ---------- Kirish sahifasining manzarasi ----------
const n1 = n => +n.toFixed(1);
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
/** Har safar bir xil "tasodifiy" son: manzara doim bir xil chiqadi. */
const noise = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Qorli archa. (x, y) tanasining tagi, s kattaligi. */
export function pine(x, y, s, dark, light, white) {
  const tier = (w, t, b, k) => { // eni, tepasi, pasti
    const q = b - t, e = k % 2 ? 1 : -1;
    return `<path d="M0 ${t}C${n1(w * .16)} ${n1(t + q * .5)} ${n1(w * .55)} ${n1(b - q * .16)} ${w} ${b}Q${n1(w * .72)} ${b + 5} ${n1(w * .55)} ${b + 1}Q${n1(w * .3)} ${b + 11} 0 ${b + 5}Q${n1(-w * .3)} ${b + 11} ${n1(-w * .55)} ${b + 1}Q${n1(-w * .72)} ${b + 5} ${-w} ${b}C${n1(-w * .55)} ${n1(b - q * .16)} ${n1(-w * .16)} ${n1(t + q * .5)} 0 ${t}z" fill="${dark}"/>
    <path d="M0 ${t}C${n1(-w * .16)} ${n1(t + q * .5)} ${n1(-w * .55)} ${n1(b - q * .16)} ${-w} ${b}Q${n1(-w * .72)} ${b + 5} ${n1(-w * .55)} ${b + 1}Q${n1(-w * .3)} ${b + 11} 0 ${b + 5}z" fill="${light}"/>
    <path d="M0 ${t - 3}C${n1(w * .16)} ${n1(t + q * .46)} ${n1(w * .55)} ${n1(b - q * .22)} ${n1(w * .97)} ${b - 2}Q${n1(w * .66)} ${n1(b - q * .1)} ${n1(w * .5)} ${n1(b - q * .3)}Q${n1(w * .3)} ${n1(b - q * .04)} ${n1(w * .12 * e)} ${n1(b - q * .36)}Q${n1(-w * .2)} ${n1(b - q * .06)} ${n1(-w * .42)} ${n1(b - q * .26)}Q${n1(-w * .66)} ${n1(b - q * .06)} ${n1(-w * .97)} ${b - 2}C${n1(-w * .55)} ${n1(b - q * .22)} ${n1(-w * .16)} ${n1(t + q * .46)} 0 ${t - 3}z" fill="${white}"/>`;
  };
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-9" y="-34" width="18" height="38" fill="#4a3428"/>${tier(84, -124, -28, 0)}${tier(68, -178, -84, 1)}${tier(51, -226, -138, 2)}${tier(33, -266, -192, 3)}</g>`;
}

/** Uzoqdagi o'rmon: oddiy soyalar qatori. */
const forest = (from, to, y, step, tall, fill, k) => `<path fill="${fill}" d="M${from} ${y + 60}${range(Math.ceil((to - from) / step), i => {
  const x = from + i * step, t = tall * (.6 + noise(i + k) * .6), b = y + Math.sin((x + k * 90) / 170) * 16, w = step * .8;
  return `L${n1(x - w)} ${n1(b)}L${n1(x - w * .42)} ${n1(b - t * .42)}L${n1(x - w * .6)} ${n1(b - t * .4)}L${x} ${n1(b - t)}L${n1(x + w * .6)} ${n1(b - t * .4)}L${n1(x + w * .42)} ${n1(b - t * .42)}L${n1(x + w)} ${n1(b)}`;
})}L${to} ${y + 60}z"/>`;

/** Qizilishton qayin tanasini cho'qiydi. Tanasi chapda, x = 0 da. */
const woodpecker = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M15 36L1 92l10-4 5 8 16-50z" fill="#1c2430"/><path d="M12 34c-6 10-3 20 6 24l14-10z" fill="#d8352f"/>
  <path d="M8-42C-4-10-2 26 14 42c16 6 32-8 34-34 2-24-8-46-22-54z" fill="#f4ecdf"/>
  <path d="M22-50c24 10 34 34 28 62-4 20-16 36-28 52C16 40 14 6 18-20z" fill="#1c2430"/>
  <path d="M27-22c8 8 11 22 7 36-8-6-12-22-7-36z" fill="#fff"/><path d="M27 26l16 5M25 37l13 5M23 48l9 4" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  <path d="M8 8C2 6-4 8-8 12M9 18c-6-2-12 0-16 5" fill="none" stroke="#5b6470" stroke-width="4" stroke-linecap="round"/>
  <g class="w-peck"><path d="M1-66l-31 5 31 6z" fill="#5b6470"/><circle cx="17" cy="-61" r="20" fill="#1c2430"/><path d="M2-60c4-10 18-12 26-4-2 12-18 16-26 4z" fill="#f8f3ea"/><path d="M20-81c12 0 20 10 18 25-8-2-16-12-18-25z" fill="#d8352f"/><circle cx="10" cy="-68" r="3.6" fill="#fff"/><circle cx="9.4" cy="-68" r="2" fill="#10151c"/></g></g>`;

const snowman = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
  <ellipse cx="10" cy="4" rx="118" ry="15" fill="#a9c6df"/>
  <path d="M-58-120C-92-134-108-152-126-160M-104-151l-6-20M-112-154l-20 6" fill="none" stroke="#5a3d2b" stroke-width="7" stroke-linecap="round"/>
  <circle cy="-56" r="66" fill="url(#w-ball)"/><circle cy="-142" r="48" fill="url(#w-ball)"/>
  <g class="w-look"><path d="M54-140c24 0 38-14 52-30" fill="none" stroke="#5a3d2b" stroke-width="7" stroke-linecap="round"/>
  <path d="M104-168l14-20" stroke="#2f3f57" stroke-width="10" stroke-linecap="round"/><circle cx="134" cy="-212" r="29" fill="#cfeaff" opacity=".55"/><circle cx="134" cy="-212" r="29" fill="none" stroke="#ffc940" stroke-width="7"/>
  <g class="w-turn" style="transform-origin:134px -212px">${range(6, i => `<path d="M134-212v-19M134-224l-5-5M134-224l5-5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" transform="rotate(${i * 60} 134 -212)"/>`)}</g></g>
  <circle cy="-216" r="38" fill="url(#w-ball)"/>
  <circle cx="-9" cy="-222" r="4.6" fill="#1c2430"/><circle cx="17" cy="-222" r="4.6" fill="#1c2430"/><path d="M5-214l36 7-35 7z" fill="#ff8a3c"/><path d="M-10-198q13 11 27 1" fill="none" stroke="#1c2430" stroke-width="3.6" stroke-linecap="round"/>
  <circle cx="4" cy="-150" r="5" fill="#1c2430"/><circle cx="5" cy="-130" r="5" fill="#1c2430"/>
  <g class="w-scarf"><path d="M-24-184c-10 22-12 44-6 66l22-4c-4-20-2-38 6-56z" fill="#b92c3b"/><path d="M-31-128l22-4" stroke="#fff" stroke-width="5"/></g>
  <path d="M-34-194c20 16 50 16 68 0l5 15c-22 18-56 18-78 0z" fill="#d93a4a"/>
  <path d="M-38-232c2-40 74-40 76 0z" fill="#1c9c62"/><path d="M-42-234q42-16 84 0v12q-42-15-84 0z" fill="#e2f4ea"/><circle cy="-268" r="11" fill="#e2f4ea"/></g>`;

const birch = () => `<path d="M88 910C96 640 92 300 104-20h64c-2 330 2 640 16 930z" fill="#eef1f0"/><path d="M142-20c2 330 2 640 6 930h36C170 620 166 310 168-20z" fill="#c3d0d9"/>
  ${range(17, i => { const y = 20 + i * 51, l = 14 + noise(i) * 26, left = i % 3; return `<path d="${left ? `M${n1(100 - i * .5)} ${y}q${n1(l * .6)}-3 ${n1(l)} 3q${n1(-l * .5)} 6 ${n1(-l)} 4z` : `M${n1(171 + i * .5)} ${y}q${n1(-l * .6)}-3 ${n1(-l)} 2q${n1(l * .5)} 7 ${n1(l)} 5z`}" fill="#2b3440"/>`; })}
  <path d="M106 236C60 214 20 214-20 190v-16c44 18 84 18 126 34z" fill="#c3d0d9"/><path d="M106 206C64 188 24 192-20 172v-13c20 2 34 7 52 7 20 0 28 8 44 11 14 2 22 10 30 15z" fill="#fff"/>
  <path d="M164 316c40-26 74-30 122-58M226 283c18-1 34 4 50 1" fill="none" stroke="#b4c3cf" stroke-width="13" stroke-linecap="round"/><path d="M168 304c22-20 40-21 58-31s34-16 58-25c4 8-10 15-20 20-20 6-30 12-44 17-20 6-34 14-50 27z" fill="#fff"/>`;

const star = i => { const x = noise(i) * 1440, y = noise(i + 50) ** 1.4 * 430; return `<circle ${i % 6 ? '' : `class="w-star" style="--d:${n1(-i * .37)}s" `}cx="${n1(x)}" cy="${n1(y)}" r="${n1(.8 + noise(i + 99) * 1.4)}"/>`; };

/** Tungi qishki o'rmon. Faqat shu fayldagi o'zgarmas matndan yasaladi, foydalanuvchi matni kirmaydi. */
export function winterScene() {
  const box = h('div', { class: 'winter-scene', 'aria-hidden': 'true' });
  // Alohida qatlamlar: harakatlanganda faqat o'sha qatlam qayta chiziladi, telefon qiynalmaydi
  const layer = (cls, inside) => `<svg class="${cls}" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">${inside}</svg>`;
  box.innerHTML = layer('', `<defs>
    <linearGradient id="w-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0a1a3a"/><stop offset=".38" stop-color="#184a7c"/><stop offset=".66" stop-color="#5d9cc6"/><stop offset=".8" stop-color="#b9dcec"/></linearGradient>
    <linearGradient id="w-aur" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7dffd0" stop-opacity="0"/><stop offset=".72" stop-color="#5ff0bd" stop-opacity=".5"/><stop offset="1" stop-color="#5ff0bd" stop-opacity="0"/></linearGradient>
    <linearGradient id="w-aur2" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a59bff" stop-opacity="0"/><stop offset=".7" stop-color="#6fc3ff" stop-opacity=".4"/><stop offset="1" stop-color="#6fc3ff" stop-opacity="0"/></linearGradient>
    <radialGradient id="w-halo"><stop stop-color="#fff6d8" stop-opacity=".55"/><stop offset=".35" stop-color="#d9ecff" stop-opacity=".2"/><stop offset="1" stop-color="#d9ecff" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-ball" cx=".6" cy=".32" r=".8"><stop stop-color="#fff"/><stop offset=".55" stop-color="#eef5fb"/><stop offset="1" stop-color="#a9c6df"/></radialGradient>
    <linearGradient id="w-hill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e3eff8"/><stop offset="1" stop-color="#aecbe2"/></linearGradient>
    <linearGradient id="w-near" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e6eff7"/></linearGradient>
  </defs>
  <rect width="1440" height="900" fill="url(#w-sky)"/><g fill="#fff">${range(90, star)}</g>`)
  + layer('w-aurora', `<path d="M-60 190C160 60 330 250 560 130S980 60 1180 150s240 20 340-40v230c-120 60-220 100-360 60S820 330 600 400 200 330-60 430z" fill="url(#w-aur)"/>`)
  + layer('w-aurora two', `<path d="M-60 90C200 160 380 20 640 80s380 120 860-20v210c-300 90-560 90-800 40S240 330-60 300z" fill="url(#w-aur2)"/>`)
  + layer('', `<circle cx="612" cy="232" r="230" fill="url(#w-halo)"/><circle cx="612" cy="232" r="58" fill="#fdf7e3"/><g fill="#e8dfc3"><circle cx="592" cy="216" r="11"/><circle cx="630" cy="248" r="15"/><circle cx="634" cy="206" r="6"/><circle cx="596" cy="258" r="6"/></g>
  <path d="M-20 640L150 452l70 66 128-158 118 134 84-62 150 178 122-122 118 112 168-206 124 142 88-70 160 180v80H-20z" fill="#7ba6c9"/>
  <path d="M150 452l70 66 128-158 118 134 84-62 40 48-34 4-24-14-26 34-46-20-40 6-26-52-40 38-22-28-48 72-34-16-22 28-36-32-52 34zM1090 394l124 142 88-70 46 52-38-6-22 20-34-18-32 34-38-34-34 14-24-46-36 26-22-20-50 50-28-10z" fill="#e8f3fb"/>
  ${forest(-20, 1480, 636, 21, 92, '#4d7fa6', 3)}${forest(-20, 1480, 668, 29, 120, '#2f5f86', 40)}
  <path d="M-20 690c180-60 330-46 520-14s420 26 600-14 260-30 360-10v260H-20z" fill="url(#w-hill)"/>
  ${pine(316, 716, .62, '#1c5560', '#2a6d72', '#eef6fc')}${pine(398, 704, .82, '#1a4f5b', '#28686e', '#f3f9fd')}${pine(690, 712, .7, '#1c5560', '#2a6d72', '#eef6fc')}${pine(1010, 700, .8, '#1a4f5b', '#28686e', '#f3f9fd')}${pine(1130, 706, .62, '#1c5560', '#2a6d72', '#eef6fc')}
  <path d="M-20 768c160-54 300-44 470-14s330 34 520-12 330-40 490-4v180H-20z" fill="#d5e5f2"/>
  ${pine(258, 792, 1.18, '#123f47', '#1d5a5c', '#fff')}${pine(790, 784, 1.36, '#123f47', '#1d5a5c', '#fff')}${pine(1330, 790, 1.5, '#123f47', '#1d5a5c', '#fff')}
  <path d="M-20 828c190-60 400-44 600-14s420 22 880-34v140H-20z" fill="url(#w-near)"/>
  ${birch()}
  <path d="M-20 872c70-42 170-50 260-24 90 24 180 32 300 28 300-8 560-6 920-26v70H-20z" fill="#eaf2f9"/>`)
  + layer('', snowman(520, 842, .98) + woodpecker(182, 520, 1.12));
  return box;
}
