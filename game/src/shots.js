// Tumbleworks — screenshot staging: the four demo scenes the maker photographs.
// Every scene is built with the same part builders the player uses
// (placeBeam, placeWheel, placeBall), so each screenshot is a real render of
// the game's own code, just staged through its public API instead of a mouse.

import { placeBeam, placeBall, placeWheel, placeRope, placeAnchor, clearBuild } from './parts.js';
import { spawnOrb } from './world.js';

function beam(w, x1, y1, x2, y2) { placeBeam(w, x1, y1, x2, y2); }

function trussBridge(w, y) {
  // A deck across the chasm with triangular bracing underneath — the shape
  // the bridge challenge rewards, and the one that reads best in a shot.
  // Every member stays under the 340px beam limit, in short segments.
  beam(w, 440, y, 640, y);
  beam(w, 640, y, 840, y);
  beam(w, 470, y, 470, y + 70);
  beam(w, 810, y, 810, y + 70);
  beam(w, 640, y, 640, y + 70);
  beam(w, 470, y + 70, 640, y + 70);
  beam(w, 640, y + 70, 810, y + 70);
  beam(w, 470, y, 640, y + 70);
  beam(w, 640, y + 70, 810, y);
  beam(w, 470, y + 70, 640, y);
  beam(w, 640, y, 810, y + 70);
  beam(w, 555, y, 555, y + 70);
  beam(w, 725, y, 725, y + 70);
}

function cart(w, x, y, drive) {
  // A little two-wheel cart with a steel ball for cargo weight.
  const w1 = placeWheel(w, x, y);
  const w2 = placeWheel(w, x + 90, y);
  beam(w, x, y, x + 90, y);
  beam(w, x, y, x + 45, y - 46);
  beam(w, x + 90, y, x + 45, y - 46);
  const ball = placeBall(w, x + 45, y - 70);
  if (drive) w.drive = true;
  return [w1, w2, ball];
}

function tower(w, baseX, height) {
  // A tall, deliberately imperfect tower: two columns, rungs, but only one
  // diagonal per level, alternating — strong enough to stand, weak enough
  // that a quake brings it down.
  const step = 64;
  let y = 640;
  for (let i = 0; i < height; i++) {
    const top = y - step;
    beam(w, baseX, y, baseX, top);
    beam(w, baseX + 90, y, baseX + 90, top);
    beam(w, baseX, top, baseX + 90, top);
    if (i % 2 === 0) beam(w, baseX, y, baseX + 90, top);
    else beam(w, baseX + 90, y, baseX, top);
    y = top;
  }
  return y;
}

export function stageShot(world, input, n) {
  clearBuild(world);
  world.score = 0;
  world.shot = null;
  const engine = world.engine;

  if (n === 1) {
    // Cover: a finished truss bridge, high over the chasm, a cart crossing
    // it, the orb rolling behind, the drop zone waiting on the far plateau.
    world.challenge = 'bridge';
    spawnOrb(world);
    // Approach ramps up from each plateau to the raised deck, anchored
    // at their feet so the bridge has something solid to hang from.
    beam(world, 380, 640, 470, 560);
    beam(world, 810, 560, 900, 640);
    beam(world, 380, 640, 425, 600);
    beam(world, 855, 600, 900, 640);
    placeAnchor(world, 380, 640);
    placeAnchor(world, 900, 640);
    trussBridge(world, 560);
    cart(world, 500, 536, true);
    world.driveDir = 1;
    world.orb.x = 580;
    world.orb.y = 536;
    world.orb.ox = 580;
    world.orb.oy = 536;
    world.running = true;
  } else if (n === 2) {
    // Mid-collapse: a tall tower, shaken apart just before the photo.
    world.challenge = 'tower';
    spawnOrb(world);
    tower(world, 300, 7);
    placeBall(world, 345, 640 - 7 * 64 - 40);
    placeBall(world, 345, 640 - 7 * 64 - 90);
    world.running = true;
    world.shot = { quakeAt: engine.time + 2.6, quakeDone: false };
  } else if (n === 3) {
    // Mid-flight: a cart launched off a ramp over the chasm.
    world.challenge = 'free';
    spawnOrb(world);
    beam(world, 300, 640, 470, 560);
    beam(world, 300, 640, 380, 600);
    beam(world, 380, 600, 470, 560);
    placeAnchor(world, 300, 640);
    const parts = cart(world, 330, 540, true);
    world.driveDir = 1;
    world.running = true;
    world.shot = { launchAt: engine.time + 2.4, launchDone: false, vehicle: parts };
  } else {
    // Build mode: a half-finished bridge, a ghost beam on the cursor, the
    // toolbar and the challenge panel in frame.
    world.challenge = 'bridge';
    spawnOrb(world);
    beam(world, 440, 620, 560, 620);
    beam(world, 470, 620, 470, 690);
    beam(world, 470, 690, 560, 620);
    beam(world, 560, 620, 640, 620);
    placeBall(world, 200, 600);
    placeWheel(world, 120, 616);
    world.running = false;
    input.ghost = { tool: 'beam', x1: 640, y1: 620, x2: 760, y2: 620, ok: true };
    input.tool = 'beam';
  }
}

// Called every frame from the main loop: fires the staged quake and launch
// at their scheduled moments so the photo catches the action mid-flight.
export function tickShot(world) {
  const s = world.shot;
  if (!s) return;
  if (s.quakeAt !== undefined && !s.quakeDone && world.engine.time >= s.quakeAt) {
    // A staged quake shakes hard AND stresses the beams, so the tower
    // genuinely breaks apart through the game's own snap path.
    world.engine.quakeTime = 1.6;
    world.engine.breakStrain = 0.06;
    s.quakeDone = true;
    s.quakeAt2 = world.engine.time + 1.0;
    s.quakeDone2 = false;
  }
  if (s.quakeAt2 !== undefined && !s.quakeDone2 && world.engine.time >= s.quakeAt2) {
    world.engine.quakeTime = 1.2;
    s.quakeDone2 = true;
  }
  if (s.launchAt !== undefined && !s.launchDone && world.engine.time >= s.launchAt) {
    s.launchDone = true;
    for (const p of s.vehicle) {
      if (!p || p.dead) continue;
      const dt = 1 / 60;
      p.ox = p.x - 230 * dt;
      p.oy = p.y + 130 * dt;
    }
  }
}
