// Ported from basquiat's reference suite (generator/tests/extras.test.ts, polish export 23:03 MST), imports pointed at
// ./src (a shim over our kit v3). Adaptations are marked 'port:' below.
// Gate 7 (kit v3): accessories, wear & decals, moods. Every check runs on all 16 v3 heads x 5 proportions.
import { describe, expect, it } from 'vitest';
import { compose, hatXf, headXf, pickForCrew, pickForId, picksForGroup, resolve, robotForId, robotsForGroup, type Layer, type Pick } from './src/generator';
import { COLORWAYS, NEUTRALS, PALETTE_HEX, ROLES, STROKE_WIDTHS, ALLOWED_ELEMENTS, VIEWBOX } from './src/kit';
import { KITS } from './src/kits';
import { ACCESSORIES, ANCHORS_V3, DECALS } from './src/extras';
import { EYE_SOCKETS, MOODS, MOOD_ZONE, POSE_BODIES, moodPupils, posedBody, moodTokens, deltaE, contrast, chroma, LID_RULE, BROW_RULE } from './src/moods';
import HEAD_META from './src/head-meta'; // port: kits/v3/kit.json headMeta
import { PARTS } from './src/parts';
import { alpha, bbox, breathe, raster, type Raster } from './raster';
import { elements, parseSvg } from './helpers';
import { EYE_BOX, LEGIBILITY, meanAbsDiff, stats, toAvatar } from './legibility-metrics';

const K = KITS[3], X = K.extras!;
const P = K.proportions!.length;
const BASE3: Pick = { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 6, proportion: 0, accessory: 0, decalCount: 0, decalA: 0, decalB: 0, mood: 0, panel: 7 };
const R = (p: Partial<Pick>, mood?: string) => resolve({ ...BASE3, ...p }, 3, { guard: false, mood });
const L = (p: Partial<Pick>, only: Layer[], mood?: string, w = 256) => raster(compose(R(p, mood), { only }), w);
const accIndex = (id: string) => X.accessories.findIndex((a) => a.id === id) + 1;
const decIndex = (id: string) => X.decals.findIndex((d) => d.id === id);
const combos = () => K.parts.head.flatMap((h, hi) => Array.from({ length: P }, (_, pr) => ({ hi, pr, tag: `${h.id}.p${pr}` })));
const each = (r: Raster, fn: (x: number, y: number) => void) => {
  const b = bbox(r);
  for (let y = Math.max(0, b.y0); y < Math.min(r.h, b.y1); y++) for (let x = Math.max(0, b.x0); x < Math.min(r.w, b.x1); x++) if (alpha(r, x, y) > 8) fn(x, y);
};
const overlap = (a: Raster, b: Raster, pred: (x: number, y: number) => boolean = () => true) => { let n = 0; each(a, (x, y) => { if (alpha(b, x, y) > 8 && pred(x, y)) n++; }); return n; };
const outside = (a: Raster, b: Raster, min = 250) => { let n = 0; each(a, (x, y) => { if (alpha(b, x, y) < min) n++; }); return n; };
const union = (rs: Raster[]): Raster => { const u = { w: 256, h: 256, px: new Uint8Array(256 * 256 * 4) }; for (const r of rs) for (let i = 3; i < r.px.length; i += 4) u.px[i] = Math.max(u.px[i], r.px[i]); return u; };
const v3Bodies = [...K.parts.body.map((b) => b.id), ...POSE_BODIES].map((id) => PARTS.body.findIndex((b) => b.id === id));
const bodyLayer = (bi: number) => raster(compose(resolve({ ...BASE3, body: bi }, { ...K, parts: { ...K.parts, body: PARTS.body } }, { guard: false }), { only: ['body'] }));

