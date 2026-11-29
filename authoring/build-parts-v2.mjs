// Kit v2 parts ("Futurama-era" cartoon robot direction, original family). Appends after the frozen v1 files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// bots.workparty.dev: kits/ is released and frozen, so this writes to $OUT (default shots/authoring-v2/), never into kits/.
// Copy a part you draw with these helpers into a NEW draft kit (npm run kit:new) by hand.
const ROOT = process.env.OUT ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'shots', 'authoring-v2');
if (/(^|[\\/])kits([\\/]|$)/.test(ROOT)) throw new Error('Refusing to write into kits/: released kits are frozen');
const c = 128;
const n = (v) => +v.toFixed(2);
const INK = 'stroke="@ink" stroke-linejoin="round" stroke-linecap="round"';
const yb = (x, R, B, ry = 10) => B + ry * Math.sqrt(Math.max(0, 1 - ((x - c) / R) ** 2));
const yd = (x, R, T, ry) => T - ry * Math.sqrt(Math.max(0, 1 - ((x - c) / R) ** 2));

// ---------- heads: rounded cans ----------
/** Can with a rounded (elliptical) top. Flat fill, one shade band, one highlight stripe, thick ink. */
function domeCan(R, T, ry, B, { topR = R, rib = null } = {}) {
  const body = `M${c - R} ${B}L${c - topR} ${T}A${topR} ${ry} 0 0 1 ${c + topR} ${T}L${c + R} ${B}A${R} 10 0 0 1 ${c - R} ${B}Z`;
  const x1 = c + topR * 0.45, xb = c + R * 0.45;
  const shade = `M${n(x1)} ${n(yd(x1, topR, T, ry))}A${topR} ${ry} 0 0 1 ${c + topR} ${T}L${c + R} ${B}A${R} 10 0 0 1 ${n(xb)} ${n(yb(xb, R, B))}Z`;
  const hx = c - topR * 0.62;
  let s = `<path d="${body}" fill="@body"/><path d="${shade}" fill="@shade"/>`;
  s += `<path d="M${n(hx)} ${n(yd(hx, topR, T, ry) + 8)}L${n(c - R * 0.62)} ${B - 4}" stroke="@light" stroke-width="7" stroke-linecap="round"/>`;
  if (rib) s += `<path d="M${c - R} ${rib}A${R} 10 0 0 0 ${c + R} ${rib}" fill="none" stroke="@ink" stroke-width="3"/>`;
  s += `<path d="${body}" fill="none" ${INK} stroke-width="7"/>`;
  return s;
}
const boltPair = (dx, y = 96) => [c - dx, c + dx].map((x) => `<circle cx="${x}" cy="${y}" r="5" fill="@metal" stroke="@ink" stroke-width="3"/>`).join('');
const heads = [
  ['tall-dome', 'Tall rounded can', () => domeCan(46, 72, 28, 136, { rib: 128 }) + boltPair(50, 100)],
  ['bullet', 'Bullet can', () => domeCan(44, 80, 38, 136) + `<path d="M${c - 44} 78A44 10 0 0 0 ${c + 44} 78L${c + 44} 86A44 10 0 0 1 ${c - 44} 86Z" fill="@trim" ${INK} stroke-width="4"/>`],
  ['squat-dome', 'Squat rounded can', () => domeCan(58, 72, 20, 134, { rib: 124 }) + [c - 58, c + 58].map((x, i) => `<rect x="${i ? x - 2 : x - 10}" y="86" width="12" height="18" rx="5" fill="@trim" ${INK} stroke-width="4"/>`).join('')],
  ['trash-lid', 'Trash-can lid', () => {
    const can = domeCan(50, 76, 6, 136);
    const lid = `<path d="M${c - 56} 70A56 9 0 0 0 ${c + 56} 70L${c + 56} 64A56 9 0 0 0 ${c - 56} 64Z" fill="@trim" ${INK} stroke-width="5"/>` +
      `<path d="M${c - 40} 61A40 16 0 0 1 ${c + 40} 61Z" fill="@light" ${INK} stroke-width="5"/>` +
      `<rect x="${c - 8}" y="40" width="16" height="9" rx="4" fill="@metal" ${INK} stroke-width="4"/>`;
    const ribs = `<path d="M${c - 44} 84L${c - 44} 140M${c + 44} 84L${c + 44} 140" stroke="@ink" stroke-width="3"/>`;
    return can + ribs + lid;
  }],
  ['capsule', 'Capsule', () => `<rect x="82" y="44" width="92" height="98" rx="30" fill="@body"/>` +
    `<path d="M150 46Q174 48 174 74L174 112Q174 140 150 142Z" fill="@shade"/>` +
    `<path d="M96 66L96 120" stroke="@light" stroke-width="7" stroke-linecap="round"/>` +
    `<rect x="82" y="44" width="92" height="98" rx="30" fill="none" ${INK} stroke-width="7"/>` + boltPair(50, 92)],
  ['bell-dome', 'Bell can', () => domeCan(56, 64, 18, 136, { topR: 42, rib: 126 })],
];

