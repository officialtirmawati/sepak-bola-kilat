// render.js — every pixel of Sepak Bola Kilat: stands and crowd, the
// striped pitch with its markings, both goals with nets, the players in
// their kits, the ball with its shadow and motion streak, and the HUD
// (scoreboard, clock, stamina, banners and screens).
import { CANVAS_H, CANVAS_W, COLORS, GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_RADIUS, BALL_RADIUS, TEAMS } from './config.js';
import { clamp } from './random.js';
import { goalMouthY } from './physics.js';
import { PHASE } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  // A hard shot shakes the camera a touch.
  if (world.shotFlash > 0) {
    ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
  }
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();
  drawHud(ctx, world);
  if (world.phase === PHASE.MENU) drawMenu(ctx, world);
  else if (world.phase === PHASE.PAUSED) drawPaused(ctx, world);
  else if (world.phase === PHASE.FULL) drawFullTime(ctx, world);
  else if (world.banner) drawBanner(ctx, world);
  if (world.phase === PHASE.KICKOFF) drawKickoff(ctx, world);
}

function drawStands(ctx, world) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Stand separation lines.
  ctx.strokeStyle = COLORS.standLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x - 12, PITCH.y - 12, PITCH.w + 24, PITCH.h + 24);
  // Floodlight glow corners.
  const glow = ctx.createRadialGradient(60, 40, 10, 60, 40, 220);
  glow.addColorStop(0, 'rgba(255,255,220,0.14)');
  glow.addColorStop(1, 'rgba(255,255,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 300, 200);
  const glow2 = ctx.createRadialGradient(CANVAS_W - 60, 40, 10, CANVAS_W - 60, 40, 220);
  glow2.addColorStop(0, 'rgba(255,255,220,0.14)');
  glow2.addColorStop(1, 'rgba(255,255,220,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(CANVAS_W - 300, 0, 300, 200);
  // The crowd: dots that jump higher when the crowd is excited.
  for (const c of world.crowd) {
    const jump = Math.max(0, Math.sin(c.jumpPhase)) * 7 * world.crowdExcite;
    ctx.fillStyle = c.color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(c.x, c.baseY - jump, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Advertising board under the pitch (the top strip belongs to the HUD).
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ad = { text: 'GARUDA MERAH  •  SAMUDRA BIRU', color: '#ffffff', x: CANVAS_W / 2, y: PITCH.y + PITCH.h + 26 };
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  const w = ctx.measureText(ad.text).width + 24;
  roundRect(ctx, ad.x - w / 2, ad.y - 11, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = ad.color;
  ctx.fillText(ad.text, ad.x, ad.y + 0.5);
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mow stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + h / 2 - 150, 150, 300);
    ctx.strokeRect(side === 0 ? x : x + w - 62, y + h / 2 - 92, 62, 184);
    ctx.beginPath();
    ctx.arc(bx + dir * 100, y + h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + dir * 150, y + h / 2, 62, side === 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, side === 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
    ctx.stroke();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(bx, y, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, y + h, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const mouth = goalMouthY();
  const { x, y, w, h } = PITCH;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    // Net: translucent box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(side === 0 ? gx - GOAL_DEPTH : gx, mouth.top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const nx = gx + dir * (GOAL_DEPTH * i) / 5;
      ctx.beginPath();
      ctx.moveTo(nx, mouth.top);
      ctx.lineTo(nx, mouth.bottom);
      ctx.stroke();
    }
    for (let j = 1; j < 7; j++) {
      const ny = mouth.top + (GOAL_MOUTH * j) / 7;
      ctx.beginPath();
      ctx.moveTo(side === 0 ? gx - GOAL_DEPTH : gx, ny);
      ctx.lineTo(side === 0 ? gx : gx + GOAL_DEPTH, ny);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx + dir * GOAL_DEPTH, mouth.top);
    ctx.lineTo(gx, mouth.top);
    ctx.lineTo(gx, mouth.bottom);
    ctx.lineTo(gx + dir * GOAL_DEPTH, mouth.bottom);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  void y;
  void h;
}

function drawPlayers(ctx, world) {
  // Sort so lower players draw last (a hint of depth).
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    const isActive = world.active === p && (world.phase === PHASE.PLAY || world.phase === PHASE.KICKOFF);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + PLAYER_RADIUS * 0.75, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Active-player ring + arrow.
    if (isActive) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 26);
      ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.kitDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Trim ring.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS - 3.5, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS + 2), p.y + Math.sin(p.facing) * (PLAYER_RADIUS + 2));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Sprint puff.
    if (p.sprinting && p.speed > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(p.x - Math.cos(p.facing) * 18, p.y - Math.sin(p.facing) * 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Motion streak.
  if (b.trail.length > 2 && Math.hypot(b.vx, b.vy) > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.trail[0].x, b.trail[0].y);
    for (const t of b.trail) ctx.lineTo(t.x, t.y);
    ctx.stroke();
  }
  const liftScale = 1 + b.lift / 220;
  const drawY = b.y - b.lift;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = `rgba(0,0,0,${0.3 - Math.min(0.18, b.lift / 900)})`;
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + BALL_RADIUS * 0.7, BALL_RADIUS * (1.1 - b.lift / 500), BALL_RADIUS * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball: white with black patches so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, drawY, BALL_RADIUS * liftScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x - 2.5 * liftScale, drawY - 1, 2.6 * liftScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3.5 * liftScale, drawY + 2.5, 2 * liftScale, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawHud(ctx, world) {
  const cx = CANVAS_W / 2;
  const barW = 470;
  const barH = 52;
  const barX = cx - barW / 2;
  const barY = 10;
  ctx.fillStyle = COLORS.hud;
  roundRect(ctx, barX, barY, barW, barH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, barX, barY, barW, barH, 12);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  // Team names.
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText('GARUDA', barX + 128, barY + 19);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText('SAMUDRA', barX + barW - 128, barY + 19);
  // Score, big and readable.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, cx, barY + 21);
  // Clock + half.
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${world.clockText()}   •   ${world.halfText()}`, cx, barY + 43);

  // Stamina bar for the controlled player, bottom-left.
  if (world.active && (world.phase === PHASE.PLAY || world.phase === PHASE.KICKOFF)) {
    const p = world.active;
    const bx = 18;
    const by = CANVAS_H - 46;
    const bw = 190;
    ctx.fillStyle = 'rgba(10,18,12,0.75)';
    roundRect(ctx, bx - 8, by - 8, bw + 16, 38, 9);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`STAMINA  #${p.number}`, bx, by + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, bx + 96, by - 4, 94, 10, 5);
    ctx.fill();
    ctx.fillStyle = p.stamina > 35 ? '#7bd88a' : '#ef476f';
    roundRect(ctx, bx + 96, by - 4, 94 * clamp(p.stamina / 100, 0, 1), 10, 5);
    ctx.fill();
    // Shot-charge bar appears while Space is held.
    if (world.charging) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('TEMBAKAN', bx, by + 17);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      roundRect(ctx, bx + 96, by + 13, 94, 10, 5);
      ctx.fill();
      ctx.fillStyle = world.charge > 0.66 ? '#ef476f' : '#ffd166';
      roundRect(ctx, bx + 96, by + 13, 94 * world.charge, 10, 5);
      ctx.fill();
    }
  }

  // Controls hint, bottom-right, small.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD gerak  •  Shift sprint  •  Spasi tembak  •  X umpan  •  Klik umpan  •  P jeda  •  M suara', CANVAS_W - 16, CANVAS_H - 12);
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const cx = CANVAS_W / 2;
  const cy = 300;
  const fade = b.t < 0.25 ? b.t / 0.25 : b.t > b.dur - 0.4 ? Math.max(0, (b.dur - b.t) / 0.4) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = COLORS.banner;
  const w = Math.max(420, ctx.measureText(b.text).width + 120);
  roundRect(ctx, cx - w / 2, cy - 62, w, 124, 18);
  ctx.fill();
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - w / 2, cy - 62, w, 124, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = b.color;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(b.text, cx, cy - 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(b.sub, cx, cy + 34);
  ctx.restore();
}

function drawKickoff(ctx, world) {
  const remain = Math.max(0, 1.1 - world.phaseT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(remain > 0.55 ? 'SIAP...' : 'MULAI!', CANVAS_W / 2, 210);
}

function drawMenu(ctx, world) {
  ctx.fillStyle = 'rgba(6, 12, 8, 0.62)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('SEPAK BOLA KILAT', CANVAS_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Garuda Merah  vs  Samudra Biru  •  5 lawan 5  •  2 babak', CANVAS_W / 2, 268);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Kuasai bola, umpan ke rekan, dan tembak ke gawang lawan sebelum waktu habis.', CANVAS_W / 2, 306);
  const blink = Math.sin(world.phaseT * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('TEKAN ENTER ATAU KLIK UNTUK MULAI', CANVAS_W / 2, 380);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'WASD / panah — gerakkan pemain (cincin kuning)',
    'Shift — sprint (menguras stamina)    •    Spasi — tahan untuk mengisi tembakan, lepas untuk menembak',
    'X — umpan ke rekan terbaik    •    Klik — umpan ke arah klik / tembak ke gawang    •    Klik rekan — ganti pemain',
    'P — jeda    •    R — mulai ulang    •    M — suara',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 440 + i * 26));
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Game orisinal buatan AI untuk make.fun — tanpa aset dari game komersial.', CANVAS_W / 2, 580);
}

function drawPaused(ctx, world) {
  ctx.fillStyle = 'rgba(6, 12, 8, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('JEDA', CANVAS_W / 2, 300);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Tekan Enter untuk lanjut', CANVAS_W / 2, 360);
  void world;
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6, 12, 8, 0.66)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const [a, b] = world.score;
  const winner = a === b ? -1 : a > b ? 0 : 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = winner === -1 ? '#ffffff' : TEAMS[winner].kit;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', CANVAS_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`GARUDA  ${a}  –  ${b}  SAMUDRA`, CANVAS_W / 2, 322);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(
    winner === -1 ? 'Hasil imbang — pertandingan yang seru!' : `${TEAMS[winner].fullName} memenangkan pertandingan!`,
    CANVAS_W / 2,
    372,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    `Tembakan ${world.stats.shots[0]} : ${world.stats.shots[1]}    •    Umpan ${world.stats.passes[0]} : ${world.stats.passes[1]}    •    Tekel ${world.stats.tackles[0]} : ${world.stats.tackles[1]}`,
    CANVAS_W / 2,
    420,
  );
  const blink = Math.sin(world.phaseT * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Tekan R untuk main lagi', CANVAS_W / 2, 480);
  }
}
