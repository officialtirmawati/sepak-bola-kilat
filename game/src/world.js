// world.js — the match itself: state machine, clock, score, stamina,
// tackles, kick-offs, goals, halftime and full-time. One World owns the
// ball, both teams, the crowd's excitement and every timed banner.
import {
  BALL_FRICTION,
  CANVAS_H,
  CANVAS_W,
  CROWD_COUNT,
  MATCH_SECONDS,
  HALF_SECONDS,
  PITCH,
  PLAYER_NUMBERS,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SHOT_MAX_SPEED,
  SHOT_MIN_SPEED,
  SPRINT_MULT,
  STAMINA_DRAIN,
  STAMINA_MAX,
  STAMINA_REGEN,
  TEAMS,
} from './config.js';
import { clamp, dist, mulberry32, range } from './random.js';
import { aiControl, bestPassTarget } from './ai.js';
import {
  clampPlayerToPitch,
  dribbleBall,
  goalMouthY,
  kickBall,
  makeBall,
  makePlayer,
  movePlayerToward,
  stepBall,
  tryPickup,
} from './physics.js';

export const PHASE = {
  MENU: 'menu',
  PAUSED: 'paused', // match frozen; Enter resumes without resetting
  KICKOFF: 'kickoff', // brief countdown before play resumes
  PLAY: 'play',
  GOAL: 'goal', // goal celebration freeze
  HALF: 'half', // halftime break
  FULL: 'full', // full-time
};

