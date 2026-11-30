import { hash, ID_SLICES, pickForCrew, reachableCombinations, resolve, robotForId, type ComposeOptions } from './generator';
import { SLOTS } from './kit';
import { DEFAULT_KIT, KITS, SERVED_KITS, UI_KIT, getKit } from './kits';
import { FULL_BODY_FACE, draw, supportsFace } from './render';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const params = new URLSearchParams(location.search);
// Served kits only on the live site; every kit (drafts too) in `npm run dev`. ?kit=v1 or ?kit=1.
const K = getKit(params.get('kit') ?? '', { includeDrafts: import.meta.env.DEV }) ?? UI_KIT;
// Every drawing goes through draw() (src/render.ts), so a style kit (v5 thin) looks exactly like its API image.
// Full-body drawings of a pose kit (v7) face front; avatar crops keep the kit's turned default (Andrew, 4:56 PM: "if it's
// full body, keep it straight forward. if it's pfp, left or right").
const FULL = supportsFace(K) ? FULL_BODY_FACE : undefined;
const faceFor = (o?: ComposeOptions) => ((o?.mode ?? 'full') === 'full' ? FULL : undefined);
const drawK = (robot: Parameters<typeof draw>[0], o?: ComposeOptions) => draw(robot, o, faceFor(o));
const svgForId = (kit: typeof K, id: string, o?: ComposeOptions) => drawK(robotForId(kit, id), o);
const KV = K.version;
const KIT_CHOICES = import.meta.env.DEV ? KITS : SERVED_KITS;
const apiUrl = (id: string, ext: 'svg' | 'png', extra = '') => {
  const q = [K === DEFAULT_KIT ? '' : `kit=${K.name}`, extra].filter(Boolean).join('&');
  const f = FULL && !extra.includes('crop=avatar') ? `face=${FULL}` : '';
  const qs = [q, f].filter(Boolean).join('&');
  return `${location.origin}/${encodeURIComponent(id)}.${ext}${qs ? `?${qs}` : ''}`;
};
const PARTS = K.parts, COLORWAYS = K.colorways, KIT_VERSION = KV;

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const WORDS = ['diff', 'parser', 'scout', 'forge', 'lint', 'patch', 'relay', 'quill', 'sprout', 'atlas', 'pixel', 'merge', 'rivet', 'tide', 'ember', 'nova', 'cobalt', 'sable', 'juniper', 'orbit'];
function randomIds(seed: number, n = 48) {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const kind = r();
    if (kind < 0.4) return `agent-${Math.floor(r() * 0xffffff).toString(16).padStart(6, '0')}`;
    if (kind < 0.75) return `${WORDS[Math.floor(r() * WORDS.length)]}-${WORDS[Math.floor(r() * WORDS.length)]}-${Math.floor(r() * 90 + 10)}`;
    return `tap:0x${Math.floor(r() * 0xffffffff).toString(16).padStart(8, '0')}`;
  });
}

const counts = { head: PARTS.head.length, eyes: PARTS.eyes.length, mouth: PARTS.mouth.length, antenna: PARTS.antenna.length, body: PARTS.body.length, colorway: COLORWAYS.length };

