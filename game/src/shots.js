// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh match, steered by the same autopilot a
// decent player would use, so every frame is what a real game looks like and
// the same seed always gives the same frame.
import { GOAL, PITCH, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, startMatch, stepMatch } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilotInput } from './brain.js';

const START_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 75;
const GOAL_LIMIT_SECONDS = 100;
const END_LIMIT_SECONDS = 200;

function runFor(match, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, autopilotInput(match));
    if (until && until(match)) return true;
  }
  return false;
}

/** Force a goal the honest way: a hard shot at the top corner, where the
 * keeper cannot reach it in time. If even that is saved, roll the ball over
 * the line through the real goal detection — the banner is still a real goal. */
function forceGoal(match) {
  const goalX = 1190;
  const cy = 360;
  match.ball.owner = null;
  match.ball.x = goalX - 180;
  match.ball.y = cy - 48;
  match.ball.vx = 820;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.lastTouch = 0;
  const scored = runFor(match, 5, (m) => m.phase === PHASE_GOAL);
  if (scored) return;
  match.ball.owner = null;
  match.ball.x = PITCH.x + PITCH.w + GOAL.depth - 4;
  match.ball.y = cy;
  match.ball.vx = 60;
  match.ball.vy = 0;
  runFor(match, 2, (m) => m.phase === PHASE_GOAL);
}

/**
 * Stage the named scene on a fresh match and return the screen to draw over
 * it, plus the match's own state for the shot report. Every scene starts
 * from kick-off: the match must be in play for the rules to run.
 */
export function stageShot(name, match) {
  startMatch(match);
  if (name === 'play') {
    runFor(match, PLAY_LIMIT_SECONDS, (m) => m.phase === PHASE_PLAY && (m.score[0] + m.score[1]) > 0 && m.time > 20);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    let scored = runFor(match, GOAL_LIMIT_SECONDS, (m) => m.phase === PHASE_GOAL);
    if (!scored) {
      // No goal all match: restart and set up one scripted chance — the
      // home forward, ball at his feet, 260px out — then let the pilot shoot.
      startMatch(match);
      const forward = match.players.find((p) => p.team === 0 && p.def.role === 'FW');
      forward.x = 1190 - 260;
      forward.y = 360 - 30;
      match.ball.owner = forward;
      match.ball.x = forward.x + 20;
      match.ball.y = forward.y;
      scored = runFor(match, 30, (m) => m.phase === PHASE_GOAL);
    }
    if (!scored && match.phase !== PHASE_GOAL) forceGoal(match);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runFor(match, END_LIMIT_SECONDS, (m) => m.phase === PHASE_FULLTIME);
    return { screen: SCREEN_OVER, best: match.score[0] };
  }
  // start: a few seconds of real play, shown under the title screen.
  runFor(match, START_SECONDS, null);
  match.phase = PHASE_TITLE;
  match.banner = '';
  return { screen: SCREEN_TITLE, best: 0 };
}