export class World {
  constructor(seed = 20261207) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.sounds = null; // set by main.js
    this.phase = PHASE.MENU;
    this.phaseT = 0; // seconds spent in this phase
    this.elapsed = 0; // match seconds played (0..120)
    this.score = [0, 0];
    this.kickoffTeam = 0;
    this.players = [];
    this.ball = makeBall();
    this.active = null; // the user-controlled player (team 0)
    this.charge = 0; // shot charge 0..1 while Space is held
    this.charging = false;
    this.banner = null; // { text, sub, t, dur, color }
    this.crowdExcite = 0.25;
    this.confetti = []; // { x, y, vx, vy, color, size, rot }
    this.goalScorer = null;
    this.lastGoalTeam = -1;
    this.shotFlash = 0; // screen shake / flash timer after a big shot
    this.crowd = this._makeCrowd();
    this.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
    this._buildTeams();
    this.onKick = (player, power) => {
      this.stats.shots[player.team] += power > 0.6 ? 1 : 0;
      if (this.sounds) this.sounds.kick(power);
      if (power > 0.75) this.shotFlash = 0.12;
    };
  }

  _makeCrowd() {
    const rng = mulberry32(this.seed ^ 0x9e3779b9);
    const crowd = [];
    for (let i = 0; i < CROWD_COUNT; i++) {
      // Ring around the pitch: top/bottom stands and side stands.
      const side = Math.floor(rng() * 4);
      let x;
      let y;
      if (side === 0) {
        x = range(rng, 30, CANVAS_W - 30);
        y = range(rng, 18, PITCH.y - 22);
      } else if (side === 1) {
        x = range(rng, 30, CANVAS_W - 30);
        y = range(rng, PITCH.y + PITCH.h + 22, CANVAS_H - 18);
      } else if (side === 2) {
        x = range(rng, 18, PITCH.x - 22);
        y = range(rng, 30, CANVAS_H - 30);
      } else {
        x = range(rng, PITCH.x + PITCH.w + 22, CANVAS_W - 18);
        y = range(rng, 30, CANVAS_H - 30);
      }
      const palette = ['#ffd166', '#ef476f', '#ffffff', '#8ecae6', '#ffb703', '#90be6d', '#f3722c'];
      crowd.push({
        x,
        y,
        baseY: y,
        color: palette[Math.floor(rng() * palette.length)],
        jumpPhase: rng() * Math.PI * 2,
        jumpSpeed: 2 + rng() * 3,
      });
    }
    return crowd;
  }

  _buildTeams() {
    this.players = [];
    for (const team of TEAMS) {
      team.formation.forEach(([role, fx, fy], i) => {
        const x = team.attackDir === 1
          ? PITCH.x + fx * (PITCH.w / 2) + (role === 'GK' ? 0 : fx * 40)
          : PITCH.x + PITCH.w - fx * (PITCH.w / 2) - (role === 'GK' ? 0 : fx * 40);
        const y = PITCH.y + fy * PITCH.h;
        const p = makePlayer(team.id, i, role, x, y);
        p.number = PLAYER_NUMBERS[i];
        p.homeX = fx; // formation fractions, used by the AI
        p.homeY = fy;
        this.players.push(p);
      });
    }
    this.active = this.players.find((p) => p.team === 0 && p.role === 'FW');
  }

  teamPlayers(teamId) {
    return this.players.filter((p) => p.team === teamId);
  }

  startMatch() {
    this.score = [0, 0];
    this.elapsed = 0;
    this.kickoffTeam = 0;
    this.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
    this.confetti = [];
    this.crowdExcite = 0.3;
    this._resetPositions();
    this._kickoff();
    if (this.sounds) this.sounds.whistle(1);
  }

  _resetPositions() {
    for (const p of this.players) {
      const team = TEAMS[p.team];
      const fx = p.homeX;
      const fy = p.homeY;
      p.x = team.attackDir === 1
        ? PITCH.x + fx * (PITCH.w / 2) + (p.role === 'GK' ? 0 : fx * 40)
        : PITCH.x + PITCH.w - fx * (PITCH.w / 2) - (p.role === 'GK' ? 0 : fx * 40);
      p.y = PITCH.y + fy * PITCH.h;
      p.vx = 0;
      p.vy = 0;
      p.stamina = STAMINA_MAX;
      p.stealTimer = 0;
      p.facing = team.attackDir === 1 ? 0 : Math.PI;
    }
    this.ball = makeBall();
    this.charge = 0;
    this.charging = false;
    this.active = this.players.find((p) => p.team === 0 && p.role === 'FW');
  }

  _kickoff() {
    this.phase = PHASE.KICKOFF;
    this.phaseT = 0;
    // The kicking-off team's forward starts on the ball.
    const fw = this.players.find((p) => p.team === this.kickoffTeam && p.role === 'FW');
    fw.x = PITCH.x + PITCH.w / 2 - (this.kickoffTeam === 0 ? 30 : -30);
    fw.y = PITCH.y + PITCH.h / 2;
    fw.facing = this.kickoffTeam === 0 ? 0 : Math.PI;
    this.ball.x = PITCH.x + PITCH.w / 2;
    this.ball.y = PITCH.y + PITCH.h / 2;
    this.ball.carrier = fw;
    this.ball.lastTouch = fw;
    if (this.kickoffTeam === 0) this.active = fw;
  }

  _showBanner(text, sub, dur, color = '#ffd166') {
    this.banner = { text, sub, t: 0, dur, color };
  }

  _celebrateGoal(teamId) {
    const team = TEAMS[teamId];
    this.lastGoalTeam = teamId;
    this.goalScorer = this.ball.lastTouch;
    this.score[teamId] += 1;
    this.phase = PHASE.GOAL;
    this.phaseT = 0;
    this.crowdExcite = 1;
    this._showBanner('GOOOL!', `${team.fullName} mencetak gol — ${this.score[0]} : ${this.score[1]}`, 2.4, team.kit);
    const rng = this.rng;
    for (let i = 0; i < 160; i++) {
      this.confetti.push({
        x: range(rng, PITCH.x, PITCH.x + PITCH.w),
        y: range(rng, PITCH.y - 40, PITCH.y + 60),
        vx: range(rng, -40, 40),
        vy: range(rng, 40, 160),
        color: ['#ffd166', team.kit, '#ffffff', '#ef476f'][Math.floor(rng() * 4)],
        size: range(rng, 4, 9),
        rot: range(rng, 0, Math.PI * 2),
      });
    }
    if (this.sounds) {
      this.sounds.whistle(1);
      this.sounds.cheer(2.2);
    }
  }

  _fullTime() {
    this.phase = PHASE.FULL;
    this.phaseT = 0;
    const [a, b] = this.score;
    const winner = a === b ? -1 : a > b ? 0 : 1;
    this._showBanner(
      'FULL-TIME',
      winner === -1 ? `Imbang ${a} : ${b} — pertandingan seru!` : `${TEAMS[winner].fullName} MENANG ${a} : ${b}`,
      9999,
      winner === -1 ? '#ffffff' : TEAMS[winner].kit,
    );
    if (this.sounds) this.sounds.whistle(3);
  }

  _halftime() {
    this.phase = PHASE.HALF;
    this.phaseT = 0;
    this.kickoffTeam = 1;
    this._showBanner('BABAK KEDUA', 'Samudra Biru memulai babak kedua', 2.6, '#8ecae6');
    if (this.sounds) this.sounds.whistle(2);
  }

  // Clock shown on the scoreboard: 120 real seconds read as 90 minutes.
  clockText() {
    const mins = Math.floor((this.elapsed / MATCH_SECONDS) * 90);
    const secs = Math.floor((((this.elapsed / MATCH_SECONDS) * 90) % 1) * 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  halfText() {
    return this.elapsed < HALF_SECONDS ? 'BABAK 1' : 'BABAK 2';
  }

  // ---- user actions ----
  _userShoot() {
    const p = this.active;
    if (!p || this.ball.carrier !== p) return;
    const target = { x: p.team === 0 ? PITCH.x + PITCH.w : PITCH.x, y: PITCH.y + PITCH.h / 2 };
    const power = 0.25 + 0.75 * this.charge;
    const staminaFactor = 0.75 + 0.25 * (p.stamina / STAMINA_MAX);
    const speed = (SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * power) * staminaFactor;
    const aimY = target.y + (this.rng() - 0.5) * 110 * (1 - power * 0.5);
    kickBall(this.ball, p, target.x, aimY, speed, 70 + 170 * power);
    this.onKick(p, power);
    this.charge = 0;
    this.charging = false;
  }

  _userPass(tx, ty) {
    const p = this.active;
    if (!p || this.ball.carrier !== p) return;
    // Click inside the opponent's goal mouth = shoot at that spot instead.
    const mouth = goalMouthY();
    const goalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    if (Math.abs(tx - goalX) < 60 && ty > mouth.top && ty < mouth.bottom) {
      kickBall(this.ball, p, tx, ty, 760, 120);
      this.onKick(p, 0.8);
      return;
    }
    // Otherwise pass toward the click, leading the nearest teammate there.
    const mates = this.teamPlayers(p.team).filter((m) => m !== p);
    let best = null;
    let bestD = 1e9;
    for (const m of mates) {
      const d = dist(m.x, m.y, tx, ty);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best && bestD < 260) {
      kickBall(this.ball, p, best.x + best.vx * 0.3, best.y + best.vy * 0.3, 500, 0);
    } else {
      kickBall(this.ball, p, tx, ty, 470, 0);
    }
    this.stats.passes[p.team] += 1;
    if (this.sounds) this.sounds.kick(0.4);
  }

  _userPassKey() {
    const p = this.active;
    if (!p || this.ball.carrier !== p) return;
    const mates = this.teamPlayers(p.team);
    const target = { x: p.team === 0 ? PITCH.x + PITCH.w : PITCH.x, y: PITCH.y + PITCH.h / 2 };
    const mate = bestPassTarget(p, mates, target, this.rng);
    if (mate) {
      kickBall(this.ball, p, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3, 500, 0);
      this.stats.passes[p.team] += 1;
      if (this.sounds) this.sounds.kick(0.4);
    }
  }

  _autoSwitchControl() {
    // Control follows the ball: the closest Garuda outfielder to it.
    if (this.ball.carrier && this.ball.carrier.team === 0) {
      this.active = this.ball.carrier;
      return;
    }
    const mine = this.teamPlayers(0).filter((p) => p.role !== 'GK');
    let best = this.active;
    let bestD = 1e9;
    for (const p of mine) {
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) this.active = best;
  }

  // ---- main update ----
  update(dt, input) {
    this.phaseT += dt;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    this.crowdExcite = Math.max(0.2, this.crowdExcite - dt * 0.12);
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 60 * dt;
      c.rot += dt * 3;
    }
    this.confetti = this.confetti.filter((c) => c.y < CANVAS_H + 20);
    if (this.shotFlash > 0) this.shotFlash -= dt;

    // Crowd jumps in place (render reads jumpPhase + excite).
    for (const c of this.crowd) c.jumpPhase += dt * c.jumpSpeed * (0.5 + this.crowdExcite);

    switch (this.phase) {
      case PHASE.PAUSED: {
        if (input.pressed('enter') || input.mouse.clicked) {
          input.consumeClick();
          this.banner = null;
          this.phase = PHASE.PLAY;
          this.phaseT = 0;
        }
        break;
      }
      case PHASE.MENU: {
        // Idle attract mode: players drift in formation, ball rests centre.
        for (const p of this.players) {
          const team = TEAMS[p.team];
          const tx = team.attackDir === 1
            ? PITCH.x + p.homeX * (PITCH.w / 2)
            : PITCH.x + PITCH.w - p.homeX * (PITCH.w / 2);
          const ty = PITCH.y + p.homeY * PITCH.h + Math.sin(this.phaseT * 0.8 + p.index) * 6;
          movePlayerToward(p, tx, ty, PLAYER_SPEED * 0.3, dt);
        }
        if (input.pressed('enter') || input.mouse.clicked) {
          input.consumeClick();
          if (this.sounds) this.sounds.unlock();
          this.startMatch();
        }
        break;
      }
      case PHASE.KICKOFF: {
        if (this.phaseT > 1.1) {
          this.phase = PHASE.PLAY;
          this.phaseT = 0;
        }
        break;
      }
      case PHASE.GOAL: {
        // Players celebrate / trudge back; then reset for kickoff.
        for (const p of this.players) {
          if (p.team === this.lastGoalTeam) {
            const tx = this.ball.x + Math.cos(p.index * 1.3) * 60;
            const ty = this.ball.y + Math.sin(p.index * 1.3) * 60;
            movePlayerToward(p, tx, ty, PLAYER_SPEED * 0.7, dt);
          }
        }
        if (this.phaseT > 2.4) {
          this.kickoffTeam = this.lastGoalTeam === 0 ? 1 : 0;
          this._resetPositions();
          this._kickoff();
        }
        break;
      }
      case PHASE.HALF: {
        if (this.phaseT > 2.6) {
          this._resetPositions();
          this._kickoff();
        }
        break;
      }
      case PHASE.FULL: {
        if (input.pressed('r')) this.startMatch();
        break;
      }
      case PHASE.PLAY: {
        this.elapsed += dt;
        // Halftime / full-time.
        if (this.elapsed >= MATCH_SECONDS) {
          this._fullTime();
          break;
        }
        if (this.elapsed >= HALF_SECONDS && this.elapsed - dt < HALF_SECONDS) {
          this._halftime();
          break;
        }

        // Pause / restart.
        if (input.pressed('p') || input.pressed('escape')) {
          this.phase = PHASE.PAUSED;
          this.phaseT = 0;
          this._showBanner('JEDA', 'Tekan Enter untuk lanjut', 9999, '#ffffff');
          break;
        }
        if (input.pressed('r')) {
          this.startMatch();
          break;
        }

        this._updatePlay(dt, input);
        break;
      }
      default:
        break;
    }
    input.endFrame();
  }

  _updatePlay(dt, input) {
    const ball = this.ball;

    // --- User-controlled player ---
    const me = this.active;
    const mv = input.moveVector();
    const wantSprint = (input.down('shift') || input.down('shiftleft') || input.down('shiftright')) && (mv.x !== 0 || mv.y !== 0);
    if (me) {
      const tired = me.stamina < 20;
      const sprinting = wantSprint && !tired && me.stamina > 0;
      const speed = PLAYER_SPEED * (sprinting ? SPRINT_MULT : 1) * (tired ? 0.85 : 1);
      if (mv.x !== 0 || mv.y !== 0) {
        me.x += mv.x * speed * dt;
        me.y += mv.y * speed * dt;
        me.facing = Math.atan2(mv.y, mv.x);
        me.vx = mv.x * speed;
        me.vy = mv.y * speed;
        me.speed = speed;
      } else {
        me.vx = 0;
        me.vy = 0;
        me.speed = 0;
      }
      me.sprinting = sprinting;
      me.stamina = clamp(me.stamina + (sprinting ? -STAMINA_DRAIN : STAMINA_REGEN) * dt, 0, STAMINA_MAX);
      clampPlayerToPitch(me);
    }

    // --- User actions: shoot (hold Space to charge), pass, click ---
    if (input.down(' ') || input.down('k')) {
      if (ball.carrier === me && !this.charging) {
        this.charging = true;
        this.charge = 0;
      }
      if (this.charging) this.charge = clamp(this.charge + dt / 0.8, 0, 1);
    } else if (this.charging) {
      this._userShoot();
    }
    if (input.pressed('x') || input.pressed('j')) this._userPassKey();
    if (input.mouse.clicked) {
      const { clickX, clickY } = input.mouse;
      input.consumeClick();
      // Click a teammate to take control of them.
      let clickedMate = null;
      for (const p of this.teamPlayers(0)) {
        if (dist(p.x, p.y, clickX, clickY) < PLAYER_RADIUS + 12) clickedMate = p;
      }
      if (clickedMate && clickedMate !== me) {
        this.active = clickedMate;
        if (this.sounds) this.sounds.click();
      } else if (ball.carrier === me) {
        this._userPass(clickX, clickY);
      }
    }

    // --- AI for everyone else ---
    for (const p of this.players) {
      if (p === me) continue;
      aiControl(p, this, dt);
    }

    // --- Ball ---
    if (ball.carrier) {
      dribbleBall(ball);
      // Tackles: an opponent pressing the carrier long enough wins the ball.
      const carrier = ball.carrier;
      for (const foe of this.players.filter((q) => q.team !== carrier.team)) {
        const d = dist(foe.x, foe.y, carrier.x, carrier.y);
        if (d < PLAYER_RADIUS + 14) {
          foe.stealTimer += dt;
          if (foe.stealTimer > 0.45) {
            foe.stealTimer = 0;
            this.stats.tackles[foe.team] += 1;
            const dir = Math.atan2(carrier.y - foe.y, carrier.x - foe.x) + (this.rng() - 0.5);
            kickBall(ball, foe, foe.x + Math.cos(dir) * 60, foe.y + Math.sin(dir) * 60, 260, 0);
            ball.carrier = foe;
            if (foe.team === 0) this.active = foe;
            break;
          }
        } else {
          foe.stealTimer = Math.max(0, foe.stealTimer - dt * 2);
        }
      }
    } else {
      const goal = stepBall(ball, dt);
      if (goal === 'goal-right') this._celebrateGoal(0);
      else if (goal === 'goal-left') this._celebrateGoal(1);
      else tryPickup(ball, this.players);
    }

    // Crowd reacts to danger: ball near either goal lifts excitement.
    const goalL = { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
    const goalR = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
    const nearGoal = Math.min(dist(ball.x, ball.y, goalL.x, goalL.y), dist(ball.x, ball.y, goalR.x, goalR.y));
    if (nearGoal < 220) this.crowdExcite = Math.min(1, this.crowdExcite + dt * 0.9);
    if (Math.hypot(ball.vx, ball.vy) > 600) this.crowdExcite = Math.min(1, this.crowdExcite + dt * 0.5);

    // Keep control on the right player as play moves.
    if (!this.charging) this._autoSwitchControl();
  }
}
