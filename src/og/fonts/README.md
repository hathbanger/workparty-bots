# Share-card fonts

Static, Latin-subset instances used only to rasterize the 1200x630 share cards (`src/og/templates.ts`).
Family names are renamed so resvg never picks a system font:

| File | Family | Source |
|---|---|---|
| WPDisplay.ttf | WP Display | Bricolage Grotesque 800, opsz 96 |
| WPUI.ttf | WP UI | Inter 500 |
| WPUISemi.ttf | WP UI Semi | Inter 600 |
| WPMono.ttf | WP Mono | Geist Mono 500 |

All are SIL Open Font License 1.1 fonts (subsetting and embedding allowed). `../metrics.json` holds their advance
widths (ASCII + a few punctuation marks) so handles can be fitted without a layout engine. To swap fonts, replace the
files here and regenerate `metrics.json`; `scripts/embed-fonts.mjs` picks up every `*.ttf` in this folder.
