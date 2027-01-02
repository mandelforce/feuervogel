# Tests

## Local test server

```
python3 scripts/devserver.py [folder]
```

Serves the folder (default: the current one) on port 8080, always the same address, whichever branch or worktree you test. It stops its own earlier run first, so there is only ever one server, and it sends no-store headers so a phone never shows an old copy. It prints three links: this computer (`http://localhost:8080/`), the phone link by computer name (`http://<name>.local:8080/`, which survives IP changes) and the phone link by IP. All of them count as test builds: scores stay on the device and nothing goes to the live leaderboard.

## Unit tests (run automatically)

`worker.test.mjs` checks the leaderboard Worker's rules with a fake database: name limits, the 2-continue cap, Stage-1-only Campaign ranking, score plausibility, rate limits, allowed origins and ISO week labels. It needs only Node 20, no browser:

```
node --test tests/
```

If you change `worker.js`, run this first. The tests check the rules, not live data.

## Smoke test (runs automatically)

`smoke.mjs` runs through GitHub Actions on pull requests that change the game. It loads the game on desktop and phone sizes, checks the title screen, plays Stage 1 for a few seconds and fails on any error or missing file.

### What runs when

The workflow (`.github/workflows/smoke.yml`) runs its checks as parallel jobs, and on a pull request only those that the changed files need. `scripts/ci-select.mjs` holds the rules:

| Changed | Checks on the pull request |
|---|---|
| Documents, settings, tests run by hand | none |
| `demos/threejs/`, `feuervogel3D/` | the 3D version's quick test (`threejs-ui.mjs`) and its offline test (`threejs-offline.mjs`, about 45 s, with a server of its own: stored once opened online, played with the server gone) |
| `index.html` | unit tests, embedded copies, and the smoke, layout, Enigma Run, Fortress Run, jitter, Retro Run, Vogelfrei and quick 3D tests |
| `tools/citygen.js`, `tools/sortie-compose.js` | the same, plus the city generator, the composer and the Daily Sortie test |
| A CI test's own file | that test (for `threejs-demo.mjs`, the quick 3D test) |
| The workflow, or a file no rule knows | everything |

Every check, with the full 3D test (`threejs-demo.mjs`) and the performance check, runs nightly on `main` if it changed that day, and by hand: Actions > Smoke test > Run workflow, on any branch. Merging to `main` starts no run of its own. The `smoke` job at the end passes when no check failed (the performance check apart). To see what a change would run:

```
git diff --name-only --no-renames origin/main | node scripts/ci-select.mjs
```

## Layout test (runs automatically)

`layout.mjs` loads the game at 16 sizes, from iPhone SE to iPad and desktop, five of them as the Home Screen app (edge to edge, no frame), and checks that:
- the playfield fills the screen edge to edge on phones,
- it is centred,
- it stays clear of the notch and home bar,
- the page never scrolls,
- the Nova and menu buttons are on screen during play,
- turning the device and back keeps the same size.

Headless browsers report no safe-area insets, so the test simulates them by adding the `--t-sat` and `--t-sab` CSS variables to every inset (they are never set on a real device). It simulates the Home Screen app by adding the `standalone` class that the page sets itself when launched from the icon. Serve the folder, then:

```
node tests/layout.mjs                # check every size
node tests/layout.mjs --shots out/   # also save a screenshot per size
```

It cannot reproduce everything. Check a real phone too, especially from the Home Screen icon (iOS standalone mode), after a layout change.

## Resume tests

`resume.mjs` plays Stage 1 in a real browser page, sends the page to the background like a phone does and reloads it. It checks that the save survives coming back to the page, is refreshed while playing, that the game comes back on the exact frame it was paused on and carries on after the countdown, that a save from an earlier hidden build still resumes (as a stage restart), and that a save from another version is ignored. Serve the folder, then `node tests/resume.mjs`.

`resume-exact.mjs` checks that a saved snapshot really is exact. The bot flies a scenario to a frame, the game saves its resume record, and the same run plays on, writing down the whole simulation (the ship, every enemy and boss part, bullets, items, timers, random streams) every 60 frames. A fresh page loads the record the way a reloaded browser does and plays the same frames; every sample must be identical. It covers the six Campaign levels (1 to 6), the old Stage 1 to 6 starts, the bosses, two players and Endless, each saved at two places. It uses the plain bot, which keeps no state between frames. **A resume test that flies with `SF.human` must carry the bot's held arrows across:** `SF.humHeld()` in the saving page, `SF.humHeld(h)` in the fresh one after `resumeRun`. `human()` replays its last decision for up to `lag` frames, so without them the fresh page steers differently until its next decision frame, and the run looks inexact when the game is not (`daily.mjs` and `fortress.mjs` do this). Needs Playwright (see `balance.mjs`); serve the folder, then:

```
node tests/resume-exact.mjs                    # all scenarios (a few minutes)
node tests/resume-exact.mjs --only=level5      # scenarios whose name contains this
node tests/resume-exact.mjs --sample=1 --after=120   # compare every frame for 120 frames, to find where a difference starts
```

If a difference shows up after you changed the game, the usual cause is new state that the snapshot does not save: add it to `takeSnapshot` / `snapApply` (see "exact resume" in `index.html`), or make it a named function if it is a delayed callback. Weather and birds draw from the free random stream and are left out of the comparison on purpose.

## Replay test (runs in CI, blocking)

`replay.mjs` plays eight fixed scenarios with the bot and compares score, stage, lives, kills and more with `golden.json`. Together they cover all six bosses, Easy, Normal and Hard, a run where the bot can die and continue, Endless, two-player, and a run saved and resumed the way the game does after a page reload. It catches any change that alters how the game plays or scores. Run it while the folder is served (`python3 -m http.server 8000`):

```
node tests/replay.mjs            # compare
node tests/replay.mjs --update   # write new expected values
```

Only use `--update` after a change that is *meant* to alter gameplay (balance, spawns, scoring), and say so in the commit. For a refactor, any difference is a bug.

`golden.json` flies the old campaign (stage numbers, what Retro Run plays). The Campaign's own levels have a separate baseline, `golden-enigma.json`: three scenarios in `SF.ENIGMA_SCENARIOS` (level 1 on Rookie with the bot able to die, level 3 on Ace, level 4 on Veteran with both Sowers), each stopping before the level's boss. They use the game's real settings (gun speed 90, point-blank fire), not the pinned old ones. They have no isolation or terrain checks (those stay with `golden.json`) and are run by hand, not in CI. Refresh the file on purpose after a change to the Campaign's spawns or balance (see `docs/encounter-director-plan.md`):

```
node tests/replay.mjs --enigma            # compare with golden-enigma.json
node tests/replay.mjs --enigma --update   # write golden-enigma.json
```

How it stays repeatable: the game plays each run from a seed (`runSeed`; test builds can force one with `window.__forceSeed`, which `replay.js` does), each scenario runs on a fresh page, and the frame loop is switched off so only the replay moves the game. Page-level `Math.random` is still seeded for the cosmetic randomness at load.

Each result also has a `trace`: a checksum of the simulation (the run's numbers, the seeded random stream, the ships, every enemy, boss part and bullet) every 500 frames. When a run differs, the test names the first 500-frame stretch where it went another way, which narrows down where a change went wrong.

Isolation checks: the runner also replays the Hard scenario under another page-level random seed, with the speed setting `lowFX` forced on, and with a frame drawn every 250 frames, and requires the identical result (drawing must also not throw). This guards the rule that sound, visual effects, weather and drawing never change how a run plays. Comparing the drawn pictures themselves doesn't work, because terrain painting runs on a time budget. The viewport size is fixed (stored in `golden.json`), and every result records the playfield height `H`, because the game sizes `H` from the window layout and `H` changes how the game plays. If `H` differs, the test says so and stops: that is a different machine or layout, not a gameplay change. (A borderless 400x700 window gives the same `H` as CI; a window with a 2px border does not.) 

Without Node, the scenarios also run in a browser on a local build: open the game in a window whose playfield height is 408 (a 400x700 desktop window, or 800x1430 in the Claude Browser pane: narrower than 768 there counts as a touch phone, which switches off two-player), then in the console, on a fresh page per scenario:

```
__sf(await (await fetch('tests/harness.js')).text()); __sf(await (await fetch('tests/replay.js')).text());
SF.replay(SF.SCENARIOS[0])   // compare with tests/golden.json
```

It also fingerprints the terrain of all six campaign stages (what is under every sampled spot, hashed). The campaign world comes from fixed-seed hash noise (seed 1944), so these hashes must never change by accident. Terrain painting is time-budgeted per frame, but that only affects the pictures, not the simulation: the replay result is identical on a simulated slow machine.

CI also runs `node tests/replay.mjs --terrain --warn`, which checks only the campaign terrain and shows a yellow warning (never a failure) if it changed.

`golden.json` comes from CI: run the workflow by hand (Actions > Smoke test > Run workflow, on your branch) and copy the printed block between `GOLDEN-BEGIN` and `GOLDEN-END`; the same run prints machine details (`--diag`). CI results have been identical across runs, and a local run (Node, a 400x700 window) gives the same numbers. The CI step is blocking: a change made on purpose to how the game plays (balance, spawns, scoring) must refresh `golden.json` in the same pull request and say why; any other difference is a bug, and the PR stays red until it is fixed.

## Enigma Run test (runs in CI, blocking)

`enigma.mjs` checks the plumbing of the Enigma Run mode (`docs/enigma-world-spec.md`): every level's sortie is well formed and rebuilt identically; Settings > Enigma Run opens the level picker and starts the chosen level; an Enigma Run level never counts (board eligibility, best score, loop count); it is saved and resumed as `{level, seed}`; at its end the run flies on into the next level with its score, lives, Novas and weapon (after the last level, 6, the congratulations and the title; the harness's `SF.run` stops at a level change and returns `next:<level>`); starting any run clears every terrain cache (it fills them with markers and looks for what is left); and an Enigma Run level played first leaves nothing behind: the Campaign scenario played afterwards **in the same page** equals `golden.json` (`replay.mjs` uses a fresh page per scenario and cannot see leaks). Serve the folder first:

