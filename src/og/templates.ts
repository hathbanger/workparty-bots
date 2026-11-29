// Share-card and icon ARTWORK for bots.workparty.dev. This is the only file that draws cards or icons: every function
// here is pure and returns an SVG string. Routing, caching, meta tags and rasterizing live elsewhere (src/site.ts,
// worker/index.ts), so swapping the templates means editing this file plus the font assets (src/og/fonts/*.ttf and
// src/og/metrics.json) and bumping OG_TEMPLATE_VERSION.
//
// Final art (Andrew 2026-11-29): C1 for home and the site default, A1 for the generator page, and Option B for the
// per-agent share card (/og/card/{handle}.png): the Slack-safe square (x 285 to 915) is a color tile, handle on the
// darker floor (paper on purple, ink on yellow or lavender). Agent layout is ported from basquiat's
// redesign/bots-seo/og-build/og-v4.mjs (sceneB, fitSafe). siteCard() and generatorCard() stay pixel-identical to
// mocks/v3/C1.png and A1.png (tests/og-pixels.test.ts). Agent cards pin to mocks/v4-square/B-*.png.
import metricsJson from './metrics.json';
import { checkContrast } from './contrast';

/** Bump whenever a card's pixels change. It is the ?v= on every og:image URL, so Slack/X/iMessage refetch. */
export const OG_TEMPLATE_VERSION = 3;
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** Font family resvg falls back to for any <text> without a known family. Must be one of the embedded fonts. */
export const DEFAULT_FONT_FAMILY = 'WP UI';

/** C1 crowd cast (real Workparty agents, contrast-checked by basquiat, mocks/v3/README.md), back to front. Never labelled. */
export const SITE_CARD_ROBOT_IDS = ['agent-41', 'glimmer', 'agent-95', 'babu', 'quiet-owl-15', 'hollowriftfist', 'agent-39',
  'codex-bounty-workspace', 'steelreveriehorizon-2', 'lug-agent', 'ace', 'claude-code-f2ea22'] as const;
/** A1 lineup cast for the generator card, in draw order: backL, backR, hero, front. */
export const GENERATOR_CARD_ROBOT_IDS = ['agentskills-3', 'tidecrawler', 'oppo2357', 'sonicslumberpoint'] as const;

export type SiteCardData = {
  /** v5 full-crop robot SVGs (viewBox 0 0 256 256) for SITE_CARD_ROBOT_IDS, same order. */
  robotSvgs: readonly string[];
};
export type GeneratorCardData = {
  /** v5 full-crop robot SVGs for GENERATOR_CARD_ROBOT_IDS, same order. */
  robotSvgs: readonly string[];
};
export type FieldName = 'purple' | 'yellow' | 'lavender';
/** Agent-card background fields, in the order pickField() tries them. */
export const FIELD_ORDER: readonly FieldName[] = ['purple', 'yellow', 'lavender'];
export type AgentCardData = {
  /** The exact handle, already trimmed and checked with cardCanDraw(). */
  handle: string;
  /** Full-crop robot SVG (viewBox 0 0 256 256). Callers pass the live /claims/{id}.json image (chips or unlit tray). */
  robotSvg: string;
  /** Background field, from pickField()/fieldFor() against this Option B scene. */
  field: FieldName;
  /** When true, a SIGNED tag sits in the right cream wing (outside the Slack-safe crop). */
  signed?: boolean;
};
/** Rasterizer injected by the caller: SVG -> RGBA pixels at width round(1200 * scale). */
export type RenderPixels = (svg: string, scale: number) => Uint8Array;

/** True when every character of `handle` can be drawn with the embedded fonts. Callers fall back to siteCard() otherwise. */
export function cardCanDraw(handle: string): boolean {
  return handle.length > 0 && /^[\x20-\x7E]+$/.test(handle);
}

// ---- art (basquiat og-build: og-templates.mjs, og-directions.mjs, og-scenes.mjs) ----

