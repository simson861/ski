# AGENTS.md

Pistengaudi: 3D ski-resort builder. PHP 8.4 server (no packages) + plain browser JS with vendored three.js (global `THREE`), no build step. **Read `CLAUDE.md` before non-trivial work** – it holds the architecture (script order, game state `G`, sim/nav/rendering internals). This file lists the traps.

## Run locally
- `php bin/console migrate` (SQLite in `APP_DATA_DIR`, default `var/`), then `APP_ENV=development DEV_LOGIN_EMAIL=ich@example.de php -S localhost:8080 -t public tests/dev-router.php`; log in without Google via `/auth/dev`. Add `ADMIN_EMAILS=ich@example.de` for the admin area.
- Config comes only from environment variables (no `.env`). Every non-GET `/api/*` call needs headers `X-Pistengaudi: 1` and `Content-Type: application/json`.

## Rules that are easy to miss
- Everything user-facing, code comments, commit messages and `CHANGELOG` (`public/js/news.js`) are **German**.
- Every user-visible change bumps the version in **four places together**: `CACHE` in `templates/sw.js`, `GAME_VERSION` in `public/js/main.js`, every `?v=` in `templates/app.html` and `public/manifest.webmanifest` (sed over all four), plus a new `CHANGELOG` entry in player language. Without the `sw.js` change installed PWAs never update.
- New JS file → add `<script>` in `templates/app.html` (order matters, shared global scope) **and** to `FILES` in `templates/sw.js`.
- Push straight to `main` is the owner's chosen workflow; every push deploys (`.github/workflows/deploy.yml`). The HTTPS token cannot change workflow files – push via `git push git@github.com:simson861/ski.git main`.
- Migrations in `migrations/` are append-only (CI rejects edits, `BEGIN/COMMIT`, duplicate numbers); new tables also go into `App::health()`.
- Strict CSP (`Http::CSP`): no inline scripts, no `onclick="…"` attributes, no `eval`, no external origins. Inline styles are allowed.
- Never use native `alert/confirm/prompt`; use `UI.ask` / `UI.confirmDlg`.

## Verify before pushing (CI runs the first three)
- `NODE_PATH=<dir with eslint@9 + globals> node tools/js-check.js` – concatenated lint of all game JS (catches `no-undef`, duplicate globals, files missing from `app.html`/`sw.js`). No lint config file exists; rules live in the script.
- `php tests/run.php` (one script, no filter; append new checks before `// aufräumen`).
- `node tools/sim-test.js` (~30 s, headless sim on several resorts incl. Montafon water rules; independent parts run in worker threads). New persistent save fields → add to its `dropped` list; fixed sim bug → add a scenario that reproduces it. `SIM_DIR=…` runs it against a modified copy (use to prove a test catches a reverted fix).
- Browser tools need Playwright (here only in the npx cache: `NODE_PATH=$HOME/.npm/_npx/*/node_modules`): `touch-test.js`, `context-test.js`, `csp-test.js`, `camera-test.js`, `ipad-test.js`, `cloud-test.js`, `track-test.js`. Set `PG_GPU=1` (visible Chromium on the real graphics card): each takes under 75 s and they can run at the same time. Known: under software WebGL the motion checks of camera-test ("W 1 s halten: gleichmäßig") and touch-test ("Wischen: Schwung mit Abbremsen") fail even on clean `main`.
- In Playwright tools use `waitFor(page, fn, arg, opts)` from `tools/testlib.js`, never `page.waitForFunction` (its polling uses eval → blocked by the CSP).

## Graphics / performance work
- Every new lit material (Lambert/Standard) must go through `S3.patchSun(mat)` (after other `onBeforeCompile` patches) or it glows inside mountain shadows.
- GLSL noise hashes must be integer-based (`tHash` with `uvec2`); `fract(p*123.34)` hashes produce seams on some GPUs.
- Shared noise texture `tnRT` channels are taken: r fbm, g rotated two-octave noise, b water, a flowing water. Prefer reading it over per-pixel noise (per-pixel noise in the terrain shader cost 15–25 % GPU once).
- Measure with `node tools/bench-run.js --gpu …` (real GPU; under WSL it forces Mesa d3d12, warns if software). Compare old vs new **alternating in the same session** (swap files, run alt/neu/alt/neu); baselines from earlier are unreliable (check that `sim` ms also moved). `/?bench=1&ab=2` compares shader variants on phones. `tools/bench/` is gitignored.
- `node tools/shots.js --gpu --out DIR [--t 660,1010] [--sommer] [--map montafon]` renders fixed views (incl. towards the sun, lake, river) for before/after visual checks – look at the images, many shader bugs only show there.
- Snow, water, trees and sim snow state are coupled (`G.snowTab` ↔ `SNOW_TAB_GLSL` uniforms); see `CLAUDE.md` Rendering section before touching any of them.
- Economy-affecting sim changes: compare `node tools/economy-sim.js 6 <seed>` for seeds 1–3 before/after.
