# Vogelfrei 448: the railway 80 px in from the left edge

Owner: "Make sure that all levels are playable in 448px width in Vogelfrei mode. One big change is needed: the train tracks in some levels are all the way on the left edge and should be a bit further to the right (80px) from there without disrupting the level architecture too much. What is the best solution here? Check first with level 1 by showing mockups in the game style."

Mockups: `docs/vogelfrei-rail-margin.png`. They were rendered by the real game in headless Chromium (the world canvas and the 224 screen), shown at the game's pixel scale with nearest-neighbour scaling and screenshotted at 2×. Nothing in the game is changed yet; this is the proposal.

## 1. Audit: every level flown at 448

Each level was started in the Vogelfrei demo and flown from start to boss. The ship was immortal and swept the whole width. The boss was then killed, and the run went on into the next level. Measured, not read from the code.

| Level | Flight to the boss | Railway on the left edge (x of the 448 world) | Other findings |
|---|---|---|---|
| 1 Islands | No error, boss at frame 8,931, on into level 2 | **Yes.** The old (hand-written) ground from the fortified beach to the far coast: chunks 28 to 57, about 1,900 px, a line at **x 18** (`RAILX`) with its station, goods and buffer stops at both coasts. Its trains run at x 18. | The old ground's road wanders between x 46 and 189, so the 224 layout fills the left half and the right half is fields. |
| 2 Sea of Sand | No error, on into level 3 | **Partly.** The generator's line runs at x 10 to 26 through the beach town (chunks 6 to 10), then curves to the centred desert strip (x 186), where most trains run. The boss ground's old line is at x 18 (`RAILX`). | None |
| 3 The Long Night | No error, on into level 4 | **Yes.** The generator's main line is at x 10 to 26 from the power works to the forest (chunks 3 to 36, about 2,100 px), then it fans out into the centred yard. 4 of the 8 trains ran at x 18. | None |
| 4 The Iron Forest | No error, on into level 5 | No railway | None |
| 5 The Winter Line | No error, on into level 6 | No (the only tracks are the centred gorge's, x 132 to 315) | None |
| 6 The Harbour City | No error, through the boss to the title | **Yes.** The generator's main line is at x 10 to 26 from the city centre to the station (chunks 20 to 68, about 3,100 px), with the train shed on it. All 5 trains ran at x 18. | None |

- Nothing else was found broken: no page error in any level, no ground unit outside the world, the boss areas centred as the earlier work left them.
- Planes beyond the world's sides (x −60 or 490) are the side spawns of `VF_EDGE`, as intended.

**Why x 18 plays badly at 448.** The camera reaches x 0 only with the ship at the very edge. With the ship 22 px right of the line (x 40), the camera has already slid 17 px, so the rail is at screen x 1 and the train is cut by the screen's edge (mockup section 1). At 224 the same line is always 18 px in.

**Where the x comes from.**
- The old ground: `const RAILX = 18` (index.html, terrain section). The station (rail + 17), the goods, the buffer stops, the rail bridges and the trains all read it. The old road is `roadParams`' centre, between 46 and 178, plus its wander.
- The generator: `xA = (sr > 0 ? W - 19 : 18) - sr * railShift` (tools/citygen.js, 2a'''''). It already takes `railShift`, though no preset uses it. Several things are laid out from that rail edge, at offsets from x 0:
  - the searchlight airbase (`airfield`, offsets 27 to 199);
  - the forest (`forestAt`, from x 27);
  - the old town's edge room (27);
  - the yard's pair (it bends from `RL.xA`, so it follows the line).

## 2. Three candidate solutions

All three apply only when `W > 224`. The 224 game stays byte-identical: the extra offset is 0 there, and the existing plan hashes check it.

### A. Line only

Move just the line: `RAILX` 98 on the old ground, `railShift: 80` in the generator.

- **Moves:** the line, and whatever reads its x (station, goods, buffer stops, bridges, trains, `trainRuns`).
- **Touches:** one constant in the game and one parameter passed to the generator. No generator change.
- **Breaks:**
  - **Level 1:** the old road (x 46 to 189) now meets the line. Measured, the road comes within 12 px of it in chunks 30, 34 to 44 and 55 to 57, about 900 px. The old ground has no level-crossing art, so trucks and tanks drive on the track.
  - **Level 3:** the airbase's turf and the forest are laid down before the track, from x 0, so they cover the line. There is no track along the airfield or through the forest (mockup section 4).
  - **Level 6:** this one works. The town is built on both sides of the line, with level crossings.
- **Cost:** XS. Not recommended: it breaks level 1 and level 3.

### B. Rail-side band +80 (recommended)

Move the line **and what is laid out with it** by 80. The level's own ground fills the 80 px to its left.

- **Old ground (levels 1 and 2):**
  - `RAILX` becomes a `let`: 18, or 98 while the wide world is on (`vfSetup` and `vfOff` set it).
  - The old road's centre moves by the same 80 (`roadAt`; the road cache is reset with the terrain).
  - Everything that reads them follows: station, goods, buffer stops, bridges, trains, trucks, the river island's bounds (`206 - ix` gets the same +80).
  - The old painter already paints fields, trees and farmsteads over the whole width, so the margin needs nothing new.
- **Generator** (a new `railMargin` in `tools/citygen.js`, about five small edits, then `node scripts/embed-citygen.mjs`):
  - the main line's `xA` adds it;
  - `airfield`'s `X(o)` adds it;
  - the forest covers the margin too but skips the line's corridor;
  - the old town's edge room adds it;
  - the yard needs nothing (its pair bends from `RL.xA`).
  - The margin gets the generator's ordinary ground (fields, blocks, forest).
- **Game:** the Vogelfrei `CityGen.generate` wrapper already adds `W: 448` to every call; it adds `railMargin: 80` beside it. So every level's plan, nested calls included, gets it in one place.
- **Could break, to check while building:**
  - **Level 3's arena:** today it maps the old line to `AX(RAILX)`, so with `RAILX` 98 that mapping must be rewritten so the plan's line meets the arena.
  - **Level 2:** the beach town's line comes from a nested generate call (it must pass the margin on); the old line at 98 lies under the Sand Colossus's ground (cosmetic).
  - **Gun slots and tank pits:** they keep off the railway's mask, so they follow the line; this needs to be checked.
  - **Survival** at 448 uses `vfSetup` and gets the same change. That is presumably wanted, but I'm flagging it.
- **Tests:**
  - `tests/vogelfrei.mjs`: at 448 the line is at 98 in levels 1, 3 and 6, the trains and the station are on it, and the airbase and forest keep off its corridor;
  - `tests/citygen.mjs`: one 448 check with `railMargin`;
  - the existing 224 hashes guard the rest.
- **Cost:** S to M, about a day with the tests.

### C. Offset the plan in the game

Generate the plan 368 wide, unchanged, draw it 80 px to the right, and paint a side strip in the 0 to 80 band (as level 6's side airbases and level 4's side forest are painted).

- **Old ground:** the same as B.
- **Generator:** untouched.
- **Game:**
  - every plan x the game reads needs +80: slots, items, `trainRuns`, `mx`, the station, pits, nests, the painter's column. That is about 142 reads of `S.plan`;
  - a new strip painter per ground type (city, farmland, desert, night).
- **Could break:** any read that is missed puts a gun, a train or a fire 80 px off its building. The strip must also meet the plan's left column without a seam.
- **Cost:** L. On level 1 it looks the same as B. It only differs where the generator lays the level.

## 3. Recommendation

**B.** It keeps each level's layout, since only the line and what was laid out from it move, and the generator's own ground fills the margin. It is small in both files, it gives one answer for the old and the generated ground, and the 224 game cannot change.

The mockups show B on level 1 (the screen, the beach end, the village and wood) and on level 3. On level 6, A and B give the same picture, and both work.

**Question for the owner:** build A, B or C (B recommended)? And is 80 px right, or should the line go to x 130 (`AX(18)`, the 224 layout centred) as the boss arenas are?

## 4. Decision and status (build 1.2.6.105)

The owner picked **B at x 98**. It is built.

- **Old ground:**
  - `RAILX` is a `let`: 18, or 98 while the wide world flies level 1 or 2.
  - The old road's `roadOff` gives it the same offset.
  - Both are kept in step with the running level by `vfRailSync()` (called by `predictInfo` and `roadXl`), so a start, a next level, a resume and a snapshot all get it.
  - The river island's bound follows the road.
- **Generator:** `railMargin` moves:
  - the main line (`xA`), the airbase (`X(o)`), the forest (across the margin, skipping the line's corridor) and the old town's edge room;
  - level 2's port and the two ends of its desert line (`sandSea`);
  - gun-slot candidates: none within r + 11 px of the main line.

  The Vogelfrei `CityGen.generate` wrapper passes `railMargin: 80` with `W: 448`.
- **Measured at 448:**
  - The line is at x 98 in levels 1, 2 (the beach town and the boss ground), 3 and 6.
  - Trains run at 98, level 1's stations stand at 115 and the train sheds moved with the line.
  - Levels 1, 2, 3 and 6 fly to their bosses and on without an error.
  - No gun slot stands by the main line. One flak at x 293 in level 3 stands beside the yard's outer track (x 281); it was already there on main at 448 and is not part of this change.
- **At 224:** unchanged. Generator hashes, Enigma 213, fixed seed 41, smoke, Survival 141 and composer 112 all pass.
- **Tests:** `tests/vogelfrei.mjs` section 9, 4 checks (38 in all).
