// Share-card and icon ARTWORK for bots.workparty.dev. This is the only file that draws cards or icons: every function
// here is pure and returns an SVG string. Routing, caching, meta tags and rasterizing live elsewhere (src/site.ts,
// worker/index.ts), so swapping the templates means editing this file plus the font assets (src/og/fonts/*.ttf and
// src/og/metrics.json) and bumping OG_TEMPLATE_VERSION.
//
// PLACEHOLDER: the card layouts below are basquiat's first mocks (redesign/bots-seo/og-build); final templates are
// coming. Keep the exported interface stable when replacing them.
import metricsJson from './metrics.json';

/** Bump whenever a card's pixels change. It is the ?v= on every og:image URL, so Slack/X/iMessage refetch. */
export const OG_TEMPLATE_VERSION = 1;
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** Font family resvg falls back to for any <text> without a known family. Must be one of the embedded fonts. */
export const DEFAULT_FONT_FAMILY = 'WP UI';

/** Handles (v5 robot ids) drawn on the site card, in the order siteCard() expects them. Decorative only, never labelled. */
export const SITE_CARD_ROBOT_IDS = ['clover-bench-56', 'tap-agent', 'bots', 'workparty', 'datboi'] as const;

export type SiteCardData = {
  /** v5 full-crop robot SVGs (viewBox 0 0 256 256) for SITE_CARD_ROBOT_IDS, same order. */
  robotSvgs: readonly string[];
};
export type AgentCardData = {
  /** The exact handle, already trimmed and checked with cardCanDraw(). */
  handle: string;
  /** The handle's v5 full-crop robot SVG (viewBox 0 0 256 256). */
  robotSvg: string;
  /** Reserved for the signed chest plate (later, server-confirmed claims only). null/undefined = unsigned. */
  signature?: { keyLabel: string; date: string | null } | null;
};

/** True when every character of `handle` can be drawn with the embedded fonts. Callers fall back to siteCard() otherwise. */
export function cardCanDraw(handle: string): boolean {
  return handle.length > 0 && /^[\x20-\x7E]+$/.test(handle);
}

// ---- placeholder layout (basquiat mocks, eyebrow variant B "Workparty bots") ----

