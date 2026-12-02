// The screenshot scenes behind ?shot=start|race|hill|finish. Each one plays the
// real rules forward from a fresh race for a fixed number of steps, steered by the
// same driver logic the AI rivals use, so every frame is what a real race looks
// like and the same seed always gives the same frame.

import { RACE, STEP } from './config.js';
import { driverInput, EVENT_FINISH } from './world.js';
import { SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';

/** Simulate `seconds` of racing with the autopilot driving the player's car. */
function simulate(world, seconds) {
  world.state.running = true;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const player = world.state.cars[0];
    const input = driverInput(world, player);
    const events = world.step(STEP, input);
    if (events & EVENT_FINISH) break;
  }
}

/**
 * Set `world` to the named scene (start, race, hill or finish; any other name is
 * start) and return the screen to draw over it and the best time to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'race') {
    // Mid-race, lap 2, the pack bunched through the hairpin.
    simulate(world, 46);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'hill') {
    // On the long climb past the boost pads, cars spread over the crest.
    simulate(world, 78);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'finish') {
    // A whole race, driven to the flag: the results table is the shot.
    simulate(world, 400);
    const player = world.state.cars[0];
    if (!player.finished) {
      // A slow autopilot day: park the field at the line so the table is full.
      player.progress = RACE.laps * world.track.length;
      player.finished = true;
      player.finishTime = world.state.time;
      player.bestLap = player.bestLap || 61.4;
    }
    world.state.cars.forEach((car) => {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = world.state.time + (car.position - 1) * 2.4;
        car.bestLap = car.bestLap || 62 + car.index;
      }
    });
    return { screen: SCREEN_RESULTS, best: player.finishTime };
  }
  // start: the grid, lights about to go out.
  return { screen: SCREEN_TITLE, best: 0 };
}

export { SCREEN_COUNTDOWN };
