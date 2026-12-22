# Fortress Run: assessment of the codebase against the design (Stages 1 and 2)

Status: assessment only. Nothing is implemented yet. Written 2026-11-29 against build `1.2.6.66` (composer version 7).
Design source: *Feuervogel: Fortress Run, game vision, design plan, architecture and AI development guidelines* (November 2026), section 18.13.

This file separates three things:

- **Fact**: found in the code, with a place to look it up.
- **Proposal**: a recommendation that still needs the owner's OK.
- **Open**: a design question that this file does not decide.

---

## 1. The current architecture (facts)

### 1.1 Shape

- Everything runs in `index.html`, which is 22,920 lines. CLAUDE.md says about 19,900 lines, which is stale.
- The page has markup and CSS, then three scripts stored as text and run by a loader:
  - the settlement generator `tools/citygen.js` (embedded copy);
  - the Daily Sortie composer `tools/sortie-compose.js` (embedded copy);
  - the game script, which is one function.
- There is no build step, no modules and no dependencies.
- State lives in a few global objects, grouped by lifetime:
  - `run` holds one playthrough. `createRun()` builds it.
  - `world` holds the level being flown.
  - `app` holds screens and flow. `app.state` is `title`, `play` or `over`.
  - `feel` holds screen effects.
  - `player` and `p2` are their own objects.
- `frameLoop` runs `update()` at a fixed 60 steps per second and `render()` once per frame. The canvas is 224 px wide and CSS scales it up.
- Enemy types live in the entity table `ENT[type]` (`update`, `draw`, `onKill`). Bosses live in `BOSS`, `BOSSDEF` and `BOSSMOVE`. Encounters are data in `ENC`: events, lengths, holds, and a bullet budget per difficulty.

### 1.2 The modes as the code has them

The design lists four modes. The code has more, and none of them has a mode id. Each mode is inferred from flags:

| Mode in code | Started by | Identified by | Ends at | Design name |
|---|---|---|---|---|
| **Campaign** (START), ranked | `startEnigma(1, true)` | `run.sortie` set, `run.ranked` | `endEnigmaLevel` chains levels 1 to 6 and a second loop, then the ending | **Enigma Run** |
| Practice | `startEnigma(n, false)` | `run.sortie`, not ranked | same path | (part of Enigma Run) |
| **Daily Sortie** | Settings > Daily: `startDaily` → `startComposed(C)` | `run.sortie.daily`, `run.sortie.compose` | `endEnigmaLevel` first branch: title, then rating | **Daily Sortie** |
| **Retro Run** | Credits > Retro: `startRetro()` | `run.retro`, `RETRO.on` | the old stage flow (`finishResults` non-sortie branch) | **Retro Run** |
| Endless | `startEndless` (hidden: `SHOW_ENDLESS = false`) | `run.endless` | `gameOver`, then `saveEndless` | not in the design |
| Tutorial | `startTutorial` | `app.tut` | starts the Campaign | not in the design |
| Two players | Settings `p2`, PC only | `p2`, `run.twoP` | the underlying mode | not in the design |
| Generative | dead (`settings.mode` forced to `'camp'`) | `settings.mode === 'gen'` | none | none |

How often the game branches on these flags (`rg -o`):

| Flag | Occurrences |
|---|---|
| `run.sortie` | 472 |
| `.daily` | 42 (35 on `sortie.daily`) |
| `RETRO.on` | 29 |
| `rookieRun()` | 23 |
| `run.endless` | 22 |
| `run.ranked` | 19 |
| `run.retro` | 11 |

Where these flags meet:

- `run.sortie` decides a large part of the terrain, director, boss and weather code.
- Every mode runs through `startAt` → `newGame`.
- `restartStage`, `endEnigmaLevel`, `resumeRun` and `offerResume` dispatch on the flags in a fixed order: daily, then sortie, then retro, then endless.

### 1.3 The sortie pipeline (the main asset for Fortress Run)

- **`buildSortie(level, seed, C)`** turns a level, or a composed sortie `C`, into plain data in `run.sortie`.
  - It holds the segments, the plan from CityGen, `encPlan` (encounters at chunk positions), the boss and its variant, the Shadow Wing's place, the weather and the arena.
  - It uses a pure hash only (`sortieHash`) and never `Math.random`.
- **`SortieCompose.composeSortie(kitId, seed, sub, flavour, twist, dials, tod, sea)`** is pure, deterministic and has no DOM. It is tested in Node.
  - It builds a segment list from a kit's grammar. The kits are desert, forest, winter, city and temperate, each with its own templates, heat, encounters and boss pool.
  - It also gives the encounter plan, the boss, the twist (night, fog, swarm, elite and others), the ground dials and the time of day.
  - The Daily Sortie proved that a composed level can borrow a Campaign level's boss, art, music and timetable without changing that level. The rules are in ARCHITECTURE.md:
    - nothing in `sortiePlanComposed` tests the kit or the level;
    - per-kit behaviour reads `C.game` and `C.boss`.
