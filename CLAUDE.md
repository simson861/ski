# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Pistengaudi: a 3D ski-resort building game (German UI, mobile-first PWA). Two halves:

- **Server:** PHP 8.4 in FrankenPHP, no third-party packages. Google login (OpenID Connect), SQLite, saves and Hall of Fame.
- **Game:** plain browser JavaScript with three.js (vendored, global `THREE`). There is no build step; the files under `public/` are served as they are.

Deploys happen automatically via GitHub Actions on every push to `main` (`.github/workflows/deploy.yml`).

Everything is written in German: UI text, code comments, commit messages and the changelog. Keep it that way.

## Change X → also change Y

Check this table before finishing a change. The details are in the sections below. "Caught by" says which check fails when the second half is forgotten; "–" means nothing catches it.

| When you … | … also | Caught by |
|---|---|---|
| change anything the player can see | bump the version in all four places and add a `CHANGELOG` entry (see "Releasing a version") | – |
| add a JS file | `<script>` in `templates/app.html` (order matters) and `FILES` in `templates/sw.js` | `js-check` |
| add a persistent field to `G` | both `serialize` and `deserialize` (`world.js`), with a default for old saves; add it to `dropped` in `tools/sim-test.js` | `sim-test`, partly: old saves only via `dropped`; a field missing on both sides passes the round trip unnoticed |
| add a daily counter to `G.today` | `newToday()` (`world.js`); old `G.history` entries lack it, so readers need a default | – |
| change lifts, paths or buildings | `buildNav(G)`, usually `updatePathStatus` | – |
| change buildings or the village | `refreshLiftsNear()` (lift supports are recomputed, never saved) | – (`sim-test` checks the clearance itself, not that this was called) |
| add a building type | `BUILDINGS`, `BLEVELS`, `BDAYS` and `BUILD_H` (measured height per level; a missing entry silently counts as 12 m) in `data.js`; a case in `makeBuilding` and `levelExtras` (`models.js`); if needed `BSCALE`, `HUT_MUSIC` | – |
| add a lit material (Lambert/Standard) | `S3.patchSun(mat)`, after other `onBeforeCompile` patches | – (look at `tools/shots.js` images) |
| change the snow table (`G.snowTab`, `SNOW_N`, `SNOW_STEP`) | the shader copy `SNOW_TAB_GLSL` (terrain, panorama, trees, roofs) | – |
| add an event | `show` window in `EVENTS`, a case in `eventSpot`, visuals in `Show.venue`/`Show.course`, a text in `EVENT_TEASER` | – |
| emit a new `Bus` event from the simulation | a branch in `UI.onEvent` (the simulation never touches the DOM) | – |
| add a button to a sheet that only navigates | class `view-ok`, otherwise it is disabled in `viewing` mode | – |
| add a mode that takes over the screen (like `Photo`, `Ride`) | the `Photo.active`/`Ride.active` checks in `input.js`, `main.js` and `ui.js` | – |
| add a database table | a new migration (append-only) and the required-table list in `App::health()` | CI (migrations only) |
| add an external resource or inline code | a deliberate change to `Http::CSP` | `csp-test` |
| fix a simulation bug | a `sim-test` scenario that reproduces it | – |
| change balancing or anything that moves money | `tools/economy-sim.js` before and after, averaged over several seeds | – |
| change graphics | `tools/bench-run.js` old/new alternating, `tools/shots.js` before/after | – |
| add something that moves and casts a shadow while the camera stands still far out (`cam.dist` ≥ 700) | a condition in `S3.shadowTick` (otherwise its shadow only follows every fourth frame) | – |
| add work that runs in time slices over several frames (like `syncCuts`) | make sure every slice advances (resume where the last one stopped), otherwise it runs forever | `bench-run` (`cutsDone`, cuts only) |
| change or add a carrier, figure, rescue vehicle or station model | `node tools/model-check.js` (loose parts, triangle `LIMITS`) | CI (`model-check`) |
| add a goal | `GOALS` in `data.js` with `ch`, `prog`, `tip`, `go` (exactly 5 per chapter, `chapterGoals`); money only via `claim` | `sim-test` (chapter order only) |
| add a medal | `MEDALS` with `steps`/`val`/`fmt`; a lifetime counter goes into `newStats()` (`world.js` keeps old saves via `newStats(o.stats)`) | – |
| unlock something by chapter | `ch` on the `BUILDINGS`/`PATHS` entry; texts come from `chapterUnlocks(n)` | – |
| add a skier state | skip it in the figure loop of `S3.updateDynamic` and draw it yourself (like `S3.drawAir`); a text in `UI.guestLive` | – |
| change how heights are read (`th`, `G.H`, `meshHeight`, `surfH`) | keep cliffs in mind: on maps with `M.cliffs` the grid is carved in front of the walls and `th`/`groundH` add `cliffAdd` back on the uphill side; anything reading `G.H` directly sees the carved grid (`S3.visH()` gives the visible one) | `sim-test` (cliff checks on donautal) |
| add a real landmark building to a map | `LANDMARKS` (map id, OSM position) and `LANDMARK_FOOT` in `data.js`, a case in `makeLandmark` (`models.js`); the ground under it is levelled on every load | – |
| add a building with a second endpoint (like the zip-line) | `bFoot` (both ends), `serialize`/`deserialize`, `refreshLiftsNear` for both ends | – |
| add a player action, or a reason an action is refused | `Track.ev`/`UI.deny` and `TRACK_TYPES` (`track.js`) plus `TYPES` in `src/Track.php` | `tests/run.php` (server side only) |
| add a field to a tracked event | its description in `TYPES` (`src/Track.php`, generates LIESMICH.md); otherwise the server drops it | – |

## Commands

