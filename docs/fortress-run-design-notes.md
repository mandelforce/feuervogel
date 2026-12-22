# Fortress Run: design notes after Horizon 1's first build (milestone 10)

These notes hold the design document (*Feuervogel: Fortress Run*, November 2026) against what was built, so the two do not drift apart (its section 18.13, stage 6).

For how the code is laid out, read `ARCHITECTURE.md` ("Fortress Run"); for the milestones, the assumptions and every measurement, read `docs/fortress-run-assessment.md`.

The notes keep three kinds of statement apart:

- **Decided** by the owner, quoted.
- **Built**, a fact that can be checked in the code or the tests.
- **Proposed**, which needs the owner's view.

Build 1.2.6.78, branch `claude/fortress-run-m6`. Fortress Run is reached from Settings > Fortress Run at the title, on every build (owner, 2026-11-29).

---

## 1. The loop of design section 16, step by step

| # | Design 16 | Built |
|---|---|---|
| 1 | The player sees Graf Zeppelin and a limited battlefield picture | The hub: the map under the fog of war (3 of about 10 places known at the start), the hull, Orbs and enemy stock |
| 2 | Enemy activity or an opportunity appears | Formations appear each step (Orb convoys, assault groups), within the difficulty's limits |
| 3 | The player discovers or receives information about it | Radar contacts (2 places, 3 with the mast), identification next to Graf Zeppelin or where a sortie flew lately, reports of what was seen |
| 4 | The player chooses whether to intervene | The situations list (threats, contacts, opportunities, the objective, a patrol); Hold position; Move |
| 5 | A sortie is generated from the situation | The brief: the situation's place gives the climate, its purpose the encounters (looked for among the composer's sub-seeds) |
| 6 | The player sees its expected challenge | Low / Moderate / High / Extreme with pips and a main threat, worked out from the sortie itself |
| 7 | The player flies the existing Feuervogel action | A composed sortie, as a Daily Sortie's is: the same shmup, at the run's action difficulty, with the hangar's loadout |
| 8 | The result changes the world | Cleared: the formation is weakened or destroyed. Arrivals change the enemy's stock and the hull. Flying explores and lights the ground |
| 9 | The player receives Orbs or other consequences | Convoys' cargo, patrols' finds, a lost aircraft's cost; the debrief lists them |
| 10 | Resources improve Graf Zeppelin | Radar mast, flak batteries, hangar, engines, repairs |
| 11 | The next situation emerges from the changed world | The step after each sortie; the enemy pursues Graf Zeppelin and grows stronger with every delivered convoy |
| (goal) | Owner: "win condition would be to destroy the enemy's sky fortress" | At the northernmost stronghold. The brief flies the sky fortress itself, and clearing it wins the run |

---

## 2. Design sections against the build

### Built as the design asks

- **Mode separation (3.1, 18.3).** Built.
  - Enigma Run, Retro Run and the Daily Sortie keep their behaviour. At every milestone their suites ran unchanged (213, 18 and 341 checks), plus smoke, layout, menu navigation, fixed seed and the composer.
  - Fortress code asks `fortressOn()` before the Daily Sortie's branches and never edits one.
  - The composer was never changed for Fortress Run. `tests/compose-fingerprint.test.mjs` pins every date of 2026–27.
- **Fortress Run's own state (3.3).** Built: its own key and format (version 7), upgraded from every older one, and never read by other modes. The player's own saved difficulty is protected while a Fortress sortie flies.
- **Mode difficulty and sortie challenge kept apart (5, 18.8).** Built.
  - The challenge never reads the mode difficulty; budgets are read at Veteran's column, and a Node test and a browser test check it.
  - The difficulty changes only the war's pressure (`PRESSURE`) and, by the owner's choice, the sorties' action difficulty.
- **The fog of war, "Ash Mode" (8).** Built.
  - The four layers of design section 8 are kept apart: the actual world (`worldOf`, the state), what was explored (`explored`), what is believed (`knowledge`: identified, contact or nothing), and what is shown (`picture`).
  - Hidden formations still act. The owner named it "fog of war for now", because "Ash mode" is an existing visual setting.
- **Canonical battlefield (9), the smallest useful form (9.5, 18.7).** Built.
  - The world is plain data from a seed: places, routes, climates and units, never pixels. Briefs are data too: kit, seed, sub-seed and purpose.
  - The PC and phone client turns them into a composed shmup level and a 224 px map. Another client could read the same data its own way.
  - Seeds are derived per purpose (world, mission, spawn, target), so one never shifts another (9.4).