Level 3 (The Long Night) has its own block: its night plan passes the generator's rules and holds the yard, airbase, forest, pylons and searchlight posts; the yard's tracks run on through the supergun's arena; ground types and pixels are the plan's; the local night rule; route objects; the weather plan's mist; the same ground after a resume; and a bot flight that meets trains and manned searchlight posts, reaches the boss and returns to the picker.

Level 5 (The Winter Line) has its own block: its plan passes the generator's rules and covers 70 chunks; it begins over the frozen sea with U-boat holes and places to break through; the mountain village (no green), the frozen lake with its huts and ice road; ground types from the plan; the plan reaches 48 chunks past the level's end as the train boss's gorge arena, the four tracks running through into it (chasm 'ravine', viaducts 'railbridge') with no buffer stops. Flown by the bot: U-boats in the ice and a break through it, the train boss called once the gorge fills the screen, the boss comes, its trains keep to their own viaduct and the supply trains to the outer tracks, and the level returns to the picker. A second block checks that a gallery covers its outer track and nothing beside it, that the explosives car's blast wrecks the car coupled to it, and the avalanches: an open cornice's slide buries the supply car on its track and leaves a mound that stops the next train, a car under a gallery is safe, an explosives car breaks the cornice above it, a boss train smashes a supply car on its track, a supply train on the bridge follows its curve to the other outer track, and a car destroyed over the chasm falls with the car coupled to it. In flight, a supply train is sent to a bridge as it comes into view and crosses it.

```
node tests/enigma.mjs            # all checks; prints only failures and the number that passed
node tests/enigma.mjs --verbose  # also print every check that passes
node tests/enigma.mjs --bench    # also print chunk build times per level, and level 6 by template (pixel pass and features apart)
node tests/enigma.mjs --pixels   # also compare finished Campaign chunks (pixels and features) with tests/enigma-pixels.json
```

It also checks that level 6's ground is identical on a fresh page, after a Campaign run in the same page, and after a resume. It also checks level 1's opening on the carrier: the deck start, lift-off, launches, deck guns that can be destroyed, the shrink and slide-off, and the director taking over afterwards. `--pixels` is a by-hand check (canvas blending can differ between browser builds, so it is not in CI): run it before and after any change to shared terrain code (`drawFeatures`, `pixelColor`, the city functions), because the replay test's terrain fingerprint sees only terrain types. `--pixels --update` rewrites the file and is only for a Campaign look change that is meant.

`contact.mjs` writes screenshots of each level at several points along it, for looking at the ground by eye:

```
node tests/contact.mjs OUTDIR        # all six levels, 8 points each, plus an HTML sheet per level
node tests/contact.mjs OUTDIR 6 12   # level 6, 12 points
```

`carrier-shots.mjs` films level 1's opening on the carrier: the playfield at chosen frames after the level begins, with the bot flying (immortal):

```
node tests/carrier-shots.mjs OUTDIR              # frames 0, 40, 100, 140, 170, 230, 330, 480, 700, 1000, plus an HTML sheet
node tests/carrier-shots.mjs OUTDIR 0,60,120     # chosen frames
LOOP=1 node tests/carrier-shots.mjs OUTDIR        # level 1 as the Campaign's first loop: the flyover over the carrier
```

## Fixed seed test (runs in CI, blocking)

`fixed-seed.mjs` checks that the Campaign is the same for every player. It flies every level for 3000 frames with the bot in two fresh pages whose own `Math.random` differs (standing in for two devices) and requires the same seed (1944), a frame count starting at 0, the same spawns (type, frame, place), the same score and the same end state. A practice start of a level must play the same as its Campaign start, and a level reached by finishing the one before must start the same stream. Endless must still get a new seed every run. And the timetable: every level flown to the boss by a bot that shoots everything and by one that never fires must get the same spawns from the director (type, frame, place, logged through `ttGhost`) and the boss at the same frame. And the per-enemy streams: every level flown 3000 frames with the ship held still (it never fires, picks nothing up and can't be hit), once killing nothing and once killing the first 12 lone fighters and Heavies on screen, must give every other enemy the same path and timers (every number on it, every 10 frames). Troops (they run from explosions) and planes that scattered because their leader was shot are left out as designed reactions. Pods in levels 1, 3 and 5, shot as soon as they show or a second later, must drop the same items. CI runs it after `enigma.mjs`.

The timetable's numbers come from the bot on today's reactive director (build 1.2.5.19): `TT_LIFE` from a bot that never fires (Heavy 720 frames, Bomber 810, Sower 1204, fighters about 250; the Pfeil never leaves unshot, so its life against the bot, about 600); `TT_ENC` from the encounters' median length against the bot (First Contact 1364, Formations 720, the Shadow Wing 2864); `TT_AIR` from the highest number of planes up at an air wave on any level (Rookie 16, Veteran 18, Ace 20: it skips 21 of 1591 waves, 11 of them on Ace in level 4); `TT_BOSS_SUB`: 20 s and 35 s after the flagship appears, on every difficulty (owner).

```
node tests/fixed-seed.mjs
```

## Rookie test (run by hand)

`rookie.mjs` checks the Campaign's Rookie easing (`RK` in `index.html`): the ship starts at weapon level 4 with three super steps; once it is off the carrier's deck a Scatter orb that never changes drops in front of it and starts the frenzy; the carrier's deck guns never fire (they still do on Veteran). Then it flies levels 1 to 6 and level 4 of the second loop for 60 seconds on Rookie and on Veteran and compares: never many more than 26 bullets at once on Rookie (the Sower's mines apart), fewer of the Sower's mines, under 60 % of Veteran's bullets, no more ground guns and at most half the hidden ones, and at most about one fighter in three cleared to fire. Last, the bosses: level 2's fortress fires no mortar on Rookie (it does on Veteran), and level 4's castle has half its ground guns (7 bunkers, 6 hatches, 5 AA towers; all of them on Veteran). And every level's boss, in both loops, has the same hit points on Rookie as on Veteran. Prints only failures and a count; `--verbose` also prints the numbers per level. Serve the folder, then:

```
node tests/rookie.mjs
```

## Super weapon test (run by hand)

`superweapon.mjs` checks the super weapon ("level 8"): four pickups at level 4 fill the super steps (250 points each, then 1000 as before), another weapon or a hit clears them (a hit at level 4 or above leaves level 3), the super form lasts 660 frames, extra planes attack while it lasts (and only then, without touching the random stream), a pickup refills it and it then cools down to level 4, each gun fires its super form (Scatter 13 darts, Lance with four flank bolts, Seekers 10 missiles and a super laser, a stronger Arc table) and shoots down a basic fighter, and big enemies and boss parts take the weaker `bd` damage, the HUD, aura and glow draw without errors, and the steps carry into the next level and a snapshot.

```
python3 -m http.server 8000
node tests/superweapon.mjs
```

## Shadow Wing test (run by hand)

`wing.mjs` flies the Shadow Wing's fight in all six Campaign levels, each twice (as it is, and with a very tough wing so the whole sequence plays), and checks: the right ship and hit box for the level (levels 7 and 8 reuse the ships of 6 and 1), the states in the order of the ship's sequence, no state starting while its own shots are still in the upper half of the screen, every shot starting within 12 px of one of the ship's muzzles, and no page errors. It also checks that Retro Run still gets the old wing. It prints the peak of the wing's own bullets and how long the fight lasted. It does not use `golden.json` (there is no Enigma Run baseline; see ARCHITECTURE.md).

```
python3 -m http.server 8000   # in another terminal
node tests/wing.mjs
```

## Encounter director test (run by hand)

`encounter.mjs` checks the encounter director (`docs/encounter-director-plan.md`). For now it plays The Anvil, started by hand with `encStart('anvil')` in level 2, because level 1's carrier opening holds encounters. It checks:
- every event is dispatched once, in order, on its frame;
- what an event makes is tagged, and the pod never counts toward completion;
- the encounter ends `done`, then rests;
- the held timers (air waves, pods) keep their value and resume from it, while the ground timer runs on;
- Rookie skips the second formation;
- pause, `world.quiet`, the carrier and the Shadow Wing freeze its clock, and a death doesn't;
- the boss ends it (`boss`), and a new level clears it;
- it never starts outside the Campaign, or twice;
- a snapshot can be taken mid-encounter, and the readout draws;
- the soft bullet budget: with the screen at the budget a gated shooter (the Heavy) waits, the Sower's aerial mines don't count, with room again the whole spread fires, and a delayed volley's reservation lasts until its last bullet.

