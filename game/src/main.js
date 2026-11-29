// Tumbleworks — the entry point: wires the world, the renderer, the input
// and the interface together, runs the frame loop, and owns the undo stack.
// The game starts paused on nothing: a fresh bridge challenge, the orb
// waiting on the left plateau, the beam tool in hand.

import { createWorld, updateWorld, setChallenge, say, spawnOrb } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';
import { drawWorld } from './render.js';
import { snapshotWorld, restoreWorld, clearBuild } from './parts.js';
import { stageShot, tickShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = createWorld();
const audio = createAudio();
const undoStack = [];
let lastTime = performance.now();

function pushUndo() {
  undoStack.push(snapshotWorld(world));
  if (undoStack.length > 24) undoStack.shift();
}

const hooks = {
  audio,
  setTool(name) {
    input.tool = name;
    ui.setTool(name);
    audio.click();
  },
  setChallenge(name) {
    pushUndo();
    setChallenge(world, name);
    ui.setChallenge(name);
    ui.refresh();
  },
  togglePlay() {
    world.running = !world.running;
    ui.refresh();
  },
  quake() {
    world.engine.quakeTime = 1.2;
    audio.thud(1);
    say(world, '🌋 Quake! Did your build hold?', 3);
  },
  toggleDrive() {
    world.drive = !world.drive;
    if (!world.drive) world.driveDir = 0;
    ui.refresh();
  },
  undo() {
    const prev = undoStack.pop();
    if (prev) {
      restoreWorld(world, prev);
      spawnOrb(world);
      ui.refresh();
    }
  },
  clear() {
    pushUndo();
    clearBuild(world);
    spawnOrb(world);
    say(world, 'Cleared. Build something new!', 3);
    ui.refresh();
  },
  beforePlace() {
    // Snapshot BEFORE the change, so undo restores the world as it was.
    pushUndo();
  },
  afterPlace(kind) {
    if (kind === 'beam' || kind === 'rope' || kind === 'spring') audio.place();
    else audio.click();
    ui.refresh();
  },
};

const input = createInput(canvas, world, hooks);
const ui = createUI(world, hooks);

// Screenshot mode: ?shot=1..4 stages a demo scene with the game's own
// builders, so the photo is a real render of the game playing itself.
const shotParam = Number(new URLSearchParams(location.search).get('shot') ?? 0);
if (shotParam >= 1 && shotParam <= 4) {
  stageShot(world, input, shotParam);
  ui.setChallenge(world.challenge);
  ui.setTool(input.tool);
  ui.refresh();
} else {
  say(world, 'Welcome to Tumbleworks! Bridge the gap — drag beams from joint to joint.', 6);
}

// Debug handle for play-testing: ?debug=1 exposes the world so a test
// driver can sample the simulation without touching the game itself.
if (new URLSearchParams(location.search).has('debug')) {
  window.__tumbleworks = { world, input };
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  tickShot(world);
  updateWorld(world, dt, audio);
  drawWorld(ctx, world, input);
  ui.refresh();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
