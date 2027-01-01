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

/** Kirish sahifasining manzarasi: qorli o'rmonda quyosh botishi. Rasmi winter.css da. */
export const winterScene = () => h('div', { class: 'winter-scene', 'aria-hidden': 'true' });
