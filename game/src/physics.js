// physics.js — ball and player movement, wall and post bounces, tackles.
// The ball is arcade-style: it bounces off the touchlines so play never
// stops, but the two goal mouths are open. A shot that crosses the line
// inside the mouth is a goal; anywhere else it bounces back.
import { BALL_FRICTION, BALL_RADIUS, GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_RADIUS } from './config.js';
import { clamp } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    lift: 0, // visual height of a rising shot (0 = on the grass)
    liftV: 0,
    carrier: null, // player object currently dribbling the ball
    lastTouch: null,
    trail: [], // recent positions, for the motion streak
  };
}

export function makePlayer(teamId, index, role, x, y) {
  return {
    team: teamId,
    index,
    role,
    number: 0,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: teamId === 0 ? 0 : Math.PI, // radians; 0 = facing right
    speed: 0,
    stamina: 100,
    sprinting: false,
    homeX: x,
    homeY: y,
    stealTimer: 0, // how long this player has been pressing the carrier
  };
}

export function goalMouthY() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL_MOUTH / 2, bottom: cy + GOAL_MOUTH / 2 };
}

// Move a player toward (tx, ty) at `speed`, storing velocity and facing.
export function movePlayerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    p.vx = 0;
    p.vy = 0;
    p.speed = 0;
    return;
  }
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.speed = speed;
  p.facing = Math.atan2(dy, dx);
}

// Keep a player inside the pitch (goalkeepers may step into the goal mouth).
export function clampPlayerToPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.w - PLAYER_RADIUS);
  p.y = clamp(p.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.h - PLAYER_RADIUS);
}

// One physics step for a free ball. Returns 'goal-left' | 'goal-right' | null.
export function stepBall(ball, dt) {
  if (ball.carrier) return null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const decay = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Lift (a rising shot): gravity pulls it back to the grass.
  if (ball.lift > 0 || ball.liftV !== 0) {
    ball.lift += ball.liftV * dt;
    ball.liftV -= 260 * dt;
    if (ball.lift <= 0) {
      ball.lift = 0;
      ball.liftV = 0;
    }
  }
  // Trail for the motion streak.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();

  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top + 2 && ball.y < mouth.bottom - 2;

  // Goal posts: small circles at the mouth corners that bounce the ball.
  for (const postY of [mouth.top, mouth.bottom]) {
    for (const postX of [PITCH.x, PITCH.x + PITCH.w]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const d = Math.hypot(dx, dy);
      const min = BALL_RADIUS + 4;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = postX + nx * min;
        ball.y = postY + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.82;
          ball.vy *= 0.82;
        }
      }
    }
  }

  // Left / right walls: open inside the mouth (a goal), bouncy elsewhere.
  if (ball.x - BALL_RADIUS < PITCH.x) {
    if (inMouth && ball.vx < 0) {
      if (ball.x < PITCH.x - GOAL_DEPTH) return 'goal-left';
    } else {
      ball.x = PITCH.x + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.62;
    }
  }
  if (ball.x + BALL_RADIUS > PITCH.x + PITCH.w) {
    if (inMouth && ball.vx > 0) {
      if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) return 'goal-right';
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.62;
    }
  }
  // Top / bottom touchlines always bounce.
  if (ball.y - BALL_RADIUS < PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y + BALL_RADIUS > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
  return null;
}

// Loose ball pickup: the nearest player within reach takes possession.
export function tryPickup(ball, players) {
  if (ball.carrier) return null;
  if (Math.hypot(ball.vx, ball.vy) > 620) return null; // too hot to control
  let best = null;
  let bestD = 26;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    ball.carrier = best;
    ball.vx = 0;
    ball.vy = 0;
    ball.lift = 0;
    ball.liftV = 0;
    ball.lastTouch = best;
  }
  return best;
}

// Keep a dribbled ball glued just ahead of its carrier.
export function dribbleBall(ball) {
  const c = ball.carrier;
  if (!c) return;
  ball.x = c.x + Math.cos(c.facing) * 17;
  ball.y = c.y + Math.sin(c.facing) * 17;
  ball.vx = c.vx;
  ball.vy = c.vy;
}

// Kick the ball from `from` toward (tx, ty) with speed and optional lift.
export function kickBall(ball, from, tx, ty, speed, lift = 0) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.carrier = null;
  ball.x = from.x + (dx / d) * 18;
  ball.y = from.y + (dy / d) * 18;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.lift = 0;
  ball.liftV = lift;
  ball.lastTouch = from;
  ball.trail.length = 0;
}