// ---------- eyes: shared visor housing with two round pupils ----------
const VX = 90, VW = 76, VY = 77, VH = 30;
const visor = (fill = '@limbShade') => `<rect x="${VX}" y="${VY}" width="${VW}" height="${VH}" rx="15" fill="${fill}" ${INK} stroke-width="5"/>`;
const EL = 109, ER = 147, EY = 92;
const eyeball = (x, r = 11, px = 2, py = 0, pr = 4.5) => `<circle cx="${x}" cy="${EY}" r="${r}" fill="@eyeWhite" stroke="@ink" stroke-width="3"/><circle cx="${x + px}" cy="${EY + py}" r="${pr}" fill="@ink"/>`;
const eyes = [
  ['visor-pupils', 'Visor, round pupils', () => visor() + eyeball(EL) + eyeball(ER)],
  ['visor-sleepy', 'Visor, sleepy', () => visor() + [EL, ER].map((x) => eyeball(x, 11, 1, 4, 4.5) + `<path d="M${x - 11} ${EY + 1}A11 11 0 0 1 ${x + 11} ${EY + 1}Z" fill="@metal" stroke="@ink" stroke-width="3"/>`).join('')],
  ['visor-glow', 'Visor, glow eyes', () => visor('@ink') + [EL, ER].map((x) => `<circle cx="${x}" cy="${EY}" r="9" fill="@accent"/><circle cx="${x}" cy="${EY}" r="3.5" fill="@ink"/><circle cx="${x - 3.5}" cy="${EY - 3.5}" r="2" fill="@eyeWhite"/>`).join('')],
  ['visor-shifty', 'Visor, shifty', () => visor() + [EL, ER].map((x) => `<ellipse cx="${x}" cy="${EY}" rx="12" ry="9" fill="@eyeWhite" stroke="@ink" stroke-width="3"/><circle cx="${x - 5}" cy="${EY - 2}" r="4" fill="@ink"/>`).join('')],
  ['visor-wide', 'Visor, wide-eyed', () => visor('@trim') + eyeball(EL, 12.5, 0, 0, 2.5) + eyeball(ER, 12.5, 0, 0, 2.5)],
  ['twin-cups', 'Twin eye cups', () => [EL - 2, ER + 2].map((x, i) => `<circle cx="${x}" cy="${EY}" r="15" fill="@metal" ${INK} stroke-width="5"/><circle cx="${x}" cy="${EY}" r="10" fill="@eyeWhite" stroke="@ink" stroke-width="3"/><circle cx="${x + (i ? -4 : 4)}" cy="${EY + 1}" r="4.5" fill="@ink"/>`).join('')],
];

// ---------- mouths: chunky grilles and teeth ----------
const mouths = [
  ['chunky-grille', 'Chunky grille', () => `<rect x="104" y="113" width="48" height="20" rx="4" fill="@eyeWhite" stroke="@ink" stroke-width="4"/><path d="M116 113L116 133M128 113L128 133M140 113L140 133M104 123L152 123" stroke="@ink" stroke-width="3"/>`],
  ['teeth-row', 'Teeth row', () => `<rect x="104" y="114" width="48" height="16" rx="8" fill="@eyeWhite" stroke="@ink" stroke-width="4"/><path d="M114 114L114 130M122 114L122 130M130 114L130 130M138 114L138 130M146 115L146 129" stroke="@ink" stroke-width="3"/>`],
  ['grin-grille', 'Grin grille', () => `<path d="M104 114L152 114Q152 134 128 134Q104 134 104 114Z" fill="@eyeWhite" ${INK} stroke-width="4"/><path d="M116 114L116 132M128 114L128 134M140 114L140 132" stroke="@ink" stroke-width="3"/>`],
  ['speaker-slots', 'Speaker slots', () => `<rect x="106" y="113" width="44" height="20" rx="3" fill="@metal" stroke="@ink" stroke-width="4"/><path d="M113 118.5L143 118.5M113 123L143 123M113 127.5L143 127.5" stroke="@ink" stroke-width="2" stroke-linecap="round"/>`],
  ['buck-teeth', 'Buck teeth', () => `<path d="M108 117Q128 121 148 117" fill="none" stroke="@ink" stroke-width="5" stroke-linecap="round"/><rect x="119" y="119" width="8" height="10" fill="@eyeWhite" stroke="@ink" stroke-width="3"/><rect x="129" y="119" width="8" height="10" fill="@eyeWhite" stroke="@ink" stroke-width="3"/>`],
  ['brick-teeth', 'Brick teeth', () => `<rect x="102" y="113" width="52" height="20" rx="3" fill="@eyeWhite" stroke="@ink" stroke-width="4"/><path d="M102 123L154 123M115 113L115 123M128 113L128 123M141 113L141 123M109 123L109 133M122 123L122 133M135 123L135 133M148 123L148 133" stroke="@ink" stroke-width="3"/>`],
];

