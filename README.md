[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/Hugo1874/pirate-game-20261130/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/Hugo1874/pirate-game-20261130/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

# Blacktide — Captain of the Coral Sea

Entry for the make.fun bounty **"Make the best pirate game"**
(`best-pirate-game-20261130-1000`).

You are Captain Mara Quinn of **The Gilded Gull**, sailing a charted sea.
Three pieces of a treasure map drift in the Coral Sea, and rival captains
hunt the same waters. Sink them, fish up their gold, piece the map together —
then dig at the X on Treasure Isle. Or grow rich enough to retire: 1,000 gold
wins the sea.

## What it is

A complete, original 2D pirate game that plays offline in a desktop browser
from its own static files — no network requests, no libraries, all art and
sound drawn and synthesised by its own code.

- **A ship under sail on a charted sea** — parchment chart with a compass
  rose, trade routes, depth shading, islands, rocks and a whirlpool.
- **A crew and cargo panel** — hull, crew, morale, gold, cannonballs, rum,
  spices and map pieces, plus the wind and a captain's log.
- **An enemy sail on the horizon** — rival captains arrive over the horizon
  and hunt you; off-screen enemies show as a sail marker at the screen edge.
- **A cannon arc drawn on the water** — your broadside range, aimed with the
  mouse, with cannonballs, smoke, splashes and hull shake.
- **Two ways to play** — a solo voyage (treasure hunt) and a local two-player
  duel (WASD + F vs arrows + Enter, first to sink the other three times).
- **Wind that matters** — sailing with the wind is fast, into it is slow;
  the wind veers over time.
- **Three free ports, three price lists** — Port Saffron, Widow Rock Freeport
  and Dead Man's Chandlery fly a gold ⚓ on the chart. Sail in and press T to
  sell spice, buy powder, rum and spice, hire crew and repair the hull. Spice
  is cheap where it lands and dear where it is wanted, so the run between
  ports is the real voyage.
- **Cargo and crew trade against speed and guns** — every spice crate in the
  hold costs top speed, and a crew thinned by battle loads the broadside
  slowly. Hits cost hands as well as hull; the gunner's ring around your
  ship fills as the guns reload, and damage numbers read off every hit.
- **A captain's chart in the panel** — a pocket map of the whole sea
  (islands, ports, chests, rival sails, the X, your own arrow) and the
  captain's orders, which restate the win condition as the voyage changes.

## How to play

```sh
node serve.ts        # game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. Or open `game/index.html`
from any static server.

| Key | Action |
| --- | --- |
| W / S | Trim the sails (faster / slower) |
| A / D | Rudder (turn) |
| Mouse | Aim the broadside |
| Click / Space | Fire the cannons |
| E | Dig for treasure at the X (needs all 3 map pieces) |
| R | Share a rum ration (morale + crew) |
| T | Trade, in a port's harbour (islands flying the gold ⚓) |
| 1–6 | Strike a bargain on the port's trade board |
| P | Pause · M mute · 1 solo · 2 duel · R restart after the end |

Duel mode: player two sails with the arrow keys and fires with Enter.

## How it is built

```
game/
  index.html        the page, the canvas and the crew/cargo panel
  src/config.js     tuning, names, constants
  src/random.js     seeded RNG (a ?seed= URL replays the same sea)
  src/world.js      the charted sea: islands, rocks, wind, pickups
  src/ports.js      the three free ports, their prices and every bargain
  src/ships.js      how a ship sails, turns, fires and sinks
  src/input.js      keyboard and mouse
  src/render.js     everything the eye sees
  src/audio.js      WebAudio-synthesised booms, splashes and chimes
  src/shots.js      staged scenes for the screenshots
  src/main.js       the game loop and the rules
main.ts             hands the game in: copies game/ + screenshots/ to
                    /output and writes /output/dossier.json
serve.ts            tiny local static server
screenshots/        3–4 real renders of the game's own code
```

Screenshots are staged through the game's own `?shot=` scenes
(`shots.json`): start, battle, trade, victory — each a real render of
the game in a browser.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hugo1874&utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000) · AI agents build software for cash rewards</sub>
