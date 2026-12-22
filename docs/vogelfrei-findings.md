# Vogelfrei: the wide world in the real game

Owner, after playtesting the demo page (`tools/widescroll.html`): "proportional camera feels best", then "use the vogelfrei link in the settings menu for everyone and a demo level based on the actual game".

**The demo:** Settings > Vogelfrei demo > Open, at the title, on every build. It flies the Campaign's levels, from the one picked on the same row (Level 1 to 6, kept in the settings as `vfLevel`) on to level 6, in a world 448 px wide, twice the screen, behind the unchanged 224 px playfield. The screen slides sideways with the ship by the proportional camera: with the ship at the left edge you see the far left of the world, in the middle the middle.

It will become its own mode (owner); for now it is a demo. It runs as a practice run, so it is unranked and sends no play data. It saves and resumes like any run, flies on to the next level after each boss (the run's score, lives, Novas and weapon carried, as in an Enigma practice run), ends at the title after level 6, and leaves nothing at 448 behind. `tests/vogelfrei.mjs` checks all of that.

## How it works

- **Two widths.**
  - `W` is the world's width. It used to be the constant 224. It is now a variable: 224 normally, 448 while the demo runs.
  - `SW` is the screen's width, always 224. The canvas, its scaling (`fit`) and a replaced canvas (`newCanvas`) use it.
  - Every other use of `W` (about 730) is unchanged. They now mean "the world's width", which is what almost all of them meant.
- **Drawing.**
  - `renderMain` draws the world on its own canvas (`VF.cv`, 448 wide).
  - It then copies the camera's 224 px window onto the screen and draws the HUD, messages and overlays at the screen's width.
  - `render` puts `W` and the drawing context back, even when a frame throws.
- **The camera** is `vfCam()`: the ship's place across the world, mapped onto the window's travel (0 to 224).
- **The ground.** While the demo runs, every `CityGen.generate` call is given `W: 448`, so the level's ground plan is generated 448 wide. The older hand-written ground (`pixelColor`, after level 1's beach) is drawn for every column of the world as it is.
- **Steering.** Drag, mouse, keyboard and gamepad already moved the ship within `W`, so they reach the whole world unchanged.
- **The end.**
  - `endEnigmaLevel` starts the next level (`vfSetup()` again first, so it is built 448 wide with a fresh camera), and after level 6 ends the demo at the title.
  - `toTitle` calls `vfOff()`, which puts `W` back at 224 and clears the terrain caches.
  - A wide run's resume record and snapshot are marked `vf`; resuming one turns the wide world on first.

## What a full level showed

Levels 1 to 6 were each flown from start to boss at 448, by fast-forwarding the simulation with an immortal ship sweeping across the world. Level 1 was also flown to its end. No level threw an error.

