// Static review sheets.
//   /sheets.html?view=ladder&ids=a,b,c   size ladder
//   /sheets.html?view=colorways          one robot in every colorway
//   /sheets.html?view=style              kit v2 style sheet
import { compose, reachableCombinations, resolve, robotForId } from './generator';
import { SLOTS } from './kit';
import { DEFAULT_KIT, KITS, SERVED_KITS, getKit } from './kits';

const q = new URLSearchParams(location.search);
const view = q.get('view') ?? 'ladder';
// Served kits only on the live site; every kit (drafts too) in `npm run dev`. ?kit=v1 or ?kit=1.
const K = getKit(q.get('kit') ?? '', { includeDrafts: import.meta.env.DEV }) ?? DEFAULT_KIT;
const KV = K.version;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const app = document.querySelector('#app')!;
const head = (eyebrow: string, title: string, sub = '') => `<div class="eyebrow"><span class="dot"></span><span class="tag">Proposed</span> ${eyebrow}</div>
  <h1 style="font-size:40px">${title}<span class="stop">.</span></h1>${sub ? `<p class="lede">${sub}</p>` : ''}`;
const foot = (l: string) => `<footer><span>${l}</span><span>workparty.dev</span></footer>`;
const idx = (slot: keyof typeof K.parts, id: string) => K.parts[slot].findIndex((p) => p.id === id);

if (view === 'colorways') {
  const base = { head: idx('head', 'tall-dome'), eyes: idx('eyes', 'twin-cups'), mouth: idx('mouth', 'chunky-grille'), antenna: idx('antenna', 'ball-short'), body: idx('body', 'barrel-noodle-wave'), colorway: 0 };
  app.innerHTML = `<div class="wrap sheet" style="max-width:1400px">${head(`Kit v${KV} · ${K.colorways.length} colorways`, `${K.colorways.length} colorways`, 'One robot, every colorway. The first six are the frozen v1 set; the rest are new in kit v2. Ink outlines, marigold accents and white eyes stay fixed.')}
  <section><div style="display:grid;grid-template-columns:repeat(7,1fr)">${K.colorways.map((c, i) => {
    const r = resolve(K, { ...base, colorway: i }, { guard: false });
    const sw = (['body', 'shade', 'light', 'trim', 'plate', 'stripe', 'foot'] as const).map((k) => `<span title="${k}" style="display:inline-block;width:14px;height:14px;border:1px solid var(--ink);background:${c.roles[k]}"></span>`).join('');
    return `<div style="border-right:${(i + 1) % 7 ? '1px solid var(--ink)' : '0'};border-bottom:${i < K.colorways.length - 7 ? '1px solid var(--ink)' : '0'};background:var(--paper);padding:8px;display:flex;flex-direction:column;gap:6px;align-items:center">
      <div class="mono" style="align-self:flex-start;font-size:11px">${i < 6 ? 'v1' : 'v2'} · ${esc(c.name)}</div>${compose(r, { size: 180 })}
      <div style="display:flex;gap:8px;align-items:center;align-self:stretch;justify-content:space-between"><div style="display:flex;gap:2px">${sw}</div>${compose(r, { mode: 'avatar', size: 32 })}</div></div>`;
  }).join('')}</div></section>${foot('Proposed · swatches: body, shade, light, trim, plate, stripe, feet · 32px avatar at right')}</div>`;
} else if (view === 'style') {
  const crowd = ['quincy', 'datboi', 'basquiat', 'andrew', 'diff-parser', 'scout-9', 'tap:0x7f3a', 'merge-bot', 'lint-lord', 'relay-7', 'pixel-pusher', 'forge-21', 'atlas-large', 'kestrel', 'orca-7', 'tide-pool'];
  app.innerHTML = `<div class="wrap sheet" style="max-width:1400px">${head(`Kit v${KV} · style sheet`, 'Tin Can Crew v2', `Rounded cans, shared visors, chunky grilles, ball antennas, barrel and trash-can torsos, noodle arms with claw hands. An original crew that could live in a cartoon-era future. ${reachableCombinations(K).toLocaleString('en-US')} robots.`)}
  <section><div style="display:grid;grid-template-columns:repeat(8,1fr)">${crowd.map((id, i) => `<div style="border-right:${(i + 1) % 8 ? '1px solid var(--ink)' : '0'};border-bottom:${i < 8 ? '1px solid var(--ink)' : '0'};background:var(--paper);padding:6px;text-align:center">${compose(robotForId(K, id), { size: 160 })}<div class="cap">${esc(id)}</div></div>`).join('')}</div></section>
  <section class="parts">${SLOTS.map((s) => `<div class="prow"><div class="plabel">${s}<br><span class="cap">${K.parts[s].length} parts</span></div><div class="pcells">${K.parts[s].map((p, i) => {
    const b = { head: 0, eyes: 5, mouth: 0, antenna: 0, body: 0, colorway: 7 + (i % 14) };
    return `<div class="pcell">${compose(resolve(K, { ...b, [s]: i }), { size: 140, mode: s === 'body' ? 'full' : 'avatar' })}<div class="cap">${esc(p.name)}</div></div>`;
  }).join('')}</div></div>`).join('')}</section>${foot('Proposed · sample IDs · original characters, not any existing show\'s cast')}</div>`;
} else {
  const ids = (q.get('ids') ?? 'datboi,quincy,agent-002').split(',');
  app.innerHTML = `<div class="wrap" style="max-width:1180px">${head(`Kit v${KV} · size ladder · same ID, every size`, 'Size ladder')}
  <section id="ladder">${ids.map((id, n) => {
    const r = robotForId(K, id);
    return `<div style="display:grid;grid-template-columns:200px 258px 1fr;${n < ids.length - 1 ? 'border-bottom:1px solid var(--ink)' : ''}">
      <div style="padding:16px;border-right:1px solid var(--ink)"><div class="mono" style="font-size:14px">${esc(id)}</div><div class="cap" style="margin-top:8px;line-height:1.6">${(['head', 'eyes', 'mouth', 'antenna', 'body'] as const).map((k) => `${k}: ${esc(r.parts[k].name)}`).join('<br>')}<br>colorway: ${esc(r.colorway.name)}</div></div>
      <div style="border-right:1px solid var(--ink);background:var(--paper);line-height:0">${compose(r, { size: 256, background: true })}</div>
      <div class="ladder"><div class="cap">Avatar crop</div><div class="row">${[128, 96, 48, 32].map((s) => `<figure><div class="frame">${compose(r, { mode: 'avatar', size: s })}</div><figcaption>${s}px</figcaption></figure>`).join('')}</div>
      <div class="cap">Full body</div><div class="row">${[96, 48, 32].map((s) => `<figure><div class="frame">${compose(r, { size: s, background: true })}</div><figcaption>${s}px</figcaption></figure>`).join('')}</div></div>
    </div>`;
  }).join('')}</section>${foot('Proposed · sample IDs')}</div>`;
}
