/** Har sinfning jonli rasmi. Harakatlar style.css ichida, "sc-" bilan boshlanadi. */
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const f1 = n => n.toFixed(1);

const mito = (x, y, r, d) => `<g class="sc-drift" style="--d:${d}s"><g transform="translate(${x} ${y}) rotate(${r})"><rect x="-24" y="-12" width="48" height="24" rx="12" fill="#ff8a5c"/><path d="M-15 0q4-9 8 0t8 0 8 0 6 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></g>`;
const cell = () => `
  <g class="sc-wobble"><path d="M196 22c70-8 142 30 158 96 15 62-22 126-86 152-66 27-150 24-196-22C28 204 26 132 64 82c32-42 80-54 132-60z" fill="var(--pale)"/>
  <path d="M196 38c62-7 126 26 141 84 13 55-20 111-77 134-59 24-133 21-174-19-39-39-41-103-7-147 28-37 71-47 117-52z" fill="#fff" opacity=".55"/></g>
  <g class="sc-drift" style="--d:-3s"><circle cx="214" cy="146" r="54" fill="var(--green)"/><circle cx="214" cy="146" r="54" fill="none" stroke="var(--green-d)" stroke-width="5" stroke-dasharray="16 7"/><circle cx="228" cy="134" r="19" fill="#ffc940"/></g>
  ${mito(112, 116, -30, -1)}${mito(284, 210, 25, -5)}${mito(150, 226, 12, -7)}${mito(292, 88, 60, -2)}
  <g class="sc-drift" style="--d:-6s"><path d="M92 168q24-14 48 0M88 184q26-14 54 0M94 200q22-12 44 0" fill="none" stroke="var(--green)" stroke-width="7" stroke-linecap="round"/></g>
  ${range(12, i => `<circle class="sc-blink" style="--d:${-i * .4}s" cx="${f1(200 + 122 * Math.cos(i * 2.4))}" cy="${f1(148 + 88 * Math.sin(i * 2.4))}" r="${3 + i % 3 * 1.5}" fill="var(--green-d)"/>`)}`;