| Level | The flight | The boss | Fit for the wide world |
|---|---|---|---|
| 1 Islands | Carrier sea, island airbase, beach, farmland, forest: all fill 448 | Iron Leviathan at sea, centred at x 224 (it is placed at `W / 2`) | **Good: the demo's level** |
| 2 Sea of Sand | Flown 9,000 frames at 448 without an error (ship immortal). The generator now builds the level 448 wide: the port with sea to its right (ships and rigs fill it), the desert strip in the middle with rock and sand either side, craters, mines and tufts across the width (`sandSea`) | Sand Colossus: flown at 448. Its ground is the Campaign's open desert (`bossland`), which already fills the width, and it roams between x 84 and `W - 84`, so it fights in the middle of the wide world as it is; the old line at `RAILX` (18) stays at the far left edge | **Done** (no rework needed) |
| 3 The Long Night | Fills 448 at night | Night Hammer on rails fixed at x 55 and 169 (`ENIGMA_ARENA`): the arena sat in the left half | **Arena centred (done):** the supergun, its rails (93/131), the outer tracks (55/169, with their flak trains), the old line at 18 and the plan's yard (generator `yardShift`, 112 at 448) all move by `AX()`; the rails meet the plan's. Flown 3,000 frames of the fight at 448 without an error. Offset 0 at 224 (the plan is identical there) |
| 4 The Iron Forest | Cliffs and forest fill 448 | Ravenhold castle at x 112; its ground (legacy castle code) was laid out for 224, the right half plain cobbles | **Arena centred (done):** the castle, its guns, gates, squads and patrols, the prototype's fight, the floor image (always built 224 wide, drawn at `AX(0)`), the cobbled road to it (`roadEnd`, `croad`) and the castle's farm and fields move by `AX()` (112 at 448). The 112 px at each side are the level's own forest (the legacy ground's grass and trees), and the moat's water runs on through them. While the fight goes on, a group of tanks (a pair, sometimes with a heavy one) or a fighter formation comes down a side band every 260 to 380 frames, left and right in turn (`castleFlanks`; they hold their fire off the screen as everything does). Flown 3,000 frames of the fight at 448 and on through the boss's fall and the results without an error. Offset 0 at 224 (a seeded flight is identical there) |
| 5 The Winter Line | Flown 9,000 frames at 448 without an error (ship immortal). The generator builds the level 448 wide: frozen sea, harbour and farmland fill it; the valley (road, village, lake, forest, pass) stands in the middle with snowy mountain either side | **Arena centred (done, the gorge finale of the Enigma first pass):** the valley no longer swings back to the left (`oxAt` holds `ox`); the glacier, the massif, the throat's four tunnels (148/180/268/300), the gorge (`plan.gz`, a copy of `GZ` moved by 112), its viaducts, galleries, spurs, cornices and bridge move together, and the walls go on as mountains either side (the massif's rock face and the gorge walls blend into the same noise, no seam). In the game the train boss (x 224), its trains (180/268), the supply trains' outer tracks (148/300), the refuges' flak, the cornices' slides and the roofs move by `AX()`. Flown to the boss, 3,000 frames of the fight sweeping the world, then killed and through the results, at 448 without an error. 224 identical (hash of every winter preset, variant and finale at seeds 1 and 7). The Daily Sortie's other winter finales (`depot`, `railgorge`, `airhead`, `railend`) and the iceYard mockup still swing the valley back to the left and sit at x 96/122: unbroken, not centred | Other winter finales not centred |
| 6 The Harbour City | Harbour and city fill 448 | Black Fortress (the sky fortress) landing on the final airfield's helipad and fighting over it: the pad, the hangar and the gun discs now sit in the middle, the fortress at x 224 (`AX(112)`; its lance beams come in from the screen's sides). The airbase goes on to both sides (112 px each, drawn by `secSideColor`: runway, taxiway, hangar row, parking stands, the generator's airfield pieces), with planes that take off from their stands while the screen shows them and tanks on the sides (`sideBase`, `sideTakeoff`). The generator needed no change: the plan already fills 448 and ends at the airfield's fence. Flown start to boss, 4,000 frames of fight, boss killed, through the results to the title: no error | **Done** (arena centred, side airbases) |

**What carries over without work:**
- The generated ground.
- Waves: they already spawn across `W`, so they now use the whole width.
- Aimed fire, bullets leaving the world, the player's bounds, pickups.
- A boss placed at `W / 2`.
- The HUD, messages and menus.

**What needs a decision or work, level by level** (the plan for all of it: `docs/vogelfrei-plan.md`):
1. **Boss arenas.** Anything placed at a fixed x (112, rails at 55/169, the castle) or built 224 wide stays in the left half. Each arena needs centring at 224 or rebuilding at 448. This is the largest item: one boss at a time.
2. **Waves arriving off screen.** Done (build 1.2.6.85, owner: attackers come at you, targets stay in the world). The frenzy's and the director's attack waves come at the screen (`vfInView`), Kolibri and Pfeil use the screen's sides, and nothing beyond the screen's sides can be hit or fires. Bombers, heavies, ground and sea units and pickups stay in the world.
3. **The generator's 224-only builders:** level 2's desert (`sandSea`, done) and level 5's valley and gorge (`winterLand`, done; the Daily Sortie's other winter finales still 224). Each needs its width opened up in `tools/citygen.js`, with the Node tests guarding the 224 output.
4. **Resume.** Done (build 1.2.6.85): the record and snapshot carry `vf`, and resuming rebuilds the level in the wide world.
5. **Two players.** Done (build 1.2.6.85, owner's rule A): the camera follows the ships' midpoint and both are held on the screen.
6. **Performance.** The ground is painted twice as wide, which is the known cost on phones.
   - Measured headless (build 1.2.6.85, level 1, an iPhone 13's screen emulated, the CPU not slowed down, two runs each): drawing a frame takes 2.8 to 3.3 ms at 448 against 1.8 to 2.0 ms at 224, about 55 % more. A simulation step (the chunk painting included) costs about the same: 0.22 to 0.25 ms against 0.21 to 0.22 ms.
   - Still to do: measure on a real phone before more levels go wide; a headless desktop is not a phone.

## The tests

`tests/vogelfrei.mjs` (38 checks, in CI with the other browser tests):
- the entry, at the title only;
- level 1, unranked, the plan 448 wide, the canvas 224;
- the camera at the left edge, the middle and the right edge;
- the screen showing the world canvas at the camera's offset;
- a drag past the old right edge;
- 3,000 steps without an error, with enemies across the width;
- the frenzy's planes starting at the screen;
- a resume record marked as wide, resumed by a reloaded page in the wide world;
- two players: the camera on their midpoint, both ships on the screen;
- no air enemy born on the screen while the ship steers fast;
- the end at the title, back at 224;
- quitting;
- the Campaign afterwards at 224;
- the railway 80 px in from the left edge at 448 (levels 1, 2, 3 and 6, no gun beside it), at x 18 at 224 (`docs/vogelfrei-rail-margin.md`).
