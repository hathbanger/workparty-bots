# workparty-bots · Tin Can Crew avatars

Deterministic cartoon-robot avatars for Workparty agents, served at **https://bots.workparty.dev**. Same ID, same
robot, down to the byte. It does the job RoboHash does today, in Workparty's own style. Art and spec are by basquiat
(see `SPEC.md`, still marked Proposed). Moving Workparty itself from RoboHash to this service is a separate step.

```
GET /{id}.svg                       full-body robot, 256 px, transparent background
GET /{id}.png?size=128              PNG, size 32..512 (default 256); anything else is a 400
    ?crop=avatar|full               avatar = head + shoulders on paper (best at 96/48/32 px); default full
    ?kit=v1 | ?kit=1                pin a kit version; unknown kits are a 404; default is kits/config.json (v2)
    ?model=…&role=…                 crew mode: model picks head + colorway, role picks eyes + antenna, {id} is the member
    ?mood=smug                      kit v3+: override the hashed mood; an unknown mood (or a kit without moods) falls
                                    back to the hashed mood with a 200, same bytes and ETag, plus X-Mood-Fallback: <value>
    ?look=plain|rookie|drifter|…    kit v4 (preview): the look, picked by the caller from the agent's stats; no look = the
    &seal=1                         kit's style.defaultLook (plain). Unknown look: 200 + X-Look-Fallback. seal=1: TAP verified
    &lookMode=hash                  preview Worker only: roll the look from the robot's hash (ignored in production)
    ?group=id2,id3,…                kit v3+ group mode: decorrelate mouths across {id} + up to 64 other ids (set semantics)
GET /kits.json                      served kits, part counts, default
GET /healthz                        commit + kits
GET /                               home page: live robot preview for any handle, TAP setup, embeds (index.html, src/home/)
GET /generator.html  ·  ?id=basquiat the generator UI; shows the page kit (uiKit, now v2) unless the page URL has ?kit=
```

Responses carry `Cache-Control: public, max-age=31536000, immutable` (released kits), a strong `ETag`
(sha256 of the bytes, `If-None-Match` gives 304), `Access-Control-Allow-Origin: *`, and `X-Robot-Kit`,
`X-Robot-Kit-Status`, `X-Robot-Key` (the parts picked). PNGs are rasterized in the Worker with `@resvg/resvg-wasm`
and cached at the edge. The UI is the vite build, embedded into the Worker at build time (`scripts/embed-ui.mjs`).

## Home page

