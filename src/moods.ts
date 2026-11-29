// Kit v3 mood: a coordinated modifier over any eyes part (pupils, lids, brows) plus an optional arm pose.
// Nothing is redrawn per eyes part; each eyes part only declares its sockets (kit.json eyeSockets), and the
// moods themselves are data (kit.json moods). Verbatim port of basquiat's reference src/moods.ts, with the
// socket table passed in instead of imported.
import type { EyeSocketsSource, Lid, MoodSource as Mood, Socket } from './kit-source';

/** Body after the mood's optional arm pose (same torso family only). */
export function posedBody(bodyId: string, mood: Mood): string {
  const fam = bodyId.startsWith('barrel-') ? 'barrel' : bodyId.startsWith('trash-can-') ? 'trash' : null;
  return (fam && mood.pose?.[fam]) || bodyId;
}

const f2 = (v: number) => +v.toFixed(2);
const clipR = (s: Socket) => ({ rx: s.rx - s.sw / 2, ry: s.ry - s.sw / 2 });

/** Rewrites pupils (ink circles inside a socket) for the mood. Returns eyes markup. */
export function moodPupils(sockets: Record<string, EyeSocketsSource>, eyesId: string, inner: string, mood: Mood): string {
  const meta = sockets[eyesId];
  if (!meta || !mood.pupil) return inner;
  return inner.replace(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="@ink"\/>/g, (m, xs, ys, rs) => {
    const x = +xs, y = +ys, r = +rs;
    const i = meta.sockets.findIndex((s) => Math.hypot(x - s.cx, y - s.cy) < Math.min(s.rx, s.ry));
    if (i < 0 || r > 6) return m;
    const s = meta.sockets[i], c = clipR(s), p = mood.pupil![i % 2];
    const nr = r * p.s;
    let ox = x - s.cx + p.dx, oy = y - s.cy + p.dy;
    const lim = Math.min(c.rx, c.ry) - nr - 0.8;
    const len = Math.hypot(ox, oy);
    if (len > lim) { ox *= Math.max(0, lim) / len; oy *= Math.max(0, lim) / len; }
    return `<circle cx="${f2(s.cx + ox)}" cy="${f2(s.cy + oy)}" r="${f2(nr)}" fill="@ink"/>`;
  });
}

/** Lids, brows and glitch marks drawn over the eyes, in head space. */
export function moodOverlay(sockets: Record<string, EyeSocketsSource>, eyesId: string, mood: Mood): string {
  const meta = sockets[eyesId];
  if (!meta || mood.id === 'neutral') return '';
  let out = '';
  meta.sockets.forEach((s, i) => {
    const c = clipR(s), k = i % 2, cid = `wpm-${eyesId}-${i}`;
    const inner = s.cx < 128 ? 1 : -1; // +x is the inner side for the left eye
    const lid = (l: Lid | undefined, top: boolean) => {
      if (!l || l[0] <= 0) return '';
      const [f, t] = l;
      const yc = top ? s.cy - c.ry + 2 * c.ry * f : s.cy + c.ry - 2 * c.ry * f;
      const xl = s.cx - c.rx - 3, xr = s.cx + c.rx + 3;
      const yl = yc + (inner > 0 ? -t / 2 : t / 2), yr = yc + (inner > 0 ? t / 2 : -t / 2);
      const edge = top ? s.cy - c.ry - 4 : s.cy + c.ry + 4;
      return `<path d="M${f2(xl)} ${f2(yl)}L${f2(xr)} ${f2(yr)}L${f2(xr)} ${f2(edge)}L${f2(xl)} ${f2(edge)}Z" fill="@metal"/>` +
        `<path d="M${f2(xl)} ${f2(yl)}L${f2(xr)} ${f2(yr)}" stroke="@ink" stroke-width="3"/>`;
    };
    const glitch = mood.glitch ? `<rect x="${f2(s.cx - c.rx - 2)}" y="${f2(s.cy - 4)}" width="${f2(2 * c.rx + 4)}" height="3" fill="@glass"/><rect x="${f2(s.cx - c.rx * 0.2)}" y="${f2(s.cy + 3)}" width="${f2(c.rx + 2)}" height="3" fill="@accent"/>` : '';
    const topLid = mood.top?.[k] && mood.top[k][0] > (meta.ownLid ?? 0) ? mood.top[k] : undefined;
    const body = lid(topLid, true) + lid(mood.bottom?.[k], false) + glitch;
    if (body) out += `<clipPath id="${cid}"><ellipse cx="${s.cx}" cy="${s.cy}" rx="${f2(c.rx)}" ry="${f2(c.ry)}"/></clipPath><g clip-path="url(#${cid})">${body}</g>`;
    const b = mood.brows?.[k];
    if (b && !meta.ownBrows) {
      const xl = s.cx - 10, xr = s.cx + 10;
      const yl = b.y + (inner > 0 ? -b.t / 2 : b.t / 2), yr = b.y + (inner > 0 ? b.t / 2 : -b.t / 2);
      const d = `M${f2(xl)} ${f2(yl)}L${f2(xr)} ${f2(yr)}`;
      // light halo under the ink so brows read on dark bodies too
      out += `<path d="${d}" stroke="@eyeWhite" stroke-width="9" stroke-linecap="round"/><path d="${d}" stroke="@ink" stroke-width="5" stroke-linecap="round"/>`;
    }
  });
  // a sweat drop on the brow (panicked)
  if (mood.sweat) out += `<path d="M157 62Q163 69 163 74A5.5 5.5 0 0 1 152 74Q152 69 157 62Z" fill="@eyeWhite" stroke="@ink" stroke-width="2"/>`;
  return out;
}