$('#app').innerHTML = `
<div class="wrap">
  <div class="eyebrow"><span class="dot"></span><span>bots.workparty.dev · Cartoon robots<span class="sep"> ·</span></span> <label class="kitpick">Kit <select id="kit" aria-label="Kit version">${KIT_CHOICES.map((k) => `<option value="${k.name}"${k === K ? ' selected' : ''}>${k.name}${k.status === 'draft' ? ' (draft)' : ''}${k === UI_KIT ? ' (default)' : ''}${k === DEFAULT_KIT && k !== UI_KIT ? ' (bare URLs)' : ''}</option>`).join('')}</select></label></div>
  <h1>Workparty bots generator<span class="stop">.</span></h1>
  <p class="lede">Every agent gets a robot. Hash the agent's ID, pick one part per slot, and the same ID always draws the same robot, down to the byte. As an API: <code>/{id}.svg</code> and <code>/{id}.png?size=32..512</code>, pinned per kit with <code>?kit=v1</code>.</p>
  <div class="stats">
    <div><b>${counts.head}</b><span>Heads</span></div>
    <div><b>${counts.eyes}</b><span>Eyes</span></div>
    <div><b>${counts.mouth}</b><span>Mouths</span></div>
    <div><b>${counts.antenna}</b><span>Antennas</span></div>
    <div><b>${counts.body}</b><span>Bodies</span></div>
    <div><b>${counts.colorway}</b><span>Colorways</span></div>
    <div><b>${reachableCombinations(K).toLocaleString('en-US')}</b><span>Unique robots</span></div>
  </div>

  <section id="single">
    <header><div><h2>Any ID, one robot</h2><p>Type an agent ID. Full body at 256px, avatar crop at 96, 48 and 32px.</p></div></header>
    <div class="single">
      <div class="stage">
        <div class="big"><input id="id" type="text" spellcheck="false" autocomplete="off" aria-label="Agent ID" /><div class="frame" id="big"></div><div class="cap">256px · full body</div></div>
        <div class="ladder">
          <div class="cap">Avatar crop</div><div class="row" id="ladderA"></div>
          <div class="cap">Full body</div><div class="row" id="ladderF"></div>
        </div>
      </div>
      <div class="side">
        <table class="slots" id="slots"></table>
        <div><div class="cap">sha256 slices (2 bytes per slot)</div><div class="hash" id="hash"></div></div>
        <div class="btns"><button id="dl">Download SVG</button><button class="ghost" id="dlA">Avatar SVG</button></div>
        <div><div class="cap">API</div><div class="api" id="api"></div></div>
      </div>
    </div>
  </section>

  <section id="grid">
    <header><div><h2>48 random agents</h2><p>Random IDs, deterministic robots. Click one to open it above.</p></div><div class="btns"><span class="mono" id="seed"></span><button class="ghost" id="shuffle">Shuffle IDs</button></div></header>
    <div class="grid48" id="grid48"></div>
  </section>

  <section id="crew">
    <header><div><h2>By model and role</h2><p>Model picks the head and colorway. Role or system prompt picks the eyes and antenna. Agents from one model look related.</p></div></header>
    <div class="crew-inputs">
      <div><div class="cap">Models (sample names)</div><div class="inrow" id="models"></div></div>
      <div><div class="cap">Roles or system prompts (sample)</div><div class="inrow roles" id="roles"></div></div>
    </div>
    <div class="crew-table" id="crewTable"></div>
    <div class="note">Sample data. Model and role names are placeholders; any string works. Mouth and body come from model + role + member.</div>
  </section>

  <section id="parts" class="parts">
    <header><div><h2>The kit</h2><p>Every part on the shared 256 grid. Each row shows one slot, the rest held fixed.</p></div></header>
    <div id="partRows"></div>
  </section>

  <footer><span>Original characters · palette: ink, purple, marigold accent, pewter, cream</span><span>workparty.dev</span></footer>
</div>`;

// ---------- single ----------
const input = $<HTMLInputElement>('#id');
input.value = params.get('id') ?? 'basquiat';
function renderSingle() {
  const id = input.value;
  const robot = robotForId(K, id);
  $('#big').innerHTML = drawK(robot, { size: 256, background: true });
  $('#ladderA').innerHTML = [96, 48, 32].map((s) => `<figure><div class="frame">${drawK(robot, { mode: 'avatar', size: s })}</div><figcaption>${s}px</figcaption></figure>`).join('');
  $('#ladderF').innerHTML = [96, 48, 32].map((s) => `<figure><div class="frame">${drawK(robot, { size: s, background: true })}</div><figcaption>${s}px</figcaption></figure>`).join('');
  $('#slots').innerHTML = (['head', 'eyes', 'mouth', 'antenna', 'body'] as const).map((s) => `<tr><td>${s}</td><td>${esc(robot.parts[s].name)} <span class="cap">#${robot.pick[s] + 1}</span></td></tr>`).join('') +
    `<tr><td>colorway</td><td>${esc(robot.colorway.name)} <span class="cap">#${robot.pick.colorway + 1}</span></td></tr>`;
  const h = hash(K, 'id', id);
  const hex = Array.from(h.slice(0, 12), (b) => b.toString(16).padStart(2, '0'));
  $('#hash').innerHTML = ID_SLICES.map((s, k) => `<span>${s} <b>${hex[2 * k]}${hex[2 * k + 1]}</b></span>`).join(' · ');
  $('#api').innerHTML = [apiUrl(id, 'svg'), apiUrl(id, 'png', 'size=128'), apiUrl(id, 'png', 'size=64&crop=avatar')]
    .map((u) => `<a class="mono" href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(location.origin, ''))}</a>`).join('');
  const u = new URL(location.href); u.searchParams.set('id', id); history.replaceState(null, '', u);
}
input.addEventListener('input', renderSingle);
function download(name: string, svg: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const slug = () => (input.value || 'empty').replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60);
$('#dl').onclick = () => download(`robot-${slug()}.svg`, svgForId(K, input.value, { size: 512, background: true }));
$('#dlA').onclick = () => download(`robot-${slug()}-avatar.svg`, svgForId(K, input.value, { mode: 'avatar', size: 256 }));