describe('extras files (drop-in format)', () => {
  const tokens = new Set<string>([...ROLES, ...Object.keys(NEUTRALS)]);
  for (const [slot, list] of [['accessory', ACCESSORIES], ['decal', DECALS]] as const) {
    it(`${slot} files carry data-kit/slot/part/name plus their anchor metadata and paint with roles or neutrals only`, () => {
      for (const p of list) {
        const root = parseSvg(p.source);
        expect(root.getAttribute('viewBox')).toBe(VIEWBOX);
        expect(root.getAttribute('data-kit'), p.id).toBe('3');
        expect(root.getAttribute('data-slot')).toBe(slot);
        expect(root.getAttribute('data-part')).toBe(p.id);
        expect(root.getAttribute('data-name')).toBeTruthy();
        expect(p.file).toMatch(new RegExp(`^kits/v3/parts/${slot}/\\d{2}-${p.id}\\.svg$`)); // port: files live under kits/v3/
        if (slot === 'accessory') { expect(ANCHORS_V3).toContain(root.getAttribute('data-anchor')); expect(Number.isFinite(Number(root.getAttribute('data-z')))).toBe(true); }
        else { expect(['head', 'body']).toContain(root.getAttribute('data-target')); expect(root.getAttribute('data-spot')).toMatch(/^[a-z-]+$/); }
        for (const el of elements(root)) {
          expect(ALLOWED_ELEMENTS, `${p.id} <${el.tagName}>`).toContain(el.tagName);
          for (const a of ['fill', 'stroke']) { const v = el.getAttribute(a); if (v && v !== 'none') expect(tokens.has(v.slice(1)) && v.startsWith('@'), `${p.id} ${a}=${v}`).toBe(true); }
          const sw = el.getAttribute('stroke-width'); if (sw) expect(STROKE_WIDTHS.has(Number(sw)), `${p.id} stroke-width ${sw}`).toBe(true);
        }
        expect(p.id + p.name).not.toMatch(/cigar|bender|futurama/i);
      }
    });
  }
  it('neutral tokens are palette colors', () => { for (const v of Object.values(NEUTRALS)) expect(PALETTE_HEX.has(v)).toBe(true); });
  it('kit v3 has 12 accessory options (none + 11), 10 decals on 7 spots, 8 moods; every v3 eyes part declares sockets', () => {
    expect(X.accessories.length + 1).toBe(12);
    expect(X.decals).toHaveLength(10);
    expect(new Set(X.decals.map((d) => d.spot)).size).toBe(7);
    expect(X.moods.map((m) => m.id)).toEqual(['neutral', 'smug', 'sleepy', 'panicked', 'scheming', 'celebrating', 'glitching', 'focused']);
    for (const e of K.parts.eyes) expect(EYE_SOCKETS[e.id], e.id).toBeTruthy();
    for (const e of PARTS.eyes) expect(EYE_SOCKETS[e.id], e.id).toBeTruthy();
  });
});