- **`sortieRef` / `sortieOf`** save a sortie as a small reference and rebuild it on resume. The rule is: rebuild through `sortieOf`, never `buildSortie` directly.
- **CityGen** builds plans from presets. There are 44 presets, including `river`, `rivers`, `desertJunction`, `portWinter`, `desertAirbase` and `industrial`. A plan is a 224-px-wide grid of kinds (`K`, `B`) plus feature lists (rails, `rivers2`, lakes, bridges).
- Encounter ids the kits already use (29):
  - fortstrike, reefpatrol, flaklane, junctionrun, viaductstrike;
  - dockraid, dunesweep, dunebattery, oasisambush, burningfield;
  - fuelconvoy, cliffbattery, ridgesweep, ridgeflak, stationraid;
  - iceraid, iceroad, whiteoutraid, snowbattery, harbourraid;
  - cityflak, bridgestrike, worksstrike, stationrun, yardbreakout;
  - firstcontact, anvil, formations.
- **Valley convoy** (`VC`, `cvRoad`): river craft and a road column move up a generated river. This is the design's §9.6 example, already flying. It is tied to level 4's first-loop plan (`plan.rivers2`).

### 1.4 Determinism

Three rules keep play reproducible:

- Sim randomness goes through seeded streams. Inside `update()`, `Math.random` is a per-run stream, and in the Campaign each enemy has its own stream.
- In the Campaign the timetable never reads the player.
- Visual-only code is wrapped in `fx()`.

`tests/fixed-seed.mjs` and `tests/replay.mjs` guard these rules.

### 1.5 Persistence

- All saved data goes through `KEY` and `store`, which tolerate blocked storage and bad JSON.
- **Only the Daily Sortie keeps mode-specific data**: `KEY.rated`, its ratings.
- The Campaign shares `hi`, `loops`, `arts`, `achv` and `local`.
- **Resume**: `KEY.resume` holds a record plus an exact snapshot (`takeSnapshot`, `snapApply`). The record names its mode by flags.
  - `resumeRun` rebuilds a sortie only when its `level` is 1 to `ENIGMA_N`, through `sortieOf`.
  - The snapshot copies `run.*` generically. New sortie fields must go in `SNAP_SORTIE`.
- There is no global schema version. The settings record is merged over its defaults.
- (Corrected 2026-11-29: an earlier draft reported `KEY.chainBest` as missing. It is in `KEY`, past column 400 of a long line that the check had cut off.)

### 1.6 Screens and input

- **Canvas** draws the title, the ship picker, results, congratulations, the ending, game over and the tutorial.
  - The title's buttons are hand-written constants plus hit tests.
  - Keyboard and pad focus `order` arrays are duplicated in two places (`padTitle` and the keydown handler).
- **DOM dialogs** handle the difficulty panel `#diffAsk`, Settings, the Daily picker `#dPick`, the rating, the pause menu and the leaderboard. They get keyboard and pad support through `padMenus` and the modal key handling.
- **No hub or map screen exists**, and nothing sits between levels: `endEnigmaLevel` starts the next level directly.

### 1.7 Difficulty

- **Rookie, Veteran and Ace already exist** as the global action difficulty `settings.diff` (0, 1, 2). It drives:
  - the `DIFF` table (bullet speed, hit points, rings, continues, Novas);
  - `rankFor` (loop rank);
  - Rookie's extra easing for the Campaign (`RK`, `rookieRun()`);
  - the per-difficulty encounter budgets.
- Gameplay reads `settings.diff` **directly, in 49 places**. Picking a difficulty saves it. Resuming a run overwrites it (`settings.diff = r.diff`).

### 1.8 Tests and CI (checked on this machine)

- **CI** (`.github/workflows/smoke.yml`) runs:
  - the unit tests (Worker);
  - `citygen` and `compose` in four shards each;
  - a browser matrix: smoke + terrain warning, layout, Enigma (`enigma.mjs` + `fixed-seed.mjs`), Daily (`daily.mjs`), jitter, Retro (`retro.mjs`);
  - perf, as a warning only.
- The `golden.json` replay comparison is switched off in CI until it is re-baselined.
- **There is no golden baseline for the Enigma Run.**
- **Here:**
  - `node --test tests/` fails on Node 22 because a directory argument is not expanded. `node --test tests/*.test.mjs` passes 23 of 23.
  - Browser tests need Playwright linked into `node_modules/`, which git ignores, because ESM imports do not see the global install.
  - The baseline run of the protected modes is in section 7.

---

## 2. Requirement mapping (Horizon 1)

Key: **R** reuse directly · **E** extend safely · **N** new Fortress Run system · **D** defer to a later horizon · **I** investigate first.

