# One plan builder for composed sorties (audit C1)

Status: **built**: the plan builder in build 1.2.6.64, the kit's game data in 1.2.6.65 (composer v7, unchanged; no date changes), the Shadow Wing's place in 1.2.6.66 (section 6). Draft 1 of this plan (2026-11-28) proposed a probe, a stored reference file and four phases; the owner asked for less, and the lean version below is what was done. Background: `docs/daily-sortie-generator-audit.md`, gap C1. The rules this sets for new kits are also in `ARCHITECTURE.md` ("The Daily Sortie's plan").

## 1. What it replaced

Before, each Campaign level's plan builder in `index.html` (`sortiePlanHarbour`, `sortiePlanIslands`, `sortiePlanLevel2`, `4`, `5`) had a separate branch for a composed sortie. Every branch generated `S.compose.gen` the same way, then set the plan's limits by its own sum:

| Kit | `planC1` (the first chunk after the plan) | Extra |
|---|---|---|
| city, desert, forest | `len - legacyTail + cityArena` | |
| temperate | `planEnd + cityArena`, `planEnd = len - legacyTail` | `planGap` from the arena's start; `planBiome` per chunk |
| winter | five cases: sea ending, airfield, the wolfpack's ice, the supergun's gorge, the train's gorge (`GORGE_ARENA`) | |

That was four copies of one idea in different forms. A new kit or a new ending meant a new case in a Campaign builder.

## 2. What was built

- **`CityGen.planSpan(plan)`** (`tools/citygen.js`, next to `tankPits`). It is pure and reads only the plan. The plan covers rows 0 to `plan.L`, and its arena (`plan.arena`, rows `y0` to `y0 + L`) when it has one. It returns, in sortie chunks:
  - `end`: where the level's own plan ends;
  - `c1`: the first chunk after everything the plan covers;
  - `gap`: the chunks between the plan and an arena that starts past it, or null.

  It throws if a plan or arena does not end on a whole chunk, or if an arena starts inside the plan, instead of rounding a builder's mistake away.
- **`sortiePlanComposed(S)`** (`index.html`, before `sortiePlanHarbour`). `sortiePlanBuild` sends every composed sortie there first. It generates `S.compose.gen` and sets `planC0`, `planC1`, `planEnd`, `planGap`, `planY0` and `planBiome` on every call, so a field from an earlier plan never lingers. `planBiome` is set for islands plans only (`S.isles`, the temperate kit), as before. It never tests the kit or the level.
- **`planBiomeOf(P, n)`**: the islands builder's land-share loop, moved out so that level 1 in the Campaign and the temperate kit share one copy.
- **The Campaign's builders** lost their composed branches. `legacyTail` and `cityArena` only come from a composed sortie, so their Campaign sums are now plain: `planC1 = S.len` (level 5: `S.len + GORGE_ARENA`).
- **A test that the generator and composer agree.** `tests/kit-check.mjs` records `planSpan` for every plan it checks. `tests/compose.mjs` (gate 2, every plan) compares it with the span the composer's own numbers give (`wantSpan`: length, legacy tail, `cityArena`, or the winter's `ICE_ARENA` / `RAIL_ARENA` / `kit.arena`). A new kit whose generator builds a different extent than its composer expects fails there, in Node, before it reaches the game.

## 3. How it was checked