describe('accessories sit correctly on every head x proportion', () => {
  it('hats rest on the head (touching), never cover the eyes, and replace the antenna', async () => {
    const hats = X.accessories.filter((a) => a.anchor === 'head-top');
    expect(hats.length).toBe(4);
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const head = L({ head: hi, proportion: pr }, ['head']);
      const eyes = union(K.parts.eyes.map((_, e) => L({ head: hi, proportion: pr, eyes: e }, ['eyes'])));
      for (const a of hats) {
        const p = { head: hi, proportion: pr, accessory: accIndex(a.id), antenna: 1 };
        const hat = L(p, ['accessory']);
        expect(overlap(hat, head), `${a.id} floats on ${tag}`).toBeGreaterThan(40);
        expect(overlap(hat, eyes), `${a.id} covers eyes on ${tag}`).toBe(0);
        expect(R(p).extras!.antennaHidden).toBe(true);
        expect(compose(R(p))).not.toMatch(/data-slot="antenna"/);
      }
    }
  });
  it('hats scale with the head: brim width tracks crown width x proportion (per-head clamp 0.92-1.35), strokes stay ~5px', () => {
    const bow = accIndex('bowler');
    const ratio = (hi: number, pr: number) => { const bb = bbox(L({ head: hi, proportion: pr, accessory: bow }, ['accessory'])); const r = R({ head: hi, proportion: pr }); return (bb.x1 - bb.x0) / (2 * (HEAD_META as any)[K.parts.head[hi].id].crownHw * r.stretch!.sx); };
    const ref = ratio(K.parts.head.findIndex((h) => h.id === 'tall-dome'), 0);
    for (const { hi, pr, tag } of combos()) {
      const s = hatXf(R({ head: hi, proportion: pr, accessory: bow })).s;
      expect(s, tag).toBeGreaterThanOrEqual(0.92); expect(s, tag).toBeLessThanOrEqual(1.35);
      if (s > 0.921 && s < 1.349) expect(Math.abs(ratio(hi, pr) / ref - 1), `bowler width vs crown on ${tag}`).toBeLessThan(0.12);
      const svg = compose(R({ head: hi, proportion: pr, accessory: bow }), { only: ['accessory'] });
      for (const w of svg.matchAll(/stroke-width="([\d.]+)"/g)) expect(+w[1] * s, tag).toBeLessThanOrEqual(5.01);
    }
  });
  it('mood brows read under every hat: head x hat x mood x proportion, no brow pixel under a brim, and every mood still differs from neutral at 48px', async () => {
    const hats = X.accessories.filter((a) => a.anchor === 'head-top').map((a) => accIndex(a.id));
    const browEyes = ['round-goggles', 'visor-pupils'].map((id) => K.parts.eyes.findIndex((e) => e.id === id));
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const xf = headXf(R({ head: hi, proportion: pr }));
      const browLine = xf.sy * 84 + xf.ty; // brows live above the eye sockets (socket tops >= y 79 in head space)
      const moods = browEyes.flatMap((e) => MOODS.slice(1).filter((m) => m.brows || m.sweat).map((m) => ({ m, e, r: L({ head: hi, proportion: pr, eyes: e }, ['mood'], m.id) })));
      for (const a of hats) {
        const hat = L({ head: hi, proportion: pr, accessory: a }, ['accessory']);
        for (const { m, e, r } of moods) {
          let brow = 0, hid = 0;
          each(r, (x, y) => { if (y < browLine) { brow++; if (alpha(hat, x, y) > 8) hid++; } });
          expect(brow, `${m.id} has brows on ${tag}`).toBeGreaterThan(30);
          expect(hid, `${X.accessories[a - 1].id} hides ${m.id} brows (${K.parts.eyes[e].id}) on ${tag}`).toBe(0);
        }
      }
    }
    // and every mood still reads at 48px with each hat on (standard proportion, two eyes families)
    for (let hi = 0; hi < K.parts.head.length; hi++) for (const a of hats) for (const e of browEyes) {
      const base = raster(compose(R({ head: hi, eyes: e, accessory: a }, 'neutral'), { mode: 'avatar' }), 48);
      for (const m of MOODS.slice(1)) {
        const d = meanAbsDiff(base, raster(compose(R({ head: hi, eyes: e, accessory: a }, m.id), { mode: 'avatar' }), 48), toAvatar({ x0: 86, y0: 60, x1: 170, y1: 112 }, 48));
        expect(d, `${m.id} under ${X.accessories[a - 1].id} on ${K.parts.head[hi].id}`).toBeGreaterThanOrEqual(LEGIBILITY.minPartDistance);
      }
    }
  });
  it('headphones hug the head sides, clear of every eyes and mouth part', async () => {
    const hp = accIndex('headphones');
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const head = L({ head: hi, proportion: pr }, ['head']);
      const face = union([...K.parts.eyes.map((_, e) => L({ head: hi, proportion: pr, eyes: e }, ['eyes'])), ...K.parts.mouth.map((_, m) => L({ head: hi, proportion: pr, mouth: m }, ['mouth']))]);
      const r = R({ head: hi, proportion: pr, accessory: hp });
      const cups = raster(compose(r, { only: ['accessory'] }).replace(/<g data-slot="accessory"[^>]*data-z="-5"[^>]*>.*?<\/g>/, ''));
      expect(overlap(cups, head), `cups off ${tag}`).toBeGreaterThan(60);
      expect(overlap(cups, face), `cups on face ${tag}`).toBe(0);
    }
  });
  it('face pieces (eyepatch, monocle) stay on the head, straps clipped to the silhouette', async () => {
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const head = L({ head: hi, proportion: pr }, ['head']);
      for (const id of ['eyepatch', 'monocle']) for (let e = 0; e < K.parts.eyes.length; e++) {
        const a = L({ head: hi, proportion: pr, eyes: e, accessory: accIndex(id) }, ['accessory']);
        expect(outside(a, head, 200), `${id} leaves ${tag}`).toBe(0);
      }
    }
  });
  it('neck pieces never touch any mouth on any head x proportion', async () => {
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const mouths = union(K.parts.mouth.map((_, m) => L({ head: hi, proportion: pr, mouth: m }, ['mouth'])));
      for (const a of X.accessories.filter((a) => a.anchor === 'neck')) expect(overlap(L({ head: hi, proportion: pr, accessory: accIndex(a.id) }, ['accessory']), mouths), `${a.id} on mouth ${tag}`).toBe(0);
    }
  });
  it('no accessory (except back pieces) touches raised hands or arms of any v3 body or mood pose', async () => {
    const bodies = v3Bodies.map(bodyLayer);
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      for (const a of X.accessories.filter((a) => a.anchor !== 'back')) {
        const r = L({ head: hi, proportion: pr, accessory: accIndex(a.id) }, ['accessory']);
        bodies.forEach((b, i) => expect(overlap(r, b, (x, y) => y < 144 && (x < 112 || x > 144)), `${a.id} vs ${PARTS.body[v3Bodies[i]].id} on ${tag}`).toBe(0));
      }
    }
  });
  it('full robots with every accessory stay inside the canvas (head x proportion x accessory x body incl. poses)', async () => {
    const kitAll = { ...K, parts: { ...K.parts, body: PARTS.body } };
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      for (let a = 0; a <= X.accessories.length; a++) for (const bi of v3Bodies) {
        const bb = bbox(raster(compose(resolve({ ...BASE3, head: hi, proportion: pr, accessory: a, body: bi, antenna: 1, decalCount: 3, decalA: (a + bi) % 10, decalB: hi % 9 }, kitAll, { guard: false })), 128));
        expect(bb.x0 >= 1 && bb.y0 >= 1 && bb.x1 <= 127 && bb.y1 <= 127, `${tag} a${a} b${bi}`).toBe(true);
      }
    }
  });
  it('the face-piece swap rule only fires for one-eyed parts, and is deterministic', () => {
    // port: kit v3 has no one-eyed part, so borrow kit v1's cyclops-lamp (the reference uses its all-parts pool)
    const oneEyed = KITS[1].parts.eyes.find((e) => e.id === 'cyclops-lamp')!;
    const allKit = { ...K, parts: { ...K.parts, eyes: [...PARTS.eyes, oneEyed] } };
    const cyc = allKit.parts.eyes.length - 1;
    const r = resolve({ ...BASE3, eyes: cyc, accessory: accIndex('eyepatch') }, allKit, { guard: false });
    expect(r.extras!.accessory?.anchor).not.toBe('face');
    for (let i = 0; i < 2000; i++) expect(robotForId(`sw${i}`).extras!.swapped.filter((s) => s.startsWith('accessory'))).toEqual([]);
  });
});

