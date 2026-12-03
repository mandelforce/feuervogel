# Feuervogel Survival: the run design (v0.2)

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

## 9. v0.5: the second loop (owner: "Just use the existing campaign loop levels for this. Use the same rules to extend those levels as we had already here.")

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