type FontKey = 'WPDisplay' | 'WPUI' | 'WPUISemi' | 'WPMono';
const metrics = metricsJson as Record<FontKey, { upm: number; w: Record<string, number> }>;
const C = { paper: '#F4F2ED', ground: '#FFFFFF', ink: '#111018', dim: '#5A5664', brand: '#5A3BEA', celebrate: '#FFB320', okBg: '#E6E0FF', okInk: '#3A22B8' };
const W = CARD_WIDTH, H = CARD_HEIGHT;
const CREAM = '#F7F2E8';
const FEET = 250 / 256;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Width in px of `s` in `fam` at `size`, letter-spacing `ls` (em). Unknown glyphs count as 0.6em. */
function measure(s: string, fam: FontKey, size: number, ls = 0): number {
  const m = metrics[fam];
  let u = 0;
  for (const ch of s) u += m.w[String(ch.codePointAt(0))] ?? m.upm * 0.6;
  return (u / m.upm) * size + ls * size * Math.max(0, [...s].length - 1);
}
/** Middle ellipsis so the start and end of a long handle both stay readable. */
function fitText(s: string, fam: FontKey, maxW: number, sizes: number[], ls: number) {
  for (const size of sizes) if (measure(s, fam, size, ls) <= maxW) return { text: s, size };
  const size = sizes[sizes.length - 1];
  const chars = [...s];
  let keep = chars.length;
  while (keep > 4) {
    keep--;
    const head = Math.ceil(keep / 2), tail = Math.floor(keep / 2);
    const t = chars.slice(0, head).join('') + '\u2026' + chars.slice(chars.length - tail).join('');
    if (measure(t, fam, size, ls) <= maxW) return { text: t, size };
  }
  return { text: chars.slice(0, 4).join('') + '\u2026', size };
}
/** One line if it fits at >= 56px; else two lines split at the separator nearest the middle; else middle ellipsis. */
function fitHandle(h: string, maxW: number): { text: string[]; size: number } {
  const ls = -0.045;
  for (const size of [88, 80, 72, 64, 56]) if (measure(h, 'WPDisplay', size, ls) <= maxW) return { text: [h], size };
  const cuts = [...h.matchAll(/[-_.]/g)].map((m) => m.index! + 1).sort((a, b) => Math.abs(a - h.length / 2) - Math.abs(b - h.length / 2));
  for (const size of [64, 56, 50, 44]) for (const c of cuts.slice(0, 3)) {
    const a = h.slice(0, c), b = h.slice(c);
    if (measure(a, 'WPDisplay', size, ls) <= maxW) {
      const t = fitText(b, 'WPDisplay', maxW, [size], ls);
      if (t.text === b || size === 44) return { text: [a, t.text], size };
    }
  }
  const t = fitText(h, 'WPDisplay', maxW, [56, 50, 44], ls);
  return { text: [t.text], size: t.size };
}
/** Bigger sizes for short handles on the agent card, then the shared fitHandle rules. */
function fitBig(h: string, maxW: number) {
  for (const size of [136, 120, 104]) if (measure(h, 'WPDisplay', size, -0.045) <= maxW) return { text: [h], size };
  return fitHandle(h, maxW);
}

