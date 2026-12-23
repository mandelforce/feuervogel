# The 3D levels: what is weak, what to build, in what order

A plan for the owner to decide on. Only one stretch is built so far: the red canyon in level 2, as a proof (section 4). It is off unless asked for with `?land=`.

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

**Recommendation: b.** Keep the generator's roads, railways, towns and bases, which work and are tested, and shape the land around them with a layer of our own. The proof is built this way.

## 3. The rules for every level

1. **Calm where the fight is, loud where it is not.** A pale, quiet floor under roads and guns, so orange shots read; the show goes into the rock, the water and the edges.
2. **A new view about every 20 to 30 seconds**, and one thing per level the player will describe to a friend.
3. **Tight, open, tight.** Narrow stretches put the danger ahead, open ones put it all around.
4. **The land explains the guns.** They stand in side valleys, on ledges, at bridges; the player learns where to expect them.
5. Nothing on the ground reaches the flying height or hides a vehicle or shot. Violet stays with alien things.

### Level by level

| Level | Identity | Stretches in order | The landmark |
|---|---|---|---|
| 1 Coast | A green northern coast on a fresh morning | Sea and islands, chalk cliffs and beach, hedgerow country, river mouth with locks, windmill hill | A lighthouse on the chalk cliff |
| 2 Desert | Heat, and red rock | Port, oil valley, oasis, red canyon, dune sea for the boss | The gorge with its viaduct |
| 3 Night | The land is shown by its lights | Moonlit river, burning town, lit power works, searchlight airfield, rail yard | The power works, the one bright place |
| 4 Forest | Wild highland | Cliff coast, lakes, a gorge with waterfall, burnt wood, logging camp, rock tors, castle hill | The waterfall, then the castle |
| 5 Winter | Clean, cold, wide | Pack ice, harbour, frozen lake, glacier, mountain pass, rail tunnel | The dam above the frozen lake |
| 6 City | Big shapes, calm roofs | Harbour basin, river and bridges, cathedral square, park, gasworks, ruined quarter, airfield | The cathedral square |

### What the generator needs

- **A landform layer** (exists now for the canyon): mesas, gorges, side valleys, buttes. To add: hills and terraces (1, 4), cliffs (1, 4), glacier and snow steps (5), river banks (3, 6).
- **Landmarks placed on purpose**, one per level, with the land kept clear around them.
- **A chosen order of stretches** per level, where today's order repeats.
- **Guns that belong to the land**, as in the canyon's side valleys. Each level's fights then need playing and tuning.

### Budget

Per frame, at high quality: at most 200 draws and 450,000 triangles, of these 250,000 for the ground. Today levels 2 to 6 take 69 to 227 draws and 335,000 to 668,000 triangles; the ground alone takes 307,000 to 454,000, although it is mostly flat. A ground mesh that is fine only where there is shape pays for the new land.

**Not measured:** the frame rate on a phone, today's or the new one. The canyon's rock is worked out per pixel, which a triangle count does not show. This has to be tried on a real phone before the other levels copy it.

## 4. The proof: the red canyon

About 1,500 px of level 2, some 25 seconds. Three side valleys (one an oasis under a rock arch), four new guns in them, a deep gorge with a river, a viaduct and a girder bridge, stepped red mesas, two buttes.

- Try it: `demos/threejs/?level=2&at=3040&land=red` (`pale` and `dusk` are the other two looks; without `land` it is today's level; `&god=1` to look around unharmed).
- Counted at the same three places, before and now: 457,000, 437,000 and 460,000 triangles became 419,000, 404,000 and 413,000. Draws went from 179, 118 and 160 to 196, 128 and 180.
- Building the stretch takes about a tenth of a second at the level's start on the build machine.
- Still rough: the arch is blocky, and the pits and the runway's end are still the old pixel art.
- The new guns have not been balanced by playing.

## 5. Order of work

1. Try the canyon on a real phone.
2. Finish level 2 from port to dune sea: it settles the tools.
3. Level 4, then 5: the longest dull stretches, and the most use of the landform layer.
4. Level 1's mainland, then level 3 (mostly light), then level 6 (mostly buildings, the least like the others).

Each level ends with pictures before and after, a count of draws and triangles, and its own test.

## 6. For the owner to decide

1. Which look for the canyon: red, pale or dusk. Recommended: red.
2. Whether to go on by way b, level by level.
