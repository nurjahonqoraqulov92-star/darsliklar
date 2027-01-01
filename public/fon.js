/** Sayt orqasidagi manzara: qishda qorli o'rmon, qolgan paytda yashil bog'. Ranglari va joylashuvi fon.css da. */
import { h } from './ui.js';
import { pine } from './winter.js';

const n1 = n => +n.toFixed(1);
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
/** Har safar bir xil "tasodifiy" son: manzara doim bir xil chiqadi. */
const noise = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Uzoqdagi archazor: bitta yaxlit soya. */
const firs = (y, step, tall, cls, k) => `<path class="${cls}" d="M-20 ${y + 90}${range(Math.ceil(1480 / step), i => {
  const x = -20 + i * step, t = tall * (.55 + noise(i + k) * .65), b = y + Math.sin((x + k * 90) / 190) * 18, w = step * .78;
  return `L${n1(x - w)} ${n1(b)}L${n1(x - w * .4)} ${n1(b - t * .42)}L${n1(x - w * .58)} ${n1(b - t * .4)}L${n1(x)} ${n1(b - t)}L${n1(x + w * .58)} ${n1(b - t * .4)}L${n1(x + w * .4)} ${n1(b - t * .42)}L${n1(x + w)} ${n1(b)}`;
})}L1460 ${y + 90}z"/>`;

/** Uzoqdagi bargli o'rmon: dumaloq tepalar, orasi pastdan to'ldirilgan. */
const grove = (y, step, tall, cls, k) => {
  const trees = Array.from({ length: Math.ceil(1480 / step) + 1 }, (_, i) => { const x = -20 + i * step; return { x, r: tall * (.5 + noise(i + k) * .5), b: y + Math.sin((x + k * 90) / 190) * 18 }; });
  return `<g class="${cls}">${trees.map(t => `<ellipse cx="${n1(t.x)}" cy="${n1(t.b - t.r * .55)}" rx="${n1(t.r * .62)}" ry="${n1(t.r * .8)}"/>`).join('')}<path d="M-20 ${y + 90}${trees.map(t => `L${n1(t.x)} ${n1(t.b - t.r * .55)}`).join('')}V${y + 90}z"/></g>`;
};

/** Bitta barg: uchi yuqorida, tagi (0, 0) da. Yarmi to'qroq, o'rtasida tomiri bor. */
const leaf = (x, y, a, s, cls = '') => `<g class="${cls}" transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path class="f-l1" d="M0 0C-30-22-32-66 0-104 32-66 30-22 0 0z"/><path class="f-l2" d="M0 0C30-22 32-66 0-104z"/><path class="f-vein" d="M0 0V-92M0-26l-15-14M0-26l15-14M0-48l-15-14M0-48l15-14M0-68l-10-10M0-68l10-10"/></g>`;

/** Qirqquloq bargi: egilgan poyada juft bargchalar, uchiga qarab kichrayadi. */
const fern = (x, y, a, s, flip = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s * flip} ${s})"><path class="f-stem" d="M0 0C-6-90 10-190 74-262"/>${range(13, i => {
  const t = .1 + i * .068, u = 1 - t, px = 3 * u * u * t * -6 + 3 * u * t * t * 10 + t ** 3 * 74, py = 3 * u * u * t * -90 + 3 * u * t * t * -190 + t ** 3 * -262, l = 62 * (1 - t) ** .75 + 8, tilt = t * 26;
  return [-1, 1].map(d => `<path class="${d < 0 ? 'f-l1' : 'f-l2'}" transform="translate(${n1(px)} ${n1(py)}) rotate(${n1(d * 68 + tilt)})" d="M0 0C-9-${n1(l * .3)}-8-${n1(l * .7)} 0-${n1(l)} 8-${n1(l * .7)} 9-${n1(l * .3)} 0 0z"/>`).join('');
})}</g>`;

const daisy = (x, y, s, tall) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="f-stem" d="M0 0C-4-${tall * .4} 5-${tall * .7} 0-${tall}"/><g transform="translate(0 -${tall})">${range(10, i => `<ellipse class="f-petal" cy="-15" rx="5.4" ry="12" transform="rotate(${i * 36})"/>`)}<circle class="f-sun" r="7.5"/></g></g>`;

