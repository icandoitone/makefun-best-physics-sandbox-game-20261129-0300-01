// Tumbleworks — the renderer: everything the player sees, drawn on one
// 2D canvas. Materials are textured in code (wood grain, brushed steel,
// tyre tread, rope twist) so the game needs no image files at all.

import { WORLD_WIDTH, WORLD_HEIGHT, GROUND_Y, CHALLENGES } from './config.js';

let terrainLayer = null; // offscreen canvas with the ground pre-rendered

function buildTerrainLayer() {
  const c = document.createElement('canvas');
  c.width = WORLD_WIDTH;
  c.height = WORLD_HEIGHT;
  const g = c.getContext('2d');
  // Sky.
  const sky = g.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#6fa8cf');
  sky.addColorStop(0.55, '#a8cfe4');
  sky.addColorStop(1, '#e8d9a8');
  g.fillStyle = sky;
  g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Sun and lazy clouds.
  g.fillStyle = 'rgba(255, 236, 170, 0.95)';
  g.beginPath(); g.arc(1120, 90, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [x, y, s] of [[180, 90, 1], [520, 60, 0.8], [880, 140, 1.2], [300, 190, 0.6]]) {
    g.beginPath();
    g.ellipse(x, y, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    g.ellipse(x + 40 * s, y + 6, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Distant hills.
  g.fillStyle = '#8fb573';
  g.beginPath();
  g.moveTo(0, GROUND_Y);
  for (let x = 0; x <= WORLD_WIDTH; x += 40) g.lineTo(x, GROUND_Y - 60 - Math.sin(x * 0.008) * 42);
  g.lineTo(WORLD_WIDTH, GROUND_Y); g.closePath(); g.fill();
  // Ground: dirt body, speckled, with a grassy top and a dark chasm lip.
  g.fillStyle = '#7a5a38';
  g.fillRect(0, GROUND_Y, 470, WORLD_HEIGHT - GROUND_Y);
  g.fillRect(810, GROUND_Y, WORLD_WIDTH - 810, WORLD_HEIGHT - GROUND_Y);
  g.fillStyle = '#5d4429';
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * WORLD_WIDTH;
    if (x > 470 && x < 810) continue;
    g.fillRect(x, GROUND_Y + 8 + Math.random() * 66, 3, 2);
  }
  g.fillStyle = '#69a84f';
  g.fillRect(0, GROUND_Y, 470, 12);
  g.fillRect(810, GROUND_Y, WORLD_WIDTH - 810, 12);
  g.fillStyle = '#4c7a37';
  for (let x = 0; x < WORLD_WIDTH; x += 9) {
    if (x > 470 && x < 810) continue;
    g.fillRect(x, GROUND_Y - 3, 4, 6);
  }
  // Chasm: dark pit with warning stripes on the lips.
  const pit = g.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  pit.addColorStop(0, '#2b1d12');
  pit.addColorStop(1, '#120b06');
  g.fillStyle = pit;
  g.fillRect(470, GROUND_Y, 340, WORLD_HEIGHT - GROUND_Y);
  g.fillStyle = '#ffd76a';
  for (let x = 470; x < 810; x += 28) {
    g.save();
    g.beginPath(); g.rect(x, GROUND_Y - 2, 14, 6); g.clip();
    g.translate(x + 7, GROUND_Y + 1); g.rotate(0.5);
    g.fillRect(-10, -4, 20, 8);
    g.restore();
  }
  return c;
}

export function drawWorld(ctx, world, view) {
  if (!terrainLayer) terrainLayer = buildTerrainLayer();
  ctx.save();
  if (world.engine.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.engine.shake, (Math.random() - 0.5) * world.engine.shake);
  }
  ctx.drawImage(terrainLayer, 0, 0);
  drawTargetZone(ctx, world);
  drawFlagLine(ctx, world);
  drawConstraints(ctx, world);
  drawParticles(ctx, world);
  drawEffects(ctx, world);
  if (view.ghost) drawGhost(ctx, view.ghost, world);
  ctx.restore();
}

function drawTargetZone(ctx, world) {
  const chal = CHALLENGES[world.challenge];
  if (!chal.target) return;
  const t = chal.target;
  const pulse = 0.16 + 0.06 * Math.sin(world.engine.time * 3);
  ctx.fillStyle = `rgba(80, 200, 120, ${pulse + 0.12})`;
  ctx.fillRect(t.x, t.y, t.w, t.h);
  ctx.strokeStyle = '#2e8b57';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.strokeRect(t.x, t.y, t.w, t.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#1e5c38';
  ctx.font = 'bold 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⬇ DROP ZONE ⬇', t.x + t.w / 2, t.y - 10);
}

function drawFlagLine(ctx, world) {
  const chal = CHALLENGES[world.challenge];
  if (!chal.flagLineY) return;
  const y = chal.flagLineY;
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 8]);
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_WIDTH, y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#8a6d1f';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚑ FLAG LINE — build past this height', 16, y - 10);
  if (world.towerHold > 0) {
    const w = Math.min(1, world.towerHold / 3);
    ctx.fillStyle = '#2e6f4e';
    ctx.fillRect(16, y + 6, 220 * w, 8);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(16, y + 6, 220, 8);
  }
}

