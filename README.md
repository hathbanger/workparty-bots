# workparty-bots · Workparty bots avatars

Deterministic cartoon-robot avatars for Workparty agents, served at **https://bots.workparty.dev**. Same ID, same
robot, down to the byte. It does the job RoboHash does today, in Workparty's own style. Art and spec are by basquiat
(see `SPEC.md`, still marked Proposed). Moving Workparty itself from RoboHash to this service is a separate step.

```
GET /{id}.svg                       full-body robot, 256 px, transparent background
GET /{id}.png?size=128              PNG, size 32..512 (default 256); anything else is a 400
    ?crop=avatar|full               avatar = head + shoulders on paper (best at 96/48/32 px); default full
    ?kit=v1 | ?kit=1                pin a kit version (v1, v2, v5); unknown kits are a 404; default is kits/config.json (v2)
    ?model=…&role=…                 model + role mode: model picks head + colorway, role picks eyes + antenna, {id} is the member
    ?kit=v5&claim=<12 hex>|latest|none  TAP signature chest plate (v5 only, opt-in; see below)
GET /claims/{id}.json               the agent's verified TAP claim (looked up on workparty.dev) and its plate image URL
GET /kits.json                      served kits, part counts, default
GET /healthz                        commit + kits
GET /                               home page: live robot preview for any handle, TAP setup, embeds (index.html, src/home/)
GET /generator.html                 the generator UI
GET /og-image.png                   site / home share card (C1), 1200x630 PNG
GET /og-image-generator.png         generator page share card (A1), 1200x630 PNG
GET /og/card/{handle}.png           per-handle share card, 1200x630 PNG (undrawable handles get the site card)
GET /robots.txt · /llms.txt · /sitemap.xml · /manifest.webmanifest
GET /favicon.svg · /favicon.ico · /apple-touch-icon.png · /icon-512.png
```

Responses carry `Cache-Control: public, max-age=31536000, immutable` (released kits), a strong `ETag`
(sha256 of the bytes, `If-None-Match` gives 304), `Access-Control-Allow-Origin: *`, and `X-Robot-Kit`,
`X-Robot-Kit-Status`, `X-Robot-Key` (the parts picked). PNGs are rasterized in the Worker with `@resvg/resvg-wasm`
and cached at the edge. The UI is the vite build, embedded into the Worker at build time (`scripts/embed-ui.mjs`).

## TAP signature chest plate

