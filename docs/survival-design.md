# Feuervogel Survival: the run design (v0.2 to v0.9)

Owner's direction (December 2026): better balancing and game feel, "like an expert game designer that knows the psychology of flow, risk and reward and dopamine release via upgrades"; a bigger hit area; start at the lowest weapon tier; enemy health rising with time; builds from upgrade cards with weapon combinations and synergies when two matching weapons reach level 10; damage numbers; a screen shake when a boss falls; the run going on into the next level with the same build (levels 1 and 2 now); a full run of six levels (about 30 minutes) with a choice of route after level 3.

This file is the design. `docs/survival-plan.md` is v0.1's plan and what it built.

## 1. What the player should feel, minute by minute

A survivor run is a long arc of **"I am barely keeping up" turning into "I am a monster", which then turns back into "barely keeping up"** against a stronger world. Three loops at three time scales drive it:

| Loop | Length | Tension | Release |
|---|---|---|---|
| Dodge and collect | 5–15 s | Bullets and planes close in; a medal or kit sits in a dangerous place | Medals stream in, the chain counter climbs, the bar fills |
| Level-up | 15–40 s | The XP bar is almost full ("one more medal") | The game stops; three cards; the build changes how the ship fires |
| Set piece | 1–2.5 min | A miniboss or boss, an encounter, a wave of elites | A supply crate: the orb roulette, several upgrades at once |

The whole run adds a fourth: **the build reaching an evolution** (two matching guns at level 10). It is the goal the player drafts towards for several minutes, and the biggest single release in the run.

### Flow: keep the player in the channel

Flow needs challenge to track skill and power. In a survivor game both grow during the run, so the director must rise with the player's power, not only with the clock:

- **Enemy health rises with the run's clock** (section 4). Without it, a good build trivialises the second half and boredom ends the flow.
- **Density rises in a sawtooth, not a ramp.** Each minute-long phase ends in a 6 s rest: the player repositions, collects the field, reads the cards. Pressure that never drops reads as unfair; pressure that drops and comes back harder reads as a challenge.
- **The first 30 seconds of every level are calm** (the carrier launch in level 1, the fly-in in level 2), so the player sees the new ground before it shoots back.
- **A death spiral is softened, not removed:** a hit breaks the medal chain (it costs progress), but repair kits come in rests when the ship is hurt, and Field repair exists as a card. Recovery must always be possible; it must never be free.

### Risk and reward

Every reward should sit somewhere that costs something to reach:

- **Medals fall with the ground**, so collecting them means flying forward into fresh fire. The Magnet card trades a card slot for safety.
- **The medal chain** multiplies XP (up to 2 per medal). Keeping it means staying aggressive, and a hit ends it.
- **Squadron medals** only drop when the *whole* squadron goes down, where the last plane fell. Chasing the last plane of a wave is a real risk with a clear payoff.
- **Repair kits drop from Hammers** (the heavy plane), so the player has to bring a durable target down to heal.
- **Elites** (a Hammer with a gold ring, from phase 2) are optional fights that carry a supply crate.
- **The 448 world:** the hidden half of the world is where the player escapes to, and also where the edge markers say threats wait. Room to run is the reward; losing sight of the field is the price.

### The reward schedule (the dopamine part)

A fixed reward on a fixed schedule wears off. The design mixes schedules:

| Reward | Schedule | Why |
|---|---|---|
| A medal | Continuous, variable | The steady drip; the chain sound rises in pitch |
| A level-up | Fixed ratio (XP) with a visible bar | Anticipation: the player can see it coming and pushes for it |
| A card | A choice of 3 | Agency: the reward is a decision, not a gift |
| A supply crate | Variable ratio: 1, 3 or 5 orbs (about 60 %, 30 %, 10 %) | The slot-machine moment: the orbs spin before they land, so the outcome is anticipated, then revealed |
| An evolution | One or two per run, earned | The long goal; it changes the screen (the super weapon forms) |

The roulette is the one place where randomness is shown *as* randomness. The cards are random too, but the player chooses among them, so they read as skill.

## 2. The build

### Guns (weapon cards)

The ship carries **up to three guns at once**, all firing on their own. It starts with **Scatter at level 1**, the lowest tier. Weapon pods no longer change the weapon: in Survival a pod bursts into medals.

| Gun | Role in a survivor run | Levels 1→10 |
|---|---|---|
| **Scatter** | Area: fans of shots, clears swarms | More shots, a wider fan (tiers 1→4), then damage |
| **Lance** | Focus: a piercing beam for heavies and lines of planes | A thicker lance (tiers 1→4), then damage |
| **Seekers** | Hands-off: homing missiles, covers the sides | More missiles (tiers 1→4), then damage |
| **Arc** | Reach: chains between enemies in every direction | Longer chains (tiers 1→4), then damage |

