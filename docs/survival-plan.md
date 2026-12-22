# Feuervogel Survival: plan for v0.1

Status: v0.1 built (build 1.2.6.86): milestones 1 to 3 and most of 4. Owner's brief: "Feuervogel: Survival Mode", December 2026.

## Decided by the owner

| # | Question | Decision |
|---|---|---|
| 1 | World width | 448 by default, with a 224 toggle on the mode's menu so both can be playtested on a phone. |
| 2 | XP | XP comes from collecting **medals**. Planes drop medals only when a whole squadron is shot down, otherwise nothing (owner). |
| 3 | Charged laser | A meter filled by time and medals, fired by a button (section 5, option A). |
| 4 | Entry | Settings > Survival at the title, on every build, unranked (like the Fortress Run). |
| 5 | Scenario | Level 1 (Islands) first. It is also the only level flown end to end at 448. |

## 1. How it fits the code (Phase 1 findings)

| Need | Existing system | What changes |
|---|---|---|
| Wide world | Vogelfrei: `W` (world) vs `SW` (screen), `vfSetup`, `vfCam`, `vfInView`, `vfOffScreen`; wide resume (`vf`) | Survival calls `vfSetup()` unless the 224 toggle is on. No new camera code. |
| Fairness off screen | Attackers spawn at the screen; nothing beyond the screen's sides fires or can be hit | Kept as is. Edge markers added (section 3). |
| HP and damage | `die(cause)` is the one place every hit lands; `cause` is `shot:<kind>`, `ram:<type>`, `flame`, `rocket`, `shell`, `mortar` | In Survival `die` subtracts damage from a table keyed by cause and gives invulnerability frames. Only at 0 HP does it run the real death. A non-lethal hit does **not** drop the weapon level, destroy the Talons or reset the weapon. |
| XP | Medals (`kind: 'M'`, `dropMedals`, chain `medalMul`/`medalT`), dropped today only by ground targets (`T.medals` in `killE`) | Each medal collected adds XP. The chain multiplier multiplies XP. |
| Spawning and density | The reactive director (Endless, Retro), the encounter director `ENC`/`ENC_VERB` with bullet budgets, holds and rest | A survival director: a 5-minute phase table that runs authored encounters and fills between them with capped waves (section 2). |
| Hunter | Pfeil (`wavePfeil`, `pfeilTick`): from the screen's sides, flies until shot down | Used as is. |
| Heavy in the air | Hammer (`heavy`, `waveHeavy` with `holdY`/`holdT`, as in the Anvil) | Used as the "moving obstacle". The Drilling is a ground tank, so it goes under environmental threats. |
| Swarm | Fighter waves (`waveDive`, `waveSweep`, `waveChase`), Kolibri | Used as is, at a higher rate. |
| Weapons | Scatter/Lance/Seekers/Arc, levels 1 to 4 + super steps, Talons, Nova | Kept. Upgrade cards add multipliers through one survival-only object (`SV.mods`) read at a few points. |
| Mode isolation | `run.sortie`, `fortressOn()` pattern; `resetTerrainState`; `toTitle` → `vfOff` | `run.survival` (null elsewhere). Shared code asks `svOn()` and never changes other modes' paths. |
| Resume | Snapshot rules: new state that decides play must be in it | `run.survival` holds HP, XP, level, cards and timer, so the snapshot carries it. `tests/resume-exact.mjs` checks it. |
| Telemetry | `app.rr` counts pickups, deaths | Survival adds damage per minute, time at critical HP, cards picked, weapon time and survival time. These are kept locally and shown on the results screen. |

## 2. The 5-minute flight (level 1)