const leaf = (x, y, r, s, d) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><g class="sc-leaf" style="--d:${d}s"><path d="M0 0C18-34 66-40 98-14 72 18 28 24 0 0z" fill="#8fd16a"/><path d="M0 0C28-10 62-14 98-14 72 18 28 24 0 0z" fill="#69b548"/></g></g>`;
const plant = () => `
  <g class="sc-spin" style="transform-origin:322px 70px">${range(10, i => `<rect x="318" y="8" width="8" height="18" rx="4" fill="#ffc940" transform="rotate(${i * 36} 322 70)"/>`)}</g><circle cx="322" cy="70" r="30" fill="#ffc940"/>
  <path d="M36 300c40-38 100-46 160-46s126 10 168 46z" fill="var(--green-d)"/>
  <g class="sc-sway"><path class="sc-draw" d="M196 262c-8-50 12-84 2-138" pathLength="100" fill="none" stroke="#8fd16a" stroke-width="10" stroke-linecap="round"/>
  ${leaf(194, 228, -14, .95, .5)}${leaf(196, 204, 194, .95, .7)}${leaf(202, 172, -24, .72, .9)}
  <g transform="translate(198 108)">${range(8, i => `<g transform="rotate(${i * 45})"><ellipse class="sc-pop" style="--d:${1 + i * .07}s" cx="0" cy="-37" rx="15" ry="27" fill="${i % 2 ? '#fff' : '#ffe3ec'}"/></g>`)}<circle class="sc-pop" style="--d:1.5s" r="20" fill="#ffc940"/></g></g>
  <g class="sc-fly"><g transform="translate(92 92)"><g class="sc-flap"><path d="M0 0C-34-34-46 8 0 6z" fill="#ff8a5c"/><path d="M0 4C-26 8-24 34 0 12z" fill="#ffb48f"/></g><g class="sc-flap"><path d="M0 0C34-34 46 8 0 6z" fill="#ff8a5c"/><path d="M0 4C26 8 24 34 0 12z" fill="#ffb48f"/></g><rect x="-2.5" y="-6" width="5" height="24" rx="2.5" fill="var(--green-d)"/></g></g>`;

const fishShape = (a, b) => `<path class="sc-tail" d="M58 0c28-34 48-36 58-34-10 22-10 46 0 68-10 2-30 0-58-34z" fill="${b}"/><path d="M-84 4C-60-52 26-62 70 0 26 60-56 54-84 4z" fill="${a}"/><path d="M-84 4c40 14 100 16 154-4C26 60-56 54-84 4z" fill="${b}" opacity=".55"/><path d="M-22-41C-6-74 26-66 34-32z" fill="${b}"/><path class="sc-fin" d="M-14 10c22-4 36 8 38 26-22 0-36-8-38-26z" fill="#fff" opacity=".85"/><path d="M-38-32q16 32 0 64" fill="none" stroke="#fff" stroke-width="4" opacity=".7"/><circle cx="-56" cy="-8" r="9" fill="#fff"/><circle cx="-58" cy="-8" r="5" fill="#10263b"/>`;
const sea = () => `
  <path d="M0 300c60-34 110-30 170-14s140 14 230-16v50H0z" fill="var(--green-d)"/>
  ${[[52, 110, 0], [78, 80, -1.2], [336, 120, -.6], [362, 84, -2]].map(([x, l, d]) => `<path class="sc-weed" style="--d:${d}s;transform-origin:${x}px 300px" d="M${x} 300c-16-${l * .3} 16-${l * .6} 0-${l}" fill="none" stroke="#55c795" stroke-width="10" stroke-linecap="round"/>`).join('')}
  <g class="sc-swim"><g transform="translate(206 138) scale(1.25)">${fishShape('#ffb13d', '#ff7d3b')}</g></g>
  <g class="sc-swim" style="--d:-3s"><g transform="translate(300 242) scale(.42)">${fishShape('#fff', '#a9d8ff')}</g></g>
  <g class="sc-swim" style="--d:-5s"><g transform="translate(110 246) scale(.36)">${fishShape('#ffd6e4', '#ff8fb4')}</g></g>
  ${range(8, i => `<circle class="sc-bubble" style="--d:${-i * .9}s" cx="${70 + i * 13 % 60}" cy="${130 + i % 3 * 14}" r="${4 + i % 4 * 2}" fill="none" stroke="#fff" stroke-width="3"/>`)}`;

const heart = () => `
  <circle class="sc-ring" cx="200" cy="146" r="136" fill="#fff"/><circle class="sc-ring" style="--d:.55s" cx="200" cy="146" r="136" fill="#fff"/>
  <circle cx="200" cy="146" r="136" fill="var(--pale)"/>
  <g class="sc-beat"><image href="/img/yurak.svg" x="22" y="22" width="356" height="250"/></g>
  <path d="M0 292h400" stroke="#fff" stroke-width="4" opacity=".25"/>
  <path class="sc-ecg" pathLength="100" d="M0 292h70l12-14 12 14h16l10-44 14 70 12-36 8 10h52l12-14 12 14h16l10-44 14 70 12-36 8 10h98" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;

const dna = () => `<g transform="rotate(18 200 160)">${range(11, i => { const y = 20 + i * 28, d = `--d:${(-i * .36).toFixed(2)}s`, [a, b] = [['#ffc940', '#ff8a5c'], ['#7fe0d0', '#9cc4ff']][i % 2];
  return `<g transform="translate(200 ${y})"><g class="sc-rung" style="${d}"><rect x="-72" y="-4" width="72" height="8" fill="${a}"/><rect y="-4" width="72" height="8" fill="${b}"/></g><circle class="sc-base" style="${d}" r="13" fill="#fff"/><circle class="sc-base" style="${d};--s:-1" r="13" fill="var(--pale)"/></g>`; })}</g>`;