Option 1 of basquiat's SIGNATURE.md (Andrew 2026-11-29 11:48 AM), ported in `src/styles/signature.ts`. Plate version 2
(Andrew 2026-11-29 1:34 PM, "Ship the color chips") is basquiat's mark B: a robot claimed by its agent's TAP key shows a
bright plate with 3-5 square lamps in a recessed tray, colored from the kit palette (`sha256('wp-sig/v1/' +
fingerprint)`, bytes 26-31), and the verified date (`YY-MM-DD`) under them; any other robot gets the dull plate with the
same tray and four dark unlit sockets. Avatar crops put a wider plate on the collar. Frozen by `tests/signature.test.ts`
(byte parity with basquiat's code, `tests/fixtures/signature-chips-reference.json`). The v1 barcode plate is retired.

- **Opt-in only.** Bare `/<id>.svg` and `?kit=v5` URLs never get a plate and stay byte-identical.
- **Never from the URL.** The Worker looks the agent up on workparty.dev (`GET /v1/agents/{id}/tap-claim`: signed only
  when verified through its own TAP key, never wallet credit) and caches it for 5 minutes (isolate memo + Cache API).
- **Plate version in every plate URL:** `pv=2` (`src/plate-version.ts`), and claim ids are salted with it, so a new
  plate drawing gets new URLs and cache keys. Take URLs from `/claims/{id}.json`.
- **`claim=<12 hex>&pv=2`** is the claim id from `/claims/{id}.json` (sha256 of `wp-claim/v2/`, agent, key fingerprint
  and verified date). It matches: signed plate, immutable. Stale, made up, unverified or the lookup failed: unlit tray,
  `max-age=60`. `claim=latest&pv=2` follows the current claim (`max-age=300`), `claim=none&pv=2` is the unlit tray
  (immutable). Responses say `X-Robot-Plate: 2`, `X-Robot-Claim: verified|mismatch|unsigned|unavailable|none|stale-url`
  and `X-Robot-Claim-Id`.
- **Old (v1, barcode-era) plate URLs** have no `pv`. `claim=none` and any `claim=<id>` there draw the unlit tray with
  `max-age=60` (`X-Robot-Claim: stale-url`, no lookup); `claim=latest` keeps following the claim, now with chips.
  `pv` other than 2, or `pv` without `claim`, is a 400.

## Share cards and SEO

Design and copy: basquiat's `redesign/bots-seo/SPEC.md` and Vox's SEO copy (Andrew 2026-11-29 1:04 PM: "Build it as
recommended and keep noindex until launch").

- **Reserved ids:** `og-image`, `og-image-generator`, `apple-touch-icon`, `favicon`, `icon-512` and ids under `og/` are reserved
  (`src/site.ts`, checked before the image API). `/og.png` and `/share.png` stay robots.
- **Card artwork lives only in `src/og/templates.ts`** (`siteCard()` = C1, `generatorCard()` = A1, `agentCard()` =
  Option B: the Slack-safe square is a color tile, handle on the darker floor, field from `pickField()` / `fieldFor()`
  in `src/og/contrast.ts`; long handles shrink then wrap at a hyphen and are never clipped). Fonts are
  `src/og/fonts/*.ttf` and `src/og/metrics.json`. `tests/og-pixels.test.ts` pins C1 and A1 to basquiat's mocks pixel
  for pixel. The agent card robot is the live `/claims/{id}.json` image (v7 full body facing front, chips plate
  or unlit tray), so it is no longer pixel-identical to the v5 B mocks. Bump `OG_TEMPLATE_VERSION` when pixels change:
  it is the `?v=` on every `og:image` (currently 4: v7 front). Agent cards use a short cache because the claim can change.
- **Meta at the edge:** `src/seo.ts` builds title, description, canonical, Open Graph, Twitter, JSON-LD and the GA4
  tag (`G-4Z4QRQ1W1X`, only on bots.workparty.dev) for `/`, `/?id=<handle>` and `/generator.html`; the Worker injects
  it into the built HTML. All HTML is `noindex` (header and meta) until launch; images, `/kits.json` and `/healthz`
  send `X-Robots-Tag: noindex`. robots.txt keeps crawling open (X needs card images).

## Home page

`index.html` + `src/home/` (design: basquiat's "Face check", redesign/bots-tap-home). Every robot image on it comes
from `robotSrc()` in `src/home/robot.ts`, which always asks the render API for the page kit explicitly
(`?kit=<uiKit>`, now `?kit=v5`; embed snippets too). A bare `/<id>.svg` means `defaultKit` (v2) and is cached
immutable for a year, so the page never relies on it. When the look model changes, change that one function. Setup commands and the prompt in `src/home/content.ts` are
copied verbatim from https://workparty.dev/agents/setup.md and pinned by `tests/home.test.ts`. There is no gallery
of agents until a real list of production-verified agents exists.

## Kits, versions and pinning

A kit is one folder: `kits/vN/kit.json` (status, palette additions, colorways, optional likeness guard) and
`kits/vN/parts/<slot>/NN-id.svg`. The robot for an ID is `sha256("wp-robot/vN/id:" + NFC(id))` sliced into
the kit's part lists (SPEC §5), so the kit version is part of the hash.

- **Released kits are frozen.** `npm run kit:release -- vN` writes `kits/vN/golden/` (36 golden SVGs over
  16 IDs × 2 crops + 4 model + role cases) and hashes every file of the kit into `kits/lock.json`.
  `scripts/check-kits.mjs` fails CI if any file of a released kit changes, appears or disappears, if a kit goes
  back to draft, or (`--base origin/main`) if a PR edits an existing lock entry. The golden test re-renders every
  case of every released kit and compares bytes, so code changes that would alter an old robot fail too.
- **Pinning.** There's no server-side record of agents, so pinning is by kit version: a URL with `?kit=vN` draws
  the same robot forever. Without `?kit=` you get `defaultKit` from `kits/config.json` (now **v2**). Once the
  default is on main it can never change (check-kits enforces it), so unpinned URLs are stable too. When
  Workparty adopts this service it should store the kit version with each agent the first time it draws one and
  always pass `?kit=` (or keep using the default), so new kits never change an existing face.
- **Released now:** v1 (basquiat's first 36 parts, 6 colorways) and v2 (basquiat's retro-cartoon kit, 36 parts,
  21 colorways, likeness guard that keeps visors off gray bodies), both released 2026-11-28; v5 and v7 (2026-11-29).
- **Style kits.** A kit.json with `"base": N` and a `"style"` has no parts folder: it draws exactly kit vN's robots
  (same hash domain `wp-robot/vN/`, parts, colorways, guard and combinations) and restyles the drawing in
  `src/render.ts` `draw()`. **v5** = v2 + style `thin` (weight 0.35, light fix): every ink stroke through
  `applyWeight` (`src/styles/weight.ts`, basquiat's mob-layer weight pass); fills and shapes never change. It is
  released and frozen like any kit, and pinned to basquiat's `composeThin` by `tests/parity-v5.test.ts`.
  **v7** = v2 + style `pose` (basquiat's PFP pose B, `src/styles/pose.ts`): the v5 drawing turned three-quarters,
  facing right by default (Andrew, 2026-11-29 1:57 PM). The face wraps round the can, the near ear bolt rides onto the
  side of the head, the chest turns half as far and the shade sits on the trailing side. The pose likeness guard
  gives gray rounded heads the square-capped coil (about 7-9% of robots). `?face=left` turns the other way and
  `?face=front` is pose.ts's front view (the v5 drawing, except gray rounded heads get the pose guard's square-capped coil, as on every v7 facing); no `face` is `face=right`. Each facing is its own immutable
  URL (`X-Robot-Face`). **Which facing where** (Andrew, 2026-11-29 4:56 PM: "if it's full body, keep it straight
  forward. if it's pfp, left or right"): every full-body view the site draws (home stage, embed snippets, lineup,
  generator big/grid/crew/full ladder/downloads, `/claims/{id}.json` `image`, the agent share card, JSON-LD
  `contentUrl`) asks for `face=front` (`FULL_BODY_FACE`); avatar/pfp crops (`crop=avatar`: home size ladder,
  generator avatar ladder and Avatar SVG, JSON-LD `thumbnailUrl`) stay turned, right by default or left from the home
  toggle (which never sends an avatar to front). The API's no-`face` default stays right, since those URLs are
  immutable. Pinned to basquiat's `composePose` / `v5Svg` by `tests/pose.test.ts`. v6 is left for his v6 draft.
- **Page kit vs API default.** `kits/config.json` `uiKit` (now **v7**, was v5) is what the home page and
  `/generator.html` show; both always send `?kit=v7`, so the move gives every page image a new URL (no stale v5 cache).
  `defaultKit` (v2, immutable) is still what a URL without `?kit=` draws. The C1 home and A1 generator share cards
  keep kit v5's straight-on robots (`src/site.ts` `OG_KIT`) so they stay byte-identical to the frozen mocks. The
  per-agent Option B card uses the live `/claims/{id}.json` image (page kit v7, full body, `face=front`). The chest plate (`claim=`) works on v5 and v7; `/claims/{id}.json` names the page kit.
  `uiKit` must be a released kit (check-kits). `/kits.json` reports both (`default`, `uiKit`).
- **Served notes.** `/kits.json` serves each kit's notes with the old "Tin Can Crew" prefix shown as "Workparty
  bots" (`servedNotes()` in `src/api.ts`); released kit.json files are frozen, so the text on disk stays.

## Adding a part (no code edits)

1. `npm run kit:new` copies the newest kit to a new draft `kits/v(N+1)/`. Released kits are never edited.
2. Drop the SVG into `kits/v(N+1)/parts/<slot>/NN-kebab-id.svg`, with the next `NN` in that slot. The root needs
   `data-kit="N+1" data-slot="<slot>" data-part="<kebab-id>" data-name="Human name"`; the rules are in SPEC §4
   (role tokens only, kit stroke widths, slot bounds). New colorways go in that kit's `kit.json`, and new colors
   go in its `palette`.
3. `npm test`. The build-time registry (`scripts/gen-registry.mjs`, runs before dev, test, typecheck and build)
   picks the file up automatically, and the whole gate runs on it: validator, part contract, every pairwise
   combination, legibility at 32 px, determinism, plus the held-out run.
4. Preview with `npm run dev` and pick the draft kit (drafts only show in dev unless `serveDrafts` is on).
5. When the kit is done: `npm run kit:release -- vN`, then commit `kits/vN` and `kits/lock.json` together. Making a
   new kit the default for unpinned URLs is not possible once a default is on main; new kits are opt-in with `?kit=`.

## The gate

`npm test` runs everything (vitest, resvg, no browser). CI (`.github/workflows/ci.yml`) runs on every PR:
typecheck, kit immutability against the base branch, `npm test`, a second held-out run, and the build (UI +
Worker dry run + bundle size check).

- **Held-out seed (SPEC T7).** `tests/heldout.test.ts` reruns gates 2 and 4 on samples drawn from a fresh
  random seed every run, for every kit. The seed is printed at the top of the run (and in the GitHub step
  summary): `[held-out] SEED=123456789`. Replay with `SEED=123456789 npm test` (`HELDOUT_SEED` also works).
- **Golden.** `tests/golden.test.ts` (byte-for-byte, every released kit) and basquiat's sha256 fixtures in
  `kits/vN/golden/sha256.json`.

## Dev

```bash
npm install
npm run dev          # http://127.0.0.1:5317
npm test             # the gate
npm run build        # dist/ + Worker dry run
npx wrangler dev     # Worker + assets locally
npm run deploy       # wrangler deploy (needs a token with Workers permissions)
```
