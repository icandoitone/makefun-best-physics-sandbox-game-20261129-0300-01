// Tumbleworks — the physics engine: a small verlet integrator written for
// this game. Particles carry position and previous position; constraints
// pull them back into shape; circles collide with the terrain and each
// other. No library, no copied solver: every line below is this game's own.

import { GRAVITY, SUBSTEPS, RELAX_PASSES } from './config.js';

export function createEngine() {
  return {
    particles: [], // {x,y,ox,oy,invM,r,kind,pinned,motor,angle,spin,orb,id}
    constraints: [], // {a,b,rest,type,strain,alive,dead}
    nextId: 1,
    shake: 0, // screen-shake energy, decays each frame
    quakeTime: 0, // seconds of quake left
    time: 0,
  };
}

export function addParticle(engine, x, y, opts = {}) {
  const p = {
    id: engine.nextId++,
    x, y, ox: x, oy: y,
    invM: opts.pinned ? 0 : 1 / (opts.mass ?? 1),
    r: opts.r ?? 0,
    kind: opts.kind ?? 'point',
    pinned: !!opts.pinned,
    motor: !!opts.motor,
    angle: opts.angle ?? 0,
    spin: 0,
    orb: !!opts.orb,
    dead: false,
  };
  engine.particles.push(p);
  return p;
}

export function addConstraint(engine, a, b, type) {
  const rest = Math.hypot(a.x - b.x, a.y - b.y);
  const c = { a, b, rest, type, strain: 0, alive: true, dead: false };
  engine.constraints.push(c);
  return c;
}

export function removeParticle(engine, p) {
  p.dead = true;
  for (const c of engine.constraints) {
    if ((c.a === p || c.b === p) && c.alive) { c.alive = false; c.dead = true; }
  }
  engine.particles = engine.particles.filter((q) => q !== p);
  engine.constraints = engine.constraints.filter((c) => c.alive);
}

export function removeConstraint(engine, c) {
  c.alive = false;
  c.dead = true;
  engine.constraints = engine.constraints.filter((q) => q !== c);
}

// One full simulation step. `env` carries gravity scale, wind, drive input
// and the terrain segments; `events` collects impacts for sound and dust.
export function stepEngine(engine, dt, env, events) {
  const sub = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    integrate(engine, sub, env, events);
    for (let i = 0; i < RELAX_PASSES; i++) satisfyConstraints(engine, events);
    collideCircles(engine, env.terrain, events);
  }
  engine.time += dt;
  engine.shake = Math.max(0, engine.shake - dt * 2.2);
  if (engine.quakeTime > 0) engine.quakeTime -= dt;
}

function integrate(engine, dt, env, events) {
  const g = GRAVITY * env.gravity;
  const quake = engine.quakeTime > 0;
  for (const p of engine.particles) {
    if (p.pinned || p.invM === 0 || p.held) continue;
    const vx = (p.x - p.ox) * 0.999;
    const vy = (p.y - p.oy) * 0.999;
    p.ox = p.x;
    p.oy = p.y;
    let ax = env.wind * 260;
    let ay = g;
    if (quake) ax += (Math.random() - 0.5) * 2600;
    // A motorised wheel touching the ground drives itself.
    if (p.motor && env.drive !== 0 && p.touching) {
      ax += env.drive * 1500;
      p.spin += env.drive * dt * 6;
    }
    p.x += vx + ax * dt * dt;
    p.y += vy + ay * dt * dt;
    if (p.kind === 'wheel') p.angle += p.spin * dt + (vx / Math.max(p.r, 1)) * 0.4;
  }
}

function satisfyConstraints(engine, events) {
  for (const c of engine.constraints) {
    if (!c.alive) continue;
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - c.rest) / dist;
    c.strain = diff;
    if (c.type === 'rope') {
      // A rope only pulls when taut; it never pushes.
      if (dist <= c.rest) continue;
    }
    const w = a.invM + b.invM;
    if (w === 0) continue;
    const k = c.type === 'spring' ? 0.22 : 1.0;
    const offx = dx * diff * k;
    const offy = dy * diff * k;
    const wa = a.invM / w;
    const wb = b.invM / w;
    a.x += offx * wa;
    a.y += offy * wa;
    b.x -= offx * wb;
    b.y -= offy * wb;
    if (events && c.type === 'beam' && Math.abs(diff) > 0.05) {
      events.stress = Math.max(events.stress ?? 0, Math.abs(diff));
    }
  }
}

function collideCircles(engine, terrain, events) {
  const ps = engine.particles;
  for (const p of ps) {
    if (p.r <= 0 || p.pinned) continue;
    p.touching = false;
    for (const seg of terrain) collideSegment(p, seg, events);
    // Beams are solid planks: a circle rests on their top edge, so a bridge
    // deck actually carries wheels and the cargo orb.
    for (const c of engine.constraints) {
      if (c.alive && c.type === 'beam') collideThickSegment(p, c, 5.5, events);
    }
    // Keep circles inside the world walls.
    if (p.x < p.r) { p.x = p.r; p.ox = p.x + (p.x - p.ox) * -0.3; }
    if (p.x > 1280 - p.r) { p.x = 1280 - p.r; p.ox = p.x + (p.x - p.ox) * -0.3; }
    if (p.y < p.r) { p.y = p.r; }
  }
  // Circle against circle.
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    if (a.r <= 0) continue;
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (b.r <= 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      const w = a.invM + b.invM;
      if (w === 0) continue;
      const wa = a.invM / w;
      const wb = b.invM / w;
      a.x -= dx * push * wa;
      a.y -= dy * push * wa;
      b.x += dx * push * wb;
      b.y += dy * push * wb;
      a.ox -= dx * push * wa;
      a.oy -= dy * push * wa;
      b.ox += dx * push * wb;
      b.oy += dy * push * wb;
      if (events) {
        const impact = Math.abs((a.x - a.ox) - (b.x - b.ox)) + Math.abs((a.y - a.oy) - (b.y - b.oy));
        if (impact > 2.5) events.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hard: impact });
      }
    }
  }
}

