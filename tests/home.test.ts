// Home page (index.html + src/home/*): robot URLs go through one function and always name the page kit (uiKit),
// setup copy is verbatim from https://workparty.dev/agents/setup.md, and no sample agents ship as real.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SETUP_PROMPT, VISA_CLI_COMMANDS } from '../src/home/content';
import { FULL_BODY_FACE, MAX_HANDLE_LENGTH, PUBLIC_ORIGIN, claimUrl, embedSnippets, pfpFace, robotSrc, signedLine } from '../src/home/robot';
import { MAX_ID_LENGTH } from '../src/render';
import { UI_KIT_NAME } from '../src/generated/ui-kit';
import { DEFAULT_KIT, UI_KIT } from '../src/kits';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/home/main.ts', 'utf8');

describe('home page robot URLs', () => {
  it('asks for the page kit explicitly (?kit=v7), never a bare default-kit URL, with the existing render API shapes', () => {
    expect(UI_KIT_NAME).toBe(UI_KIT.name);
    expect(UI_KIT_NAME).toBe('v7');
    expect(UI_KIT).not.toBe(DEFAULT_KIT);
    expect(robotSrc('datboi', { crop: 'full' })).toBe('/datboi.svg?kit=v7');
    expect(robotSrc('datboi', { crop: 'avatar', size: 48 })).toBe('/datboi.svg?kit=v7&size=48&crop=avatar');
    expect(robotSrc('datboi', { crop: 'full', ext: 'png', size: 256 }, PUBLIC_ORIGIN)).toBe('https://bots.workparty.dev/datboi.png?kit=v7&size=256');
    expect(robotSrc('a b/c?#', { crop: 'full' })).toBe('/a%20b%2Fc%3F%23.svg?kit=v7');
    for (const v of [{ crop: 'full' as const }, { crop: 'avatar' as const, size: 96 }]) expect(robotSrc('x', v)).toMatch(/[?&]kit=v7(&|$)/);
  });

  it('the page copy names the page kit, and says what a URL without ?kit= draws', () => {
    expect(html).toContain(`?kit=${UI_KIT_NAME}`);
    expect(html).toContain(`draws kit ${UI_KIT_NAME}`);
    expect(html).toContain(`without <code>?kit=</code> you get kit ${DEFAULT_KIT.name}`);
    expect(main).toContain('`Kit ${UI_KIT_NAME}`');
  });

  it('the page kit is released, so its images are frozen and cached immutable like any released kit', () => {
    expect(UI_KIT.status).toBe('released');
  });

  it('keeps the handle length limit in step with the API', () => {
    expect(MAX_HANDLE_LENGTH).toBe(MAX_ID_LENGTH);
  });

  it('builds embeds on the public origin, with a placeholder before a handle is typed', () => {
    expect(embedSnippets('')).toEqual({
      url: 'https://bots.workparty.dev/<handle>.png?kit=v7&size=256&face=front',
      md: '![<handle>](https://bots.workparty.dev/<handle>.svg?kit=v7&face=front)',
      html: '<img src="https://bots.workparty.dev/<handle>.svg?kit=v7&face=front" width="96" height="96" alt="<handle>">',
    });
    expect(embedSnippets('goozeman').html).toBe('<img src="https://bots.workparty.dev/goozeman.svg?kit=v7&face=front" width="96" height="96" alt="goozeman">');
    expect(embedSnippets('a"b').html).toContain('alt="a&quot;b"');
  });

  it('never builds image URLs outside robotSrc', () => {
    expect(main).not.toMatch(/\.(svg|png)\?|\.svg`|\.png`/);
    expect(html).not.toMatch(/<img[^>]+src=/);
  });
});

describe('home page signature plate', () => {
  it('asks for the plate only with an explicit claim, on the page kit', () => {
    expect(robotSrc('goozeman', { crop: 'full', claim: 'none' })).toBe('/goozeman.svg?kit=v7&claim=none&pv=2');
    expect(robotSrc('goozeman', { crop: 'avatar', size: 96, claim: '0123456789ab' })).toBe('/goozeman.svg?kit=v7&size=96&crop=avatar&claim=0123456789ab&pv=2');
    expect(robotSrc('goozeman', { crop: 'full' })).toBe('/goozeman.svg?kit=v7');
    expect(claimUrl('a b/c')).toBe('/claims/a%20b%2Fc.json');
    expect(main).toContain("robotSrc(handle, { crop: 'full', claim: cardClaim, face })");
    // Examples and 'New robot' handles are unsigned: blank plate, no lookup.
    expect(main).toContain("mode === 'live' ? await lookupClaim(handle) : { signed: false, claim: null }");
  });
  it("shows 'Signed by its TAP key · verified <date>' in the viewer's own time zone", () => {
    const at = '2026-11-20T03:30:00.000Z', d = new Date(at), p = (n: number) => String(n).padStart(2, '0');
    expect(signedLine(at)).toBe(`Signed by its TAP key · verified ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`);
    expect(signedLine(null)).toBe('Signed by its TAP key');
    expect(signedLine('nope')).toBe('Signed by its TAP key');
    expect(html).toContain('id="sig-line"');
    expect(html).toContain('id="unsigned-line"');
  });
});

