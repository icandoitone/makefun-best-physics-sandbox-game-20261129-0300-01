// Tumbleworks — the world: terrain, challenges, scoring and the little
// effects (dust, chips, confetti) that make force visible. This is the
// state the main loop steps; the physics engine only moves particles.

import { CHALLENGES, TERRAIN, TOWER_HOLD_SECONDS, ORB_REST_SECONDS, WORLD_HEIGHT } from './config.js';
import { createEngine, addParticle, stepEngine, breakOverstressed, worldSpeed, particleSpeed } from './physics.js';
import { clearBuild } from './parts.js';

export function createWorld() {
  const world = {
    engine: createEngine(),
    terrain: TERRAIN,
    challenge: 'bridge',
    score: 0,
    spent: 0,
    running: true,
    gravity: 1.0,
    wind: 0,
    drive: false,
    driveDir: 0,
    won: false,
    orb: null,
    orbRest: 0,
    towerHold: 0,
    toast: null,
    toastUntil: 0,
    effects: [], // {x,y,vx,vy,life,maxLife,size,color,kind}
    deliveries: 0,
    builtAt: Date.now(),
  };
  spawnOrb(world);
  return world;
}

export function spawnOrb(world) {
  const chal = CHALLENGES[world.challenge];
  const s = chal.orbSpawn;
  if (world.orb) world.engine.particles = world.engine.particles.filter((p) => p !== world.orb);
  world.orb = addParticle(world.engine, s.x, s.y, { kind: 'orb', r: 17, mass: 1.4, orb: true });
  world.orbRest = 0;
}

export function setChallenge(world, name) {
  world.challenge = name;
  world.won = false;
  world.towerHold = 0;
  world.deliveries = 0;
  clearBuild(world);
  spawnOrb(world);
  say(world, CHALLENGES[name].hint);
}

export function say(world, text, seconds = 5) {
  world.toast = text;
  world.toastUntil = performance.now() + seconds * 1000;
}

export function burst(world, x, y, n, color, speed = 120, size = 4, kind = 'dust') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    world.effects.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
      life: 0, maxLife: 0.5 + Math.random() * 0.7,
      size: size * (0.6 + Math.random() * 0.8), color, kind,
    });
  }
}

export function confetti(world, x, y) {
  const colors = ['#ffd76a', '#7ddba4', '#ff9d6b', '#7db8ff', '#ff7d9d'];
  for (let i = 0; i < 90; i++) {
    world.effects.push({
      x: x + (Math.random() - 0.5) * 120, y: y - Math.random() * 40,
      vx: (Math.random() - 0.5) * 260, vy: -120 - Math.random() * 220,
      life: 0, maxLife: 1.4 + Math.random(), size: 5 + Math.random() * 4,
      color: colors[i % colors.length], kind: 'confetti',
    });
  }
}

