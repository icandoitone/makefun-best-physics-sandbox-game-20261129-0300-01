// Tumbleworks — the parts catalogue: how each tool turns a mouse gesture
// into particles and constraints in the world, and how the world forgets
// them again (erase, clear, undo snapshots).

import { PARTS, SNAP_GRID, JOIN_RADIUS, BEAM_MIN_LENGTH } from './config.js';
import { addParticle, addConstraint, removeParticle } from './physics.js';

export function snap(v) {
  return Math.round(v / SNAP_GRID) * SNAP_GRID;
}

// Find a live joint near a point so new parts connect to old ones instead
// of floating beside them. Prefers beam endpoints over free balls.
export function findJoint(world, x, y, radius = JOIN_RADIUS) {
  let best = null;
  let bestD = radius;
  for (const p of world.engine.particles) {
    if (p.dead || p.orb) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    const bonus = p.kind === 'point' ? 0 : 4;
    if (d - bonus < bestD) { best = p; bestD = d - bonus; }
  }
  return best;
}

export function jointAt(world, x, y) {
  const hit = findJoint(world, x, y);
  if (hit) return hit;
  return addParticle(world.engine, snap(x), snap(y), { kind: 'point', r: 3, mass: 0.6 });
}

export function placeBeam(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < BEAM_MIN_LENGTH || len > PARTS.beam.maxLen) return null;
  const a = jointAt(world, x1, y1);
  const b = jointAt(world, x2, y2);
  if (a === b) return null;
  if (world.engine.constraints.some((c) => c.alive && c.type === 'beam' && ((c.a === a && c.b === b) || (c.a === b && c.b === a)))) return null;
  const c = addConstraint(world.engine, a, b, 'beam');
  world.spent += PARTS.beam.cost;
  return c;
}

export function placeRope(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < PARTS.rope.minLen || len > PARTS.rope.maxLen) return null;
  const a = jointAt(world, x1, y1);
  const b = jointAt(world, x2, y2);
  if (a === b) return null;
  const c = addConstraint(world.engine, a, b, 'rope');
  world.spent += PARTS.rope.cost;
  return c;
}

export function placeSpring(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < PARTS.spring.minLen || len > PARTS.spring.maxLen) return null;
  const a = jointAt(world, x1, y1);
  const b = jointAt(world, x2, y2);
  if (a === b) return null;
  const c = addConstraint(world.engine, a, b, 'spring');
  world.spent += PARTS.spring.cost;
  return c;
}

export function placeBall(world, x, y) {
  const p = addParticle(world.engine, snap(x), snap(y), { kind: 'ball', r: PARTS.ball.radius, mass: PARTS.ball.density });
  world.spent += PARTS.ball.cost;
  return p;
}

export function placeWheel(world, x, y) {
  const p = addParticle(world.engine, snap(x), snap(y), { kind: 'wheel', r: PARTS.wheel.radius, mass: PARTS.wheel.density, motor: true });
  world.spent += PARTS.wheel.cost;
  return p;
}

export function placeAnchor(world, x, y) {
  const hit = findJoint(world, x, y, 26);
  if (hit && hit.kind === 'point') {
    hit.pinned = true;
    hit.invM = 0;
    world.spent += PARTS.anchor.cost;
    return hit;
  }
  const p = addParticle(world.engine, snap(x), snap(y), { kind: 'point', r: 4, pinned: true, mass: 1 });
  world.spent += PARTS.anchor.cost;
  return p;
}

// Remove whatever a part is at a point: the nearest ball/wheel, else the
// nearest beam/rope/spring, plus any joint left holding nothing.
export function eraseAt(world, x, y) {
  const engine = world.engine;
  let target = null;
  let targetD = 30;
  for (const p of engine.particles) {
    if (p.dead || p.orb) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (p.kind !== 'point' && d < p.r + 12 && d < targetD) { target = p; targetD = d; }
  }
  if (target) { removeParticle(engine, target); return true; }
  let link = null;
  let linkD = 16;
  for (const c of engine.constraints) {
    if (!c.alive) continue;
    const d = distanceToSegment(x, y, c.a.x, c.a.y, c.b.x, c.b.y);
    if (d < linkD) { link = c; linkD = d; }
  }
  if (link) {
    engine.constraints = engine.constraints.filter((c) => c !== link);
    pruneOrphans(world);
    return true;
  }
  const joint = findJoint(world, x, y, 14);
  if (joint) { removeParticle(engine, joint); return true; }
  return false;
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

// Drop joints nothing connects to any more, so the world stays tidy.
export function pruneOrphans(world) {
  for (const p of [...world.engine.particles]) {
    if (p.kind !== 'point' || p.pinned || p.dead) continue;
    const used = world.engine.constraints.some((c) => c.alive && (c.a === p || c.b === p));
    if (!used) removeParticle(world.engine, p);
  }
}

// Serialize the buildable world (orb excluded) for undo and for the
// screenshot stager, which replays the same builders the player uses.
export function snapshotWorld(world) {
  const ids = new Map();
  const particles = world.engine.particles
    .filter((p) => !p.orb)
    .map((p, i) => {
      ids.set(p.id, i);
      return { x: p.x, y: p.y, r: p.r, kind: p.kind, pinned: p.pinned, motor: p.motor };
    });
  const constraints = world.engine.constraints
    .filter((c) => c.alive && ids.has(c.a.id) && ids.has(c.b.id))
    .map((c) => ({ a: ids.get(c.a.id), b: ids.get(c.b.id), type: c.type }));
  return JSON.stringify({ particles, constraints, spent: world.spent });
}

export function restoreWorld(world, json) {
  clearBuild(world);
  const data = JSON.parse(json);
  const made = data.particles.map((q) => addParticle(world.engine, q.x, q.y, {
    kind: q.kind, r: q.r, pinned: q.pinned, motor: q.motor, mass: q.kind === 'ball' ? 2.2 : q.kind === 'wheel' ? 1 : 0.6,
  }));
  for (const c of data.constraints) addConstraint(world.engine, made[c.a], made[c.b], c.type);
  world.spent = data.spent ?? 0;
}

// Remove every player-built part, keeping the orb and the terrain.
export function clearBuild(world) {
  const engine = world.engine;
  engine.particles = engine.particles.filter((p) => p.orb);
  engine.constraints = [];
  world.spent = 0;
}