function collideSegment(p, seg, events) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const d = Math.hypot(ox, oy);
  if (d === 0) {
    // Dead centre on the segment: nudge it back up to the surface.
    p.y = cy - p.r;
    p.oy = p.y;
    return;
  }
  if (d < p.r) {
    const nx = ox / d;
    const ny = oy / d;
    const push = p.r - d;
    p.x += nx * push;
    p.y += ny * push;
    // Move the previous position by the same push: a positional correction
    // must not become velocity, or a circle that spawns touching the
    // ground gets ejected upward instead of settling on it.
    p.ox += nx * push;
    p.oy += ny * push;
    // Ground friction and bounce: reflect only the normal component (with a
    // small restitution) and keep the tangential slide, so a wheel can
    // actually roll instead of being stopped by the contact itself.
    const vx = p.x - p.ox;
    const vy = p.y - p.oy;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      const tx = vx - vn * nx;
      const ty = vy - vn * ny;
      const nvx = tx * 0.995 - vn * nx * 0.35;
      const nvy = ty * 0.995 - vn * ny * 0.35;
      p.ox = p.x - nvx;
      p.oy = p.y - nvy;
      if (events && -vn > 3.2) events.impacts.push({ x: p.x, y: p.y + p.r * 0.6, hard: -vn });
    }
    p.touching = true;
    return;
  }
  // Tunnel guard: a joint the solver dragged deep below a flat ground
  // segment is snapped back to the surface instead of falling through
  // the world — the radius check above only catches shallow overlaps.
  const flat = Math.abs(dy) < Math.abs(dx);
  if (flat && t > 0.02 && t < 0.98 && p.y > cy + p.r) {
    p.y = cy - p.r;
    // Kill the downward velocity so it rests instead of re-tunnelling.
    if (p.y - p.oy > 0) p.oy = p.y - (p.y - p.oy) * 0.2;
    p.touching = true;
  }
}

// A beam as a thick segment: the circle is pushed out of the capsule
// around the beam's centre line, so planks carry weight.
function collideThickSegment(p, c, halfWidth, events) {
  const dx = c.b.x - c.a.x;
  const dy = c.b.y - c.a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - c.a.x) * dx + (p.y - c.a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = c.a.x + dx * t;
  const cy = c.a.y + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const min = p.r + halfWidth;
  const d = Math.hypot(ox, oy);
  if (d >= min || d === 0) return;
  const nx = ox / d;
  const ny = oy / d;
  const push = min - d;
  p.x += nx * push;
  p.y += ny * push;
  p.ox += nx * push;
  p.oy += ny * push;
  // A load on a plank bends it: press the beam's ends down, weighted by
  // where along the beam the load sits, so a heavy cart can sag and snap
  // a span that has no support underneath.
  if (ny < -0.3 && c.a.invM > 0 && c.b.invM > 0) {
    const load = 0.0015 * (1 / Math.max(p.invM, 0.01));
    c.a.y += load * (1 - t);
    c.b.y += load * t;
  }
  const vx = p.x - p.ox;
  const vy = p.y - p.oy;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    const tx = vx - vn * nx;
    const ty = vy - vn * ny;
    const nvx = tx * 0.995 - vn * nx * 0.35;
    const nvy = ty * 0.995 - vn * ny * 0.35;
    p.ox = p.x - nvx;
    p.oy = p.y - nvy;
    if (events && -vn > 3.2) events.impacts.push({ x: p.x, y: p.y + p.r * 0.6, hard: -vn });
  }
  p.touching = true;
}

// Beams that stretched past their breaking strain snap. Returns the list of
// constraints that broke this step, so the game can play sounds and dust.
// The threshold lives on the engine so a staged quake can stress it lower.
export function breakOverstressed(engine, events) {
  const limit = engine.breakStrain ?? 0.16;
  const broken = [];
  for (const c of [...engine.constraints]) {
    if (!c.alive || c.type !== 'beam') continue;
    if (Math.abs(c.strain) > limit) {
      c.alive = false;
      c.dead = true;
      broken.push(c);
      if (events) events.breaks.push({ x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 });
    }
  }
  if (broken.length) engine.constraints = engine.constraints.filter((c) => c.alive);
  return broken;
}

export function particleSpeed(p) {
  return Math.hypot(p.x - p.ox, p.y - p.oy);
}

export function worldSpeed(engine) {
  let max = 0;
  for (const p of engine.particles) max = Math.max(max, particleSpeed(p));
  return max;
}
