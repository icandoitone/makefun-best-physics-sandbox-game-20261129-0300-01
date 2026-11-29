// Tumbleworks — input: mouse and keyboard, and what each tool does with a
// gesture. Drag tools (beam, rope, spring) preview a ghost line and commit
// on release; click tools act at once; grab drags a live particle.

import { PARTS, TOOL_ORDER, WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { placeBeam, placeRope, placeSpring, placeBall, placeWheel, placeAnchor, eraseAt, findJoint, snap } from './parts.js';

export function createInput(canvas, world, hooks) {
  const input = {
    tool: 'beam',
    dragging: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    grabbed: null,
    ghost: null,
    keys: new Set(),
  };

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
    };
  }

  function ghostFor(tool, x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    let ok = true;
    if (tool === 'beam') ok = len >= PARTS.beam.minLen && len <= PARTS.beam.maxLen;
    if (tool === 'rope') ok = len >= PARTS.rope.minLen && len <= PARTS.rope.maxLen;
    if (tool === 'spring') ok = len >= PARTS.spring.minLen && len <= PARTS.spring.maxLen;
    return { tool, x1, y1, x2, y2, ok };
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const { x, y } = toWorld(e);
    hooks.audio.unlock();
    hooks.beforePlace();
    input.dragging = true;
    input.startX = x;
    input.startY = y;
    input.curX = x;
    input.curY = y;
    if (input.tool === 'grab') {
      const hit = findJoint(world, x, y, 34);
      if (hit) {
        input.grabbed = hit;
        input.grabbed.held = true;
      }
      return;
    }
    if (input.tool === 'ball') { placeBall(world, x, y); hooks.afterPlace('ball'); }
    if (input.tool === 'wheel') { placeWheel(world, x, y); hooks.afterPlace('wheel'); }
    if (input.tool === 'anchor') { placeAnchor(world, x, y); hooks.afterPlace('anchor'); }
    if (input.tool === 'erase') { if (eraseAt(world, x, y)) hooks.afterPlace('erase'); }
  });

  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toWorld(e);
    input.curX = x;
    input.curY = y;
    if (input.grabbed) {
      input.grabbed.x = x;
      input.grabbed.y = y;
      input.grabbed.ox = x;
      input.grabbed.oy = y;
      return;
    }
    if (input.dragging && (input.tool === 'beam' || input.tool === 'rope' || input.tool === 'spring')) {
      input.ghost = ghostFor(input.tool, input.startX, input.startY, x, y);
    }
  });

  function finishDrag(e) {
    if (!input.dragging) return;
    input.dragging = false;
    const { x, y } = toWorld(e);
    if (input.grabbed) {
      input.grabbed.held = false;
      input.grabbed = null;
      return;
    }
    if (input.tool === 'beam') {
      if (placeBeam(world, input.startX, input.startY, x, y)) hooks.afterPlace('beam');
    } else if (input.tool === 'rope') {
      if (placeRope(world, input.startX, input.startY, x, y)) hooks.afterPlace('rope');
    } else if (input.tool === 'spring') {
      if (placeSpring(world, input.startX, input.startY, x, y)) hooks.afterPlace('spring');
    }
    input.ghost = null;
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointerleave', (e) => {
    if (input.grabbed) { input.grabbed.held = false; input.grabbed = null; }
    input.dragging = false;
    input.ghost = null;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    hooks.audio.unlock();
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) {
      if (e.key === ' ') e.preventDefault();
      return;
    }
    input.keys.add(e.key.toLowerCase());
    const idx = TOOL_ORDER.findIndex((t) => PARTS[t].key === e.key);
    if (idx >= 0) hooks.setTool(TOOL_ORDER[idx]);
    if (e.key === ' ') { e.preventDefault(); hooks.togglePlay(); }
    if (e.key === 'q' || e.key === 'Q') hooks.quake();
    if (e.key === 'z' || e.key === 'Z') hooks.undo();
    if (e.key === 'c' || e.key === 'C') hooks.clear();
    if (e.key === 'd' || e.key === 'D') hooks.toggleDrive();
    if (e.key === 'ArrowLeft') world.driveDir = -1;
    if (e.key === 'ArrowRight') world.driveDir = 1;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
    if (e.key === 'ArrowLeft' && world.driveDir === -1) world.driveDir = 0;
    if (e.key === 'ArrowRight' && world.driveDir === 1) world.driveDir = 0;
  });

  return input;
}