// ---------- antennas: ball-tipped ----------
const rod = (x0, y0, x1 = c, y1 = 88, w = 6) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="@ink" stroke-width="${w + 1}" stroke-linecap="round"/><path d="M${x0} ${y0}L${x1} ${y1}" stroke="@metal" stroke-width="3" stroke-linecap="round"/>`;
const ball = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="@ink" stroke-width="4"/><circle cx="${n(x - r * 0.38)}" cy="${n(y - r * 0.38)}" r="${n(Math.max(1.6, r * 0.26))}" fill="@eyeWhite"/>`;
const antennas = [
  ['ball-short', 'Ball antenna', () => rod(c, 28) + `<rect x="${c - 7}" y="32" width="14" height="6" fill="@metal" stroke="@ink" stroke-width="3"/>` + ball(c, 20, 9, '@body')],
  ['ball-tall', 'Tall ball antenna', () => rod(c, 16, c, 88, 4) + ball(c, 13, 6, '@accent')],
  ['ball-collar', 'Ball with collar', () => rod(c, 24) + `<ellipse cx="${c}" cy="32" rx="12" ry="4" fill="@trim" stroke="@ink" stroke-width="3"/>` + ball(c, 18, 8, '@trim')],
  ['ball-bent', 'Bent ball antenna', () => `<path d="M${c} 88L${c} 34L${c + 16} 20" fill="none" stroke="@ink" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M${c} 88L${c} 34L${c + 16} 20" fill="none" stroke="@metal" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` + ball(c + 18, 17, 7, '@accent')],
  ['twin-balls', 'Twin ball antennas', () => rod(114, 18, c, 60) + rod(142, 18, c, 60) + rod(c, 58) + ball(112, 15, 6, '@metal') + ball(144, 15, 6, '@accent')],
  ['ball-ring', 'Ringed ball', () => rod(c, 30) + `<ellipse cx="${c}" cy="20" rx="17" ry="5" fill="none" stroke="@ink" stroke-width="7"/><ellipse cx="${c}" cy="20" rx="17" ry="5" fill="none" stroke="@trim" stroke-width="3"/>` + ball(c, 20, 8, '@light')],
];

