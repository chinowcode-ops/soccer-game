// All drawing: the sunset sky, the stands and their crowd, the marked pitch,
// both goals with nets, the two kits, the ball in the air, and the scoreboard,
// clock, banners and screens. One canvas, one logical 1280x720 area.
import { BALL, FONT, GOAL, PALETTE, PITCH, PLAYER, VIEW } from './config.js';
import { TEAMS } from './teams.js';
import { formatClock } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLOURS = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff7a1a', '#0e9aa7', '#c77dff', '#ffca3a'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let frame = 0;

  // The crowd is fixed for the life of the page: same faces every frame.
  const crowd = [];
  {
    let seed = 20261207;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 520; i += 1) {
      const top = i % 2 === 0;
      crowd.push({
        x: 60 + rnd() * 1160,
        y: top ? 58 + rnd() * 42 : 622 + rnd() * 42,
        r: 3 + rnd() * 2.4,
        colour: CROWD_COLOURS[Math.floor(rnd() * CROWD_COLOURS.length)],
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.75, PALETTE.skyLow);
    g.addColorStop(1, '#7a3b2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Low sun over the rooftops.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(1080, 66, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.25)';
    ctx.beginPath();
    ctx.arc(1080, 66, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStands(match) {
    ctx.fillStyle = PALETTE.standRoof;
    ctx.fillRect(40, 44, 1200, 14);
    ctx.fillRect(40, 664, 1200, 14);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(40, 58, 1200, 46);
    ctx.fillRect(40, 622, 1200, 42);
    const bounce = match.crowd * 7;
    for (const fan of crowd) {
      const jump = Math.abs(Math.sin(frame * 0.12 + fan.phase)) * bounce;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, fan.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('— TRIBUN KAMPUNG · SORE YANG RAMAI —', 64, 52);
    ctx.textAlign = 'center';
  }

  function drawPitch() {
    const { x, y, w, h } = PITCH;
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 130), y + h / 2 - 150, 130, 300);
      ctx.strokeRect(Math.min(gx, gx + dir * 52), y + h / 2 - 84, 52, 168);
      ctx.beginPath();
      ctx.arc(gx + dir * 130, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 130, y + h / 2, 52, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [x, y, 0, Math.PI / 2],
      [x + w, y, Math.PI / 2, Math.PI],
      [x + w, y + h, Math.PI, Math.PI * 1.5],
      [x, y + h, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? -1 : 1;
      const x0 = Math.min(gx, gx + dir * GOAL.depth);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x0, cy - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0 + (GOAL.depth / 4) * i, cy - GOAL.mouthHalf);
        ctx.lineTo(x0 + (GOAL.depth / 4) * i, cy + GOAL.mouthHalf);
        ctx.stroke();
      }
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0, cy - GOAL.mouthHalf + (GOAL.mouthHalf * 2 / 5) * i);
        ctx.lineTo(x0 + GOAL.depth, cy - GOAL.mouthHalf + (GOAL.mouthHalf * 2 / 5) * i);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.mouthHalf);
      ctx.lineTo(gx, cy + GOAL.mouthHalf);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, cy - GOAL.mouthHalf, 5, 0, Math.PI * 2);
      ctx.arc(gx, cy + GOAL.mouthHalf, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(p, isControlled) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER.radius + 12), p.y + Math.sin(p.facing) * (PLAYER.radius + 12));
      ctx.stroke();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Shorts: a small arc at the bottom of the kit.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 5, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.def.number), p.x, p.y - 1);
    ctx.textBaseline = 'alphabetic';
    if (p.def.role === 'GK') {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `600 10px ${FONT}`;
      ctx.fillText('GK', p.x, p.y - PLAYER.radius - 6);
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 4, BALL.radius * (1 - lift / 160), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - lift;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballMark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, by, 2.6, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[-5, -4], [5, -3], [-4, 5], [5, 4]]) {
      ctx.beginPath();
      ctx.arc(ball.x + dx, by + dy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(match) {
    const w = 460;
    const x = (VIEW.width - w) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(x, 8, w, 62, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('DERBY SENJA · SEPAK BOLA KAMPUNG', VIEW.width / 2, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(
      `${TEAMS[0].short}  ${match.score[0]} : ${match.score[1]}  ${TEAMS[1].short}`,
      VIEW.width / 2,
      52,
    );
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(formatClock(match.time), x + w + 14, 34);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(match.time < 45 ? 'BABAK 1' : 'BABAK 2', x + w + 14, 52);
    ctx.textAlign = 'center';
  }

  function drawStamina(match) {
    const me = match.controlled;
    if (!me || match.phase === 'title') return;
    const w = 200;
    const x = VIEW.width - 320;
    const y = VIEW.height - 26;
    ctx.fillStyle = 'rgba(20,16,38,0.8)';
    roundRect(x - 92, y - 4, w + 184, 22, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA ${me.def.name.toUpperCase()}`, x - 84, y + 11);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(x + 8, y + 2, w - 16, 10);
    ctx.fillStyle = me.stamina > 30 ? '#7ddf8e' : '#ff9d5c';
    ctx.fillRect(x + 8, y + 2, (w - 16) * (me.stamina / 100), 10);
    ctx.textAlign = 'center';
  }

  function drawHints() {
    ctx.fillStyle = 'rgba(20,16,38,0.72)';
    roundRect(12, VIEW.height - 30, 560, 22, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD / panah gerak · Shift lari · Space tembak · X / klik umpan · P jeda · M suara', 22, VIEW.height - 15);
    ctx.textAlign = 'center';
  }

  function drawBanner(match) {
    if (!match.banner) return;
    ctx.fillStyle = 'rgba(20,16,38,0.82)';
    roundRect(VIEW.width / 2 - 260, 250, 520, 108, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = match.banner === 'GOOOL!' ? PALETTE.gold : PALETTE.text;
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(match.banner, VIEW.width / 2, 308);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText(match.bannerSub, VIEW.width / 2, 340);
  }

  function drawTitle(match, best) {
    ctx.fillStyle = 'rgba(24,14,46,0.58)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('DERBY SENJA', VIEW.width / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('Sepak Bola Kampung · 5 lawan 5 · Garuda Senja vs Elang Pantai', VIEW.width / 2, 282);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Satu laga, 90 menit. Cetak gol lebih banyak sebelum peluit panjang.', VIEW.width / 2, 316);
    ctx.fillText('WASD / panah untuk bergerak · Shift untuk lari · Space menembak · X / klik mengumpan', VIEW.width / 2, 348);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('Tekan Enter atau klik untuk kick-off', VIEW.width / 2, 408);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `600 16px ${FONT}`;
      ctx.fillText(`Rekor kandang: ${best} gol dalam satu laga`, VIEW.width / 2, 444);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('P jeda · M suara · R main lagi setelah full time', VIEW.width / 2, 480);
  }

  function drawFullTime(match) {
    ctx.fillStyle = 'rgba(24,14,46,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const [a, b] = match.score;
    const result = a > b ? 'GARUDA SENJA MENANG!' : b > a ? 'ELANG PANTAI MENANG!' : 'IMBANG — DERBY YANG SERU!';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 56px ${FONT}`;
    ctx.fillText('FULL TIME', VIEW.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(`${TEAMS[0].name} ${a} : ${b} ${TEAMS[1].name}`, VIEW.width / 2, 306);
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(result, VIEW.width / 2, 348);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    for (const [i, g] of match.goals.entries()) {
      ctx.fillText(`Gol ${i + 1}: ${TEAMS[g.team].name} (${g.minute})`, VIEW.width / 2, 386 + i * 24);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('Tekan R untuk main lagi', VIEW.width / 2, 420 + match.goals.length * 24);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(24,14,46,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('JEDA', VIEW.width / 2, 330);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Tekan P untuk lanjut', VIEW.width / 2, 368);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    draw(match, screen, best) {
      frame += 1;
      const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawSky();
      drawStands(match);
      drawPitch();
      drawGoals();
      const sorted = [...match.players].sort((a, b) => a.y - b.y);
      for (const p of sorted) drawPlayer(p, p === match.controlled && screen === SCREEN_PLAY);
      drawBall(match.ball);
      drawScoreboard(match);
      if (screen === SCREEN_PLAY) {
        drawStamina(match);
        drawHints();
        drawBanner(match);
      }
      if (screen === SCREEN_TITLE) drawTitle(match, best);
      if (screen === SCREEN_OVER) drawFullTime(match);
      if (screen === SCREEN_PAUSED) drawPaused();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
