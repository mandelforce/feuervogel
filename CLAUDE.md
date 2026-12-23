# CLAUDE.md

FEUERVOGEL 89: a browser shoot 'em up with no build step and no dependencies. Read `ARCHITECTURE.md` for the layout; `tests/README.md` for the tests.

## Saving tokens: large files

Never read these whole. Grep first, then Read only the lines you need (offset/limit).

| File | Size | Layout |
|---|---|---|
| `index.html` | 3 MB, ~22,900 lines | 1–325 markup + CSS · 524–6018 embedded copy of `tools/citygen.js`, then to 6533 of `tools/sortie-compose.js` (do not edit either; see below) · 6534–~22,900 game script · near the end, one line of ~450 KB (`id="enigmaArt"`, line ~22,898, base64 PNGs) |
| `tools/citygen.js` | 880 KB | settlement generator |
| `docs/enigma-world-spec.md` | 214 KB | spec; grep for the heading you need |
| `CHANGELOG.md` | 297 KB | newest entries at the top; read the first ~100 lines only |
| `tests/enigma.mjs` | 135 KB | prints only failures; `--verbose` lists every check |
| `tests/citygen.mjs` | 78 KB | one block per preset; grep for the preset name |

Line numbers above drift. To find a part of the game script, grep for its section comment:
`/\* ================= <name>` (e.g. `director`, `AI`, `player`, `render`, `audio`, `terrain`, `state`, `input`).

Long lines in `index.html` (lines ~47 and ~49: base64 fonts; the `enigmaArt` line near the end) dump huge output if a grep matches them. Avoid broad patterns like `png`, `base64` or `data:` on `index.html`; when unsure, use `-o` or count matches first.

Don't open `docs/*.mp4`, `docs/*.html`, `*.png` or `licenses/`: not code.

## Rules that matter

- `tools/citygen.js` is the source; `index.html` carries a copy. After changing it run `node scripts/embed-citygen.mjs` (`tests/citygen.mjs` fails while the copy is stale).
- The same goes for `tools/sortie-compose.js` (the Daily Sortie's composer): same script, and `tests/compose.mjs` fails while its copy is stale.
- `VERSION` in `sw.js` must match `VERSION` in `index.html`.
- Run locally: `python3 -m http.server`. Unit tests: `node --test tests/*.test.mjs` (a bare `tests/` directory argument fails on Node 22; CI uses Node 20).
- Browser tests import `playwright` as ESM. Where it is installed globally (cloud sessions: `/opt/node-tools/node_modules/playwright`), link it into the git-ignored `node_modules/`: `mkdir -p node_modules && ln -s /opt/node-tools/node_modules/playwright node_modules/playwright`. Tests take `STARFALL_URL` to use another server or port.
- No problematic symbols anywhere (models, art, text, screenshots): no swastikas, SS runes, eagles, death's heads or other real Nazi or extremist signs, also when a reference picture shows them. See the guardrails in `docs/wonder-weapon-war.md`.

## In-page test code

Code passed to `page.evaluate` / `addInitScript` (especially as a string, or anything that may get collapsed onto one line) must never contain `//` comments: a `//` swallows the rest of the line and silently breaks the code. Use `/* ... */` or put the comment outside the in-page code.

## Test output

`tests/enigma.mjs`, `encounter.mjs`, `buechse.mjs` and `drilling.mjs` print only failures and a count of the checks that passed. That is what you need to know whether a change broke something. Add `--verbose` when you need what the passing checks measured: when tuning balance, timing or counts (steps held, mines, bursts, shell speed, hit counts), when comparing numbers before and after a change, or when a failure needs its neighbouring checks for context. Don't add it just to confirm a green run.