| Requirement (design §) | Status | What exists / what is needed |
|---|---|---|
| Mode isolation (3.1) | **N + E** | No mode id exists. A new discriminator next to `S.daily` (for example `S.fortress`) is needed. `rookieRun()`, `restartStage`, `endEnigmaLevel`, resume and the banners need **additive** branches. Section 4 lists the risks. |
| Fortress Run's own state (3.3) | **N** | A new store key, for example `feuervogel-fortress`, with its own `v` field. No existing key is touched. |
| Action layer = existing shmup (2.3, 3.2) | **R** | `startComposed` / `buildSortie(level, 0, C)` fly any composed sortie. Bosses, encounters, weapons and art are reused as they are. |
| Sorties from situations (4.1) | **E + N** | The composer takes a kit, seed, twist, dials and time of day. What is new is the **brief**: the situation translated into composer arguments plus objectives. An encounter plan driven by the brief needs a small extension of the composer, for example forced encounter ids. That is an **E** on a shared file, and Daily's output for every date must stay identical. |
| Sortie purposes (4.2) | **E** | Encounter ids already map to purposes: `fuelconvoy`/`iceroad` for interception, `bridgestrike`/`viaductstrike`/`worksstrike` for disruption, `stationraid`/`dockraid` for attack, `formations`/`anvil` for defence. Escort, rescue and reconnaissance have no encounter today: **N**, later. |
| Withdrawal as a legit choice (4.3) | **I** | There is no withdraw action. Candidates are the pause menu's quit, or an exit window after the objective. |
| Other vehicles and genres (4.4) | **D** | |
| Mode difficulty Rookie/Veteran/Ace (5.1) | **N + I** | It must be separate from `settings.diff`, which already uses the same names for the action layer. Section 3.2 covers this. |
| Sortie challenge indicator (5.2–5.4) | **N** | It can be derived from data that already exists for each composed sortie: `ENC[id].budget[diff]`, the boss and its form (`hpK`), twist (`elite`, `swarm`, `night`, `fog`), `rank`, the kit's heat per segment, the length, and the player's carried upgrades. This is a pure function, with its presentation kept separate. |
| Orbs as the one resource (6) | **N + I** | Naming clash: weapon pickups are already called "orbs" in code, and Rookie's first weapon orb is `RK.orb`. The lore fits: a purple alien orb is the Black Fortress's heart, and pods have the same look. The resource needs its own item kind, or comes as an outcome reward. |
| Fortress upgrades (6.3) | **N** | A data table in the Fortress core. Effects that reach a sortie must go through a narrow launch contract (extra Nova, starting weapon level, and so on), never through `DIFF`. |
| Graf Zeppelin as a place (3.4) | **R (art) + N** | The carrier *is* the Graf Zeppelin (`CV`, `carrierPaint`, the `zeppelin` shape). Its picture can be reused for the hub and the map. Level 1 already launches from its deck (`carrier_start`), which is a natural sortie launch. |
| Fortress defence (3.5) | **N** | A strategic rule: auto-defence settles weak formations, and elites need a sortie. |
| Battlefield, formations, objectives (7) | **N** | There is no strategic simulation today. Proposal: a small graph of locations and typed routes (river, rail, road, air), with formations moving along routes in strategic steps. |
| Ash Mode fog of war (8) | **N + naming clash** | "Ash mode" already exists as a **visual** setting (`settings.ash`, `ASH`): grey ground that colour returns to. The new system is different (four layers: actual, explored, intelligence, presentation) and needs a different internal name. **Open**: the player-facing name. |
| Canonical battlefield (9) | **E + N** | The composer's segment list is half-way there: templates and chunk lengths, independent of pixels. CityGen plans are screen-bound (224-px grid). Proposal: a small **sector description** above the composer (features, routes, objectives, formation refs) that the PC client maps to kit, templates and encounters. No universal schema. |
| Deterministic seeds (9.4) | **R** | `sortieHash` / `hash` and derived sub-seeds are the house style (`hashInt(base, 1000 + attempt)`). Use world seed → mission seed (stable ids) → encounter seed. |
| Water-convoy example (9.6) | **E** | `VC` exists, but only inside level 4's first-loop plan. Generalising it to any composed river sortie is a later milestone and must leave level 4 unchanged. |
| Multiplayer, bridge, XR, roles (10–12) | **D** | |
| Visible consequences (13, 14.2) | **N** | A hub debrief showing what changed. |

---

## 3. Gaps and discrepancies between the design and the code

These are not solved silently here. Each one has a recommendation.

1. **Enigma Run is the ranked leaderboard Campaign.**
   - Fact: START is `startEnigma(1, true)`, and `lbEligible` requires `run.ranked`.
   - The design calls Enigma Run "existing campaign, untouched". The stake is higher than it says: a regression there reaches the public leaderboard.
   - Recommendation: Fortress sorties are always `ranked = false`, and the Worker is not touched.
2. **Rookie, Veteran and Ace are already taken.**
   - They name the global action difficulty, read live from `settings.diff` in 49 places.
   - Two concepts would share three labels, and the design's "mode difficulty" means something else (world pressure).
   - **Open, for the owner:** does Fortress's mode difficulty also choose the action column for its sorties?
     - Proposal: yes, by default, because that is the least surprising for the player.
     - Fortress must then not overwrite the player's saved Campaign difficulty. Today every pick calls `saveSettings()`, and resume writes `settings.diff`.
     - This needs a small, careful change at the sortie launch, verified against the Enigma and Daily suites.