```bash
# Database (SQLite in APP_DATA_DIR, default var/)
php bin/console migrate                 # apply migrations (no questions asked)
php bin/console status                  # show pending migrations
php bin/console track:forget <E-Mail|ID>   # delete a player's gameplay events and record the objection

# Local server; dev login without Google via the button on /login or GET /auth/dev
APP_ENV=development DEV_LOGIN_EMAIL=ich@example.de php -S localhost:8080 -t public tests/dev-router.php
#   add ADMIN_EMAILS=ich@example.de for the admin area

# Tests
php tests/run.php                       # all PHP tests (one plain script, no framework, no per-test filter)
node tools/touch-test.js                # touch gestures in the real game (Playwright/Chromium, starts its own PHP server)
node tools/camera-test.js               # mouse/keyboard camera (PG_URL=… to use a running server)
node tools/context-test.js              # lost WebGL context: restore, reload with resume, no reload loop, background
node tools/ipad-test.js                 # iPad user agent: detection, memory on game change, trees near camera only, crash → low-memory start
node tools/csp-test.js                  # clicks through the game and fails on any Content-Security-Policy violation
node tools/economy-sim.js [Saisons] [Seed]   # headless career bot, prints money/profit/tax per season
node tools/model-check.js [filter]      # every carrier/figure (mid, far, near), rescue vehicle and modern station: loose parts (gap > 2 cm), triangle LIMITS
node tools/track-report.js <unpacked ZIP folder> [--bot economy.txt] [--heute JJJJ-MM-TT]   # report from the admin "Auswertung" download (--beispiel <folder> writes sample data)
/?bench=1                               # in-browser rendering benchmark (results in window.BENCH)
node tools/bench-run.js --gpu --out tools/bench/vorher.json   # benchmark all four quality levels (visible Chromium, real GPU)
node tools/bench-run.js --compare vorher.json nachher.json    # exit 1 if anything got slower; run before/after every graphics change
node tools/shots.js --gpu --out /tmp/vorher [--t 660,1010] [--sommer]   # PNGs of fixed views (incl. towards the sun) for before/after visual comparison

# Map data of real resorts (generated, never edit public/data/maps/ by hand)
node tools/maps/build.js [region]       # behind a proxy: NODE_USE_ENV_PROXY=1
node tools/maps/build.js --felsen donautal   # only refresh the OSM cliffs (natural=cliff) of an existing map, everything else stays
OVERPASS_URL=https://overpass-api.de/api/interpreter node tools/maps/build.js --felsen …   # other Overpass server(s), comma-separated
```

CI (`deploy.yml`) runs:
- `php -l` on all PHP files
- migration checks
- `composer validate`/`install`
- `php tests/run.php`
- `node tools/js-check.js` (game JS, see below)
- `node tools/sim-test.js` (simulation regression tests, see below)
- `node tools/model-check.js` (3D models, exit 1 on loose parts or too many triangles)
- `node tools/economy-sim.js 2 1` as a smoke test (fails on exceptions or `NaN`)

`node tools/sim-test.js` (about 20 s, no dependencies) runs the headless simulation with seeded randomness on the demo resort, a resort whose only way home is a cabin lift (the stranded-guests bug from 2.30.0), the benchmark resort as a career and a real map with feeder lift. It checks: no rescued guests, everyone on foot heading home after closing, nobody standing still for an hour, finite money and day values, `serialize → deserialize → serialize` identical, old saves without newer fields still load and run, same seed gives same result. `SIM_DIR=…` tests game files from another folder (useful to confirm a test catches a deliberately reintroduced bug). When adding persistent fields, add them to the `dropped` list for the old-save check. Fix a simulation bug → add a scenario that reproduces it.

Check the game JS before every push: `node tools/js-check.js` (needs ESLint 9 and `globals`, e.g. `npm i -g eslint@9 globals` or `NODE_PATH`). It concatenates `public/js/*.js` in the `<script>` order of `templates/app.html` (all files share one global scope) and runs ESLint with `no-undef` and other bug-only rules, reporting original file and line. It also catches duplicate global declarations and files missing from `app.html` or from `FILES` in `templates/sw.js`. `templates/sw.js` and `tools/*.js` are checked separately. There is no lint config file in the repo; the rules live in the script.

## Releasing a version

Every user-visible change bumps the version **in all four places together**. Installed PWAs only update when `templates/sw.js` changes:

- `CACHE` in `templates/sw.js`
- `GAME_VERSION` in `public/js/main.js`
- every `?v=` in `templates/app.html`
- every `?v=` in `public/manifest.webmanifest`

Also add an entry at the top of `CHANGELOG` in `public/js/news.js`. It is shown in-game, so write it in player language.

New JS files must be added both as a `<script>` in `templates/app.html` and to `FILES` in `templates/sw.js`.

## Server architecture (`src/`, namespace `App`)

- **Routing:**
  - `public/index.php` calls `App::run()`, which routes pages (`/`, `/login`, `/auth/*`, `/impressum`, `/datenschutz`, `/health`, `/version`, `/sw.js`).
  - `/api/*` goes to `Api::handle()`.
  - `app.html` and `sw.js` live in `templates/` and are served through PHP (no-store headers, so Cloudflare never caches a stale service worker). `/version` parses the version from `templates/sw.js`.
