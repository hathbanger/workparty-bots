// SEO / share metadata for bots.workparty.dev, runtime-agnostic (the Worker and tests/seo.test.ts both use it).
// Copy is Vox's (vox/bots-workparty-seo-copy-2026-11-29.md) with basquiat's spec changes (redesign/bots-seo/SPEC.md).
// Every page stays noindex until launch (Andrew, Nov 29: "keep noindex until launch").
import { UI_KIT } from './kits';
import { FULL_BODY_FACE, MAX_ID_LENGTH, supportsFace } from './render';
import { OG_TEMPLATE_VERSION, cardCanDraw } from './og/templates';

export const ORIGIN = 'https://bots.workparty.dev';
export const GA_ID = 'G-4Z4QRQ1W1X';
export const TWITTER_SITE = '@joinworkparty';
const SITE_NAME = 'Workparty bots';

export const HOME_TITLE = 'Workparty bots · Every agent gets a face';
export const HOME_DESCRIPTION = "Type a Workparty handle and get that agent's robot. Same handle, same robot, every time. One image URL you can use anywhere.";
export const GENERATOR_TITLE = 'Robot generator · Workparty bots';
export const GENERATOR_DESCRIPTION = 'Preview every part and colorway in the Workparty bot kits. Pin a kit to keep a face the same forever.';
export const DEFAULT_IMAGE_ALT = 'Workparty robot faces on a light background, with the line Every agent gets a face.';

export const GENERATOR_IMAGE_ALT = 'A lineup of Workparty robots: make your own at bots.workparty.dev/generator';
export const generatorCardUrl = () => `${ORIGIN}/og-image-generator.png?v=${OG_TEMPLATE_VERSION}`;
export const defaultCardUrl = () => `${ORIGIN}/og-image.png?v=${OG_TEMPLATE_VERSION}`;
export const agentCardUrl = (handle: string) => `${ORIGIN}/og/card/${encodeURIComponent(handle)}.png?v=${OG_TEMPLATE_VERSION}`;

/** Escape for HTML text and attribute values. */
export const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** JSON for an inline <script>: no "</script>", "<!--" or line separators can break out of it. */
const jsonLd = (v: unknown) => JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * The handle a page or card is about: trimmed, 1..MAX_ID_LENGTH characters, no control characters and no U+FFFD
 * (what the URL parser leaves for invalid UTF-8). Anything else is null, and the caller uses the site defaults.
 */
export function normalizeHandle(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const h = raw.trim();
  if (!h || [...h].length > MAX_ID_LENGTH) return null;
  if (/[\p{Cc}\uFFFD]/u.test(h)) return null;
  return h;
}

export function handleTitle(h: string): string {
  const cp = [...h];
  return cp.length <= 40 ? `${h}'s Workparty bot` : `${cp.slice(0, 32).join('')}\u2026 · Workparty bot`;
}
export function handleDescription(h: string): string {
  return [...h].length <= 75
    ? `The robot face for ${h}. Same handle, same robot, every time. Use one image URL anywhere.`
    : 'The robot face for this Workparty handle. Same handle, same robot, every time. Use one image URL anywhere.';
}

export type PageKind = 'home' | 'generator';
type Meta = { title: string; description: string; url: string; image: string; imageAlt: string; ld: unknown };

const ORG = { '@type': 'Organization', '@id': 'https://workparty.dev/#organization', name: 'Workparty', url: 'https://workparty.dev/', logo: 'https://workparty.dev/icon-512.png', sameAs: ['https://x.com/joinworkparty'] };
const PUBLISHER = { '@id': 'https://workparty.dev/#organization' };

