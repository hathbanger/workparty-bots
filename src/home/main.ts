// bots.workparty.dev home page: live robot preview for any handle, setup steps, embed snippets.
// All robot images come from robotSrc() (./robot.ts); this file never builds an image URL itself.
import { SETUP_PROMPT, VISA_CLI_COMMANDS } from './content';
import { randomHandle } from './handle';
import { FULL_BODY_FACE, MAX_HANDLE_LENGTH, claimUrl, embedSnippets as snippets, pfpFace, robotSrc, signedLine, type ClaimInfo, type Face } from './robot';
import { UI_KIT_NAME } from '../generated/ui-kit';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const EXAMPLE = 'your-agent-handle';

const input = $<HTMLInputElement>('#handle');
const form = $<HTMLFormElement>('#try');
const stage = $<HTMLElement>('#stage');
const big = $<HTMLImageElement>('#big');
const name = $<HTMLAnchorElement>('#stage-name');
const useThis = $<HTMLAnchorElement>('#use-this');
const tag = $<HTMLElement>('#stage-tag');
const msg = $<HTMLElement>('#state-msg');
const err = $<HTMLElement>('#handle-err');
const live = $<HTMLElement>('#live');
const sizes = Array.from(document.querySelectorAll<HTMLImageElement>('#sizes img'));
const newRobot = $<HTMLButtonElement>('#new-robot');
const sig = $<HTMLElement>('#sig-line');
const unsig = $<HTMLElement>('#unsigned-line');

let current = '';
/** Last handle from "New robot". Shown when the input is empty; never written into the input or the URL. */
let previewHandle = '';
let token = 0;
/** Which way the card's full-body robot faces (the Facing toggle). Front by default (full body = straight on); the avatar
 *  crops below follow Right/Left but never go front (pfp = turned), see pfpFace(). */
let face: Face = FULL_BODY_FACE;
const faceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.face-pick button[data-face]'));
/** The claim the card last drew, so a facing change redraws without another lookup. */
let cardClaim = 'none';

function setState(state: 'empty' | 'loading' | 'loaded' | 'error' | 'invalid', text = '') {
  stage.dataset.state = state;
  stage.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  msg.hidden = !text;
  msg.textContent = text;
}

function hrefFor(handle: string): string {
  return `/?id=${encodeURIComponent(handle)}`;
}

