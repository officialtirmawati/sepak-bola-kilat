// config.js — every tunable number of Sepak Bola Kilat in one place.
// Canvas is 1280x720. The pitch sits inside a ring of crowd stands.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Pitch rectangle (the green). Goals sit on its left and right edges.
export const PITCH = { x: 96, y: 92, w: 1088, h: 536 };
export const GOAL_MOUTH = 150; // height of the goal opening, centred
export const GOAL_DEPTH = 34;

// Match length: 120 real seconds shown as a 90-minute clock.
export const MATCH_SECONDS = 120;
export const HALF_SECONDS = 60;

// Physics
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const PLAYER_SPEED = 235; // px/s walk
export const SPRINT_MULT = 1.45;
export const BALL_FRICTION = 0.4; // per second, exponential decay
export const PASS_SPEED = 470;
export const SHOT_MIN_SPEED = 520;
export const SHOT_MAX_SPEED = 980;
export const DRIBBLE_OFFSET = 17; // ball sits this far ahead of its carrier

// Stamina: sprint drains, rest refills. Tired legs run slower and shoot weaker.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 26; // per second of sprinting
export const STAMINA_REGEN = 15; // per second while not sprinting

// Teams — original names, kits and home towns. No commercial club is copied.
export const TEAMS = [
  {
    id: 0,
    name: 'GARUDA',
    fullName: 'Garuda Merah',
    town: 'Jakarta',
    kit: '#e63946',
    kitDark: '#9d1c26',
    trim: '#ffd166',
    attackDir: 1, // attacks the right-hand goal
    formation: [
      // [role, x fraction of own half, y fraction of pitch height]
      ['GK', 0.04, 0.5],
      ['DF', 0.24, 0.22],
      ['DF', 0.24, 0.78],
      ['MF', 0.48, 0.5],
      ['FW', 0.72, 0.5],
    ],
  },
  {
    id: 1,
    name: 'SAMUDRA',
    fullName: 'Samudra Biru',
    town: 'Surabaya',
    kit: '#2a6fdb',
    kitDark: '#17457f',
    trim: '#ffffff',
    attackDir: -1, // attacks the left-hand goal
    formation: [
      ['GK', 0.04, 0.5],
      ['DF', 0.24, 0.22],
      ['DF', 0.24, 0.78],
      ['MF', 0.48, 0.5],
      ['FW', 0.72, 0.5],
    ],
  },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];
export const PLAYER_NAMES = [
  ['Raka', 'Bima', 'Dimas', 'Fajar', 'Agus'],
  ['Putra', 'Yoga', 'Rizky', 'Eko', 'Dedi'],
];

// Crowd: seeded dots in the stands around the pitch.
export const CROWD_COUNT = 900;

// Colours used by the renderer.
export const COLORS = {
  stand: '#1d2b1f',
  standLine: '#2c4030',
  grassA: '#3da33d',
  grassB: '#379637',
  line: 'rgba(255,255,255,0.92)',
  hud: 'rgba(10, 18, 12, 0.82)',
  banner: 'rgba(10, 18, 12, 0.78)',
};