- The ground is level 1's ground, scrolling at the normal speed. If the level's plan is shorter than 5 minutes, the flight continues on the level's open-sea tail before the boss. This is measured in milestone 1.
- **The final encounter** at 5:00 is the Iron Leviathan (level 1's boss, centred at `W / 2`). Surviving its fight, or surviving 60 s after it spawns, ends the run as won.
- **The phase table** (frames, data only, `SV_PHASES`):

| Time | Phase | Content | Cap (air enemies / enemy bullets) |
|---|---|---|---|
| 0:00–1:00 | Initial resistance | Dives and sweeps, ground targets for the first medals | 8 / 30 |
| 1:00–2:00 | Escalation | + Pfeil hunters, strafers from the sides | 12 / 45 |
| 2:00–3:00 | Formations | Anvil (Hammer holds, formations from both sides), airbase alarm | 16 / 60 |
| 3:00–4:00 | Overwhelming | Two encounters back to back, Kolibri, chases | 20 / 70 |
| 4:00–5:00 | Final assault | Sustained mix, then the Leviathan | 20 / 80 |

  Each phase ends with a rest of about 6 s at half the cap, so pressure rises and falls instead of only climbing.
- **Bottom spawns:** not in v0.1 (the thumb covers the bottom on a phone).
- **Heal pickups:** a red cross item (`kind: 'R'`, its own sprite, never confused with weapon pods). It is dropped by Hammers and by a cleared encounter, and appears in rests. It restores 25 HP, falls with the scroll and is never vacuumed in.

## 3. HUD (phone first)

- An **HP bar** across the top under the score row, segmented every 10 HP, flashing when the ship is hit and red under 25 HP.
- An **XP strip** directly under it (thin, medal gold) with the pilot level.
- The **timer** counts down at the top right (5:00 → 0:00).
- The weapon display and the Nova button stay as they are. A laser button goes next to the Nova button (section 5).
- **Edge markers** (448 only): small chevrons on the screen's left and right edges for air enemies in the hidden part of the world, brighter when close.
- **Damage feedback:** sparks, a short flash and invulnerability for 45 frames, blinking ship. Smoke from the engine below 50 HP, heavier below 25 HP.

## 4. Planes and medals (decided: a whole squadron only)

Today only ground targets drop medals (the `medals` values on air types are not read). Options:

| Option | What it plays like |
|---|---|
| A. Ground only, as now | Medals scroll down with the world in fixed places, so XP pulls you over the ground targets while the planes are pure threats. "Escape rather than fight" comes for free. The risk is an XP drought over open sea and where the ground is thin. |
| B. Every plane drops | The classic survivor loop: everything is worth killing. Steady XP, but more items on screen and less reason to avoid a fight. |
| **C. Hybrid (recommended)** | Ground targets as now. Planes drop medals only when it is a decision: a Pfeil or a Hammer drops 1 to 2, and a whole wave or formation shot down drops a cluster where the last plane fell. A single swarm plane drops nothing. |

With any option, the chain stays: medals collected within 4 s of each other multiply XP, and **being hit breaks the chain**. Damage then costs progress as well as HP, without killing you.

Implementation: one table `SV_MEDALS` (type → medals, wave bonus), so A, B and C are one constant apart and can be playtested.

## 5. The laser in Survival (decided: option A)

Today the laser charges while the ship **holds still** for about 0.9 s and fires when it moves. Survival makes movement the main activity, so holding still is a trap.

| Option | How it works |
|---|---|
| **A. Medal-charged, button-fired (recommended)** | A laser meter fills from medals collected and slowly over time. Full: a LASER button next to the Nova button lights up. A tap fires the beam forward for its duration while you keep steering. It ties the laser to the XP loop and needs no new gesture. |
| B. Time-charged, button-fired | The meter fills by itself (about 8 s). Simpler, but disconnected from what you do. |
| C. Charge while moving | The meter fills while you move and fires on a double tap. No new button, but double tap on a drag control is error-prone. |

Overheat, the beam's look and its damage stay as they are. The upgrade cards can then address the charge rate, width and duration.

## 6. Upgrade cards (v0.1: 8 cards, 3 offered per level)

Max HP +20 (heals 20) · Damage +15 % · Fire rate +10 % · Move speed +8 % · Medal reach +50 % · Heal pickups +50 % · Talon (up to 2) · Laser charge +30 %.

The card screen pauses the game, shows three large tiles across the middle of the screen (icon + 2 to 3 words), ignores input for 0.4 s, then needs a fresh tap or key press. The XP needed per level rises: 8, 12, 16 ... medals.

## 7. Milestones

| # | Content | Check |
|---|---|---|
| 1 | Entry, `run.survival`, width toggle, 5-minute timer on level 1, HP via `die`, results screen, quit, resume | New `tests/survival.mjs`. Campaign, Vogelfrei, resume, smoke tests pass. |
| 2 | Survival director (phase table, caps, rests), heal pickups, edge markers | Fly-through at 224 and 448, enemy and bullet counts per phase within caps. |
| 3 | Medals → XP, level-up cards, the new laser | Card screen by touch, keyboard, gamepad. Laser fires while moving. |
| 4 | Final encounter, HUD polish, telemetry, perf | `tests/perf.mjs` at peak density, both widths. Bot runs: damage per minute at 224 vs 448. |

Each milestone is pushed so the owner can playtest it on a phone.

## 8. Risks

- **Performance:** at 448 a frame was measured at about +55 % to draw (headless) before any extra enemies. Collision is shots × enemies, so the caps above are deliberate. Measure on a phone at milestone 2.
- **Invisible pressure at 448:** mitigated by the screen-side spawning rule and the edge markers. This is the main thing the toggle test answers.
- **Global state:** every survival rule sits behind `svOn()`. The Campaign, Enigma, Daily, Fortress and Vogelfrei tests must stay green.

## 9. What v0.1 built, and how it differs from the plan

- **Built:** the entry and width toggle, HP via `die`, repair kits, medals as XP with the chain bonus, squadron medals only (a wave of 3 or more, shot down whole), 9 cards (Hull, Armour, Field repair, Firepower, Gun speed, Magnet, Capacitor, Talon, Nova), the laser meter and button, the five phases with rests and caps, the Anvil at 2:15, the boss at 5:00 by steering the scroll, edge markers at 448, the HUD, resume, the mode's record with telemetry, and `tests/survival.mjs` (35 checks).
- **Changed from the plan:**
  - The card "Move speed" became **Armour**. A drag moves the ship 1:1 with the finger, so speed did nothing on a phone.
  - **Level 1 is 159 s long** at the normal scroll, so the scroll is steered (about 0.2 instead of 0.4 after the carrier) to reach the boss at 5:00.
  - **XP pace:** 5 medals to level 2, 3 more for each level after it, and a base medal pull of 18 px. A bot that chases medals reached level 12 to 17 by 5:00.
  - **Kits:** half the Hammers carry one, plus one per rest when hurt. With every Hammer carrying one, a bot collected 17 in a run.
  - **Weapon pods** are unchanged. A pod cycles its weapon every 110 frames, so the player already chooses by timing.
- **Not yet:** an extraction after the boss (the boss must be shot down to win), two players, bottom spawns, airbase alarm scripting beyond what level 1 already does, a measurement on a real phone.
- **Bot numbers** (a medal-chasing bot, not a human): damage per minute about 40 to 120. At 224 it reached the boss; at 448 it was shot down at 1:48. The phone playtest decides 224 vs 448.
