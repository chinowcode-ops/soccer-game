// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './rng.js';
import { PHASE_FULLTIME, PHASE_PLAY, createMatch, formatClock, startMatch, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_REMATCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { bestPassTarget } from './brain.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, scene.best);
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

  function announce(message) {
    status.textContent = message;
  }

  function kickOff() {
    startMatch(match);
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.play('whistle');
    announce(`Kick-off. Garuda Senja lawan Elang Pantai, 90 menit.`);
  }

  function fullTime() {
    screen = SCREEN_OVER;
    if (match.score[0] > best) {
      best = match.score[0];
      saveBest(best);
    }
    announce(
      `Full time. Garuda Senja ${match.score[0]}, Elang Pantai ${match.score[1]}. ` +
        `Rekor kandang ${best} gol.`,
    );
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const shots = input.takeShots();

    if (actions & 8) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) kickOff();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE || actions & ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
        announce('Lanjut.');
      }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_REMATCH || actions & ACTION_CONFIRM) kickOff();
    }

    if (screen === SCREEN_PLAY) {
      const v = input.vector();
      const human = { mx: v.mx, my: v.my, sprint: v.sprint, kick: shots.kick, pass: shots.pass };
      if (shots.pass && shots.passPoint) {
        human.passX = shots.passPoint.x;
        human.passY = shots.passPoint.y;
      } else if (shots.pass && match.controlled && match.ball.owner === match.controlled) {
        const target = bestPassTarget(match, match.controlled);
        human.passX = target.x;
        human.passY = target.y;
      }
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepMatch(match, human, STEP);
        accumulator -= STEP;
        if (match.noise) {
          audio.play(match.noise);
          match.noise = null;
        }
        if (match.phase === PHASE_FULLTIME) {
          fullTime();
          break;
        }
      }
      if (match.phase === PHASE_PLAY) {
        announce(
          `Garuda Senja ${match.score[0]}, Elang Pantai ${match.score[1]}, menit ${formatClock(match.time)}.`,
        );
      }
    }
    renderer.draw(match, screen, best);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
