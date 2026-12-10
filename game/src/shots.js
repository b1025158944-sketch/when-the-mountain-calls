// shots.js — the screenshot scenes behind ?shot=start|play|return|end.
// Each one sets up a real game state with the game's own functions (a fresh
// seeded world, then the state a short real game would reach), so the frame is
// what the game really looks like and the same seed always gives the same frame.

import { T } from './config.js';
import { changePass, log } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Force a tile to plain floor, so staged positions are never blocked by a pine. */
function clearTile(state, x, y) {
  state.grid[y][x] = T.FLOOR;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * start: the title over a fresh pass (seed, quest and clue on screen).
 * play: an ordinary wolf encounter mid-fight, the wolf crouching to lunge.
 * return: the quest done, the pass changed, the way home blocked and re-routed.
 * end: the run's end — victory, with its outcome report.
 */
export function stageShot(name, state) {
  const p = state.player;
  if (name === 'play') {
    // The Wolf Den (region 5): the player, a wolf three tiles off in a straight
    // line, already crouching — the telegraph is live on screen.
    const room = state.rooms[4];
    const px = room.x0 + 10;
    const py = room.y0 + 4;
    clearTile(state, px, py);
    clearTile(state, room.x0 + 7, py);
    clearTile(state, room.x0 + 8, py);
    clearTile(state, room.x0 + 9, py);
    p.x = px;
    p.y = py;
    p.hp = 14;
    p.gear.add('rope');
    p.gear.add('crampons');
    state.qs.clueFound = true;
    state.turn = 47;
    for (const i of [0, 1, 2, 3, 4]) state.visited.add(i);
    // Clear the room's own wolves and put one on the line, crouching.
    state.enemies = state.enemies.filter((e) => !(e.x >= room.x0 && e.x < room.x0 + room.w && e.y >= room.y0 && e.y < room.y0 + room.h));
    state.enemies.push({ kind: 'wolf', x: room.x0 + 7, y: py, hp: 4, state: 'hunt', winded: false, crouchDir: [1, 0] });
    state.log.length = 0;
    log(state, 'You step into the Wolf Den. A snow wolf watches you down the trail.');
    log(state, 'You hit the snow wolf for 3. It circles, low to the ground.');
    log(state, '! The snow wolf CROUCHES — it will LUNGE next turn! Sidestep, hide behind rock, or throw a torch (T).');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    // Quest done, pass changed: the player stands in the Dark Hollow beside the
    // rubble that seals the old trail, the new crack open below the Shrine.
    state.qs.done = true;
    state.qs.doneTurn = 96;
    state.qs.clueFound = true;
    p.gear.add('rope');
    p.gear.add('crampons');
    p.gear.add('lantern');
    p.hp = 16;
    state.turn = 104;
    for (let i = 0; i < 9; i += 1) state.visited.add(i);
    changePass(state);
    const room = state.rooms[7];
    // Stand by the collapsed east trail, so the orange rubble is in the middle
    // of the frame, with the new wolves and the lantern-lit dark around it.
    const px = room.x0 + 13;
    const py = room.y0 + 4;
    clearTile(state, px, py);
    p.x = px;
    p.y = py;
    state.log.length = 0;
    log(state, 'THE PASS HAS CHANGED! A rockfall seals the old trail to the Summit.');
    log(state, 'A new crack opens below the Old Shrine — and fresh wolves move into the Dark Hollow.');
    log(state, 'Quest done. Walk home: the Trailhead (Region 1).');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // The run's end: victory, home at the Trailhead, the outcome on screen.
    state.qs.done = true;
    state.qs.doneTurn = 118;
    state.qs.clueFound = true;
    p.gear.add('rope');
    p.gear.add('crampons');
    p.gear.add('lantern');
    p.gear.add('pick');
    p.kills = 5;
    p.hp = 12;
    state.turn = 132;
    for (let i = 0; i < 9; i += 1) state.visited.add(i);
    changePass(state);
    p.x = state.trailhead.x;
    p.y = state.trailhead.y;
    state.over = { won: true, cause: 'home', turns: 132 };
    state.log.length = 0;
    log(state, 'You are home. The mountain lets you go.');
    return { screen: SCREEN_OVER };
  }
  // start (and anything else): the title over the fresh world.
  state.log.length = 0;
  log(state, 'The mountain calls. Nine regions between you and the top.');
  log(state, 'Find the carved stone (?) in Pine Hollow — it tells you the true way.');
  return { screen: SCREEN_TITLE };
}
