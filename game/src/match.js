// The match itself: kickoff, play, goals, restarts, full time. One fixed
// step advances everything — players, the ball, the clock, the crowd — and
// the renderer only ever paints what is here. No window, no canvas: the
// headless sim test imports this file straight from Node.
import { BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP } from './config.js';
import { createRandom } from './rng.js';
import { TEAMS, attackedGoal, defendedGoal, formationSpot } from './teams.js';
import { clamp, dist, dribbleBall, freshBall, kickBall, separatePlayers, stepBall, stepPlayer } from './physics.js';
import { applyAction, decideTeam } from './brain.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_FULLTIME = 'fulltime';

export function createMatch(seed) {
  const match = {
    rng: createRandom(seed),
    time: 0,
    score: [0, 0],
    phase: PHASE_TITLE,
    phaseTimer: 0,
    players: [],
    ball: freshBall(),
    controlled: null,
    kickoffTeam: 0,
    banner: '',
    bannerSub: '',
    crowd: 0.25,
    noise: null,
    events: [],
    goals: [],
    halfNoted: false,
  };
  for (let t = 0; t < 2; t += 1) {
    for (const def of TEAMS[t].players) {
      match.players.push({
        team: t,
        def,
        x: 0,
        y: 0,
        facing: TEAMS[t].attack === 1 ? 0 : Math.PI,
        stamina: 100,
        cooldown: 0,
      });
    }
  }
  placeKickoff(match, 0);
  return match;
}

