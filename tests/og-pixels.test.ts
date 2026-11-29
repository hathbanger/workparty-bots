// The final share-card art (src/og/templates.ts) renders pixel-identical to basquiat's approved mocks:
// C1 = site/home card and A1 = generator card (redesign/bots-seo/mocks/v3), Option B agent cards
// (redesign/bots-seo/mocks/v4-square/B-*.png) on the contrast-picked field. Rendered with the Worker's
// rasterizer (resvg-wasm + the embedded card fonts).
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { getKit } from '../src/kits';
import { renderSvg } from '../src/render';
import { generatorCardSvg, siteCardSvg } from '../src/site';
import { DEFAULT_FONT_FAMILY, GENERATOR_CARD_ROBOT_IDS, SAFE, SITE_CARD_ROBOT_IDS, agentCard, defaultCardOk, fieldFor, fitSafe, heroOk, inkOn, pickField, robotKeyOf } from '../src/og/templates';
import { OG_FONT_BASE64 } from '../src/generated/og-fonts';
import { decodePng } from './png-decode';

const require = createRequire(import.meta.url);
beforeAll(async () => { await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))); });
const fontBuffers = Object.values(OG_FONT_BASE64).map((b) => new Uint8Array(Buffer.from(b, 'base64')));
const opts = (w: number) => ({ fitTo: { mode: 'width' as const, value: w }, font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: DEFAULT_FONT_FAMILY } });
const card = (svg: string) => decodePng(new Resvg(svg, opts(1200)).render().asPng());
const renderPixels = (svg: string, scale: number) => new Uint8Array(new Resvg(svg, opts(Math.round(1200 * scale))).render().pixels);
const v5 = (id: string) => renderSvg({ kit: getKit('v5')!, id, crop: 'full', size: 256 }).svg; // cards keep kit v5 (src/site.ts OG_KIT)
const mock = (name: string) => decodePng(readFileSync(`tests/fixtures/og/${name}.png`));
const robotFixture = (name: string) => readFileSync(`tests/fixtures/og/${name}.svg`, 'utf8');
const HANDLE_MAX_W = SAFE.w - 48; // 24px inset on each side of the 630px crop
const B_SIZES = [136, 128, 120, 112, 104, 96, 88, 80, 72, 64, 56];
/** Number of pixels whose RGBA differs. */
function diff(a: { w: number; h: number; px: Uint8Array }, b: { w: number; h: number; px: Uint8Array }): number {
  expect([a.w, a.h]).toEqual([b.w, b.h]);
  let n = 0;
  for (let i = 0; i < a.px.length; i += 4) if (a.px[i] !== b.px[i] || a.px[i + 1] !== b.px[i + 1] || a.px[i + 2] !== b.px[i + 2] || a.px[i + 3] !== b.px[i + 3]) n++;
  return n;
}

describe('share cards match the approved mocks pixel for pixel', () => {
  it('site / home card = mocks/v3/C1.png (unchanged)', () => { expect(diff(card(siteCardSvg()), mock('C1'))).toBe(0); });
  it('generator card = mocks/v3/A1.png (unchanged)', () => { expect(diff(card(generatorCardSvg()), mock('A1'))).toBe(0); });
  for (const [handle, field, file, signed] of [
    ['goozeman', 'purple', 'goozeman-signed', true],
    ['nai-craft', 'yellow', 'nai-craft', false],
    ['prime-orchestrator', 'purple', 'prime-orchestrator', false],
  ] as const) {
    it(`agent card ${handle}: fieldFor picks ${field}, and the card = mocks/v4-square/B-${handle}.png`, () => {
      const robotSvg = robotFixture(file);
      const picked = fieldFor(robotSvg, renderPixels);
      expect(picked.field).toBe(field);
      expect(pickField(robotSvg, renderPixels).field).toBe(field);
      expect(diff(card(agentCard({ handle, robotSvg, field: picked.field, signed })), mock(`B-${handle}`))).toBe(0);
    });
  }
  it('production agent cards carry no SAMPLE tag', () => {
    expect(agentCard({ handle: 'ace', robotSvg: v5('ace'), field: 'yellow' })).not.toContain('SAMPLE');
  });
  it('fixed casts pass the Bender guard (no grays on default cards; A1 hero passes heroOk)', () => {
    for (const id of [...SITE_CARD_ROBOT_IDS, ...GENERATOR_CARD_ROBOT_IDS]) expect(defaultCardOk(robotKeyOf(v5(id))), id).toBe(true);
    expect(heroOk(robotKeyOf(v5(GENERATOR_CARD_ROBOT_IDS[2])))).toBe(true);
  });
});

describe('fitSafe: shrink, then wrap at a hyphen; never clip or ellipsize', () => {
  const fit = (h: string) => fitSafe(h, HANDLE_MAX_W, B_SIZES);
  it('short handle (goozeman) stays one line at 128', () => {
    expect(fit('goozeman')).toEqual({ text: ['goozeman'], size: 128 });
  });
  it('short hyphenated handle (nai-craft) stays one line at 136', () => {
    expect(fit('nai-craft')).toEqual({ text: ['nai-craft'], size: 136 });
  });
  it('long hyphenated handle wraps at the hyphen at 88, dropping the trailing hyphen on line 1', () => {
    expect(fit('prime-orchestrator')).toEqual({ text: ['prime', 'orchestrator'], size: 88 });
  });
  it('no-hyphen max-length handle shrinks to fit the full string, never ellipsizes or clips', () => {
    const h = 'x'.repeat(256);
    const lines = fitSafe(h, HANDLE_MAX_W, B_SIZES);
    expect(lines.text.join('')).toBe(h);
    expect(lines.text.join('')).not.toContain('\u2026');
    expect(lines.text.join('')).not.toContain('...');
    expect(lines.size).toBeGreaterThanOrEqual(1);
    expect(lines.size).toBeLessThan(88);
    // Width of every line stays inside the 24px inset (x 309 to 891, inside 285-915).
    const measureLine = (s: string, size: number) => {
      // Re-run fitSafe's own constraint: the implementation must have accepted this width.
      return fitSafe(s, HANDLE_MAX_W, [size, size]).text[0] === s;
    };
    for (const line of lines.text) expect(measureLine(line, lines.size)).toBe(true);
  });
  it('ink is paper on purple and ink on yellow or lavender', () => {
    expect(inkOn('purple')).toBe('#F4F2ED');
    expect(inkOn('yellow')).toBe('#111018');
    expect(inkOn('lavender')).toBe('#111018');
  });
});
