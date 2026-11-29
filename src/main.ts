import { hash, ID_SLICES, pickForCrew, reachableCombinations, resolve, robotForId } from './generator';
import { SLOTS } from './kit';
import { DEFAULT_KIT, KITS, SERVED_KITS, UI_KIT, getKit } from './kits';
import { LOOK_IDS, type LookId } from './kit-source';
import { draw as drawRaw, type DrawOptions } from './render';
import { ARCHETYPE_NAMES } from './styles/archetypes';
import type { Robot } from './generator';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const params = new URLSearchParams(location.search);
// Served kits only on the live site; every kit (drafts too) in `npm run dev` and on a preview Worker (which sets
// <meta name="wp-serve-drafts">). ?kit=v1 or ?kit=1.
const DRAFTS = import.meta.env.DEV || !!document.querySelector('meta[name="wp-serve-drafts"]');
// No ?kit= on the page shows UI_KIT (kits/config.json uiKit). API links below still pin ?kit= unless K is the API default.
const K = getKit(params.get('kit') ?? '', { includeDrafts: DRAFTS }) ?? UI_KIT;
const KV = K.version;
const KIT_CHOICES = DRAFTS ? KITS : SERVED_KITS;
const X = K.extras;
let mood = X && X.moods.some((m) => m.id === params.get('mood')) ? params.get('mood')! : '';
// an unknown ?mood= never breaks anything: the API and this page both fall back to the hashed mood, and say so
let unknownMood = params.get('mood') !== null && !mood ? params.get('mood')! : null;
// Style kits (v4): ?look= picks a look (the stat-driven archetypes; empty = the kit's style.defaultLook), ?seal=1 adds the
// TAP verified seal. Every drawing on the page uses them, and so do the API links.
const ST = K.style;
let look: LookId | '' = ST && (LOOK_IDS as readonly string[]).includes(params.get('look') ?? '') ? params.get('look') as LookId : '';
let seal = !!ST && params.get('seal') === '1';
// ?lookMode=hash: preview/dev only (never on the live page), rolls each robot's look from its hash (src/styles/roll.ts)
const LOOK_MODE = ST && DRAFTS && params.get('lookMode') === 'hash' ? 'hash' as const : undefined;
const draw = (r: Robot, o: DrawOptions = {}) => drawRaw(r, ST ? { ...o, look: look || undefined, seal, lookMode: LOOK_MODE } : o);
const apiUrl = (id: string, ext: 'svg' | 'png', extra = '') => {
  const q = [K === DEFAULT_KIT ? '' : `kit=${K.name}`, mood ? `mood=${mood}` : '', look ? `look=${look}` : '', seal ? 'seal=1' : '', LOOK_MODE ? 'lookMode=hash' : '', extra].filter(Boolean).join('&');
  return `${location.origin}/${encodeURIComponent(id)}.${ext}${q ? `?${q}` : ''}`;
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
  <div class="eyebrow"><span class="dot"></span><span class="tag">Proposed</span> <span>bots.workparty.dev · Cartoon robots<span class="sep"> ·</span></span> <label class="kitpick">Kit <select id="kit" aria-label="Kit version">${KIT_CHOICES.map((k) => `<option value="${k.name}"${k === K ? ' selected' : ''}>${k.name}${k.status === 'draft' ? ' (draft)' : ''}${k === DEFAULT_KIT && k !== UI_KIT ? ' (API default)' : ''}${k === UI_KIT ? ' (newest)' : ''}</option>`).join('')}</select></label></div>
  <h1>Tin Can Crew generator<span class="stop">.</span></h1>
  <p class="lede">Every agent gets a robot. Hash the agent's ID, pick one part per slot, and the same ID always draws the same robot, down to the byte. As an API: <code>/{id}.svg</code> and <code>/{id}.png?size=32..512</code>, pinned per kit with <code>?kit=v1</code>.</p>
  <div class="stats${X ? ' many' : ''}">
    <div><b>${counts.head}</b><span>Heads</span></div>
    <div><b>${counts.eyes}</b><span>Eyes</span></div>
    <div><b>${counts.mouth}</b><span>Mouths</span></div>
    <div><b>${counts.antenna}</b><span>Antennas</span></div>
    <div><b>${counts.body}</b><span>Bodies</span></div>
    <div><b>${counts.colorway}</b><span>Colorways</span></div>
${K.proportions ? `    <div><b>${K.proportions.length}</b><span>Proportions</span></div>
` : ''}${X ? `    <div><b>${X.accessories.length}</b><span>Accessories</span></div>
    <div><b>${X.decals.length}</b><span>Decals (0-2)</span></div>
    <div><b>${X.moods.length}</b><span>Moods</span></div>
` : ''}    <div><b id="reach">${X ? '…' : reachableCombinations(K).toLocaleString('en-US')}</b><span>Unique robots</span></div>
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
${X ? `        <label class="kitpick moodpick">Mood <select id="mood" aria-label="Mood"><option value="">from the hash</option>${X.moods.map((m) => `<option value="${m.id}"${m.id === mood ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
` : ''}${ST ? `        <label class="kitpick moodpick">Look <select id="look" aria-label="Look"><option value="">${LOOK_MODE ? 'rolled from the hash' : `default (${esc(ARCHETYPE_NAMES[ST.defaultLook])})`}</option>${LOOK_IDS.map((l) => `<option value="${l}"${l === look ? ' selected' : ''}>${esc(ARCHETYPE_NAMES[l])}</option>`).join('')}</select></label>
        <label class="kitpick moodpick"><input type="checkbox" id="seal"${seal ? ' checked' : ''}> TAP verified seal</label>
` : ''}        <table class="slots" id="slots"></table>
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
    <header><div><h2>Crews <span class="tag">Proposed mode</span></h2><p>Model picks the head and colorway. Role or system prompt picks the eyes and antenna. Agents from one model look related.</p></div></header>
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

  <footer><span>Proposed · original characters · palette: ink, purple, marigold accent, pewter, cream</span><span>workparty.dev</span></footer>
</div>`;

// ---------- single ----------
const input = $<HTMLInputElement>('#id');
input.value = params.get('id') ?? 'basquiat';
function renderSingle() {
  const id = input.value;
  const robot = robotForId(K, id, mood ? { mood } : {});
  $('#big').innerHTML = draw(robot, { size: 256, background: true });
  $('#ladderA').innerHTML = [96, 48, 32].map((s) => `<figure><div class="frame">${draw(robot, { mode: 'avatar', size: s })}</div><figcaption>${s}px</figcaption></figure>`).join('');
  $('#ladderF').innerHTML = [96, 48, 32].map((s) => `<figure><div class="frame">${draw(robot, { size: s, background: true })}</div><figcaption>${s}px</figcaption></figure>`).join('');
  $('#slots').innerHTML = (['head', 'eyes', 'mouth', 'antenna', 'body'] as const).map((s) => `<tr><td>${s}</td><td>${esc(robot.parts[s].name)} <span class="cap">#${robot.pick[s] + 1}</span></td></tr>`).join('') +
    `<tr><td>colorway</td><td>${esc(robot.colorway.name)} <span class="cap">#${robot.pick.colorway + 1}</span></td></tr>` +
    (robot.stretch ? `<tr><td>proportion</td><td>${esc(robot.stretch.name)} <span class="cap">${robot.stretch.id}</span></td></tr>` : '') +
    (robot.extras ? `<tr><td>accessory</td><td>${robot.extras.accessory ? esc(robot.extras.accessory.name) : 'none'}${robot.extras.antennaHidden ? ' <span class="cap">replaces antenna</span>' : ''}</td></tr>` +
      `<tr><td>decals</td><td>${robot.extras.decals.length ? robot.extras.decals.map((d) => esc(d.name) + (d.id === 'panel-number' ? ` ${String(robot.extras!.panel).padStart(2, '0')}` : '')).join(', ') : 'none'}</td></tr>` +
      `<tr><td>mood</td><td>${esc(robot.extras.mood.name)}${mood ? ' <span class="cap">?mood=</span>' : unknownMood !== null ? ` <span class="cap">unknown ?mood=${esc(unknownMood.slice(0, 64))}, using the hashed mood</span>` : ''}</td></tr>` : '');
  const h = hash(K, 'id', id);
  const used = ID_SLICES.filter((s) => (s !== 'proportion' || K.proportions) && (!['accessory', 'decalCount', 'decalA', 'decalB', 'mood', 'panel'].includes(s) || X));
  const hex = Array.from(h.slice(0, 2 * used.length), (b) => b.toString(16).padStart(2, '0'));
  $('#hash').innerHTML = used.map((s, k) => `<span>${s} <b>${hex[2 * k]}${hex[2 * k + 1]}</b></span>`).join(' · ');
  $('#api').innerHTML = [apiUrl(id, 'svg'), apiUrl(id, 'png', 'size=128'), apiUrl(id, 'png', 'size=64&crop=avatar')]
    .map((u) => `<a class="mono" href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(location.origin, ''))}</a>`).join('');
  const u = new URL(location.href); u.searchParams.set('id', id);
  if (mood) u.searchParams.set('mood', mood); else u.searchParams.delete('mood');
  if (look) u.searchParams.set('look', look); else u.searchParams.delete('look');
  if (seal) u.searchParams.set('seal', '1'); else u.searchParams.delete('seal');
  history.replaceState(null, '', u);
}
input.addEventListener('input', renderSingle);
function download(name: string, svg: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const slug = () => (input.value || 'empty').replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60);
const ro = () => (mood ? { mood } : {});
$('#dl').onclick = () => download(`robot-${slug()}.svg`, draw(robotForId(K, input.value, ro()), { size: 512, background: true }));
$('#dlA').onclick = () => download(`robot-${slug()}-avatar.svg`, draw(robotForId(K, input.value, ro()), { mode: 'avatar', size: 256 }));
if (ST) {
  const redraw = () => { renderSingle(); renderGrid(); renderCrew(); renderParts(); };
  $<HTMLSelectElement>('#look').onchange = (e) => { look = (e.target as HTMLSelectElement).value as LookId | ''; redraw(); };
  $<HTMLInputElement>('#seal').onchange = (e) => { seal = (e.target as HTMLInputElement).checked; redraw(); };
}
if (X) $<HTMLSelectElement>('#mood').onchange = (e) => { mood = (e.target as HTMLSelectElement).value; unknownMood = null; renderSingle(); };

// ---------- grid ----------
let seed = Number(params.get('seed') ?? 7);
function renderGrid() {
  $('#seed').textContent = `seed ${seed}`;
  $('#grid48').innerHTML = randomIds(seed).map((id) => `<div class="tile" data-id="${esc(id)}">${draw(robotForId(K, id), { size: 132 })}<div class="cap" title="${esc(id)}">${esc(id)}</div></div>`).join('');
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
    html += rs.map((r) => `<div class="cell">${draw(resolve(K, pickForCrew(K, m, r, '0')), { size: 168 })}</div>`).join('');
  }
  $('#crewTable').innerHTML = html;
}
document.querySelectorAll('#crew input').forEach((el) => el.addEventListener('input', renderCrew));

// ---------- parts ----------
function renderParts() {
  const base = KV === 1 ? { head: 0, eyes: 0, mouth: 5, antenna: 5, body: 0, colorway: 3 } : { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 6 };
  $('#partRows').innerHTML = SLOTS.map((s) => `<div class="prow"><div class="plabel">${s}<br><span class="cap">${PARTS[s].length} parts</span></div><div class="pcells">` +
    PARTS[s].map((p, i) => `<div class="pcell">${draw(resolve(K, { ...base, [s]: i }, { guard: false }), { size: 120, mode: s === 'body' ? 'full' : 'avatar' })}<div class="cap">${esc(p.name)}</div></div>`).join('') +
    `</div></div>`).join('') +
    `<div class="prow"><div class="plabel">colorway<br><span class="cap">${COLORWAYS.length} sets</span></div><div class="pcells cw">` +
    COLORWAYS.map((c, i) => `<div class="pcell">${draw(resolve(K, { ...base, colorway: i }, { guard: false }), { size: 120 })}<div class="cap">${esc(c.name)}</div></div>`).join('') + `</div></div>` +
    (K.proportions ? row('proportion', K.proportions.map((p, i) => [p.name, { proportion: i }])) : '') +
    (X ? row('accessory', X.accessories.map((a, i) => [a.name, { accessory: i + 1 }])) +
      row('decal', X.decals.map((d, i) => [d.name, { decalCount: 1, decalA: i }]), 'full') +
      row('mood', X.moods.map((m, i) => [m.name, { mood: i }]), 'avatar') : '');
}
/** One modifier row in "The kit" (kit v3+): the base robot with one modifier stepped. */
function row(label: string, cells: [string, Record<string, number>][], mode: 'full' | 'avatar' = 'full') {
  const base = { head: 0, eyes: 0, mouth: 0, antenna: 0, body: 0, colorway: 6, proportion: 0, accessory: 0, decalCount: 0, decalA: 0, decalB: 0, mood: 0, panel: 7 };
  return `<div class="prow"><div class="plabel">${label}<br><span class="cap">${cells.length}</span></div><div class="pcells">` +
    cells.map(([name, p]) => `<div class="pcell">${draw(resolve(K, { ...base, ...p }, { guard: false }), { size: 120, mode })}<div class="cap">${esc(name)}</div></div>`).join('') + `</div></div>`;
}

$<HTMLSelectElement>('#kit').onchange = (e) => {
  const u = new URL(location.href); const v = (e.target as HTMLSelectElement).value;
  if (v === UI_KIT.name) u.searchParams.delete('kit'); else u.searchParams.set('kit', v);
  location.href = u.toString();
};

renderSingle(); renderGrid(); renderCrew(); renderParts();
// kit v3's reachable count enumerates ~260k guarded picks; do it after first paint
if (X) setTimeout(() => { $('#reach').textContent = reachableCombinations(K).toLocaleString('en-US'); }, 0);