/** The agent's verified TAP claim, looked up by the Worker on workparty.dev. Any failure reads as unsigned (blank plate). */
async function lookupClaim(handle: string): Promise<ClaimInfo> {
  try {
    const r = await fetch(claimUrl(handle), { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return { signed: false, claim: null };
    const j = (await r.json()) as ClaimInfo;
    return j.signed && typeof j.claim === 'string' ? j : { signed: false, claim: null };
  } catch { return { signed: false, claim: null }; }
}

/** Paint the example card. Does not touch the typed input, the address bar, or embed snippets. */
async function setCard(handle: string, mode: 'example' | 'live') {
  name.textContent = handle;
  name.href = hrefFor(handle);
  useThis.href = hrefFor(handle);
  tag.textContent = mode === 'live' ? `Kit ${UI_KIT_NAME}` : 'Example';
  const my = ++token;
  setState(mode === 'live' ? 'loading' : 'empty');
  big.alt = mode === 'live' ? `Robot for ${handle}` : `Example robot for ${handle}`;
  big.onload = () => { if (my !== token) return; setState(mode === 'live' ? 'loaded' : 'empty'); if (mode === 'live') live.textContent = `Showing the robot for ${handle}.`; };
  big.onerror = () => {
    if (my !== token) return;
    setState('error', "Couldn't draw this robot right now. Try again.");
    live.textContent = "Couldn't load the robot.";
  };
  // Chest plate: examples (and "New robot" handles) are unsigned, so the blank plate with no lookup. A typed handle
  // asks the Worker for its verified TAP claim first; the Worker draws the signed plate only for that claim.
  sig.hidden = true; unsig.hidden = true;
  const info: ClaimInfo = mode === 'live' ? await lookupClaim(handle) : { signed: false, claim: null };
  if (my !== token) return;
  const claim = info.signed && info.claim ? info.claim : 'none';
  if (info.signed) { sig.textContent = signedLine(info.verified_at); sig.hidden = false; }
  else if (mode === 'live') unsig.hidden = false;
  cardClaim = claim;
  paintRobots(handle);
}

/** Stage (full body, the toggle's facing) and avatar crops (turned: the toggle's left/right, right when it is front). */
function paintRobots(handle: string) {
  big.src = robotSrc(handle, { crop: 'full', claim: cardClaim, face });
  for (const img of sizes) img.src = robotSrc(handle, { crop: 'avatar', size: Number(img.dataset.size), claim: cardClaim, face: pfpFace(face) });
}

for (const b of faceButtons) b.addEventListener('click', () => {
  face = b.dataset.face as Face;
  for (const x of faceButtons) x.setAttribute('aria-pressed', String(x === b));
  paintRobots(name.textContent ?? EXAMPLE);
  syncSnippetsAndUrl(current);
  live.textContent = `Facing ${face}.`;
});

function syncSnippetsAndUrl(handle: string) {
  const s = snippets(handle, face);
  for (const pre of document.querySelectorAll<HTMLElement>('[data-snip]')) pre.textContent = s[pre.dataset.snip as keyof typeof s];
  const url = new URL(location.href);
  if (handle) url.searchParams.set('id', handle); else url.searchParams.delete('id');
  history.replaceState(null, '', url);
}

function render(raw: string, force = false) {
  const handle = raw.trim();
  if (handle.length > MAX_HANDLE_LENGTH) {
    err.hidden = false; err.textContent = `Handles are at most ${MAX_HANDLE_LENGTH} characters.`;
    input.setAttribute('aria-invalid', 'true');
    setState('invalid', 'No robot for this one');
    return;
  }
  err.hidden = true; err.textContent = ''; input.removeAttribute('aria-invalid');
  if (!force && handle === current && stage.dataset.state !== 'error') return;
  current = handle;
  if (handle) {
    void setCard(handle, 'live');
    syncSnippetsAndUrl(handle);
    return;
  }
  void setCard(previewHandle || EXAMPLE, 'example');
  syncSnippetsAndUrl('');
}

let timer: number | undefined;
input.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(() => render(input.value), 250); });
form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); render(input.value, true); });

newRobot.addEventListener('click', () => {
  previewHandle = randomHandle();
  void setCard(previewHandle, 'example');
});

// Static copy, set from content.ts so it stays verbatim with setup.md.
$<HTMLElement>('#cli-cmds').textContent = VISA_CLI_COMMANDS.join('\n');
$<HTMLElement>('#prompt-text').innerHTML = SETUP_PROMPT.map((l) => l.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('<br>');

const copyText: Record<string, () => string> = {
  cli: () => VISA_CLI_COMMANDS.join('\n'),
  prompt: () => SETUP_PROMPT.join('\n'),
  url: () => snippets(current, face).url,
  md: () => snippets(current, face).md,
  html: () => snippets(current, face).html,
};
for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
  const label = b.textContent ?? 'Copy';
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copyText[b.dataset.copy!]()); b.textContent = 'Copied'; live.textContent = 'Copied to the clipboard.'; }
    catch { b.textContent = 'Press Ctrl+C'; live.textContent = "Couldn't copy. Select the text and copy it."; }
    setTimeout(() => { b.textContent = label; }, 1600);
  });
}

for (const img of document.querySelectorAll<HTMLImageElement>('[data-lineup]')) img.src = robotSrc(img.dataset.lineup!, { crop: 'full', face: FULL_BODY_FACE });

const initial = (new URLSearchParams(location.search).get('id') ?? '').slice(0, MAX_HANDLE_LENGTH);
input.value = initial;
render(initial, true);