- **Content-Security-Policy:** `Http::securityHeaders()` sends `Http::CSP` on every PHP response: `script-src 'self'` (no inline scripts, no inline event handler attributes, no `eval`/`new Function`), no external origins, `style-src` allows `'unsafe-inline'`, images also `data:`/`blob:`. Violations are POSTed to `/csp-report` and logged as `CSP-Verstoß: …`. New external resources or inline code need a deliberate CSP change. Unexpected exceptions (frame loop, `Bus` handlers via `Bus.onError`, `window` error/unhandledrejection) go through `Game.fail()`: the game keeps running and each message is POSTed once to `/js-report`, logged as `JS-Fehler <version> [where]: …`. Check those log lines first when players report a frozen game. In Playwright tools use `waitFor(page, fn, arg, opts)` from `tools/testlib.js`, never `page.waitForFunction` (its polling uses eval, which the CSP blocks).
- **CSRF:** Every non-GET API call must send the header `X-Pistengaudi: 1` and `Content-Type: application/json`. The client does this in `Cloud.api()`.
- **Concurrent writes (SQLite, WAL):** writers are serialized by SQLite itself; `Saves::store` takes the write lock with `BEGIN IMMEDIATE` and checks the slot revision inside that transaction, so devices never overwrite each other (stale `base` → 409, conflict dialog). Do expensive work (gzip, validation) before `BEGIN`. If the lock is held longer than `busy_timeout` (5 s), `App::run` turns the `PDOException` (`Db::busy()`) into `503 {error: busy}` with `Retry-After`; nothing was written, and `Cloud.retryLater()` uploads again with backoff (up to 60 s). Anything after a successful write in the same request must not fail on a busy database (see the Hall of Fame call in `Api`), otherwise the client resends with an old revision and sees a false conflict.
- **Config:** Only environment variables (`Config`), never a `.env` file. Important ones:
  - `APP_DATA_DIR`, `APP_URL`
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
  - `ALLOWED_EMAILS` / `ALLOWED_DOMAINS`
  - `ADMIN_EMAILS`
  - `SESSION_LIFETIME_DAYS`
  - `APP_ENV`, `DEV_LOGIN_EMAIL`

  The README table lists them all.
- **Auth:** `Auth::user()` returns the user array (`id, email, name, picture, nickname, admin`). For blocked users (`user_blocks`) it ends the session and sets `Auth::$blocked`.
- **Domain classes:**
  - `Saves`: 5 slots per user, revision-based conflict detection, history.
  - `Fame`: Hall of Fame and nicknames.
  - `Admin`: user list and blocking.
  - `Guestbook`: feedback entries of signed-in players (`GET/POST /api/guestbook`, last `SHOW` = 200, at most one entry per `WAIT_SECONDS` and `PER_DAY` per day); only admins may `DELETE /api/guestbook?id=…`. Entries of blocked users are hidden from others, like the Hall of Fame.
  - `Track`: opt-in gameplay event log, switched in the admin area (`GET/PUT /api/admin/track`). The game POSTs packets to `/api/track` (410 when off or after an objection, so the client stops). Stored in `APP_DATA_DIR/track/JJJJ-MM.jsonl` under a pseudonym (first 12 hex chars of HMAC-SHA256(user id, `track/salz`); the salt is never exported). Strict whitelist `Track::TYPES` (also generates LIESMICH.md); limits 16 KB/packet, 100 events, 50 MB/month, kept 6 months. `GET /api/admin/auswertung?monate=N` streams a ZIP (own minimal ZIP writer: the zip extension is not guaranteed in FrankenPHP) with events, save metrics and the guestbook, all pseudonymous. The client `public/js/track.js` listens on `Bus` plus one-line hooks; it must never throw, and the simulation never knows about it.
- **Migrations:**
  - `migrations/NNN_name.sql` are append-only. CI rejects modified or deleted migrations, `BEGIN`/`COMMIT`, and duplicate numbers.
  - The server runs `migrate` on deploy.
  - When adding a table, also add it to the required-table list in `App::health()`.
- **Tests:** `tests/run.php` defines one `check()` helper and works through sections in order against a temporary `APP_DATA_DIR`. New tests are appended before the `// aufräumen` block. `ROOT` is `App\ROOT` (a namespaced constant), so it is not available unqualified in the test script.

## Game architecture (`public/js/`)

- **Script order:** Classic `<script>` files, not modules. Every top-level `const`/`function` is a global shared across files, so the order in `templates/app.html` matters:

  util → data → maps → terrain → world → nav → sim → models → scene → show → sound → input → icons → ui → photo → ride → savefile → tutorial → news → cloud → track → bench → demo → admin → main

- **Game state `G`:** one plain object created by `newGame()` or `deserialize()` in `world.js`.
  - `world.js` also holds building without a grid (`plan*`/`build*`/`place*` functions; the build functions pay themselves), land purchase and `serialize`/`deserialize`.
  - Saves are JSON with explicit field lists. When adding persistent fields, extend both sides and keep old saves loading (missing field → sensible default).
- **Units:**
  - World coordinates are meters.
  - Time is game minutes: `DAY_START`, `LIFT_OPEN`, `LIFT_CLOSE` etc. in `data.js`.
  - Skiers are *groups*: each skier object stands for `G.plan.k` guests. Money and guest counts are multiplied by `k`, but building capacities (e.g. gastro `cap`) count objects.
- **Simulation (`sim.js`):**
  - `simStep()`/`step()` advance time and run guests, lifts and events.
  - `endDay()` books costs/income and pushes a `G.history` entry with a copy of `G.today`.
  - `endSeason()` handles season change, profit tax and wear.
  - Demand and pricing live in `computeDemand()`/`computePlan()`.
  - The simulation never touches the DOM. It emits events through `Bus.emit(type, data)`, and `UI.onEvent` reacts (toasts, season report, …).
  - Messages go through `msg(G, …)`.
