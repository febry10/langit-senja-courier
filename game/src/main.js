// Boot and the one loop: input is read every frame, the mission advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, crashed and mission complete.
//
// ?seed=N fixes the archipelago. ?shot=start|play|approach|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, resetGame, stepGame, EVENT_CRASH, EVENT_DELIVERY, EVENT_LANDED, EVENT_NEAR_MISS, EVENT_RING, SCREEN_DONE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot, autopilot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function fitCanvas() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  game.best = readBest();
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen);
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
  game.best = best;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetGame(game);
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Flying. Thread the glowing rings and deliver the parcels.');
  }

  function endAttempt() {
    if (game.screen === SCREEN_DONE) {
      screen = SCREEN_DONE;
      audio.land();
      announce(`Mission complete. Score ${game.score}.`);
    } else {
      screen = SCREEN_OVER;
      audio.crash();
      announce(`${game.crashReason}. Score ${game.score}.`);
    }
    if (game.score > best) {
      best = game.score;
      game.best = best;
      saveBest(best);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_DONE) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Flying.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title flies itself: an attract flight over the islands.
      game.screen = SCREEN_PLAY;
      const events = stepGame(game, autopilotStep(), STEP);
      game.screen = SCREEN_TITLE;
      if (events & EVENT_CRASH || events & EVENT_LANDED) resetGameAttract();
      return;
    }
    const events = stepGame(game, input.stick(), STEP);
    if (events & EVENT_RING) audio.ring();
    if (events & EVENT_DELIVERY) audio.delivery();
    if (events & EVENT_NEAR_MISS) audio.nearMiss();
    if (events & (EVENT_CRASH | EVENT_LANDED)) endAttempt();
  }

  // The attract pilot: steer gently for the next ring, never mind the score.
  function autopilotStep() {
    return autopilot(game);
  }
  function resetGameAttract() {
    resetGame(game);
    game.screen = SCREEN_TITLE;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.update(game.plane, screen === SCREEN_PLAY);
    renderer.draw(game, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Langit Senja, Island Courier. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) {
  runShot(shot);
} else {
  runGame();
}