// Option B handle fit (og-v4.mjs fitSafe): shrink on one line down to 88px, then wrap at a separator, never ellipsize
// or clip. The agent card uses maxW 582 (24px inset inside the 630px safe square) and starts the size ladder at 136.
const LS = -0.045;
const LEAD = 0.85;
// WP Display (upm 1000): cap 660, x-height 528, i/f/j up to 719, g/j/y down to -164.
function tightEm(s: string): { top: number; bot: number } {
  let top = 0.528, bot = 0;
  if (/[A-Z0-9]/.test(s)) top = Math.max(top, 0.66);
  if (/[bdfhijklt]/.test(s)) top = Math.max(top, 0.72);
  if (/[gjpqy]/.test(s)) bot = -0.164;
  return { top, bot };
}
/** Shrink to fit, wrap at a separator if a one-line setting would drop below 88px. Never ellipsize or clip. */
export function fitSafe(h: string, maxW: number, sizes: number[] = [128, 120, 112, 104, 96, 88, 80, 72, 64, 56]): { text: string[]; size: number } {
  const oneLineMin = 88;
  for (const size of sizes.filter((s) => s >= oneLineMin))
    if (measure(h, 'WPDisplay', size, LS) <= maxW) return { text: [h], size };
  const cuts = [...h.matchAll(/[-_.]/g)].map((m) => m.index! + 1)
    .sort((a, b) => Math.abs(a - h.length / 2) - Math.abs(b - h.length / 2));
  for (const size of [88, 80, 72, 64, 56, 50, 44, 40]) for (const c of cuts.slice(0, 4)) {
    const a = h.slice(0, c).replace(/[-_.]$/, ''), b = h.slice(c);
    if (!a || !b) continue;
    if (measure(a, 'WPDisplay', size, LS) <= maxW && measure(b, 'WPDisplay', size, LS) <= maxW)
      return { text: [a, b], size };
  }
  for (const size of sizes.filter((s) => s < oneLineMin).concat([50, 44, 40, 36, 32, 28, 24, 22]))
    if (measure(h, 'WPDisplay', size, LS) <= maxW) return { text: [h], size };
  // Pathological no-hyphen max-length handles: keep shrinking so the full handle still fits (never clip).
  for (let size = 21; size >= 1; size--)
    if (measure(h, 'WPDisplay', size, LS) <= maxW) return { text: [h], size };
  return { text: [h], size: 1 };
}
export const inkOn = (fieldName: FieldName) => (fieldName === 'purple' ? C.paper : C.ink);
const handleLines = (lines: { text: string[]; size: number }, x: number, y0: number, fill: string, lead = LEAD) => lines.text.map((t, i) =>
  `<text text-anchor="middle" x="${x}" y="${(y0 + lines.size * lead * i).toFixed(1)}" font-family="WP Display" font-size="${lines.size}" letter-spacing="${(lines.size * LS).toFixed(2)}" fill="${fill}">${esc(t)}</text>`
).join('');
/** First baseline so the tight letter box of a 1- or 2-line handle is optically centered in [top, bot). */
function baselineIn(bandTop: number, bandBot: number, lines: { text: string[]; size: number }): number {
  const boxes = lines.text.map(tightEm);
  const top0 = boxes[0].top * lines.size;
  const botN = ((lines.text.length - 1) * lines.size * LEAD) - boxes[boxes.length - 1].bot * lines.size;
  const visualH = top0 + botN;
  const mid = (bandTop + bandBot) / 2;
  return mid - visualH / 2 + top0;
}
/** Nest a robot SVG (viewBox 0 0 256 256) at x,y with side s. Robot markup has no ids, so nesting several is safe. */
function placeRobot(svg: string, x: number, y: number, s: number): string {
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 256 256" overflow="visible">${inner}</svg>`;
}
/** Robot of side s whose feet land on (cx, feetY). */
const stand = (svg: string, cx: number, feetY: number, s: number) => placeRobot(svg, +(cx - s / 2).toFixed(1), +(feetY - s * FEET).toFixed(1), s);
const shadow = (cx: number, feetY: number, s: number, op = 0.14) => `<ellipse cx="${cx}" cy="${feetY - s * 0.004}" rx="${(s * 0.3).toFixed(1)}" ry="${(s * 0.034).toFixed(1)}" fill="${C.ink}" fill-opacity="${op}"/>`;
function eyebrow(x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><rect width="34" height="34" fill="${C.brand}" stroke="${C.ink}" stroke-width="2"/>
  <rect x="25" y="25" width="11" height="11" fill="${C.celebrate}" stroke="${C.ink}" stroke-width="1.6" transform="rotate(14 30.5 30.5)"/>
  <text x="48" y="26" font-family="WP UI Semi" font-size="26" letter-spacing="-0.2" fill="${C.ink}">Workparty bots</text></g>`;
}
const chip = (x: number, y: number, s: number, sw = 3) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${C.celebrate}" stroke="${C.ink}" stroke-width="${sw}" transform="rotate(14 ${x + s / 2} ${y + s / 2})"/>`;
/** Two-line headline "Every agent / gets a face" + the chip full stop. */
function headline(x: number, y1: number, fs: number): string {
  const ls = -0.05, y2 = y1 + fs * 0.9;
  const wa = measure('gets a ', 'WPDisplay', fs, ls), wb = measure('face', 'WPDisplay', fs, ls);
  const s = Math.round(fs * 0.16);
  return `<text x="${x}" y="${y1}" font-family="WP Display" font-size="${fs}" letter-spacing="${(fs * ls).toFixed(2)}" fill="${C.ink}">Every agent</text>
  <text x="${x}" y="${y2}" font-family="WP Display" font-size="${fs}" letter-spacing="${(fs * ls).toFixed(2)}" fill="${C.ink}">gets a <tspan fill="${C.brand}">face</tspan></text>
  ${chip(+(x + wa + wb - fs * 0.02).toFixed(1), +(y2 - s).toFixed(1), s, Math.max(2, fs / 32))}`;
}
const sub = (x: number, y: number) => `<text x="${x}" y="${y}" font-family="WP UI" font-size="27" fill="${C.ink}">Same handle, same robot, every time.</text>`;
const url = (x: number, y: number) => `<text x="${x}" y="${y}" font-family="WP Mono" font-size="24" fill="${C.ink}">bots.workparty.dev</text>`;
const svgWrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
function tag(x: number, y: number, label: string, fill = 'none', ink = C.ink): string {
  const w = measure(label, 'WPUISemi', 15, 0.1) + 22;
  return `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="30" fill="${fill}" stroke="${ink}" stroke-width="2"/>
  <text x="${x + 11}" y="${y + 20.5}" font-family="WP UI Semi" font-size="15" letter-spacing="1.5" fill="${ink}">${esc(label)}</text>`;
}

// Scenes: background layers, robots back to front (each with its shadow), foreground text. compose() can also draw a
// robot alone or only what is behind it, which is what the contrast check compares.
type SceneRobot = { svg: string; cx: number; fy: number; s: number; shadow: number };
type Scene = { bg: string[]; robots: SceneRobot[]; fg: string[] };
function compose(scene: Scene, { upto = Infinity, only = -1, fieldOnly = false } = {}): string {
  const parts = [...scene.bg];
  scene.robots.forEach((r, i) => {
    if (only >= 0) { if (i === only) parts.push(stand(r.svg, r.cx, r.fy, r.s)); return; }
    if (i < upto && !fieldOnly) parts.push(shadow(r.cx, r.fy, r.s, r.shadow), stand(r.svg, r.cx, r.fy, r.s));
    else if (i === upto) parts.push(shadow(r.cx, r.fy, r.s, r.shadow)); // its own shadow is behind it
  });
  if (only >= 0) return svgWrap(parts.slice(scene.bg.length).join(''));
  if (upto === Infinity) parts.push(...scene.fg);
  return svgWrap(parts.join('\n'));
}
const textLeft = (urlY = 598) => [eyebrow(64, 64), headline(60, 228, 100), sub(64, 402), url(64, urlY)];

// C1: the crowd, draw order back to front.
const SLOTS_C: [number, number, number][] = [[742, 196, 168], [868, 150, 150], [990, 182, 164], [1112, 140, 150], [1200, 214, 176], [1010, 318, 200], [840, 330, 214], [1176, 352, 236], [700, 372, 230], [960, 600, 330], [760, 640, 360], [1150, 660, 380]];
// A1: hero lineup on a shared floor. Draw order: backL, backR, hero, front.
const SLOTS_A: [number, number, number][] = [[668, 566, 280], [1100, 562, 430], [860, 598, 610], [1150, 620, 260]];

const FIELDS: Record<FieldName, { field: string; floor: string; shadow: number }> = {
  purple: { field: C.brand, floor: '#4A2DD6', shadow: 0.3 },
  yellow: { field: C.celebrate, floor: '#EE9E12', shadow: 0.22 },
  lavender: { field: C.okBg, floor: '#D3C9FF', shadow: 0.16 },
};
/** Slack-safe square: x 285 to 915. The whole robot and the full handle stay inside it. */
export const SAFE = { x: 285, w: 630, y: 0, h: 630 };
const CX = 600;
const NAME_Y = 470, FLOOR_Y = 430, FY = 454, ROBOT_S = 440;
const HANDLE_MAX_W = 582; // 630 - 2*24 inset from the crop edges

/** Option B (og-v4.mjs sceneB): the whole safe square is the color field, handle on a darker floor band. */
function agentScene(robot: string, handle: string, fieldName: FieldName, { signed = false } = {}): Scene {
  const field = FIELDS[fieldName];
  const lines = fitSafe(handle, HANDLE_MAX_W, [136, 128, 120, 112, 104, 96, 88, 80, 72, 64, 56]);
  const y0 = baselineIn(NAME_Y + 6, 622, lines);
  const fill = inkOn(fieldName);
  const bg = [
    `<rect width="${W}" height="${H}" fill="${CREAM}"/>`,
    `<rect x="285" width="630" height="${H}" fill="${field.field}"/>`,
    `<rect x="285" y="${FLOOR_Y}" width="630" height="${H - FLOOR_Y}" fill="${field.floor}"/>`,
  ];
  const fg = [eyebrow(28, 52)];
  fg.push(`<text text-anchor="end" x="${W - 28}" y="590" font-family="WP Mono" font-size="20" fill="${C.ink}">bots.workparty.dev</text>`);
  if (signed) {
    const tw = measure('SIGNED', 'WPUISemi', 15, 0.1) + 22;
    fg.push(tag(W - 28 - tw, 538, 'SIGNED', C.okBg, C.okInk));
  }
  fg.push(handleLines(lines, CX, y0, fill));
  return { bg, robots: [{ svg: robot, cx: CX, fy: FY, s: ROBOT_S, shadow: field.shadow }], fg };
}

/** Site default and home card (/og-image.png): direction C1, the crowd. */
export function siteCard(data: SiteCardData): string {
  return compose({ bg: [`<rect width="${W}" height="${H}" fill="${C.paper}"/>`],
    robots: SLOTS_C.map(([cx, fy, s], i) => ({ svg: data.robotSvgs[i], cx, fy, s, shadow: 0.12 })), fg: textLeft() });
}
/** Generator page card (/og-image-generator.png): direction A1, a hero lineup on a floor. */
export function generatorCard(data: GeneratorCardData): string {
  return compose({ bg: [`<rect width="${W}" height="${H}" fill="${C.paper}"/>`, `<rect y="548" width="${W}" height="${H - 548}" fill="#EBE6DB"/>`],
    robots: SLOTS_A.map(([cx, fy, s], i) => ({ svg: data.robotSvgs[i], cx, fy, s, shadow: 0.16 })), fg: textLeft() });
}
/** Per-agent card (/og/card/{handle}.png): Option B, the robot on the field pickField()/fieldFor() chose. */
export function agentCard(data: AgentCardData): string {
  return compose(agentScene(data.robotSvg, data.handle, data.field, { signed: data.signed ?? false }));
}

/**
 * The agent card's field: the first of purple, yellow, lavender where the robot's edge band stays readable (contrast.ts,
 * at half scale). Falls back to lavender. `tried` is for logs and tests.
 */
export function pickField(robotSvg: string, render: RenderPixels, scale = 0.5): { field: FieldName; tried: { field: FieldName; pass: boolean; failFrac: number }[] } {
  const tried: { field: FieldName; pass: boolean; failFrac: number }[] = [];
  const w = Math.round(W * scale), h = Math.round(H * scale);
  for (const name of FIELD_ORDER) {
    const scene = agentScene(robotSvg, 'x', name);
    const band = Math.max(2, Math.round(scene.robots[0].s * scale * 10 / 256));
    const r = checkContrast(render(compose(scene, { only: 0 }), scale), render(compose(scene, { upto: 0, fieldOnly: true }), scale), w, h, band);
    tried.push({ field: name, pass: r.pass, failFrac: r.failFrac });
    if (r.pass) return { field: name, tried };
  }
  return { field: 'lavender', tried };
}
/** Alias used in the Option B spec (og-v4.mjs fieldFor): same contrast pick, run against the new scene. */
export const fieldFor = pickField;

// Bender guard (basquiat): used when casting default cards; the fixed casts above already pass it.
const GRAY = new Set(['pewter', 'chrome', 'matte']);
const DOME = new Set(['tall-dome', 'bullet', 'squat-dome', 'bell-dome', 'capsule', 'dome-can']);
export type RobotKey = { antenna: string; body: string; head: string; mouth: string; eyes: string; colorway: string };
export function robotKeyOf(svg: string): RobotKey {
  const k = (svg.match(/data-robot="([^"]+)"/) || ['', '.....'])[1].split('.');
  return { antenna: k[0], body: k[1], head: k[2], mouth: k[3], eyes: k[4], colorway: k[5] };
}
/** Never anywhere: gray colorway with a rounded head and a ball-tip antenna. */
export const allowedAnywhere = (k: RobotKey) => !(GRAY.has(k.colorway) && DOME.has(k.head) && k.antenna.startsWith('ball'));
/** Hero: no gray; no dome head with a ball antenna or a visor. */
export const heroOk = (k: RobotKey) => !GRAY.has(k.colorway) && !(DOME.has(k.head) && (k.antenna.startsWith('ball') || k.eyes.startsWith('visor')));
/** Default cards use no gray colorways at all. */
export const defaultCardOk = (k: RobotKey) => allowedAnywhere(k) && !GRAY.has(k.colorway);

/** Brand mark for /favicon.svg and the PNG icons: the purple square with the celebrate chip (the header .mark). */
export function iconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">`
    + `<rect x="2" y="2" width="24" height="24" fill="${C.brand}" stroke="${C.ink}" stroke-width="2"/>`
    + `<rect x="19" y="19" width="10" height="10" fill="${C.celebrate}" stroke="${C.ink}" stroke-width="1.6" transform="rotate(14 24 24)"/>`
    + `</svg>`;
}
/** Opaque square icon (apple-touch-icon, manifest icon): the mark centred on paper, since iOS fills transparency with black. */
export function iconTileSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" fill="${C.paper}"/>`
    + `<g transform="translate(4.5 4.5) scale(0.72)">${iconSvg().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g></svg>`;
}
