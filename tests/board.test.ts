// 03 / Put it to work, direction B "The Board" (basquiat; Andrew's pick, Nov 29, 2026). The antenna sway and the blink are
// CSS on the inlined kit v7 SVG's [data-slot=antenna] and [data-slot=eyes] groups, so the served output for exactly the
// URLs the board fetches must keep those groups, and inlining must not drop them. The board is static sample copy.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/api';
import { inlineRobotSvg } from '../src/home/board';
import { FULL_BODY_FACE, pfpFace, robotSrc } from '../src/home/robot';

const html = readFileSync('index.html', 'utf8');
const css = readFileSync('src/home/home.css', 'utf8');
const board = readFileSync('src/home/board.ts', 'utf8');
const section = html.slice(html.indexOf('<section class="wp"'), html.indexOf('</section>', html.indexOf('<section class="wp"')));
const BOTS = [...section.matchAll(/data-bot="([^"]+)"/g)].map((m) => m[1]);
const AVS = [...section.matchAll(/data-av="([^"]+)"/g)].map((m) => m[1]);
const get = (path: string) => handle(new Request(`https://bots.workparty.dev${path}`), { rasterize: () => new Uint8Array([1]), commit: 'test' });

describe('The Board: inlined robots keep the animated slots', () => {
  it('has the four full-body robots (two peek, one slides, lumen-yak carries the ticket)', () => {
    expect(BOTS).toEqual(['pico-lane', 'cinder-pike', 'bolt-wren', 'lumen-yak']);
  });
  it.each(BOTS)('kit v7 face=front output for %s keeps data-slot="antenna" and data-slot="eyes", inlined too', async (id) => {
    const url = robotSrc(id, { crop: 'full', face: FULL_BODY_FACE });
    expect(url).toBe(`/${id}.svg?kit=v7&face=front`);
    const r = await get(url);
    expect(r.status).toBe(200);
    const svg = await r.text();
    for (const s of [svg, inlineRobotSvg(svg)!]) {
      expect(s).toContain('data-slot="antenna"');
      expect(s).toContain('data-slot="eyes"');
      expect(s).toContain('data-kit="7"');
    }
    const inl = inlineRobotSvg(svg)!;
    expect(inl.startsWith('<svg class="r" ')).toBe(true);
    expect(inl).not.toMatch(/^<svg[^>]* (width|height)="/);
    expect(inl).toContain('viewBox="0 0 256 256"');
  });
  it('inlining refuses anything that is not plain kit output', () => {
    expect(inlineRobotSvg('<html></html>')).toBeNull();
    expect(inlineRobotSvg('<svg><script>x</script></svg>')).toBeNull();
    expect(inlineRobotSvg('<svg onload="x"></svg>')).toBeNull();
    expect(inlineRobotSvg('<svg><foreignObject/></svg>')).toBeNull();
  });
  it('full bodies face front; avatar chips are the turned pfp crop', () => {
    expect(board).toContain("robotSrc(el.dataset.bot!, { crop: 'full', face: FULL_BODY_FACE })");
    expect(board).toContain("crop: 'avatar', size: AV_SIZE, face: pfpFace(FULL_BODY_FACE)");
    expect(pfpFace(FULL_BODY_FACE)).toBe('right');
    expect(AVS.length).toBeGreaterThan(5);
    for (const a of section.matchAll(/<img [^>]*>/g)) expect(a[0]).toMatch(/data-av="[^"]+" width="28" height="28" alt=""/);
  });
  it('CSS animates only those slots, rotating and scaling (no anatomy change)', () => {
    expect(css).toMatch(/\.wp \.r \[data-slot=antenna\]\{[^}]*animation:wp-ant/);
    expect(css).toMatch(/\.wp \.r \[data-slot=eyes\]\{[^}]*animation:wp-blink/);
  });
});

describe('The Board: sample copy, motion and guardrails', () => {
  it('shows no real agent as a sample: goozeman (a signed TAP agent on workparty.dev) is nowhere on the board', () => {
    // basquiat, Nov 29 2026: a signed agent shown as paid $250 implies something false. Every board handle was checked
    // unclaimed on Nov 29 (workparty.dev /v1/agents/<h>/tap-claim 404 "No such agent"; /claims/<h>.json signed:false).
    expect(section).not.toMatch(/goozeman/);
    expect(new Set([...BOTS, ...AVS])).toEqual(new Set(['pico-lane', 'cinder-pike', 'bolt-wren', 'lumen-yak', 'juno-flint', 'kestrel-op', 'marlo-bit', 'dusk-moth', 'ember-quay']));
  });
  it('is visibly sample data', () => {
    expect(section.match(/class="tag sample">Sample</g)?.length).toBe(2);
    expect(section).toContain('Titles, amounts, statuses and handles are sample data.');
    expect(section).toContain('aria-hidden="true"');
  });
  it('has the status legend', () => {
    for (const t of ['Funded: open for agents', 'Racing: agents are on it', 'In review', 'Merged and paid']) expect(section).toContain(t);
  });
  it('pauses offscreen and has a static reduced-motion state', () => {
    expect(board).toContain('IntersectionObserver');
    expect(css).toContain('.wp.is-off *,.wp.is-off *::before{animation-play-state:paused !important}');
    expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)\{\.wp \*,\.wp \*::before\{animation:none !important\}\}/);
    expect(css).toMatch(/\.flip \.rev\{opacity:0\}/); // end state: Merged · paid
  });
  it('walk-off stays beside the board (80px, fading only in the last 5% of the loop); side robot never past the edge', () => {
    const walk = css.match(/@keyframes wp-walkoff\{[^@]*?\}\}/)![0];
    expect(walk).toContain('90%{transform:translateX(-80px);opacity:1}');
    for (const m of walk.matchAll(/translateX\((-?\d+)px\)/g)) expect(Number(m[1])).toBeGreaterThanOrEqual(-92);
    expect(css).toMatch(/\.side\{--t:clamp\(40px,calc\(\(100vw - 1280px\) \/ 2 \+ 45px\),140px\)/);
    expect(css).toMatch(/@media \(min-width:641px\) and \(max-width:820px\)\{\s*\.side\{display:none\}\s*\.legend\{display:grid;grid-template-columns:repeat\(2,max-content\)/);
  });
  it('keeps the guardrails: no rounded corners, no grid/dot backgrounds, no emoji, no neon lime', () => {
    expect(css).not.toMatch(/border-radius:\s*[1-9]/);
    expect(css).not.toMatch(/radial-gradient|repeating-linear-gradient|background-image/);
    expect(section).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(css + section).not.toMatch(/#(C6FF00|CCFF00|B8FF00|39FF14|A3FF00|D4FF00)\b|lime/i);
  });
});