3. **Name clashes: "Ash mode" and "orb".**
   - Both words already mean something else in code and in Settings.
   - Proposal for internal names: `intel` for the fog of war; `orbs` or `fortress.orbs` for the resource, with a new item kind such as `kind: 'O'` that is never a weapon pickup. The player-facing words stay the owner's choice.
4. **More modes than four.**
   - Endless (hidden), Practice, Tutorial and two players also exist.
   - Proposal: treat all of them as protected. Two players in a Fortress sortie is **Open**: off for the prototype.
5. **There is no screen between levels.**
   - `endEnigmaLevel` calls the next start directly. Fortress needs a return path, results → hub, which would be a third branch in `endEnigmaLevel` next to the Daily branch.
6. **`rookieRun()` assumes that any non-daily sortie is the Campaign.**
   - A Fortress sortie on Rookie would silently get the Campaign's `RK` easing: extra hit-point scaling, a starting weapon, the first orb.
   - This is the clearest example of the general risk in section 4.1.
7. **Resume knows two sortie kinds.**
   - `resumeRun` rebuilds only `level` 1 to 6 and Daily refs. A Fortress sortie needs a `sortieRef` / `sortieOf` branch, and its record must link back to the Fortress save, which must not be advanced twice.
8. **The canonical map versus CityGen.**
   - The generator is pixel-bound by design. The design's canonical map must sit *above* the composer, not replace CityGen.
9. **The simulation clock is unresolved (§17).**
   - Proposal for the prototype: the world advances in **strategic steps** between sorties and on an explicit "advance" action, never during a flight.
   - This keeps the frame loop untouched, which is safest for mobile and for determinism. Real time can come later.
10. **Failing a sortie (§11.2).**
    - In a Fortress sortie a game over should end the *sortie*, not the Fortress run.
    - **Open:** do continues exist in Fortress sorties?
11. **Stale project notes.**
    - CLAUDE.md's line numbers are stale, and so is its `node --test tests/` instruction on Node 22.
    - Proposal: fix them in a separate docs-only commit.

---

## 4. Architectural risks

### 4.1 Sortie-flag leakage (highest)

- `run.sortie` (472 places) and `.daily` (42) are used as stand-ins for "Campaign" and "composed".
- A Fortress sortie that is a composed sortie gets everything Daily gets. Daily is the right parent, because its kits, plan builder and boss rules already exist.
- But every `S.daily` check falls into one of two groups:
  - **daily-only**: the date, rating, twist banner, ending at the title, and the forest kit's look via `C.kit` (which already breaks the house rule);
  - **any composed sortie**: the stale-composer-version guard, `scrollFor`, `restartStage`, and the smoke `fx()` at around line 19926.
- Mitigation:
  - Keep every existing condition byte-for-byte.
  - Add Fortress branches beside them.
  - Classify all 35 sites once, in a table in the milestone's PR.
  - The Daily and Enigma suites must pass unchanged.

### 4.2 Shared composer change

- Steering encounters from a brief means extending `composeSortie`, which is shared with Daily.
- Rule: new arguments default to today's behaviour.
- `compose.mjs` must pass, and the output for a range of dates must stay identical. **Proposal:** add a fingerprint test of `composeDaily` over many dates before the change.
- Changes go in `tools/sortie-compose.js`, then `node scripts/embed-citygen.mjs`.

### 4.3 Global difficulty

- `settings.diff` is a saved user preference *and* a live game parameter.
- Any Fortress write to it risks changing the player's Campaign and Daily default. It needs a restore or a scoped override, plus a test.

### 4.4 Resume and snapshot

- Fortress state must not be in the snapshot of a sortie, except its ref.
- Outcome application must be idempotent: a resumed sortie that ends must not pay twice.

### 4.5 Title screen edits

- The title is hand-coded canvas with duplicated focus orders. A new title button touches six or more places, and the `menunav` and `layout` tests cover it.
- Proposal: enter through Settings first, as the Daily did. Promote it to the title later.

### 4.6 File size and porting

- Adding thousands of lines to `index.html` makes the Rust port harder.
- Proposal: put Fortress's rules in a **pure file**, `tools/fortress.js`, on the composer's pattern:
  - no DOM, no `Math.random`, plain data in and out;
  - Node tests;
  - an embedded copy refreshed by the embed script, with a staleness test.
- `index.html` keeps only thin adapters: the hub UI, launching a sortie, and collecting the outcome.
- This is the most important structural recommendation: it is the part that ports to Rust nearly line for line.

### 4.7 Mobile performance

- No new per-frame work in sorties beyond objective tracking, which is a counter on kill.
- The strategic step runs between sorties.
- The hub is DOM, or a static canvas redrawn on change only.
- Composing a sortie costs what a Daily start costs, which `daily-baseline` measures.

### 4.8 Determinism

- The Fortress simulation uses its own hash streams, never `Math.random`, and is keyed by stable entity ids.
- A sortie's seed is derived from (world seed, mission id), so re-generating one mission never shifts another.

---

## 5. Proposed boundaries

