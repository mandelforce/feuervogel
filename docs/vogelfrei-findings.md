# Vogelfrei: the wide world in the real game

Owner, after playtesting the demo page (`tools/widescroll.html`): "proportional camera feels best", then "use the vogelfrei link in the settings menu for everyone and a demo level based on the actual game".

**The demo:** Settings > Vogelfrei demo > Open, at the title, on every build. It flies Campaign level 1 in a world 448 px wide, twice the screen, behind the unchanged 224 px playfield. The screen slides sideways with the ship by the proportional camera: with the ship at the left edge you see the far left of the world, in the middle the middle.

It is a demo, not a mode. It runs as a practice run, so it is unranked and sends no play data. It writes no resume save, ends after its level, and leaves nothing at 448 behind. `tests/vogelfrei.mjs` checks all of that.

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
  - `endEnigmaLevel` ends the demo at the title.
  - `toTitle` calls `vfOff()`, which puts `W` back at 224 and clears the terrain caches.
  - `saveResume` and `snapNow` do nothing while the demo runs.

## What a full level showed

Levels 1, 3, 4 and 6 were each flown from start to boss at 448, by fast-forwarding the simulation with an immortal ship sweeping across the world. Level 1 was also flown to its end. No level threw an error.

| Level | The flight | The boss | Fit for the wide world |
|---|---|---|---|
| 1 Islands | Carrier sea, island airbase, beach, farmland, forest: all fill 448 | Iron Leviathan at sea, centred at x 224 (it is placed at `W / 2`) | **Good: the demo's level** |
| 3 The Long Night | Fills 448 at night | Night Hammer on rails fixed at x 55 and 169 (`ENIGMA_ARENA`): the arena sits in the left half | Arena needs reworking |
| 4 The Iron Forest | Cliffs and forest fill 448 | Ravenhold castle at x 112; its ground (legacy castle code) is laid out for 224, the right half plain cobbles | Arena needs reworking |
| 6 The Harbour City | Harbour and city fill 448 | Black Fortress on the airfield apron, which the generator still builds 224 wide | Arena needs reworking |
| 2 Sea of Sand | Not flown: its builder (`sandSea`) is 224 wide inside whatever W it is given | | Generator work |
| 5 The Winter Line | Not flown: the generator cannot paint the pass into the gorge at 448 | | Generator work |

**What carries over without work:**
- The generated ground.
- Waves: they already spawn across `W`, so they now use the whole width.
- Aimed fire, bullets leaving the world, the player's bounds, pickups.
- A boss placed at `W / 2`.
- The HUD, messages and menus.

**What needs a decision or work, level by level** (the plan for all of it: `docs/vogelfrei-plan.md`):
1. **Boss arenas.** Anything placed at a fixed x (112, rails at 55/169, the castle) or built 224 wide stays in the left half. Each arena needs centring at 224 or rebuilding at 448. This is the largest item: one boss at a time.
2. **Waves arriving off screen.** With the proportional camera half the world is out of view, so a wave can arrive and leave unseen. The frenzy's waves already come at the screen (`vfInView`: built as at 224 and moved by the camera; their planes use the screen's sides), and nothing beyond the screen's sides can be hit. The director's own waves still spread across the world: after playtesting, the same treatment for some or all of them is a design decision.
3. **The generator's 224-only builders:** level 2's desert (`sandSea`) and level 5's gorge. Each needs its width opened up in `tools/citygen.js`, with the Node tests guarding the 224 output.
4. **Resume.** A wide run cannot be saved yet. The snapshot would need the width, and restoring it the world canvas.
5. **Two players.** Both ships share one camera, which follows player 1. Player 2 can fly off screen. It needs a rule (follow the midpoint, or hold the two together).
6. **Performance.** The ground is painted twice as wide, which is the known cost on phones. This needs measuring on a real phone before more levels go wide; a headless desktop is not a phone.

## The tests

`tests/vogelfrei.mjs` (15 checks, in CI with the other browser tests):
- the entry, at the title only;
- level 1, unranked, the plan 448 wide, the canvas 224;
- the camera at the left edge, the middle and the right edge;
- the screen showing the world canvas at the camera's offset;
- a drag past the old right edge;
- 3,000 steps without an error, with enemies across the width;
- the frenzy's planes starting at the screen;
- no resume record or snapshot;
- the end at the title, back at 224;
- quitting;
- the Campaign afterwards at 224.