- **Old and new side by side in the page,** before the old branches were deleted. For 375 sorties (60 per kit, plus 15 forced archipelago days per kit; 20 to 27 different bosses per kit, the temperate kit's land days included), both builders built the plan of the same `run.sortie`. Every field and the plan (size, a hash of `K`, the slot count, the arena) were identical in all 375, with no page errors. The script was a one-off and is not kept.
- **In Node, first:** over 250 composed lists, the plan's own rows gave the old sums' `planC1` in every case, and every plan ended on a whole chunk. That is what showed the sums could be read from the plan instead of repeated.
- **Tests, all passing:** `compose.mjs` (all kits), `daily.mjs` (341), `fixed-seed.mjs` (41), `enigma.mjs` (213), `citysegs.mjs`, `citygen.mjs` (four shards), `arena-joins.mjs` (36), `smoke.mjs`, `worker.test.mjs`.
- **Not flown in the flight gate:** the plans and their limits are identical, so the flights over them are too.

## 4. Adding a kit now

What a new kit needs, and where:

1. **The generator** (`tools/citygen.js`): a preset that takes `params.segs`, and an arena or finale if the kit has its own. Its plan and arena end on chunk lines. Run `node scripts/embed-citygen.mjs`.
2. **The composer** (`tools/sortie-compose.js`):
   - the `KITS` entry: preset, grammar, lengths, arena, boss pool, and the boss rule (`boss`: `{ add: n }`, `{ into: n }` or `{ yard: true }`);
   - its line in `KIT_GAME`: the tank pits, the Buechse nests, the loop flag, `legacyGrid`;
   - its place: in the daily rotation (`KIT_ORDER`), which changes the kit of every date from then on, or outside it (`KIT_EXTRA`), where only the level picker and the test link reach it. `KIT_IDS` is every kit.
   - Optional parts, each tested only where a kit has it: a boss pool (`bosses`; without one the kit flies its level's own boss), archipelago days (`archiKit`, `archiShare`), dials, a `mountain` middle stretch, a loop ground (`LOOP_PARAMS`). A kit whose `timeOfDay` is `night` takes no light of the day.

   Raise `VERSION` if any date's output changes, and run the embed script. `tests/compose-fingerprint.test.mjs` shows whether any date of 2026 and 2027 changed.
3. **The tests:** a probe for the kit in `tests/kit-check.mjs` (`KITS`) and a plan-time base in `tests/compose.mjs` (`BASE`). `compose.mjs` and the flight gate's sweep take every kit in `KIT_IDS`; a baseline for the gate's reported measures comes from `tests/daily-baseline.mjs --levels N` (its `KIT` map names the kit of each level). If the kit's arena is not one of `cityArena`, the winter's finales or a legacy tail, extend `wantSpan` there, and nowhere in the game.
4. **The game:** nothing for the plan, the boss trigger, the pacing length, the Shadow Wing's place, the pits, the nests or the loop flags. What a kit still takes from the game is its level (section 5).

## 5. The kit's game data (build 1.2.6.65)

**Moved into the composer.** What the game used to work out from the level or the kit's name now comes from the composed sortie:

| What | Before (`index.html`) | Now |
|---|---|---|
| Boss trigger and pacing length (`bossAt`, `arcLen`) | a formula per level in `buildSortie` | the kit's rule `C.boss`, read by `composedBossAt`. The temperate kit's rule was written `{ add: 1 }` ("one chunk past the level's end"), but the game put the boss one chunk into the last segment, which is what the flight gate flew. It is now written as that: `{ into: 1 }` |
| The Drilling's tank pits | `DRILL_PITS[level]` | `C.game.pits` |
| The Buechse's side nests | `BUECHSE_NESTS[level]` | `C.game.nests` |
| The loop ground's flags on a flavoured day (`variant`, `autumn`, `winter`) | `C.ground && level === 2` (4, 5) | `C.game.loopFlag` |
| The old land's straight roads, gate and rail colours | `C.kit === 'temperate'`, `level === 1 && compose` | `C.game.legacyGrid` |
| The forest arena's seam | `compose && level === 4 && arena.forestA` | `compose && arena.forestA` (only the forest's preset builds that arena) |

`C.game` is copied from `KIT_GAME` (`tools/sortie-compose.js`), always from the kit itself, so an archipelago or land day keeps its kit's values, as before. `tests/compose.mjs` (3b) checks every kit's boss rule and game block, and that every tank pit's template occurs in the kit's lists.

**Checked.** The last commit and the working copy, each served, built the same 300 sorties: 60 per kit, every fourth flavour (plain, variant, loop, rank), every fifth an archipelago day. Identical in all 300: boss trigger, pacing length, Wing share, loop flags, straight roads, and every slot of the plan with its place (the tank pits and nests included). The loop flags were on in 30 sorties of each of their kits.

**Still taken from the level, on purpose.** A kit borrows a Campaign level, and with it the level's boss code, theme, palette, art, music and timetable (`kit.level`). The game reads those from `S.level`, as it does in the Campaign. That is the audit's B4 (a kit's own look and music), not glue. These also follow the level:
- `gen`, `isles`, `ud` in `buildSortie`: which legacy painters and placement rules the level's ground uses;
- `SORTIE_BIOME`: the legacy biome of each **template** (not each kit), for the director and `placeOK` (audit A6). A kit that brings new templates adds them there;
- the level rules in `sortieInfo` (level 4's cliff-beach and valley biomes, level 3's beach): they apply to a template in that level's ground, in the Campaign too.

A new kit therefore needs no game code. The night kit (section 7) showed that this holds for a level no kit had used: level 3's lines were already there, because the Campaign's loops fly level 3 from a segment list too.

## 6. The Shadow Wing's place on city and temperate days (fixed in build 1.2.6.66)

The composer places the Shadow Wing at a chunk (`C.wingC`), after the encounter before it and its 2-chunk rest, and checks that place against the encounters (gate 1). The game turns it into a share of the pacing length (`wingU`, which the director multiplies by `arcLen`). Up to build 1.2.6.65 it divided by the kit's pacing length only for the desert and the forest. Every other kit divided by `at + yardWait()`, which is the winter's length.

Measured over 30 sorties per kit (the Wing's chunk in the game against the composer's):

| Kit | Offset | Share |
|---|---|---|
| desert, forest, winter | 0 | exact |
| city | +0.3 to +0.5 chunks (late) | about 3 % |
| temperate | −2.1 to −3.4 chunks (early) | about 14 % |

The temperate kit's pacing length is one chunk into its last segment, several chunks short of the level's end. `yardWait()` was 4 on both a phone-sized and a desktop-sized playfield.

Encounters never ran at the same time: the Wing is an encounter itself and starts only when none is running. But over 2,000 composed sorties per kit, on 957 temperate days (48 %) the Wing was due while the encounter before it was still running, so it followed that encounter with no rest. City and the other kits: never. No encounter after the Wing was ever dropped.

**The fix** (owner: "fix it and run the flight gate"): `composedWingU` is `C.wingC / composedBossAt(C, segs, at)` for every kit. In the page the Wing's chunk now equals `C.wingC` on every kit (30 sorties each; the largest difference was 4e-15 chunks). Desert, forest and winter days are unchanged. The composer's output is unchanged (`SortieCompose.VERSION` stays 7), but city and temperate days fly differently.

**Flown** (`daily-gate.mjs --sweep 40 --kit city|temperate --all 10 --det 10 --no-bots`): 120 flights (40 seeds per kit on Veteran, 10 of them also on Rookie and Ace) and 8 determinism twins, 0 FAIL: every boss killed, every encounter done, the Wing in every flight, no dead air (the longest quiet stretch 6.8 s). The same sweep on build 1.2.6.65 for comparison, Veteran medians, old → new:

| Kit | Hits a minute | Worst 10 s window | Bullets before the boss | Kills a minute | Longest quiet (max) |
|---|---|---|---|---|---|
| temperate | 0.43 → 0.42 | 23.85 → 24.85 | 9.65 → 9.75 | 108.0 → 109.3 | 6.7 → 6.8 s |
| city | 1.13 → 1.11 | 30.95 → 31.45 | 12.65 → 12.90 | 95.95 → 94.65 | 5.7 → 5.7 s |

The differences are within the sweep's noise. The marks against `tests/daily-baseline.json` (for example the city's kills a minute, low in every flight) are the same before and after the fix; they are not caused by it.

Also passing: `daily.mjs` (341), `encounter.mjs` (102), `fixed-seed.mjs` (41).

## 7. The night kit (build 1.2.6.107)

The sixth kit, on the Campaign's level 3, The Long Night (owner: "Yes, add a kit", choosing the night). It is **outside the daily rotation** (`KIT_EXTRA`): no date's sortie changes (the fingerprint test passes, composer `VERSION` stays 7). The level picker lists it, and so does the test link (`?daily=DATE&kit=night`). Putting it in the rotation is a separate decision: it changes the kit of every date from then on.

**What a night sortie is.** The fortified beach and the power works with their pylon line, then four to six stretches drawn from farmland (up to two), the small burning town, the searchlight airbase, the deciduous forest and light industry, then the rail corridor into the marshalling yard, whose tracks run on into the supergun's arena. 46 to 60 chunks. Its encounters are the Campaign's own: REFINERY RAID in the power works (every sortie), SEARCHLIGHT NET in light industry, and the first loop's NIGHT CONVOY in the rail corridor. Its boss is the level's supergun on the level's own arena. Its 'variant' and 'loop' days use the first loop's ground (a deeper beach and more searchlight posts).

**Not in it yet:** a boss pool, archipelago days, dials, mountain stretches and a loop flag for the game's painters. The tests check each of these only for kits that have it.

**The generator** (`tools/citygen.js`):
- `nightFromSegs`: `longNight` from a segment list. Each feature is placed at its stretch's share of the length, as the game's `sortiePlanLevel3` does for the Campaign's first loop, whose stretches move. The density and damage curves run through each stretch's middle (`NIGHT_UD`, the game's `L3D`). The beach is 68 px deep on any length (Campaign: 0.021 of the level's length).
- Three fixes the probe found. Each changes only plans where the problem occurs, so the Campaign's plans are unchanged (`tests/citygen.mjs`, four shards, pass):
  - the beach's radar dish no longer stands on a branch line that runs along the edge to the beach;
  - the power station's site moves to the other side of the road when the town's railway station already stands there;
  - for the night's plans only (`nightPower`): the site needs 46 px of room (the builder's own minimum) instead of 48, keeps clear of a branch line along the edge, and may move along its stretch by up to 96 px.