- **Navigation (`nav.js`):** `buildNav(G)` builds the guest graph `G.nav`:
  - nodes are path points and lift tops
  - edges are along paths (`k:0`), junctions (`k:1`) and lifts (`k:2`)
  - `dist`/`distDown` give the distance to the valley with or without lifts
  - `downAt` marks where cabin/aerial lifts carry guests down
  - `skiDist`/`skiDistDown` are the same distances per ski skill, with too-hard pistes counted as detours (`homePenalty`); `l.topPref` (by ski skill) and `l.topPrefFoot` (hikers/bikers) rate what waits at a lift's top
  - `nearB` lists the gastro/playground/viewpoint buildings within `buildingReach(b)` (3 × (half the footprint + 45 m)) of a node; guests only enter a building when they pass such a node (`tryVisit`), they never walk off their route to one. `reachB` holds the buildings with at least one such node: gastro outside it does not count for seats, demand or fair price (`gastroReachable`), and the UI warns (placement hint via `spotOnRoute`, orange reach rings in `showRadii`, building sheet, gastro overview). `foodDist[mode]` is the distance to the nearest non-après gastro; from hunger 0.5 `decide()` weights options against detours from that way (not for 20 min after being turned away at a full hut). Where groups first reach Riesenhunger (hunger > 0.95) is counted per path/lift in `today.hungerAt` and shown in the gastro overview (`gastroInfo().hAt`). Après-ski: each group has `party` (0–1, `partyLust`); from `PARTY` (0.4) it quits earlier in the afternoon when a bar is reachable without lifts (`apresDown[mode]`, distance to the nearest après bar), sets `apresSeek`, follows that way home (`toBar` in `decide()`, only edges that get closer) and in the valley walks up to `VALLEY_BAR` m to a valley bar (`tryValleyBar`, also after a cabin ride down). Après bars in the valley count as reachable when a valley node is within `VALLEY_BAR` (`valleyBarOk`). Entry until `APRES_LAST`, closing time `APRES_END` (data.js). `finishSkier` books `today.apresWant/apresIn/apresFull/apresNone`; without a bar −4 mood and complaint `apres`. Shown by `UI.apresHtml()`.

  Rerun `buildNav` (and usually `updatePathStatus`) after any change to lifts, paths or buildings. Guest decisions live in `decide()` in `sim.js`.
- **Air state (`sim.js`):** `s.st = 'air'` with `s.air = {b, o, f, i, sp}` moves a group along a fixed path from a building to a landing point (zip-line, paraglider). `airPos(G, b, f, i)`/`airLen(G, b, i)` are headless; scene.js uses the same functions for the show pilots (`S3.drawAir`). Cached geometry lives in `b._air`, which `buildNav` resets; nothing is saved. `endAir` continues like the end of a cabin ride down. A removed or moved building lands the guest immediately.
  - Zip-line (`zip: true`): a building with its landing in saved `b.ex`/`b.ez` (`b.ey` is runtime; a zip-line without `ex` is dropped on load). Built with the two-point tool `UI.tool.kind === 'zip'` → `planZip`/`placeZip` (world.js, constants in `ZIP`). The rope is `zipRope`/`zipY`; `planLift` checks lift cables against zip ropes and vice versa. Throughput is `ZIP.rate` riders per minute and rope.
  - Paraglider launch (`fly: true`): `planFly` checks height above the valley, slope, free run-out and glide distance, and turns the ramp downhill; the landing is `flyLanding` (next to the nearest valley lift). Tandem capacity uses `FLY.pax`/`FLY.turn` and `def.pilots`.
  - Therme (`spa: true`): `damp` softens the weather factor in `computeDemand` (once, however many thermes); `r.spa` bathers are booked in `endDay` into `T.spa`; `tryValleySpa` sends cold or bad-weather guests in from the valley. Zip-line and paraglider income go to `T.zip`.
- **Mountain rescue (`sim.js`, „Pistenrettung“):** some falls (`INJURY`, per group × `k`; bikers in summer, rare hikers, freeriders via `s.injAt`) and everyone buried by an avalanche become missions in `G.resc` (not saved, reset in `startDay`; the victim has `s.st` `injured`/`buried` and `s.mis`). `updateRescue` dispatches the station with the shortest ETA and a free team (`bDef(b).teams`, `unit` akja/sled, `heli` from the Heliport; speeds and times in `RESC` in data.js), `moveRescue` runs the phases `lift` (akja only, invisible) → `out` → `work` → `back`; the victim is finished (`finishSkier`) at pickup. Without a free team for `RESC_TAL` minutes (avalanche 60) the „Talrettung“ takes the guest (mood, complaint `help`, a little reputation). Daily counters `today.injured/rescues/tal/helpWait/helpN`; `S3.drawRescue` draws the units, `UI.rescueHtml` the building sheet.
- **Touch and camera (`input.js`, `S3.retarget`):**
  - iOS sometimes swallows `pointerup`/`pointercancel`. `tSync()` compares the remembered fingers with `touches` of the touch events, `tReset()` drops them (also on blur, background, ride). Never assume a finger that went down also comes up.
  - Exact grabbing (`panTo`, point stays under the finger) only where the view hits the ground steeply enough (`GRAB_MIN`); otherwise `drag()` falls back to relative panning for the rest of the gesture. Two-finger pivot at most `PIVOT_FAR` × view distance away.
  - `retarget()` marches along the view ray to the first hit. If there is none nearby, the target floats in the air (`cam.hold`), and `updateCamera` must not pull it to the ground.
