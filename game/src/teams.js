// The two kampung teams: names, kits, numbers and home formations.
// Formations are fractions of the pitch (0..1 across, 0..1 down) from the
// team's own goal, so the same table serves both ends after mirroring.
import { PITCH } from './config.js';

export const TEAMS = [
  {
    id: 0,
    name: 'Garuda Senja',
    short: 'GSJ',
    attack: 1, // attacks the right-hand goal
    shirt: '#ff7a1a',
    shorts: '#ffffff',
    trim: '#7a2d00',
    players: [
      { role: 'GK', name: 'Bagas', number: 1, fx: 0.04, fy: 0.5 },
      { role: 'DF', name: 'Raka', number: 4, fx: 0.2, fy: 0.26 },
      { role: 'DF', name: 'Dimas', number: 5, fx: 0.2, fy: 0.74 },
      { role: 'MF', name: 'Fajar', number: 8, fx: 0.42, fy: 0.5 },
      { role: 'FW', name: 'Bimo', number: 9, fx: 0.62, fy: 0.5 },
    ],
  },
  {
    id: 1,
    name: 'Elang Pantai',
    short: 'ELP',
    attack: -1, // attacks the left-hand goal
    shirt: '#0e9aa7',
    shorts: '#12343c',
    trim: '#e8f6f7',
    players: [
      { role: 'GK', name: 'Yoga', number: 1, fx: 0.04, fy: 0.5 },
      { role: 'DF', name: 'Seno', number: 3, fx: 0.2, fy: 0.26 },
      { role: 'DF', name: 'Arif', number: 2, fx: 0.2, fy: 0.74 },
      { role: 'MF', name: 'Tono', number: 6, fx: 0.42, fy: 0.5 },
      { role: 'FW', name: 'Reza', number: 10, fx: 0.62, fy: 0.5 },
    ],
  },
];

/** Formation spot of a player, in pitch pixels. */
export function formationSpot(team, def, ballX, ballY) {
  // The block drifts toward the ball: defenders hold, attackers push up.
  const push = team.attack === 1 ? 1 : -1;
  const drift = ((ballX - (PITCH.x + PITCH.w / 2)) / PITCH.w) * 0.55;
  const fx = def.role === 'GK' ? def.fx : Math.min(0.86, Math.max(0.05, def.fx + drift * push * 0.5));
  const across = team.attack === 1 ? fx : 1 - fx;
  const yDrift = (ballY - (PITCH.y + PITCH.h / 2)) * 0.22;
  const y = PITCH.y + def.fy * PITCH.h + (def.role === 'GK' ? 0 : yDrift);
  return { x: PITCH.x + across * PITCH.w, y: Math.min(PITCH.y + PITCH.h - 20, Math.max(PITCH.y + 20, y)) };
}

/** The goal a team defends: its centre and the line x the ball must cross. */
export function defendedGoal(team) {
  const cy = PITCH.y + PITCH.h / 2;
  return team.attack === 1
    ? { x: PITCH.x, y: cy }
    : { x: PITCH.x + PITCH.w, y: cy };
}

/** The goal a team attacks. */
export function attackedGoal(team) {
  const cy = PITCH.y + PITCH.h / 2;
  return team.attack === 1
    ? { x: PITCH.x + PITCH.w, y: cy }
    : { x: PITCH.x, y: cy };
}
