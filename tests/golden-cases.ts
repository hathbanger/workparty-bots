// The case list written into kits/vN/golden/cases.json when a kit is released. Once written, the
// committed cases.json is what the golden test replays, so editing this list never touches old kits.
import type { Crop } from '../src/render';

export type GoldenCase = { file: string; id: string; crop: Crop; size: number; model?: string; role?: string; face?: 'right' | 'left' | 'front' };

const IDS = [
  'andrew', 'quincy', 'datboi', 'basquiat', 'agent-001', 'agent-002', 'tap:0x7f3a', 'diff-parser-bot',
  'Andrew', 'café', '', 'workparty.dev', 'robohash', 'tap:0x00000000', 'agent-ffffff', '🤖 crew/42?x=1',
];
const CREW: [string, string, string][] = [
  ['atlas-large', 'designer', 'quincy'], ['atlas-large', 'reviewer', 'datboi'],
  ['orca-7', 'builder', 'agent-001'], ['Kestrel-Pro ', 'TESTER', '0'],
];
// Pose kits only: two robots under the pose likeness guard (gray rounded head; square-capped coil instead of a ball tip on
// every facing), so the goldens freeze the antenna rule on right, left and front (basquiat, PR #13 review, 2:09 PM).
const GUARD_IDS = ['agent-6855fc3c-32', 'agent-a2d4036d-44'];
const pad = (n: number) => String(n).padStart(2, '0');

/** faces: a pose kit (v7) also freezes each ?face= for the first 4 ids and the 2 guard ids, both crops. */
export function goldenCases(opts: { faces?: boolean } = {}): GoldenCase[] {
  const out: GoldenCase[] = [];
  IDS.forEach((id, i) => {
    out.push({ file: `${pad(i + 1)}-full-256.svg`, id, crop: 'full', size: 256 });
    out.push({ file: `${pad(i + 1)}-avatar-64.svg`, id, crop: 'avatar', size: 64 });
  });
  CREW.forEach(([model, role, id], i) => out.push({ file: `crew-${pad(i + 1)}-full-256.svg`, id, crop: 'full', size: 256, model, role }));
  if (opts.faces) for (const face of ['right', 'left', 'front'] as const) IDS.slice(0, 4).forEach((id, i) => {
    out.push({ file: `face-${face}-${pad(i + 1)}-full-256.svg`, id, crop: 'full', size: 256, face });
    out.push({ file: `face-${face}-${pad(i + 1)}-avatar-64.svg`, id, crop: 'avatar', size: 64, face });
  });
  if (opts.faces) for (const face of ['right', 'left', 'front'] as const) GUARD_IDS.forEach((id, i) => {
    out.push({ file: `face-${face}-guard-${pad(i + 1)}-full-256.svg`, id, crop: 'full', size: 256, face });
    out.push({ file: `face-${face}-guard-${pad(i + 1)}-avatar-64.svg`, id, crop: 'avatar', size: 64, face });
  });
  return out;
}
