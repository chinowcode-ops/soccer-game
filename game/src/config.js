// Derby Senja — every tuning number, colour and dimension in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

// The pitch itself, with stands and a scoreboard strip around it.
export const PITCH = { x: 90, y: 110, w: 1100, h: 500 };
export const GOAL = { mouthHalf: 62, depth: 26 };
export const STEP = 1 / 60;

// A full match lasts 90 real seconds; the clock shows one game-minute a
// second, so a match runs 00:00 to 90:00 and then the whistle blows.
export const MATCH_SECONDS = 90;
export const HALF_SECONDS = 45;

export const BALL = {
  radius: 8,
  // Ball speed decays this much every second while rolling.
  rollDecay: 0.55,
  dribbleSpeed: 300,
  passSpeed: 520,
  shotSpeed: 820,
  // A shot leaves the ground: peak height in pixels, and gravity pulling it back.
  shotLift: 46,
  gravity: 210,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 175,
  sprintSpeed: 265,
  // Sprint drains stamina per second; walking restores it per second.
  sprintDrain: 26,
  staminaRegen: 14,
  // Below this stamina a player can no longer sprint.
  sprintFloor: 12,
  kickCooldown: 0.35,
};

export const AI = {
  // How close an opponent must be before the ball carrier looks for a pass.
  pressDistance: 70,
  shootDistance: 250,
  // Goalkeepers only rush out this far from their line.
  keeperRush: 90,
  reaction: 0.12,
};

export const PALETTE = {
  skyTop: '#2b1d4e',
  skyMid: '#c65d3a',
  skyLow: '#f2a65a',
  stand: '#3a2b52',
  standRoof: '#241a38',
  grassA: '#3f9e4d',
  grassB: '#379144',
  line: 'rgba(255,255,255,0.92)',
  homeShirt: '#ff7a1a',
  homeShorts: '#ffffff',
  awayShirt: '#0e9aa7',
  awayShorts: '#12343c',
  ball: '#f7f5ee',
  ballMark: '#22242a',
  panel: 'rgba(20,16,38,0.88)',
  panelEdge: '#ffb347',
  text: '#fff7e8',
  muted: '#d8c9b0',
  gold: '#ffd166',
  whistle: '#ff5d5d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'derby-senja.best';