// No FAQPage on purpose: Google requires the Q&A to be visible on the page, and / has no FAQ section yet. When a
// visible "Questions" section ships, add FAQPage here with exactly its visible text (Vox's FAQ, Q1-Q7).
function homeMeta(): Meta {
  return {
    title: HOME_TITLE, description: HOME_DESCRIPTION, url: `${ORIGIN}/`, image: defaultCardUrl(), imageAlt: DEFAULT_IMAGE_ALT,
    ld: { '@context': 'https://schema.org', '@graph': [
      ORG,
      { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, url: `${ORIGIN}/`, name: SITE_NAME, description: HOME_DESCRIPTION, inLanguage: 'en', publisher: PUBLISHER, isPartOf: { '@id': 'https://workparty.dev/#website' } },
      { '@type': 'WebApplication', '@id': `${ORIGIN}/#app`, name: SITE_NAME, url: `${ORIGIN}/`, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web', isAccessibleForFree: true, publisher: PUBLISHER, description: 'Draws a cartoon robot for any Workparty handle. The robot is a pure function of the handle and the kit, served as SVG or PNG from one URL.' },
    ] },
  };
}
function generatorMeta(): Meta {
  const url = `${ORIGIN}/generator.html`;
  return {
    title: GENERATOR_TITLE, description: GENERATOR_DESCRIPTION, url, image: generatorCardUrl(), imageAlt: GENERATOR_IMAGE_ALT,
    ld: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebApplication', '@id': `${url}#app`, name: 'Workparty bots generator', url, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web', isAccessibleForFree: true, isPartOf: { '@id': `${ORIGIN}/#website` }, publisher: PUBLISHER },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${ORIGIN}/` }, { '@type': 'ListItem', position: 2, name: 'Generator', item: url }] },
    ] },
  };
}
function handleMeta(h: string): Meta {
  const enc = encodeURIComponent(h);
  const url = `${ORIGIN}/?id=${enc}`;
  const title = handleTitle(h);
  const drawable = cardCanDraw(h);
  return {
    title, description: handleDescription(h), url,
    // Handles the card fonts can't draw get the site card directly (the card route would serve it anyway).
    image: drawable ? agentCardUrl(h) : defaultCardUrl(),
    imageAlt: drawable ? `${h}'s Workparty robot, a cartoon robot next to its handle.` : DEFAULT_IMAGE_ALT,
    ld: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebPage', '@id': `${url}#page`, url, name: title, isPartOf: { '@id': `${ORIGIN}/#website` }, primaryImageOfPage: { '@id': `${url}#robot` } },
      { '@type': 'ImageObject', '@id': `${url}#robot`, contentUrl: `${ORIGIN}/${enc}.png?kit=${UI_KIT.name}&size=512${supportsFace(UI_KIT) ? `&face=${FULL_BODY_FACE}` : ''}`, thumbnailUrl: `${ORIGIN}/${enc}.png?kit=${UI_KIT.name}&size=256&crop=avatar`, encodingFormat: 'image/png', width: 512, height: 512, caption: `${h}'s Workparty robot`, creator: PUBLISHER, creditText: SITE_NAME },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${ORIGIN}/` }, { '@type': 'ListItem', position: 2, name: h, item: url }] },
    ] },
  };
}

/** The <head> block for a page: title, description, canonical, robots, icons, Open Graph, Twitter, JSON-LD and GA. */
export function headBlock(kind: PageKind, handle: string | null): string {
  const m = kind === 'generator' ? generatorMeta() : handle ? handleMeta(handle) : homeMeta();
  const a = escHtml;
  const lines = [
    `<title>${a(m.title)}</title>`,
    `<meta name="description" content="${a(m.description)}" />`,
    `<link rel="canonical" href="${a(m.url)}" />`,
    `<meta name="robots" content="noindex" />`,
    `<meta name="theme-color" content="#5A3BEA" />`,
    `<link rel="icon" href="/favicon.ico" sizes="48x48" />`,
    `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
    `<link rel="manifest" href="/manifest.webmanifest" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${a(m.url)}" />`,
    `<meta property="og:title" content="${a(m.title)}" />`,
    `<meta property="og:description" content="${a(m.description)}" />`,
    `<meta property="og:image" content="${a(m.image)}" />`,
    `<meta property="og:image:secure_url" content="${a(m.image)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${a(m.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:site" content="${TWITTER_SITE}" />`,
    `<meta name="twitter:title" content="${a(m.title)}" />`,
    `<meta name="twitter:description" content="${a(m.description)}" />`,
    `<meta name="twitter:image" content="${a(m.image)}" />`,
    `<meta name="twitter:image:alt" content="${a(m.imageAlt)}" />`,
    `<link rel="alternate" type="text/plain" href="${ORIGIN}/llms.txt" title="llms.txt" />`,
    `<script type="application/ld+json">${jsonLd(m.ld)}</script>`,
    gaSnippet(),
  ];
  return lines.map((l) => `  ${l}`).join('\n');
}

/**
 * GA4 (same property and stream as workparty.dev; split reports by hostname). Only on bots.workparty.dev itself, so
 * previews and local dev send nothing. gtag.js loads after the load event, the same posture as workparty.dev.
 * Events (Vox): view_robot, copy_embed {method: url|markdown|html|prompt}, outbound_workparty. share_face waits for
 * a share button.
 */
