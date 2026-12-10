// config.js — every constant the game shares: map size, tiles, colours, balance.
// One job: the numbers and names, nothing else.

export const COLS = 60;
export const ROWS = 30;
export const CELL_W = 15;
export const CELL_H = 20;

// Tile characters. The map is pure ASCII; nothing is drawn that a keyboard cannot type.
export const T = {
  WALL: '#',
  FLOOR: '.',
  TRAIL: ',',
  MEADOW: '"',
  PINE: 'T',
  ROCK: '^',
  ICE: '~',
  CHASM: '=',
  RUBBLE: 'x',
  SNOW: '*',
  CLUE: '?',
  SHRINE: '&',
  RELIC: '*',
  DOOR: '+',
};

// Region names, in order 1..9. The pass is a 3x3 grid of them.
export const REGIONS = [
  { name: 'Trailhead', blurb: 'The last warm hearth. The climb starts here.' },
  { name: 'Pine Hollow', blurb: 'Tall pines, a carved stone, and the smell of resin.' },
  { name: 'Goat Crags', blurb: 'Loose scree and sure-footed goats.' },
  { name: 'Frozen Tarn', blurb: 'A black lake under ice. Boots slide here.' },
  { name: 'Wolf Den', blurb: 'Tracks in the snow. Something hunts here.' },
  { name: 'Old Shrine', blurb: 'A leaning shrine, older than the trail.' },
  { name: 'Chasm Crossing', blurb: 'The trail ends at a black crack in the rock.' },
  { name: 'Dark Hollow', blurb: 'No light reaches the floor here.' },
  { name: 'The Summit', blurb: 'The top of the world. The mountain is listening.' },
];

// Colours for the canvas renderer.
export const COLORS = {
  bg: '#0b0e13',
  wall: '#5a6270',
  wallBg: '#14181f',
  floor: '#9aa3ad',
  floorBg: '#0b0e13',
  trail: '#7d8a6a',
  meadow: '#6f8f5a',
  pine: '#4e9a51',
  rock: '#8a7f6a',
  ice: '#7fd4e8',
  iceBg: '#12222b',
  chasm: '#c94f4f',
  chasmBg: '#1c0f0f',
  rubble: '#e07b39',
  snow: '#dfe9f2',
  clue: '#ffd76a',
  shrine: '#c9a7ff',
  relic: '#ffd76a',
  player: '#ffd23e',
  wolf: '#e8e8e8',
  wolfCrouch: '#ff5a4e',
  goat: '#d8c9a3',
  bat: '#9a8fd0',
  beast: '#ff8c42',
  gear: '#7fd4e8',
  changed: '#e07b39',
  unseen: '#05070a',
};

// Balance.
export const PLAYER_MAX_HP = 20;
export const PLAYER_ATK = 3;
export const PICK_BONUS = 1;
export const RATION_HEAL = 6;
export const REST_HEAL = 2;
export const TORCHES_START = 3;
export const RATIONS_START = 2;
export const WOLF_HP = 6;
export const WOLF_ATK = 3;
export const WOLF_LUNGE_ATK = 6;
export const WOLF_LUNGE_RANGE = 3;
export const GOAT_HP = 5;
export const GOAT_ATK = 2;
export const BAT_HP = 2;
export const BAT_ATK = 1;
export const BEAST_HP = 14;
export const BEAST_ATK = 4;
export const DARK_RADIUS = 3;
export const LANTERN_RADIUS = 9;

// The three quests a seed can set.
export const QUESTS = {
  relic: {
    key: 'relic',
    title: 'Recover the Relic',
    objective: 'Find the Sun Relic on the white ice of the Summit (Region 9) and carry it home to the Trailhead.',
    clue: 'The Sun Relic sleeps on the white ice beyond the pines, in the ninth hollow — the last hollow. Crampons bite where boots slide.',
  },
  curse: {
    key: 'curse',
    title: 'Break the Curse',
    objective: 'Reach the Old Shrine (Region 6) and break the curse in lantern-light, then walk home to the Trailhead.',
    clue: 'The shrine in the sixth hollow wakes only in lantern-light. Bring light, speak the old word, and the curse breaks.',
  },
  beast: {
    key: 'beast',
    title: 'Drive Out the Beast',
    objective: 'Drive the Grey Beast from its den on the Summit (Region 9), then walk home to the Trailhead.',
    clue: 'The Grey Beast dens in the ninth hollow. It fears the torch flame and the iron pick — and it lunges when it crouches.',
  },
};

export const GEAR = {
  rope: { name: 'Rope', glyph: 'R', desc: 'Lets you cross the chasm.' },
  crampons: { name: 'Crampons', glyph: 'C', desc: 'Lets you stop on ice.' },
  lantern: { name: 'Lantern', glyph: 'L', desc: 'Lights the Dark Hollow.' },
  pick: { name: 'Iron Pick', glyph: 'P', desc: '+1 attack. The beast fears it.' },
};