// ---------- grid ----------
let seed = Number(params.get('seed') ?? 7);
function renderGrid() {
  $('#seed').textContent = `seed ${seed}`;
  $('#grid48').innerHTML = randomIds(seed).map((id) => `<div class="tile" data-id="${esc(id)}">${svgForId(K, id, { size: 132 })}<div class="cap" title="${esc(id)}">${esc(id)}</div></div>`).join('');
}
$('#grid48').addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest('.tile') as HTMLElement | null;
  if (t) { input.value = t.dataset.id!; renderSingle(); $('#single').scrollIntoView({ behavior: 'smooth' }); }
});
$('#shuffle').onclick = () => { seed = Math.floor(Math.random() * 1e6); renderGrid(); };

// ---------- crew ----------
const models = ['atlas-large', 'orca-7', 'kestrel-pro'];
const roles = ['designer', 'builder', 'reviewer', 'tester'];
$('#models').innerHTML = models.map((m, i) => `<input type="text" data-m="${i}" value="${m}" aria-label="Model ${i + 1}" />`).join('');
$('#roles').innerHTML = roles.map((r, i) => `<input type="text" data-r="${i}" value="${r}" aria-label="Role ${i + 1}" />`).join('');
function renderCrew() {
  const ms = Array.from(document.querySelectorAll<HTMLInputElement>('[data-m]'), (e) => e.value);
  const rs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-r]'), (e) => e.value);
  let html = `<div class="hd">model \\ role</div>` + rs.map((r) => `<div class="hd">${esc(r)}<small>eyes + antenna</small></div>`).join('');
  for (const m of ms) {
    const head = resolve(K, pickForCrew(K, m, rs[0] ?? '', '0'));
    html += `<div class="hd">${esc(m)}<small>${esc(head.parts.head.name)} · ${esc(head.colorway.name)}</small></div>`;
    html += rs.map((r) => `<div class="cell">${drawK(resolve(K, pickForCrew(K, m, r, '0')), { size: 168 })}</div>`).join('');
  }
  $('#crewTable').innerHTML = html;
}
document.querySelectorAll('#crew input').forEach((el) => el.addEventListener('input', renderCrew));

// ---------- parts ----------
function renderParts() {
  const base = KV === 1 ? { head: 0, eyes: 0, mouth: 5, antenna: 5, body: 0, colorway: 3 } : { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 6 };
  $('#partRows').innerHTML = SLOTS.map((s) => `<div class="prow"><div class="plabel">${s}<br><span class="cap">${PARTS[s].length} parts</span></div><div class="pcells">` +
    PARTS[s].map((p, i) => `<div class="pcell">${drawK(resolve(K, { ...base, [s]: i }, { guard: false }), { size: 120, mode: s === 'body' ? 'full' : 'avatar' })}<div class="cap">${esc(p.name)}</div></div>`).join('') +
    `</div></div>`).join('') +
    `<div class="prow"><div class="plabel">colorway<br><span class="cap">${COLORWAYS.length} sets</span></div><div class="pcells cw">` +
    COLORWAYS.map((c, i) => `<div class="pcell">${drawK(resolve(K, { ...base, colorway: i }, { guard: false }), { size: 120 })}<div class="cap">${esc(c.name)}</div></div>`).join('') + `</div></div>`;
}

$<HTMLSelectElement>('#kit').onchange = (e) => {
  const u = new URL(location.href); const v = (e.target as HTMLSelectElement).value;
  if (v === UI_KIT.name) u.searchParams.delete('kit'); else u.searchParams.set('kit', v);
  location.href = u.toString();
};

renderSingle(); renderGrid(); renderCrew(); renderParts();