- **The power works come straight after the beach,** as in the Campaign. Later in the level, the main road left no room for the power station in about one list in 40. An airbase straight after the beach cut the tanks off from the land.

**Checked:**
- The probe passed 1,000 composed lists clean (500 seeds, plain and the loop's ground).
- `compose.mjs` passed every check, gate 2 on 300 night plans included: 128 checks, plan time median 186 ms (limit 406 ms).
- The unit tests passed, 165 of them, including the fingerprint test.
- **The flight gate:** 97 flights, 0 FAIL. Every boss was killed, every planned encounter finished, the Wing came in every flight, and the determinism twins matched. The longest quiet stretch was 9 s (limit 12 s).
  - 40 seeds on Veteran, 10 of them also on Rookie and Ace;
  - 10 on the loop's ground;
  - 3 with each of the 7 twists.
- **Reported, not judged,** against the Campaign's level 3 (the new baseline, `daily-baseline.json`, two flights per difficulty), Veteran medians:

  | Measure | Night kit | Level 3 |
  |---|---|---|
  | Hits a minute | 1.13 | 0.36 to 1.08 |
  | Worst 10 s window | 27.5 | 24.6 to 26.3 |
  | Bullets before the boss | 11.1 | 9.9 to 11.8 |
  | Kills a minute | 100 | 106 to 132 |

  So the night plays a little hotter and kills a little slower than its level, as most composed kits do against their levels. Rookie's window and bullets were above level 3's range in all 10 flights (that range comes from two flights).
- **The skill bots** (mortal, own difficulty, 10 sorties x 4 bot seeds each): cleared, rookie 0 of 40, veteran 0.07, ace 0.63. That puts the night between the forest (veteran 0.05, ace 0.36) and the desert (0.15, 0.88), in plan section 9.5's table.
- **The page tests:**
  - `daily.mjs` (341), `fixed-seed.mjs` (41), `enigma.mjs` (213), `encounter.mjs` (102);
  - `fortress.mjs` (100: Fortress Run reads the composer's kits);
  - `smoke.mjs`, `menunav.mjs`, `citysegs.mjs`, `arena-joins.mjs`.
- In the page: a night sortie paints at night (searchlights, the burning town, the yard), with no page errors.

