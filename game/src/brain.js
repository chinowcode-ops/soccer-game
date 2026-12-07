// The football brain: what every player who is not under human control does.
// One job per function: find the chaser, place the keeper, carry the ball,
// support a carrier, and read the human's own player for the screenshot pilot.
import { AI, BALL, GOAL, PITCH, PLAYER } from './config.js';
import { attackedGoal, defendedGoal, formationSpot, TEAMS } from './teams.js';
import { clamp, dist, kickBall } from './physics.js';

function nearestTo(players, x, y, skipKeeper) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (skipKeeper && p.def.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, distance: bestD };
}

function moveToward(p, tx, ty, sprint) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) return { mx: 0, my: 0, sprint: false };
  return { mx: (tx - p.x) / d, my: (ty - p.y) / d, sprint: !!sprint };
}

/** Where the keeper stands: on the line, shading toward the ball. */
export function keeperSpot(match, team) {
  const goal = defendedGoal(team);
  const ball = match.ball;
  const t = clamp((ball.y - (PITCH.y + PITCH.h / 2)) / (PITCH.h / 2), -1, 1);
  const out = dist(ball.x, ball.y, goal.x, goal.y) < AI.keeperRush + 120 ? 26 : 8;
  const x = goal.x + (team.attack === 1 ? out : -out);
  return { x, y: goal.y + t * (GOAL.mouthHalf - 6) };
}

/** The best teammate to pass to: the most open one up the pitch. */
export function bestPassTarget(match, carrier) {
  const mates = match.players.filter((p) => p.team === carrier.team && p !== carrier);
  const goal = attackedGoal(TEAMS[carrier.team]);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - carrier.x) * TEAMS[carrier.team].attack;
    const openness = nearestTo(match.players.filter((p) => p.team !== carrier.team), m.x, m.y, false).distance;
    const score = forward * 0.6 + openness;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best ?? mates[0];
}

/**
 * Decide one step for every player of `teamIdx` that is not the human's.
 * Returns a map from player object to { mx, my, sprint, kick, pass, passTarget }.
 * `kick` means shoot at the goal; `pass` means pass to `passTarget`.
 */
export function decideTeam(match, teamIdx, controlled) {
  const team = TEAMS[teamIdx];
  const mine = match.players.filter((p) => p.team === teamIdx);
  const theirs = match.players.filter((p) => p.team !== teamIdx);
  const ball = match.ball;
  const out = new Map();
  const hasBall = ball.owner !== null && ball.owner.team === teamIdx;
  const chaser = nearestTo(mine, ball.x, ball.y, true);
  const goal = attackedGoal(team);

  for (const p of mine) {
    if (p === controlled) continue;
    if (p.cooldown > 0) p.cooldown -= 1 / 60;
    if (p.def.role === 'GK') {
      const spot = keeperSpot(match, team);
      if (ball.owner === p) {
        // A keeper never dribbles: play it out at once.
        out.set(p, { mx: 0, my: 0, sprint: false, pass: true, passTarget: bestPassTarget(match, p) });
      } else if (ball.owner === null && ball.z < 24) {
        // A shot flying at this goal: dive for where it will cross the line.
        const goal = defendedGoal(team);
        const incoming = team.attack === 1 ? ball.vx < -80 : ball.vx > 80;
        const closing = Math.abs(ball.x - goal.x) < 300;
        if (incoming && closing) {
          const t = (goal.x - ball.x) / ball.vx;
          // Keepers guess: the dive reads the line a little wrong.
          const predictedY = ball.y + ball.vy * t + match.rng.range(-38, 38);
          out.set(p, moveToward(p, goal.x + (team.attack === 1 ? 10 : -10), clamp(predictedY, goal.y - GOAL.mouthHalf, goal.y + GOAL.mouthHalf), true));
        } else if (dist(ball.x, ball.y, spot.x, spot.y) < AI.keeperRush) {
          out.set(p, moveToward(p, ball.x, ball.y, true));
        } else {
          out.set(p, moveToward(p, spot.x, spot.y, false));
        }
      } else if (ball.owner === null && dist(ball.x, ball.y, spot.x, spot.y) < AI.keeperRush) {
        out.set(p, moveToward(p, ball.x, ball.y, true));
      } else {
        out.set(p, moveToward(p, spot.x, spot.y, false));
      }
      continue;
    }
    if (hasBall && ball.owner === p) {
      // Carry it up the pitch, shoot when close, pass when pressed.
      const dGoal = dist(p.x, p.y, goal.x, goal.y);
      const presser = nearestTo(theirs, p.x, p.y, false);
      if (dGoal < AI.shootDistance && Math.abs(p.y - goal.y) < 190) {
        out.set(p, { mx: 0, my: 0, sprint: false, kick: true });
      } else if (presser.distance < AI.pressDistance) {
        out.set(p, { mx: 0, my: 0, sprint: false, pass: true, passTarget: bestPassTarget(match, p) });
      } else {
        const lane = { x: goal.x, y: goal.y + (p.y - goal.y) * 0.35 };
        out.set(p, moveToward(p, lane.x, lane.y, dGoal > 420));
      }
      continue;
    }
    if (hasBall) {
      // Support: push into space ahead of the carrier.
      const spot = formationSpot(team, p.def, ball.x, ball.y);
      const ahead = { x: spot.x + team.attack * 60, y: spot.y };
      out.set(p, moveToward(p, ahead.x, ahead.y, false));
      continue;
    }
    if (p === chaser.player) {
      // Chase the ball, aiming a step ahead of where it is rolling.
      const lead = 0.18;
      out.set(p, moveToward(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, true));
      continue;
    }
    const spot = formationSpot(team, p.def, ball.x, ball.y);
    out.set(p, moveToward(p, spot.x, spot.y, false));
  }
  return out;
}

