// SEO / share cards: reserved routes, edge meta, robots/sitemap/llms/manifest, and the immutability promise for robots
// (every pre-existing robot URL keeps its exact bytes, pinned to hashes fetched from prod at 54fed08).
import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { handle } from '../src/api';
import { DEFAULT_KIT, UI_KIT } from '../src/kits';
import { AGENT_CARD_CACHE, DEFAULT_CARD_CACHE, RESERVED_IDS, handleSite, isReservedImagePath, pageHtml, type SiteContext } from '../src/site';
import { LLMS_TXT, ROBOTS_TXT, escHtml, headBlock, handleTitle, injectHead, normalizeHandle } from '../src/seo';
import { CARD_HEIGHT, CARD_WIDTH, DEFAULT_FONT_FAMILY, OG_TEMPLATE_VERSION, agentCard, siteCard } from '../src/og/templates';
import { OG_FONT_BASE64 } from '../src/generated/og-fonts';
import prodHashes from './fixtures/prod-robot-hashes.json';

const require = createRequire(import.meta.url);
beforeAll(async () => { await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))); });
const fontBuffers = Object.values(OG_FONT_BASE64).map((b) => new Uint8Array(Buffer.from(b, 'base64')));
const rasterize = (svg: string, size: number) => new Resvg(svg, { fitTo: { mode: 'width', value: size }, font: { loadSystemFonts: false } }).render().asPng();
const rasterizeCard = (svg: string) => new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: DEFAULT_FONT_FAMILY } }).render().asPng();
const renderPixels = (svg: string, scale: number) => new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(1200 * scale) }, font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: DEFAULT_FONT_FAMILY } }).render().pixels);
const ctx: SiteContext = { rasterize, rasterizeCard, renderPixels };
const req = (path: string, init?: RequestInit) => new Request(`https://bots.workparty.dev${path}`, init);
/** The Worker's order: reserved site routes, then the image API. */
const get = async (path: string) => (await handleSite(req(path), ctx)) ?? (await handle(req(path), { rasterize, commit: 'test' }));
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const pngSize = (b: Uint8Array) => { const v = new DataView(b.buffer, b.byteOffset); return { sig: Buffer.from(b.slice(1, 4)).toString(), w: v.getUint32(16), h: v.getUint32(20) }; };

describe('robots stay byte-identical (immutability promise)', () => {
  it('every sampled robot URL (v1, v2, v5, bare, ?kit=v5, avatar, PNG) matches prod 54fed08 byte for byte', async () => {
    const paths = Object.keys(prodHashes as Record<string, string>);
    expect(paths.length).toBeGreaterThan(50);
    for (const p of paths) {
      expect(await handleSite(req(p), ctx), p).toBeNull();
      const r = await get(p);
      expect(r.status, p).toBe(200);
      expect(sha(await bytes(r)), p).toBe((prodHashes as Record<string, string>)[p]);
    }
  });
  it('/og.png and /share.png are still robots; defaultKit is still v2 and uiKit v7 (page only)', async () => {
    for (const p of ['/og.png', '/share.png', '/og.svg', '/share.svg']) {
      expect(await handleSite(req(p), ctx)).toBeNull();
      expect((await get(p)).headers.get('x-robot-kit')).toBe('v2');
    }
    expect(DEFAULT_KIT.name).toBe('v2');
    expect(UI_KIT.name).toBe('v7');
  });
});

