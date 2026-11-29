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
    ?group=id2,id3,…                kit v3+ group mode: decorrelate mouths across {id} + up to 64 other ids (set semantics)
GET /kits.json                      served kits, part counts, default
GET /healthz                        commit + kits
GET /                               the generator UI
```

Responses carry `Cache-Control: public, max-age=31536000, immutable` (released kits), a strong `ETag`
(sha256 of the bytes, `If-None-Match` gives 304), `Access-Control-Allow-Origin: *`, and `X-Robot-Kit`,
`X-Robot-Kit-Status`, `X-Robot-Key` (the parts picked). PNGs are rasterized in the Worker with `@resvg/resvg-wasm`
and cached at the edge. The UI is the vite build, embedded into the Worker at build time (`scripts/embed-ui.mjs`).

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
- **Released now:** v1 (basquiat's first 36 parts, 6 colorways) and v2 (basquiat's retro-cartoon kit, 36 parts,
  21 colorways, likeness guard that keeps visors off gray bodies). Both were released 2026-11-28.
- **Draft: v3** (not released, not served in production, not the default). 16 heads, 5 proportions, 11 accessories,
  0-2 decals, 8 moods and opt-in group mode, ported from basquiat's reference (`reference/basquiat-v3/`, a read-only
  snapshot). See [Kit v3: modifiers](#kit-v3-modifiers).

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