const butterfly = `<g class="f-fly"><g class="f-wing"><path class="f-w1" d="M0 0C10-34 52-42 50-14 49 6 20 8 0 2z"/><path class="f-w2" d="M0 2C18 4 40 14 30 30 20 42 4 22 0 6z"/></g><g class="f-wing r"><path class="f-w1" d="M0 0C-10-34-52-42-50-14-49 6-20 8 0 2z"/><path class="f-w2" d="M0 2C-18 4-40 14-30 30-20 42-4 22 0 6z"/></g><path class="f-body" d="M0-10V20M0-10q-3-10-9-13M0-10q3-10 9-13"/></g>`;

/** Qizilto'sh (snegir): qishda O'zbekistonga ham uchib keladi. */
const bullfinch = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
  <path d="M30 22l34 30-12 3-34-18z" fill="#26313d"/><path d="M-26-10C-30 22-8 42 14 38 36 34 40 8 26-14z" fill="#e2574c"/>
  <path d="M-4-22c26-8 46 14 44 46-12-2-30-10-38-24z" fill="#7d90a3"/><path d="M10 14c12 8 24 14 38 22l-8 4c-14-4-26-12-34-20z" fill="#26313d"/><path d="M8 12c8 6 16 10 24 13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  <path d="M-28-12C-32-36-14-46 2-42 16-38 20-24 12-16 2-8-14-4-28-12z" fill="#26313d"/><path d="M-27-28l-12 6 12 7z" fill="#3c4754"/><circle cx="-13" cy="-29" r="3.4" fill="#fff"/><circle cx="-13.6" cy="-29" r="2" fill="#0d1218"/>
  <path d="M-4 38v9M6 38v9" stroke="#4b3a31" stroke-width="3.4" stroke-linecap="round"/></g>`;

/** Bug'u: uzoqdagi tepalikda turadi. */
const deer = (x, y, s) => `<path class="f-deer" transform="translate(${x} ${y}) scale(${s})" d="M-46 0l3-44c-8-8-10-20-5-32 20-8 46-6 66-4 8-6 14-18 20-32-8-4-12-10-10-14 6 0 12 2 16 5-4-10-14-14-16-30 2-8 4-4 4 0 2 6 4 10 8 14-2-10-2-18 2-26 4 2 2 8 2 14 0 8 4 16 8 24 6-6 12-12 12-24 0-6 5-6 5 0 0 8-2 14-6 20 6-2 10-6 14-12 3-3 6 0 4 4-5 10-14 14-22 20 8 2 16 8 24 16 2 4-2 7-6 7-8 0-12 1-16 4-4 20-10 40-24 54l2 36h-7l-5-34c-16 2-32 2-46-1l-8 12 2 23h-7l-4-25 2-14-6 12-1 27z"/>`;

const svg = (cls, box, fit, inside) => `<svg class="${cls}" viewBox="${box}" preserveAspectRatio="${fit}">${inside}</svg>`;

/** Faqat shu fayldagi o'zgarmas matndan yasaladi, foydalanuvchi matni kirmaydi. */
export function backdrop() {
  const box = h('div', { id: 'fon', 'aria-hidden': 'true' });
  box.innerHTML = '<div class="f-glow"></div>'
  + svg('f-cloud', '0 0 1440 300', 'xMidYMin slice', `<path d="M90 150c8-34 52-44 74-20 18-40 82-38 94 4 34-10 60 12 58 38H64c-4-12 6-24 26-22z"/><path d="M980 96c6-26 40-34 58-16 14-30 64-30 74 4 26-8 46 8 46 28H960c-4-8 4-18 20-16z"/><path d="M560 226c6-20 30-26 44-12 12-22 48-22 56 4 20-6 34 6 34 20H546c-4-6 2-14 14-12z"/>`)
  + svg('f-land', '0 0 1440 560', 'xMidYMax slice', `
    <path class="f-hill1" d="M-20 300L128 150l64 58 120-142 112 120 86-58 146 160 118-112 110 98 158-188 118 130 92-64 228 220v220H-20z"/>
    <g class="qish"><path class="f-snow" d="M128 150l64 58 120-142 112 120 86-58 44 48-36 2-26-14-28 32-44-18-40 8-24-46-40 36-24-26-48 68-32-14-22 26-34-32-54 36zM1042 54l118 130 92-64 60 58-46-6-24 20-36-18-32 32-38-32-34 12-24-44-36 26-22-20-50 46-26-8z"/></g>
    <g class="qish">${firs(330, 24, 96, 'f-wood1', 3)}</g><g class="yoz">${grove(326, 40, 74, 'f-wood1', 3)}</g>
    <path class="f-hill2" d="M-20 352c200-58 360-40 560-6s420 22 900-34v260H-20z"/>
    <g class="qish">${deer(1034, 340, .5)}${deer(1112, 350, .36)}</g>
    <g class="qish">${firs(408, 34, 104, 'f-wood2', 40)}</g><g class="yoz">${grove(412, 56, 78, 'f-wood2', 40)}</g>
    <path class="f-hill3" d="M-20 446c170-52 320-44 500-12s340 34 530-10 300-36 450-4v160H-20z"/>
    <g class="yoz">${deer(1040, 432, .5)}${deer(1116, 434, .36)}</g>
    <path class="f-hill4" d="M-20 512c190-46 400-36 610-10s420 18 870-26v110H-20z"/>`)
  + svg('f-side left', '0 0 420 620', 'xMinYMax meet', `
    <g class="qish"><g class="f-in">${pine(306, 608, .92, 'var(--p1)', 'var(--p2)', '#fff')}</g>${pine(36, 596, 1.62, 'var(--p3)', 'var(--p4)', '#fff')}<path class="f-hill5" d="M0 588C110 566 190 604 300 606 350 607 390 616 420 622H0z"/></g>
    <g class="yoz"><g class="f-in">${fern(200, 624, 20, .92)}${daisy(322, 622, 1, 120)}</g>${fern(106, 624, 4, 1.3)}${fern(40, 624, -22, 1.5)}${fern(6, 630, 18, 1.28)}${leaf(92, 624, 34, 1.5)}${leaf(52, 628, -14, 1.9)}${leaf(20, 628, 24, 1.3)}${daisy(128, 622, .8, 92)}<path class="f-hill5" d="M0 602C120 590 210 608 300 612 350 614 390 618 420 622H0z"/></g>`)
  + svg('f-side right', '0 0 420 620', 'xMaxYMax meet', `
    <g class="qish"><g class="f-in">${pine(100, 612, .78, 'var(--p1)', 'var(--p2)', '#fff')}</g>${pine(372, 600, 1.36, 'var(--p3)', 'var(--p4)', '#fff')}<path class="f-hill5" d="M420 592C330 574 240 604 130 608 80 610 30 617 0 622H420z"/></g>
    <g class="yoz"><g class="f-in">${fern(220, 624, -18, .9, -1)}${daisy(92, 622, .9, 112)}</g>${fern(316, 624, -2, 1.24, -1)}${fern(386, 624, 20, 1.44, -1)}${leaf(330, 626, -30, 1.5)}${leaf(376, 628, 10, 1.8)}${leaf(408, 628, -22, 1.3)}${daisy(312, 622, .8, 96)}<path class="f-hill5" d="M420 602C320 590 220 608 130 612 80 614 30 618 0 622H420z"/></g>`)
  + svg('f-top', '60 -34 250 250', 'xMaxYMin meet', `
    <g class="qish"><path d="M310 40C250 62 200 64 132 104M214 72c-8 26-26 40-44 54M262 56c-22-16-40-20-62-24" fill="none" stroke="#7a6152" stroke-width="9" stroke-linecap="round"/><path d="M310 34C250 55 200 57 134 97M262 50c-22-15-40-19-60-23" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>${bullfinch(250, 12, .74)}${bullfinch(178, 42, .62, -1)}</g>
    <g class="yoz"><g class="f-sway"><path class="f-stem" stroke-width="7" d="M310 20C240 40 190 44 120 96"/>${leaf(284, 30, 196, .86)}${leaf(262, 34, 148, .9)}${leaf(232, 44, 204, .94)}${leaf(208, 50, 150, .9)}${leaf(182, 62, 214, .86)}${leaf(160, 72, 162, .8)}${leaf(122, 94, 232, .84)}</g></g>`)
  + `<svg class="f-bf yoz" viewBox="-60 -50 120 100">${butterfly}</svg>`;
  return box;
}