const molecule = () => { const P = range => [Math.cos(range * Math.PI / 3), Math.sin(range * Math.PI / 3)];
  const bonds = range(6, i => { const [a, b] = P(i), [c, d] = P(i + 1); return `<path d="M${f1(200 + a * 78)} ${f1(156 + b * 78)}L${f1(200 + c * 78)} ${f1(156 + d * 78)}M${f1(200 + a * 78)} ${f1(156 + b * 78)}L${f1(200 + a * 132)} ${f1(156 + b * 132)}" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`; });
  return `<g class="sc-spin slow" style="transform-origin:200px 156px">${bonds}${range(6, i => { const [a, b] = P(i); const o = i % 2;
    return `<circle cx="${f1(200 + a * 78)}" cy="${f1(156 + b * 78)}" r="${i === 5 ? 27 : 24}" fill="${i === 5 ? '#ff6b6b' : '#23245f'}"/><circle class="sc-atom" style="--d:${-i * .5}s" cx="${f1(200 + a * 134)}" cy="${f1(156 + b * 134)}" r="${o ? 20 : 15}" fill="${o ? '#ff6b6b' : '#fff'}"/>`; })}</g>
  <path class="sc-atom" d="M212 112l-38 52h24l-10 40 40-54h-25z" fill="#ffc940"/>`; };

const shell = () => { const n = 70, c = range(n, i => { const t = i * .27, r = 5.2 * Math.exp(.158 * t), w = r * .46 + 1;
    return `<circle cx="${f1(196 + r * Math.cos(t))}" cy="${f1(166 + r * Math.sin(t))}" r="${f1(w)}" fill="${['#ffe2b3', '#f7c67e', '#eda95a'][i % 3]}" stroke="#7a3f0b" stroke-width="${f1(.6 + w * .05)}"/>`; });
  return `<ellipse cx="200" cy="304" rx="130" ry="12" fill="var(--green-d)" opacity=".6"/><g class="sc-rock">${c}</g>${range(6, i => `<circle class="sc-blink" style="--d:${-i * .5}s" cx="${[40, 72, 356, 372, 330, 26][i]}" cy="${[70, 236, 60, 180, 268, 160][i]}" r="${4 + i % 3 * 2}" fill="#ffc940"/>`)}`; };

const cert = () => `
  <circle class="sc-ring" cx="200" cy="160" r="130" fill="#fff"/>
  <g class="sc-rock"><rect x="62" y="36" width="276" height="204" rx="16" fill="#fff"/><rect x="76" y="50" width="248" height="176" rx="9" fill="none" stroke="var(--sun)" stroke-width="4"/>
  <path class="sc-draw" pathLength="100" d="M112 84h176" stroke="var(--green)" stroke-width="13" stroke-linecap="round"/><path d="M112 116h120M112 138h150M112 160h92" stroke="var(--pale)" stroke-width="9" stroke-linecap="round"/>
  ${range(9, i => { const x = 112 + i * 11, y = 16 * Math.sin(i * .75); return `<path d="M${x} ${f1(196 - y)}V${f1(196 + y)}" stroke="#8fd16a" stroke-width="3"/><circle cx="${x}" cy="${f1(196 - y)}" r="4.5" fill="var(--green)"/><circle cx="${x}" cy="${f1(196 + y)}" r="4.5" fill="#ff8a5c"/>`; })}
  <path d="M250 214l-14 74 28-16 28 16-14-74z" fill="#ff6b4a"/><g class="sc-spin slow" style="transform-origin:264px 200px">${range(12, i => `<circle cx="${f1(264 + 38 * Math.cos(i * Math.PI / 6))}" cy="${f1(200 + 38 * Math.sin(i * Math.PI / 6))}" r="11" fill="var(--sun)"/>`)}</g><circle cx="264" cy="200" r="38" fill="var(--sun)"/><circle cx="264" cy="200" r="27" fill="#fff"/>
  <path class="sc-draw" pathLength="100" d="M251 200l10 10 17-20" fill="none" stroke="var(--green)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>
  ${range(6, i => `<circle class="sc-blink" style="--d:${-i * .5}s" cx="${[36, 60, 362, 376, 330, 22][i]}" cy="${[80, 270, 60, 190, 284, 180][i]}" r="${4 + i % 3 * 2}" fill="var(--sun)"/>`)}`;

const SCENES = { s: cert, 5: cell, 6: plant, 7: sea, 8: heart, 9: dna, 10: molecule, 11: shell };
/** Rasmlar shu fayldagi o'zgarmas matndan yasaladi, foydalanuvchi matni kirmaydi. */
export function scene(grade) {
  const box = document.createElement('div');
  box.className = 'scene'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg viewBox="0 0 400 320">${(SCENES[grade] ?? cell)()}</svg>`;
  return box;
}