/** Put everyone on their formation spot; the kickoff team's forward has the ball. */
export function placeKickoff(match, teamIdx) {
  match.kickoffTeam = teamIdx;
  for (const p of match.players) {
    const spot = formationSpot(TEAMS[p.team], p.def, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    p.x = spot.x;
    p.y = spot.y;
    p.facing = TEAMS[p.team].attack === 1 ? 0 : Math.PI;
    p.stamina = 100;
    p.cooldown = 0;
  }
  const taker = match.players.find((p) => p.team === teamIdx && p.def.role === 'FW');
  match.ball = freshBall();
  match.ball.owner = taker;
  match.ball.lastTouch = teamIdx;
  dribbleBall(match.ball, taker);
  match.controlled = pickControlled(match);
}

function pickControlled(match) {
  const home = match.players.filter((p) => p.team === 0 && p.def.role !== 'GK');
  let best = home[0];
  let bestD = Infinity;
  for (const p of home) {
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function maybeSwitchControlled(match) {
  const next = pickControlled(match);
  if (next === match.controlled) return;
  const dNext = dist(next.x, next.y, match.ball.x, match.ball.y);
  const dCur = dist(match.controlled.x, match.controlled.y, match.ball.x, match.ball.y);
  if (dNext < dCur - 80) match.controlled = next;
}

/** The clock as the scoreboard shows it: one game-minute per real second. */
export function formatClock(seconds) {
  const minutes = Math.floor(seconds);
  const secs = Math.floor((seconds - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function startPlay(match) {
  match.phase = PHASE_PLAY;
  match.phaseTimer = 0;
  match.banner = '';
}

export function startMatch(match) {
  placeKickoff(match, 0);
  match.time = 0;
  match.score = [0, 0];
  match.events = [];
  match.goals = [];
  match.halfNoted = false;
  match.noise = 'whistle';
  match.events.push({ t: 0, text: 'Kick-off! Garuda Senja vs Elang Pantai' });
  startPlay(match);
}

function onGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  const scorer = TEAMS[scoringTeam].name;
  const minute = formatClock(match.time);
  match.goals.push({ team: scoringTeam, minute });
  match.events.push({ t: match.time, text: `GOAL ${scorer} ${match.score[0]}-${match.score[1]} (${minute})` });
  match.banner = 'GOOOL!';
  match.bannerSub = `${scorer} — ${match.score[0]} : ${match.score[1]}`;
  match.phase = PHASE_GOAL;
  match.phaseTimer = 2.6;
  match.crowd = 1;
  match.noise = 'goal';
}

function onOut(match, kind) {
  const ball = match.ball;
  const last = ball.lastTouch === -1 ? 0 : ball.lastTouch;
  const cy = PITCH.y + PITCH.h / 2;
  let spot;
  let label;
  let takerTeam;
  if (kind === 'out-top' || kind === 'out-bottom') {
    takerTeam = 1 - last;
    spot = { x: clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.w - 40), y: kind === 'out-top' ? PITCH.y + 4 : PITCH.y + PITCH.h - 4 };
    label = 'Lemparan ke dalam';
  } else {
    // Across a goal line outside the mouth: the side crossed decides whose
    // goal it is. A defender's touch gives a corner to the attackers;
    // an attacker's touch gives a goal kick to the defenders.
    const crossedRight = ball.x > PITCH.x + PITCH.w / 2;
    const defending = crossedRight ? 1 : 0;
    if (last === defending) {
      takerTeam = 1 - defending;
      spot = { x: crossedRight ? PITCH.x + PITCH.w - 6 : PITCH.x + 6, y: ball.y < cy ? PITCH.y + 6 : PITCH.y + PITCH.h - 6 };
      label = 'Tendangan sudut';
    } else {
      takerTeam = defending;
      const goal = defendedGoal(TEAMS[defending]);
      spot = { x: goal.x + (defending === 0 ? 60 : -60), y: cy + (ball.y < cy ? -40 : 40) };
      label = 'Tendangan gawang';
    }
  }
  const taker = label === 'Tendangan gawang'
    ? match.players.find((p) => p.team === takerTeam && p.def.role === 'GK')
    : nearestOutfielder(match, takerTeam, spot.x, spot.y) ?? match.players.find((p) => p.team === takerTeam);
  taker.x = spot.x;
  taker.y = spot.y;
  taker.facing = TEAMS[takerTeam].attack === 1 ? 0 : Math.PI;
  ball.x = spot.x;
  ball.y = spot.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = taker;
  ball.lastTouch = takerTeam;
  dribbleBall(ball, taker);
  match.banner = label;
  match.bannerSub = TEAMS[takerTeam].name;
  match.phase = PHASE_RESTART;
  match.phaseTimer = 1.3;
  match.events.push({ t: match.time, text: `${label} — ${TEAMS[takerTeam].name}` });
  match.noise = 'whistle';
}

function nearestOutfielder(match, teamIdx, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== teamIdx || p.def.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** One fixed step of the match. `human` is the human input for this step. */
export function stepMatch(match, human, dt = STEP) {
  if (match.phase === PHASE_TITLE || match.phase === PHASE_FULLTIME) return;
  if (match.phase === PHASE_GOAL || match.phase === PHASE_RESTART) {
    match.phaseTimer -= dt;
    match.crowd = Math.max(0.25, match.crowd - dt * 0.25);
    if (match.phaseTimer <= 0) {
      if (match.phase === PHASE_GOAL) placeKickoff(match, 1 - match.goals[match.goals.length - 1].team);
      startPlay(match);
    }
    return;
  }
  // PHASE_PLAY
  match.time += dt;
  match.crowd = Math.max(0.25, match.crowd - dt * 0.05);
  if (!match.halfNoted && match.time >= MATCH_SECONDS / 2) {
    match.halfNoted = true;
    match.events.push({ t: match.time, text: 'Babak kedua berjalan' });
  }
  if (match.time >= MATCH_SECONDS) {
    match.time = MATCH_SECONDS;
    match.phase = PHASE_FULLTIME;
    match.banner = 'FULL TIME';
    match.bannerSub = `${TEAMS[0].name} ${match.score[0]} : ${match.score[1]} ${TEAMS[1].name}`;
    match.noise = 'whistle';
    match.events.push({ t: match.time, text: `Full time ${match.score[0]}-${match.score[1]}` });
    return;
  }

  const ball = match.ball;
  const decisions = new Map();
  for (const t of [0, 1]) {
    const controlled = t === 0 ? match.controlled : null;
    for (const [p, a] of decideTeam(match, t, controlled)) decisions.set(p, a);
  }

  // The human's player.
  const me = match.controlled;
  if (me && human) {
    if (human.kick && ball.owner === me) {
      const goal = attackedGoal(TEAMS[0]);
      const onTarget = match.rng.next() < 0.75;
      const aimY = onTarget
        ? goal.y + match.rng.range(-GOAL.mouthHalf * 0.6, GOAL.mouthHalf * 0.6)
        : goal.y + (match.rng.next() < 0.5 ? -1 : 1) * (GOAL.mouthHalf + match.rng.range(6, 26));
      kickBall(ball, me.x, me.y, goal.x, aimY, BALL.shotSpeed * match.rng.range(0.8, 1), true);
      ball.lastTouch = 0;
      me.cooldown = PLAYER.kickCooldown;
      match.events.push({ t: match.time, text: `${me.def.name} shoots!` });
      match.noise = 'kick';
    } else if (human.pass && ball.owner === me) {
      const tx = human.passX ?? me.x + Math.cos(me.facing) * 200;
      const ty = human.passY ?? me.y + Math.sin(me.facing) * 200;
      kickBall(ball, me.x, me.y, tx, ty, BALL.passSpeed, false);
      ball.lastTouch = 0;
      me.cooldown = PLAYER.kickCooldown;
      match.noise = 'kick';
    } else {
      // Dribbling slows a player down: the chaser can catch up.
      stepPlayer(me, human.mx ?? 0, human.my ?? 0, !!human.sprint, dt, ball.owner === me ? 0.82 : 1);
    }
    if (me.cooldown > 0) me.cooldown -= dt;
  }

  for (const [p, a] of decisions) {
    stepPlayer(p, a.mx, a.my, a.sprint, dt, ball.owner === p ? 0.82 : 1);
    if (a.kick || a.pass) applyAction(match, p, a);
  }

  // A tackle: an opponent who gets right up to the carrier wins the ball.
  if (ball.owner && ball.owner.cooldown <= 0) {
    const carrier = ball.owner;
    let tackler = null;
    let tacklerD = Infinity;
    for (const p of match.players) {
      if (p.team === carrier.team || p.cooldown > 0) continue;
      const d = dist(p.x, p.y, carrier.x, carrier.y);
      if (d < tacklerD) {
        tacklerD = d;
        tackler = p;
      }
    }
    if (tackler && tacklerD < PLAYER.radius + 10) {
      ball.owner = tackler;
      ball.lastTouch = tackler.team;
      ball.noPickup = 8;
      dribbleBall(ball, tackler);
      carrier.cooldown = 0.5;
      tackler.cooldown = 0.5;
      match.events.push({ t: match.time, text: `Tackle! ${tackler.def.name} wins it from ${carrier.def.name}` });
    }
  }

  // The ball: dribbled, loose, or in the air.
  if (ball.owner) {
    dribbleBall(ball, ball.owner);
    // A dribbled ball that crosses the line is a goal (or out) too: the
    // carrier cannot walk it into the net without the whistle going. The
    // line itself decides here, not the back of the net.
    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(ball.y - cy) < GOAL.mouthHalf;
    if (ball.x > PITCH.x + PITCH.w) {
      if (inMouth) onGoal(match, 0);
      else onOut(match, 'out-right');
    } else if (ball.x < PITCH.x) {
      if (inMouth) onGoal(match, 1);
      else onOut(match, 'out-left');
    } else if (ball.y < PITCH.y) onOut(match, 'out-top');
    else if (ball.y > PITCH.y + PITCH.h) onOut(match, 'out-bottom');
  } else {
    if (ball.noPickup > 0) ball.noPickup -= 1;
    const result = stepBall(ball, dt);
    if (result === 'goal-home') onGoal(match, 0);
    else if (result === 'goal-away') onGoal(match, 1);
    else if (result) onOut(match, result);
  }

  // A loose ball low enough to reach is picked up by the first player who gets to it.
  if (!ball.owner && ball.z < 24 && ball.noPickup <= 0 && match.phase === PHASE_PLAY) {
    for (const p of match.players) {
      if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
        ball.owner = p;
        ball.lastTouch = p.team;
        dribbleBall(ball, p);
        break;
      }
    }
  }

  separatePlayers(match.players);
  maybeSwitchControlled(match);
}