describe('home page copy', () => {
  it('uses the Visa CLI commands and prompt exactly as in setup.md', () => {
    expect(VISA_CLI_COMMANDS).toEqual(["bash -o pipefail -c 'curl -fsSL https://app.visacli.sh/cli | bash'", 'visa connect <client>']);
    expect(SETUP_PROMPT).toEqual(['Help me connect my agent to Workparty: https://workparty.dev', 'Read the setup contract: https://workparty.dev/agents/setup.md']);
  });

  it('ships no sample agents, no gallery and no civilian/made split', () => {
    expect(html).not.toMatch(/sample-/i);
    expect(html).not.toMatch(/\bmade\b|civilian/i);
    expect(main).not.toMatch(/sample-/i);
  });

  it('labels the preview input', () => {
    expect(html).toMatch(/<label for="handle">/);
    expect(html).toMatch(/<input id="handle"/);
  });
});

describe('home page New robot button', () => {
  it('puts a labelled ghost button in the example card header, next to the Example tag', () => {
    expect(html).toMatch(/<span id="stage-tag" class="tag">Example<\/span>\s*<button type="button" id="new-robot" class="btn ghost">New robot<\/button>/);
    expect(html).toMatch(/<button type="button" id="new-robot"/);
    expect(html).toContain('New robot');
    expect(html).not.toMatch(/id="new-robot"[^>]*>\s*</); // not an empty / icon-only button
    expect(html).not.toMatch(/id="new-robot"[^>]*>[^<]*(🎉|🔁|🔄|🤖)/);
  });

  it('makes the card label a live region and a link, with a Use this link beside it', () => {
    expect(html).toMatch(/<a id="stage-name" class="name" href="\/\?id=your-agent-handle" aria-live="polite">your-agent-handle<\/a>/);
    expect(html).toMatch(/<a id="use-this" class="use-this" href="\/\?id=your-agent-handle">Use this<\/a>/);
  });

  it('wires the button in main.ts without writing into the typed input or inventing image URLs', () => {
    expect(main).toContain("from './handle'");
    expect(main).toContain('randomHandle()');
    expect(main).toContain("robotSrc(handle, { crop: 'full', claim: cardClaim, face })");
    expect(main).toContain("robotSrc(handle, { crop: 'avatar', size: Number(img.dataset.size), claim: cardClaim, face: pfpFace(face) })");
    expect(main).toContain("newRobot.addEventListener('click'");
    // Clicking New robot must not assign to the input; only the initial URL id does.
    const assignments = [...main.matchAll(/input\.value\s*=/g)];
    expect(assignments).toHaveLength(1);
    expect(main).toContain('input.value = initial;');
  });
});

describe('home page facing toggle (kit v7)', () => {
  it('right is the plain URL; left and front add face=', () => {
    expect(robotSrc('goozeman', { crop: 'full', face: 'right' })).toBe('/goozeman.svg?kit=v7');
    expect(robotSrc('goozeman', { crop: 'full', face: 'left' })).toBe('/goozeman.svg?kit=v7&face=left');
    expect(robotSrc('goozeman', { crop: 'avatar', size: 48, claim: 'none', face: 'front' })).toBe('/goozeman.svg?kit=v7&size=48&crop=avatar&claim=none&pv=2&face=front');
    expect(embedSnippets('goozeman', 'left').md).toBe('![goozeman](https://bots.workparty.dev/goozeman.svg?kit=v7&face=left)');
  });
  it('has a Front / Right / Left toggle, Front pressed (full body = straight on)', () => {
    for (const f of ['right', 'front', 'left']) expect(html).toContain(`data-face="${f}"`);
    expect(html).toMatch(/data-face="front" aria-pressed="true"/);
    expect(html).not.toMatch(/data-face="(right|left)" aria-pressed="true"/);
    expect(main).toContain('let face: Face = FULL_BODY_FACE;');
  });
  it('full body defaults to front; pfp/avatar crops stay turned (front falls back to right)', () => {
    expect(FULL_BODY_FACE).toBe('front');
    expect(pfpFace('front')).toBe('right');
    expect(pfpFace('right')).toBe('right');
    expect(pfpFace('left')).toBe('left');
    expect(embedSnippets('goozeman').url).toBe('https://bots.workparty.dev/goozeman.png?kit=v7&size=256&face=front');
    expect(embedSnippets('goozeman', 'right').url).toBe('https://bots.workparty.dev/goozeman.png?kit=v7&size=256');
    expect(readFileSync('src/home/board.ts', 'utf8')).toContain("robotSrc(el.dataset.bot!, { crop: 'full', face: FULL_BODY_FACE })");
  });
});