describe('moods', () => {
  it('every mood mark stays inside the mood zone and on the head (v3 eyes x 8 moods x 16 heads x 5 proportions)', async () => {
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const r0 = R({ head: hi, proportion: pr }), xf = headXf(r0);
      const head = L({ head: hi, proportion: pr }, ['head']);
      const z = { x0: xf.sx * MOOD_ZONE.x0 + xf.tx - 1, x1: xf.sx * MOOD_ZONE.x1 + xf.tx + 1, y0: xf.sy * MOOD_ZONE.y0 + xf.ty - 1, y1: xf.sy * MOOD_ZONE.y1 + xf.ty + 1 };
      for (let e = 0; e < K.parts.eyes.length; e++) for (const m of MOODS) {
        const mr = L({ head: hi, proportion: pr, eyes: e }, ['mood'], m.id);
        let bad = 0;
        each(mr, (x, y) => { if (x < z.x0 || x >= z.x1 || y < z.y0 || y >= z.y1 || alpha(head, x, y) < 250) bad++; });
        expect(bad, `${m.id} on ${K.parts.eyes[e].id} leaves ${tag}`).toBe(0);
      }
    }
  });
  it('mood pupils stay inside their sockets', () => {
    for (const e of PARTS.eyes) for (const m of MOODS.filter((m) => m.pupil)) {
      const meta = EYE_SOCKETS[e.id];
      for (const c of moodPupils(e.id, e.inner.replace(/\n/g, ''), m).matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="@ink"\/>/g)) {
        const [x, y, r] = [+c[1], +c[2], +c[3]];
        const s = meta.sockets.find((s) => Math.hypot(x - s.cx, y - s.cy) < Math.max(s.rx, s.ry));
        if (!s || r > 6) continue;
        const k = Math.min(s.rx, s.ry) - s.sw / 2;
        expect(Math.hypot(x - s.cx, y - s.cy) + r, `${m.id} ${e.id}`).toBeLessThanOrEqual(k + 0.01);
      }
    }
  });
  it('every non-neutral mood reads differently from neutral at 48px on every v3 eyes part', () => {
    for (let e = 0; e < K.parts.eyes.length; e++) {
      const base = raster(compose(R({ eyes: e, head: 8 }, 'neutral'), { mode: 'avatar' }), 48);
      for (const m of MOODS.slice(1)) {
        const d = meanAbsDiff(base, raster(compose(R({ eyes: e, head: 8 }, m.id), { mode: 'avatar' }), 48), toAvatar({ x0: 86, y0: 60, x1: 170, y1: 112 }, 48));
        expect(d, `${m.id} on ${K.parts.eyes[e].id}`).toBeGreaterThanOrEqual(LEGIBILITY.minPartDistance);
      }
    }
  });
  it('lids and brows meet a minimum contrast on every v3 colorway (gray faces get a colored lid token)', () => {
    for (const c of K.colorways) {
      const r = c.roles as Record<string, string>, t = moodTokens(r), lid = r[t.lid];
      const gray = chroma(r.body) < LID_RULE.lowChroma;
      expect(deltaE(lid, r.eyeWhite), `${c.id} lid vs eye white`).toBeGreaterThanOrEqual(LID_RULE.dEEyeWhite);
      expect(deltaE(lid, r.body), `${c.id} lid vs body`).toBeGreaterThanOrEqual(LID_RULE.dEBody);
      if (gray) {
        expect(chroma(lid), `${c.id} gray face needs a colored lid`).toBeGreaterThanOrEqual(LID_RULE.minChroma);
        expect(contrast(lid, r.body), `${c.id} lid luminance step`).toBeGreaterThanOrEqual(LID_RULE.wcagBody);
        expect(deltaE(lid, r.metal), `${c.id} lid must not melt into gray rims`).toBeGreaterThanOrEqual(LID_RULE.dEBody);
      }
      expect(Math.max(contrast(r.ink, r.body), contrast(r[t.halo], r.body)), `${c.id} brow`).toBeGreaterThanOrEqual(BROW_RULE.vsBody);
      // the rendered lid really uses the token
      const ci = K.colorways.indexOf(c);
      const svg = compose(R({ colorway: ci, eyes: K.parts.eyes.findIndex((e) => e.id === 'round-goggles') }, 'sleepy'), { only: ['mood'] });
      expect(svg, c.id).toContain(`fill="${lid}"`);
    }
    for (const id of ['pewter', 'chrome', 'matte']) expect(moodTokens(K.colorways.find((c) => c.id === id)!.roles as any).lid, id).not.toBe('metal');
  });
  it('?mood= override wins, unknown moods fall back to the hashed mood, and overrides are deterministic', () => {
    for (const bad of ['nope', '', 'NEUTRAL', ' smug', '../etc', 'constructor', '__proto__', '7']) expect(robotForId('quincy', 3, { mood: bad }).key, JSON.stringify(bad)).toBe(robotForId('quincy').key);
    for (const m of MOODS) expect(robotForId('quincy', 3, { mood: m.id }).extras!.mood.id).toBe(m.id);
    expect(robotForId('quincy', 3, { mood: 'nope' }).key).toBe(robotForId('quincy').key);
    expect(compose(robotForId('quincy', 3, { mood: 'glitching' }))).toBe(compose(robotForId('quincy', 3, { mood: 'glitching' })));
  });
  it('arm poses only come from moods and keep the torso family', () => {
    for (const b of K.parts.body) for (const m of MOODS) {
      const posed = posedBody(b.id, m);
      expect(posed.split('-')[0], `${b.id} ${m.id}`).toBe(b.id.split('-')[0]);
    }
    for (let i = 0; i < 2000; i++) { const r = robotForId(`pose${i}`); if (POSE_BODIES.includes(r.parts.body.id)) expect(['celebrating', 'panicked']).toContain(r.extras!.mood.id); }
  });
});