It also plays Flak lane: only flak is placed, one gun on each side with a lane between them (a plan's free gun site first), or it is called off before its formations; the formation waits until the guns are on screen; the strafing run follows from the other side, but not on Rookie; it never starts over the sea; and a flak verb that can place nothing makes nothing. And Bomber screen: its Bomber, three dives and a strafing run on their frames (two dives and no run on Rookie), every spawn timer held, and a Bomber nobody can kill leaving the screen so the encounter still ends. And the Sower Window in level 4: ordinary encounters wait while a Sower is up; the level's first Sower doesn't open it; it opens the frame after the second Sower settles, once, not for its partner; it makes no Sower or Wing; air waves stay held and resume; and the Sowers lay the same mines, drop the same bombs and call their partner as in the same run without it.

It also checks the Shadow Wing's encounter, the one the Campaign plays for real: in level 2 the director opens it where the Wing used to come, with the Wing; it holds nothing (air waves, ground units and pods go on); the Wing stays 2500 frames (about 15 s more than the old 1600) before it flees, and the encounter ends when it is gone; Retro Run keeps the old Wing with no encounter; in level 1 it comes after the airbase island. With `?enc=all`, level 1 plays its layout in order: First Contact (sweeps, a destroyer and two PT boats on water, a dive, a strafing run, a pod), the Shadow Wing, The Anvil. And level 1's layout: no Drilling, at most one submarine before the boss (not before the island chain), and two from the flagship, at about half and a quarter of its health.

`resume-exact.mjs --only=anvil`, `--only=flaklane`, `--only=bomberscreen` `--only=sowerwindow`, `--only=shadowwing` and `--only=firstcontact` check runs saved in the middle of each encounter.

```
python3 -m http.server 8000   # in another terminal
node tests/encounter.mjs             # prints only failures and the number that passed
node tests/encounter.mjs --verbose   # also print every check that passes, with its measured values
```

On a local build, Settings > Show FPS adds a third line while an encounter runs: `ENC anvil RUN 312 OWN 4 B 19/22` (id, state, clock, counted enemies, enemy bullets / soft budget). For a few seconds after the end it shows the end reason, the clock, the frames over budget and the peak. To try one by hand:
- **On a PC:** open the console and run `__sf('encStart("anvil")')` during a Campaign level.
- **On a PC or a phone:** add `?enc=anvil` to the address. The encounter then starts by itself once per level, as early as it may: it waits in `hold` through level 1's carrier opening. On a local build this works in the Campaign and in practice runs. On the live site (`https://mandelforce.github.io/feuervogel/?enc=anvil`) it works only in practice runs, picked in Settings > Enigma Run, which never go to the leaderboard; a ranked Campaign run ignores it.
- **For a phone with a local build:** serve with `python3 scripts/devserver.py` and use the **by IP** link it prints, for example `http://192.168.1.20:8080/?enc=anvil`, with the phone on the same Wi-Fi. The `name.local` link isn't treated as a local build by the game's check (`LB_TEST` matches home-network IP addresses, not `.local` names), so the switch is treated as on the live site there (practice runs only).
- **All with one link:** `?enc=all` plays one encounter per level, a fixed tour through the Campaign: level 1 its layout (First Contact right after the carrier, then The Anvil from the farmland on; the Shadow Wing comes between them, as in every run), 2 Flak lane, 3 Bomber screen, 4 Sower Window, 5 The Anvil, 6 Flak lane. A practice run flies on from level to level, so one run shows them all. Flak lane waits for land (6 opens over the sea), and the Sower Window waits for level 4's second Sower.
- **Knowing when one starts:** with the test link, a banner near the top names the encounter: `ENCOUNTER: FLAK LANE` for about 2.5 s as it starts, `<NAME>: WAITING` while it is held (for example during the carrier opening), and `<NAME>: DONE` briefly when it ends. It is drawn only with `?enc`; normal players never see it.
- Turn on Settings > Show FPS to see the readout as well.

## Drilling test (run by hand)

`drilling.mjs` checks the Enigma Run's Drilling (the three-barrel tank): its attack cycle runs aim, prep, fire, rest in that order, with a warning before and a pause after; it fires salvos of three shells while its turret sweeps; its turret takes many ordinary hits, an untouched one outlives a Nova and the next hits pop it, a full laser pops it at once (a weak laser frame does not); a turret popped during the warning ends the cycle. Its tank pits: three in level 2, two in each other level with a plan (level 1, 3, 4, 5, 6, 6), none in level 1, more than a screen apart. On a level 6 side street it stands still while it fires and turns back at the street's end. Flown through by the bot, it stands in a dug-in slot of level 2 and fires, and patrols a side street of level 6.

```
python3 -m http.server 8000   # in another terminal
node tests/drilling.mjs             # prints only failures and the number that passed
node tests/drilling.mjs --verbose   # also print every check that passes, with its measured values
```

## Survival test (run by hand)

`survival.mjs` checks the Survival mode (Settings > Survival): the entry at the title and the 448/224 width button; the start (HP 100, level 1, the wide world, unranked, no lives, one player); a hit costs HP (invulnerability, weapon and Talons kept) and HP 0 is game over with no continue and a lost run in `feuervogel-survival`; medals as XP, the level-up dialog (3 buttons enabled after about 400 ms, the clock stands, a real click applies a card); squadrons (a whole wave shot down drops one medal per plane, at most 3; a partly destroyed one none); the repair kit; the laser (no charge by holding still, C fires only at a full meter); 3,000 steps of flight; resume in the wide world; the boss at about 3:00; the 224 option; v0.2: the guns (start at Scatter 1, a gun card adds or levels, 3 guns and level 10 at most, the evolutions HORNISSE and GEWITTER, the offer always holding a gun card), enemy health by the run clock (svHpK), damage numbers, the supply crate (applied at once, the game waits until it is closed) and the boss's crate, level 2 (same guns and cards, HP topped up a third, run won after it) and the guns kept by resume; v0.7: medal XP by kind (bronze 1, silver 3, gold 10), the squadron, elite, Shadow Wing and boss medals, hits costing more as the clock runs, a boss's doubled health and the planes that join its fight; and nothing left behind in the Campaign afterwards. It takes about 20 seconds.

```
python3 -m http.server 8000   # in another terminal
node tests/survival.mjs             # prints only failures and the number that passed
node tests/survival.mjs --verbose   # also print every check that passes, with its measured values
```

`survival-balance.mjs` (run by hand, about 6 minutes a loop) is a measuring probe, not a test: a dodging bot flies a whole Survival run that can't die (HP stops at 1) and prints a table per level: when the boss came, how long it took, the ship's level at the start and end, cards and crate orbs taken, XP, medals by kind, the damage taken (and how much of it in the boss fight), and the guns; then where the medals came from and when evolutions happened. Use it before and after tuning Survival's numbers.

```
node tests/survival-balance.mjs                   # a loop 1 run with the plain dodging bot (Iron Forest route)
node tests/survival-balance.mjs --skill veteran   # a bot with human limits (rookie, veteran, ace: tests/skill-bot.js)
node tests/survival-balance.mjs --loop --route 5  # a loop 2 run, the Winter Line
```

## Büchse test (run by hand)

`buechse.mjs` checks the Enigma Run's Büchse (the long-range marksman tank): its cycle runs track, aim, lock, rest in that order, with 36 ticks of aim and 18 of lock; it halts in its lock and its aim stays frozen there; it fires one shell a cycle, from the muzzle, down the locked line, at twice the enemy shell speed. Where it aims: on Veteran at the ship (a ship that holds still is hit, one that moves off at the lock is missed), on Ace a little ahead of a moving ship. Its turret takes many ordinary hits, an untouched one outlives a Nova and the next hits pop it, a full laser pops it at once (a weak laser frame does not); a turret popped in the lock ends the cycle (no shot, the tank drives on). The muzzle spot it fires from matches the drawn bore at all 16 turret headings. Its side emplacements: two in levels 2 to 6, none in level 1, at the screen's edges, 520 rows apart and 420 from the tank pits, the same each time. No animals on the big guns: level 1's tank pits keep clear of its paddocks with cows, and cows and sheep put on a Drilling and a Büchse walk off them. Animals and water: deer bolting towards the sea and sheep and cows grazing at the shore stay out of it, and a sheep put in the water drowns. Flown through by the bot on level 3, a Büchse comes up dug in at an edge, lying across the screen, aims and fires.

```
python3 -m http.server 8000   # in another terminal
node tests/buechse.mjs             # prints only failures and the number that passed
node tests/buechse.mjs --verbose   # also print every check that passes, with its measured values
```

## Pfeil test

`pfeil.mjs` checks the Enigma Run's Pfeil (the fast dart that circles) and the Kolibri (the old hunting Pfeil, kept but not spawned): a lone Pfeil (flown five times, with five run seeds: one flight is a single sample of a chaotic path) flies at its cruise speed, goes off the screen on its circles and always comes back, never beyond its cull margin, shoots along its nose after a flare, and breaks away before it flies into a ship; a formation has the leader and 2 or 4 wingmen in their slots, only the leader wears the yellow skin, one member at a time starts a burst, a shot down leader is replaced by a wingman, and shooting down all pays the bonus; the spawn gives a single Pfeil from level 3, 2 wingmen from level 4 and 4 from level 5; the Kolibri pair and its formation still fly.

```
python3 -m http.server 8000   # in another terminal
node tests/pfeil.mjs             # prints only failures and the number that passed
node tests/pfeil.mjs --verbose   # also print every check that passes
```

## Vehicle jitter test (runs in CI, blocking)

`jitter.mjs` plays every Campaign stage and every Enigma Run level (1–6) with the bot for 9000 frames each and watches every road vehicle (tanks, trucks, armoured cars, carts) frame by frame. It fails when one

- **swings**: its heading turns more than 0.2 rad and back within 8 frames (the sprite flicks to the side and back: a vehicle reading its road per whole row, then stepping),
- **wobbles**: it moves sideways more than 0.6 px and back within 8 frames (a shake),
- **jumps**: it moves more than 2.6 px in one frame (a snap onto another road or route).

A real turn (a corner, a side road, a patrol's end) turns once and stays, so it never counts. The game's guards are `steer` (a vehicle turns at most `VEH_TURN` a frame) and `capStep` (one frame's move at most `VEH_STEP` times its speed, Enigma Run only); a new kind of vehicle or road should move through them. About a minute:

```
node tests/jitter.mjs              # all stages and levels
node tests/jitter.mjs --frames N   # frames per stage
```

## City generator test (runs in CI, blocking)

`citygen.mjs` runs the settlement generator (`tools/citygen.js`, the code behind the city lab `tools/citylab.html`) for 100 seeds of every density curve the lab offers, with and without damage, in Node (no browser). Every plan must keep the hard rules: no overlapping buildings, every house fronting a street, every tank carriageway joined to the main road, churches spaced out, and the same seed giving the same plan. It also sweeps Enigma level 3's whole plan (30 seeds: every rule and every part: yard, airbase, forest, power line, searchlight posts), sweeps Enigma level 5's winter ground (180 plans of the frozen sea, the harbour in its bay, the mountain village and the level's first part: every rule; pack, floes and fast ice with two ice holes a U-boat fits in and a place to break through; open water in the harbour with ice only along its quays; the frozen sea never meeting the harbour's water; the mountain village's mountains and parts (chapel, sawmill, cable car, ski jump, chalets, terraces); bare trees, white roofs, a frozen river, no palette leak; same seed same plan; bands equal whole), sweeps its gorge finale (12 plans: the arena's length, the gorge open before the level's end, unbroken tracks, the chasm in every row, galleries clear of the boss trains' room, cornices, spurs and bridges), checks the cloud types (deterministic and visible, shadows only for the solid ones), prints plan time and density error, and checks that the copy of the generator in `index.html` is current (refresh it with `node scripts/embed-citygen.mjs`).

```
node tests/citygen.mjs
node tests/citygen.mjs --shard 2/4                 # every 4th check, from the 2nd (CI runs shards 1/4 to 4/4 side by side)
node tests/citylab-shot.mjs OUTDIR [seed]   # screenshot of the lab and the raw town map (serve the folder first)
```

The lab itself is opened in a browser (`http://localhost:8000/tools/citylab.html` while the folder is served): seed, settings, overlays (streets, tank routes, gun slots, ground kinds, chunks, a game-sized screen), the rule checks, painting speed per chunk and a seed sweep. The Daily Sortie ground panel composes a day as the game does (kit, flavour, sub-seed, ground dials on or off), can force one dial to its lowest or highest value, shows and edits the segment list, paints a six-seed contact sheet and sweeps seeds with the plan rules and the structures limit per stretch. Saved sets keep every setting in the browser, with JSON export and import.

## Performance test (runs in CI, warning only)

`perf.mjs` checks how the game runs on slower phones. It slows Chrome's CPU down 4x ("mid-range phone") and 6x ("older phone"), plays with the bot on a phone-sized touch window, and measures: the cost of every frame (average, p95, p99, worst), frames over the 16.7 ms budget, the real frame loop (fps, hitches, whether lite mode switches on), start-up time, heap growth over a long run (leaks), and page weight. The table appears in the CI job summary; changes against `perf-baseline.json` raise yellow warnings and never fail the build.

```
node tests/perf.mjs            # measure and compare (serve the folder first)
node tests/perf.mjs --update   # print a new baseline
```

The slow-down scales main-thread work only, not the graphics hardware or memory speed, and CI machines vary, so use it for regressions and trends. Confirm anything important on a real phone.

**On a real phone:** Settings > Show FPS now shows `FPS 60 MAX 18 WORK 5` at the bottom of the screen: frames per second, the longest gap between two frames in the last 5 seconds (what you feel as a hitch; over 34 turns red) and the longest time the game itself needed for one frame. A normal FPS with a big MAX means stutter. `LITE` in front means the game switched to its reduced-effects mode on its own.

`perf.js` holds the measurements, so they also work by hand in the console (`SF.perfSteps()`, `await SF.perfLoop()`, `SF.perfMemory()`).

## Frame-time profiler (run by hand)

`profile.js` shows which functions use the time in `update` and `render`, and what the slow frames are doing. Local builds only. Serve the folder, open it in the browser, and paste into the console:

```js
__sf(await (await fetch('tests/harness.js')).text());
__sf(await (await fetch('tests/profile.js')).text());
const r = await SF.profile({ diff: 1, stage: 1, frames: 4000 });   // takes about 30 seconds
r.update; r.render; r.top; r.spikes
```

Times are in milliseconds on the machine you run it on, so run it on a phone for numbers that matter. Functions called more than 40 times per frame are not timed one by one (the timing would distort them); they are listed in `hotNotTimed`. The profiler itself allocates, so treat spike counts as an upper bound.

## Balance bot (run by hand)

`harness.js` drives the game at high speed with a bot that dodges by looking a few frames ahead. Use it to check balance after changing weapons, bosses or stages. It only works on local builds (localhost, `file://`, `.test`), where the game exposes a `window.__sf` hook. The live site never has it.

The bot dodges better than people do, so hit counts and lives are best-case numbers. Boss times and bullet counts are good for comparing stages and weapons, and for before/after checks.

**In the browser:** serve the folder (`python3 -m http.server 8000`), open `http://localhost:8000`, and paste into the console:

```js
__sf(await (await fetch('tests/harness.js')).text());
SF.bossTime(1, 5, 'A');      // seconds to kill the Stage 5 boss on Normal with Arc
SF.bossDps(1, 6, 'L');       // boss damage per second, ship held under the core
SF.campaign(2);              // all six stages on Hard, one summary row per stage
```

Difficulty: `0` Easy, `1` Normal, `2` Hard. Weapons: `S` Scatter, `L` Lance, `H` Seekers, `A` Arc.

**Full report with Node:** `node tests/balance.mjs` prints the boss-time table for every weapon and a campaign summary per difficulty (setup steps are at the top of the file).

## Balance on the real Campaign (by hand or nightly)

`SF.start` and `SF.campaign` fly the old campaign (what Retro Run plays). START flies the Enigma levels (1 to 6), which share the difficulty table, weapons, bosses and rank but not the spawns or the Shadow Wing code, so tune and check balance on those: `startEnigma(8, true)` after `SF.start` starts them (`SF.run` returns `next:<level>` at each change), or use the scripts below.

The plain bot is too good (Rookie: zero hits), so `harness.js` has a fallible one. `SF.human(lag, react, force)` holds each movement decision for `lag` frames (8 is about 0.13 s), dodges the Black Fortress laser only `react` frames after its aim could be seen (15 is 0.25 s; the game draws a warning line from charge frame 60) and can pin one weapon (`'S4'`). Its hit counts are an index for comparing versions, **not** a prediction of how many hits a person takes. Also in `harness.js`: `SF.flyCampaign(diff, opts)` flies the whole real Campaign and returns the numbers below, `SF.laserTest(diff, react)` flies the Black Fortress alone, `SF.overrides({ bs: { 1: 1.0 } })` changes `DIFF` without editing the page, `SF.attrib()` counts enemy shots by shooter, and every entry in `SF.R.hits` now has `why` (the game's own cause, e.g. `flame` for the laser).

```
node tests/balance-real.mjs                       # table per difficulty, 4 runs each (about 4 minutes with 6 pages at once)
node tests/balance-real.mjs --baseline tests/balance-baseline.json      # and the change against the stored run (--strict: exit 1 on drift)
node tests/balance-real.mjs --overrides '{"fs":{"0":1.5}}' --runs 4     # try a setting before changing the code
node tests/balance-real.mjs --attrib --diffs 1                          # which shooters fill the bullet windows
node tests/balance-real.mjs --levels --diffs 1                          # and the worst bullet window, pre-boss bullets and hits for each of the six levels
node tests/balance-real.mjs --eval 'rankFor = st => ...'                # run code in the game's scope first, for changes that are not in DIFF
node tests/balance-real.mjs --save tests/balance-baseline.json          # after a balance change that was meant: refresh the baseline, with the golden.json
node tests/balance-checks.mjs [--runs 3]          # the checks below (about 2 minutes), exit 1 if one fails
```

Columns: **hits** bullets and rams that hit the ship (laser hits apart), **laser** Black Fortress beam hits, **top** the worst 10 s window of enemy bullets on screen before a boss (averaged over the six stages), **pre** / **bossB** the average before / during boss fights, **boss** seconds each boss lasted. With 4 runs the numbers move by about +-2 hits and +-1.5 on the window, so judge a change by several runs and by what the numbers do together, not by one figure. `balance-baseline.json` is the run of the version it was made with (the bands are wide on purpose, so it never blocks CI). `balance-encounter-phase0.json` is the same kind of run, kept as the before-picture for the encounter director (all three difficulties, 4 runs each; compare with `--baseline tests/balance-encounter-phase0.json`).

`balance-checks.mjs` holds whatever the exact tuning: at least 80 % of the Black Fortress beams are dodged by a ship that reacts after 0.25 s and after 0.4 s; every boss dies; Ace has at least 1.2x Rookie's hits (4 runs usually give about 1.8x) with Veteran's between them; the worst bullet window does not fall from Rookie to Veteran to Ace; the laser hits at most 1.5 times per run.

Balance lessons from the 1.2.5 pass: check which code path a test flies before trusting it (the old campaign and the Campaign have different Shadow Wing code); `SF.attrib()` finds the real source of a bullet window (it was the wing, 69 % of the shots in each stage's worst window); lowering enemy bullet speed makes more bullets stand on screen (about 12 % more), so a density cut needs fewer shots, not slower ones.

## Daily Sortie: kit probe and bot baselines (by hand)

Phase 0 of `docs/daily-sortie-plan.md`; the results are in its section 6.

`compose-probe.mjs` (Node only) asks what the three segment-native presets (`sandSea`, `ironForest`, `winterGorge`) tolerate: it generates plans from mutated segment lists (shuffled, new neighbours, a template twice, one dropped, lengths changed, the opener or approach broken) and reports throws, failed rules, wrong lengths and features outside their segment. It never fails; it measures.

```
node tests/compose-probe.mjs                     # all three kits, about 20 minutes
node tests/compose-probe.mjs --kit desert --group adjacent --seeds 80   # one kit, one group of mutations
```

`daily-baseline.mjs` flies levels 2, 4 and 5 (first pass and loops, all three difficulties) with the human bot in immortal mode and writes the flight gate's measures to `daily-baseline.json`: when the boss comes and how long it lasts, hits per minute, the worst 10 s bullet window, kills per minute, the longest stretch with nothing on screen, chunk and plan build times, and how long a flight takes. `--twice` flies each a second time in a fresh page and reports whether it repeats exactly (it does). Serve the folder first:

```
node tests/daily-baseline.mjs --twice --save tests/daily-baseline.json   # about 5 minutes
```

## Skill bots: rookie, veteran, ace (by hand)

Step 1 of `docs/skill-bots-brief.md`. `skill-bot.js` (loaded after `harness.js`, the same way) adds `SF.skill(profile)`: the harness bot with human limits as numbers: `see` (frames its view of bullets and enemies is behind), `hold` (frames a decision is held, via `SF.human`), `ahead` (lookahead frames), `track` (nearest bullets minded), `err` (aim and stick error from the bot's own seeded stream, growing with bullets in view), `nova` (`never`, `panic`, `well`), `greed` (px it leaves its place for a pickup), `seed`. Profiles: `SF.SKILL.rookie / veteran / ace`, and `neutral`, which is exactly the plain bot under `SF.human(0, 15)`.

`skill-bots.mjs` flies the six Campaign levels (each on its own, first pass), mortal (real lives, stops at the continue prompt) and immortal, each bot on its own difficulty (rookie Easy, veteran Normal, ace Hard), with several bot seeds per cell, and prints a table and PASS/FAIL lines: rookie dies at least as often as veteran, veteran as ace; a flight repeats in a fresh page; the neutral profile flies the plain bot's flight. It measures and always exits 0.

"As often" is deaths per minute flown (mortal) and hits per minute over the level (immortal), not the death count: with 2 lives nearly every mortal flight ends at the continue prompt, so counts tie at the cap, and an extra life earned by scoring gives the better bot one more death. `lives@boss` counts only the flights that reached the boss (`n`). With `see`, enemies that fly by heading and speed (no `vx`/`vy`: fighters, pods, wings, heavies) are carried forward along the motion measured between two snapshots; before, they were seen `see` frames stale and most deaths were rams.

```
node tests/skill-bots.mjs                         # own difficulty, 8 seeds, the checks (about 20 minutes, 2 pages at once)
node tests/skill-bots.mjs --cross                 # and every bot on every difficulty (about 1 hour)
node tests/skill-bots.mjs --daily 2026-11-14      # a Daily Sortie instead
node tests/skill-bots.mjs --levels 1,6 --bots rookie,ace --seeds 4 --no-checks --save out.json
```

## Sortie composer test (runs in CI, blocking)

`mountains.mjs` (Node only) checks the mountain stretches (`mountainStretches` in `tools/citygen.js`). On real composed mountain days of every kit, each built as a cliff and as an incline, it checks:
- the stretch reports no problem of its own;
- the rail runs through every row at a grade of 0.25 at most;
- the main road has one point per row, at most 2.5 px aside, on road pixels, off rock, at a grade of 0.5 at most, and joins the kit's road;
- flak slots stand on level ground, off rock, 20 px apart;
- the relief is the plain at both ends, with no rock in the seam rows;
- no building of the kit's is left inside;
- the same input gives the same plan.

It also checks the composer's share of mountain days.

```
node tests/mountains.mjs              # 8 days per kit, about 3 minutes
node tests/mountains.mjs --days 4     # fewer
```

`compose.mjs` (Node only) checks `tools/sortie-compose.js`: its hash is the game's `sortieHash`; the same seed gives the same sortie; every composed list of 10,000 seeds per kit keeps the kit's rules (opener, approach, who may follow whom, how often, how long, the total, encounter spacing); every middle template appears and the orders differ over 1,000 seeds; the daily seed (UTC day, kit by rotation, reroll table); the generator's plan of 300 composed lists per kit passes `CityGen.validate`, has the right length, holds every template's feature in its own segment and stays under the structures limit; and the copy in `index.html` is current. `kit-check.mjs` holds the plan checks it shares with `compose-probe.mjs`.

```
node tests/compose.mjs                 # everything, about 8 minutes (the winter plans take most of it)
node tests/compose.mjs --plans 30      # fewer generator plans per kit
node tests/compose.mjs --kit desert --verbose   # one kit, with example sequences
node tests/compose.mjs --shard 2/4     # as CI runs it
```

A kit's median plan time over its limit fails the test, except on GitHub Actions, where it is a yellow warning (the runners' speed varies too much).

## Daily Sortie test (runs in CI, blocking)

`daily.mjs` checks the Daily Sortie in the game (`docs/daily-sortie-plan.md`, section 8; since build 1.2.6.45 also the twists, section 8 of the test and plan 11.10: the draw, and each of the seven twists on its own day and off on a day without it): with the test link `?daily=YYYY-MM-DD` START flies that day's composed level (the composer's segments, the kit level's boss, not ranked), `&kit` and `&sub` force a kit and a sub-seed, and without the link START is the Campaign; the plan is the one Node makes from the composer's output and the ground types are the plan's; one sortie per kit flown to its end in two pages with different `Math.random` gives the same spawns, score and end, the boss dies, the Shadow Wing comes, every planned encounter runs to its end, and the run ends at the title; it never counts (board, best, loops, play data); a run saved mid-flight goes on exactly in a fresh page, and a record of another composer version is not resumed; and Campaign levels flown afterwards in the same page play as in a fresh page. About a minute:

```
node tests/daily.mjs
node tests/contact.mjs OUTDIR daily:2026-11-15 14   # contact sheet of that day's sortie (daily:DATE:KIT:SUB:TWIST forces a kit, a sub-seed and a twist, empty fields keep the date's; the night's dark is drawn full)
```

## Fortress Run tests (run automatically)

The Fortress Run's rules are a pure file, `tools/fortress.js`, and `fortress.test.mjs` checks them in Node, with the unit tests:
- the save state's shape and validation;
- briefs that are deterministic and independent of earlier outcomes;
- that no function changes its input;
- that an outcome applies once;
- that every brief composes, the same way twice;
- that its hash matches the composer's;
- that the copy embedded in `index.html` is current. It fails while that copy is old; refresh it with `node scripts/embed-citygen.mjs`.

`fortress.mjs` checks the game's side in the browser (CI, blocking, under 20 s). It covers:
- the hub, reached from Settings > Fortress Run at the title;
- a new run's difficulty;
- a sortie that is tagged with its mission, never ranked, has no continues and flies at the run's difficulty, while the player's own difficulty stays saved, even when Settings are saved mid-sortie, and comes back at the title;
- the three ends, each applied once: cleared, lost and withdrawn;
- a sortie that never reported back;
- restart from the pause menu;
- an exact resume in a fresh page;
- nothing left behind for the Campaign or a Daily Sortie flown afterwards.

The resume check turns audio on in both pages, as a real Resume tap does: with audio on, a composed sortie's sound code can draw from the simulation's random stream (`docs/fortress-run-assessment.md`, section 7).

```
node tests/fortress.mjs
```

## Fortress Run playtest (by hand)

`fortress-playtest.mjs` flies Fortress briefs of every challenge level in the real game with the harness's fallible bot. The bot is immortal, so every flight ends, and the hits a mortal ship would take are counted. The test prints each flight and, per level, the mean hits per minute, with the rank correlation between the rating's points and those hits. With `--json` it writes every flight with the rating's parts, so the weights in `Fortress.CHALLENGE` and `CLIMATE_HITS` can be fitted again. Fit on one range of seeds and check on another (`--seed0`). Six flights per level take about 35 minutes.

```
node tests/fortress-playtest.mjs --per=6 --json=flights.json
node tests/fortress-playtest.mjs --per=6 --seed0=5001
```

## Composer fingerprint (unit test)

`compose-fingerprint.test.mjs` pins what the composer gives for every date of 2026 and 2027, and for 40 seeds per kit, against `compose-fingerprint.json`. Extending `composeSortie` with optional arguments must not change it. Refresh it only when a change to what a date gives is intended, and then also raise `SortieCompose.VERSION`:

```
UPDATE_FINGERPRINT=1 node --test tests/compose-fingerprint.test.mjs
```

## Daily Sortie flight gate (by hand)

The Daily Sortie dialog has a level picker (for everyone, since build 1.2.6.48): a date with arrows; the kit, light, twist, flavour and dials of the day, each forced or the day's own; a finder for the next day with lakes, the oasis town, a sunset and so on. A pick that differs from today's own level is marked `picked` and is not rated. `daily.mjs` section 10 drives it through the real dialog; the same picks are the `?daily=DATE&kit=&tod=&twist=&flavour=&dials=` link (local builds).

`daily-gate.mjs` is gate 3 of `docs/daily-sortie-plan.md` (phase 3; the sweep's numbers are in its section 9). For each date (or seed) and difficulty it composes the sortie, runs gate 2 in Node (`kit-check.mjs`, as `compose.mjs` does), flies it with the human bot (`SF.human(8, 15)`, immortal, viewport 1000x760) and prints one line with every measure and PASS or FAIL. A sortie FAILs on: a page or game error; gate 2 not clean; no boss, or the boss not killed within 900 s; the flight not ending at the title; a planned encounter not ending `done`, or no Shadow Wing; a second flight in a page with another `Math.random` giving other spawns, score or end (every date; every 10th seed in a sweep); dead air, a stretch before the boss with no enemy on screen, no enemy bullet and no encounter longer than `--dead` (12 s; the baselines' longest is 7 s). Hits per minute, the worst 10 s bullet window, bullets before the boss and kills per minute are only reported, marked `low` / `in` / `high` against the kit level's range in `daily-baseline.json` (the owner has not set those limits). `--bots` adds the skill bots (own difficulty, mortal, 4 bot seeds each: cleared share, deaths per minute, lives when the boss comes), also only reported. Pages are reused for many flights (checked: the same numbers with one page or two). Exits 1 if any flight FAILs.

```
node tests/daily-gate.mjs --from 2026-12-01 --days 14 --out OUTDIR   # 14 dates, all three difficulties, about 2 minutes; failing dates get their cause and contact sheet in OUTDIR
node tests/daily-gate.mjs --from 2026-12-01 --days 3 --diff 1 --bots  # with the skill bots
node tests/daily-gate.mjs --from 2026-12-01 --days 3 --kit winter --flavour loop --fresh  # a flavour forced; --fresh: every human flight in a fresh page
node tests/daily-gate.mjs --sweep 4 --all 4 --det 2 --twist night --no-bots --fresh  # a twist forced on 4 seeds per kit, all three difficulties (plan 11.10: the first set, 7 twists; --twist none for no twist; a date without --twist flies its own)
node tests/daily-gate.mjs --from 2026-12-01 --days 21 --fresh   # 21 days cover every kit x twist once, each with its own flavour
node tests/daily-gate.mjs --sweep 4 --all 2 --det 2 --tod sunset --no-bots --fresh   # a light forced (--tod day|morning|sunset); --dials on|off forces the ground dials
node tests/daily-gate.mjs --from 2026-12-03 --days 1 --sub 2 --save out.json  # one date on sub-seed 2; --save lists every sortie with pass and cause
node tests/daily-gate.mjs --sweep 8 --all 2 --det 4 --no-bots --sea on   # archipelago days forced on every seed (--sea off: never one)
node tests/daily-gate.mjs --sweep 200 --save out.json                 # 200 seeds per kit on Veteran, the first 40 on all three, bots on the first 20 (see section 9 for the time)
node tests/daily-gate.mjs --sweep 20 --kit winter --no-bots --dead 15
```

## Daily Sortie arena joins (by hand)

`arena-joins.mjs` checks that nothing shows where a Daily Sortie's level meets its generated boss arena (owner: "avoid this track situation at all costs"). For a few sweep seeds of each kind of join (the desert's own arena; both airfield designs on desert and forest days; the forest's own arena) it builds the ground on both sides of the join and compares pixels: the colour change across the join on open ground against the level's own row-to-row change (a line across the ground fails), and, where the level's railway reaches its end, the track's profile on the arena's first rows against the level's (a track painted differently fails). Run it after any change to an arena's builder, to `arenaPaintOpts` or to the level's last rows. It failed on the commit that had the mistake and passes since.

```
node tests/arena-joins.mjs            # 6 seeds of each kind, 36 joins, about a minute
node tests/arena-joins.mjs --per 12 --verbose   # more seeds; every join's numbers
```

## Daily Sortie vetting (by hand; runs daily in CI as `.github/workflows/daily-vet.yml`)

`scripts/daily-vet.mjs` (phase 4 of `docs/daily-sortie-plan.md`, section 10) vets the next 14 days with the flight gate and rerolls the dates that fail. Since composer v3 it flies each date's own twist and flavour, and when no sub-seed from 1 to 8 passes it makes the day plainer (plan 11.3): first the flavour plain, then no twist as well, each on sub-seeds 0 to 8, written to `DAILY_PLAIN` and named in the pull request text. It runs `tests/daily-gate.mjs --from <tomorrow UTC> --days 14 --save` (all three difficulties, no bots), and for each failing date `--sub 1` to `--sub 8` on that date alone until one passes on all three; it writes the passing sub-seeds into `DAILY_REROLL` in `tools/sortie-compose.js` (nothing else), runs `scripts/embed-citygen.mjs` and writes the pull request text (`--body FILE`: each rerolled date with its cause, and every date with no passing sub-seed in 8). Serve the folder first. `--dead S` goes to the gate (a smaller value forces failures: `--dead 6` fails 2 of the dates 2026-12-01 to 12-14), `--no-write` leaves the sources alone, `--keep DIR` keeps the gate's JSON files, `--from`, `--days`, `--max-sub` as named.

```
node scripts/daily-vet.mjs --body /tmp/pr.md                                   # the real window, about 2 minutes plus 20 seconds per sub-seed tried
node scripts/daily-vet.mjs --from 2026-12-01 --dead 6 --no-write --body /tmp/pr.md   # forced failures, nothing written
```

The Daily Sortie test (`daily.mjs`) also covers the entry in Settings (section 5 of its head comment) and the star rating after a sortie (section 6); `worker.test.mjs` the `/rate` rules.

## Nothing pops in, guns stay off runways (by hand)

`guns-on-lines.mjs [level]` flies an Enigma Run level and fails if a gun, radar or pop-up turret stands on rail, road or a plan's runway (`SEED=<n>` picks the random seed). `no-pop-in.mjs [level]` fails if a ground unit or a carrier fighter first exists inside the visible playfield. `overcast-pop.mjs [4|5] [frames]` flies the first loop of level 4 or 5 and fails if a cloud of the overcast sky (stratus decks, mist banks) changes place by more than 3 px in a frame, appears or vanishes on screen, or steps in opacity: clouds may only wrap while wholly off screen. Serve the folder first (`python3 -m http.server 8000`) and run them with Node and Playwright.

`flagship-crush.mjs` checks the level 1 flagship's hull, on a Retro Run start and a Campaign start: no ship is placed under it or sails into it, and its "Hard to port" turn crushes the destroyer and PT boat under its stern (no points, no loot, the player unaffected) while a ship clear of the hull is left alone. In the Campaign it also flies the scene with and without ships to crush and fails if the flagship's own random stream (every frame) or any number on it (every 10 frames) differs: a crushed ship's random draws are its own. Serve the folder first and run `node tests/flagship-crush.mjs`.

## Black lance test

`blacklance.mjs` flies level 6 to its boss on seeds 1944 and 1946 (no lance pods, none in the last act) and on seed 1945 (the first loop: two pods folded away until the engines are dead, volleys only after a fire laser and never together with it, the gap at the screen's bottom never below the difficulty's width, a ship at the pinch point never inside a beam, a ship in a beam hit, a destroyed pod's beam gone).

```
node tests/blacklance.mjs
```

## Night Hammer test

`nighthammer.mjs` flies level 3 to its boss on seed 1944 (the first pass: no rocket launcher, the girder frame's hull) and on seed 1945 (the first loop: the launcher carriage with its hull, the parts where they were, a salvo of six rockets at half the core's health made one area at a time at the ship's place, locked areas that stay put, a second salvo only at a tenth, hits inside an area and none outside, the areas ending with the boss). Needs Node and Playwright; serve the folder first (`python3 -m http.server 8000`).

```
node tests/nighthammer.mjs
```

## Boss test link

`bosslink.mjs` checks the `?boss` link: without it level 3 starts at its beginning; with it levels 2 to 6 (loops 0 and 1) start three chunks before their boss, the boss spawns within a few seconds, the weapon is at level 4 with three Novas, and there are no errors. To try a boss by hand open the game with `?boss` (for example `http://localhost:8000/?boss`), choose Practice, the level and, for a loop, Seed 2.

```
node tests/bosslink.mjs
```

## Sound lab

`http://localhost:8000/index.html?soundlab` (while the folder is served; also works on the live site) opens a page over the title with a button for every sound effect: pickups, medals and chains, ship and laser, guns and hits, explosions, warnings and bosses, and the Enigma Run effects. Pick Classic (Campaign and Enigma Run) or Retro Run (the chip sound) at the top; the sounds are played by the game's own code. The lab can also switch the pickup style the game uses (`PICK_STYLE`: no notes, or the first version with notes), set the effects volume and keep the music quiet. A new sound effect belongs in `soundCatalogue()` (next to the audio section of `index.html`) so it can be heard there.

## Daily Sortie flavour probe (by hand, Node only)

Since composer v5 there are four kits (desert, forest, winter, city); the rotation is by date, so any 28 days cover every kit and twist once. The city has no ground dials yet, so `dials-probe.mjs` prints nothing for it, and the flight gate's baseline for it (`tests/daily-baseline.json`, level 6, first pass, one flight per difficulty) is a single point: its low and high marks are reported only.

`citysegs.mjs` (Node only, about 10 seconds; `docs/daily-sortie-plan.md` section 12, step 5.1): the city from a segment list. preset `portSouth` with `params.segs` must give exactly the plan the game's `sortiePlanHarbour` gives the Campaign's level 6 from the same stretches: the generator's urbanisation and damage table equals the game's `SORTIE_UD`, golden hashes of the Campaign's level 6 plans (made before the step) are unchanged, a segment list equals the game's own parameters for the Campaign's list, reordered and longer lists and the first loop's harbour, and a list without the works, the station or the sea still builds. Run in CI with the city generator shards.

```
node tests/citysegs.mjs
```

`dials-probe.mjs` (`docs/ground-variety-plan.md`; results in its section 4): the ground dials of `tools/sortie-compose.js`. Part 1 generates composed sorties for each kit with each dial at its lowest and highest value on every segment that takes it and reports whether the plan changes, how many plans the plan checks flag, how many stretches pass their structures limit and the plan time; part 2 does the same for `--draws` sorties drawn as a date draws them. It measures; it never fails the build. The first version of it (a different question: which top-level generator parameters the builders honour) found that the forest honours none, which is why the builders read per-segment dials now.

```
node tests/dials-probe.mjs --kit forest                      # one kit; desert and forest take about a minute, winter several
node tests/dials-probe.mjs --seeds 20 --draws 100 --verbose  # more sorties, and every flagged one
```

`flavour-probe.mjs` (phase 1 of `docs/daily-sortie-plan.md`, section 11; results in 11.6): composes sorties for each kit, generates each plan plain and with the Campaign's loop ground (desert `variant`, forest `autumn` + `lakes`, winter `variant`) and runs the plan checks on both. It measures; it never fails the build. `node tests/flavour-probe.mjs --seeds 60 [--kit desert] [--verbose]`, about 2 minutes.

## Three.js demo

`threejs-demo.mjs` (91 checks, about 3 minutes; among them level 1's sea: its shore, rings and menu switch, and the wind rising for the Iron Leviathan) checks the Three.js demo (`demos/threejs/`), which runs the real game in a hidden frame and draws it in 3D: the game runs level 1 in Vogelfrei 448, level 1 starts on the carrier in 3D (at the game's scale, the Feuervogel on its deck, its deck guns as 3D mounts on their sponsons aimed as the game aims them, the island's turrets and light AA guns tracking the ship; again after another level) and the carrier goes once it has fallen behind, the ground scrolls and its chunks are built, the game's enemies are drawn as cards and the planes and tanks as 3D models (none as a card, every plane's nose along the game's heading, a tank's hull and turret each turned as the game turns them, a turret shot off leaving a stub; the tanks at real proportions, their guns barrels of their own, the Drilling's three; the trains as 3D models, every kind of car, each turned as the game turns its art, the flak gun and the tank car's turret aimed, a train gone from the game gone from the scene), the boats as 3D models (the PT boat, the destroyer and the submarine, each lying as the game draws it, every gun turned to its aim, the submarine under the water when it dives, a boat sunk going down, then from the scene), the ground defences as 3D models (every kind the campaign has, every gun turned to the game's aim, the AA fort's four each its own, the radar's antenna and the searchlight's lamp turned as the game turns them, the pop-up turret risen when up and hidden when down), the road vehicles as 3D models (the truck, the fuel truck, the armoured car, the staff car and the motorcycle, each a model standing up, the four with wheels on round ones, each turned to the game's heading and gone with the game's), the bridge reports no drawing errors, the ship is the Feuervogel's model and banks in a turn, shots score, the camera reaches both edges of the wide world, the Nova uses a bomb, a death costs a life, level 1's boss arrives and the Iron Leviathan gets its 3D hull, which turns with it in its "Hard to port", its reactor glowing once the turrets are gone, its guns the carrier's 3D mounts (four turrets, four AA guns) each turned to the game's aim, its deck raised amidships, a fighter shot down burns from its wings as it falls and leaves a burning wreck where it hits the ground (an oil slick at sea), level 3 is a night level, the showroom (`?showroom`) builds every model so far (all 43, the carrier and the Leviathan full size) and draws them without bridge warnings, and the page throws no errors. It steps the game by hand (`window.__fv3`) and renders with SwiftShader, so it needs no GPU. Not part of CI. Serve the folder, then:

```
node tests/threejs-demo.mjs            # STARFALL_URL for another server or port
```

`threejs-colossus.mjs` (13 checks, about a minute) plays that demo's level 2 to its boss, the Sand Colossus, and checks its 3D model: place, turn, size and aim as in the game, guns that touch nothing however they turn (`threejs-clip.mjs`, which also checks its height and that the ship is still seen over it, shared with the Iron Leviathan's check), tracks that run with the ground, crushed boulders, cracks that glow with the damage, the sandstorm, the last stand's aim lines and the wreck.

```bash
node tests/threejs-colossus.mjs        # STARFALL_URL for another server or port
```

`threejs-canyon.mjs` (13 checks, about a minute) flies through the canyon proof in that demo's level 2 (`?land=red`): its guns, vehicles that neither clip the rock nor sink into the bridges, the bridge that falls, and fewer ground triangles than the old land. The plan behind it is checked without a browser over ten seeds by `landform.test.mjs`.

```
node tests/threejs-canyon.mjs          # STARFALL_URL for another server or port
node tests/threejs-broadside.mjs       # 8 checks: level 1's Broadside before the boss (?land=valley): rings before every shell, a gap in every row, craters, shells lured over the enemy, then the boss
node tests/threejs-length.mjs          # 6 checks: level 1 flown from its very start to the end (?land=valley): its new coast is there, the scenes in order, over in about five and a half minutes, the magazines, the covers
node tests/threejs-forest.mjs          # 24 checks, about a minute and a half (its scenes run side by side): level 4 on its new land (?land=valley): the Firestorm, the Dam, Ravenhold on its hill with its spires and works, the climb round the Tower of Ravenhold with its decks, the Raven Prototype from its pad to its end at the crown, and level 5 after it
node tests/threejs-night.mjs           # 27 checks: level 3 flown from start to end (?land=valley): the scenes in order, about five minutes, the far gun's lane, the blackout, the ammunition train, the dives on the Night Hammer: pull-out, crash, miss, the steered climb, the Nova, the film shot (--only=flight, lanes, dark, train, dives, places or yard)
node --test tests/night.test.mjs       # its land alone, no browser: five seeds
node tests/threejs-city.mjs            # 8 checks, about 40 seconds: level 6's new city (?level=6&land=valley) flown from start to end: scenes and boss acts in order, four to six minutes, the free lanes are free, at most 200 draws; city.test.mjs checks its plan alone
node tests/threejs-leviathan.mjs       # 33 checks, about four minutes: the fight with the Iron Leviathan: off the coast and clear of the beach, the curve after it, the low passes; the ship never jumps and stays in the picture until the first pass; steady under a player who moves, what a Nova does, when the core opens, what fires when and in which direction, the tower and the funnel in the way of planes and shots, the wrecks that stay, its shells at sea and the way through them, the planes that fly the curves, how it sinks, the last shot from the front
node tests/threejs-side.mjs            # 9 checks: the Iron Leviathan's broadsides off the coast: its course, the guns in its side, shells that strike sea and land where a ring showed it
node tests/threejs-landing.mjs         # 17 checks, about three minutes: level 1's Landing (?land=valley): the crossing before it, what the boats show of their load, marked lanes, boats, the cliff, the battle across the river, its soldiers (none vanish in sight, both sides lose men), the tanks past the top edge that can be hit, the Shadow Wing and the tanks saved from it
node tests/threejs-score.mjs           # 14 checks, about 40 seconds, with a server of its own: level 1's score: which part plays when, the pause, the ending, how loud each part is, and that it follows the level
node tests/threejs-convoy.mjs          # 8 checks: convoys keep apart, react to the ship each in its own way, only the RPG can hit; tracks
node tests/threejs-place.mjs           # 9 checks: the desert as one place (?land=valley): tanks, bridges, depots and what they pay, the ground past the plan's end, a Daily Sortie
node --test tests/net.test.mjs         # the ground's net and the light shadows of every new land, no browser: no gaps, nothing off by more than it may be
node --test tests/rails.test.mjs       # its railways and level 3's alone, no browser: no track breaks off, every wagon stands on one
node --test tests/place.test.mjs       # its shape alone, no browser: six level 2 seeds and 14 composed sorties
LAND=valley node tests/threejs-colossus.mjs   # level 2's boss on that land
```

`threejs-gorge.mjs` (27 checks, about two minutes; `PART=1` to `PART=6` runs one part, so that they can run side by side) plays level 5 on its winter land (`?land=valley`): the snow slopes, the train on the dam, and the whole fight in the gorge up to the results: the order of its phases, wagons cut off, Omega's shut core, walls, slides, icicles and the avalanche, the two trains in the ice (`DEN`), the ice over the ship and over the eye, the length of the way out, draws and triangles. `winter.test.mjs` checks the shapes of that land and of the gorge without a browser.

```
node tests/threejs-gorge.mjs           # STARFALL_URL for another server or port
```

`threejs-hammer.mjs` (14 checks, about a minute and a half) plays level 3 to its boss, the Night Hammer, and checks its 3D model: place, size and aim as in the game, guns that touch nothing however they turn (the great barrel at each angle it swings to), wheels that turn with its way, the searchlights' and star shells' pools where the game catches the ship, the rings that light up as it winds up a shot, the recoil, the stubs and the wreck.

```bash
node tests/threejs-hammer.mjs          # STARFALL_URL for another server or port
```

`threejs-castle.mjs` (16 checks, about a minute and a half) plays level 4 to its boss, Ravenhold, and through the castle, and checks its 3D model: gate, keep and guns where the game has them, no
tree or house left inside it, wall guns on the walls and none inside a fort, guns that touch nothing however they turn and however the tower leans, a ruin where a gate was, the eye, the
Raven's Wheel with its crows, the burnt keep, the prototype that climbs away.

```bash
node tests/threejs-castle.mjs          # STARFALL_URL for another server or port
```

`threejs-wolf.mjs` (23 checks, about a minute and a half) plays level 5 to its boss, the Winter Wolf, and checks the 3D models of its two trains: cars and guns where the game has them, guns that
touch nothing however they turn and however far the head is thrown back, wheels that turn with its way, the howl and the rockets that leave the rack one by one, the fire it spits, the wrecks;
and that snow does not glow.

```bash
node tests/threejs-wolf.mjs            # STARFALL_URL for another server or port
```

`threejs-troop.mjs` (14 checks, under a minute) sets soldiers at all they do into the demo's level 3 and checks their 3D models: places, turn, strides, what each has in his arms, the thrown, the parachutists, the dead,
that a crowd of them costs only a few draws, and that the Allies' look has the same parts and is paler than the enemy from above.

```
node tests/threejs-troop.mjs              # STARFALL_URL for another server or port
```

`threejs-village.mjs` (under a minute) looks at what people built on the new land (`village.js`, `sites.js`) in the village, the port, the airfield and the fort: each building of the plan has its model, its damage shows, a blast leaves a heap, and the old land keeps its boxes. `sites.test.mjs` (Node only) builds every kind of building at every damage and checks its numbers.

`threejs-works.mjs` (about two minutes) shoots down one building of each kind on the new land with the ship's own shots (port, sea platform, oil field, station, airfield, fort): it shows the damage, falls and pays, the shots fly on, fuel sets off its neighbour, a train has room under the station's roof, and the fort's gate shot down lets the tanks through; the ship alone, with its first gun, brings down platforms and derricks in passing, and destroyed vehicles leave wrecks in craters until they are off the screen. `sites.test.mjs` checks the layout (`bases.js`) over three seeds: nothing overlaps or stands on a road, track or gun, trains fit under every hall, bridge and crane, standing or fallen, and tanks fit through the fort.

`threejs-chase.mjs` (14 checks, about two minutes) flies level 2's hunt on the new land (`?land=valley`, `CHASE` in `bridge.js`) sitting still, dodging, luring the shells onto the fort and shooting its guns: every shell is announced in time, kills inside its mark only, digs a crater, opens the fort; the Colossus crosses firing three salvos; nothing of it elsewhere.

`threejs-colossus-fight.mjs` (15 checks, about half a minute) plays the fight with the Sand Colossus on the new land (`?land=valley`, `COL` in `bridge.js`) twice at once, from the last stretch of the level to the score screen: one ship watches both film shots and sits in the lane, the other cuts them short with a key and flies out of it. Nothing can hurt the ship during a shot and nobody else is in it; the fight begins at once; a gun shot off stops the clock for a moment; the two jumps, who is hit and who is paid, the crater, how it lies open; the locked salvos; the turret in the air and in the sand; the wreck that stays until the next level.

`threejs-war.mjs` (8 checks, under a minute) flies the demo's level 2 to the pinned patrol, the scene on the ground beside the fight (`WAR` in `bridge.js`), once saving it and once not, and level 4, where it never comes.

```
node tests/threejs-war.mjs                # STARFALL_URL for another server or port
```

`threejs-aim.mjs` (10 checks, under a minute) puts tanks, bunkers and flak all over the demo's screen and checks that shots, seekers and the Arc take them where the camera shows them, a ground boss's guns too, that planes
are hit where they were, and that the ship's hit dot sits where a bullet hurts and the laser's charge shows on the ship.

```
node tests/threejs-aim.mjs                # STARFALL_URL for another server or port
```

`threejs-talon.mjs` (10 checks, under a minute) picks up two Talons in the demo's level 3 and checks their 3D models: the pickup, the docking, their place in the picture, the gap to the ship in hard turns, the claw as
they fire and change speed, the gold flash of a third one, and that they go when the ship is lost.

```
node tests/threejs-talon.mjs              # STARFALL_URL for another server or port
```

`threejs-shots.mjs` (21 checks, under a minute) fires every kind of enemy bullet and every weapon of the player's on level 3, lays out every pickup (the weapons with and without their letters), and checks their 3D models (place, heading, nothing left painted, a pickup under a bullet), and that sixty bullets, a dozen pickups, a hit, a big blast and the player's own fire do not whiten the picture; that every weapon's hits throw splinters at the target and its volleys flash at the nose, and that a bullet the great laser wipes out bursts.

```
node tests/threejs-shots.mjs              # STARFALL_URL for another server or port
```

`threejs-small.mjs` (10 checks, under a minute) puts the weapon pod, missiles, the Black Fortress's drones and a star shell into level 3 and checks their 3D models: place, size, heading, a missile's climb from the ground,
the parachute, the pod's burst, and that all are taken away again.

```
node tests/threejs-small.mjs              # STARFALL_URL for another server or port
```

`threejs-simple.mjs` (13 checks, under a minute) holds the simple models of the small things (`models-simple.js`, `?models=simple`) against the detailed ones: both exist, same fields, sizes and muzzles, fewer triangles;
the address, the menu and the showroom choose between them, also in flight and while a boat sinks. After changing a tank, gun, boat or road vehicle in one set, run it.

```
node tests/threejs-simple.mjs             # STARFALL_URL for another server or port
```

`threejs-wing.mjs` (41 checks, about two minutes; name levels to run only those) brings the Shadow Wing on in each level and checks its six 3D models: size, every muzzle where the game's shots start, guns that touch
nothing, the glow before each attack, the kick as they fire; on the first level also how it comes, leaves, burns and falls.

```
node tests/threejs-wing.mjs 135           # levels 1, 3 and 5; STARFALL_URL for another server or port
```

`threejs-skyfort.mjs` (20 checks, about a minute and a half; its beams, the fire laser and the lances, are held against the game's own lines) runs level 6 up to the Black Fortress and checks its 3D model through the whole fight: on its pad, the lift-off, engines, guns and core in the
game's places, guns that touch nothing, the bay, an engine shot out, the beak and the core, the lances, the break-up and the wreck.

```
node tests/threejs-skyfort.mjs            # STARFALL_URL for another server or port
```

`threejs-raven.mjs` (9 checks for each look, half a minute each) brings on the duel of level 6 and checks the Raven Prototype's 3D models, bare steel and orb bomber: size, engines, the beak that opens before
it fires, the fall and the dark wreck, and the take-off from its pad.

```
node tests/threejs-raven.mjs [steel|orb]   # STARFALL_URL for another server or port
```

`threejs-moth.mjs` (16 checks, about a minute) starts the Campaign's second loop at level 6, brings on the Ravens' duel and checks the 3D models of The Moth and of the old hull: size, eyespots and engines
where the game has them, wings that beat clear of the engines, eyespots that glow before the dust, every puff drawn where it can touch the ship, the engines before and through a lunge, breaking off, its
fall and its wreck, its pad, and the menu's "Second loop".

```bash
node tests/threejs-moth.mjs            # STARFALL_URL for another server or port
```

`threejs-wake.mjs` (5 checks, about half a minute) checks that demo's wakes on level 1: they stay on the water where they were laid while the ship turns, fade, and lie astern of the Iron Leviathan as it runs for the sea.

```bash
node tests/threejs-wake.mjs            # STARFALL_URL for another server or port
```

`threejs-hunt.mjs` (7 checks, about 20 seconds) checks that demo's hunting tanks on level 1: they come from the side, from behind and out of a convoy, start outside the picture, never fire without the muzzle's glow first, and stay out of the water and in sight.

```
node tests/threejs-hunt.mjs            # STARFALL_URL for another server or port
```

`threejs-attacks.mjs` (25 checks, about 20 seconds) checks that demo's own attacks, its sea and its traffic on level 1: planes that dive from high above (out of reach up there, one burst at the ship's height, then away), ships that come from the sides, the top and behind in formation and stay on the water, the submarine's dive and surfacing, ships going down, the cloud at the top edge; that no vehicle is ever inside another over the first 2,600 rows, and that those that touch crash. `--verbose` lists every check.

```
node tests/threejs-attacks.mjs         # STARFALL_URL for another server or port
```

`threejs-wall.mjs` (11 checks, about a minute) flies over level 4's coast wall: every planned gun stands there and fires, the casemates' guns keep to their slits, and they can be shot for points. Then the alarm: the coast sleeps and fires nothing, the siren sounds, crews run and the boat casts off, the lines wake from the beach up, magazines go up and bring the ledge down, one fuel tank takes the others with it.

`threejs-sea.mjs` (22 checks, about half a minute) checks that demo's sea in levels 2 to 5: on at each level's start in the level's own colours, never over dry ground, not drawn inland, drift ice in level 5 only, the menu's painted sea and back.

```
node tests/threejs-sea.mjs            # STARFALL_URL for another server or port
```

`threejs-ui.mjs` (52 checks, about two minutes; one is the lag recorder, sixteen are the title screen, its music, the sound's start and the ship's rebirth) checks that demo's in-game UI on a PC and on a phone: the HUD and its numbers, the medal chain, STAGE and its number, WARNING before a boss, STAGE CLEAR and no other words over the action, the boss bar, the pause menu by keyboard and touch, GET READY, the continue countdown, the results and the way to the next level, the second loop after the first, the end after level 6, game over, the Nova button and Freeze for screenshot. `--shots=<folder>` saves a picture of each screen.

```
node tests/threejs-ui.mjs              # STARFALL_URL for another server or port
```