```
Fortress core  (tools/fortress.js: pure, Node-tested, embedded like the composer)
  state schema + version · world generation from a seed · strategic step (formations, threats)
  intel picture (what the player knows) · briefs: situation -> sortie request
  challenge assessment (pure; separate from how it is shown) · outcome -> world change · Orbs + upgrades
        │  brief (plain data)                         ▲ outcome (plain data)
        ▼                                             │
Adapter in index.html  (small, one section: /* ================= fortress)
  brief -> SortieCompose.composeSortie(...) -> buildSortie(level, 0, C) with S.fortress = { mission id, objectives }
  objective tracking (kill hooks: plain counters) · end of sortie -> outcome · save KEY.fortress
  hub UI (DOM dialog: map, threats, briefing with challenge, upgrades, debrief)
        │
Existing game  (unchanged; only additive branches where S.fortress must differ from S.daily)
```

Mode difficulty lives in the Fortress state. Sortie challenge is a function of (brief, composed sortie, upgrades). The two are never one field.

---

## 6. Proposed milestones (preview of Stage 3)

The aim is a playable loop early. Each milestone keeps the Enigma (`enigma.mjs`, `fixed-seed.mjs`), Daily (`daily.mjs`, `compose.mjs`), Retro (`retro.mjs`), smoke, layout and menunav suites green.