// ---------- bodies: barrel / trash-can torsos, noodle limbs, claw hands ----------
const noodle = (d) => `<path d="${d}" fill="none" stroke="@ink" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="@limb" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
function claw(x, y, deg) {
  const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const P = (f, g) => `${n(x + dx * f + nx * g)} ${n(y + dy * f + ny * g)}`;
  const d = `M${P(0, 0)}Q${P(3, 9)} ${P(11, 6)}M${P(0, 0)}Q${P(3, -9)} ${P(11, -6)}`;
  return `<path d="${d}" fill="none" stroke="@ink" stroke-width="7" stroke-linecap="round"/><path d="${d}" fill="none" stroke="@foot" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="${n(x)}" cy="${n(y)}" r="5" fill="@foot" stroke="@ink" stroke-width="3"/>`;
}
const neck = `<rect x="118" y="134" width="20" height="26" fill="@limbShade" stroke="@ink" stroke-width="4"/>`;
const foot = (x) => `<path d="M${x - 14} 250L${x - 14} 245Q${x - 14} 236 ${x - 4} 236L${x + 4} 236Q${x + 14} 236 ${x + 14} 245L${x + 14} 250Z" fill="@foot" ${INK} stroke-width="5"/>`;
const legs = (top, spread = 0) => noodle(`M112 ${top}C${110 - spread} ${top + 12} ${104 - spread} ${top + 20} ${108 - spread} 238`) + noodle(`M144 ${top}C${146 + spread} ${top + 12} ${152 + spread} ${top + 20} ${148 + spread} 238`) + foot(108 - spread) + foot(148 + spread);
function barrel(T = 158, B = 206, R = 44) {
  const body = `M${c - R + 4} ${T}Q${c - R - 6} ${(T + B) / 2} ${c - R + 4} ${B}A${R - 4} 9 0 0 0 ${c + R - 4} ${B}Q${c + R + 6} ${(T + B) / 2} ${c + R - 4} ${T}A${R - 4} 9 0 0 0 ${c - R + 4} ${T}Z`;
  const shade = `M${c + 16} ${T + 8}L${c + 16} ${B + 8}A${R - 4} 9 0 0 0 ${c + R - 4} ${B}Q${c + R + 6} ${(T + B) / 2} ${c + R - 4} ${T}Z`;
  return `<path d="${body}" fill="@body"/><path d="${shade}" fill="@shade"/>` +
    `<path d="M${c - R + 6} ${T + 12}L${c - R + 6} ${B - 6}" stroke="@light" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M${c - R - 1} ${T + 16}A${R + 1} 9 0 0 0 ${c + R + 1} ${T + 16}M${c - R - 1} ${B - 14}A${R + 1} 9 0 0 0 ${c + R + 1} ${B - 14}" fill="none" stroke="@trim" stroke-width="4"/>` +
    `<path d="${body}" fill="none" ${INK} stroke-width="6"/>` +
    `<ellipse cx="${c}" cy="${T}" rx="${R - 4}" ry="9" fill="@light" ${INK} stroke-width="6"/>`;
}
function trashCan(T = 162, B = 210) {
  const RT = 46, RB = 38;
  const body = `M${c - RT} ${T}L${c - RB} ${B}A${RB} 8 0 0 0 ${c + RB} ${B}L${c + RT} ${T}A${RT} 9 0 0 0 ${c - RT} ${T}Z`;
  return `<path d="${body}" fill="@body"/><path d="M${c + 18} ${T}L${c + 15} ${B + 7}A${RB} 8 0 0 0 ${c + RB} ${B}L${c + RT} ${T}Z" fill="@shade"/>` +
    `<path d="M${c - 36} ${T + 10}L${c - 30} ${B - 4}" stroke="@light" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M${c - 14} ${T + 12}L${c - 12} ${B + 4}M${c + 6} ${T + 12}L${c + 5} ${B + 6}" stroke="@ink" stroke-width="3"/>` +
    `<path d="${body}" fill="none" ${INK} stroke-width="6"/>` +
    `<path d="M${c - RT - 4} ${T}A${RT + 4} 10 0 0 0 ${c + RT + 4} ${T}L${c + RT + 4} ${T - 5}A${RT + 4} 10 0 0 0 ${c - RT - 4} ${T - 5}Z" fill="@trim" ${INK} stroke-width="5"/>`;
}
const door = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="@plate" stroke="@ink" stroke-width="4"/><circle cx="${x + w - 5}" cy="${y + h / 2}" r="2.2" fill="@accent" stroke="@ink" stroke-width="2"/>`;
const bodies = [
  ['barrel-noodle-wave', 'Barrel, noodle wave', () => legs(200) + neck +
    noodle('M88 172C66 180 60 198 68 214') + claw(69, 216, 95) +
    barrel() + door(112, 172, 32, 22) +
    noodle('M168 172C196 166 210 146 212 124') + claw(212, 122, -88)],
  ['trash-can-shrug', 'Trash can, shrug', () => legs(206, 4) + neck +
    noodle('M86 170C62 176 52 166 46 154') + noodle('M170 170C194 176 204 166 210 154') +
    trashCan() + claw(45, 152, -120) + claw(211, 152, -60)],
  ['barrel-noodle-hips', 'Barrel, hands on hips', () => legs(200, 2) + neck +
    noodle('M88 172C58 174 56 196 82 198') + noodle('M168 172C198 174 200 196 174 198') +
    barrel(158, 206, 42) + door(114, 172, 28, 20) + claw(84, 198, 0) + claw(172, 198, 180)],
  ['trash-can-dangle', 'Trash can, noodle arms down', () => legs(206) + neck +
    noodle('M86 170C70 186 78 204 66 222') + noodle('M170 170C186 186 178 204 190 222') +
    trashCan() + claw(66, 224, 100) + claw(190, 224, 80)],
];

const SETS = { head: heads, eyes, mouth: mouths, antenna: antennas, body: bodies };
const START = { head: 9, eyes: 9, mouth: 9, antenna: 9, body: 5 };
for (const [slot, parts] of Object.entries(SETS)) {
  parts.forEach(([id, name, draw], i) => {
    const file = join(ROOT, slot, `${String(START[slot] + i).padStart(2, '0')}-${id}.svg`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" data-kit="2" data-slot="${slot}" data-part="${id}" data-name="${name}">\n${draw().replace(/></g, '>\n<')}\n</svg>\n`);
  });
}
console.log('v2:', Object.entries(SETS).map(([k, v]) => `${k}:${v.length}`).join(' '));
