// main.js — bootstrap and game loop for Sepak Bola Kilat.
// Creates the world, wires keyboard + mouse, runs requestAnimationFrame
// at a fixed timestep, and renders every frame. With `?shot=start|play|
// goal|end` the page freezes on a screenshot scene instead of playing.
import { CANVAS_H, CANVAS_W } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { World } from './world.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261207;
const shot = params.get('shot');

const sounds = new SoundBank();
const world = new World(seed);
world.sounds = sounds;
const input = new Input(canvas);

if (shot) {
  // Screenshot mode: set the scene and render it frozen.
  applyShot(world, shot);
  render(ctx, world);
  document.title = `Sepak Bola Kilat — ${shot}`;
} else {
  // Play mode: fixed-timestep loop, 60 updates a second.
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      if (input.pressed('m')) sounds.setMuted(!sounds.muted);
      world.update(STEP, input);
      acc -= STEP;
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// First interaction unlocks audio (browsers require a gesture).
window.addEventListener('pointerdown', () => sounds.unlock(), { once: true });
window.addEventListener('keydown', () => sounds.unlock(), { once: true });
