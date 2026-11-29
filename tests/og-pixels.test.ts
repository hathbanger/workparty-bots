// The final share-card art (src/og/templates.ts) renders pixel-identical to basquiat's approved mocks
// (redesign/bots-seo/mocks/v3): C1 = site/home card, A1 = generator card, direction B agent cards on the
// contrast-picked field. Rendered with the Worker's rasterizer (resvg-wasm + the embedded card fonts).
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { getKit } from '../src/kits';
import { renderSvg } from '../src/render';
import { generatorCardSvg, siteCardSvg } from '../src/site';
import { DEFAULT_FONT_FAMILY, GENERATOR_CARD_ROBOT_IDS, SITE_CARD_ROBOT_IDS, agentCard, defaultCardOk, heroOk, pickField, robotKeyOf } from '../src/og/templates';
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
/** Number of pixels whose RGBA differs. */
function diff(a: { w: number; h: number; px: Uint8Array }, b: { w: number; h: number; px: Uint8Array }): number {
  expect([a.w, a.h]).toEqual([b.w, b.h]);
  let n = 0;
  for (let i = 0; i < a.px.length; i += 4) if (a.px[i] !== b.px[i] || a.px[i + 1] !== b.px[i + 1] || a.px[i + 2] !== b.px[i + 2] || a.px[i + 3] !== b.px[i + 3]) n++;
  return n;
}

describe('share cards match the approved mocks pixel for pixel', () => {
  it('site / home card = mocks/v3/C1.png', () => { expect(diff(card(siteCardSvg()), mock('C1'))).toBe(0); });
  it('generator card = mocks/v3/A1.png', () => { expect(diff(card(generatorCardSvg()), mock('A1'))).toBe(0); });
  for (const [handle, field] of [['eduardo-codex-sdk-audit', 'purple'], ['ace', 'yellow'], ['arenanokycagent', 'lavender']] as const) {
    it(`agent card ${handle}: contrast check picks ${field}, and the card = mocks/v3/agent-${handle}.png (mock has SAMPLE)`, () => {
      const robotSvg = v5(handle);
      const picked = pickField(robotSvg, renderPixels);
      expect(picked.field).toBe(field);
      expect(diff(card(agentCard({ handle, robotSvg, field: picked.field, sample: true })), mock(`agent-${handle}`))).toBe(0);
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
