# The 3D levels: what is weak, what to build, in what order

A plan for the owner to decide on. Built so far: level 2's desert, and with it the desert days of the Daily Sortie (section 4). Level 1's chalk coast with The Landing is a first part (`?level=1&land=valley`, `&at=1832` starts just before it), and on the last stretch before the boss the Broadside (`&at=3830`); the Iron Leviathan (`&at=4150`) is fought in one go: off the coast, where it lies along the beach and fires broadsides, then out to sea after it, in a curve and low over its stern, its sides and its bow until its guns are gone and the core opens, and what is shot off it stays a wreck; beaten, it burns and sinks slowly, and a last shot shows the player's plane from the front, coming out of its fire and smoke; the Hedgerows are not built. It is off unless asked for with `?land=valley`.

## 1. What is weak today

Seen by flying through all six levels in the 3D page and taking pictures of several stretches of each.

| Level | Good | Weak |
|---|---|---|
| 1 | The sea, the islands, the landing | The mainland: flat farmland that repeats, no landmark after the beach |
| 2 | The harbour | Then sand, and more of the same sand. The rock is a brown crackle that fills two thirds of the pass; the gorge is a flat blue strip |
| 3 | Fires and searchlights | Too dark. The same patchwork from start to end; one stretch cannot be told from the next |
| 4 | The cliff coast | Then one dark green carpet for nearly the whole level, with small clearings |
| 5 | The frozen sea | Then one white valley, long, between noisy black and grey rock |
| 6 | Rich in detail | A roof grid without big shapes or landmarks, so busy that shots compete with it |

They share one cause. The ground was painted for a flat game 224 px wide: its interest is in small pixels. In 3D the eye looks for big shapes (height, silhouette, light and shade) and finds a flat carpet with models on it.

## 2. Where the new land has to come from

The whole game reads the level from one plan, through one function (`sortiePlanBuild`): roads, guns, tank pits, trains and the painted ground all follow from it. So there are three ways:

| Way | What it can do | Fights | Tests and replays | Cost |
|---|---|---|---|---|
| a. Looks only | New colours, light and models on the old map | Unchanged | Unchanged | Small. The sameness stays: the map itself repeats |
| **b. The 3D page hands the game its own plan** | Reshape the land, add and move guns, gorges, valleys, landmarks, change the order of stretches | Change, in the 3D page only | The 2D game, its tests and its replays are untouched. The 3D page needs tests of its own. A replay from one version cannot be played in the other | Medium, level by level |
| c. A new generator for 3D | Anything | All new, all to be balanced again | As b | Very large: it would have to produce some 60 lists that the game expects |

**Recommendation: b.** Keep the generator's roads, railways, towns and bases, which work and are tested, and shape the land around them with a layer of our own. Level 2 is built this way.

## 3. The rules for every level

1. **One real region per level.** Not a sampler of different rocks: one kind of rock, one light, one river system, as if the place were on a map. Variety comes from travelling through it: shore, plain, oasis, canyon, ridge, dunes.
2. **Everything has a cause.** Mountains are worn by their own water. The river that cut the gorge waters the village and ends in the lake. People live where the water is; tracks lead to where somebody is.
3. **Changes of land come from distance, never from a border.** Hills run out in foothills, rivers spread into gravel, dunes thin out against rock. The land is worked out from the plan as a whole, so it does not matter which stretch follows which.
4. **Calm where the fight is, loud where it is not.** A pale, quiet floor under roads and guns, so orange shots read; the show goes into the rock, the water and the edges.
5. **The land explains the guns.** Tanks wait on ridges a track climbs to; depots lie in hollows a track leads into.
6. Nothing on the ground reaches the flying height or hides a vehicle or shot. Violet stays with alien things.

### Transitions and the Daily Sortie

`place.js` asks only the plan: where rock stands, where the road, the railway and all that is built lie, whether a gorge crosses, where the sea is. It knows no row numbers of level 2. So the same code shapes the Campaign's level and any desert list the composer (`tools/sortie-compose.js`) puts together. What it does with special cases:

| Case | What happens |
|---|---|
| The gorge lies too near the port for a river to reach the plain | The river leaves at the map's edge |
| No gorge that day | No river; hills, dry wadis, dunes, depots |
| Only islands that day | The older look, unchanged |
| The boss fight, which scrolls on past the plan's end | The last 512 px of dunes come round again without a seam |

Every other climate needs a region of its own on the same tools. The Daily Sortie gets it at the same time as its Campaign level.

### The sides of the map

All six levels of the 3D page are 448 px wide behind a 224 px view, and so is a Daily Sortie flown there. (The 2D Campaign and Daily Sortie are 224.) Flying in the middle shows the middle half; each side hides 112 px. The rule for them: **the middle is the safe way, the sides are a choice, and something visible from the middle always hints at what is there.**