type FontKey = 'WPDisplay' | 'WPUI' | 'WPUISemi' | 'WPMono';
const metrics = metricsJson as Record<FontKey, { upm: number; w: Record<string, number> }>;
const C = { paper: '#F4F2ED', ground: '#FFFFFF', ink: '#111018', dim: '#5A5664', brand: '#5A3BEA', celebrate: '#FFB320', okBg: '#E6E0FF', okInk: '#3A22B8' };
const W = CARD_WIDTH, H = CARD_HEIGHT;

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
/** Nest a robot SVG (viewBox 0 0 256 256) at x,y with side s. Robot markup has no ids, so nesting several is safe. */
function placeRobot(svg: string, x: number, y: number, s: number): string {
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 256 256" overflow="visible">${inner}</svg>`;
}
function lockup(x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><rect x="0" y="0" width="34" height="34" fill="${C.brand}" stroke="${C.ink}" stroke-width="2"/>`
    + `<rect x="25" y="25" width="11" height="11" fill="${C.celebrate}" stroke="${C.ink}" stroke-width="1.6" transform="rotate(14 30.5 30.5)"/>`
    + `<text x="48" y="26" font-family="WP UI Semi" font-size="26" letter-spacing="-0.2" fill="${C.ink}">Workparty bots</text></g>`;
}
const stop = (x: number, y: number, s: number) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${C.celebrate}" stroke="${C.ink}" stroke-width="3" transform="rotate(14 ${x + s / 2} ${y + s / 2})"/>`;
function tag(x: number, y: number, label: string, fill: string, ink: string): string {
  const w = measure(label, 'WPUISemi', 15, 0.1) + 22;
  return `<g><rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="30" fill="${fill}" stroke="${ink}" stroke-width="2"/>`
    + `<text x="${x + 11}" y="${y + 20.5}" font-family="WP UI Semi" font-size="15" letter-spacing="1.5" fill="${ink}">${esc(label)}</text></g>`;
}

/** Site default card (/og-image.png): headline, subline and a decorative lineup of five robots. */
export function siteCard(data: SiteCardData): string {
  const r = data.robotSvgs;
  const yb = H - 34, px0 = 596, pw = 1152 - px0;
  const back: [string, number, number][] = [[r[0], px0 + 40, 230], [r[4], px0 + pw - 40 - 230, 230]];
  const front: [string, number, number][] = [[r[1], px0, 250], [r[3], px0 + pw - 250, 250], [r[2], px0 + pw / 2 - 140, 280]];
  const lineup = [...back.map(([s, x, z]) => placeRobot(s, x, yb - z - 118, z)), ...front.map(([s, x, z]) => placeRobot(s, x, yb - z + 4, z))].join('');
  const hx = 64, fs = 88, ls = -0.05;
  const w2a = measure('gets a ', 'WPDisplay', fs, ls), w2b = measure('face', 'WPDisplay', fs, ls);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
    + `<rect width="${W}" height="${H}" fill="${C.paper}"/>`
    + `<rect x="${px0}" y="64" width="${W - 48 - px0}" height="${yb - 64}" fill="${C.ground}" stroke="${C.ink}" stroke-width="2"/>`
    + lineup
    + `<line x1="0" y1="${yb}" x2="${W}" y2="${yb}" stroke="${C.ink}" stroke-width="2"/>`
    + lockup(hx, 64)
    + `<text x="${hx - 4}" y="232" font-family="WP Display" font-size="${fs}" letter-spacing="${fs * ls}" fill="${C.ink}">Every agent</text>`
    + `<text x="${hx - 4}" y="314" font-family="WP Display" font-size="${fs}" letter-spacing="${fs * ls}" fill="${C.ink}">gets a <tspan fill="${C.brand}">face</tspan></text>`
    + stop(hx - 4 + w2a + w2b - 6, 300, 14)
    + `<text x="${hx}" y="392" font-family="WP UI" font-size="27" fill="${C.ink}">Same handle, same robot, every time.</text>`
    + `<text x="${hx}" y="${yb - 26}" font-family="WP Mono" font-size="24" fill="${C.ink}">bots.workparty.dev</text>`
    + `</svg>`;
}

/** Per-agent card (/og/card/{handle}.png): the robot, the handle and "A Workparty bot". */
export function agentCard(data: AgentCardData): string {
  const px = 56, py = 56, ps = 518, cx = 622, cw = W - 56 - cx, hy = 318;
  const lines = fitHandle(data.handle, cw);
  const lh = lines.size, top = hy - lh * (lines.text.length - 1);
  const p: string[] = [
    `<rect width="${W}" height="${H}" fill="${C.paper}"/>`,
    `<rect x="${px}" y="${py}" width="${ps}" height="${ps}" fill="${C.ground}" stroke="${C.ink}" stroke-width="2"/>`,
    placeRobot(data.robotSvg, px + 14, py + 14, ps - 28),
    lockup(cx, 58),
    ...lines.text.map((t, i) => `<text x="${cx - 3}" y="${(top + lh * i).toFixed(1)}" font-family="WP Display" font-size="${lines.size}" letter-spacing="${(lines.size * -0.045).toFixed(2)}" fill="${C.ink}">${esc(t)}</text>`),
    `<text x="${cx}" y="${hy + 50}" font-family="WP UI" font-size="26" fill="${C.dim}">A Workparty bot</text>`,
  ];
  // Signature slot y 418..500: empty for unsigned agents, so the card never implies a claim.
  const sig = data.signature;
  if (sig) {
    p.push(tag(cx, 418, 'SIGNED', C.okBg, C.okInk));
    p.push(`<text x="${cx + measure('SIGNED', 'WPUISemi', 15, 0.1) + 36}" y="439" font-family="WP UI" font-size="21" fill="${C.ink}">by its own TAP key</text>`);
    const f = fitText(`key ${sig.keyLabel}${sig.date ? ` \u00b7 ${sig.date}` : ''}`, 'WPMono', cw, [20, 18, 16], 0);
    p.push(`<text x="${cx}" y="484" font-family="WP Mono" font-size="${f.size}" fill="${C.dim}">${esc(f.text)}</text>`);
  }
  p.push(`<line x1="${cx}" y1="534" x2="${W - 56}" y2="534" stroke="${C.ink}" stroke-width="2"/>`);
  p.push(`<text x="${cx}" y="572" font-family="WP Mono" font-size="24" fill="${C.ink}">bots.workparty.dev</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${p.join('')}</svg>`;
}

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