describe('reserved paths', () => {
  it('reserves exactly og-image, og-image-generator, apple-touch-icon, favicon, icon-512 and og/*', () => {
    expect([...RESERVED_IDS]).toEqual(['og-image', 'og-image-generator', 'apple-touch-icon', 'favicon', 'icon-512']);
    for (const p of ['/og-image.png', '/og-image.svg', '/og-image-generator.png', '/apple-touch-icon.png', '/favicon.svg', '/favicon.png', '/icon-512.png', '/og/card/puff.png', '/og/x.svg']) expect(isReservedImagePath(p), p).toBe(true);
    for (const p of ['/og.png', '/share.png', '/ogx/card.png', '/xog/card/puff.png', '/favicons.png']) expect(isReservedImagePath(p), p).toBe(false);
  });
  it('reserved paths never render a robot', async () => {
    for (const p of ['/og-image.png', '/og-image-generator.png', '/apple-touch-icon.png', '/icon-512.png', '/favicon.svg', '/favicon.ico', '/og/card/puff.png', '/og-image.svg', '/og/other.png']) {
      const r = await get(p);
      expect(r.headers.get('x-robot-kit'), p).toBeNull();
    }
    expect((await get('/og/other.png')).status).toBe(404);
    expect((await get('/og-image.svg')).status).toBe(404);
  });
  it('icons: 180 and 512 PNG, 48px ICO, SVG favicon, manifest', async () => {
    expect(pngSize(await bytes(await get('/apple-touch-icon.png')))).toEqual({ sig: 'PNG', w: 180, h: 180 });
    expect(pngSize(await bytes(await get('/icon-512.png')))).toEqual({ sig: 'PNG', w: 512, h: 512 });
    const ico = await bytes(await get('/favicon.ico'));
    expect([...ico.slice(0, 4)]).toEqual([0, 0, 1, 0]);
    expect(pngSize(ico.slice(22))).toEqual({ sig: 'PNG', w: 48, h: 48 });
    expect((await get('/favicon.svg')).headers.get('content-type')).toBe('image/svg+xml');
    const m = await get('/manifest.webmanifest');
    expect(m.headers.get('content-type')).toMatch(/^application\/manifest\+json/);
    expect(await m.json()).toMatchObject({ name: 'Workparty bots', theme_color: '#5A3BEA', icons: [{ src: '/icon-512.png', sizes: '512x512' }] });
  });
  it('/index.html and /generator redirect', async () => {
    const a = await get('/index.html?id=puff');
    expect(a.status).toBe(301); expect(a.headers.get('location')).toBe('/?id=puff');
    expect((await get('/generator')).headers.get('location')).toBe('/generator.html');
  });
});

describe('share cards', () => {
  it('/og-image.png: 1200x630 PNG, noindex, cached a day', async () => {
    const r = await get('/og-image.png?v=1');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/png');
    expect(r.headers.get('cache-control')).toBe(DEFAULT_CARD_CACHE);
    expect(r.headers.get('x-robots-tag')).toBe('noindex');
    expect(r.headers.get('etag')).toMatch(/^"[0-9a-f]{32}"$/);
    expect(pngSize(await bytes(r))).toEqual({ sig: 'PNG', w: CARD_WIDTH, h: CARD_HEIGHT });
  });
  it('/og-image-generator.png: 1200x630 PNG, a different card from the site card', async () => {
    const r = await get('/og-image-generator.png?v=2');
    expect(r.headers.get('content-type')).toBe('image/png');
    const b = await bytes(r);
    expect(pngSize(b)).toEqual({ sig: 'PNG', w: 1200, h: 630 });
    expect(sha(b)).not.toBe(sha(await bytes(await get('/og-image.png'))));
  });
  it('/og/card/{handle}.png: per-handle 1200x630 card, short cache (follows the live claim), deterministic, differs per handle', async () => {
    const a = await get('/og/card/goozeman.png?v=1');
    expect(a.headers.get('cache-control')).toBe(AGENT_CARD_CACHE);
    const ab = await bytes(a);
    expect(pngSize(ab)).toEqual({ sig: 'PNG', w: 1200, h: 630 });
    expect(sha(await bytes(await get('/og/card/goozeman.png')))).toBe(sha(ab));
    expect(sha(await bytes(await get('/og/card/puff.png')))).not.toBe(sha(ab));
  });
  it('blank, invalid, too long or undrawable handles serve the site card (200, never 500)', async () => {
    const site = sha(await bytes(await get('/og-image.png')));
    for (const p of ['/og/card/%20.png', '/og/card/.png', '/og/card/%E0%A4%A.png', `/og/card/${'x'.repeat(300)}.png`, `/og/card/${encodeURIComponent('🤖')}.png`, '/og/card/a%00b.png']) {
      const r = await get(p);
      expect(r.status, p).toBe(200);
      expect(sha(await bytes(r)), p).toBe(site);
    }
  });
  it('long and hostile handles still render a card', async () => {
    for (const h of ['taskmarket-tempo-agent-1-6f574fe4ed-extra-long-handle', `<script>&"'`, 'a b/c?#', 'x'.repeat(256)]) {
      const r = await get(`/og/card/${encodeURIComponent(h)}.png`);
      expect(pngSize(await bytes(r)), h).toEqual({ sig: 'PNG', w: 1200, h: 630 });
      expect(r.headers.get('cache-control')).toBe(AGENT_CARD_CACHE);
    }
  });
  it('If-None-Match gives 304', async () => {
    const etag = (await get('/og/card/puff.png')).headers.get('etag')!;
    const r = await handleSite(req('/og/card/puff.png', { headers: { 'If-None-Match': etag } }), ctx);
    expect(r!.status).toBe(304);
  });
  it('a signed claim draws the chips plate; unsigned is the unlit tray (and the two cards differ)', async () => {
    const unsigned = sha(await bytes(await get('/og/card/goozeman.png')));
    const lookupClaim = async () => ({ kind: 'signed' as const, claim: {
      agent: 'goozeman', handle: 'goozeman', fingerprint: 'xxpAe3ebB-Pk6NhIEbqWN_ni0HmzAiYIMn8mvxxOzWM',
      verifiedAt: '2026-11-27T22:36:35.572Z', claim: 'f2d816586a58',
    } });
    const signed = await handleSite(req('/og/card/goozeman.png'), { ...ctx, lookupClaim });
    expect(signed!.status).toBe(200);
    expect(sha(await bytes(signed!))).not.toBe(unsigned);
  });
  it('templates escape the handle and keep the 1200x630 frame', () => {
    const svg = agentCard({ handle: '<a>&"', robotSvg: '<svg viewBox="0 0 256 256"></svg>', field: 'purple' });
    expect(svg).toContain('&lt;a&gt;&amp;&quot;');
    expect(svg).not.toContain('<a>');
    expect(siteCard({ robotSvgs: Array(12).fill('<svg viewBox="0 0 256 256"></svg>') })).toMatch(/^<svg[^>]+width="1200" height="630"/);
  });
});