describe('wear & decals', () => {
  it('0-2 decals per robot, never duplicated, never two on one spot (20,000 ids), about 25/50/25', () => {
    const n = [0, 0, 0];
    for (let i = 0; i < 20000; i++) {
      const d = robotForId(`dec${i}`).extras!.decals;
      n[d.length]++;
      expect(new Set(d.map((x) => x.id)).size).toBe(d.length);
      expect(new Set(d.map((x) => x.spot)).size).toBe(d.length);
    }
    expect(n[0] / 20000).toBeGreaterThan(0.22); expect(n[0] / 20000).toBeLessThan(0.28);
    expect(n[2] / 20000).toBeGreaterThan(0.2); expect(n[2] / 20000).toBeLessThan(0.28);
  });
  it('every decal pair that can co-occur is reachable, and the second pick is spread evenly', () => {
    const seen = new Set<string>();
    for (let a = 0; a < 10; a++) for (let b = 0; b < 9; b++) { const d = R({ decalCount: 3, decalA: a, decalB: b }).extras!.decals; if (d.length === 2) seen.add([d[0].id, d[1].id].sort().join('+')); }
    const possible = X.decals.flatMap((a, i) => X.decals.slice(i + 1).filter((b) => b.spot !== a.spot)).length;
    expect(seen.size).toBe(possible);
  });
  it('head decals stay inside the head silhouette on every head x proportion; two head decals never overlap', async () => {
    const hd = X.decals.filter((d) => d.target === 'head');
    for (const { hi, pr, tag } of combos()) {
      await breathe();
      const head = L({ head: hi, proportion: pr }, ['head']);
      const rs = hd.map((d) => L({ head: hi, proportion: pr, decalCount: 1, decalA: decIndex(d.id) }, ['decals']));
      rs.forEach((r, i) => expect(outside(r, head, 250), `${hd[i].id} leaves ${tag}`).toBe(0));
      hd.forEach((a, i) => hd.forEach((b, j) => { if (j > i && a.spot !== b.spot) expect(overlap(rs[i], rs[j]), `${a.id}+${b.id} on ${tag}`).toBe(0); }));
    }
  });
  it('every head decal stays readable on every v3 head: at least 45% of its best showing survives the worst-case eyes and mouth part', async () => {
    const hd = X.decals.map((d, i) => [d, i] as const).filter(([d]) => d.target === 'head');
    const vis = K.parts.head.map((_, hi) => {
      const covers = [...K.parts.eyes.map((_, e) => L({ head: hi, eyes: e }, ['eyes'])), ...K.parts.mouth.map((_, m) => L({ head: hi, mouth: m }, ['mouth']))];
      return hd.map(([, di]) => { const r = L({ head: hi, decalCount: 1, decalA: di }, ['decals']); return Math.min(...covers.map((c) => { let n = 0; for (let i = 3; i < r.px.length; i += 4) if (r.px[i] > 128 && c.px[i] < 8) n++; return n; })); });
    });
    await breathe();
    hd.forEach(([d], k) => { const best = Math.max(...vis.map((v) => v[k])); K.parts.head.forEach((h, hi) => expect(vis[hi][k] / best, `${d.id} on ${h.id}`).toBeGreaterThanOrEqual(0.45)); });
  });
  it('body decals stay on the torso (not on arms or legs) for every v3 body and pose; two never overlap', () => {
    const bd = X.decals.filter((d) => d.target === 'body');
    const kitAll = { ...K, parts: { ...K.parts, body: PARTS.body } };
    for (const bi of v3Bodies) {
      const torso = raster(compose(resolve({ ...BASE3, body: bi }, kitAll, { guard: false }), { only: ['body'] }).replace(/<path d="[^"]*" fill="none" stroke="#111018" stroke-width="9"[^>]*\/><path d="[^"]*" fill="none" stroke="#[0-9A-F]{6}" stroke-width="5"[^>]*\/>/g, ''));
      const rs = bd.map((d) => raster(compose(resolve({ ...BASE3, body: bi, decalCount: 1, decalA: decIndex(d.id) }, kitAll, { guard: false }), { only: ['decals'] })));
      rs.forEach((r, i) => { expect(bbox(r).x1, `${bd[i].id} empty on ${PARTS.body[bi].id}`).toBeGreaterThan(0); expect(outside(r, torso, 250), `${bd[i].id} leaves torso of ${PARTS.body[bi].id}`).toBe(0); });
      bd.forEach((a, i) => bd.forEach((b, j) => { if (j > i && a.spot !== b.spot) expect(overlap(rs[i], rs[j]), `${a.id}+${b.id}`).toBe(0); }));
    }
  });
  it('panel numbers render 00-99 deterministically', () => {
    const d = decIndex('panel-number');
    const svgs = new Set<string>();
    for (let v = 0; v < 100; v++) { const s = compose(R({ decalCount: 1, decalA: d, panel: v, body: 0 })); expect(s).toContain(`data-digits="${String(v).padStart(2, '0')}"`); svgs.add(s); }
    expect(svgs.size).toBe(100);
  });
});

describe('palette and determinism with extras', () => {
  it('2,000 hashed v3 robots use palette colors only, with every accessory, decal and mood showing up', () => {
    const acc = new Set<string>(), dec = new Set<string>(), mood = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const r = robotForId(`pal${i}`), s = compose(r);
      for (const c of s.match(/#[0-9A-Fa-f]{6}\b/g) ?? []) expect(PALETTE_HEX.has(c.toUpperCase()), c).toBe(true);
      expect(s).not.toMatch(/@[A-Za-z]/);
      acc.add(r.extras!.accessory?.id ?? 'none'); r.extras!.decals.forEach((d) => dec.add(d.id)); mood.add(r.extras!.mood.id);
    }
    expect(acc.size).toBe(12); expect(dec.size).toBe(10); expect(mood.size).toBe(8);
  });
  it('extras come from their own hash slices (crew mode: role picks the accessory, member picks mood and decals)', () => {
    const a = pickForCrew('atlas', 'reviewer', '1'), b = pickForCrew('orca', 'reviewer', '2');
    expect(a.accessory).toBe(b.accessory);
    const p = pickForId('quincy');
    for (const k of ['accessory', 'decalCount', 'decalA', 'decalB', 'mood', 'panel'] as const) expect(p[k]).toBeTypeOf('number');
    expect(pickForId('quincy', 2)).not.toHaveProperty('accessory');
  });
});

describe('32px legibility with accessories and moods', () => {
  it('every v3 head x accessory x colorway keeps contrast, ink and a readable eye zone (standard proportion)', async () => {
    for (let h = 0; h < K.parts.head.length; h++) {
      await breathe();
      for (let a = 0; a <= X.accessories.length; a++) for (let cw = 0; cw < K.colorways.length; cw++) {
        const r = raster(compose(R({ head: h, accessory: a, colorway: cw, eyes: (h + a) % 8, antenna: 1 }), { mode: 'avatar' }), 32);
        const s = stats(r), t = `${K.parts.head[h].id}+${a ? X.accessories[a - 1].id : 'none'}/${COLORWAYS[cw].id}`;
        expect(s.std, `${t} contrast`).toBeGreaterThanOrEqual(LEGIBILITY.minRmsContrast);
        expect(s.ink, `${t} ink`).toBeGreaterThanOrEqual(LEGIBILITY.inkShare[0]);
        expect(s.ink, `${t} ink`).toBeLessThanOrEqual(LEGIBILITY.inkShare[1]);
        expect(stats(r, toAvatar(EYE_BOX, 32)).std, `${t} eye zone`).toBeGreaterThanOrEqual(LEGIBILITY.minEyeContrast);
      }
    }
  });
  it('every v3 eyes x mood x proportion x colorway keeps contrast, ink and a readable eye zone', async () => {
    for (let e = 0; e < K.parts.eyes.length; e++) for (const m of MOODS) {
      await breathe();
      for (let pr = 0; pr < P; pr++) for (let cw = 0; cw < K.colorways.length; cw++) {
        const r = raster(compose(R({ head: (e * 3 + pr) % 16, eyes: e, colorway: cw, proportion: pr, accessory: (cw + pr) % 12 }, m.id), { mode: 'avatar' }), 32);
        const s = stats(r), t = `${K.parts.eyes[e].id}/${m.id}/p${pr}/${COLORWAYS[cw].id}`;
        expect(s.std, `${t} contrast`).toBeGreaterThanOrEqual(LEGIBILITY.minRmsContrast);
        expect(s.ink, `${t} ink`).toBeGreaterThanOrEqual(LEGIBILITY.inkShare[0]);
        expect(s.ink, `${t} ink`).toBeLessThanOrEqual(LEGIBILITY.inkShare[1]);
        expect(stats(r, toAvatar(EYE_BOX, 32)).std, `${t} eye zone`).toBeGreaterThanOrEqual(LEGIBILITY.minEyeContrast);
      }
    }
  });
});

describe('group mode: mouth decorrelation (opt-in)', () => {
  const ids = Array.from({ length: 40 }, (_, i) => `grp-${i}`);
  it('is deterministic in the set of ids (order and duplicates do not matter)', () => {
    const a = picksForGroup(ids), b = picksForGroup([...ids].reverse().concat(ids.slice(0, 5)));
    for (const id of ids) expect(a.get(id)).toEqual(b.get(id));
  });
  it('a group of up to 8 never repeats a mouth; only the mouth can change', () => {
    for (let s = 0; s < 300; s++) {
      const g = Array.from({ length: 5 + (s % 4) }, (_, i) => `lb-${s}-${i}`);
      const m = picksForGroup(g);
      expect(new Set(g.map((id) => m.get(id)!.mouth)).size).toBe(g.length);
      for (const id of g) { const { mouth: _a, ...rest } = m.get(id)!; const { mouth: _b, ...solo } = pickForId(id); expect(rest).toEqual(solo); }
    }
  });
  it('a single agent in a group looks exactly like its per-id robot', () => {
    expect(robotsForGroup(['quincy'])[0].key).toBe(robotForId('quincy').key);
  });
});