- **Evolutionary architecture (14.6, 18.6).** Built.
  - The rules are one pure file, `tools/fortress.js`: no DOM, no `Math.random`, plain data in and out, and 152 Node tests. It is written to be ported to Rust nearly line for line.
  - The game's side is one section of `index.html` plus small, additive hooks.

### Built differently from the design, or narrower

| Design | Built | Why, and what it closes or keeps open |
|---|---|---|
| Sortie purposes (4.2): attack, defence, interception, escort, reconnaissance, rescue, disruption, investigation | Patrol, interception, defence, investigation and the attack on the sky fortress | The encounters exist for these. Escort and rescue need new encounter content; reconnaissance is close to patrol and investigation. Nothing in the brief or the core closes them: a purpose is one entry in `PURPOSE_ENC` plus its effect |
| Withdrawal as a legitimate choice (4.3) | Pause > Quit is a withdrawal: no effect on the formation, no cost, the world moves a step | An in-flight "withdraw" (leaving with partial effect) needs game code in the shmup; deferred |
| Orbs' biological, energetic mystery (6) | One resource, the Orbs, with no lore in the hub | Kept simple, as design 6.3 asks. The lore can come with the text pass |
| Enemy Orb supply chain (6.2): extraction → transport → distribution → use | Orb sites → convoys → works or strongholds → the enemy's stock, which makes assaults stronger | Distribution to factories and research is one number for now |
| Graf Zeppelin's defence: auto-defence handles small threats (3.5) | The guns stop 1 (to 3) strength of every strike; a weakened assault is driven off | Elite and command units (3.5, 7.2) are not built |
| A railway, river or bridge as a strategic interception point (7.1, 9.6) | Roads and railways join places; convoys keep to the enemy's country | Rivers and the water-convoy example (9.6) are not in the strategic map yet. The game's valley convoy exists, inside one Campaign plan |
| ETA (11.1) | Steps to a formation's goal | Graf Zeppelin moves one step at a time, so it needs no ETA yet |

### Deferred, as Horizon 2 and 3 ask

Not built, and nothing was built towards them beyond keeping the data plain and the client separate:

- multiplayer, the bridge, roles, characters and rescue (10, 11);
- XR and physical environments (12);
- other vehicles and genres (4.4).

---

## 3. The open questions of design section 17, as far as the build answers them

The figures come from bot playtests: a fixed playing policy and a fallible pilot. They are evidence for the owner, not playtests with people.

**World and simulation**

- **How large should the battlefield be?** 8 to 11 places in four climate bands. A purposeful player explores about 82 % of them within 15 sorties.
- **How quickly do formations move?** One place per step. A step is one sortie, one Hold or one move.
- **How many simultaneous threats can a player manage?** 2, 3 or 3 formations at once (Rookie, Veteran, Ace). Holding position only sinks every run in about 10 steps; flying keeps it alive.
- **How much of the simulation continues during a sortie?** None: one step passes when it ends. The frame loop never runs the strategy.
- **How does Graf Zeppelin move?** To an explored place next to it, one a step, two with engines. Moving to engage, instead of flying from where it lies, loses a little more often (21 against 16 of 200 runs): it is a trade-off.

**Sorties and encounters**

- **Urgent threats against optional opportunities:** threats come first in the list, with their steps to the fortress; opportunities say what they pay; contacts are unknown.
- **How outcomes translate into consequences:** cleared costs the formation 2 strength; a convoy destroyed pays its cargo; withdrawn costs nothing; a lost sortie costs a replacement aircraft (0 to 1 Orbs).
- **The smallest useful canonical map:** see section 2.

**Difficulty**

- **When is it chosen?** At the start of a run, and it is fixed for the run.
- **What does it change?** The war's pressure: threats at once, aggression, how fast the enemy grows, repairs and resources. It also sets the sorties' action difficulty.
- **The challenge indicator:** a word, pips and one main threat. Its rule is separate from its presentation and never reads the mode difficulty. Section 4 shows it now predicts a bot's flights moderately: a rank correlation of 0.45 on fresh sorties, rising level by level.
- **The measured spread:**
  - Over 30 steps without a goal: Rookie loses 1 % of runs, Veteran 39 %, Ace 72 %.
  - With the goal, over 40 steps: Rookie wins 94 %, Veteran 75 %, Ace 62 %.

**Economy and progression**

- **Costs:** radar mast 5; flak batteries 4, then 8; hangar 3, then 6; engines 4; a repair 2 Orbs for 2 to 3 hull.
- **Effect:** the same naive flying loses 77 of 150 runs without spending and 12 with it.
- **Which upgrades change capabilities:** all of them. Reach and radar, how many strikes the guns stop, what each sortie starts with, how far Graf Zeppelin moves.

