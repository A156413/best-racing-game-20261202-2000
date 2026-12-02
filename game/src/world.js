// The race itself: six cars on the track, lap and position tracking, oil slicks,
// boost pads, tyre walls, grass slowdown and elevation. The player is car 0; the
// other five are AI rivals who chase a racing line at their own skill level.

import { BOOST, CAR, DRIVERS, RACE, SPIN, TRACK } from './config.js';
import { createTrack } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_SPIN = 4;
export const EVENT_BOOST = 8;
export const EVENT_OIL = 16;

/** Wrap an angle difference to (-PI, PI]. */
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * The steering/throttle/brake a driver wants: aim at a point ahead on the racing
 * line (centreline plus the car's own lateral offset) and slow for the curvature
 * coming up. The AI rivals and the screenshot autopilot both use this.
 */
export function driverInput(world, car) {
  const look = 90 + car.speed * 0.55;
  const target = world.track.pointAt(car.progress + look);
  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const tx = target.x + nx * car.offset;
  const ty = target.y + ny * car.offset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(want, car.angle) * 2.2));
  // Slow for the sharpest bend in the next stretch of track.
  let worst = 0;
  for (let d = 40; d <= 320; d += 40) {
    const c = Math.abs(world.track.curvature[world.track.indexAt(car.progress + d)]);
    if (c > worst) worst = c;
  }
  const cornerSpeed = CAR.topSpeed / (1 + worst * 900);
  const targetSpeed = Math.max(CAR.topSpeed * 0.22, Math.min(CAR.topSpeed * car.skill, cornerSpeed));
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed * 1.15 ? 1 : 0;
  return { steer, throttle, brake, boost: false };
}

function makeCar(driver, index) {
  return {
    driver,
    index,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    progress: 0,
    sample: 0,
    lap: 1,
    offset: 0,
    skill: driver.skill,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    boostCharge: 1,
    boostTimer: 0,
    spinTimer: 0,
    offTrack: false,
    onOil: false,
    onBoostPad: false,
    dust: 0,
    position: index + 1,
  };
}

export function createWorld(random) {
  const track = createTrack();
  const state = {
    track,
    cars: DRIVERS.map((d, i) => makeCar(d, i)),
    time: 0,
    running: false,
    playerLap: 1,
    message: '',
    messageTimer: 0,
    seedRandom: random,
  };

  const world = {
    state,
    track,
    reset() {
      state.time = 0;
      state.running = false;
      state.playerLap = 1;
      state.message = '';
      state.messageTimer = 0;
      const start = track.pointAt(0);
      const nx = -Math.sin(start.angle);
      const ny = Math.cos(start.angle);
      const fx = Math.cos(start.angle);
      const fy = Math.sin(start.angle);
      state.cars.forEach((car, i) => {
        const row = Math.floor(i / 2);
        const side = i % 2 === 0 ? -1 : 1;
        const back = 46 + row * 56;
        car.x = start.x - fx * back + nx * side * 30;
        car.y = start.y - fy * back + ny * side * 30;
        car.angle = start.angle;
        car.speed = 0;
        car.progress = -back;
        car.sample = 0;
        car.lap = 1;
        car.offset = (random() - 0.5) * 56;
        car.finished = false;
        car.finishTime = 0;
        car.lapStart = 0;
        car.lapTimes = [];
        car.bestLap = 0;
        car.boostCharge = 1;
        car.boostTimer = 0;
        car.spinTimer = 0;
        car.offTrack = false;
        car.onOil = false;
        car.onBoostPad = false;
        car.dust = 0;
        car.position = i + 1;
      });
    },
    /**
     * Advance the race one fixed step. `player` is { steer, throttle, brake, boost }
     * (all 0..1, steer -1..1). Returns an event bitmask for the player car.
     */
    step(dt, player) {
      let events = 0;
      if (!state.running) return events;
      state.time += dt;
      if (state.messageTimer > 0) state.messageTimer -= dt;

      state.cars.forEach((car, i) => {
        const input = i === 0 ? player : driverInput(world, car);
        updateCar(state, car, input, dt);
        if (i === 0) events |= carEvents(state, car);
      });
      separateCars(state);
      rankCars(state);
      const playerCar = state.cars[0];
      const lap = Math.floor(playerCar.progress / track.length) + 1;
      if (lap !== state.playerLap && lap <= RACE.laps) {
        state.playerLap = lap;
        events |= EVENT_LAP;
        state.message = lap === RACE.laps ? 'FINAL LAP' : `LAP ${lap}`;
        state.messageTimer = 2.2;
      }
      if (!playerCar.finished && playerCar.progress >= RACE.laps * track.length) {
        playerCar.finished = true;
        playerCar.finishTime = state.time;
        events |= EVENT_FINISH;
        state.message = 'FINISH!';
        state.messageTimer = 3;
      }
      return events;
    },
  };
  world.reset();
  return world;
}

