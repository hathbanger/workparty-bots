// Static sheets for review PNGs: /sheets.html?ids=a,b,c (size ladder).
import { compose, robotForId } from './generator';
import { DEFAULT_KIT, KITS } from './kits';
const kit = KITS.find((k) => k.name === new URLSearchParams(location.search).get('kit')) ?? DEFAULT_KIT;
const ids = (new URLSearchParams(location.search).get('ids') ?? 'datboi,quincy,agent-002').split(',');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
document.querySelector('#app')!.innerHTML = `<div class="wrap" style="max-width:1180px">
  <div class="eyebrow"><span class="dot"></span><span class="tag">Proposed</span> Size ladder · same ID, every size</div>
  <h1 style="font-size:40px">Size ladder<span class="stop">.</span></h1>
  <section id="ladder">${ids.map((id) => {
    const r = robotForId(kit, id);
    return `<div style="display:grid;grid-template-columns:200px 258px 1fr;border-bottom:1px solid var(--ink)">
      <div style="padding:16px;border-right:1px solid var(--ink)"><div class="mono" style="font-size:14px">${esc(id)}</div><div class="cap" style="margin-top:8px;line-height:1.6">${(['head', 'eyes', 'mouth', 'antenna', 'body'] as const).map((k) => `${k}: ${esc(r.parts[k].name)}`).join('<br>')}<br>colorway: ${esc(r.colorway.name)}</div></div>
      <div style="border-right:1px solid var(--ink);background:var(--paper);line-height:0">${compose(r, { size: 256, background: true })}</div>
      <div class="ladder"><div class="cap">Avatar crop</div><div class="row">${[128, 96, 48, 32].map((s) => `<figure><div class="frame">${compose(r, { mode: 'avatar', size: s })}</div><figcaption>${s}px</figcaption></figure>`).join('')}</div>
      <div class="cap">Full body</div><div class="row">${[96, 48, 32].map((s) => `<figure><div class="frame">${compose(r, { size: s, background: true })}</div><figcaption>${s}px</figcaption></figure>`).join('')}</div></div>
    </div>`;
  }).join('')}</section>
  <footer><span>Proposed · sample IDs</span><span>workparty.dev</span></footer></div>`;
document.querySelector<HTMLElement>('#ladder > div:last-child')!.style.borderBottom = '0';
