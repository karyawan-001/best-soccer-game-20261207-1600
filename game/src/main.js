// main.js: the boot and the game loop. It builds the canvas, wires the
// match, the renderer and the sound bank together, reads the ?shot=
// scene hook the screenshots use, and exposes a small debug handle so a
// play-test driver can drive the game and read its state.

import { CANVAS_H, CANVAS_W } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './match.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const input = new Input(canvas);
const sounds = new SoundBank();
const match = new Match(sounds);
const renderer = new Renderer();

// First gesture wakes the audio context; browsers demand a user gesture
// before any sound, so the title screen is the natural place for it.
window.addEventListener('pointerdown', () => sounds.ensure(), { once: true });
window.addEventListener('keydown', () => sounds.ensure(), { once: true });

// Screenshot scenes: ?shot=kickoff, attack, goal or fulltime stages one
// frozen moment of a match — kickoff shape, a striker bearing down on
// goal, a goal celebration, or the full-time whistle — so the screenshots
// show the game at its most complete. Without the parameter the game
// opens on its title screen, as a player would meet it.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  match.setupShotScene(shot);
  if (shot === 'goal') {
    // The staged goal starts mid-celebration: confetti already in the air
    // over the goal that was scored on.
    const goalX = match.lastScorer === 0 ? CANVAS_W - 160 : 160;
    renderer.burst(goalX, 300, 180);
  }
}

// The loop: fixed steps, clamped, so a slow frame never teleports the
// ball and a fast machine never plays the match at double speed.
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const time = now / 1000;

  const wasGoal = match.phase === 'goal';
  match.update(dt, input);
  if (match.phase === 'goal' && !wasGoal) {
    // The moment a goal lands, the crowd erupts in confetti over the goal
    // that was scored on.
    const goalX = match.lastScorer === 0 ? CANVAS_W - 160 : 160;
    renderer.burst(goalX, 300, 180);
  }

  renderer.draw(ctx, match, input, time);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// A debug handle for play-testing: drive the game from a script, read
// its state, force a phase — never used by the game itself.
window.__neonKickoff = {
  match,
  input,
  sounds,
  state: () => match.snapshot(),
  start: () => match.startMatch(),
  scene: (name) => match.setupShotScene(name),
  phase: () => match.phase,
};