---

## 4. Playtest: does the challenge rating predict the flight?

Design 16 asks whether players can understand the sortie challenge indicator and make decisions on it. That needs the indicator to say something true about the flight.

**How it was tested.** `tests/fortress-playtest.mjs` flies Fortress briefs of every challenge level in the real game:

- **The pilot:** the harness's fallible "human" bot, which holds its decisions for 8 frames and reacts late, on Veteran. It is immortal, so every flight ends, and it counts the hits a mortal ship would take.
- **What is compared:** the rating's points against the hits per minute, by rank correlation.

**What was found, in order:**

| Rule | Flights | Rank correlation | Hits per minute, Low → Extreme |
|---|---|---|---|
| Milestone 4's rule: encounters, boss form, ground heat, length, force | 12 (some repeated) | 0.27 | 0.43, 0.64, 1.36, 0.40 |
| Plus a climate part taken from the Daily Sortie's own bot baseline | 24 distinct | 0.01 | 0.65, 1.22, 1.27, 0.73 |
| Re-weighted, fitted on those 24 flights | the same 24 (inflated) | 0.48 | |
| **The same rule on 24 fresh sorties it was not fitted on** | 24 distinct | **0.45** | **0.60, 0.76, 0.95, 1.07** |

**What it showed about the flights:**

- **The count of set pieces barely moved the bot's hits.** Desert sorties full of them were easy for it.
- **Fortified ground and the climate did move them.** City sorties were the hardest (1.15 to 1.46 hits a minute), forest and desert 0.7, temperate 0.5.
- **The Daily Sortie baseline's climate figures did not carry over.** It rates the forest hardest (2.97), but those are hand-made levels; in Fortress sorties the forest flew easy.

**The rule now:**

- Encounters count a quarter of what they did.
- Ground heat counts double.
- A climate part comes from Fortress's own flights.
- The bounds are re-set to the same shares (about 30 / 30 / 28 / 12 %).
- It still never reads the mode difficulty.

**Limits:**

- A bot is not a person. Set pieces may stress people far more than an algorithmic dodger, and readability and stress are invisible to it.
- 48 flights is a small sample.

The playtest can veto a rule that is clearly wrong; it cannot prove one right. Playtests with people (section 6) should check it again, and the playtest tool's `--json` output lets the weights be fitted again from new flights.

---

## 5. Findings from building and playtesting

- **Hub layout bugs, both caught by screenshots, not by tests:**
  - The hub did not scroll on phones (milestones 2 to 5), so its lower part could not be reached.
  - The Develop and Move lists could not be closed (milestones 6 to 9), because a class's `display` overrode `hidden`.
  - Both are fixed, and the browser test now checks what is really shown.
- **Before Fortress Run, two problems were found and reported, not fixed:**
  - With audio on, a composed sortie's sound code can draw from the simulation's random stream, so resuming exactly depends on whether audio is on.
  - A Daily Sortie saved near frame 1500 does not resume exactly.
- **The browser test's run seeds vary between executions** (start-up timing). Checks must hold for any seed; one check that did not was corrected.
- **The challenge rating was a hypothesis until it was flown.** Its first rule predicted the bot's flights only weakly, and a climate table borrowed from another mode's measurements made it worse. Measuring, and then checking on sorties the fit had not seen, gave a rule that holds (section 4).

---

- **The first human playtest (owner):** the text map was confusing and the war carried no urgency. Milestone 11 answers both: a symbol map to tap, and a visible clock (hull strip, countdown badges, an alert with the hull it would cost). Whether it is enough is for the next playtest.

## 6. Proposed next steps (for the owner to choose)

1. **The length of a war.**
   - **What was measured:** a purposeful run is won in about 8 steps.
   - **Options:** the sky fortress could need several cleared attacks (more on harder difficulties), or be shielded by the enemy's Orb stock. The second would make denying convoys part of the victory (design 6.2).
2. **Playtests with people**, on a phone and a PC, with the questions of design section 16. The bot cannot judge whether the strategic layer is interesting or the hub readable.
3. **Visibility:** decided (owner, 2026-11-29): Settings > Fortress Run on every build.
4. **Content for the remaining purposes:**
   - escort and rescue (new encounters);
   - the river and the water-convoy example of design 9.6, as a strategic route (the game's valley convoy is the model);
   - elite and command units (3.5).
5. **The text pass:** the Orbs' lore, the places' descriptions, and the briefs' voice.
