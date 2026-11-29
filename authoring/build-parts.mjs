// Authoring helper for the v1 POC parts. It writes plain SVG files into parts/<slot>/.
// The SVG files are the source of truth; this script is just how the first batch was drawn
// (shared can/arm helpers keep line weights consistent). New parts can be hand-drawn SVG.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// bots.workparty.dev: kits/ is released and frozen, so this writes to $OUT (default shots/authoring-v1/), never into kits/.
// Copy a part you draw with these helpers into a NEW draft kit (npm run kit:new) by hand.
const ROOT = process.env.OUT ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'shots', 'authoring-v1');
if (/(^|[\\/])kits([\\/]|$)/.test(ROOT)) throw new Error('Refusing to write into kits/: released kits are frozen');
const c = 128;
const n = (v) => +v.toFixed(2);
const INK = 'stroke="@ink" stroke-linejoin="round" stroke-linecap="round"';

// ---------- primitives ----------
const yb = (x, R, B, ry = 10) => B + ry * Math.sqrt(Math.max(0, 1 - ((x - c) / R) ** 2));
function canPath(R, T, B, ry = 10, cx = c) {
  return `M${n(cx - R)} ${T}L${n(cx - R)} ${B}A${R} ${ry} 0 0 0 ${n(cx + R)} ${B}L${n(cx + R)} ${T}A${R} ${ry} 0 0 0 ${n(cx - R)} ${T}Z`;
}
/** A can (cylinder) with shading, a highlight, outline and cap. */
function can(R, T, B, { ry = 10, cap = true, sw = 6, capFill = '@light', fill = '@body' } = {}) {
  const x1 = c + R * 0.42;
  const shade = `M${n(x1)} ${T}L${n(x1)} ${n(yb(x1, R, B, ry))}A${R} ${ry} 0 0 0 ${c + R} ${B}L${c + R} ${T}Z`;
  const hiX = c - R + Math.max(6, R * 0.16);
  let s = `<path d="${canPath(R, T, B, ry)}" fill="${fill}"/>`;
  s += `<path d="${shade}" fill="@shade"/>`;
  s += `<rect x="${n(hiX)}" y="${T + 4}" width="${n(Math.max(4, R * 0.1))}" height="${n(B - T - 6)}" fill="@light"/>`;
  s += `<path d="${canPath(R, T, B, ry)}" fill="none" ${INK} stroke-width="${sw}"/>`;
  if (cap) s += `<ellipse cx="${c}" cy="${T}" rx="${R}" ry="${ry}" fill="${capFill}" ${INK} stroke-width="${sw}"/>`;
  return s;
}
/** A band that wraps around a can at height a (front face only). */
function band(R, a, h, fill, sw = 4, ry = 10) {
  return `<path d="M${c - R} ${a}A${R} ${ry} 0 0 0 ${c + R} ${a}L${c + R} ${a + h}A${R} ${ry} 0 0 1 ${c - R} ${a + h}Z" fill="${fill}" ${INK} stroke-width="${sw}"/>`;
}
function ears(xL, xR, y = 82, h = 22) {
  const one = (x) => `<rect x="${x}" y="${y}" width="10" height="${h}" rx="2" fill="@limb" ${INK} stroke-width="4"/><circle cx="${x + 5}" cy="${y + h / 2}" r="2" fill="@ink"/>`;
  return one(xL) + one(xR);
}
const rivet = (x, y, r = 2.6, fill = '@light') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="@ink" stroke-width="2"/>`;

// ---------- heads ----------
const heads = [
  ['squat-can', 'Squat can', () => can(60, 66, 134) + band(60, 116, 8, '@trim') + ears(c - 60 - 10, c + 60)],
  ['tall-can', 'Tall can', () => can(44, 54, 136) + rivet(c - 36, 126) + rivet(c + 36, 126) + rivet(c - 36, 70) + rivet(c + 36, 70) + ears(c - 44 - 10, c + 44)],
  ['tapered-can', 'Tapered can', () => {
    const body = `M${c - 40} 60L${c - 54} 136A54 10 0 0 0 ${c + 54} 136L${c + 40} 60A40 10 0 0 0 ${c - 40} 60Z`;
    const sx = 20, bx = 27;
    const shade = `M${c + sx} 60L${c + bx} ${n(yb(c + bx, 54, 136))}A54 10 0 0 0 ${c + 54} 136L${c + 40} 60Z`;
    return `<path d="${body}" fill="@body"/><path d="${shade}" fill="@shade"/>` +
      `<path d="M${c - 33} 66L${c - 43} 128" stroke="@light" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="${body}" fill="none" ${INK} stroke-width="6"/>` +
      `<ellipse cx="${c}" cy="60" rx="40" ry="10" fill="@light" ${INK} stroke-width="6"/>` + ears(c - 47 - 10, c + 47, 84, 20);
  }],
  ['dome-can', 'Dome-capped can', () => {
    const dome = `M${c - 50} 70A50 26 0 0 1 ${c + 50} 70Z`;
    return can(50, 70, 136, { cap: false }) +
      `<path d="${dome}" fill="@body"/><path d="M${c + 18} 46.5A50 26 0 0 1 ${c + 50} 70L${c + 18} 70Z" fill="@shade"/>` +
      `<path d="M${c - 34} 60A40 20 0 0 1 ${c - 6} 49" fill="none" stroke="@light" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="${dome}" fill="none" ${INK} stroke-width="6"/>` + band(50, 66, 6, '@trim') + ears(c - 50 - 10, c + 50);
  }],
  ['hex-can', 'Hex can', () => {
    const pts = `${c - 34},52 ${c + 34},52 ${c + 58},96 ${c + 34},140 ${c - 34},140 ${c - 58},96`;
    return `<polygon points="${pts}" fill="@body"/>` +
      `<polygon points="${c + 22},52 ${c + 34},52 ${c + 58},96 ${c + 34},140 ${c + 22},140" fill="@shade"/>` +
      `<polygon points="${c - 34},52 ${c + 34},52 ${c + 39},61 ${c - 39},61" fill="@light"/>` +
      `<path d="M${c - 39} 61L${c + 39} 61M${c - 22} 61L${c - 22} 140M${c + 22} 61L${c + 22} 140" stroke="@ink" stroke-width="2"/>` +
      `<polygon points="${pts}" fill="none" ${INK} stroke-width="6"/>` +
      `<circle cx="${c - 60}" cy="96" r="6" fill="@limb" stroke="@ink" stroke-width="4"/><circle cx="${c + 60}" cy="96" r="6" fill="@limb" stroke="@ink" stroke-width="4"/>`;
  }],
  ['wide-drum', 'Wide drum', () => can(62, 64, 132) + band(62, 66, 7, '@trim') +
    [c - 44, c - 22, c, c + 22, c + 44].map((x) => rivet(x, n(yb(x, 62, 70) + 0.5), 2.2)).join('') + ears(c - 62 - 10, c + 62, 84, 20)],
  ['cone-cap', 'Cone-cap can', () => can(48, 74, 136) +
    `<path d="M${c - 40} 68L${c} 43L${c + 40} 68A40 8 0 0 1 ${c - 40} 68Z" fill="@trim" ${INK} stroke-width="6"/>` +
    `<path d="M${c + 6} 47L${c + 26} 70" stroke="@ink" stroke-width="2"/>` + ears(c - 48 - 10, c + 48)],
  ['stacked-can', 'Stacked double can', () => can(50, 76, 136) + can(28, 50, 66, { ry: 7, sw: 5, fill: '@trim', capFill: '@light' }) + ears(c - 50 - 10, c + 50, 86, 20)],
];

// ---------- eyes (centers x 106 / 150, y 92) ----------
const L = 106, R = 150, Y = 92;
const goggle = (x, inner) => `<circle cx="${x}" cy="${Y}" r="15" fill="@metal" stroke="@ink" stroke-width="5"/>` + inner(x);
const eyes = [
  ['round-goggles', 'Round goggles', () => `<rect x="90" y="88" width="76" height="8" fill="@limbShade" stroke="@ink" stroke-width="3"/>` +
    [L, R].map((x) => goggle(x, (x) => `<circle cx="${x}" cy="${Y}" r="9" fill="@eyeWhite" stroke="@ink" stroke-width="3"/><circle cx="${x}" cy="${Y}" r="5" fill="@glass"/><circle cx="${x}" cy="${Y}" r="2.5" fill="@ink"/><circle cx="${x - 3}" cy="${Y - 3}" r="1.6" fill="@eyeWhite"/>`)).join('')],
  ['square-windows', 'Square windows', () => [L, R].map((x) => `<rect x="${x - 12}" y="${Y - 12}" width="24" height="24" rx="2" fill="@eyeWhite" stroke="@ink" stroke-width="5"/><rect x="${x - 3}" y="${Y - 3}" width="9" height="9" fill="@ink"/>`).join('')],
  ['binoculars', 'Binoculars', () => `<rect x="112" y="85" width="32" height="14" fill="@metal" stroke="@ink" stroke-width="4"/>` +
    [L, R].map((x) => `<circle cx="${x}" cy="${Y}" r="15" fill="@metal" stroke="@ink" stroke-width="5"/><circle cx="${x}" cy="${Y}" r="9" fill="@ink"/><circle cx="${x - 3}" cy="${Y - 3}" r="3.6" fill="@eyeWhite"/><circle cx="${x + 3.5}" cy="${Y + 3.5}" r="1.4" fill="@eyeWhite"/>`).join('')],
  ['sleepy-lids', 'Sleepy half-lids', () => [L, R].map((x) => `<circle cx="${x}" cy="${Y}" r="13" fill="@eyeWhite" stroke="@ink" stroke-width="5"/><circle cx="${x + 1}" cy="${Y + 5}" r="4.5" fill="@ink"/><path d="M${x - 13} ${Y}A13 13 0 0 1 ${x + 13} ${Y}Z" fill="@metal" stroke="@ink" stroke-width="4"/>`).join('')],
  ['cyclops-lamp', 'Cyclops lamp', () => `<circle cx="${c}" cy="${Y - 1}" r="16" fill="@metal" stroke="@ink" stroke-width="5"/><circle cx="${c}" cy="${Y - 1}" r="12" fill="@accent" stroke="@ink" stroke-width="3"/><circle cx="${c}" cy="${Y - 1}" r="5" fill="@ink"/><circle cx="${c - 5}" cy="${Y - 5}" r="2.4" fill="@eyeWhite"/>` +
    rivet(c - 30, Y, 3, '@metal') + rivet(c + 30, Y, 3, '@metal')],
  ['slit-pupils', 'Slit pupils', () => [L, R].map((x) => `<ellipse cx="${x}" cy="${Y}" rx="12" ry="15" fill="@eyeWhite" stroke="@ink" stroke-width="5"/><ellipse cx="${x}" cy="${Y + 1}" rx="2.8" ry="9" fill="@ink"/>`).join('')],
  ['plus-goggles', 'Plus goggles', () => `<rect x="90" y="88" width="76" height="8" fill="@limbShade" stroke="@ink" stroke-width="3"/>` +
    [L, R].map((x) => goggle(x, (x) => `<circle cx="${x}" cy="${Y}" r="9" fill="@ink"/><path d="M${x - 5} ${Y}L${x + 5} ${Y}M${x} ${Y - 5}L${x} ${Y + 5}" stroke="@accent" stroke-width="3" stroke-linecap="square"/>`)).join('')],
  ['cocky-brows', 'Cocky brows', () => [L, R].map((x, i) => `<circle cx="${x}" cy="${Y + 3}" r="11" fill="@eyeWhite" stroke="@ink" stroke-width="5"/><circle cx="${x + 3}" cy="${Y + 4}" r="4.5" fill="@ink"/>` +
    `<path d="${i === 0 ? `M${x - 12} 81L${x + 10} 76` : `M${x - 10} 76L${x + 12} 81`}" stroke="@ink" stroke-width="6" stroke-linecap="round"/>`).join('')],
];

// ---------- mouths (center 128, 122) ----------
const M = 122;
const mouths = [
  ['vertical-slats', 'Vertical slats', () => `<rect x="108" y="112" width="40" height="20" rx="2" fill="@metal" stroke="@ink" stroke-width="4"/>` +
    `<path d="${[116, 124, 132, 140].map((x) => `M${x} 114L${x} 130`).join('')}" stroke="@ink" stroke-width="3"/>`],
  ['horizontal-grille', 'Horizontal grille', () => `<rect x="106" y="112" width="44" height="20" rx="2" fill="@eyeWhite" stroke="@ink" stroke-width="4"/>` +
    `<path d="M108 118.7L148 118.7M108 125.3L148 125.3M117 112L117 132M128 112L128 132M139 112L139 132" stroke="@ink" stroke-width="2"/>`],
  ['circle-mesh', 'Circular mesh', () => `<circle cx="${c}" cy="${M + 1.5}" r="11" fill="@metal" stroke="@ink" stroke-width="4"/>` +
    [[-4.5, -4.5], [0, -6], [4.5, -4.5], [-6, 0], [0, 0], [6, 0], [-4.5, 4.5], [0, 6], [4.5, 4.5]].map(([dx, dy]) => `<circle cx="${c + dx}" cy="${M + 1.5 + dy}" r="1.6" fill="@ink"/>`).join('')],
  ['hatch', 'Hatch', () => `<rect x="108" y="114" width="40" height="16" fill="@shade" stroke="@ink" stroke-width="4"/><path d="M114 122L142 122" stroke="@ink" stroke-width="3"/>` + rivet(112, 118, 1.8, '@metal') + rivet(144, 118, 1.8, '@metal')],
  ['zigzag-teeth', 'Zigzag teeth', () => `<rect x="106" y="113" width="44" height="18" rx="2" fill="@eyeWhite" stroke="@ink" stroke-width="4"/><polyline points="108,118 113,127 118,118 123,127 128,118 133,127 138,118 143,127 148,118" fill="none" stroke="@ink" stroke-width="3" stroke-linejoin="round"/>`],
  ['smile-slit', 'Smile slit', () => `<path d="M108 116Q128 136 148 116" fill="none" stroke="@ink" stroke-width="6" stroke-linecap="round"/>`],
  ['frown-slit', 'Frown slit', () => `<path d="M110 130Q128 114 146 130" fill="none" stroke="@ink" stroke-width="6" stroke-linecap="round"/>`],
  ['tiny-speaker', 'Tiny speaker', () => `<circle cx="${c}" cy="${M}" r="7.5" fill="@metal" stroke="@ink" stroke-width="4"/><circle cx="${c}" cy="${M}" r="3" fill="@ink"/>`],
];

// ---------- antennas (ornament above y 38, stalk to y 88) ----------
const stalk = (x = c, top = 30, bottom = 88) => `<path d="M${x} ${top}L${x} ${bottom}" stroke="@ink" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${top}L${x} ${bottom}" stroke="@metal" stroke-width="3" stroke-linecap="round"/>`;
const bulb = (x, y, r, fill = '@accent') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="@ink" stroke-width="4"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${n(r * 0.28)}" fill="@eyeWhite"/>`;
const antennas = [
  ['spring-coil', 'Spring coil', () => stalk(c, 40) + `<path d="M${c} 42${[38, 32, 26, 20].map((y, i) => `C${c + 12} ${y + 3} ${c + 12} ${y - 3} ${c} ${y}C${c - 12} ${y - 3} ${c - 12} ${y - 9} ${c} ${y - 6}`).slice(0, 3).join('')}" fill="none" stroke="@ink" stroke-width="4" stroke-linecap="round"/>` + bulb(c, 14, 6)],
  ['y-fork', 'Y-fork', () => stalk(c, 30) + `<path d="M${c} 32L${c} 28M${c} 30Q${c - 16} 26 ${c - 16} 12M${c} 30Q${c + 16} 26 ${c + 16} 12" fill="none" stroke="@ink" stroke-width="6" stroke-linecap="round"/>` + bulb(c - 16, 12, 5, '@metal') + bulb(c + 16, 12, 5, '@metal')],
  ['dish', 'Dish', () => stalk(c, 28) + `<path d="M${c - 26} 12A30 16 0 0 0 ${c + 24} 28Z" fill="@metal" ${INK} stroke-width="5"/><path d="M${c} 20L${c + 8} 10" stroke="@ink" stroke-width="3"/>` + `<circle cx="${c + 8}" cy="10" r="3" fill="@accent" stroke="@ink" stroke-width="2"/>`],
  ['loop', 'Loop', () => stalk(c, 32) + `<circle cx="${c}" cy="20" r="11" fill="none" stroke="@ink" stroke-width="9"/><circle cx="${c}" cy="20" r="11" fill="none" stroke="@trim" stroke-width="3"/>`],
  ['twin-stubs', 'Twin stubs', () => stalk(110, 26) + stalk(146, 26) + bulb(110, 22, 6, '@metal') + bulb(146, 22, 6, '@accent')],
  ['marigold-bulb', 'Marigold bulb', () => stalk(c, 28) + `<rect x="${c - 6}" y="27" width="12" height="7" fill="@metal" stroke="@ink" stroke-width="3"/>` + bulb(c, 18, 9)],
  ['lightning-rod', 'Lightning rod', () => stalk(c, 34) + `<polygon points="${c + 4},6 ${c - 10},24 ${c - 1},24 ${c - 5},38 ${c + 11},18 ${c + 2},18 ${c + 7},6" fill="@trim" ${INK} stroke-width="4"/>`],
  ['propeller', 'Propeller', () => stalk(c, 24) + `<ellipse cx="${c - 14}" cy="18" rx="14" ry="5" fill="@trim" ${INK} stroke-width="4"/><ellipse cx="${c + 14}" cy="18" rx="14" ry="5" fill="@trim" ${INK} stroke-width="4"/>` + `<circle cx="${c}" cy="19" r="4.5" fill="@accent" stroke="@ink" stroke-width="3"/>`],
];

