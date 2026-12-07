[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/karyawan-001/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/karyawan-001/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Neon Kickoff — Five-a-Side Football

A complete, original 2D football game that runs in a desktop browser from
its own static files — no network, no build step, no libraries. Two invented
clubs, the **Ember Foxes** and the **Azure Gulls**, meet under the lights at
the Neon Arena for a three-minute five-a-side match.

## How it plays

- **You run the Fox nearest the ball.** Control switches automatically when
  possession changes; press **Q** to switch by hand.
- **WASD / arrow keys** — move. **Shift** — sprint (drains stamina; a player
  who sprints everywhere is walking by the second minute).
- **Space or left-click** — pass. The pass leads your teammate's run, and
  with the mouse it goes exactly where you point.
- **X or right-click** — shoot. Aim with the mouse to pick a corner; a shot
  rises off the grass, so a well-placed one beats the keeper where a tame
  central one gets gathered.
- **C** — clear it long when your keeper or a defender wins it deep.
- **P** — pause. **R** — restart a match. **M** — mute.

The other team thinks for itself: the nearest Gull presses the ball carrier,
teammates hold a shape and offer lanes, the keeper shuffles across the line
and dives at shots, and after gathering one the keeper launches it back up
the pitch. Win the ball with a tackle, build the move with passes, and
finish close in — shooting from distance is weaker, so shaping the move pays.

A match is three minutes on the clock. Goals bring a celebration, confetti
and a roaring crowd; at full time the result screen shows the score, the
winner and the match stats, and **R** starts a rematch.

## Running it

Serve `game/` with any static server and open `game/index.html`, for
example:

```sh
node serve.ts
# open http://localhost:8123
```

All sounds are synthesised with WebAudio (whistle, boot thump, crowd roar) —
there are no audio files to load.

## Screenshots

The four staged moments in `screenshots/` are real renders of the game's
own code, taken in a headless browser through the `?shot=` scenes the game
supports: `kickoff`, `attack`, `goal` and `fulltime`.

## How it is built

| File | Job |
| --- | --- |
| `game/index.html` | The page: a canvas and one module script, nothing else |
| `game/src/main.js` | Boot, game loop, `?shot=` scenes, debug handle |
| `game/src/config.js` | Every tuning number: pitch, teams, speeds, stamina |
| `game/src/input.js` | Keyboard and mouse, with tap-vs-hold detection |
| `game/src/ball.js` | Ball physics: friction, wall bounces, loft and gravity |
| `game/src/players.js` | Footballers and the team AI: pressing, support, keeping |
| `game/src/match.js` | Clock, score, phases, passing, shooting, tackling |
| `game/src/render.js` | Everything drawn: stands, pitch, players, scoreboard |
| `game/src/audio.js` | Synthesised WebAudio sounds and the crowd bed |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That writes `out/game/`, `out/screenshots/` and `out/dossier.json`. Run it
twice and compare the two outputs — they must be byte-identical.

## License

MIT — see `LICENSE`. The teams, names, art and sounds are original to this
game; nothing is copied from a commercial game.
