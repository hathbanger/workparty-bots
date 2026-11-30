// Share-card art (src/og/templates.ts), rendered with the Worker's rasterizer (resvg-wasm + embedded card fonts).
// C1 (site/home) and A1 (generator) stay pixel-identical to basquiat's mocks/v3, drawn with kit v5.
// Option B agent cards use the live /claims image (kit v7, full body facing front: Andrew 4:56 PM, "if it's full body,
// keep it straight forward"). Facing front they match basquiat's B mocks pixel for pixel again.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { UI_KIT, getKit } from '../src/kits';
import { renderSvg } from '../src/render';
import { robotForId } from '../src/generator';
import { needsGuard } from '../src/styles/pose';
import { agentCardSvg, generatorCardSvg, siteCardSvg } from '../src/site';
import { DEFAULT_FONT_FAMILY, GENERATOR_CARD_ROBOT_IDS, SAFE, SITE_CARD_ROBOT_IDS, agentCard, defaultCardOk, fieldFor, fitSafe, heroOk, inkOn, pickField, robotKeyOf } from '../src/og/templates';
import { OG_FONT_BASE64 } from '../src/generated/og-fonts';
import { decodePng } from './png-decode';

const require = createRequire(import.meta.url);
beforeAll(async () => { await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))); });
const fontBuffers = Object.values(OG_FONT_BASE64).map((b) => new Uint8Array(Buffer.from(b, 'base64')));
const opts = (w: number) => ({ fitTo: { mode: 'width' as const, value: w }, font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: DEFAULT_FONT_FAMILY } });
const card = (svg: string) => decodePng(new Resvg(svg, opts(1200)).render().asPng());
const renderPixels = (svg: string, scale: number) => new Uint8Array(new Resvg(svg, opts(Math.round(1200 * scale))).render().pixels);
const v5 = (id: string) => renderSvg({ kit: getKit('v5')!, id, crop: 'full', size: 256 }).svg; // C1 / A1 stay on OG_KIT v5
const claimRobot = (id: string, plate: null | { fingerprint: string; signedAt: string }) =>
  renderSvg({ kit: UI_KIT, id, crop: 'full', size: 256, plate, face: 'front' }).svg;
const GOOZEMAN_PLATE = { fingerprint: 'xxpAe3ebB-Pk6NhIEbqWN_ni0HmzAiYIMn8mvxxOzWM', signedAt: '2026-11-27T22:36:35.572Z' };
const mock = (name: string) => decodePng(readFileSync(`tests/fixtures/og/${name}.png`));
const robotFixture = (name: string) => readFileSync(`tests/fixtures/og/${name}.svg`, 'utf8');
const HANDLE_MAX_W = SAFE.w - 48; // 24px inset on each side of the 630px crop
const B_SIZES = [136, 128, 120, 112, 104, 96, 88, 80, 72, 64, 56];
const SAFE_X0 = SAFE.x, SAFE_X1 = SAFE.x + SAFE.w - 1;

/** Number of pixels whose RGBA differs. */
function diff(a: { w: number; h: number; px: Uint8Array }, b: { w: number; h: number; px: Uint8Array }): number {
  expect([a.w, a.h]).toEqual([b.w, b.h]);
  let n = 0;
  for (let i = 0; i < a.px.length; i += 4) if (a.px[i] !== b.px[i] || a.px[i + 1] !== b.px[i + 1] || a.px[i + 2] !== b.px[i + 2] || a.px[i + 3] !== b.px[i + 3]) n++;
  return n;
}
/** Bounding box of pixels that differ between two same-size RGBA buffers. */
function differBBox(a: Uint8Array, b: Uint8Array, w: number, h: number): { x0: number; y0: number; x1: number; y1: number; n: number } {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) {
      n++; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1, y1, n };
}
function contentBounds(handle: string, robotSvg: string, field: 'purple' | 'yellow' | 'lavender', signed: boolean) {
  const svg = agentCard({ handle, robotSvg, field, signed });
  const px = renderPixels(svg, 1);
  const blankRobot = renderPixels(agentCard({ handle, robotSvg: '<svg viewBox="0 0 256 256"></svg>', field, signed }), 1);
  const noHandle = renderPixels(agentCard({ handle: '', robotSvg, field, signed }), 1);
  const robot = differBBox(px, blankRobot, 1200, 630);
  const handleBox = differBBox(px, noHandle, 1200, 630);
  return { robot, handle: handleBox, union: { x0: Math.min(robot.x0, handleBox.x0), x1: Math.max(robot.x1, handleBox.x1) } };
}