// ---------- bodies (neck, torso, legs, feet, arms) ----------
const neck = `<rect x="116" y="134" width="24" height="26" fill="@limbShade" stroke="@ink" stroke-width="4"/>`;
const legs = (top) => [104, 138].map((x) => `<rect x="${x}" y="${top}" width="14" height="${236 - top}" fill="@limb" stroke="@ink" stroke-width="4"/>` +
  `<path d="${[0, 1, 2, 3].map((i) => top + 10 + i * 7).filter((y) => y < 232).map((y) => `M${x} ${y}L${x + 14} ${y}`).join('')}" stroke="@ink" stroke-width="2"/>`).join('');
const feet = [92, 132].map((x) => `<path d="M${x} 250L${x} 241Q${x} 231 ${x + 10} 231L${x + 22} 231Q${x + 32} 231 ${x + 32} 241L${x + 32} 250Z" fill="@foot" ${INK} stroke-width="5"/>`).join('');
function arm(d) {
  return `<path d="${d}" fill="none" stroke="@ink" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="@limb" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="@ink" stroke-width="9" stroke-dasharray="2 7" stroke-dashoffset="-4"/>`;
}
const mitt = (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="@foot" stroke="@ink" stroke-width="4"/><path d="M${x} ${y}L${x + r * 0.2} ${y + r}" stroke="@ink" stroke-width="3" stroke-linecap="round"/>`;
const wave = (x, y) => `<path d="M${x - 9} ${y + 8}L${x - 11} ${y - 6}Q${x - 10} ${y - 14} ${x - 3} ${y - 12}L${x - 2} ${y - 16}Q${x + 2} ${y - 22} ${x + 7} ${y - 16}L${x + 8} ${y - 10}Q${x + 14} ${y - 12} ${x + 14} ${y - 4}L${x + 9} ${y + 10}Q${x} ${y + 15} ${x - 9} ${y + 8}Z" fill="@foot" ${INK} stroke-width="4"/>`;
const plate = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="@plate" stroke="@ink" stroke-width="4"/>` + rivet(x + w + 8, y + 4, 2.2) + rivet(x + w + 8, y + h - 4, 2.2, '@accent');
const bodies = [
  ['barrel-wave', 'Barrel, waving', () => legs(198) + feet + neck +
    arm('M90 170Q70 188 74 214') + mitt(74, 220) +
    can(44, 160, 204) + band(44, 192, 6, '@stripe') + plate(110, 170, 28, 16) +
    arm('M166 170Q208 166 214 126') + wave(216, 114)],
  ['short-can-cheer', 'Short can, both arms up', () => legs(198) + feet + neck +
    arm('M86 170Q50 166 44 126') + arm('M170 170Q206 166 212 126') +
    can(46, 160, 200) + band(46, 188, 6, '@stripe') + plate(108, 170, 30, 12) +
    mitt(43, 116, 10) + mitt(213, 116, 10)],
  ['stacked-hips', 'Stacked, hands on hips', () => legs(200) + feet + neck +
    arm('M90 166Q58 176 78 200') + arm('M166 166Q198 176 178 200') +
    can(46, 186, 206, { cap: false }) + band(46, 196, 5, '@stripe') +
    can(40, 158, 182) + plate(112, 166, 32, 12) +
    mitt(84, 200, 8) + mitt(172, 200, 8)],
  ['tall-can-down', 'Tall can, arms down', () => legs(206) + feet + neck +
    arm('M92 168Q76 190 80 214') + arm('M164 168Q182 188 178 214') +
    can(38, 158, 210) + band(38, 200, 5, '@stripe') + plate(114, 168, 28, 22) +
    mitt(80, 220) + mitt(178, 220)],
];

const SETS = { head: heads, eyes, mouth: mouths, antenna: antennas, body: bodies };
// v1 files are frozen; this script only rewrites them byte-identically. v2 parts come from build-parts-v2.mjs.
for (const [slot, parts] of Object.entries(SETS)) {
  parts.forEach(([id, name, draw], i) => {
    const file = join(ROOT, slot, `${String(i + 1).padStart(2, '0')}-${id}.svg`);
    mkdirSync(dirname(file), { recursive: true });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" data-kit="1" data-slot="${slot}" data-part="${id}" data-name="${name}">\n${draw().replace(/></g, '>\n<')}\n</svg>\n`;
    writeFileSync(file, svg);
  });
}
console.log(Object.entries(SETS).map(([k, v]) => `${k}:${v.length}`).join(' '));
