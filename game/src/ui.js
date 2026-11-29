// Tumbleworks — the interface: the toolbar, the sliders, the challenge
// buttons and the HUD readouts. All DOM, no canvas: the game logic never
// touches document except through this file.

import { CHALLENGES, TOOL_ORDER } from './config.js';

export function createUI(world, hooks) {
  const $ = (sel) => document.querySelector(sel);
  const ui = {
    setTool(name) {
      document.querySelectorAll('.tool[data-tool]').forEach((b) => {
        b.classList.toggle('active', b.dataset.tool === name);
      });
      const hints = {
        beam: 'Drag to place beams — snap to joints',
        ball: 'Click to drop a steel ball',
        wheel: 'Click to place a motorised wheel',
        rope: 'Drag to string a rope between two points',
        spring: 'Drag to stretch a spring between two points',
        anchor: 'Click a joint or the ground to pin it down',
        grab: 'Drag any part to move it while it simulates',
        erase: 'Click a part to remove it',
      };
      $('#subLine').textContent = hints[name] ?? '';
    },
    setChallenge(name) {
      document.querySelectorAll('.chal').forEach((b) => {
        b.classList.toggle('active', b.dataset.chal === name);
      });
      $('#goalLine').textContent = CHALLENGES[name].goalLine;
    },
    refresh() {
      $('#score').textContent = String(world.score);
      $('#goalLine').textContent = CHALLENGES[world.challenge].goalLine;
      $('#gravVal').textContent = `${world.gravity.toFixed(1)}×`;
      $('#windVal').textContent = String(Math.round(world.wind));
      $('#playBtn').innerHTML = world.running ? '⏸ Pause<span class="key">Space</span>' : '▶ Play<span class="key">Space</span>';
      $('#driveBtn').textContent = world.drive ? '🚗 Drive: ON' : '🚗 Drive: OFF';
      const toast = $('#toast');
      if (world.toast && performance.now() < world.toastUntil) {
        toast.style.display = 'block';
        toast.textContent = world.toast;
      } else {
        toast.style.display = 'none';
      }
      $('#status').textContent = `Score ${world.score}. ${CHALLENGES[world.challenge].goalLine}`;
    },
  };

  document.querySelectorAll('.tool[data-tool]').forEach((b) => {
    b.addEventListener('click', () => hooks.setTool(b.dataset.tool));
  });
  document.querySelectorAll('.chal').forEach((b) => {
    b.addEventListener('click', () => hooks.setChallenge(b.dataset.chal));
  });
  $('#playBtn').addEventListener('click', () => hooks.togglePlay());
  $('#quakeBtn').addEventListener('click', () => hooks.quake());
  $('#driveBtn').addEventListener('click', () => hooks.toggleDrive());
  $('#undoBtn').addEventListener('click', () => hooks.undo());
  $('#clearBtn').addEventListener('click', () => hooks.clear());
  $('#gravSlider').addEventListener('input', (e) => {
    world.gravity = Number(e.target.value) / 100;
    ui.refresh();
  });
  $('#windSlider').addEventListener('input', (e) => {
    world.wind = Number(e.target.value) / 100;
    ui.refresh();
  });
  $('#sndToggle').addEventListener('change', (e) => {
    hooks.audio.enabled = e.target.checked;
    $('#sndVal').textContent = e.target.checked ? 'ON' : 'OFF';
  });

  ui.setChallenge(world.challenge);
  ui.setTool('beam');
  return ui;
}
