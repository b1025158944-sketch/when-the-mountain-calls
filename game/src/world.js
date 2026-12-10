// world.js — the seeded mountain pass: nine connected regions, terrain, gear,
// the clue stone, the quest target, the enemies, and the pass that changes.
// One job: the map and everything placed on it.

import { COLS, ROWS, T, REGIONS, GEAR, PLAYER_MAX_HP, RATIONS_START, TORCHES_START } from './config.js';
import { createRandom, int, pick, shuffle } from './rng.js';
import { questForSeed, createQuestState } from './quest.js';

// Room geometry: 3x3 rooms, 18x8 inside, sharing 1-cell walls, 2-cell outer border.
function roomRect(idx) {
  const c = idx % 3;
  const r = Math.floor(idx / 3);
  return { x0: 2 + c * 19, y0: 2 + r * 9, w: 18, h: 8, c, r };
}

export function regionAt(x, y) {
  const c = Math.max(0, Math.min(2, Math.floor((x - 2) / 19)));
  const r = Math.max(0, Math.min(2, Math.floor((y - 2) / 9)));
  return r * 3 + c;
}

function key(x, y) {
  return `${x},${y}`;
}

/** A fresh world for a seed. Everything random here comes from the seeded rng. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) grid.push(new Array(COLS).fill(T.WALL));

  const rooms = [];
  for (let i = 0; i < 9; i += 1) rooms.push(roomRect(i));

  // Carve each room's floor.
  for (const room of rooms) {
    for (let y = room.y0; y < room.y0 + room.h; y += 1) {
      for (let x = room.x0; x < room.x0 + room.w; x += 1) grid[y][x] = T.FLOOR;
    }
  }

  // Corridors: one 2-wide gap in every shared wall, at a seeded spot.
  const doors = {}; // "a-b" -> [{x,y}] gap tiles, a<b are region indexes
  function carveDoor(a, b) {
    const ra = rooms[a];
    const rb = rooms[b];
    let tiles = [];
    if (ra.r === rb.r) {
      // Horizontal neighbours: shared wall column.
      const wallX = ra.x0 + ra.w;
      const gy = int(rng, ra.y0, ra.y0 + ra.h - 2);
      tiles = [{ x: wallX, y: gy }, { x: wallX, y: gy + 1 }];
    } else {
      // Vertical neighbours: shared wall row.
      const wallY = ra.y0 + ra.h;
      const gx = int(rng, ra.x0, ra.x0 + ra.w - 2);
      tiles = [{ x: gx, y: wallY }, { x: gx + 1, y: wallY }];
    }
    for (const t of tiles) grid[t.y][t.x] = T.TRAIL;
    doors[`${a}-${b}`] = tiles;
    return tiles;
  }
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 2; c += 1) carveDoor(r * 3 + c, r * 3 + c + 1);
  }
  for (let c = 0; c < 3; c += 1) {
    for (let r = 0; r < 2; r += 1) carveDoor(r * 3 + c, (r + 1) * 3 + c);
  }

  // Scatter terrain inside rooms: meadow, pines, scree.
  for (let i = 0; i < 9; i += 1) {
    const room = rooms[i];
    for (let y = room.y0; y < room.y0 + room.h; y += 1) {
      for (let x = room.x0; x < room.x0 + room.w; x += 1) {
        const roll = rng();
        if (roll < 0.05) grid[y][x] = T.MEADOW;
        else if (roll < 0.08) grid[y][x] = T.PINE;
        else if (roll < 0.12) grid[y][x] = T.ROCK;
      }
    }
  }

  // Region 4 (Frozen Tarn): a lake of ice in the middle.
  {
    const room = rooms[3];
    for (let y = room.y0 + 2; y < room.y0 + 6; y += 1) {
      for (let x = room.x0 + 5; x < room.x0 + 13; x += 1) {
        if (grid[y][x] === T.FLOOR || grid[y][x] === T.MEADOW) grid[y][x] = T.ICE;
      }
    }
  }

  // Region 7 (Chasm Crossing): a two-row chasm band across the room.
  {
    const room = rooms[6];
    for (const y of [room.y0 + 3, room.y0 + 4]) {
      for (let x = room.x0; x < room.x0 + room.w; x += 1) grid[y][x] = T.CHASM;
    }
  }

  // Region 9 (The Summit): snow, and a white ice field in the middle.
  {
    const room = rooms[8];
    for (let y = room.y0; y < room.y0 + room.h; y += 1) {
      for (let x = room.x0; x < room.x0 + room.w; x += 1) {
        if (grid[y][x] === T.FLOOR && rng() < 0.25) grid[y][x] = T.SNOW;
      }
    }
    for (let y = room.y0 + 2; y < room.y0 + 6; y += 1) {
      for (let x = room.x0 + 6; x < room.x0 + 12; x += 1) grid[y][x] = T.ICE;
    }
  }

  const quest = questForSeed(seed);
  const qs = createQuestState(quest);

  // Helper: a random open floor tile inside a region.
  function openTile(idx, margin = 1) {
    const room = rooms[idx];
    for (let tries = 0; tries < 200; tries += 1) {
      const x = int(rng, room.x0 + margin, room.x0 + room.w - 1 - margin);
      const y = int(rng, room.y0 + margin, room.y0 + room.h - 1 - margin);
      if (grid[y][x] === T.FLOOR || grid[y][x] === T.MEADOW || grid[y][x] === T.SNOW) return { x, y };
    }
    return { x: room.x0 + 1, y: room.y0 + 1 };
  }

  // Gear on the ground. Rope early (region 3), crampons by the tarn (region 4),
  // lantern in the Wolf Den (region 5), the pick beyond the chasm (region 7).
  const items = [];
  function placeGear(kind, regionIdx) {
    const at = openTile(regionIdx);
    items.push({ kind, x: at.x, y: at.y, glyph: GEAR[kind].glyph });
    return at;
  }
  placeGear('rope', 2);
  placeGear('crampons', 3);
  placeGear('lantern', 4);
  // The pick sits in the Chasm Crossing's lower half, past the chasm band:
  // you cannot reach it without the rope.
  {
    const room = rooms[6];
    const at = { x: int(rng, room.x0 + 2, room.x0 + 15), y: int(rng, room.y0 + 5, room.y0 + 7) };
    items.push({ kind: 'pick', x: at.x, y: at.y, glyph: GEAR.pick.glyph });
  }
  // Extra rations and torches, so consumables are a real budget.
  const rationSpots = [openTile(1), openTile(5)];
  for (const at of rationSpots) items.push({ kind: 'ration', x: at.x, y: at.y, glyph: '%' });
  const torchSpots = [openTile(2), openTile(7)];
  for (const at of torchSpots) items.push({ kind: 'torch', x: at.x, y: at.y, glyph: 't' });

  // The clue stone, in Pine Hollow (region 2).
  const clueAt = openTile(1);
  grid[clueAt.y][clueAt.x] = T.CLUE;

  // The quest target.
  let targetAt = null;
  if (quest.key === 'relic') {
    // The relic glints on the ice in the Summit's middle — and the tile STAYS ice
    // in the grid (render draws it as the relic), so without crampons you slide
    // straight past it and can never stop on it. That is the gear gate.
    const room = rooms[8];
    targetAt = { x: room.x0 + 8, y: room.y0 + 3 };
  } else if (quest.key === 'curse') {
    const at = openTile(5);
    targetAt = { x: at.x, y: at.y };
    grid[targetAt.y][targetAt.x] = T.SHRINE;
  }

  // Enemies, seeded by region.
  const enemies = [];
  function spawn(kind, regionIdx, count) {
    for (let i = 0; i < count; i += 1) {
      const at = openTile(regionIdx);
      enemies.push({ kind, x: at.x, y: at.y, hp: enemyMaxHp(kind), state: 'hunt', winded: false, crouchDir: null });
    }
  }
  spawn('goat', 2, 1);
  spawn('bat', 3, 1);
  spawn('wolf', 4, 2);
  spawn('goat', 5, 1);
  spawn('bat', 6, 1);
  spawn('wolf', 7, 1);
  spawn('bat', 7, 1);
  if (quest.key === 'beast') {
    const room = rooms[8];
    enemies.push({ kind: 'beast', x: room.x0 + 9, y: room.y0 + 4, hp: 14, state: 'hunt', winded: false, crouchDir: null });
  } else {
    spawn('wolf', 8, 1);
  }

  // The adventurer starts at the Trailhead (region 1).
  const start = openTile(0);
  const player = {
    x: start.x,
    y: start.y,
    hp: PLAYER_MAX_HP,
    gear: new Set(),
    rations: RATIONS_START,
    torches: TORCHES_START,
    kills: 0,
  };

  return {
    seed,
    rng,
    grid,
    rooms,
    doors,
    items,
    enemies,
    player,
    trailhead: { x: start.x, y: start.y },
    clueAt,
    targetAt,
    qs,
    log: [
      'The mountain calls. Nine regions between you and the top.',
      'Find the carved stone (?) in Pine Hollow — it tells you the true way.',
    ],
    turn: 0,
    visited: new Set([0]),
    changed: new Set(),
    passChanged: false,
    over: null,
  };
}

export function enemyMaxHp(kind) {
  if (kind === 'wolf') return 6;
  if (kind === 'goat') return 5;
  if (kind === 'bat') return 2;
  return 14; // beast
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return T.WALL;
  return state.grid[y][x];
}

export function isPassableTile(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === T.WALL || t === T.PINE || t === T.RUBBLE) return false;
  if (t === T.CHASM && !state.player.gear.has('rope')) return false;
  return true;
}

export function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y) || null;
}

export function itemAt(state, x, y) {
  return state.items.find((it) => it.x === x && it.y === y) || null;
}

export function log(state, msg) {
  state.log.push(msg);
  if (state.log.length > 40) state.log.shift();
}

/** The pass changes behind you, once the quest is done. */
export function changePass(state) {
  if (state.passChanged) return;
  state.passChanged = true;
  const mark = (x, y, ch) => {
    state.grid[y][x] = ch;
    state.changed.add(key(x, y));
  };
  // The old trail collapses: the corridor between Dark Hollow (8) and the Summit (9) is rubble.
  const oldTrail = state.doors['7-8'] || [];
  for (const t of oldTrail) mark(t.x, t.y, T.RUBBLE);
  // A rockfall spills rubble across the Dark Hollow's floor.
  const room8 = state.rooms[7];
  mark(room8.x0 + 4, room8.y0 + 2, T.RUBBLE);
  mark(room8.x0 + 5, room8.y0 + 2, T.RUBBLE);
  mark(room8.x0 + 4, room8.y0 + 3, T.RUBBLE);
  // A new crack opens: a second gap between the Old Shrine (6) and the Summit (9).
  const room6 = state.rooms[5];
  const wallY = room6.y0 + room6.h;
  const gx = room6.x0 + 13;
  for (const t of [{ x: gx, y: wallY }, { x: gx + 1, y: wallY }]) {
    mark(t.x, t.y, T.TRAIL);
  }
  // The tarn freezes further, and new wolves move into the Dark Hollow.
  const room4 = state.rooms[3];
  mark(room4.x0 + 3, room4.y0 + 1, T.ICE);
  mark(room4.x0 + 14, room4.y0 + 6, T.ICE);
  const w1 = { kind: 'wolf', x: room8.x0 + 3, y: room8.y0 + 5, hp: 6, state: 'hunt', winded: false, crouchDir: null };
  const w2 = { kind: 'wolf', x: room8.x0 + 12, y: room8.y0 + 1, hp: 6, state: 'hunt', winded: false, crouchDir: null };
  state.enemies.push(w1, w2);
  log(state, 'THE PASS HAS CHANGED! A rockfall seals the old trail to the Summit.');
  log(state, 'A new crack opens below the Old Shrine — and fresh wolves move into the Dark Hollow.');
}
