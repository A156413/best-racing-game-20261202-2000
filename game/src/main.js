// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, countdown,
// play, paused and results.
//
// ?seed=N fixes the race. ?shot=start|race|hill|finish (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BOOST, RACE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOST, EVENT_FINISH, EVENT_LAP, EVENT_SPIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(RACE.bestKey) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(RACE.bestKey, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { best: scene.best });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let countdownLeft = RACE.countdown;
  let countdownTimer = 0;
  let lastCount = RACE.countdown + 1;
  let boostHeld = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    audio.unlock();
    world.reset();
    world.state.running = false;
    countdownLeft = RACE.countdown;
    countdownTimer = 0;
    lastCount = RACE.countdown + 1;
    screen = SCREEN_COUNTDOWN;
    announce('Lights out in 3, 2, 1. Get ready.');
  }

  function finishRace() {
    screen = SCREEN_RESULTS;
    const player = world.state.cars[0];
    if (player.finishTime && (!best || player.finishTime < best)) {
      best = player.finishTime;
      saveBest(best);
    }
    audio.engine(0, false);
    audio.finish();
    announce(`Race over. You finished ${player.position} of ${world.state.cars.length}.`);
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      countdownTimer += STEP;
      const shown = Math.ceil(RACE.countdown - countdownTimer);
      if (shown !== lastCount) {
        lastCount = shown;
        if (shown > 0) audio.countdown(false);
        else audio.countdown(true);
      }
      if (countdownTimer >= RACE.countdown && !world.state.running) {
        world.state.running = true;
        announce('Go!');
      }
      if (countdownTimer >= RACE.countdown + 0.7) {
        screen = SCREEN_PLAY;
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const drive = input.drive();
    if (drive.boost && !boostHeld && world.state.cars[0].boostCharge >= BOOST.cost) {
      world.state.cars[0].boostCharge -= BOOST.cost;
      world.state.cars[0].boostTimer = BOOST.manualSeconds;
      audio.boost();
    }
    boostHeld = drive.boost;
    const events = world.step(STEP, drive);
    if (events & EVENT_SPIN) audio.spin();
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_LAP) audio.lap();
    if (events & EVENT_FINISH) finishRace();
    audio.engine(Math.min(1, Math.abs(world.state.cars[0].speed) / 430), true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startRace();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_RESULTS)) {
      if (screen === SCREEN_TITLE) audio.unlock();
      startRace();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.engine(0, false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
    if (input.takeClick() && (screen === SCREEN_TITLE || screen === SCREEN_RESULTS)) {
      // A click anywhere on a menu screen also starts the race.
      if (screen === SCREEN_TITLE) audio.unlock();
      startRace();
    }
    while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_COUNTDOWN && screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(world.state, screen, {
      countdown: Math.max(0, Math.ceil(RACE.countdown - countdownTimer)),
      best,
    });
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.engine(0, false);
      announce('Paused.');
    }
  });

  announce('Ember Ridge Grand Prix. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
