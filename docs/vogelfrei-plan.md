# Vogelfrei: every level and boss arena at 448

Owner: "Create a plan to implement vogelfrei for every level and boss area. Most boss areas should be easily managed, some are more challenging (ravenhold castle and winter wolf trains)."

**Where we are** (`docs/vogelfrei-findings.md`):
- The demo flies Campaign level 1 in a 448 px world behind the 224 px screen, with the proportional camera.
- The frenzy comes at the screen, and nothing beyond the screen's sides can be hit.
- Levels 3, 4 and 6 fly but their boss arenas sit in the left half. Levels 2 and 5 are not built 448 wide.

**The goal:** every Campaign level, both loops, flies start to boss to end at 448, with an arena that fills the wide world or sits at its centre on purpose. After that come the Daily Sortie's kits and bosses, then the Fortress Run.

**The rule that keeps this safe:** the 224 game must not change. Each step is checked by:
- the fixed-seed, Enigma Run, smoke and Retro Run tests;
- the generator's Node tests;
- byte-for-byte plan comparisons at W 224, as for the island fix.

## 1. One tool for every arena: the arena offset

Most arenas were laid out for 224: a rail at x 55, a boss at 112, wolfpack spots at [44, 70]. They don't need redrawing. They need moving to the middle of the world.

- **The offset:** `AX(x) = x + (W - 224) / 2`.
  - At 224 it changes nothing, so the 224 game can't change.
  - At 448 it moves a 224 layout into the middle of the world, from x 112 to 336.
