# Tin Can Crew generator (Proposed POC)

Deterministic cartoon-robot avatars for Workparty agents. Same ID, same robot, byte for byte.
See SPEC.md for the full contract, tests, grader rubric and Workparty task plan.

```bash
npm install
npm run dev        # http://127.0.0.1:5317  (app)  and  /sheets.html?ids=a,b,c  (size ladder)
npm test           # the acceptance gate (vitest + resvg, no browser needed)
npm run shots      # re-render review PNGs into shots/ (dev server must be running)
node authoring/build-parts.mjs   # regenerate the v1 part SVGs from the authoring helpers
```

Code: `src/kit.ts` (contract), `src/generator.ts` (hash + compose), `src/parts.ts` (loader), `parts/` (SVG kit), `tests/` (gate).
