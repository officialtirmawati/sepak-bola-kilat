// ai.js — the brains of every player the user is not controlling.
// Teammates hold a formation that slides toward the ball, make forward runs
// and call for the ball; opponents press the carrier, mark, and shoot when
// close; goalkeepers guard their line and dive at danger.
import { GOAL_MOUTH, PITCH, PLAYER_SPEED, SPRINT_MULT } from './config.js';
import { clamp, dist } from './random.js';
import { clampPlayerToPitch, kickBall, movePlayerToward } from './physics.js';

function goalCentre(team) {
  // The goal this team attacks: team 0 attacks right, team 1 attacks left.
  const x = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

function ownGoalCentre(team) {
  const x = team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

// Where a formation slot sits on the pitch for `team` right now: the slot
// slides toward the ball so the shape stays compact.
function formationSpot(p, ball, rng) {
  const team = p.team;
  const dir = team === 0 ? 1 : -1;
  // Slot x in "own half" coordinates: 0 = own goal line, 1 = halfway line.
  const ownGoalX = team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const halfX = PITCH.x + PITCH.w / 2;
  const frac = p.homeX; // stored 0..1 at setup
  let x = ownGoalX + dir * frac * (PITCH.w / 2);
  // Slide the whole shape toward the ball, more for midfielders.
  const slide = p.role === 'MF' ? 0.22 : p.role === 'FW' ? 0.16 : 0.08;
  x += (ball.x - halfX) * slide * dir * 0.4;
  const y = PITCH.y + p.homeY * PITCH.h + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.12;
  return { x: clamp(x, PITCH.x + 16, PITCH.x + PITCH.w - 16), y: clamp(y, PITCH.y + 16, PITCH.y + PITCH.h - 16) };
}

// Decide one AI player's movement and (if it has the ball) its actions.
// `world` carries the shared state the AI reads: ball, players, rng, time.
export function aiControl(p, world, dt) {
  const { ball, players, rng } = world;
  const myTeam = players.filter((q) => q.team === p.team);
  const foes = players.filter((q) => q.team !== p.team);
  const carrier = ball.carrier;
  const iHaveBall = carrier === p;
  const weHaveBall = carrier && carrier.team === p.team;
  const foeHasBall = carrier && carrier.team !== p.team;

  // ---- Goalkeeper: guard the line, dive when the ball threatens. ----
  if (p.role === 'GK') {
    const goal = ownGoalCentre(p.team);
    const danger = dist(ball.x, ball.y, goal.x, goal.y);
    const ballComing = ball.carrier
      ? dist(ball.x, ball.y, goal.x, goal.y) < 260
      : Math.hypot(ball.vx, ball.vy) > 200 && danger < 320;
    let tx = goal.x + (p.team === 0 ? 26 : -26);
    let ty = clamp(ball.y, PITCH.y + PITCH.h / 2 - GOAL_MOUTH / 2 + 10, PITCH.y + PITCH.h / 2 + GOAL_MOUTH / 2 - 10);
    let speed = PLAYER_SPEED * 0.75;
    if (ballComing) {
      // Dive: sprint at the ball.
      tx = ball.x;
      ty = ball.y;
      speed = PLAYER_SPEED * SPRINT_MULT;
    } else {
      // Shuffle along the line tracking the ball.
      tx = goal.x + (p.team === 0 ? 26 : -26);
      ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35;
    }
    movePlayerToward(p, tx, ty, speed, dt);
    clampPlayerToPitch(p);
    return;
  }

  // ---- With the ball: dribble upfield, pass if pressed, shoot if close. ----
  if (iHaveBall) {
    const target = goalCentre(p.team);
    const dGoal = dist(p.x, p.y, target.x, target.y);
    const nearestFoe = foes.reduce((best, q) => {
      const d = dist(p.x, p.y, q.x, q.y);
      return d < best.d ? { q, d } : best;
    }, { q: null, d: 1e9 });
    const pressed = nearestFoe.d < 55;

    // Shoot when in range and roughly lined up — but not instantly: the
    // chance each second keeps defenders in the play.
    if (dGoal < 280 && Math.abs(p.y - target.y) < 180 && rng() < dt * 1.5) {
      const aimY = target.y + (rng() - 0.5) * 90;
      const power = clamp(1 - dGoal / 420, 0.45, 1);
      kickBall(ball, p, target.x, aimY, 560 + 380 * power, 90 + 140 * power);
      world.onKick(p, power);
      return;
    }
    // Pass when pressed, or sometimes to keep the move flowing.
    if (pressed || (dGoal < 520 && rng() < dt * 0.5)) {
      const mate = bestPassTarget(p, myTeam, target, rng);
      if (mate) {
        const lead = 0.35;
        kickBall(ball, p, mate.x + mate.vx * lead, mate.y + mate.vy * lead, 500, 0);
        world.onKick(p, 0.4);
        return;
      }
    }
    // Dribble: upfield, steering around the nearest defender.
    let tx = target.x;
    let ty = target.y + (rng() - 0.5) * 40;
    if (nearestFoe.q && nearestFoe.d < 90) {
      const away = Math.atan2(p.y - nearestFoe.q.y, p.x - nearestFoe.q.x);
      tx = p.x + Math.cos(away) * 90 + (target.x - p.x) * 0.4;
      ty = p.y + Math.sin(away) * 90;
    }
    movePlayerToward(p, tx, ty, PLAYER_SPEED * 0.92, dt);
    clampPlayerToPitch(p);
    return;
  }

  // ---- Our team has the ball: support — hold shape, make a forward run. ----
  if (weHaveBall) {
    const spot = formationSpot(p, ball, rng);
    // The nearest outfield teammate to the ball pushes up as a passing option.
    const isRunner =
      p.role !== 'GK' &&
      myTeam.filter((q) => q.role !== 'GK').reduce((best, q) => (dist(q.x, q.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? q : best), p) === p;
    if (isRunner) {
      const target = goalCentre(p.team);
      const tx = clamp(p.x + (target.x - p.x) * 0.35, PITCH.x + 20, PITCH.x + PITCH.w - 20);
      const ty = clamp(p.y + (target.y - p.y) * 0.2, PITCH.y + 20, PITCH.y + PITCH.h - 20);
      movePlayerToward(p, tx, ty, PLAYER_SPEED * 0.9, dt);
    } else {
      movePlayerToward(p, spot.x, spot.y, PLAYER_SPEED * 0.8, dt);
    }
    clampPlayerToPitch(p);
    return;
  }

  // ---- Opponent has the ball: press, mark, or hold the line. ----
  if (foeHasBall) {
    const carrierD = dist(p.x, p.y, carrier.x, carrier.y);
    const pressers = foesPressOrder(myTeam, carrier);
    if (pressers[0] === p || pressers[1] === p) {
      // The two closest outfielders hunt the carrier.
      movePlayerToward(p, carrier.x, carrier.y, PLAYER_SPEED * SPRINT_MULT * 0.92, dt);
    } else {
      // Everyone else drops to a goal-side spot between ball and own goal.
      const goal = ownGoalCentre(p.team);
      const gx = goal.x + (ball.x - goal.x) * 0.35;
      const gy = goal.y + (ball.y - goal.y) * 0.35;
      const spot = formationSpot(p, ball, rng);
      movePlayerToward(p, (gx + spot.x) / 2, (gy + spot.y) / 2, PLAYER_SPEED * 0.85, dt);
    }
    clampPlayerToPitch(p);
    return;
  }

  // ---- Loose ball: the closest player on each side chases it. ----
  const chasers = players
    .filter((q) => q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  if (chasers[0] === p || chasers[1] === p) {
    const lead = 0.25;
    movePlayerToward(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, PLAYER_SPEED * SPRINT_MULT * 0.95, dt);
  } else {
    const spot = formationSpot(p, ball, rng);
    movePlayerToward(p, spot.x, spot.y, PLAYER_SPEED * 0.8, dt);
  }
  clampPlayerToPitch(p);
}

// The two closest outfielders to the carrier, in order.
function foesPressOrder(myTeam, carrier) {
  return myTeam
    .filter((q) => q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
}

// Best pass: the teammate most upfield and most open, preferring the
// direction the passer faces.
export function bestPassTarget(passer, myTeam, goalTarget, rng) {
  let best = null;
  let bestScore = -1e9;
  for (const mate of myTeam) {
    if (mate === passer) continue;
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    if (d < 30 || d > 520) continue;
    const upfield = (mate.x - passer.x) * (goalTarget.x > passer.x ? 1 : -1);
    const facing = Math.cos(Math.atan2(mate.y - passer.y, mate.x - passer.x) - passer.facing);
    const score = upfield * 0.9 + d * 0.25 + facing * 60 + rng() * 25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