/**
 * The screenshot pilot: drives the human's player the way a decent player
 * would — chase the ball, shoot in range, pass when closed down — so the
 * staged scenes are real games, not posed frames.
 */
export function autopilotInput(match) {
  const me = match.controlled;
  const ball = match.ball;
  const goal = attackedGoal(TEAMS[me.team]);
  if (!me) return { mx: 0, my: 0, sprint: false, kick: false, pass: false };
  if (ball.owner === me) {
    const dGoal = dist(me.x, me.y, goal.x, goal.y);
    const presser = nearestTo(match.players.filter((p) => p.team !== me.team), me.x, me.y, false);
    if (dGoal < AI.shootDistance && Math.abs(me.y - goal.y) < 200) {
      return { mx: 0, my: 0, sprint: false, kick: true, pass: false };
    }
    if (presser.distance < AI.pressDistance - 15) {
      const target = bestPassTarget(match, me);
      return { mx: 0, my: 0, sprint: false, kick: false, pass: true, passTarget: target };
    }
    const d = dist(me.x, me.y, goal.x, goal.y);
    return {
      mx: (goal.x - me.x) / d,
      my: (goal.y - me.y) / d,
      sprint: d > 380,
      kick: false,
      pass: false,
    };
  }
  const d = dist(me.x, me.y, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15);
  if (d < 4) return { mx: 0, my: 0, sprint: false, kick: false, pass: false };
  return {
    mx: (ball.x + ball.vx * 0.15 - me.x) / d,
    my: (ball.y + ball.vy * 0.15 - me.y) / d,
    sprint: d > 120,
    kick: false,
    pass: false,
  };
}

/** Apply a decided action (kick or pass) for one player. */
export function applyAction(match, player, action) {
  if (!action || player.cooldown > 0) return;
  const ball = match.ball;
  if (ball.owner !== player) return;
  if (action.kick) {
    const goal = attackedGoal(TEAMS[player.team]);
    // Most shots are on target; a quarter sail just past the post.
    const onTarget = match.rng.next() < 0.75;
    const aimY = onTarget
      ? goal.y + match.rng.range(-GOAL.mouthHalf * 0.7, GOAL.mouthHalf * 0.7)
      : goal.y + (match.rng.next() < 0.5 ? -1 : 1) * (GOAL.mouthHalf + match.rng.range(6, 26));
    kickBall(ball, player.x, player.y, goal.x, aimY, BALL.shotSpeed * match.rng.range(0.8, 1), true);
    ball.lastTouch = player.team;
    player.cooldown = PLAYER.kickCooldown;
    match.events.push({ t: match.time, text: `${player.def.name} shoots!` });
    match.noise = 'kick';
  } else if (action.pass && action.passTarget) {
    const t = action.passTarget;
    kickBall(ball, player.x, player.y, t.x, t.y, BALL.passSpeed, false);
    ball.lastTouch = player.team;
    player.cooldown = PLAYER.kickCooldown;
    match.noise = 'kick';
  }
}