function beamColor(strain) {
  const s = Math.min(1, Math.abs(strain) / 0.16);
  if (s < 0.45) return '#c08a4b';
  if (s < 0.75) return '#d8a83c';
  return '#d84a2a';
}

function drawConstraints(ctx, world) {
  for (const c of world.engine.constraints) {
    if (!c.alive) continue;
    const { a, b } = c;
    if (c.type === 'beam') {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      ctx.strokeStyle = beamColor(c.strain);
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      // Wood grain along the plank.
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x + nx * 2.5, a.y + ny * 2.5);
      ctx.lineTo(b.x + nx * 2.5, b.y + ny * 2.5);
      ctx.moveTo(a.x - nx * 2.5, a.y - ny * 2.5);
      ctx.lineTo(b.x - nx * 2.5, b.y - ny * 2.5);
      ctx.stroke();
      // Bolts at the joints.
      ctx.fillStyle = '#5d4429';
      for (const p of [a, b]) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8d9a8';
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5d4429';
      }
    } else if (c.type === 'rope') {
      // A rope sags between its ends.
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + Math.hypot(b.x - a.x, b.y - a.y) * 0.08 + 4;
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
    } else if (c.type === 'spring') {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const coils = Math.max(4, Math.floor(len / 14));
      ctx.strokeStyle = '#4a6f8a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? 1 : -1) * 8;
        ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
      }
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.engine.particles) {
    if (p.dead) continue;
    if (p.kind === 'ball') {
      const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, p.r);
      g.addColorStop(0, '#e8eef4');
      g.addColorStop(0.5, '#9fb0bf');
      g.addColorStop(1, '#5a6b7a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3d4c5a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'wheel') {
      ctx.fillStyle = '#2b2f33';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#15181b';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Tyre tread.
      ctx.strokeStyle = '#4a5058';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const a = p.angle + (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * (p.r - 2), p.y + Math.sin(a) * (p.r - 2));
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 7), p.y + Math.sin(a) * (p.r - 7));
        ctx.stroke();
      }
      // Hub and spokes, spinning with the wheel.
      ctx.fillStyle = '#c98a2b';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a5f1d';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = p.angle + (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * p.r * 0.42, p.y + Math.sin(a) * p.r * 0.42);
        ctx.stroke();
      }
      if (world.drive) {
        ctx.fillStyle = '#ffd76a';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DRIVE', p.x, p.y - p.r - 6);
      }
    } else if (p.kind === 'orb') {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r + 14);
      glow.addColorStop(0, 'rgba(255, 215, 106, 0.85)');
      glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 14, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, p.r);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.55, '#ffd76a');
      g.addColorStop(1, '#c98a2b');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a5f1d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#7a5514';
      ctx.font = 'bold 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', p.x, p.y + 5);
    } else if (p.kind === 'point') {
      if (p.pinned) {
        ctx.fillStyle = '#3d4c5a';
        ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(93, 68, 41, 0.9)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const t = 1 - e.life / e.maxLife;
    ctx.globalAlpha = Math.max(0, t);
    ctx.fillStyle = e.color;
    if (e.kind === 'confetti') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.life * 6);
      ctx.fillRect(-e.size / 2, -e.size / 4, e.size, e.size / 2);
      ctx.restore();
    } else if (e.kind === 'plank') {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = e.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.lineTo(e.x2, e.y2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.lineTo(e.x2, e.y2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, ghost, world) {
  const { x1, y1, x2, y2, tool, ok } = ghost;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = ok ? '#ffffff' : '#ff5a4a';
  ctx.fillStyle = ok ? '#ffffff' : '#ff5a4a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  if (tool === 'beam' || tool === 'rope' || tool === 'spring') {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const len = Math.round(Math.hypot(x2 - x1, y2 - y1));
    ctx.setLineDash([]);
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${len}px`, (x1 + x2) / 2, (y1 + y2) / 2 - 10);
  } else if (tool === 'ball' || tool === 'wheel') {
    const r = tool === 'ball' ? 15 : 24;
    ctx.beginPath(); ctx.arc(x2, y2, r, 0, Math.PI * 2); ctx.stroke();
  } else if (tool === 'anchor') {
    ctx.beginPath(); ctx.arc(x2, y2, 8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