- **Drawing tools (`ui.js`):** `tool.ctrl` always keeps the order in which the player tapped. Only the plan knows the skiing direction (`plan.ctrl`, `plan.reversed`); anything that shows start/end or looks up positions along `plan.pts` must respect `plan.reversed`. Change points in place (`tool.added` holds references for undo). `onDragCancel()` restores the state from before the touch (`toolState`). For lifts `tool.last` is the station that the next tap moves.
- **Lift supports (`world.js`):** `liftSupports()` places the pylons so that cable and carriers keep `liftClear()` (carrier hang `CARRIER_HANG` plus air, with the real `cableSag`) above the terrain under both ropes and above roofs (`liftRoofs`: buildings by `BUILD_H`, village and town houses). It raises neighbouring pylons or inserts new ones (never on roofs or in water); stations get a ramp. Supports are not saved: they are recomputed on load and by `refreshLiftsNear()` after buildings or the village change, and the scene rebuilds a lift when its supports change. New or taller building models need their height in `BUILD_H`. Drag lifts and belts may not cross houses or water (`planLift`). `tools/sim-test.js` checks the clearance on the demo and on random lifts on Montafon. Note: timings measured inside the `vm` sandbox are many times slower than in the browser (global lookups), so time hot code natively.
- **Economy:** All balancing constants sit together in `data.js` (`LIFT_STAFF`, `GOODS`, `TAX`/`seasonTax`, `LAND_GROWTH`/`LAND_MAX`, `WEAR_*`, `VILLAGE_UPGRADES`, `BLEVELS`, `GASTRO_PEAK` in sim). Tune them with `tools/economy-sim.js`, not by guessing. Gastro capacity (`cap`, shown as „Tische“) counts guest groups; `GASTRO_PEAK` (0.14) is the share of the day's groups eating at the same time, measured with unlimited tables. Note: `economy-sim` is not deterministic (its `Math.random` seed is set after `rnd` was bound), so compare averages over several seeds, not single runs.
- **Goals, chapters, medals:** `GOALS` belong to 7 `CHAPTERS` (5 goals each); a finished chapter gives money, prestige (`CHAPTER_PRESTIGE`) and unlocks entries with a matching `ch` early (otherwise they still unlock at `from`). `checkGoals` only marks `G.goalsDone`; money and prestige are booked by `claim(G, c)` (kinds goal/chapter/medal/wish). `claimable(G)` is computed, never saved. Persistent: `goalsPaid`, `medals` (`k1..k7` = chapters, medal id → tier), `stats` (lifetime counters, `newStats`), `wish` (guest wish after repeated complaints). The board is menu tab `goals` (live sheet, `goalsHtml`/`goalsBind`). Live HTML must render its buttons disabled in `viewing` mode itself (`gBtn`), since `lockView` only runs on full renders. Season tasks start in year `TASK_YEAR` (half money before `LATE_YEAR`); `end: true` tasks get no mid-season feedback. Seals list their conditions as `parts`. The economy-sim bot claims everything after each day.
- **Late game (career from year `LATE_YEAR`):** season tasks (`TASKS`, `G.tasks`, settled in `settleTasks`), prestige and seals (`SEALS`, `G.prestige`, `G.seals`), rival resort (`G.rival`, factor `f.rival` in `computeDemand`), guest trends (`TRENDS`, `G.trend`, `trendM`) and climate warming (`G.warm`). Definitions are in `data.js`, the logic is `lateSeason()`/`ensureLate()` in `sim.js`, the display is `lateHtml()`/`lateReportHtml()` in `ui.js`. The ski alliance (`VERBUND`, `G.rival.link`, `verbundOn`) turns the rival factor into a bonus. None of it runs in sandbox mode.
- **Rendering:** `scene.js` (`S3`) is the three.js scene; `syncAll()` rebuilds objects after changes. Terrain relief (horizon occlusion and curvature, `reliefShade`) is baked into the base colour texture in `buildBaseColors()`, so it costs nothing per frame. Mountain and cloud shadows: `updateSunMask()` keeps shadow masks (one per `SUN_STEP` game minutes, swept from the height field in `sunJobRun`, the next one prepared in the background a few grid lines per frame) in the channels of one small texture; every lit material reads it via `patchSun(mat)` and scales only the direct sunlight. **Every new lit material (Lambert/Standard) must go through `patchSun`**, otherwise it glows inside mountain shadows; call it after other `onBeforeCompile` patches. The sun position comes from `sunAt(t)` only. Terrain shader costs: the triplanar rock noise (`tTri`) only runs on steep pixels within about 1.3 km (`tFarR`); beyond that rock comes from the noise texture with height banding, so keep early outs when changing it. The panorama gets `renderOrder = 1` (drawn after the terrain, which hides most of it). Near detail: the bump map is `detailTex(winter)`, an RGBA tile (r relief, g brightness, b flowers, a pebbles) that the terrain shader also reads for colour within ~300 m. Aerial perspective: `hazeShader` (called from `patchSun` and `patchTerrain`) weights the fog per vertex by height (valley haze, thinner up high) and tints it towards the sun (`hazeU`, set in `updateLighting`, clear weather only). The terrain shader reads its base noise from a texture rendered once per game (`buildNoiseTex`, same GLSL functions `TERR_NOISE`); the panorama still computes it per pixel. That texture's `b`/`a` channels hold the water mask of real maps (water / flowing, from `M.water` and `M.rivers`, `waterMaskTex`); the terrain shader turns those pixels into water (`WATER_GLSL`: waves, Fresnel sky reflection, sun glint; lakes freeze in winter, rivers stay open; faded out on steep slopes). The fantasy lake is a separate mesh with the same functions. Valley floor of real maps (`M.valley`, `Maps.prepare`): flat cells near the local minimum at town level or near towns/villages, plus, around every town/village/hamlet with a road and ≥ 8 buildings, gentle terrain at about the place's height within 120 m of buildings or roads (450 m / 300 m radius; buildings and roads rasterised to the height grid, keep it cheap: it runs on every map load), so higher places like Alpe Rauz have room for car parks; places without a road (Idalpe, Maisäße) get none. Water rules (real maps, `maps.js`/`terrain.js`): `M.lakes` = OSM water areas, `M.flow` = river lines ≥ 6 m (1 = valley river: passes within 450 m of a town, 2 = possible mountain stream). `mountainStream(x, z)` (flow 2, no lake, `Maps.streamUp`: outside the valley floor and > 60 m above the town) does not block paths; `waterBlocksPath()` is the path check (lakes and valley rivers block); `inLake()` still means any water (buildings, lift stations, trees). Rendering uses the same split (`riverParts`): mountain streams are snow-covered in winter. `tools/sim-test.js` checks this on Montafon. Noise hashes must use integer maths (`tHash` with `uvec2`): float hashes like `fract(p * 123.34)` give seams on some GPUs because compilers reorder the arithmetic. For performance comparisons always re-measure the old version right before (ideally alternating old/new): baselines from earlier in the day are unreliable, visible from `sim` changing too. Trees: `makeTree(kind, winter)` in `models.js` (0 spruce, 1 Swiss pine, 2 larch, bare in winter; 3 broadleaf, bare in winter: mixed forest below `leafAlt()` from `LEAF_ALT` in data.js, chosen in `kindOf` when drawing, never saved; `TREE_KINDS` is the count everywhere) builds geometry with per-vertex crown shading and an `aSnow` attribute; `matTreeV` turns that white via `uTreeSnow` and sways the tops (`TREE_WIND`, `uWindA` from `G.wind`). Far trees are cross impostors rendered from those models at runtime (`treeImpostor`: colour atlas plus snow mask, one 128×256 slot per kind, `aKind` per instance). Rocks keep the plain `matTree`; they are split into regions (`ROCK_REGION`) and hidden far away (`updateRockLod`), piste markers likewise (`updatePoleLod`). Near the camera `treeMake.comp` also adds dwarf pines around the tree line and boulders on scree (`smallAt`, `screeField`), drawing only. The forest carpet colour `uForestCol` is the impostor atlas mean weighted by kind; the forest density texture (`forestTex`) is 512² (1024² on big maps), one channel. Snow cover follows the simulation (`updateSnowState` → `snowU`/`treeSnowU`): winter terrain pixels that are snow in the base texture (bright and bluish) turn into bare ground (`SNOW_GLSL`) where `G.snowBase` (scaled by altitude like `snowAt`, by sun-facing slope and noise) is thin; snow age and wetness grey it; tree snow scales with weather and the snow depth at the tree's height; in summer residual snow lies above `uSnowLine` (rises over the summer). The noise texture's `g` channel is two rotated octaves (no blocky value-noise edges). Freeride tracks survive the daily `buildNav` in `startDay` unless there is new snow. Natural snow by altitude lives in `G.snowTab` (sim.js, `SNOW_N` steps of `SNOW_STEP` m, persisted): each winter day it settles, melts by degree-days with a lapse rate from the town altitude (`meltRef()`), and gets new snow scaled by `snowAlt`; `snowDepth(G, y)` reads it and `snowAt` adds cannon snow. `G.snowBase` stays the reference sum at 1000 m without melt. The shaders get the same table as a uniform array (`SNOW_TAB_GLSL`: terrain, trees, roofs). `models.js` builds procedural low-poly meshes; there are no image assets apart from icons. Music: MP3s in `public/audio/` (80 kbps stereo, loaded on demand as blobs, own service-worker cache `pistengaudi-audio`), driven by `Music` in `sound.js` (hut music by camera distance, occasional background tracks, title track on the start screen); everything else is procedural WebAudio.
- **Events (`EVENTS` in `data.js`, `show.js`):** `scheduleEvent` books an event for the next day (`G.nextEvent`, for `konzert` with a `star` index into `STARS`), `startDay` makes it `G.activeEvent` (not persisted). An event without `season` runs in both seasons; cooldowns are stored per season (`eventCoolKey`), because days restart at 0 each season. Each event has a `show` window in game minutes: `eventShowOn(G)` says whether it is running, `eventSpot(G, id)` (sim.js, headless) picks the place (a path for races and the torch run, the flattest free spot next to a building otherwise) and the direction the audience looks. `Show` (`show.js`) is purely visual and stateless: `Show.update` (from `S3.frame`) builds stage, gates, arches etc. while the window is open and drops them afterwards; people (crowd, racers, band) are drawn every frame through `S3.putFig` in `Show.figs` (called from `updateDynamic`), fixed parts use `S3.matBody`/`S3.matFigJ`, so no new lit materials. At the start of the window sim emits `eventShow`; `UI.eventPrompt` asks whether to watch (modal, the sim pauses meanwhile; toast instead while skipping, riding, photo or another dialog), `UI.watchEvent` → `Show.watch` flies the camera to a bird's-eye view and sets speed 1 until the show ends (`UI.showOver`). `Show.cur.music` (track names, first existing one plays; missing MP3s are skipped) overrides hut music near the event in `Music.update`. New event → add `show`, a case in `eventSpot`, visuals in `Show.venue`/`Show.course`, a text in `EVENT_TEASER`.
- **Cliffs (all real maps; `cliffs: false` in `regions.js` switches them off, `cliffMax` caps the wall height (default 85 m: Sellaronda 220, Feldberg 40), `rockTint` brightens the rock):** `M.cliffs` are OSM `natural=cliff` lines (joined, simplified, oriented so the valley side is on the right, checked against the terrain). `Maps.cliffPrep` keeps the original grid in `M.Hnat` and carves `M.H` in front of each wall: wall height `W` (0.6 × the drop to the foot of the smoothed slope, at most 85 m, faded at the ends), below it a steep scree down to the natural foot, plus the uphill corners of the grid cells the line passes through. `M.cl.D` holds the carved metres per grid point. `th`/`th0` add them back on the uphill side (`cliffAdd`, side test `Maps.cliffSide` only in cells a wall passes through), so heights jump at the line for simulation and graphics alike. The tree list is generated on the uncarved terrain (felled trees are saved by index); trees right in front of a wall are cut. `meshHeight` is bilinear near cliffs (bicubic would ring). `S3.buildCliffs` draws the uphill plateau (rows parallel to the edge over the carved mesh) and the wall itself (banks and ribs) with the terrain material, bundled per terrain tile; `groundH` adds `cliffAdd`; sun mask and relief shading use `S3.visH()`. `M.rockTint` (from `regions.js`) brightens the rock colour (light limestone). On coarser grids (Sellaronda ≈ 100 m cells) all distances scale with `M.cl.kc` = cell / 50 m. `buildCliffs` bundles walls into 16 × 16 areas, each a `THREE.LOD` with a fine mesh and from 1200 × kc m a coarse one (every third column, every second wall row); wall rows per line depend on its highest wall. The tree list stays bit-identical to the map without cliffs (`thNat` in terrain.js uses the pre-carve grid values); check it by generating trees with and without `M.cliffs` and comparing.
- **Graphics memory (iPad):**
  - `S3.isMobile()` also recognises iPads, which report as „Macintosh“ (via `maxTouchPoints`).
  - iOS limits the memory of all canvases of a page: set canvases that are no longer needed to size 0 (`freeCanvas`), and take objects out of the scene with `S3.drop(obj)` (disposes geometries and instance buffers), not with `root.remove()`.
  - 3D trees and companion trees only exist for chunks near the camera (`treeMake`, created and freed in `updateTreeLod`); `ch.nears`/`ch.comps` may be `null`.
  - Far terrain tiles of the fine mesh („Hoch“/„Ultra“) switch to a coarser shared index from `Q.coarse` metres (`coarseIndex`, `updateTerrainLod`; border cells keep every vertex, so no cracks); tiles touching cliffs stay fine, photo mode and the self-ride always fine.
  - Driver-made mipmaps of sRGB textures are wrong on some iOS devices: the terrain texture has no colour space (the terrain shader decodes sRGB itself), small canvas textures go through `canvasMips()`.
  - Flattening under buildings (`applyLevel` in terrain.js): every grid point whose cells touch the footprint is levelled (`cellTouchesRect`), otherwise terrain triangles (or the bicubic finer mesh of „Hoch/Ultra“, `meshHeight`, which also adds ±0.6 m detail noise) cut through flat facilities like car parks; `meshHeight` keeps cells with four equal corners exactly flat. Buildings placed since 2.55.2 have `op.cut` (saved as 8th value of the level entry): their levelling only lowers the coarse grid, never raises it, and `buildingGround(G, b)` (the level's `h`) is the building height. The visible plateau, the uphill cut (stone wall at the building, then a steep slope up to the natural terrain) and the downhill fill are a fine overlay mesh drawn with the terrain material (`S3.cutFor`/`cutMesh`, `syncCuts`, cached per building, built in time slices of ~6 ms via `cutPending`). Natural terrain comes from `G.H0` (copy before any levelling, `th0`, and `surfH0` computed exactly like the rendered mesh so the overlay meets it seamlessly). Towards paths and lift stations the cut fades out over an arc of 10 m + 2× its height and the fill only gets steeper; houses fade it locally. Trees where the ground was lowered are cut when the building is placed. Older buildings keep their old plateau (no overlay).
  - `Game.watchCrash()` leaves a mark in localStorage while the game is visible. If it is still there at start (crash) or the context was lost while playing, `S3.lowMem` starts with „Niedrig“ for `LOWMEM_DAYS` days; choosing a level by hand clears it.
- **Model detail (`models.js`, `scene.js`):** `GB.round` (keeps smooth normals), `GB.tube(pts, r, color, seg)` (pipe with joint spheres), `GB.rbox` (bevelled box), `GB.lathe(profile, seg, color, m)`; `GB.arc` takes an optional matrix. Parts that must touch need real overlap; `model-check` enforces it. Materials in `patchBuildings`: `MT.GLAS` (mullions, Fresnel sky, specular), `MT.LACK` (gloss), `MT.POLSTER` (stitched padding). Building models may return `glass` (transparent `matGlassSt`, renderOrder 4, full LOD only).
  - Near tier: `QUAL.close` (0/70/130/200 m) is the range of `makeCarrierNear`/`makeFigureNear`; built on first use, never on „Niedrig“, everywhere in photo/ride mode. `FIG_LOD = { near, mid }` picks the tier per figure in `putFig`, falling back to a coarser tier when full. Figure geometry is merged with `figMerge` (`aTint` = 1 on jacket parts); `matFig` applies the instance colour only there. `matFigJ` remains for the event crowd and paraglider canopies. Near ropes are a lit hex tube (`ropeNear`, toggled in `updateLiftLod`). Zoom goes down to 25 m (`zoomMin`, photo 12 m).
  - Snow bank (winter only, purely visual): the ribbon of pistes and toboggan runs that run across the slope stays on the terrain at the uphill edge and is raised towards the valley side to at most `S3.BANK.keep` (8 %) cross slope (`BANK.max` 3 m), with a snow embankment below. `groundH` is terrain plus bridges (base of the ribbon), `walkH` adds bank and embankment via the grid `bankGrid`; piste markers, groomers, figure tilt and event courses (`show.js`) stand on `walkH`. It fades out at piste ends, junctions, lift stations, buildings, village houses, bridges and galleries. `G.H` and the simulation never see the bank. Use `walkH` (not `th`) for anything standing on pistes; it runs per figure and frame, so keep it allocation-free. A ribbon's `sig` includes nearby obstacles and ribbons (`bankSig`), so only affected ribbons rebuild.
  - Lift colour and station style are area-wide: `G.liftColor`/`G.liftStyle` (persisted; `null`/0 = per-type default), read through `liftCol(G, l)`, set in the „Aussehen der Bahnen“ card of the lifts tab. Modern stations come from `makeTerminal(type, top, color, style, through)` with `STATION_STYLES`.
  - The 3S station is `makeStation3S` (wood box on a concrete plinth, tinted glass barrel `glass`, funitel keeps the old hall). In the game the rope arrives from above at both stations (about +5 m at 15 m from the wheel), so the canopy rises towards the line and nothing crosses the lanes (`z = ±tr`, the half circle behind the wheel) below `ys − 0.6`.
  - Landmarks (real maps): `genVillage` turns the OSM house at a `LANDMARKS` position into decor kind `mark` (drawn by `buildTown` with `makeLandmark(d.mark)`, origin at the OSM centre, x along its long axis) and the OSM houses within `r` into kind `teil` (annexes: still obstacles, never drawn). The yard (`LANDMARK_FOOT`) is levelled as a decor level, so it is not saved. So far: the ski hut and garage at the Antoni lift in Fridingen (`donautal`, `fridingen`).
- **UI (`ui.js`):**
  - HUD, build tray (`openCat`), tools and hint bar.
  - Info/menu sheet: `openSheet` → `refreshSheet`. Sheets with `live: true` re-render their `.live` part about every 700 ms.
  - Menu tabs (`MENU_TABS`): lists like `pistenTab`, `liftsHtml` and `buildingsTab` (own buildings with location, level, „📍 Zeigen“ via `S3.focus` + `selectObj`, upgrade via `upgradeDlg`; snow cannons and floodlights as one row each that cycles). Show the building type next to level names (`bName` alone hides it).
  - Modal dialogs: `UI.ask`, `UI.confirmDlg`. Never use native `alert`/`confirm`/`prompt`.
- **Modes on `Game` (`main.js`):**
  - `demo`: the fully built start-screen resort from `demo.js`. The clock is frozen at 11:30 and events are suppressed.
  - `viewing`: read-only view of another player's resort (Hall of Fame) or of any save (admin). In this mode nothing is saved, and `UI.lockView()` disables all buttons and inputs in sheets except those with class `view-ok` and those inside `.tabs`. New purely navigational buttons need `view-ok`.
  - `Bench.on`: the benchmark from `?bench=1`.
  - `ctxLost`: the WebGL context is gone (`setupContextLoss`). The frame loop draws nothing and the clock stops. If the browser restores the context, three.js re-uploads everything by itself. If not within `CTX_WAIT` ms while visible, the game saves and reloads; `sessionStorage` `pg-resume` reopens the same slot and camera (`resume()`). A second loss within 60 s shows a „Neu laden“ button instead of reloading again.
- **Power use (phones get warm, battery):** every drawn frame costs energy, so the frame loop draws no more than needed.
  - `Game.fpsCap(now)` limits the frame rate by skipping `requestAnimationFrame` callbacks: phones and tablets at most 60 (many screens run at 120 Hz), the start screen 30, desktop unlimited. „Akku sparen“ (`Game.saver`, menu under „Grafikqualität“, `Store` key `gipfelglueck-saver`) draws 30 while nobody moves the camera (`lastInput`, `camWatch`), never during the self-ride. Auto quality and `Track.frame` do not measure while the 30 cap is active.
  - Idle (`isIdle`): paused, camera still, no particles or precipitation → two frames per second.
  - `S3.shadowTick()` decides when the shadow map is redrawn (`shadowMap.autoUpdate` is off, except in the benchmark): every frame while the camera moves, close up (`cam.dist` < 700, figures cast shadows), in photo mode, on the self-ride, at speed 4× and 8× and when the sun jumps; otherwise every fourth frame (every second at speed 2× or while a shadow-map texel is smaller than 1 m, i.e. on „Hoch“/„Ultra“).
  - `S3.syncCuts()` builds the cut meshes in slices of ~6 ms and resumes at `cutAt`. Until 3.0.0 every slice started at the first building, so from about 80 buildings (far fewer on a phone) checking the finished ones used up the whole slice: the rest was never built and the slice ran in every frame forever.
  - `UI.updateHud`/`updateLabels` only write texts, classes and positions that changed (every write invalidates layout, and the HUD height is read right after).
  - `Sound.rest()` suspends the `AudioContext` while sound is off or the page is hidden.
  - Measure with the main-thread share (CDP `Performance.getMetrics`, `TaskDuration`) and `tools/bench-run.js`, old and new alternating. Replacing three.js' per-frame `updateMatrixWorld` by a change-tracking walk was tried and brought nothing: the time is the memory walk over the objects, not the arithmetic.
- **Self-ride (`ride.js`, „Selbst fahren“):** the player skis a piste (in summer: bikes a trail) in a chase view, started from the path sheet (`Ride.can(p)` → `Ride.start(p)`, also allowed in `viewing` mode). It is its own state next to the simulation, like photo mode: nothing is saved, and guests keep moving at speed 1 (`G.speed` is restored in `Ride.stop()`).
  - The ride runs in real seconds, not game minutes: `Ride.tick(dt)` is called from the frame loop in `main.js`. All tuning constants are in `RIDE` (`RIDE.time` is a 2× time lapse; the shown speed is scaled by `RIDE.show`).
  - While `Ride.active`, `Input` forwards keys and pointers to `Ride.key`/`pdown`/`pmove`/`pup` and does nothing else. Steering by tilting the device is optional (`Ride.tilt`, remembered in `Store`).
  - Camera: `Ride.reset` sets `S3.ride`, and `updateCamera` then leaves the camera to `Ride.camera()`. `S3.photo` is switched on for the near detail level of all models. `Ride.stop()` restores camera, field of view and speed.
  - At a lift's lower station the player can ride up (`liftAt` → `board` → `liftStep` → `unboard`).
- **Persistence:**
  - `Slots` (`savefile.js`) stores up to 5 saves in localStorage via the guarded `Store`.
  - `Cloud` (`cloud.js`) syncs each slot with the server (revisions, conflicts, deletions), handles the nickname prompt and redirects to `/login` (`?gesperrt=1` when blocked).
- **Headless simulation:** `util, data, maps, terrain, world, nav, sim` (plus `demo`) have no DOM dependency. Concatenate them and run them in a Node `vm` context with `btoa`/`atob`; `tools/economy-sim.js` shows how. Note: `rnd` is bound to `Math.random` at load time.
