# Ember Ridge Grand Prix

An original top-down racing game for the make.fun competition
**best-racing-game-20261202-2000**. It runs offline in a desktop browser from
static files — no libraries, no network requests, no build step.

## The race

Three laps around Ember Ridge, a 12-corner circuit with a 44 m climb, against
five AI rivals (Mara, Juno, Kip, Rosa, Theo). The track has oil slicks that spin
you out, cyan boost pads, tyre walls guarding the tightest corners, and grass
that slows you down if you run wide. A live HUD shows your speed, lap,
position, race time, best lap, boost meter, elevation and a minimap.

## How to play

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in a desktop browser and press Space (or click) to
race.

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer |
| Shift | Boost (uses boost meter) |
| P / Esc | Pause |
| R | Restart race |
| M | Mute engine sound |

All sound is synthesized with WebAudio (engine hum, countdown beeps, boost,
finish jingle) — there are no audio files.

## Screenshots

`screenshots/` holds four real renders of the game, staged with
`?shot=start|race|hill|finish&seed=1` (see `shots.json`). The scenes play the
real race rules forward with the same driver logic the AI rivals use, so each
frame is what a real race looks like.

## Layout

- `game/index.html` — the page, a full-window canvas.
- `game/src/config.js` — every tuning number and colour.
- `game/src/random.js` — seeded RNG (mulberry32).
- `game/src/track.js` — the closed Catmull-Rom circuit, elevation, obstacles.
- `game/src/world.js` — race simulation: cars, laps, positions, oil/boost/walls.
- `game/src/input.js` — keyboard + mouse.
- `game/src/render.js` — camera, track, cars, HUD, minimap, screens.
- `game/src/audio.js` — synthesized WebAudio sounds.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — boot, fixed-step loop, screen flow.
- `main.ts` — the make.fun hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see `LICENSE`.