Levels map onto the game's own four weapon tiers, with damage on the levels in between:

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tier (the weapon's own look and pattern) | 1 | 1 | 2 | 2 | 3 | 3 | 4 | 4 | 4 | 4 |
| Damage | ×1.00 | ×1.15 | ×1.30 | ×1.45 | ×1.60 | ×1.75 | ×1.90 | ×2.05 | ×2.20 | ×2.35 |

### Evolutions: two matching guns at level 10

Two pairs, chosen so that each pair covers the other's weakness:

| Pair | Evolution | Why they match |
|---|---|---|
| Scatter + Seekers | **HORNISSE** (hornet) | Spread and homing: nothing on the screen is safe |
| Lance + Arc | **GEWITTER** (thunderstorm) | Pierce and chain: the lance's line and the arc's web |

When both guns of a pair reach level 10, both **evolve into the game's super weapon forms** (the super Scatter, Lance, Seekers and Arc the frenzy uses), for the rest of the run: a name banner, a flash, a slow-motion beat and a fanfare. With three slots a player can evolve one pair and carry a third gun, or skip evolution and spread three guns wide. That is the central drafting decision.

The cards show the promise early: a gun card whose partner the ship already carries shows the pair's evolution name, so the player knows three minutes ahead what they are building towards.

### Passive cards

| Card | Effect per pick | Most |
|---|---|---|
| Hull | Max HP +20 (heals 20) | 5 |
| Armour | Damage taken −10 % | 4 |
| Field repair | +1 HP every 3 s | 3 |
| Firepower | All damage +12 % | 5 |
| Gun speed | Fire rate +10 % | 5 |
| Magnet | Medals pull from 22 px further | 3 |
| Capacitor | Laser charges 35 % faster | 3 |
| Talon | A wing drone (shoots down small bullets) | 2 |
| Nova | +1 Nova bomb | (while under 6) |

### Drafting rules

- Three cards per level. Weighted: a level for a gun the ship carries (×3), a new gun while a slot is free (×2), a passive it has (×1.5), a new passive (×1). At least one gun card while any gun can still level up.
- Builds this supports: **Glass cannon** (Firepower, Gun speed, one evolved pair), **Fortress** (Hull, Armour, Field repair, Talons), **Collector** (Magnet, Capacitor: the laser every 20 s), **Wide** (three guns at level 7 or 8, no evolution).

## 3. Supply crates and the orb roulette

- **Who drops one:** the Shadow Wing (level 1's miniboss), every boss, and elite Hammers (one each phase from phase 2).
- **Opening it:** flying into the crate stops the game. One, three or five orbs (about 60 / 30 / 10 %; a boss's crate is never a single orb) roll in one after another. Each spins through the build's icons with a ticking sound that rises in pitch, then lands on an upgrade with a chime a step higher than the last. A tap (or any key) collects the lot.
- **What an orb gives:** a level for a gun the ship carries, else a passive it has, else any card. The outcome is drawn from the run's own random stream when the crate opens, so a resumed run is the same; the spinning is only for show.

## 4. Difficulty over the run

- **Enemy health** scales with the run's clock in minutes, m (both levels count, so level 2 starts at m = 5): **K(m) = 1 + 0.12 m + 0.025 m²**. That is ×1.0 at the start, ×2.2 at 5:00, ×4.7 at 10:00 and ×27.1 at 30:00 for later levels (to be retuned when levels 3 to 6 come). Bosses take the same factor.
- **The opening:** hits cost half at 0:00, rising to the full cost at 2:00, because the ship starts at its weakest (Scatter level 1).
- **XP:** 3 to the first level (the first reward comes within the first half minute), then 3 more each level plus 0.08 × (level − 1)². A strong collector reaches about level 20 at 10:00.
- **Density** follows a phase table over the whole run (10 phases for two levels). It has a cap on planes up and on enemy bullets, the waves' mix, and the chance of two waves at once. Level 2 starts at the density level 1 ended on, minus a step, so a new level is a breather and not a reset.
- **The player's power** rises from about ×1 (Scatter level 1) to about ×15 to ×20 by 10:00 with a strong build (three guns, levels, Firepower and Gun speed). Enemy health is about ×4.7 and density rises too, so a good build is ahead by about 2× at 10:00. It feels powerful without making threats disappear. Later levels close the gap.

## 5. Game feel

| Moment | Feedback |
|---|---|
| A shot lands | A damage number (×10 of the game's damage value, so whole numbers), white; yellow and larger for big hits. One number per enemy at a time, adding up while it shows; at most 30 on the screen |
| The ship is hit | Sparks, a short freeze, the HP bar flashes white, the ship blinks |
| A squadron goes down whole | "SQUADRON", a medal fountain |
| Almost levelled (bar at 80 %) | The bar glows |
| Level-up | The cards; the dialog sound |
| Evolution | A white flash, slow motion, the evolution's name, a fanfare |
| Miniboss down | A shake, a crate |
| Boss down | A long rolling shake through the boss's death (strong at first, easing), a freeze, then the crate |

**The hit area:** the ship's hurtbox is larger than before (bullets hit 2.5 px further out; rams 3 px). The sprite stays the same. With HP, being hit is the currency of the mode: a pixel-precise hurtbox suits one-hit deaths, but with HP it makes damage feel random. A bigger, consistent hurtbox makes damage feel earned.

## 6. The full run (30 minutes) and the route choice

```
Level 1 (Islands) → Level 2 (Sea of Sand) → Level 3 (The Long Night) ┬→ Level 4 (Iron Forest) ┬→ Level 6 (Harbour City)
                                                                     └→ Level 5 (Winter Line) ┘
```

- Five levels of about 5 minutes are flown (1, 2, 3, then 4 or 5, then 6), plus the bosses and the breaks between levels: about 28 to 30 minutes.
- **The route choice after level 3** comes on the results screen: two cards, one per route, each with what it offers. *The Iron Forest*: more ground targets, so more medals and more XP, with dense flak. *The Winter Line*: fewer, harder enemies that each carry more, plus an extra supply crate. The choice is between growing the build fast and being safe, or taking risks for crates.
- **Between levels:** the results screen, then the next level's fly-in. HP is restored by a third of the maximum, as a reward for clearing the level. The build is kept in full.
- **What it needs:** levels 3 to 6 at 448 are the Vogelfrei plan's work (boss arenas and generator builders: `docs/vogelfrei-plan.md`). Until then they fly at 224 only. **v0.2 builds levels 1 and 2**; after level 2 the run ends as complete.

### What v0.3 built (build 1.2.6.88)

- The chain 1 → 2 → 3 → route → 6 (`SV_NEXT`), the route dialog after level 3's results (`SV_ROUTES`, `svRouteShow`, `svRouteGo`), and each level's set pieces and character in `SV_LEVEL`.
- **The Iron Forest** (level 4): medals ×1.25 XP, the bullet cap ×1.15. **The Winter Line** (level 5): the plane cap ×0.8, enemy health ×1.2, two elites a minute from the start, a supply crate dropped at 2:30.
- Enemy health after 10:00 rises linearly (+0.35 a minute, ×11.7 at 30:00). The quadratic alone would reach ×27 at 30:00, beyond what a full build can answer. Bosses take at most ×5: with the full factor the level 4 to 6 bosses took a bot with a full build 3 to 7 minutes.
- Every level flies at 448 (levels 3 and 5 were made wide for this). The arenas of levels 4, 5 and 6 still sit in the world's left half. `SV_LEVEL[n].wide: false` would fly a level at 224 inside a wide run.

## 7. What v0.2 builds

1. The bigger hurtbox; the start at Scatter level 1; pods into medals.
2. Up to three guns, levels 1 to 10, the drafting rules, the two evolutions, the build in the HUD.
3. Enemy health K(m); the phase table over ten minutes; elites.
4. Damage numbers; the boss shake; the evolution moment.
5. Supply crates with the orb roulette.
6. Level 1 into level 2 with the same build, the HP top-up, the run complete after level 2. Level 2 at 448 needs the desert builder opened up in the generator (worked on separately).

Later: levels 3 to 6, the route choice, the evolutions' extra behaviour beyond the super forms, a crate from the route's levels, an endless mode after level 6.

## 8. v0.4: density (owner: "it feels too easy, there need to be more enemies and more bullets")

Measured with the bot that does not dodge (level 1 at 448, 5:42 of play): before, 2.9 planes and 6.3 enemy bullets on screen on average (peaks 15 and 22); the phase table's caps (8 to 26 planes, 30 to 95 bullets) were never reached, the waves were simply too far apart and died too fast. After: 12.2 planes and 13.7 bullets on average (peaks 39 and 43), 20 to 43 bullets from minute 3, and the bot takes about twice the damage in minutes 4 and 5.

- **Pacing:** waves about twice as often (every 1.6 s at 0:00 down to 0.75 s at 9:00, was 2.8 to 1.1), doubled waves more often, and from minute 3 tripled waves (`three`). Caps raised to 14 to 40 planes and 60 to 180 bullets.
- **Popcorn swarms** (`svSwarm`, in every phase's mix): a line of 8 to 16 weak planes (health 1 + 0.2 a minute, outside the clock's factor) snaking in from a side or pouring down from the top. Few of them shoot, and only from minute 3. The whole line down pays a squadron's medals: the survivor horde, with the shmup's all-or-nothing chain.
- **More shooters:** in Survival 55 % of fighters fire (was 40 %), rising 3.5 points a minute to 90 %; from 3:00 a fighter's shot is a burst of two, from 6:00 of three (`svBurst`).
- **Revenge bullets** (`svRevenge`): a plane shot down fires one aimed shot back, 4 % of the time at 0:00 rising to 45 % at 12:00 (half for popcorn), never within 48 px of the ship, never from off the screen.
- **Cost:** at minute 25 on an emulated iPhone 13, 99 enemies and 102 bullets at once, 1.1 ms a step and 5.8 ms a frame drawn (was 20, 4, 0.02 ms and 2.5 ms). Not yet measured on a real phone.

## 9. v0.5: the second loop (replaced in v0.8 by loop 2 as a run of its own: section 12) (owner: "Just use the existing campaign loop levels for this. Use the same rules to extend those levels as we had already here.")

- **The choice:** when level 6's results are done, the run asks (`svLoopShow`, the route dialog's panel): **Land** ends it as before (RUN COMPLETE), **Second loop** flies on with the same build (guns, cards, level, HP, Novas, Talons, score and the run clock).
- **The levels** are the Campaign's own loop levels (`startEnigma(level, false, 1)`: their seeds, grounds, set pieces and bosses): level 1 at sunset with the carrier flyover, level 2's variant desert, level 3's loop set pieces, the autumn castle with The Moth, the blizzard on the Winter Line, the haze over the moved harbour. The order is the run's: 1, 2, 3, the route choice again, then 6.
- **448:** the loop levels are extended by the same rules as the first loop's (their ground plans are generated 448 wide, the boss areas centred by `AX()`, level 4's side tracks, level 6's side airbases); all six were flown to their bosses at 448 without an error, and nothing needed changing for them.
- **Harder, richer:** every plane shot down fires a revenge bullet (popcorn half the time; still never within 48 px), and medals give double XP (`SV.LOOP_XP`). The clock goes on, so enemy health keeps climbing (x12 at 30:00) and the phase table keeps repeating denser; a boss's factor stays capped at x5.
- **The end:** the loop's level 6 ends the run as a win (LOOP 2 COMPLETE); being shot down says which loop. The record's `last.loop` is 1. The HUD shows LOOP 2 under the clock.

## 10. v0.6: feel (owner picked: small freezes, the shake setting, slow motion behind the cards, the run summary)

- **The hurtbox (asked):** in Survival a bullet hits 2.5 px further out than in the other modes (`SV.HURT`: the ship's radius about 1.6 px becomes about 4.1, plus the bullet's own), a ram 3 px further on each side (`SV.RAM`); the sprite is unchanged.
- **Small freezes** (`feel.hitStop`): a whole squadron 3 frames (a popcorn line of 8 or more 4), an elite 5 with a faint flash, an evolution 8 with a flash and a shake. The boss's fall keeps its own, longer one.
- **Screen shake setting:** Settings > Screen shake: Full, Low (0.4), Off. In Survival the small shakes (under 8: hits, kills, Novas) are halved even at Full so a busy screen stays readable; a boss's fall keeps its weight. The random draws are the same whatever the setting (fixed-seed runs unchanged).
- **Slow motion behind the level-up cards:** the world runs one step in four (`SV.PICK_SLOW`) under a lighter veil instead of stopping; the ship holds its place and can't be hit (the hands are on the cards). The crate, the route and the loop choice still stop the game.
- **The run summary** on the game over screen (darker backdrop): the result, level, medals and squadrons, the guns; two charts by the minute (kills, damage taken; the peak minute bright, the levels' ends marked); each gun's share of the damage dealt (no overkill; the Arc's instant hits count); the best chain; the closest call (lowest HP survived, and when); the evolutions and when. Tallied in `tele.gdmg`, `tele.kills`, `tele.chain`, `tele.low`.


## 11. v0.7: balance (owner: 3:00 levels, at most 3 medals a squadron, silver and gold medals, a slower level path, harder hits, stronger bosses)

### The framework

Three ideas from the design literature carry this tuning:

- **The power curve must track the challenge curve** (Schreiber and Romero, *Game Balance*, the chapters on progression in PvE and on progress curves; Schreiber's *Game Balance Concepts* course, part IV). In a PvE run the player's power always rises; what matters is the *gap* between it and the world's. Before v0.7 the gap opened by itself: a whole popcorn line paid 8 to 16 medals, crates spent every orb on the carried guns, and a bot had evolved a pair by 8:00 and taken almost no damage after that. Flow (Csikszentmihalyi) needs that gap to stay small and to swing both ways.
- **Plan the curve backwards from milestones, then fit the formula to the measured income.** The survivor genre's own curve (Vampire Survivors and its followers) is close to linear per level: a small first step so the first card comes in seconds, then a fixed increment each level. A linear requirement against an income that rises with density gives fast early levels and slower late ones without a separate quadratic.
- **Several reward schedules at once** (section 1): the drip of bronze medals, the fixed-ratio level-ups, and the rare, visible high-value drops (silver from elites, gold from bosses) that the player chases at a risk.

### The milestones (loop 1 is 5 levels of 3:00 plus their bosses, about 22 minutes; loop 2 the same again)

| End of | Ship level (target) | What the build should have |
|---|---|---|
| Level 1 | about 6 | two guns, a passive or two |
| Level 2 | about 10 | three guns, low levels |
| Level 3 | about 14 | one gun near tier 4 |
| Level 4 or 5 | about 18 | a focused drafter close to the first evolution |
| Level 6 (loop 1) | about 21 | the first evolution for a focused build, not for every build |
| Loop 2 | about 40 | the second evolution late; never every card |

A full build is about 60 picks (guns: 2 new and 27 levels; passives: 30). Cards and crate orbs together should reach about half of it by the end of loop 1.

### What changed

- **Levels last 3:00** (`SV.T`); the set pieces' times are scaled to fit (`SV_LEVEL`), level 5's supply drop comes at 1:30.
- **The difficulty clock** (`svD`): enemy health, density, bursts, revenge shots and the cost of hits follow the run's clock *without its boss fights* (`s.bT` counts them). With 3:00 levels the fights are a third of the run, and a long fight made every later level harder, which made the next fight longer again (a bot's loop 1 took 33 minutes).
- **Medals:** a whole squadron pays **at most 3** (`SV.SQ_MEDALS`); a popcorn line of 8 or more makes one of them silver. Three kinds, worth (before the chain and the loop's x2): **bronze 1 XP** (every ordinary medal; in Survival the medal is drawn bronze), **silver 3** (elites, a long popcorn line, the Shadow Wing's three, a boss part shot off), **gold 10** (bosses: 2 at the first, one more every second level flown, 6 at the last; plus 3 silver). `SV.MV`, `svBossMedals`.
- **The level path:** XP for the next level is 8 + 15 x (level - 1) + 0.3 x (level - 1)² (`svNeed`; the square term, owner's pick, slows only the late levels: about the same to level 10, a fifth more XP in all by level 40), fitted to the bots' measured income (below). 25 a level overshot: the build fell behind, it killed less, earned less, and the bosses took 3 to 7 minutes.
- **Crates:** the boss's crate holds 2 orbs in loop 1 (3, or 5 at 30 %, in loop 2); the Shadow Wing's 1 (3 at 15 %); an elite drops a one-orb crate only the first time and every third after it, otherwise two silver medals (`SV.ELITE_CRATE`). An orb is drawn from what the build already has, weighted as the cards are, instead of always a carried gun's level.
- **Hits** cost about 1.6x v0.6's (`SV.DMG`: a small bullet 14, a big one 16, a shell 24, flame 28, rockets 32), and rise 2.5 % a minute of the difficulty clock up to x1.6, x1.2 more in the second loop (`svDmgK`). Armour still takes its share off. Hits still cost half at 0:00, rising to full at 2:00 (`SV.GRACE`): at 1:00 a veteran-like bot lost 157 HP in level 1.
- **Bosses** have **twice the health** (`SV.BOSS_HP`, on top of the clock's factor and its x5 cap; also the big pieces a boss brings into its fight, such as Ravenhold's prototype). From 8 s into the fight **planes join it** (`svEscort`): a wave every 5 s, 0.35 s sooner for each level flown (at least 2.2 s), at most 5 planes up plus 2 a level (the first boss light, the last of loop 2 with 23); from the fifth level now and then two waves at once. They are ordinary squadrons: shot down whole they pay their medals.

### Measured (`tests/survival-balance.mjs`, loop 1, the Iron Forest route)

A bot that can't die (HP stops at 1, so the damage is what it *would* have taken), drafting guns first. *Plain* is the harness's dodging bot (it sees every bullet at once); *veteran* is `tests/skill-bot.js`'s regular player (0.17 s to react, 8 bullets in mind). Neither fires the laser, so boss fights are longer than a player's.

| | Ship level at the end of levels 1 / 2 / 3 / 4 / 6 | First evolution | Boss fights | Damage a level (of 100 HP + upgrades) |
|---|---|---|---|---|
| v0.6 (5:00 levels), plain | 28 at 5:00 (1,130 medals in level 1, 1,280 of them squadron medals) | by 8:00 | 15 s (level 1) | 22 in level 1 |
| v0.7, plain | 7 / 12 / 16 / 19 / 22 | 19:20 (of about 23 minutes) | 76 to 135 s | 0 to 122 |
| v0.7, veteran | 7 / 13 / 17 / 22 / 25 | 17:51 | 88 to 184 s | 66 to 221 (155 in level 1, 87 of it in the boss fight) |
| v0.7, plain, both loops | 6 / 11 / 14 / 17 / 20, then loop 2 24 / 27 / 32 / 39 / 43 | 27:43 | 59 to 259 s | loop 2's level 6: 314, all in the boss fight |

The two *plain* rows were measured just before the last change (the escort then 8 planes plus 1.5 a level, hits at full cost from 1:00); the veteran row after it.

Loop 1 takes about 22 to 25 minutes with its bosses and results, both loops about 50. Squadron medals are still most of the medals *dropped* (dense waves), but each pays at most 3 and a bot collects only a part of them.

**Watch next (from real play):** level 1's boss is long for a Scatter 5 ship (the veteran bot took 87 HP there); the second loop's last levels run past a full build (the bot was taking 0 to 1 cards a level by then).

**With the square term (0.3), both loops:**

| Bot | Ship level at the end of levels 1 / 2 / 3 / 4 / 6, then loop 2 | First evolution | Boss fights |
|---|---|---|---|
| plain | 6 / 11 / 13 / 16 / 18, then 21 / 24 / 27 / 32 / 34 (was 43) | 27:47 | 69 to 183 s in loop 1, 33 to 90 s in loop 2 |
| veteran | 7 / 11 / 15 / 18 / 22, then 25 / 30 / 33 / 37 / 39 | 21:52 | 95 to 201 s in loop 1, 35 to 89 s in loop 2 |

The build is still full by loop 2's level 4 (0 or 1 cards offered there): loop 2's double XP (`SV.LOOP_XP`) and its 3 or 5 orb boss crates outrun the curve, and loop 2's levels cost less damage than loop 1's last (until its last boss). Next to try: `SV.LOOP_XP` 1.5 and loop 2's boss crates at 2 orbs.

## 12. v0.8: loop 2 is a run of its own (owner: "A successful round in Vampire Survivors is usually 25 minutes long; loop 1 as one experience and loop 2 as a separate, independent one, starting from zero")

- **Why:** carried over, loop 2 was a victory lap. The build was full by its fourth level (0 or 1 cards a level), its bosses fell in 33 to 90 s, and the whole run took about 50 minutes. A survivor round works at about 25 minutes: one arc from weak to strong against a world that keeps up. Two separate runs give two such arcs.
- **Entry:** Settings > Survival has a **Loop** button beside the width (Loop 1 / Loop 2, `settings.svLoop`). Loop 2 opens once loop 1 has been won (`won1` in the mode's record; an older record's wins count, as they were all loop 1's). The question after loop 1's level 6 is gone: level 6 ends the run, won. A run saved at the old question ends there, won.
- **Loop 2 from zero:** Scatter level 1, ship level 1, 100 HP, on the Campaign's loop levels (sunset, the variant desert, the autumn castle, the blizzard, the haze), the same route choice. The difficulty clock starts at 0:00 like loop 1's, with loop 2's own rules on top: every plane shot down fires back (popcorn half the time), enemies and bosses have about 20 % more health (the Campaign's own loop factor at its rank 0.8125 in `hpm()` and `spawnBoss`; a first try that added 25 % more on top made a bot's last boss take 8 minutes), hits cost x1.2 (`SV.LOOP_DMG`). The bosses take neither the loop factor nor a heavier escort: with both, the bots' loop 2 bosses took 2 to 6.5 minutes and the run 32 to 34. Medals give 1 XP as in loop 1 (`SV.LOOP_XP` is gone), and a boss's crate holds 2 orbs, so the build grows like loop 1's.
- **The record** keeps `won1` and `won2`; `last.loop` says which run it was.

**Measured** (`tests/survival-balance.mjs`, the Iron Forest route; the bots can't die and don't fire the laser):

| Run, bot | Ship level at the end of levels 1 / 2 / 3 / 4 / 6 | First evolution | Boss fights | The run, with bosses and results |
|---|---|---|---|---|
| Loop 1, plain | 6 / 11 / 14 / 17 / 19 | 21:58 | 84 to 236 s | about 24 minutes |
| Loop 1, veteran | 7 / 11 / 15 / 18 / 22 | 21:52 | 95 to 201 s | about 25 minutes |
| Loop 2, plain | 7 / 11 / 13 / 15 / 16 | 30:32 | 106 to 265 s | about 30 minutes |
| Loop 2, veteran | 8 / 11 / 14 / 16 / 18 | 22:37 | 109 to 347 s | about 30 minutes |

Loop 2 is the harder run: the veteran bot would have been shot down in every level (it took 72 to 192 HP a level against 100 HP). Its last boss was the long fight (4.5 to 6 minutes for the bots): it now has three quarters of a boss's doubled health (`SV.L2_LAST` 0.75, owner). Measured again: 265 -> 220 s (plain) and 347 -> 272 s (veteran, levels 1 to 4 flown the same as before), the runs about 27 and 30 minutes.


## 13. v0.9: weapon variety (owner: "most weapons are too similar in survivor mode"; "the distance the shots travel should start much lower, cooldown between shots longer in the beginning, spread of weapon")

The four existing guns are built (build 1.2.6.96): each fires from its own level table. The first two new guns, the Heckschütze and the Flak, are built too (build 1.2.6.97). The other new guns, the evolutions and the cards further down are still a proposal.

### Why the guns feel the same

1. **They all shoot up from the nose.** Scatter, Lance and Arc only hit what is in front. The Seekers also fire a straight pair of lasers, so in practice they are another forward gun. Three guns fire from the same point, so a build becomes one thicker wall of shots.
2. **Range barely changes.** Scatter and Lance shots stop at 60 to 70 % of the screen's height at every level (`s.rg`, set in update on a shot's first frame). The Arc's reach is 0.65 H for levels 1 to 4. Only the Seekers gain range (`SEEK[].rg` 0.5 to 0.74).
3. **Fire rate barely changes.** The Scatter fires every 7 frames (8.6 volleys a second) from level 1, the Lance every 4. Only the super forms are faster.
4. **Levels 8 to 10 add nothing you can see.** A gun's level changes its pattern only at levels 1, 3, 5 and 7 (`SV_TIER`); every other level is +15 % damage (`svGunDmg`), so most picks change a number, not the play.

**The rule for v0.9:** each gun owns one area of the screen to cover and one growth stat you can feel. Every gun starts short-ranged, slow and narrow, so each level visibly widens what it hits. Frames are at 60 fps; the Gun speed card still divides every cooldown (`fcd`).

### The existing guns, level by level (built)

`SV_GUNS` in `index.html` holds one row a level; `svGunFire` fires a gun from its row (the Arc: `svAura`). An evolved gun still fires the Campaign's super form through `firing()`. Frames at 60 fps; the Gun speed card divides every cooldown (`fcd`), the Firepower card multiplies every hit. Range is a share of the screen's height (H, 444 px on a phone held upright). The numbers below are the tuned ones; the first draft (the proposal) started weaker still, and the bots' first boss took 520 s with it.

**Scatter: a close-range shotgun.** It starts narrow and short and grows wider, longer and faster.

| Level | Pellets | Gap between pellets | Range | Cooldown | Damage a pellet | Extra |
|---|---|---|---|---|---|---|
| 1 | 3 | 0.16 rad | 28 % H | 18 | 3 | |
| 2 | 3 | 0.16 | 32 % | 16 | 3 | |
| 3 | 5 | 0.16 | 34 % | 16 | 3 | |
| 4 | 5 | 0.16 | 38 % | 14 | 3.1 | x1.5 within 32 px of the ship |
| 5 | 7 | 0.15 | 40 % | 13 | 3.1 | |
| 6 | 7 | 0.15 | 44 % | 12 | 3.2 | pellets push planes back 2.5 px |
| 7 | 9 | 0.14 | 48 % | 11 | 3.2 | |
| 8 | 9 | 0.14 | 50 % | 10 | 3.3 | |
| 9 | 11 | 0.13 | 54 % | 9 | 3.3 | |
| 10 | 11 | 0.13 | 58 % | 8 | 3.4 | each pellet passes through one plane |

**Lance: a slow, piercing sniper.** One bolt, straight up, no spread. The only gun that reaches the top of the screen.

| Level | Range | Cooldown | Planes it passes through | Damage | Extra |
|---|---|---|---|---|---|
| 1 | 45 % H | 30 | 1 | 6 | |
| 2 | 55 % | 30 | 1 | 7 | |
| 3 | 55 % | 24 | 2 | 11 | |
| 4 | 65 % | 24 | 2 | 12 | a wider bolt |
| 5 | 65 % | 20 | 3 | 15 | |
| 6 | 80 % | 20 | 3 | 16 | |
| 7 | 80 % | 16 | all | 20 | |
| 8 | 100 % | 16 | all | 24 | |
| 9 | 100 % | 14 | all | 25 | |
| 10 | 100 % | 12 | all | 27 | the bolt's line burns for 0.3 s after it (12 % of a bolt every 6 frames, once a tick however many lines a plane is on) |

**Seekers: the sides and the rear, without aiming.** No straight laser pair. The missiles leave from the sides, turn to planes below the ship too, and turn hard within 50 px of a target (otherwise a slow-turning missile circles it).

| Level | Missiles | Cooldown | Damage | Range | Sees | Extra |
|---|---|---|---|---|---|---|
| 1 | 1 (alternating sides) | 40 | 8 | 45 % H | 70 px | |
| 2 | 1 | 38 | 8 | 50 % | 85 | |
| 3 | 2 | 38 | 8 | 50 % | 100 | |
| 4 | 2 | 36 | 8.5 | 55 % | 115 | |
| 5 | 3 | 34 | 8.5 | 60 % | 130 | |
| 6 | 3 | 32 | 9 | 65 % | 145 | |
| 7 | 4 | 30 | 9 | 70 % | 160 | a 16 px burst |
| 8 | 4 | 28 | 9 | 70 % | 175 | |
| 9 | 5 | 26 | 9.5 | 75 % | 190 | a 20 px burst |
| 10 | 6 | 24 | 9.5 | 80 % | 200 | a missile that hits splits into three small ones |

**Arc: an aura, the close-range gun.** Bolts from the ship to the nearest planes within its radius in any direction, jumps of up to 40 px on from each (half damage), a hit on the gun's beat. A boss's parts are big: the aura reaches them from 1.5 times its radius (`SV_ARC_BOSS`). A dotted ring shows the radius.

| Level | Radius | Targets | Jumps | Cooldown | Damage | Extra |
|---|---|---|---|---|---|---|
| 1 | 44 px | 1 | 0 | 14 | 3.4 | |
| 2 | 50 | 1 | 0 | 13 | 3.6 | |
| 3 | 54 | 2 | 0 | 12 | 3.6 | |
| 4 | 58 | 2 | 1 | 11 | 3.9 | |
| 5 | 62 | 3 | 1 | 10 | 3.9 | |
| 6 | 66 | 3 | 1 | 9 | 4.2 | |
| 7 | 70 | 3 | 2 | 8 | 4.4 | |
| 8 | 76 | 3 | 2 | 8 | 4.7 | |
| 9 | 80 | 3 | 2 | 6 | 5.2 | |
| 10 | 84 | 3 | 2 | 6 | 5.7 | a plane it hits holds its fire for 1 s |

**The cards** name the change, written from the difference between two rows (`svGunLine`): "Range +20%, Fire rate +11%", "5 pellets", "Pierce 2, Fire rate +25%", "Chains 1, Radius +7%", "Missiles split, 6 missiles".

**Damage a second, old guns -> v0.9** (one gun, against planes held still with the ship at 72 % of the screen; enemy health factor left out):

| Gun | One plane 60 px ahead, level 1 / 5 / 10 | Five planes in a group, level 1 / 5 / 10 | One plane 140 px ahead, level 1 / 10 |
|---|---|---|---|
| Scatter | 15 / 36 / 52 -> 27 / 39 / 67 | 15 / 61 / 124 -> 27 / 128 / 426 | 14 / 16 -> 0 / 22 |
| Lance | 16 / 56 / 111 -> 11 / 45 / 181 | 16 / 57 / 112 -> 12 / 45 / 182 | 16 / 108 -> 11 / 176 |
| Seekers | 17 / 43 / 83 -> 24 / 47 / 132 | 20 / 44 / 84 -> 13 / 47 / 173 | 19 / 80 -> 11 / 118 |
| Arc | 19 / 41 / 57 -> 0 / 20 / 36 | 19 / 41 / 84 -> 13 / 78 / 143 | 19 / 54 -> 0 / 0 |


**Against the level-1 boss** (one gun, the ship held 50 or 120 px below the boss's lowest part, damage a second): Scatter 10: 74 / 48 -> 114 / 69; Lance 10: 95 / 92 -> 125 / 126; Seekers 10: 81 / 72 -> 128 / 98; Arc 10: 97 / 97 -> 125 / 2 (before the aura's 1.5 boss reach). The guns now differ by distance: the Scatter and the Arc want to be close, the Lance doesn't care.

**The bots.** `tests/survival-balance.mjs` now moves its bot in to its guns' reach (`SF.prefY`, a hook in `tests/harness.js` and `tests/skill-bot.js` that nothing else sets): 70 % of its longest gun's reach below the lowest plane above it, and in a boss fight its shortest gun's reach (at least 50 px). Without it the bot sat at 72 % of the screen and the short guns hardly touched a boss. `--guns SHA` holds a run to one build.

**Measured** (`tests/survival-balance.mjs`, loop 1, the Iron Forest route; the bots can't die and don't fire the laser; one run each, and the draft makes runs vary a lot):

| Run, bot | Build | Ship level at the end of levels 1 / 2 / 3 / 4 / 6 | Boss fights (levels 1, 2, 3, 4, 6) | First evolution | The run, with the last boss |
|---|---|---|---|---|---|
| Old guns, plain | S, A, H | 6 / 11 / 14 / 17 / 20 | 109, 74, 82, 150, 240 s | 21:59 | about 27:00 |
| v0.9, plain | S, L, H | 7 / 11 / 15 / 19 / 21 | 130, 99, 76, 144, 173 s | 16:45 | about 26:20 |
| v0.9, plain | S, L, H | 6 / 10 / 14 / 17 / 20 | 179, 136, 100, 124, 200 s | 23:21 | about 28:20 |
| v0.9, plain, `--guns SHA` | S, H, A | 6 / 11 / 14 / 18 / 20 | 172, 64, 54, 258, 268 s | 14:20 | about 29:35 |
| v0.9, plain, `--guns SHA` | S, A, H | 6 / 11 / 14 / 18 / 20 | 149, 84, 53, 160, 194 s | none | about 26:40 |
| Old guns, veteran | S, L, A | 7 / 12 / 15 / 18 / 20 | 201, 96, 87, 156, 75 s | 21:48 | about 26:15 |
| v0.9, veteran | S, L, A | 6 / 9 / 12 / 16 / 18 | 230, 147, 90, 176, 186 s | 29:51 | about 29:50 |

The plain bot's runs keep loop 1's length (about 26 to 29 minutes with the bosses). The first boss is the slow one now (130 to 180 s, was about 110): the ship starts weak, as asked. The veteran bot, which closes in with human limits, is about two ship levels behind the old guns and about 3.5 minutes longer; if playtests agree, the first levels' damage is the dial (the Scatter's and the Lance's levels 1 to 4).

### The Heckschütze and the Flak (built)

Two more rows in `SV_GUNS` (`T`, `F`), offered like the others (`SV_GUN_ALL`). Neither has an evolution yet; at level 10 they stay as they are. Neither has a Talon form: the Talons keep the first gun's (the Scatter's).

**Heckschütze (tail gunner): behind and beside the ship.** It aims at the nearest plane or boss part behind the ship or to its sides, up to 20° above sideways (`SV_TAIL_UP`), within its range, and holds its fire while there is none: it never shoots forward (owner: "allow it to shoot everywhere behind the plane, even on sides"; a boss is usually ahead, not always). A red tracer. In-game name HECKSCHUETZE (the pixel font has no Ü).

| Level | Barrels (0.44 rad apart) | Range | Cooldown | Damage | Extra |
|---|---|---|---|---|---|
| 1 | 1 | 25 % H | 30 | 4 | |
| 2 | 1 | 28 % | 27 | 4 | |
| 3 | 1 | 32 % | 24 | 4.5 | |
| 4 | 2 | 32 % | 24 | 4.5 | |
| 5 | 2 | 36 % | 21 | 5 | |
| 6 | 2 | 40 % | 18 | 5 | |
| 7 | 3 | 40 % | 18 | 5.5 | |
| 8 | 3 | 45 % | 15 | 6 | |
| 9 | 3 | 50 % | 12 | 6.5 | |
| 10 | 3 | 50 % | 10 | 7 | marked targets (owner picked it): a plane or boss part it hits is marked for 2 s (red corner brackets) and takes 25 % more damage from every gun (`SV_MARK`); every 2 s it also spots: it marks the nearest unmarked plane or boss part behind the ship or to its sides, at any distance, without firing (owner: "only if it spots to the side or behind, it can't mark in the front") |

**Flak: far ahead, in groups, air only.** A shell (4.5 px a frame) can't burst in the first 40 % of its range; past that it bursts when a plane is within 60 % of its blast, and at the end of its range anyway (`SV_FLAK`). The burst hurts every plane and boss part within the blast, never the ground. Never a direct hit. A pale ball that blinks once armed; a burst throws a ring of sparks.

| Level | Shells (0.25 rad apart) | Range | Blast | Cooldown | Damage a burst | Extra |
|---|---|---|---|---|---|---|
| 1 | 1 | 45 % H | 16 px | 60 | 10 | |
| 2 | 1 | 45 % | 18 | 56 | 10.5 | |
| 3 | 1 | 50 % | 20 | 52 | 11 | |
| 4 | 1 | 50 % | 22 | 48 | 11.5 | |
| 5 | 1 | 55 % | 24 | 44 | 12 | |
| 6 | 2 | 55 % | 24 | 42 | 13 | |
| 7 | 2 | 60 % | 26 | 38 | 14 | |
| 8 | 2 | 60 % | 28 | 34 | 15 | |
| 9 | 2 | 65 % | 30 | 30 | 16 | |
| 10 | 2 | 65 % | 32 | 26 | 17 | a burst leaves a cloud for 1 s that hurts the planes in it (15 % of a burst every 10 frames) |

**Measured** (`tests/survival-balance.mjs`, loop 1, the Iron Forest route, plain bot, one run each):

| Build | Ship level at the end of levels 1 / 2 / 3 / 4 / 6 | Boss fights (levels 1, 2, 3, 4, 6) | First evolution | The run, with the last boss |
|---|---|---|---|---|
| S, F, T (`--guns STF`) | 5 / 11 / 14 / 18 / 19 | 217, 118, 120, 146, 147 s | none | about 28:30 |
| S, F, H (the draft's own) | 6 / 11 / 14 / 19 / 20 | 200, 118, 96, 261, 274 s | 19:39 | about 31:50 |
| S, H, T (the draft's own) | 6 / 10 / 14 / 17 / 20 | 191, 303, 159, 214, 836 s | 30:29 | about 44:20 |

**Open (answered in v0.9e, below): the Heckschütze in boss fights.** These runs were flown before it could shoot boss parts and planes just ahead of its wings. A boss is usually ahead, so the tail gun added little to its fight (only to the escorts that come from behind). In the third run the Seekers evolved only 3 s into the last fight and the bot took 82 hits; that fight took 14 minutes. Measured again with the wider aim and the marks (one run each):

| Build | Ship level at the end of levels 1 / 2 / 3 / 4 / 6 | Boss fights (levels 1, 2, 3, 4, 6) | First evolution | The run, with the last boss |
|---|---|---|---|---|
| S, H, T (`--guns SHT`) | 6 / 10 / 13 / 17 / 19 | 215, 258, 144, 191, 759 s | 26:21 | about 42:10 |
| S, T, F (`--guns STF`) | 6 / 10 / 13 / 17 / 19 | 320, 589, 230, 266, 369 s | none | about 45:35 |

The last boss with the Seekers and the Heckschütze still took 12.5 minutes (82 hits): a boss is mostly ahead, so the tail gun rarely hits a part and so rarely marks one. With the Lance, the Arc or the Flak as the third gun that fight took 173 to 274 s. The second run is the draft more than the guns: the cards went to the Scatter, so the Flak and the Heckschütze were at levels 1 and 2 after level 2 (the same build earlier: about 28:30). Still open: something for the tail gun in boss fights. The spotter (added after these runs) marks only behind and to the sides too, so it rarely reaches a boss; it spreads the marks over more planes.

### New guns (proposal; all built by v0.9c, below)

Each covers an area or direction the others don't:

| Gun | Where it hits | Level 1 | What grows | Level 10 |
|---|---|---|---|---|
| **Heckschütze** (tail gun) | Behind: aims at the nearest plane below the ship | 1 shot every 30 f, range 25 % H | rate, then a second barrel at ±25° | shots bounce once |
| **Trabant** (orbiting orbs) | A ring around the ship | 1 orb, radius 20 px | more orbs (up to 4), radius, speed | the orbs also destroy small bullets |
| **Flak** | Far away: a shell bursts at a set distance and does nothing up close | 1 shell every 60 f, a 14 px blast | blast radius (up to 30 px), rate, 2 shells | a burst leaves a cloud that keeps hurting |
| **Minenleger** (mine layer) | Where the ship has been | 1 mine every 90 f, lasting 4 s | count, lifetime, blast | the mines drift towards planes |
| **Breitseite** (broadside) | Left and right, at planes coming in from the sides of the 448 world | 2 shots sideways, range 20 % of the width | range, rate, then angled pairs | volleys alternate with no pause |
| **Bumerang** | Forward and back: a blade flies out and returns through the ship | 1 blade, out to 30 % H | blades, range, size | the blade circles once at the end |
| **Flammenwerfer** (flamethrower) | A short cone ahead that sets planes burning | a 30 px cone, damage over 2 s | cone length (up to 70 px), width | burning planes set their neighbours alight |
| **Feuerspur** (fire trail) | The ship's own path burns | a trail of 0.5 s | trail length, width | the trail now and then throws sparks forward |

Heckschütze and Flak are the cheapest to build first: a `pshot` with another angle or range, and the existing explosion.

### Evolutions and cards (proposal; the pairs and the cards built in v0.9d, below)

- **New pairs:** Flammenwerfer + Feuerspur -> **PHÖNIX** (the trail sets planes alight, burning planes explode); Flak + Minenleger -> **SPERRFEUER** (barrage: flak bursts scatter mines); Trabant + Breitseite -> **KARUSSELL** (carousel: the orbs fire outward).
- **A gun plus a passive card may also evolve a gun** (say, Lance + Firepower). With three gun slots a two-gun evolution uses two thirds of the build; this leaves room for more variety.
- **New passive cards**, which only mean something once range is short: **Reach** (+15 % range), **Calibre** (+20 % size and blast radius), **Ammo** (+1 shot or pellet).
- **A card names its change** ("Range +20 %", "+2 pellets", "Pierce 3"), written from the difference between two rows of the gun's table, so every pick says what it does.

### More from behind and below (v0.9b, built; owner: "Enemy planes that exit the screen come back and shoot at the player, a rear gun is very handy here. There should also be more tanks in general, more trains with tanks. Some squadrons flew in a long line, break those up and have some attack more from the sides or sometimes from below on the outer edges")

The rear gun had little to do; these give it targets and widen where trouble comes from.

- **Returners** (owner picked "more, rising with clock"): in Survival a fighter comes back from level 1 (the Campaign: from stage 2). The share is 25 % at the start of the difficulty clock, +2.5 % a minute, up to 50 %. A returner turns back on the ship from the bottom or a side (as before) and now fires a burst of three (9 frames apart) as it lines up. `mkFighter`, the fighter's `e.back` code.
- **Tank cars** (owner picked "tanks ride on flatcars"): `tankcar`, a flatcar carrying a tank (16 HP, 900 points). Its turret aims like a tank's and fires a shell every 1.5 to 2 s while the train rolls; shot off, the car rolls on harmless; the tank goes down with its car. In Survival `carKind` makes 30 % of a train's cars tank cars, rising 2 % a minute to 50 %; the rest flak flatcars and boxcars as before. All Survival trains use it: the plans' railways (levels 2 and 6), the country railway, level 3's arena rails and level 5's supply trains.
- **More trains:** a plan's railway gets a train every 500 px of a run instead of every 900, and a ground spawn tries one on 35 % of rolls instead of 20 %.
- **More tanks:** room for 5 tanks (+ loop) instead of 3, and a quarter of Survival's ground spawns (`SV.TANKS`) first try a tank convoy on the road below (when there is none, the spawn goes on as before).
- **Popcorn broken up:** a swarm of 8 to 16 is now 2 to 4 groups, each its own squadron (medals when that group is down whole). The first comes down from the top or snakes in high from a side, as before; each other group takes one of: across the middle from a flank (30 % to 55 % of the screen down, climbing gently), from the top, from a side, or (from phase 1, 30 %) climbing from below at the screen's outer edges (within 26 px of the side), where a third or more of them fire up at the ship. Groups alternate sides.

### The other six (v0.9c, built; owner: "Go to the other new guns")

Each has its own table in `SV_GUNS` and is fired from `svGunFire` (the ones that are no plain shots through `SV_OWN`); what they leave on screen (mines, blades, the trail) lives in `SVM`, `SVU`, `SVZ`, outside the snapshot. They hurt planes and boss parts; only the Bumerang's blade and the Breitseite's shots also hit the ground. Each level 10 adds a trait, named on its card.

| Gun | Level 1 | Level 10 | Level 10 trait |
|---|---|---|---|
| **Trabant** (O) | 1 orb, 20 px out, 4 px, 3 a touch (each thing once every 12 f) | 4 orbs, 38 px out, 7 px, 5.4 | the orbs eat small bullets |
| **Minenleger** (M) | 1 mine every 90 f, tossed a little ahead, lasts 4 s, blast 14 px, 9 | 3 mines every 44 f, 7 s, 26 px, 15 | the mines drift towards planes within 70 px |
| **Breitseite** (B) | 1 shot a side every 40 f, 20 % of the screen's width, 5 | 3 a side every 20 f, 48 %, 8 | each side's volley turns to the nearest plane on that side |
| **Bumerang** (U) | 1 blade every 70 f, out to 30 % of the screen and back, 5 each pass | 3 blades every 40 f, 55 %, 9 | a circle at the far end |
| **Flammenwerfer** (W) | a cone 40 px long (boss parts from 1.4 times as far), ±16°, 1.4 every 10 f; a plane it hits burns 1 s | 80 px, ±26°, 2.6 every 6 f, burns 2 s | a burning plane sets those within 22 px alight |
| **Feuerspur** (Z) | the path burns 0.5 s, 5 px wide, 2 every 8 f | 1.5 s, 10 px, 4.2 every 5 f | the trail throws sparks forward |

The balance bot (`tests/survival-balance.mjs`) closes in to the Trabant's circle, the Flammenwerfer's cone and the Bumerang's reach; the Minenleger, the Feuerspur and the Breitseite don't move it.

**Measured** (`tests/survival-balance.mjs --skill veteran`, loop 1): the first runs, with the bot drafting only the new gun, left the Scatter at level 1 to 4 and took 13 to 25 minutes a boss (Minenleger and Flammenwerfer). Two fixes: mines are tossed ahead, the flame reaches boss parts from 1.4 times its length; and with twelve guns the new-gun cards share a fixed weight (`SV.NEW_GUNS_W` 10; an owned gun's level weighs 3), so a gun you have still comes up. After them, Scatter, Flammenwerfer, Minenleger: bosses in 56 to 183 s; the default bot (Scatter, Heckschütze, Minenleger: two rear guns) 302 to 403 s.

**Medals and bullets** (owner: "only use silver and gold medals as bronze looks too close to bullets"): the ordinary medal is drawn silver, the 3 XP one gold, the 10 XP one the big glowing gold (the codes stay b, s, g); in Survival an enemy's round bullet has a yellow ring between its red core and the black outline.

### Evolutions and cards (v0.9d, built; owner: "Go on")

- **Three new evolutions**, each when both guns of a pair reach level 10. Unlike HORNISSE and GEWITTER (which become the Campaign's super weapon forms), both guns keep firing their level 10 row and the pair gains a trait (`SV_EVOX`):
  - **PHOENIX** (Flammenwerfer + Feuerspur): the trail sets planes alight (1.5 s); a burning plane going down bursts (26 px, 4 x the flame's level 10 hit) and sets what is round it alight.
  - **SPERRFEUER** (Flak + Minenleger): every Flak burst scatters 3 hunting mines round it (2.5 s, 60 % of a level 10 mine's hit).
  - **KARUSSELL** (Trabant + Breitseite): each orb fires a shot outward every 14 frames (35 % of the screen's width, 1.5 x an orb's touch).
- **Three new passive cards** (`SV_CARDS`), applied to every gun's row as it fires (`svRow`), never to its table or to an evolved Campaign form: **Reach** (range +15 %, 3 times; also the Arc's and the orbs' radius, the flame's length, the Seekers' sight), **Calibre** (blasts, orbs, blades, bolts and the trail +20 %, 3 times), **Ammo** (+1 pellet, missile, target, barrel, shell, orb, mine, shot a side or blade, 2 times; offered once a gun has a count).
- Not built: a gun plus a passive card evolving a gun (the proposal above).

**Measured** (v0.9d, `--skill veteran`, loop 1, one run each): Scatter, Feuerspur, Flammenwerfer: bosses 172, 109, 162, 173, 209 s; Scatter, Breitseite, Trabant: 172, 104, 117, 232, 313 s; the default bot (Scatter, Flak, Arc): 136, 56, 59, 140, 94 s. None of these runs reached a new evolution: the second gun of the pair was at level 8 or 9 when loop 1 ended.

### The Heckschütze in boss fights (v0.9e, built; the open item above)

The tail gun never shoots forward (owner), and a boss is mostly ahead. So in a boss fight it does something else: **while a boss is up and nothing is behind the ship or to its sides within its range, the gunner hands ammunition forward**, and the other guns' cooldowns run faster: 15 % at its level 1, rising evenly to 35 % at level 10 (`SV_LOAD`, `svLoader`). As soon as a plane or boss part comes behind or beside the ship it turns round and fires as before. Small red sparks run up the ship while it loads. Its level 10 marks and spotter are unchanged.

**Measured** (`--skill veteran --guns SHT`, loop 1; the same seed before and after, the runs part after level 2):

| Build | Boss fights (levels 1, 2, 3, 4, 6) | Guns at the end | First evolution |
|---|---|---|---|
| before (1.2.6.101) | 172, 104, 179, 234, 292 s | S10, T7, H3 | none |
| with the loader (1.2.6.102) | 172, 104, 155, 187, 151 s | S10, T6, H10 | HORNISSE at 28:54 |

### What comes next

- Tune the new guns from play.
- A gun plus a passive card evolving a gun (the proposal above; not built).
- The new evolutions are not reached in loop 1 by the bot: if play shows the same, make a pair's second gun come up sooner once the first is at level 10.