const fakePage = '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1" />\n  <title>Old</title>\n  <meta name="description" content="Old" />\n  <link rel="icon" href="data:," />\n</head><body></body></html>';
const metaOf = (html: string, attr: string, key: string) => [...html.matchAll(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, 'g'))].map((m) => m[1]);
const ldOf = (html: string) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);

describe('edge meta', () => {
  it('home: Vox copy, default card, canonical /, noindex, one title, no placeholder icon', () => {
    const h = pageHtml('/index.html', new URL('https://bots.workparty.dev/?utm_source=x'), fakePage);
    expect(h.match(/<title>/g)).toHaveLength(1);
    expect(h).toContain('<title>Workparty bots · Every agent gets a face</title>');
    expect(metaOf(h, 'name', 'description')).toHaveLength(1);
    expect(h).not.toContain('data:,');
    expect(h).toContain('<link rel="canonical" href="https://bots.workparty.dev/" />');
    expect(h).toContain('<meta name="robots" content="noindex" />');
    expect(metaOf(h, 'property', 'og:image')).toEqual([`https://bots.workparty.dev/og-image.png?v=${OG_TEMPLATE_VERSION}`]);
    expect(metaOf(h, 'name', 'twitter:card')).toEqual(['summary_large_image']);
    expect(metaOf(h, 'name', 'twitter:site')).toEqual(['@joinworkparty']);
    expect(h).toContain('G-4Z4QRQ1W1X');
    expect(ldOf(h)['@graph'].map((n: { '@type': string }) => n['@type'])).toEqual(['Organization', 'WebSite', 'WebApplication']);
    expect(h.indexOf('<title>')).toBeLessThan(h.indexOf('</head>'));
  });
  it('/?id=goozeman: per-handle title, description, canonical without other params, agent card', () => {
    const h = pageHtml('/index.html', new URL('https://bots.workparty.dev/?id=%20goozeman%20&utm_source=x'), fakePage);
    expect(h).toContain("<title>goozeman&#39;s Workparty bot</title>");
    expect(metaOf(h, 'name', 'description')).toEqual(['The robot face for goozeman. Same handle, same robot, every time. Use one image URL anywhere.']);
    expect(h).toContain('<link rel="canonical" href="https://bots.workparty.dev/?id=goozeman" />');
    expect(metaOf(h, 'property', 'og:image')).toEqual([`https://bots.workparty.dev/og/card/goozeman.png?v=${OG_TEMPLATE_VERSION}`]);
    expect(metaOf(h, 'property', 'og:image:alt')).toEqual(['goozeman&#39;s Workparty robot, a cartoon robot next to its handle.']);
    expect(metaOf(h, 'name', 'twitter:image:alt')).toEqual(['goozeman&#39;s Workparty robot, a cartoon robot next to its handle.']);
    expect(h).not.toContain('FAQPage');
    const ld = ldOf(h)['@graph'];
    expect(ld[1].contentUrl).toBe('https://bots.workparty.dev/goozeman.png?kit=v7&size=512&face=front');
    expect(ld[1].thumbnailUrl).toBe('https://bots.workparty.dev/goozeman.png?kit=v7&size=256&crop=avatar');
    expect(ld[2].itemListElement[1].name).toBe('goozeman');
  });
  it('escapes hostile handles everywhere (attributes, title, JSON-LD) and never breaks out of the head', () => {
    const evil = `"><script>alert(1)</script><!--&'`;
    const h = pageHtml('/index.html', new URL(`https://bots.workparty.dev/?id=${encodeURIComponent(evil)}`), fakePage);
    expect(h).not.toContain('<script>alert');
    expect(h.match(/<script/g)).toHaveLength(2); // JSON-LD + GA only
    expect(h).not.toContain('<!--&');
    expect(ldOf(h)['@graph'][2].itemListElement[1].name).toBe(evil);
    expect(metaOf(h, 'property', 'og:image:alt')[0]).toBe(escHtml(`${evil}'s Workparty robot, a cartoon robot next to its handle.`));
    expect(h).toContain(`href="${escHtml(`https://bots.workparty.dev/?id=${encodeURIComponent(evil)}`)}"`);
    expect(metaOf(h, 'property', 'og:image')[0]).toBe(escHtml(`https://bots.workparty.dev/og/card/${encodeURIComponent(evil)}.png?v=${OG_TEMPLATE_VERSION}`));
  });
  it('blank, control-character and over-long ids get the home meta; long handles use the short title/description', () => {
    for (const q of ['', '?id=', '?id=%20%20', '?id=a%00b', `?id=${'x'.repeat(257)}`]) {
      expect(pageHtml('/index.html', new URL(`https://bots.workparty.dev/${q}`), fakePage), q).toContain('<link rel="canonical" href="https://bots.workparty.dev/" />');
    }
    expect(normalizeHandle('x'.repeat(256))).toBe('x'.repeat(256));
    expect(handleTitle('x'.repeat(41))).toBe(`${'x'.repeat(32)}\u2026 · Workparty bot`);
    const long = pageHtml('/index.html', new URL(`https://bots.workparty.dev/?id=${'y'.repeat(80)}`), fakePage);
    expect(metaOf(long, 'name', 'description')[0]).toMatch(/^The robot face for this Workparty handle\./);
  });
  it('non-ASCII handles keep their own title but point og:image at the site card (the card fonts are Latin)', () => {
    const h = headBlock('home', '🤖 crew');
    expect(h).toContain('<title>🤖 crew&#39;s Workparty bot</title>');
    expect(metaOf(h, 'property', 'og:image')).toEqual([`https://bots.workparty.dev/og-image.png?v=${OG_TEMPLATE_VERSION}`]);
  });
  it('generator: new title, no "Proposed" anywhere in the page or its UI, its own canonical, generator card, breadcrumb', () => {
    const h = pageHtml('/generator.html', new URL('https://bots.workparty.dev/generator.html?id=puff'), fakePage);
    expect(metaOf(h, 'property', 'og:image')).toEqual([`https://bots.workparty.dev/og-image-generator.png?v=${OG_TEMPLATE_VERSION}`]);
    expect(metaOf(h, 'name', 'twitter:image')).toEqual([`https://bots.workparty.dev/og-image-generator.png?v=${OG_TEMPLATE_VERSION}`]);
    expect(metaOf(h, 'property', 'og:image:alt')).toEqual(['A lineup of Workparty robots: make your own at bots.workparty.dev/generator']);
    expect(h).toContain('<title>Robot generator · Workparty bots</title>');
    expect(h).not.toContain('POC');
    expect(h).toContain('<link rel="canonical" href="https://bots.workparty.dev/generator.html" />');
    expect(ldOf(h)['@graph'][1]['@type']).toBe('BreadcrumbList');
    expect(readFileSync('generator.html', 'utf8')).not.toContain('Proposed');
    expect(readFileSync('src/main.ts', 'utf8')).not.toContain('Proposed'); // the generator UI

  });
  it('injects into the real index.html with one title and keeps the body untouched', () => {
    const src = readFileSync('index.html', 'utf8');
    const out = injectHead(src, headBlock('home', 'puff'));
    expect(out.match(/<title>/g)).toHaveLength(1);
    expect(out.slice(out.indexOf('<body>'))).toBe(src.slice(src.indexOf('<body>')));
  });
});

describe('text files', () => {
  it('robots.txt: real rules, crawling open (PNG not blocked), no sitemap or content signal yet', async () => {
    const r = await get('/robots.txt');
    expect(r.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    const t = await r.text();
    expect(t).toBe(ROBOTS_TXT);
    expect(t).toMatch(/^User-agent: \*$/m);
    expect(t).toMatch(/^Allow: \/$/m);
    expect(t).not.toMatch(/png|\/og|Sitemap|Content-Signal/i);
  });
  it('sitemap.xml lists only / and /generator.html', async () => {
    const t = await (await get('/sitemap.xml')).text();
    expect([...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual(['https://bots.workparty.dev/', 'https://bots.workparty.dev/generator.html']);
  });
  it('llms.txt is plain text with the spec copy', async () => {
    const r = await get('/llms.txt');
    expect(r.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await r.text()).toBe(LLMS_TXT);
    expect(LLMS_TXT).toMatch(/^# Workparty bots\n/);
    expect(LLMS_TXT).not.toMatch(/Daydreams|npm/);
  });
});