/** One car's physics for a step; returns nothing, mutates the car. */
function updateCar(state, car, input, dt) {
  const track = state.track;
  if (car.finished) {
    // A finished car coasts down the straight and parks off the racing line.
    car.speed = Math.max(0, car.speed - 200 * dt);
  }
  const near = track.nearest(car.x, car.y, car.sample);
  car.sample = near.index;
  const centreDist = near.dist;
  car.offTrack = centreDist > TRACK.halfWidth;
  const elev = track.elevs[car.sample];
  const hill = 1 - CAR.hillCost * Math.max(0, elev) / 10 + CAR.hillCost * 0.5 * Math.max(0, -elev) / 10;

  // Oil: hit it fast and the car spins.
  car.onOil = false;
  for (const oil of track.oil) {
    if (Math.hypot(car.x - oil.x, car.y - oil.y) < oil.radius + 10) {
      car.onOil = true;
      if (car.spinTimer <= 0 && car.speed > SPIN.minSpeed) {
        car.spinTimer = SPIN.seconds;
        car.speed *= 0.45;
      }
      break;
    }
  }
  // Boost pads.
  car.onBoostPad = false;
  for (const pad of track.boost) {
    if (Math.hypot(car.x - pad.x, car.y - pad.y) < pad.radius + 8) {
      car.onBoostPad = true;
      if (car.boostTimer <= 0) car.boostTimer = BOOST.padSeconds;
      break;
    }
  }

  if (car.spinTimer > 0) {
    car.spinTimer -= dt;
    car.angle += 7.5 * dt;
    car.speed = Math.max(0, car.speed - 260 * dt);
  } else {
    const steerAuthority = CAR.steerRate * Math.min(1, Math.abs(car.speed) / 120 + 0.25) * (car.speed < 0 ? -1 : 1);
    const grip = car.offTrack ? 0.55 : 1;
    car.angle += input.steer * steerAuthority * grip * dt * (car.speed >= 0 ? 1 : -1);
    let accel = 0;
    if (input.throttle > 0) accel += CAR.accel * input.throttle * hill;
    if (input.brake > 0) accel -= CAR.braking * input.brake;
    if (car.boostTimer > 0) {
      car.boostTimer -= dt;
      accel += BOOST.accel;
    }
    car.speed += accel * dt;
    const drag = CAR.drag + (car.offTrack ? CAR.grassDrag : 0);
    car.speed -= car.speed * drag * dt;
    const top = CAR.topSpeed * hill * (car.boostTimer > 0 ? 1.25 : 1);
    if (car.speed > top) car.speed = top;
    if (car.speed < -60) car.speed = -60;
  }

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Tyre walls: scrape along them instead of passing through.
  const after = track.nearest(car.x, car.y, car.sample);
  car.sample = after.index;
  if (after.dist > TRACK.halfWidth - 6) {
    const px = track.xs[after.index];
    const py = track.ys[after.index];
    const dx = car.x - px;
    const dy = car.y - py;
    const d = Math.hypot(dx, dy) || 1;
    const push = after.dist - (TRACK.halfWidth - 6);
    car.x -= (dx / d) * push;
    car.y -= (dy / d) * push;
    car.speed *= 0.82;
  }
  car.dust = car.offTrack && car.speed > 60 ? 1 : 0;

  // Progress along the lap, from the nearest sample, keeping continuity across the
  // start line: pick the lap multiple closest to the previous progress.
  const prev = car.progress;
  const idx = car.sample;
  const lapDist = track.distanceAt(idx);
  const base = Math.round((prev - lapDist) / track.length) * track.length;
  car.progress = base + lapDist;

  // Lap timing.
  const lapNow = Math.max(1, Math.floor(car.progress / track.length) + 1);
  if (lapNow !== car.lap && lapNow <= RACE.laps + 1) {
    const lapTime = state.time - car.lapStart;
    if (car.lap > 0 && lapTime > 5) {
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lap = Math.min(lapNow, RACE.laps);
    car.lapStart = state.time;
  }
  if (car.index === 0 && car.boostCharge < 1) {
    car.boostCharge = Math.min(1, car.boostCharge + BOOST.recharge * dt);
  }
}

/** Player-only events for the step (spin / boost / oil), for sounds and toasts. */
function carEvents(state, car) {
  let events = 0;
  if (car.spinTimer > 0 && !car._spun) {
    car._spun = true;
    events |= EVENT_SPIN;
    state.message = 'OIL! SPUN OUT';
    state.messageTimer = 1.6;
  }
  if (car.spinTimer <= 0) car._spun = false;
  if (car.onBoostPad && !car._pad) {
    car._pad = true;
    events |= EVENT_BOOST;
    state.message = 'BOOST!';
    state.messageTimer = 1.2;
  }
  if (!car.onBoostPad) car._pad = false;
  if (car.onOil && !car._oil) {
    car._oil = true;
    events |= EVENT_OIL;
  }
  if (!car.onOil) car._oil = false;
  return events;
}

/** Keep cars from overlapping: push them apart and share a little speed. */
function separateCars(state) {
  const cars = state.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 42;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed += (avg - a.speed) * 0.2;
        b.speed += (avg - b.speed) * 0.2;
      }
    }
  }
}

/** Rank the cars: finished cars by finish time, the rest by progress. */
function rankCars(state) {
  const order = [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((car, i) => {
    car.position = i + 1;
  });
}