// One frame of world logic: step the physics, eat the impact events, check
// the challenge win conditions, age the effects, rescue a lost orb.
export function updateWorld(world, dt, audio) {
  const engine = world.engine;
  const events = { impacts: [], breaks: [], stress: 0 };
  const env = {
    gravity: world.gravity,
    wind: world.wind,
    drive: world.drive ? world.driveDir : 0,
    terrain: world.terrain,
  };
  if (world.running) {
    stepEngine(engine, Math.min(dt, 1 / 30), env, events);
    const broken = breakOverstressed(engine, events);
    for (const b of broken) {
      burst(world, b.x, b.y, 14, '#b98a4a', 170, 4, 'chip');
      // The snapped plank keeps falling as visible debris, so a collapse
      // reads on screen instead of vanishing into dots.
      world.effects.push({
        kind: 'plank',
        x1: b.a.x, y1: b.a.y, x2: b.b.x, y2: b.b.y,
        vx: (b.a.x - b.a.ox + b.b.x - b.b.ox) * 20,
        vy: (b.a.y - b.a.oy + b.b.y - b.b.oy) * 20,
        rot: 0, vr: (Math.random() - 0.5) * 6,
        life: 0, maxLife: 2.6, size: 11, color: '#c08a4b',
      });
      if (audio) audio.snap();
    }
  }
  for (const hit of events.impacts) {
    if (hit.hard > 4) {
      burst(world, hit.x, hit.y, Math.min(10, Math.floor(hit.hard)), '#cbb89a', 90, 3, 'dust');
      engine.shake = Math.min(9, engine.shake + hit.hard * 0.35);
      if (audio && hit.hard > 6) audio.thud(Math.min(1, hit.hard / 14));
    }
  }
  if (events.stress > 0.09 && audio) audio.creak(events.stress);

  // Age and move the effects.
  for (const e of world.effects) {
    e.life += dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.kind === 'confetti') { e.vy += 320 * dt; e.vx *= 0.99; }
    else if (e.kind === 'dust') { e.vy -= 40 * dt; e.vx *= 0.96; }
    else if (e.kind === 'plank') {
      // A snapped plank tumbles and falls until it fades out.
      e.vy += 900 * dt;
      e.x1 += e.vx * dt; e.y1 += e.vy * dt;
      e.x2 += e.vx * dt; e.y2 += e.vy * dt;
      const mx = (e.x1 + e.x2) / 2;
      const my = (e.y1 + e.y2) / 2;
      const ang = Math.atan2(e.y2 - e.y1, e.x2 - e.x1) + e.vr * dt;
      const half = Math.hypot(e.x2 - e.x1, e.y2 - e.y1) / 2;
      e.x1 = mx - Math.cos(ang) * half; e.y1 = my - Math.sin(ang) * half;
      e.x2 = mx + Math.cos(ang) * half; e.y2 = my + Math.sin(ang) * half;
      const overLand = mx < 470 || mx > 810;
      if (overLand && e.y1 > 640 - 6) { e.y1 = 640 - 6; e.vy = 0; e.vr *= 0.6; }
      if (overLand && e.y2 > 640 - 6) { e.y2 = 640 - 6; e.vy = 0; e.vr *= 0.6; }
    }
    else { e.vy += 500 * dt; }
  }
  world.effects = world.effects.filter((e) => e.life < e.maxLife);

  checkChallenge(world, audio);
  rescueOrb(world);
}

function checkChallenge(world, audio) {
  const chal = CHALLENGES[world.challenge];
  if (world.challenge === 'bridge' && chal.target) {
    const o = world.orb;
    const t = chal.target;
    const inside = o.x > t.x && o.x < t.x + t.w && o.y > t.y - 10 && o.y < t.y + t.h + 20;
    if (inside && particleSpeed(o) < 1.6) {
      world.orbRest += 1 / 60;
    } else {
      world.orbRest = 0;
    }
    if (world.orbRest > ORB_REST_SECONDS && !world.won) {
      world.won = true;
      world.deliveries += 1;
      const earned = Math.max(20, chal.reward - world.spent);
      world.score += earned;
      confetti(world, t.x + t.w / 2, t.y);
      say(world, `🎉 Delivered! +${earned} points — the bridge held! Build another, or try Sky Tower.`, 6);
      if (audio) audio.fanfare();
      setTimeout(() => { world.won = false; spawnOrb(world); }, 2500);
    }
  }
  if (world.challenge === 'tower' && chal.flagLineY) {
    let topY = Infinity;
    let topSpeed = 0;
    for (const p of world.engine.particles) {
      if (p.orb || p.dead) continue;
      if (p.y < topY) { topY = p.y; topSpeed = particleSpeed(p); }
    }
    const above = topY < chal.flagLineY;
    if (above && worldSpeed(world.engine) < 2.2 && topSpeed < 2.2) {
      world.towerHold += 1 / 60;
      if (world.towerHold > TOWER_HOLD_SECONDS && !world.won) {
        world.won = true;
        const earned = Math.max(20, chal.reward - world.spent);
        world.score += earned;
        confetti(world, 640, chal.flagLineY);
        say(world, `🏆 Tower held above the flag for ${TOWER_HOLD_SECONDS}s! +${earned} points!`, 6);
        if (audio) audio.fanfare();
      }
    } else {
      world.towerHold = Math.max(0, world.towerHold - 1 / 30);
    }
  }
}

function rescueOrb(world) {
  const o = world.orb;
  if (!o) return;
  if (o.y > WORLD_HEIGHT + 120 || o.x < -120 || o.x > 1400) {
    spawnOrb(world);
    say(world, 'The orb fell into the chasm — it rolled back to the start.', 4);
  }
}