- **Where it applies:** `BOSSRAIL`, `arenaRails`/`arenaTracks` (`ENIGMA_ARENA`), `YARD_T`, `GORGE_T`, the castle's `wx`, the `x: 112` bosses and the wolfpack's `PACK.spots`. Each is a small, searchable change.
- **The ground under a centred arena:** the old ground painters (`pixelColor`'s castle, bossland, rail yard and airfield branches) paint the 224 band from `wx - off`. The two outer bands, 112 px each, get a fill that continues the arena's surroundings: forest, meadow, snow or concrete.
  - Both are one function per ground type, so a centred arena never ends on a straight line.

With the offset, most arenas are a centring job plus a fill for each side. Only the castle and the wolf trains need more (sections 4 and 5).

## 2. Groundwork (before any level)

| # | Work | Why | Size |
|---|---|---|---|
| G1 | **Screen-centre audit.** Of about 85 `W / 2` and about 100 literal `112` uses in the game script, mark which mean the world's centre and which mean the screen's. Add `SCX()` (the screen's centre in world x, `vfCam() + SW / 2`) for the second kind. | Perspective, flybys, the respawn point, messages anchored to the playfield, the castle tower's lean (`towerTop`/`keepTop` use `e.x - W / 2`) | M |
| G2 | **The arena offset** `AX()` and the two-band ground fill (section 1) | All arenas | S |
| G3 | **No fire from off screen.** An enemy wholly beyond the screen's sides holds its fire, as it already does above the top edge. | Fairness: an aimed shot from something you can't see. Pairs with the hit rule already in. | S |
| G4 | **The director's waves.** Decide per wave type, after playtesting the frenzy change. | See below | S, after the decision |
| G5 | **Resume.** The snapshot carries `W` and the demo's state; restoring rebuilds the world canvas. | A wide run that can't be resumed can't be a mode | M |
| G6 | **Two players.** One camera; choose a rule: follow the midpoint, or keep both ships within one screen. | Player 2 can fly off screen today | S–M |
| G7 | **Phones.** Measure frame time on a real phone. If it's tight, lower the chunk painting budget for the 448 world, or paint the outer bands at a lower rate. | The ground is painted twice as wide | M |
| G8 | **Tests.** `tests/vogelfrei.mjs` flies every level to its end at 448 (immortal ship, sweeping), as `tests/enigma.mjs` does at 224. It also checks each arena's centre and that no shot or enemy comes from off screen. | One check per level as it lands | M |

**Options for G4:**
- air formations view-relative like the frenzy (`vfInView`);
- ground placements in world space, so the wider ground is worth exploring;
- or the original games' mix.

### Groundwork status (build 1.2.6.85)

| # | Status | What was done |
|---|---|---|
| G1 | Done for the shared code | Sound panning, the building and tower lean (`drawBlock`, `towerTop`, `keepTop`), the haze/autumn/winter light vignettes, the Sower's lanes, and the Kolibri and Pfeil interceptors (their edges are the screen's) use the screen, through `SCX()` and `vfX0()`. The boss-specific uses are left for each arena (section 3): the Shadow Wing at `W / 2`, the Night Hammer's red zones, the wolfpack's spots, the castle's units at 112, the sky fortress's launches. Menus, the title, the tutorial and the results screens always run at 224. |
| G2 | Done (the helper) | `AX(x)` is in; each arena uses it as it lands. The two-band ground fill is written with the first arena that needs it (level 3). |
| G3 | Done | `eshot` and `mortarShot` hold fire from beyond the screen's sides (`vfOffScreen`). Nothing there can be hit either (build 1.2.6.84). |
| G4 | Done | Owner: "attackers come at you, targets stay in the world". Dives, sweeps, strafes, chases and leader formations come at the screen: in `spawnWave`, the encounters' verbs and the carrier's opening. Kolibri and Pfeil come in from the screen's sides. Bombers, heavies, pods, ground and sea units and pickups stay in the world. |
| G5 | Done | A wide run saves a resume record and a snapshot marked `vf`. Resuming turns the wide world on before the level is rebuilt. A wide snapshot never goes into a 224 run, nor the other way. |
| G6 | Done | Owner: rule A. The camera follows the ships' midpoint and both are held on the screen (`vfHold`). With one ship it is the same camera as before. |
| G7 | Measured headless only | See the numbers in `docs/vogelfrei-findings.md`. A real phone is still needed. |
| G8 | Started | `tests/vogelfrei.mjs`: resume and two players added (17 checks). The fly-through per level comes with each level. |

## 3. Level by level

| Level | Boss and arena | What it needs | Size |
|---|---|---|---|
| 1 Islands | Iron Leviathan at sea, at `W / 2` | Done. Check loop 1 (the sunset flyover) and the warships' lanes. | S |
| 2 Sea of Sand | Sand Colossus (land fortress) at `W / 2` on the old bossland ground | **The generator:** `sandSea` in `tools/citygen.js` is 224 wide inside. Open its width as the islands builder's was, with the Node tests guarding 224. Check the loop's oasis, burning field and fuel convoy placements. | M |
| 3 The Long Night | Night Hammer (supergun) on `BOSSRAIL` and rails at 55/169 | `AX()` on the rails and `BOSSRAIL`. The generated yard's outer tracks must meet them, so check the plan's yard at 448 lines up. Night lighting and searchlights: check they use world x. | S–M |
| 4 The Iron Forest | **Ravenhold castle.** Hard, section 4. | | L |
| 5 The Winter Line | **The Winter Wolf trains.** Hard, section 5. | | L |
| 6 The Harbour City | Black Fortress (sky fortress) over the airfield apron | **The generator's airfield arena** is built 224 wide. Open it, or centre it with `AX()` and fill both sides with apron, grass and hangars. The fortress flies at `W / 2`, so it is fine. Check the laser, drones and engines for `W` vs screen use (G1). The haze loop's grade is full-width, so it is fine. | M |

## 4. Ravenhold castle (level 4, and the Daily Sortie's castle skins)

**Why it's hard:**
- The castle is a world-space boss (`def.world`, `wx = 112`) standing on hand-written old ground. About 95 `castle` references cover the walls, moat, gate, courtyard, keep and towers, all laid out for 224.
- The tower's perspective leans away from the screen's centre (`towerTop`, `keepTop`), so it must follow the camera, not the world.
- The castle carries its variants:
  - `ravenMid` and `castleRuin`;
  - the autumn loop's windmill phase;
  - the plan-to-castle seam (`castleSeam`, mirrored rows);
  - the Raven prototype's escape;
  - three skins (`CASTLE_SKINS`: sand, ice, fort) that the Daily Sortie's kits use.

**The plan, in two steps:**
1. **Centre it** (M).
   - `wx = AX(112)`; the castle's ground painted from `wx - off` in the middle band.
   - The outer bands: the forest that surrounds the castle today, continuing the plan's last rows. `castleSeam` gets the band offset.
   - The tower lean uses `SCX()` (G1), so the keep leans correctly as the view slides. That is a parallax the wide world shows off well.
   - Check every variant and skin at 448.
2. **Decide after playtesting:** does a centred 224 castle feel small in a 448 world?
   - If so, widen it (L): outer bailey walls and two extra gun towers in the bands, built from the existing wall and tower pieces. Its parts (`main` at ±32) can gain an outer pair.
   - This is design work and needs art passes.

**Risk:** the castle's ground code is the oldest in the game. Budget time for finding hidden 224 assumptions, which the G1 audit should surface first.

## 5. The Winter Wolf trains (level 5)

**Why it's hard:**
- Two armoured trains run on track layouts with curved crossovers:
  - the gorge's viaducts (`GORGE_T` 36/68/156/188, crossovers `XO_SEQ5`, `gorgeXover` curves);
  - the rail yard (`YARD_T`, eight tracks 18 to 200, `XO_SEQ`).
- Each train follows its rails pixel for pixel (`yardX`, `yardPose`, the bogies 14 px apart).
- The gorge is painted by the generator, and that painting fails at 448 today. The crossover decks are drawn over it in `gorgeXoverPaint`, on exactly the trains' curves.
- Level 5's winter loop, the blizzard and the pass's basin sit on top.

**The plan, in three steps:**
1. **Generator** (M–L). Open the gorge's width in `tools/citygen.js`:
   - the gorge and viaducts at the centre;
   - cliffs, snowfield and forest on both sides;
   - the throat's ballast (`planYardColor`) and the pre-gorge sea (`preSea`) checked at 448;
   - Node tests guarding the 224 gorge byte for byte.
2. **Centre the rails** (M).
   - `AX()` on `GORGE_T` and `YARD_T`, and so on the crossover curves (`gorgeXover`), `yardX` and the deck paint. They all read the same arrays, so one offset moves them together.
   - The trains' entry (`y: H + 170`) and their cores' aim need no change.
3. **Decide after playtesting:** two trains close together in the middle of a 448 world, or spread apart?
   - Example: one viaduct pair near x 112 and one near x 336, so the camera has to travel between the trains. That would make the most of the wide world.
   - This changes the gorge's layout, and with it the generator's builder and the crossover sequences. Do it only if the centred version feels empty.

**Risk:** the trains' curves, the painted decks and the generator's viaducts must agree to the pixel, and a mismatch shows at once. Add a test check that samples the deck paint along each train's path at 448.

## 6. The Daily Sortie and the Fortress Run (after the Campaign)

- **Bosses placed at `x: 112`:** wolfpack (`PACK.spots`, `iceSpots`), Shadow Wing, Raven, Moth. Use `AX()` or `W / 2`. Rival: check.
- **The composer's arenas:** `ICE_ARENA`, `RAIL_ARENA`, `cityArena` and the castle skins. The demo gives every generator call `W` 448, and nested calls now pass it on (the island fix). Check each kit's plan at 448 with the composer's tests.
- **The Fortress Run's hub:** check its layout (it is a menu more than a level).

## 7. Order of work

| Step | Work |
|---|---|
| 1 | G1 audit, G2 offset and fill, G3 no fire from off screen (one change set, the 224 game unchanged) |
| 2 | Level 3 (Night Hammer): the first use of the offset, small |
| 3 | Level 6 (Black Fortress): the airfield arena |
| 4 | Level 2 (Sea of Sand): the generator's `sandSea` |
| 5 | Level 4 (Ravenhold), step 1: centred |
| 6 | Level 5 (Winter Wolf trains), steps 1 and 2: generator, then centred |
| 7 | G4 director waves, G5 resume, G6 two players, G7 phones |
| 8 | Daily Sortie kits and bosses, Fortress Run |
| 9 | After playtesting: the castle's widening and the trains' spacing, if wanted |

**How each level lands:**
- the demo can start that level (Settings > Vogelfrei demo gets a level choice with the first level after level 1);
- `tests/vogelfrei.mjs` gains a fly-through check for it;
- `docs/vogelfrei-findings.md` gets a row update.

The owner can playtest each level as soon as it lands.

## 8. Decisions for the owner

1. **How Vogelfrei ships when it's done.** Decided (owner: "it's its own mode"): its own mode, like the Retro Run. A 448 world, its own leaderboard, and the 224 Campaign as it is.
2. **The director's waves** (G4). Decided: attackers come at the screen, targets stay in the world.
3. **Two players** (G6). Decided: rule A, the camera on the midpoint with both ships held on the screen.
4. **After playtesting:**
   - Should the castle be widened?
   - Should the wolf trains be spread apart?
   - Does any other centred arena feel small?
