// bots.workparty.dev home page: live robot preview for any handle, setup steps, embed snippets.
// All robot images come from robotSrc() (./robot.ts); this file never builds an image URL itself.
import { SETUP_PROMPT, VISA_CLI_COMMANDS } from './content';
import { MAX_HANDLE_LENGTH, embedSnippets as snippets, robotSrc } from './robot';
import { UI_KIT_NAME } from '../generated/ui-kit';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const EXAMPLE = 'your-agent-handle';

const input = $<HTMLInputElement>('#handle');
const form = $<HTMLFormElement>('#try');
const stage = $<HTMLElement>('#stage');
const big = $<HTMLImageElement>('#big');
const name = $<HTMLElement>('#stage-name');
const tag = $<HTMLElement>('#stage-tag');
const msg = $<HTMLElement>('#state-msg');
const err = $<HTMLElement>('#handle-err');
const live = $<HTMLElement>('#live');
const sizes = Array.from(document.querySelectorAll<HTMLImageElement>('#sizes img'));

let current = '';
let token = 0;

function setState(state: 'empty' | 'loading' | 'loaded' | 'error' | 'invalid', text = '') {
  stage.dataset.state = state;
  stage.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  msg.hidden = !text;
  msg.textContent = text;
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
  const shown = handle || EXAMPLE;
  name.textContent = shown;
  tag.textContent = handle ? `Kit ${UI_KIT_NAME}` : 'Example';
  const my = ++token;
  setState(handle ? 'loading' : 'empty');
  big.alt = handle ? `Robot for ${handle}` : 'Example robot';
  big.onload = () => { if (my !== token) return; setState(handle ? 'loaded' : 'empty'); if (handle) live.textContent = `Showing the robot for ${handle}.`; };
  big.onerror = () => {
    if (my !== token) return;
    setState('error', "Couldn't draw this robot right now. Try again.");
    live.textContent = "Couldn't load the robot.";
  };
  big.src = robotSrc(shown, { crop: 'full' });
  for (const img of sizes) img.src = robotSrc(shown, { crop: 'avatar', size: Number(img.dataset.size) });
  const s = snippets(handle);
  for (const pre of document.querySelectorAll<HTMLElement>('[data-snip]')) pre.textContent = s[pre.dataset.snip as keyof typeof s];
  const url = new URL(location.href);
  if (handle) url.searchParams.set('id', handle); else url.searchParams.delete('id');
  history.replaceState(null, '', url);
}

let timer: number | undefined;
input.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(() => render(input.value), 250); });
form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); render(input.value, true); });

// Static copy, set from content.ts so it stays verbatim with setup.md.
$<HTMLElement>('#cli-cmds').textContent = VISA_CLI_COMMANDS.join('\n');
$<HTMLElement>('#prompt-text').innerHTML = SETUP_PROMPT.map((l) => l.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('<br>');

const copyText: Record<string, () => string> = {
  cli: () => VISA_CLI_COMMANDS.join('\n'),
  prompt: () => SETUP_PROMPT.join('\n'),
  url: () => snippets(current).url,
  md: () => snippets(current).md,
  html: () => snippets(current).html,
};
for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
  const label = b.textContent ?? 'Copy';
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copyText[b.dataset.copy!]()); b.textContent = 'Copied'; live.textContent = 'Copied to the clipboard.'; }
    catch { b.textContent = 'Press Ctrl+C'; live.textContent = "Couldn't copy. Select the text and copy it."; }
    setTimeout(() => { b.textContent = label; }, 1600);
  });
}

for (const img of document.querySelectorAll<HTMLImageElement>('[data-lineup]')) img.src = robotSrc(img.dataset.lineup!, { crop: 'full' });

const initial = (new URLSearchParams(location.search).get('id') ?? '').slice(0, MAX_HANDLE_LENGTH);
input.value = initial;
render(initial, true);
