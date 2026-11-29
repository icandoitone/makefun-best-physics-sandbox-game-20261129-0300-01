// Tumbleworks — shared constants, part definitions and challenge setups.
// Every number that tunes the feel of the game lives here so the rest of the
// code can stay about behaviour, not magic numbers.

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 640;
export const GRAVITY = 900; // pixels per second squared at 1.0x
export const SNAP_GRID = 8; // placement snaps to this grid in pixels
export const JOIN_RADIUS = 18; // click within this of a joint to reuse it
export const BEAM_MIN_LENGTH = 24;
export const BEAM_BREAK_STRAIN = 0.16; // a beam snaps past this stretch
export const BEAM_MAX_LENGTH = 340;
export const SUBSTEPS = 4; // physics substeps per frame
export const RELAX_PASSES = 12; // constraint solver passes per substep
export const MAX_PARTICLES = 900;
export const MAX_CONSTRAINTS = 1400;

// One entry per buildable part. `cost` is the score price of placing it,
// so efficient builds score better. `key` is the keyboard shortcut.
export const PARTS = {
  beam: { name: 'Beam', key: '1', cost: 2, minLen: BEAM_MIN_LENGTH, maxLen: BEAM_MAX_LENGTH },
  ball: { name: 'Steel Ball', key: '2', cost: 3, radius: 15, density: 2.2 },
  wheel: { name: 'Wheel', key: '3', cost: 6, radius: 24, density: 1.0, motor: true },
  rope: { name: 'Rope', key: '4', cost: 1, minLen: 20, maxLen: 420 },
  spring: { name: 'Spring', key: '5', cost: 4, minLen: 30, maxLen: 300 },
  anchor: { name: 'Anchor', key: '6', cost: 1 },
  grab: { name: 'Grab', key: '7', cost: 0 },
  erase: { name: 'Eraser', key: '8', cost: 0 },
};

export const TOOL_ORDER = ['beam', 'ball', 'wheel', 'rope', 'spring', 'anchor', 'grab', 'erase'];

// The golden cargo orb the player must deliver. It is a part of the world,
// not a tool: challenges spawn it and the score logic watches it.
export const ORB = { radius: 17, spawnBridge: { x: 150, y: 560 }, spawnTower: { x: 220, y: 560 } };

// Terrain is a list of static segments {x1,y1,x2,y2}. The chasm between the
// two plateaus is the heart of the bridge challenge; anything that falls in
// is lost below the world and respawns at its challenge spawn point.
export const TERRAIN = [
  { x1: -40, y1: GROUND_Y, x2: 470, y2: GROUND_Y },
  { x1: 810, y1: GROUND_Y, x2: 1320, y2: GROUND_Y },
  { x1: 470, y1: GROUND_Y, x2: 470, y2: 760 },
  { x1: 810, y1: GROUND_Y, x2: 810, y2: 760 },
];

// Challenge definitions: each one names its goal line, its target zone and
// its win condition, so the challenge logic in world.js stays data-driven.
export const CHALLENGES = {
  bridge: {
    title: 'Bridge the Gap',
    goalLine: 'Bridge the gap — roll the orb into the green zone!',
    target: { x: 1010, y: GROUND_Y - 46, w: 190, h: 46 },
    orbSpawn: ORB.spawnBridge,
    reward: 100,
    hint: 'Beams snap to joints. Triangles are strong — a flat beam sags and snaps.',
  },
  tower: {
    title: 'Sky Tower',
    goalLine: 'Build a tower past the golden flag line — then hold it!',
    flagLineY: 250,
    orbSpawn: ORB.spawnTower,
    reward: 100,
    hint: 'Wide base, cross-bracing, ropes to anchors. Then hit Quake to test it.',
  },
  free: {
    title: 'Free Build',
    goalLine: 'Free build — make something wonderful, then break it.',
    orbSpawn: ORB.spawnBridge,
    reward: 0,
    hint: 'Wheels are motorised: toggle Drive and steer with ← →.',
  },
};

// How long a tower must stay above the flag line, stable, to count.
export const TOWER_HOLD_SECONDS = 3;
export const ORB_REST_SECONDS = 1.2;
