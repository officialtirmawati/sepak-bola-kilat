// shots.js — fixed scenes for the entry's screenshots, driven by the
// page's `?shot=` query: start (title screen), play (mid-match action),
// goal (celebration) and end (full-time). Each scene sets the world to a
// hand-placed, readable state and freezes it, so the screenshots the
// maker takes are real renders of the game's own code.
import { PITCH, TEAMS } from './config.js';
import { PHASE } from './world.js';

function setPlayer(world, teamId, index, x, y, facing) {
  const p = world.players.find((q) => q.team === teamId && q.index === index);
  if (!p) return null;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.facing = facing;
  p.stamina = 60 + index * 8;
  return p;
}

export function applyShot(world, shot) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const right = PITCH.x + PITCH.w;
  const left = PITCH.x;

  if (shot === 'start') {
    // Title screen over the idle pitch.
    world.phase = PHASE.MENU;
    world.phaseT = 1.2;
    world.score = [0, 0];
    world.elapsed = 0;
    world.ball.x = cx;
    world.ball.y = cy;
    world.ball.carrier = null;
    return;
  }

  if (shot === 'play') {
    // Mid-match: Garuda lead 1-0 at 34:12, their striker dribbles into the
    // box with a defender closing in and the keeper set.
    world.phase = PHASE.PLAY;
    world.phaseT = 0;
    world.elapsed = 45.6; // reads as 34:12 on the 90-minute clock
    world.score = [1, 0];
    world.banner = null;
    const fw = setPlayer(world, 0, 4, right - 250, cy - 30, -0.35);
    setPlayer(world, 0, 3, cx + 60, cy + 90, -0.2);
    setPlayer(world, 0, 2, cx - 120, cy - 130, 0.2);
    setPlayer(world, 0, 1, cx - 260, cy + 140, 0.1);
    setPlayer(world, 0, 0, left + 40, cy, 0);
    setPlayer(world, 1, 4, right - 380, cy + 40, Math.PI);
    setPlayer(world, 1, 3, right - 190, cy + 60, Math.PI + 0.4);
    setPlayer(world, 1, 2, right - 210, cy - 110, Math.PI - 0.3);
    setPlayer(world, 1, 1, cx + 180, cy - 150, Math.PI);
    setPlayer(world, 1, 0, right - 34, cy + 12, Math.PI);
    world.ball.carrier = fw;
    world.ball.x = fw.x + 17;
    world.ball.y = fw.y - 6;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.active = fw;
    world.crowdExcite = 0.75;
    return;
  }

  if (shot === 'goal') {
    // The moment after a goal: 2-1 at 67:30, GOOOL! banner, confetti,
    // crowd on its feet, scorer mobbed by teammates.
    world.phase = PHASE.GOAL;
    world.phaseT = 1.0;
    world.elapsed = 89.6; // reads as 67:12
    world.score = [2, 1];
    world.lastGoalTeam = 0;
    world.crowdExcite = 1;
    world.banner = { text: 'GOOOL!', sub: 'Garuda Merah mencetak gol — 2 : 1', t: 1.0, dur: 2.4, color: TEAMS[0].kit };
    const scorer = setPlayer(world, 0, 4, right - 120, cy - 20, Math.PI);
    setPlayer(world, 0, 3, right - 170, cy + 30, Math.PI);
    setPlayer(world, 0, 2, right - 200, cy - 70, Math.PI);
    setPlayer(world, 0, 1, cx + 100, cy + 120, 0);
    setPlayer(world, 0, 0, left + 40, cy, 0);
    setPlayer(world, 1, 0, right - 34, cy + 40, Math.PI);
    setPlayer(world, 1, 4, right - 300, cy + 90, Math.PI);
    setPlayer(world, 1, 3, cx + 220, cy - 90, Math.PI);
    setPlayer(world, 1, 2, cx + 60, cy + 150, Math.PI);
    setPlayer(world, 1, 1, cx - 140, cy - 120, Math.PI);
    world.ball.x = right - 60;
    world.ball.y = cy + 10;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.carrier = null;
    world.ball.lastTouch = scorer;
    world.active = scorer;
    // Confetti burst, fixed positions.
    world.confetti = [];
    const cols = ['#ffd166', TEAMS[0].kit, '#ffffff', '#ef476f'];
    for (let i = 0; i < 130; i++) {
      const a = (i / 130) * Math.PI * 2;
      const r = 40 + (i % 7) * 26;
      world.confetti.push({
        x: right - 160 + Math.cos(a) * r,
        y: cy - 60 + Math.sin(a) * r * 0.7,
        vx: 0,
        vy: 0,
        color: cols[i % 4],
        size: 5 + (i % 4),
        rot: a,
      });
    }
    return;
  }

  if (shot === 'end') {
    // Full-time: Garuda win 3-1, the final scoreboard and stats on screen.
    world.phase = PHASE.FULL;
    world.phaseT = 2.0;
    world.elapsed = 120;
    world.score = [3, 1];
    world.stats = { shots: [9, 6], passes: [24, 19], tackles: [11, 9] };
    world.banner = null;
    world.ball.x = cx;
    world.ball.y = cy;
    world.ball.carrier = null;
    world.crowdExcite = 0.6;
    return;
  }
}