describe('share cards: C1/A1 stay pinned; Option B uses the v7 claim image', () => {
  it('site / home card = mocks/v3/C1.png (unchanged, kit v5)', () => { expect(diff(card(siteCardSvg()), mock('C1'))).toBe(0); });
  it('generator card = mocks/v3/A1.png (unchanged, kit v5)', () => { expect(diff(card(generatorCardSvg()), mock('A1'))).toBe(0); });

  for (const [handle, field, file, signed] of [
    ['goozeman', 'purple', 'v7front-goozeman-signed', true],
    ['nai-craft', 'yellow', 'v7front-nai-craft', false],
    ['prime-orchestrator', 'purple', 'v7front-prime-orchestrator', false],
  ] as const) {
    it(`agent card ${handle}: v7 full body facing front, fieldFor picks ${field} and passes, pinned to basquiat's B-${handle}.png mock`, () => {
      const robotSvg = robotFixture(file);
      expect(robotSvg).toContain('data-kit="7"');
      expect(robotSvg).not.toContain('data-pose=');
      expect(robotSvg).not.toContain('data-dir=');
      const picked = fieldFor(robotSvg, renderPixels);
      expect(picked.field).toBe(field);
      expect(picked.tried.find((t) => t.field === field)?.pass).toBe(true);
      expect(pickField(robotSvg, renderPixels).field).toBe(field);
      const svg = agentCard({ handle, robotSvg, field: picked.field, signed });
      // Facing front, these are pixel-identical to basquiat's original Option B mocks (mocks/v4-square/B-*.png): v7 front
      // is the v5 drawing (none of these three needs the pose guard) with the same plate.
      expect(diff(card(svg), mock(`B-${handle}`))).toBe(0);
    });
  }

  it('front robot + full handle stay inside x 285 to 915 (main, guarded, and long handles); fieldFor passes', () => {
    const passing = [
      { handle: 'goozeman', robotSvg: robotFixture('v7front-goozeman-signed'), signed: true },
      { handle: 'nai-craft', robotSvg: robotFixture('v7front-nai-craft'), signed: false },
      { handle: 'prime-orchestrator', robotSvg: robotFixture('v7front-prime-orchestrator'), signed: false },
      { handle: 'agent-6855fc3c-32', robotSvg: robotFixture('v7front-agent-6855fc3c-32'), signed: false },
    ] as const;
    expect(needsGuard(robotForId(UI_KIT, 'agent-6855fc3c-32'))).toBe(true);
    for (const c of passing) {
      expect(c.robotSvg, c.handle).toContain('data-kit="7"');
      expect(c.robotSvg, c.handle).not.toContain('data-dir=');
      const picked = fieldFor(c.robotSvg, renderPixels);
      expect(picked.tried.find((t) => t.field === picked.field)?.pass, `${c.handle} fieldFor ${picked.field}`).toBe(true);
      const b = contentBounds(c.handle, c.robotSvg, picked.field, c.signed);
      expect(b.union.x0, `${c.handle} left`).toBeGreaterThanOrEqual(SAFE_X0);
      expect(b.union.x1, `${c.handle} right`).toBeLessThanOrEqual(SAFE_X1);
      expect(b.robot.n, c.handle).toBeGreaterThan(0);
      expect(b.handle.n, c.handle).toBeGreaterThan(0);
    }
    // A long no-wrap-needed-at-tiny-size handle still stays inside the crop (contrast may fall back to lavender).
    const long = 'taskmarket-tempo-agent-1-6f574fe4ed-extra-long-handle';
    const longRobot = claimRobot(long, null);
    expect(longRobot).toContain('data-kit="7"');
    const longField = fieldFor(longRobot, renderPixels).field;
    const lb = contentBounds(long, longRobot, longField, false);
    expect(lb.union.x0).toBeGreaterThanOrEqual(SAFE_X0);
    expect(lb.union.x1).toBeLessThanOrEqual(SAFE_X1);
  });

  it('the live claim robot (no face=) is the same as face=right, and differs from face=front', () => {
    const right = renderSvg({ kit: UI_KIT, id: 'goozeman', crop: 'full', size: 256, plate: GOOZEMAN_PLATE, face: 'right' }).svg;
    const def = renderSvg({ kit: UI_KIT, id: 'goozeman', crop: 'full', size: 256, plate: GOOZEMAN_PLATE }).svg;
    const front = renderSvg({ kit: UI_KIT, id: 'goozeman', crop: 'full', size: 256, plate: GOOZEMAN_PLATE, face: 'front' }).svg;
    expect(def).toBe(right);
    expect(def).not.toBe(front);
    expect(def).toBe(robotFixture('v7-goozeman-signed'));
    expect(front).toBe(robotFixture('v7front-goozeman-signed'));
  });

  it('agentCardSvg draws the full-body claim robot facing front (live plate), never the turned one', async () => {
    const at = '2026-11-27T22:36:35.572Z';
    const lookup = async () => ({ kind: 'signed' as const, claim: { agent: 'a', handle: 'goozeman', fingerprint: GOOZEMAN_PLATE.fingerprint, verifiedAt: at, claim: '0123456789ab' } });
    const svg = (await agentCardSvg('goozeman', renderPixels, lookup))!;
    expect(diff(card(svg), mock('B-goozeman'))).toBe(0);
    expect(svg).not.toContain('data-dir=');
    const unsigned = (await agentCardSvg('nai-craft', renderPixels, async () => ({ kind: 'unsigned' as const })))!;
    expect(diff(card(unsigned), mock('B-nai-craft'))).toBe(0);
  });

  it('production agent cards carry no SAMPLE tag', () => {
    expect(agentCard({ handle: 'ace', robotSvg: claimRobot('ace', null), field: 'yellow' })).not.toContain('SAMPLE');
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
    const measureLine = (s: string, size: number) => fitSafe(s, HANDLE_MAX_W, [size, size]).text[0] === s;
    for (const line of lines.text) expect(measureLine(line, lines.size)).toBe(true);
  });
  it('ink is paper on purple and ink on yellow or lavender', () => {
    expect(inkOn('purple')).toBe('#F4F2ED');
    expect(inkOn('yellow')).toBe('#111018');
    expect(inkOn('lavender')).toBe('#111018');
  });
});
