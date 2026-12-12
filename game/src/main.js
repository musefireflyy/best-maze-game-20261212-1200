// Boot and the game loop: wire input intents to the world, drain world
// events into sound, and draw every frame. The whole game is static
// files — open game/index.html in a desktop browser and it plays offline.

import { createWorld, updateWorld, steer, clickWalk, dropChalk, compassPing, confirm, togglePause, restartLevel, say } from './world.js';
import { render, cellAtPoint, buttonAt } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261212;
const shot = params.get('shot');

const world = createWorld(seed);
if (shot) stageShot(world, shot);
window.__world = world;

const input = createInput(canvas, {
  onSteer(dir) { ensureAudio(); steer(world, dir); },
  onChalk() { ensureAudio(); dropChalk(world); },
  onPing() { ensureAudio(); compassPing(world); },
  onConfirm() { ensureAudio(); confirm(world); },
  onPause() { togglePause(world); },
  onRestart() { ensureAudio(); restartLevel(world); },
  onMute() {
    ensureAudio();
    say(world, toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
  },
  onClick(point) {
    ensureAudio();
    const button = buttonAt(world, point);
    if (button) {
      if (button.id === 'confirm') confirm(world);
      else if (button.id === 'ping') compassPing(world);
      else if (button.id === 'chalk') dropChalk(world);
      else if (button.id === 'pause') togglePause(world);
      return;
    }
    if (world.screen === 'title' || world.screen === 'clear' || world.screen === 'win' || world.screen === 'lose') return;
    const cell = cellAtPoint(world, point);
    if (cell) clickWalk(world, cell);
  },
});

let last = performance.now();
let frames = 0;
let lastStatus = '';

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Screenshot scenes hold their pose so the render is the staged state.
  if (!shot) updateWorld(world, dt, input);
  else world.time += dt;

  for (const event of world.events.splice(0)) {
    if (sfx[event]) sfx[event]();
  }
  if (world.message && world.message !== lastStatus) {
    lastStatus = world.message;
    status.textContent = world.message;
  }
  render(ctx, world, input.pointer);
  frames++;
  if (frames === 12) window.__shotReady = true;
  requestAnimationFrame(frame);
}

render(ctx, world, null);
requestAnimationFrame(frame);