| # | Player-facing result | Main work | Depends on | Tests |
|---|---|---|---|---|
| M0 | none (safety net) | Baseline of the protected suites; a composer date-fingerprint test; a classification table of the `S.daily` / `rookieRun` sites; CLAUDE.md test-command fix | none | the new fingerprint test; the existing suites |
| M1 | **Fortress Run entry**: pick Rookie/Veteran/Ace, a hub with Graf Zeppelin, one hand-made test sortie, back to the hub after the results | `KEY.fortress`, the `S.fortress` discriminator, additive branches (`rookieRun`, end-of-level, restart, resume, banners), never ranked, `settings.diff` protected | M0 | `tests/fortress.mjs` (browser): start, fly, return, resume, unranked, other modes' saves untouched; protected suites |
| M2 | **A map**: a small battlefield (8 to 12 locations, typed routes) shown in the hub | `tools/fortress.js` (world generation, schema), embed + staleness test | M1 | Node: determinism, schema, stable ids |
| M3 | **Situations**: formations with objectives move per step; threats and opportunities listed; choosing one gives a briefing | strategic step, brief → composer arguments (kit from the location's climate, templates from features, encounters from purpose); composer extension with defaults | M2 | Node: step rules, brief mapping; the compose fingerprint is unchanged |
| M4 | **Challenge indicator** on each briefing (category + main threat) | pure assessment from the composed sortie + upgrades | M3 | Node: a harder encounter, twist or boss raises the rating; mode difficulty alone does not set it |
| M5 | **Consequences**: a sortie's result changes the formation or location; a debrief says what changed; Orbs awarded | objective tracking, outcome contract, idempotent apply, withdraw rule | M3 | browser: destroy vs ignore a convoy gives different world states; one resume does not pay twice |
| M6 | **Fortress development**: spend Orbs on 3 to 5 capability upgrades (radar range, hangar, engines, defence) | upgrade table; launch contract for sortie effects | M5 | Node + browser |
| M7 | **Intelligence**: the hub shows only what is known (unexplored / detected / identified / confirmed); radar from the fortress's position and upgrades | intel layer in the core | M2, M6 | Node: knowledge never leaks actual state |
| M8 | **Moving the fortress and its defence**: travel in steps (ETA), exposure, auto-defence against small formations, elites need the player | core rules + hub | M3, M6 | Node |
| M9 | **Mode pressure**: Rookie/Veteran/Ace change response time, spawn rate, recovery and coordination | a data table in the core | M3–M8 | Node: same world seed, different pressure; the challenge function is unchanged |
| M10 | Playtest pass, tuning, this document updated | none | all | the playtest questions in design §16 |
| M11 | **Visual hub** (owner, after a playtest): a tap-to-select symbol map, carriers with hull bars, a visible clock (hull strip, countdown badges, alert with its cost) | `Fortress.threatsDue` | M10 | Node + browser (real taps) |

M1 to M5 already cover steps 1 to 11 of design §16 in a thin form: Orbs exist from M5, and upgrades are minimal in M6.

---

## 7. Baseline of the protected modes (before any change)

Run on this machine on 2026-11-29 at commit `cb56967`, before any Fortress code. Server: `python3 -m http.server 8000`. Playwright is linked into `node_modules/`.

| Suite | Result | Time |
|---|---|---|
| `tests/smoke.mjs` | passed (desktop + phone) | 19 s |
| `tests/enigma.mjs` | 213 checks pass | 186 s |
| `tests/retro.mjs` | 18 checks pass | 22 s |
| `tests/daily.mjs` | 341 checks pass | 505 s |
| `node --test tests/*.test.mjs` | 23 of 23 pass | <1 s |

Also at `cb56967`, from a separate checkout served on port 8001 (`STARFALL_URL`), while the Fortress Run was being built:

| Suite | Result | Time |
|---|---|---|
| `tests/fixed-seed.mjs` | 41 checks pass | 105 s |
| `tests/layout.mjs` | passed | 134 s |
| `tests/menunav.mjs` | 19 checks pass | 10 s |
| `tests/jitter.mjs` | no jitter | 53 s |
| `tests/compose.mjs` | 112 checks pass | 645 s |
| `tests/resume-exact.mjs` | **6 problems, before any Fortress code** (not in CI) | 196 s |

The six `resume-exact` problems:
- five Enigma levels saved late have one to three decals too few after the save (`.decals: 66 vs 65` and similar);
- `stage6-final` differs 180 frames after the save (`drandS`, one enemy's place).

They predate this work, and the Fortress Run neither causes nor fixes them.

### Pre-existing findings while building M1 (reported then; both fixed in build 1.2.6.111)

- **Sound can change a run.** On `cb56967`, with no Fortress code, a composed city sortie (`composeSortie('city', 387682410, 0, 'plain', 'none', 'off', 'day')`) saved near frame 4200:
  - goes on exactly in a fresh page when both pages have audio off;
  - goes on differently when the flying page had audio on and the fresh one not.
  
  Something on the sound path draws from the simulation's stream inside `update()`, against ARCHITECTURE.md's rule that sound never changes a run. In practice both pages usually have audio on (the Resume button calls `audio()`), and `tests/replay.mjs`'s isolation check may not cover that sortie's sounds. Worth its own fix, with a test.
  - **Fixed** (build 1.2.6.111): sound functions the simulation called without `onStream(false)` drew from its stream (the Arc's `zapSfx`, a boss's `warnSfx`, the ending's `mNoise`, a first `ensureNoise`). Every random in the audio section is now `realRandom()`. `tests/daily.mjs` checks a sortie flown with the Arc, sound on and off: identical.
- **One moment can't be resumed exactly.** A Daily Sortie (`2026-11-17`) saved near frame 1500 does not go on exactly. Saved at the moments `tests/daily.mjs` uses (1800 to 4200), it does. Some moment's state seems to be missing from the snapshot.
  - **Not the game** (build 1.2.6.111): the test bot. `SF.human` holds the arrows it decided on for up to 7 frames, and the resumed page started with none held. With them carried over (`SF.humHeld`), that sortie resumes exactly near frame 1500 and at 3900, as do four other dates.

---

## 8. Decisions (owner, 2026-11-29)

"Let's call it fog of war for now. Follow your suggestions." So:

1. **Entry:** a Settings row at the title, right above the Daily Sortie's (owner, 2026-11-29).
2. **Action difficulty:** the run's mode difficulty picks the sorties' action difficulty, and the player's saved difficulty is protected.
3. **Name:** the intelligence layer is **fog of war** for now (internally `intel`).
4. **Clock:** the world moves in strategic steps between sorties, never during a flight.
5. **A lost sortie:** it ends that sortie, not the run. Fortress sorties have **no continues** (confirmed by the owner, 2026-11-29).
6. **Core file:** a pure `tools/fortress.js` with an embedded copy (the embed script extended).
7. **Visibility:** hidden in Settings, on local builds only for now (confirmed by the owner, 2026-11-29).

## 9. Classification of the Daily Sortie branches (M0)

A composed sortie always has `S.daily`: the composer's input that `sortieOf` rebuilds from. A Fortress Run sortie keeps it, so it is a composed sortie in every shared respect, and adds `S.fortress`.

| Site | What it does | Fortress Run |
|---|---|---|
| `rookieRun()` | the Campaign's Rookie easing, off for composed sorties | same as the Daily: no Campaign easing |
| `twistOf`, `fixedWpn`, twist banner, the fog twist's drawing | the day's twist | same: the brief asks for twist `none` |
| `scrollFor`, the composer-version guards (`snapApply`, `resumeRun`), the loop number on resume | any composed sortie | same |
| the smoke `fx()` at the depot, the forest kit's arena colours (`C.kit` read: an existing exception to the house rule) | any composed sortie | same |
| `restartStage` | restarts the Daily | **own branch first**: `fortressFly` with the same brief |
| `endEnigmaLevel` (Daily: title, then rating) | after the results | not reached: **`finishResults` branch first** → `fortressCleared` |
| `startAt` banners (DAILY SORTIE) | the start banner | overwritten by `fortressFly` after the start (no shared edit) |
| `offerResume` text | the resume offer | **own branch first** |
| results screen: DAILY CLEAR, the date line | the results | **text only**: SORTIE CLEAR, FORTRESS RUN SORTIE n |
| `sortieRef` / `sortieOf` | resume | **extended**: carry `fortress` |
| `maxCont` | continues | **own rule**: 0 |
| `gameOver`, Pause > Quit, `toTitle` | the ends | **hooks**: record the outcome, bring the player's difficulty and the hub back |

## 10. Decisions needed from the owner before M1 (answered in section 8)

1. **Entry point:** a Settings row (like the Daily; recommended for M1) or a title button?
2. **Action difficulty in sorties:** does Fortress's mode difficulty choose the `DIFF` column for its sorties, with the player's saved setting protected (recommended), or is it chosen separately?
3. **The player-facing word for the fog of war**, since "Ash mode" is already a visual setting.
4. **The simulation clock:** strategic steps between sorties (recommended for the prototype) or a real-time world?
5. **A lost sortie:** ends the sortie only, with a consequence (recommended). Continues inside a sortie: yes or no?
6. **A pure `tools/fortress.js`** with an embedded copy. This extends `scripts/embed-citygen.mjs`, which is shared tooling. Recommended.
7. **Visibility:** behind a local test link at first (as the Daily was), or visible in production builds from M1?

## 11. Progress

| Milestone | State | Build |
|---|---|---|
| M0 safety net | done: the baseline (section 7), the composer fingerprint, the classification (section 9), CLAUDE.md | 1.2.6.67 |
| M1 mode shell | done: the hub, the run difficulty, patrols, three ends applied once, resume, restart, the player's difficulty protected | 1.2.6.67 |
| M2 battlefield | done: a seeded map in four climate bands (8 to 11 places, roads and railways, an Orb site, a northern stronghold); patrols over a neighbouring place in its climate; the map drawn from `picture()` | 1.2.6.68 |
| M3 situations | done: formations (Orb convoys, assault groups) moving one place per strategic step; threats and opportunities with reach (2 steps); Hold position; briefs with a purpose whose sortie holds a fitting encounter, found among the composer's sub-seeds (no composer change); reports | 1.2.6.69 |
| M4 challenge | done: each brief rated Low/Moderate/High/Extreme with a main threat, from its composed sortie (encounters at Veteran's budget column, boss form, ground heat, length, opposing force); independent of mode difficulty (tested); runs start with one convoy and one assault; no duplicate formations | 1.2.6.70 |
| M5 consequences | done: cleared sorties weaken or destroy their formation (a convoy's 3 Orbs captured; a patrol finds 1); a lost one costs an Orb; delivered convoys raise the enemy's stock and the strength of later assaults; strikes damage the hull (10) less the guns (1); hull 0 ends the run; stakes in each brief; debrief of effects | 1.2.6.71 |
| M6 development | done: Orbs buy a radar mast (reach 3), flak batteries (guns stop 2, then 3) and a hangar (+1 Nova, then weapon level 2: the loadout, the one hand-over to the action game) and repairs; the challenge counts the hangar; the hub scrolls on phones with its actions pinned (a layout bug since M2, now tested) | 1.2.6.72 |
| M7 fog of war | done: explored ground (for good), sight where sorties flew (2 steps, owner: "for the time being"), radar contacts (2 places, 3 with the mast) and investigate sorties, hidden formations that still act; hub, map and reports show only what is known | 1.2.6.73 |
| M8 moving | done: Graf Zeppelin moves to explored places, one a step (two with engines, 4 Orbs); a move takes a step; assault groups pursue it, and one standing where it moves strikes at once | 1.2.6.74 |
| M9 mode difficulty | done: Rookie/Veteran/Ace set the war's pressure (formations at once, assault share, enemy growth, repairs, Orb yields, cost of a lost aircraft) in one table; same map and systems per seed; challenge unaffected; tuned to 1 % / 39 % / 72 % runs lost (fixed policy, 30 steps) | 1.2.6.75 |
| Goal | done (owner): destroying the enemy's sky fortress (at the northernmost stronghold, flown as the sky fortress boss) wins the run; with a purposeful bot 94 / 75 / 62 % won in 40 steps (Rookie, Veteran, Ace), in about 8 steps | 1.2.6.76 |
| M10 playtest and notes | done: the challenge flown for real by a bot (48 flights), re-weighted from what it showed and checked on fresh sorties (rank correlation 0.01 → 0.45); `docs/fortress-run-design-notes.md` holds the design against the build | 1.2.6.77 |
| M11 visual hub | done: an interactive symbol map (units where they stand, with strength pips and routes; Graf Zeppelin and the sky fortress as carriers with hull bars; tap to select, Move here); a visible clock (a hull strip, countdown badges, a red alert one or two steps ahead with the hull it costs, blinking); icon chips and a one-line card, the full sentences for screen readers | 1.2.6.79 |

**Assumptions made in M2, open to change:**
- The map runs south (the friendly coast) to north (the enemy's heart), as the shmup flies.
- A band has one climate.
- Theatres are authored, not generated.
- Graf Zeppelin does not move yet (M8).
- Nothing on the map changes yet (M5).

**Assumptions made in M3, open to change:**
- **When time passes:** one step per sortie (whatever its end) or per Hold position.
- **Reach:** 2 steps from Graf Zeppelin.
- **Formations:** at most 3 on the map; 2 at the start.
- **Purpose of each formation:** a convoy is to be intercepted, an assault to be defended against.
- **Routes:** convoys keep to enemy country.
- **Arrivals:** have no consequence yet (M5).
- **Encounter fit:** a purpose's fitting encounters are a fixed list of the game's encounter ids (`PURPOSE_ENC`). A purpose for which a climate has none flies an ordinary sortie and says so.

**Assumptions made in M4, open to playtesting** (design 5.3 and 5.5 leave the representation open):
- **Representation:** four words, four pips and one main threat, with no number shown.
- **Weights:** each encounter about 1 point, the boss 1 point times its form, ground heat up to 2.5 points, length up to 1 point, the opposing force 0.4 points per strength. Bounds at 5, 6.5 and 8 points.
- **Bosses:** their kinds are not ranked against each other, since no measured basis exists; only a boss's form counts.
- **Player:** the player's capabilities do not count yet. Upgrades (M6) will add a part.

**Assumptions made in M5, open to playtesting:**
- **A sortie's end:**
  - Only a cleared sortie harms its formation, by 2 strength; a withdrawal does nothing.
  - A lost sortie costs 1 Orb (design 11.2: no harsher loss).
- **The economy:** a convoy carries 3 Orbs; a patrol finds 1.
- **Enemy growth:** every 2 delivered convoys make new assaults one stronger, at most +2.
- **Graf Zeppelin:**
  - Its hull is 10; its guns stop 1 strength of every strike (design 3.5: small threats are the guns' work).
  - A hull at 0 ends the run. That gives the fortress stakes; repair comes with upgrades (M6).
- **Measured over 300 runs:**
  - Holding only sinks every run, in about 10 steps.
  - Clearing the first formation in reach every step loses 46 % of runs within 30 sorties, with about 17 Orbs earned. The pressure is intended, but it needs repair (M6) and the mode difficulty (M9) before it can be judged.

**Assumptions made in M6, open to playtesting:**
- **The upgrades:** three of them, with prices 5; 4/8; 3/6. Repair is 2 Orbs for 2 hull. Engines wait for movement (M8).
- **Spending:** buying and repairing take no time.
- **The hangar in the challenge:** it lowers a sortie's challenge by 0.5 per level. No other upgrade touches the challenge, because only the hangar changes the flight itself.
- **Measured:** the same naive flying loses 77 of 150 runs without spending and 12 with it. Development matters, as design 16 asks ("does fortress development change available possibilities?").

**Assumptions made in M7, open to change:**
- **"The fog evades for the time being"** is read as: the ground a sortie flew over stays explored, and the enemy there stays visible for 2 steps. If the owner meant that the ground fogs over again too, `explore` in `applyOutcome` is the one line to change.
- **Visual range** is 1 place; **radar** is 2, 3 with the mast. The radar mast now widens both reach and radar.
- **Radar contacts** show position only. That is what radar gives, though it means a contact over unexplored ground shows where something is.
- **Two leaks, accepted on purpose:**
  - A road leading off an explored place shows the direction of its unexplored end.
  - The enemy's Orb stock stays known (intelligence).
- **Hidden formations** still deliver and strike; strikes on Graf Zeppelin are always seen.
- **Two more details, reviewed and kept:**
  - An identified formation whose goal is still unexplored shows its eta, which hints at the distance.
  - The log keeps full detail of unseen events. The hub filters them by `seen`, and the ARCHITECTURE rule says it must.

**Assumptions made in M8, open to change:**
- **Where it can move:** only to explored places, never into the fog. Movement is measured in places along the routes, not in distance on the map.
- **Pursuit:** assault groups always pursue Graf Zeppelin. Convoys keep to their own goals.
- **Exposure:** Graf Zeppelin may move onto enemy ground (a forward position, design 2.1). There it is closer to the strongholds, and the assaults reach it sooner.
- **ETA** (design 11.1) is shown as each formation's steps to its goal. Graf Zeppelin's own moves take one step, so they need no ETA yet.

**Assumptions made in M9, open to playtesting** (design 5.5 leaves them open):
- **When it is chosen:** at the start of a run, and it cannot be changed during it. The hub has no way to change it; a new run is needed.
- **What it changes:** both resources and recovery (the open question in design 5.5) and enemy pressure, and the sorties' action difficulty.
- **Tuning:** the numbers were tuned with a bot policy, not with players.
  - **Targets:** "almost always survivable", "a real chance either way" and "usually lost within 30 steps", chosen because Fortress Run has no end condition yet.
  - **What changes them:** an end of a run (victory) would move these numbers. A question for the owner.

**The goal, as built (owner, 2026-11-29: destroy the enemy's sky fortress):**
- **Where:** it lies at the northernmost stronghold, which is derived from the map; nothing is saved for it.
- **The attack:** its brief looks through up to 64 of the composer's sub-seeds for one whose boss is the sky fortress. In the rare case that none has it (under 5 % of seeds), the attack flies that climate's own boss and a cleared attack still wins. Recorded here so this is not silent.
- **A won run:** stops the world. The sortie's usual effects (exploring, lighting) still apply.
- **Open for the owner:**
  - **Length:** a purposeful run is won in about 8 steps. A longer war could ask for several cleared attacks (more on harder difficulties), or shield the sky fortress with the enemy's Orb stock, which would tie denying convoys to the victory (design 6.2).