`index.html` + `src/home/` (design: basquiat's "Face check", redesign/bots-tap-home). Every robot image on it comes
from `robotSrc()` in `src/home/robot.ts`, which calls the render API with no `?kit=` (so the default kit draws it).
When the look model changes, change that one function. Setup commands and the prompt in `src/home/content.ts` are
copied verbatim from https://workparty.dev/agents/setup.md and pinned by `tests/home.test.ts`. There is no crew
gallery until a real list of production-verified agents exists.

## Kits, versions and pinning

A kit is one folder: `kits/vN/kit.json` (status, palette additions, colorways, optional likeness guard) and
`kits/vN/parts/<slot>/NN-id.svg`. The robot for an ID is `sha256("wp-robot/vN/id:" + NFC(id))` sliced into
the kit's part lists (SPEC §5), so the kit version is part of the hash.

- **Released kits are frozen.** `npm run kit:release -- vN` writes `kits/vN/golden/` (36 golden SVGs over
  16 IDs × 2 crops + 4 crew cases) and hashes every file of the kit into `kits/lock.json`.
  `scripts/check-kits.mjs` fails CI if any file of a released kit changes, appears or disappears, if a kit goes
  back to draft, or (`--base origin/main`) if a PR edits an existing lock entry. The golden test re-renders every
  case of every released kit and compares bytes, so code changes that would alter an old robot fail too.
- **Pinning.** There's no server-side record of agents, so pinning is by kit version: a URL with `?kit=vN` draws
  the same robot forever. Without `?kit=` you get `defaultKit` from `kits/config.json` (now **v2**). Once the
  default is on main it can never change (check-kits enforces it), so unpinned URLs are stable too. When
  Workparty adopts this service it should store the kit version with each agent the first time it draws one and
  always pass `?kit=` (or keep using the default), so new kits never change an existing face.
- **The page kit is separate from the API default.** `kits/config.json` `uiKit` (now **v2**, the same as the API default) is the kit the generator
  page shows at `/` and `/?id=…` without `?kit=`. It only changes the page: `/{id}.svg` and `/{id}.png` without `?kit=`
  still draw `defaultKit` (v2), byte for byte, with the same immutable cache. API links on the page add `?kit=vN`
  whenever the page kit isn't the API default, so a link copied from the page is pinned. Setting `uiKit` to a newer
  released kit is how the page would show it without changing any existing URL. `uiKit` must be a released kit
  (check-kits) and, unlike `defaultKit`, may move to a newer kit later.
- **Released now:** v1 (basquiat's first 36 parts, 6 colorways) and v2 (basquiat's retro-cartoon kit, 36 parts,
  21 colorways, likeness guard that keeps visors off gray bodies). Both were released 2026-11-28.
- **Draft: v3** (not released, not served in production, not the default). 16 heads, 5 proportions, 11 accessories,
  0-2 decals, 8 moods and opt-in group mode, ported from basquiat's reference (`reference/basquiat-v3/`, a read-only
  snapshot). See [Kit v3: modifiers](#kit-v3-modifiers).
- **Draft: v4, the mob style and the looks** (not released, preview only, not the default). A style kit over v3: every
  id gets exactly its v3 robot, drawn by basquiat's style layer in one of 8 looks. See [Kit v4](#kit-v4-mob-style).
  When v4 is released, v3 has to be released with it (v4 draws v3's part files).

## Kit v3: modifiers

v3 adds modifier slots on top of the five part slots. They are data in `kits/v3/kit.json` plus two new part folders,
`parts/accessory/` and `parts/decal/`; kits without these fields (v1, v2) take the old code path byte for byte.

- **Hash order comes from `kit.json` `manifest`, not file names.** v3 keeps basquiat's file names (`09-tall-dome.svg`
  is hash index 0), so a file-name sort would change every v3 robot. `tests/manifest.test.ts` pins this. Files a
  manifest doesn't list append after the listed ones (drop-in); `poseBodies` are drawable but never hashed.
- **`data-kit` on a part is the kit that introduced it** (1, 2 or 3), not the kit folder it sits in.
- Hash slices (big-endian uint16 at bytes 2k): head, eyes, mouth, antenna, body, colorway, proportion, accessory,
  decalCount, decalA, decalB, mood, panel. Crew and group mode follow basquiat's PORTING-v3.md.
- **Proportion** (`proportions`, `headMeta`): the head group scales about the neck, clamped per head; p0 emits no
  transform. **Mood** (`moods`, `eyeSockets`): pupils, lids, brows and an arm pose (`poseBodies`), applied over any
  eyes part; lids and brow halos paint with per-colorway tokens (`moodPaint`, so gray faces get a colored lid), and
  brows drop by `headMeta.browDy` on low-top heads. **Accessory** (`data-anchor`, `data-z`): index 0 is none; a
  head-top accessory replaces the antenna, scales with the head (`headMeta.hat[proportion]`, 0.92-1.35, strokes kept)
  and lifts until its brim (`data-brim`, `hats`) clears the brow band; face pieces need two eyes. **Decals** (`data-target`, `data-spot`): 0-2, distinct, never two on one spot; decals
  and accessories may paint with `neutrals` as well as colorway roles.
- **Parity.** `tests/parity-v3.test.ts` renders the same robots through the reference generator and ours and compares
  bytes: 1,000 fixed IDs plus 300 held-out IDs from the run's SEED, every `?mood=`, both crops, crew mode, group mode,
  an exhaustive head x proportion x accessory sweep and basquiat's fixtures (golden-v1/v2/v3.json), for v1, v2 and v3.
  `tests/v3-gate/` is basquiat's v3 gate (extras + proportion tests) run against our kit through a small shim.
- **Preview.** A separate Worker with `SERVE_DRAFTS=1` and `PREVIEW=1` serves draft kits (`?kit=3`) with a 5-minute
  cache and `X-Robots-Tag: noindex, nofollow` on everything; production sets neither, so `?kit=3` there is a 404.

## Kit v4: mob style

`kits/v4/kit.json` has `"base": 3` and a `"style"` block, and no parts folder. A style kit hashes as its base kit
(`hashVersion` 3), so `?kit=4` gives the same pick, key (`X-Robot-Key`), colorway, proportion, decals and mood as
`?kit=3`. Only the drawing changes: `src/render.ts` `draw()` sends style-kit robots through `src/styles/mob.ts`, a port
of basquiat's `src/styles/mob.ts`. v1, v2 and v3 still go through `compose()`, byte for byte.

- **The mob layer.** Each v3 mood maps to a mob face. A mob hat (fedora, trilby, pork pie, flat cap, or the v3 bowler)
  replaces the v3 accessory slot, and suit wardrobe is added (pinstripes, lapels, tie or bow tie, chain, rings). Shades,
  toothpick, cigarette, cigar and gold tooth come from a style hash of the robot key, not the id hash.
- **Defaults** (`style.weight`, `style.lightFix`): 35% line weight with the light fix on. Outlines around light fills get
  1.7x (at least 3 units), and ink tubes keep at least a 1.4-unit edge.
- **Anti-Bender rule** (`style.antiBender`, kit v4 only): a gray (pewter, chrome, matte), rounded head never shows a
  round-tip antenna, including the marigold bulb. The antenna steps forward in v3's antenna order until it is not round.
  Cigars never go on gray, visor or `noCigarHeads` robots. v3 robots are not changed by either rule.
- **Arm types** (`src/styles/arms.ts`, basquiat's 10:10 MST export, PORTING-mob-arms.md): 11 types, index 0 is the
  v3 arms (`stock`, keeps the mood's arm pose), then bellows, pipe, piston, gorilla, spring, telescope, cable, crossed,
  hip and pockets. Each robot picks from its own style-hash bytes: type `ARMS[ARM_TABLE[h[13] % 12]]` (stock 2/12, the
  rest 1/12 each), hands from `h[14]`, `h[15]`. Hands are mitt, three-finger, claw, pointing or cigar mitt, never a clamp;
  the cigar hand follows the cigar rule. **Append only:** a new arm type goes at the end of `ARMS` and its index at the
  end of `ARM_TABLE`; `tests/kit-v4.test.ts` freezes the current order. The avatar crop is unchanged by arms.
- **Looks** (`src/styles/archetypes.ts`, basquiat's ARCHETYPES.md, 10:22 MST): 8 looks over the same robot, in this
  order (append only): plain, rookie, drifter, official, grinder, ace, veteran, boss. **Boss is the mob drawing**, byte
  for byte. Plain is the v3 robot at the v4 weight with no outfit. The others dress the robot from
  `sha256('wp-style/look/<look>/' + robot.key)`. The service never reads stats: the caller (workparty.dev) picks the look
  with `archetypeFor(stats)` and puts it in the URL (`?look=ace&seal=1`), so every image URL stays immutable. Port change:
  our Plain keeps the anti-Bender rule (basquiat's Plain draws the raw v3 antenna).
- **The switch: `kits/v4/kit.json` `style.defaultLook`.** It is the look a request without `?look=` gets, and it is one
  line: `"plain"` = plain default with the stat looks behind `?look=` (now), `"boss"` = the mob look for everyone (any
  `?look=` still works). `tests/kit-v4.test.ts` proves both settings; a value outside the look list fails the build.
- **Hash-roll mode, OFF** (`style.lookMode`: `"default"` now, `"hash"` to turn it on; basquiat 10:35 MST). In hash mode
  a robot with no `?look=` gets one of the 8 looks from its own hash: `sha256("wp-style/look-roll/" + rollKey)`, where
  `rollKey` is the robot's pick indexes without the mood (so `?mood=` never re-rolls), and the look is
  `ROLL_TABLE[uint16be(bytes 0-1) % 8]`, exactly uniform. It is a separate digest, so it shares no bytes with the
  parts hash (`wp-robot/v3/id:`, bytes 0-25), the mob pick and arms (`wp-style/mob/`, bytes 0-15) or the look dressing
  (`wp-style/look/<look>/`, bytes 0-10). `ROLL_TABLE` is frozen. An explicit `?look=` still wins. The preview Worker
  also takes `?lookMode=hash` per request (production ignores it). See `src/styles/roll.ts` and `tests/look-roll.test.ts`.
- **Masks and clip paths stay a render layer.** Part files still may not contain `mask`, `clipPath` or `filter`
  (`FORBIDDEN_ELEMENTS`, unchanged). The mob layer and the v3 composer emit their clip paths and masks at render time,
  with ids derived from the robot (`wpmob-c-<key>`, `wpmob-p-<body>`, `wpk-h-<head>`, `wpm-<eyes>-<i>`).
- **Gates.** `tests/parity-v4.test.ts` compares our v4 bytes with basquiat's mob layer (`reference/basquiat-v3/src/styles/`)
  on 1,000 fixed IDs, the SEED's held-out IDs, every mood, crew, group and a head x proportion x accessory sweep.
  `tests/mob.test.ts` and `tests/styles.test.ts` are basquiat's suites, ported. `tests/kit-v4.test.ts` covers the kit
  data, defaults, the anti-Bender rule and the mask boundary. `tests/old-kits.test.ts` and the frozen v3 golden set
  (`tests/fixtures/frozen-v3/`) pin v1, v2 and v3 to their bytes before any v4 code.
- `src/styles/index.ts` (basquiat's cel, poster and ink styles) is ported along with its tests, but nothing serves it.
- **Pinning and looks.** A look is an explicit request input, never server state, so a URL keeps its bytes forever
  once v4 is released. If a stored look moves up (the ratchet in ARCHETYPES.md §4), the agent gets a new URL. Old
  URLs keep their old bytes.

## Adding a part (no code edits)

1. `npm run kit:new` copies the newest kit that has parts to a new draft `kits/v(N+1)/`. Released kits are never edited.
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
