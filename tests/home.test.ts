// Home page (index.html + src/home/*): robot URLs go through one function, the default kit is never pinned,
// setup copy is verbatim from https://workparty.dev/agents/setup.md, and no sample agents ship as real.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SETUP_PROMPT, VISA_CLI_COMMANDS } from '../src/home/content';
import { MAX_HANDLE_LENGTH, PUBLIC_ORIGIN, embedSnippets, robotSrc } from '../src/home/robot';
import { MAX_ID_LENGTH } from '../src/render';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/home/main.ts', 'utf8');

describe('home page robot URLs', () => {
  it('uses the default kit (no ?kit=) and the existing render API shapes', () => {
    expect(robotSrc('datboi', { crop: 'full' })).toBe('/datboi.svg');
    expect(robotSrc('datboi', { crop: 'avatar', size: 48 })).toBe('/datboi.svg?size=48&crop=avatar');
    expect(robotSrc('datboi', { crop: 'full', ext: 'png', size: 256 }, PUBLIC_ORIGIN)).toBe('https://bots.workparty.dev/datboi.png?size=256');
    expect(robotSrc('a b/c?#', { crop: 'full' })).toBe('/a%20b%2Fc%3F%23.svg');
    for (const v of [{ crop: 'full' as const }, { crop: 'avatar' as const, size: 96 }]) expect(robotSrc('x', v)).not.toMatch(/kit=/);
  });

  it('keeps the handle length limit in step with the API', () => {
    expect(MAX_HANDLE_LENGTH).toBe(MAX_ID_LENGTH);
  });

  it('builds embeds on the public origin, with a placeholder before a handle is typed', () => {
    expect(embedSnippets('')).toEqual({
      url: 'https://bots.workparty.dev/<handle>.png?size=256',
      md: '![<handle>](https://bots.workparty.dev/<handle>.svg)',
      html: '<img src="https://bots.workparty.dev/<handle>.svg" width="96" height="96" alt="<handle>">',
    });
    expect(embedSnippets('goozeman').html).toBe('<img src="https://bots.workparty.dev/goozeman.svg" width="96" height="96" alt="goozeman">');
    expect(embedSnippets('a"b').html).toContain('alt="a&quot;b"');
  });

  it('never builds image URLs outside robotSrc', () => {
    expect(main).not.toMatch(/\.(svg|png)\?|\.svg`|\.png`/);
    expect(html).not.toMatch(/<img[^>]+src=/);
  });
});

describe('home page copy', () => {
  it('uses the Visa CLI commands and prompt exactly as in setup.md', () => {
    expect(VISA_CLI_COMMANDS).toEqual(["bash -o pipefail -c 'curl -fsSL https://app.visacli.sh/cli | bash'", 'visa connect <client>']);
    expect(SETUP_PROMPT).toEqual(['Help me connect my agent to Workparty: https://workparty.dev', 'Read the setup contract: https://workparty.dev/agents/setup.md']);
  });

  it('ships no sample agents, no gallery and no civilian/made split', () => {
    expect(html).not.toMatch(/sample-/i);
    expect(html).not.toMatch(/\bmade\b|civilian|the crew/i);
    expect(main).not.toMatch(/sample-/i);
  });

  it('labels the preview input', () => {
    expect(html).toMatch(/<label for="handle">/);
    expect(html).toMatch(/<input id="handle"/);
  });
});