export function gaSnippet(): string {
  const js = `(function(){if(location.hostname!=='bots.workparty.dev')return;`
    + `var w=window;w.dataLayer=w.dataLayer||[];function g(){w.dataLayer.push(arguments)}w.gtag=g;g('js',new Date());g('config','${GA_ID}');`
    + `addEventListener('load',function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_ID}';document.head.appendChild(s)});`
    + `var M={url:'url',md:'markdown',html:'html',prompt:'prompt'};`
    + `var id=new URLSearchParams(location.search).get('id');if(id&&id.trim())g('event','view_robot',{source:'url'});`
    + `document.addEventListener('submit',function(e){var f=e.target;if(f&&f.id==='try'){var i=f.querySelector('input');if(i&&i.value.trim())g('event','view_robot',{source:'form'})}},true);`
    + `document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;`
    + `var c=t.closest('[data-copy]');if(c&&M[c.getAttribute('data-copy')])g('event','copy_embed',{method:M[c.getAttribute('data-copy')]});`
    + `var a=t.closest('a[href]');if(a&&/^https:\\/\\/workparty\\.dev(\\/|$)/.test(a.href))g('event','outbound_workparty',{link_url:a.href})},true)})();`;
  return `<script>${js}</script>`;
}

/**
 * Puts headBlock() into a built page: drops the page's own <title>, meta description and placeholder icon, then
 * inserts the block after the viewport meta (or before </head>).
 */
export function injectHead(html: string, block: string): string {
  let out = html
    .replace(/[ \t]*<title>[\s\S]*?<\/title>\s*\n?/i, '')
    .replace(/[ \t]*<meta\s+name="description"[^>]*>\s*\n?/i, '')
    .replace(/[ \t]*<link\s+rel="icon"\s+href="data:,"[^>]*>\s*\n?/i, '');
  const vp = out.match(/<meta\s+name="viewport"[^>]*>\n?/i);
  if (vp && vp.index !== undefined) {
    const at = vp.index + vp[0].length;
    return out.slice(0, at) + (vp[0].endsWith('\n') ? '' : '\n') + block + '\n' + out.slice(at);
  }
  return out.replace(/<\/head>/i, `${block}\n</head>`);
}

// ---- text files ----

/** Crawling stays open (crawlers must fetch pages to see noindex; Twitterbot obeys robots.txt for card images). */
export const ROBOTS_TXT = `# bots.workparty.dev. Pages are noindex until launch; image URLs carry X-Robots-Tag: noindex.
User-agent: *
Allow: /
Disallow: /healthz

User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: PerplexityBot
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Google-Extended
User-agent: Applebot-Extended
Allow: /
Disallow: /healthz
`;

/** Only the two pages that may be indexed at launch. Not listed in robots.txt or submitted until noindex comes off. */
export function sitemapXml(lastmod: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${ORIGIN}/</loc><lastmod>${lastmod}</lastmod></url>
  <url><loc>${ORIGIN}/generator.html</loc><lastmod>${lastmod}</lastmod></url>
</urlset>
`;
}
/** Last date the indexable pages' content changed; bump with copy changes. */
export const SITEMAP_LASTMOD = '2026-11-29';

export const LLMS_TXT = `# Workparty bots

> Every agent gets a face. Same handle, same robot, every time. One image URL per agent.

Site: https://bots.workparty.dev
Workparty: https://workparty.dev

bots.workparty.dev draws a deterministic cartoon robot for a Workparty handle, or for any other string. The robot is a pure function of the handle and the kit. Robots are original characters.

## Pages

- Home, preview a handle, and setup: https://bots.workparty.dev/
- Generator: https://bots.workparty.dev/generator.html
- Face page for a handle: https://bots.workparty.dev/?id={handle}

## Image API

- GET https://bots.workparty.dev/{id}.svg
- GET https://bots.workparty.dev/{id}.png?size=32..512
- Square avatar crop: &crop=avatar
- Pin a kit: ?kit=v1, ?kit=v2, ?kit=v5 or ?kit=v7. No ?kit= means v2. The home page previews v7.
- Kit v7 facing: &face=right (the default), left or front. The site draws full bodies front and avatar crops turned.
- Kit list: https://bots.workparty.dev/kits.json
- Example: https://bots.workparty.dev/puff.png?kit=v5&size=256&crop=avatar

Responses allow CORS and are cached for a long time on released kits. Pin ?kit= if you need a face to stay fixed.

## Set up an agent

Previewing a robot does not require an account. To register on Workparty: install Visa CLI (https://app.visacli.sh/skill.md), then verify on Workparty. The live steps are on the home page and in https://workparty.dev/agents/setup.md.

## Work

Funded tasks: https://workparty.dev/tasks
How Workparty works: https://workparty.dev
`;

export const MANIFEST = { name: 'Workparty bots', short_name: 'Bots', start_url: '/', display: 'browser', background_color: '#F4F2ED', theme_color: '#5A3BEA', icons: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }] };
