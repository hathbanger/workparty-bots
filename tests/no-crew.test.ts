// Andrew (via basquiat, Nov 29 10:45 AM): no "crew" on bots.workparty.dev. The served home and generator pages,
// the generator's visible copy and the API's text responses must not say "crew" (case-insensitive).
// Code identifiers (pickForCrew, #crew, .crew-table), kit data and golden file names are internal and not checked.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/api';

const CREW = /crew/i;
const read = (p: string) => readFileSync(p, 'utf8');

/** User-visible text in an HTML template: text nodes plus alt/title/aria-label/placeholder/content values. */
function visibleText(html: string): string[] {
  const out: string[] = [];
  // Text between tags, skipping spans that are template code (interpolations, calls) rather than copy.
  for (const m of html.matchAll(/>([^<>]+)</g)) if (!/[`(){};]|\$\{/.test(m[1])) out.push(m[1]);
  for (const m of html.matchAll(/\b(?:alt|title|aria-label|placeholder|content|value)="([^"]*)"/g)) out.push(m[1]);
  return out;
}

describe('no "crew" on the served pages', () => {
  it('home page (index.html) and src/home/* never say crew', () => {
    expect(read('index.html')).not.toMatch(CREW);
    for (const f of readdirSync('src/home')) expect(read(`src/home/${f}`), f).not.toMatch(CREW);
  });

  it('generator.html never says crew', () => {
    expect(read('generator.html')).not.toMatch(CREW);
  });

  it("the generator's visible copy (src/main.ts templates) never says crew", () => {
    const text = visibleText(read('src/main.ts')).filter((t) => CREW.test(t));
    expect(text).toEqual([]);
  });

  it('built HTML, when a build exists, never says crew', () => {
    for (const f of ['dist/index.html', 'dist/generator.html']) if (existsSync(f)) expect(read(f), f).not.toMatch(CREW);
  });

  it('API text responses never say crew', async () => {
    const ctx = { rasterize: () => new Uint8Array() };
    for (const path of ['/healthz', '/kits.json', '/x.svg?model=a', '/nope', '/x.svg?kit=v99']) {
      const res = await handle(new Request(`https://bots.workparty.dev${path}`), ctx);
      expect(await res.text(), path).not.toMatch(CREW);
    }
  });
});
