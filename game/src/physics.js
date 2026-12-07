// Ball and player physics: rolling, bouncing off the pitch edges, shots
// that rise and fall, and the dribble that keeps the ball at a carrier's feet.
import { BALL, PITCH, GOAL, PLAYER } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** A fresh ball at the centre spot. */
export function freshBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    // Which team last touched it (0, 1 or -1): decides throw-ins and corners.
    lastTouch: -1,
    owner: null, // the player dribbling it, or null when it is loose
    // Steps during which nobody may pick the ball up again (a fresh kick
    // must be allowed to leave the kicker's feet first).
    noPickup: 0,
  };
}

/**
 * What the ball's position means: 'goal-home' / 'goal-away' when it crosses
 * a goal line inside the mouth, 'out-*' when it leaves the pitch anywhere
 * else, null while it stays in play. Shared by rolling and dribbling.
 */
export function ballLineResult(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.mouthHalf;
  if (ball.x < PITCH.x - GOAL.depth) return inMouth ? 'goal-away' : 'out-left';
  if (ball.x > PITCH.x + PITCH.w + GOAL.depth) return inMouth ? 'goal-home' : 'out-right';
  if (ball.y < PITCH.y) return 'out-top';
  if (ball.y > PITCH.y + PITCH.h) return 'out-bottom';
  return null;
}

/**
 * Roll the ball one fixed step. Returns 'goal-home' when it crosses the
 * right goal line inside the mouth, 'goal-away' for the left one, 'out-top',
 * 'out-bottom', 'out-left' or 'out-right' when it leaves the pitch anywhere
 * else, and null while it stays in play.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const decay = Math.pow(BALL.rollDecay, dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  return ballLineResult(ball);
}

/** Kick the ball from (x, y) toward (tx, ty) at `speed`, with a lift for shots. */
export function kickBall(ball, x, y, tx, ty, speed, lift) {
  const d = Math.max(1, dist(x, y, tx, ty));
  ball.vx = ((tx - x) / d) * speed;
  ball.vy = ((ty - y) / d) * speed;
  ball.z = 0;
  ball.vz = lift ? BALL.shotLift * 1.6 : 0;
  ball.owner = null;
  // Let the kick travel before anyone — kicker included — may collect it.
  ball.noPickup = 12;
}

/** Keep a dribbled ball glued just ahead of its carrier. */
export function dribbleBall(ball, player) {
  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  ball.x = player.x + fx * (PLAYER.radius + BALL.radius + 2);
  ball.y = player.y + fy * (PLAYER.radius + BALL.radius + 2);
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
}

/**
 * Move a player one step toward a desired velocity. Sprinting drains stamina
 * and is refused below the floor; walking restores it. Returns nothing.
 */
export function stepPlayer(player, mx, my, sprint, dt, speedScale = 1) {
  const len = Math.hypot(mx, my);
  if (len < 0.01) {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
    return;
  }
  const wantSprint = sprint && player.stamina > PLAYER.sprintFloor;
  const speed = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * speedScale;
  const tired = 0.55 + (0.45 * player.stamina) / 100;
  const nx = mx / len;
  const ny = my / len;
  player.x += nx * speed * tired * dt;
  player.y += ny * speed * tired * dt;
  player.facing = Math.atan2(ny, nx);
  if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt * 0.5);
  // Keep everyone on the pitch (goalkeepers may step a little behind the line).
  const margin = player.def.role === 'GK' ? GOAL.depth : 0;
  player.x = clamp(player.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
  player.y = clamp(player.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
}

/** Separate two overlapping players so nobody stands inside a teammate. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