| Idea | The hint | Risk | Reward | State |
|---|---|---|---|---|
| Hidden depot: lorries and a gun in a hollow | Wheel tracks turn off the road | A gun close by, less room to dodge | 3,000 points, six medals, a weapon | **Built** (up to three a level) |
| Tank company on a ridge | A track climbing the slope, shots from the side | Four guns that fire down on the road | They stop firing on the middle; points | **Built** (sides change) |
| Oasis village up the river | The river itself, then palms | None: a quiet place | A friendly hand: supplies if nothing there was hit | Idea |
| Crashed plane | A thin line of smoke | Scavengers' lorries round it | A Nova, or a downed pilot who joins as a Talon | Idea |
| Side canyon as a short cut round a strongpoint | A gap in the rock before the fort | Tight, guns on ledges | Misses the fort's fire; medals in a line | Idea |
| Ambush | Too quiet; dust behind a ridge | Tanks break out from the edge | Bonus for all of them | Idea |
| Radio mast | A blinking lamp at the edge | Guarded | The next wave comes without its escort | Idea |

Not more than one of these a screen, never two opposite each other: the choice is left or right, not both.

### Level by level

| Level | The region it could be | The thread through it | The landmark |
|---|---|---|---|
| 1 Coast | A chalk coast and the farmland behind it | A small river from its mouth up to the mill hill | The lighthouse on the cliff |
| 2 Desert | Southern Tunisia: salt lake, oases, worn red hills | The river from the gorge to the lake | The gorge with its viaduct |
| 3 Night | A wide industrial river plain | The river, seen by the lights along it | The power works, the one bright place |
| 4 Forest (built) | Wooded granite mountains with a lake | The river, from its fall at the sea up to the dam | The dam, then the castle's tower |
| 5 Winter | A northern fjord and the plateau above it | The line from the ice harbour up to the pass | The dam above the frozen lake, then the gorge of the two trains |
| 6 City | A port city on a river | The river and its bridges | The cathedral square |

### Budget

Per frame, at high quality: at most 200 draws and 450,000 triangles, of these 250,000 for the ground. Today levels 2 to 6 take 69 to 227 draws and 335,000 to 668,000 triangles; the ground alone takes 307,000 to 454,000, although it is mostly flat. A ground mesh that is fine only where there is shape pays for the new land.

Level 2 at four places, old land and new: 172, 181, 202 and 137 draws became 219, 214, 226 and 139 (more tanks, lorries, houses and shadows: above the 200); 456,000, 476,000, 483,000 and 412,000 triangles became 358,000, 324,000, 423,000 and 266,000. Shaping the land takes just under a second, once, at the level's start on the build machine.

**Not measured:** the frame rate on a phone, today's or the new one. The new ground is worked out per pixel, which a triangle count does not show. This has to be tried on a real phone before the other levels copy it.

**In reserve for optimizing** (owner: "Keep complex but have this solution in your mind when optimizing later"): the simple models of the tanks, ground defences, boats and road vehicles (`models-simple.js`, `?models=simple`).
The detailed ones stay the default. The idea: use the simple set by itself once AUTO quality has fallen to LOW, changing over at the start of the next level (`setModels` in flight may cost a hitch), and never against a choice made
in the menu. What to expect: 19% fewer triangles at the Landing (426k, now 346k) but as many draws (276, now 273), and nothing off the cost of pixels (sea, glow, smoke, shadows); not yet measured on a phone. So look at pixels,
shadows and draws first, and compare lag reports with each set at a fixed quality before building it.

## 4. Level 2: one place

Flying upstream: port, the first hills with a dry wadi, village, station, salt lake, airfield beside the river's gravel bed, oasis and fields at the canyon's mouth, canyon, gorge under viaduct and bridge, the ridge with its fort, the dune sea with the Sand Colossus.

- Try it: `demos/threejs/?level=2&land=valley` (`&at=2600` starts at the salt lake, `&god=1` to look around unharmed). A Daily Sortie: `demos/threejs/?daily=2026-12-27&land=valley`; `&kit=desert` gives any date's desert.
- Files: `place.js` (the land, no drawing), `place3d.js` (how it is drawn), `canyon.js` (chunks, houses, palms, bridges). `rails.js`: the tracks of levels 2 and 3, each one unbroken line, and how they are laid.
- Still rough: pits, the runway and the port are the old pixel art. The Daily Sortie's twists (night, fog) are not checked in 3D.
- The new tanks, guns and depots have not been balanced by playing.
- Earlier experiments, kept for comparison only: `land=red`, `pale`, `dusk` (a canyon alone) and `land=journey` (five kinds of land in a row, turned down: it did not feel like a place).

## 5. Order of work

1. Try level 2 on a real phone.
2. Levels 4 and 5 are built (level 5: `winter.js`, and its boss fight in the gorge, `gorge.js` and `gorge-rules.js`).
3. Level 1's mainland (done), then level 3 (done: `?level=3&land=valley`, `&at=4250` for the boss; not yet tried on a real phone), then level 6 (mostly buildings, the least like the others). Level 6 is built (`?level=6&land=valley`, `city.js`): harbour, avenue, cathedral square, river, burnt quarter, Goliath. Unlike the others it does not change the game's plan but has its own.

Each level ends with pictures before and after, a count of draws and triangles, its own test, and its climate's Daily Sorties.

## 6. For the owner to decide

1. Whether level 2 is right now, so that the next level can be built the same way.
2. Which of the ideas for the sides to build next.
