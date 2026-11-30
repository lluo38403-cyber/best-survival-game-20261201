[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/lluo38403-cyber/best-survival-game-20261201/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/lluo38403-cyber/best-survival-game-20261201/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall Isle · 余烬岛五日求生

A 2D top-down canvas survival game, built for the
[make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

You wash up on Emberfall Isle, a small seed-grown island. Days last 90
seconds, nights 45. Chop trees, quarry stone, pick berries, build a campfire
before dark — because at night the wolves come, and they are afraid of
firelight, not of you. Survive 5 days, light the signal pyre, and get rescued.

## Play

Open `game/index.html` in a desktop browser (or serve the `game/` folder
with any static server). No network, no build step, no assets to download:
all art is drawn on canvas and all sounds are synthesized with WebAudio.

- **Move** — WASD / arrow keys, or click the ground to walk there.
- **Gather** — click a tree, rock, or berry bush nearby; your survivor walks
  over and chops, quarries, or picks it.
- **Fight** — click a wolf to swing the axe. Wolves fear campfire light and
  get stuck on wooden walls (they will chew through one in a few seconds).
- **Eat** — press **E** to eat berries (raw) or roast berries (cooked, more
  filling). Click a campfire while carrying raw berries to roast one.
- **Build** — press **1–4** (or click the build bar), then click the ground:
  1. Campfire (5 wood + 3 stone) — light, warmth, roast food.
  2. Wooden wall (4 wood) — blocks wolves.
  3. Shelter (8 wood) — slowly heals you nearby.
  4. Signal pyre (10 wood + 5 stone) — light it on day 5 to win.

Watch the three bars: **health**, **hunger**, **warmth**. Hunger drains
always; warmth drains at night unless you stay by a fire. Empty hunger or
warmth drains health. A shelter nearby slowly heals you.

## Win / lose

- **Win:** reach day 5 with the signal pyre lit — the rescue ship sees the
  smoke.
- **Lose:** your health reaches zero.
- **Score:** days survived + gathering + wolves repelled + buildings.

## Structure

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with `buildDossier`.
- `game/index.html` — the page; loads the scripts below in order.
- `game/src/config.js` — every tuning number in one place.
- `game/src/random.js` — seeded RNG (mulberry32) and value noise.
- `game/src/world.js` — island generation: tiles, ponds, resource nodes.
- `game/src/entities.js` — game state, needs, wolves, win/lose rules.
- `game/src/craft.js` — build menu, ghost preview, affordability.
- `game/src/render.js` — canvas drawing: terrain, creatures, firelight,
  night, HUD, title and end screens.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — WebAudio synthesized sound effects.
- `game/src/shots.js` — staged scenes for the four screenshots
  (`?shot=1..4`).
- `game/src/main.js` — fixed 60 Hz loop and startup.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game (1280×720).

## Determinism

The island is grown from a fixed seed and the simulation steps at a fixed
60 Hz, so the same seed always grows the same island. Running `main.ts`
twice writes byte-identical output:

```sh
MAKEFUN_OUTPUT_DIR=out1 node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -r out1 out2
```

## License

MIT — see [LICENSE](LICENSE).
