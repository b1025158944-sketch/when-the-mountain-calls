// combat.js — turns, fighting, and the enemy minds. One job: what a turn does.
// The heart of the game is the snow wolf: an ordinary enemy with a telegraphed
// lunge. It crouches one turn (you see the ! and the warning), then lunges in a
// straight line the next. Sidestep, hide behind rock, or throw a torch — or eat 6.

import { T, PLAYER_ATK, PICK_BONUS, RATION_HEAL, REST_HEAL, WOLF_ATK, WOLF_LUNGE_ATK, WOLF_LUNGE_RANGE, GOAT_ATK, BAT_ATK, BEAST_ATK } from './config.js';
import { tileAt, isPassableTile, enemyAt, itemAt, regionAt, log, changePass } from './world.js';
import { GEAR } from './config.js';

export function playerAttack(state) {
  return PLAYER_ATK + (state.player.gear.has('pick') ? PICK_BONUS : 0);
}

function attackName(kind) {
  if (kind === 'wolf') return 'the snow wolf';
  if (kind === 'goat') return 'the rock goat';
  if (kind === 'bat') return 'the cave bat';
  return 'the Grey Beast';
}

function enemyAttack(kind) {
  if (kind === 'wolf') return WOLF_ATK;
  if (kind === 'goat') return GOAT_ATK;
  if (kind === 'bat') return BAT_ATK;
  return BEAST_ATK;
}

/** Damage the player; death ends the run with its outcome. */
export function hurtPlayer(state, dmg, cause) {
  state.player.hp -= dmg;
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.over = { won: false, cause, turns: state.turn };
    log(state, `You fall. ${cause}`);
  }
}

/** The player attacks the enemy in front of them. A winded enemy takes double. */
export function playerStrike(state, enemy) {
  let dmg = playerAttack(state);
  if (enemy.winded) {
    dmg *= 2;
    log(state, `You strike the winded ${attackName(enemy.kind)} for ${dmg}!`);
    enemy.winded = false;
  } else {
    log(state, `You hit ${attackName(enemy.kind)} for ${dmg}.`);
  }
  enemy.hp -= dmg;
  if (enemy.hp <= 0) {
    state.enemies.splice(state.enemies.indexOf(enemy), 1);
    state.player.kills += 1;
    log(state, `${attackName(enemy.kind)} is driven off. (${state.player.kills} driven off)`);
    if (enemy.kind === 'beast') completeQuest(state, 'beast');
  }
}

/** Pick up whatever lies on the player's tile. */
function pickup(state) {
  const it = itemAt(state, state.player.x, state.player.y);
  if (!it) return;
  state.items.splice(state.items.indexOf(it), 1);
  if (it.kind === 'ration') {
    state.player.rations += 1;
    log(state, 'Picked up a ration. (H to eat one, heals 6.)');
  } else if (it.kind === 'torch') {
    state.player.torches += 1;
    log(state, 'Picked up a torch. (T to throw one at a wolf.)');
  } else {
    state.player.gear.add(it.kind);
    log(state, `Picked up the ${GEAR[it.kind].name}. ${GEAR[it.kind].desc}`);
  }
}

/** Step onto the clue stone: the true clue is read, and the quest panel fills in. */
function readClue(state) {
  if (state.qs.clueFound) return;
  if (state.player.x === state.clueAt.x && state.player.y === state.clueAt.y) {
    state.qs.clueFound = true;
    log(state, `The carved stone reads: "${state.qs.quest.clue}"`);
  }
}

/** Stand on the quest target and settle it. */
function tryQuest(state) {
  const qs = state.qs;
  if (qs.done) return;
  const p = state.player;
  if (qs.target.kind === 'relic' && state.targetAt && p.x === state.targetAt.x && p.y === state.targetAt.y) {
    if (!p.gear.has('crampons')) return; // unreachable anyway: ice slides you past
    completeQuest(state, 'relic');
  } else if (qs.target.kind === 'shrine' && state.targetAt && p.x === state.targetAt.x && p.y === state.targetAt.y) {
    if (!p.gear.has('lantern')) {
      log(state, 'The shrine runes are dark. You need lantern-light to read them.');
      return;
    }
    completeQuest(state, 'curse');
  }
}

export function completeQuest(state, kind) {
  const qs = state.qs;
  if (qs.done) return;
  qs.done = true;
  qs.doneTurn = state.turn;
  if (kind === 'relic') log(state, 'You lift the Sun Relic from the ice. It is warm as a coal.');
  else if (kind === 'curse') log(state, 'In lantern-light you speak the old word. The curse breaks like thin ice.');
  else log(state, 'The Grey Beast turns and runs for the high crags. The pass is yours.');
  log(state, 'Now walk home: the Trailhead (Region 1).');
  changePass(state);
}

/** Move the player one step; ice slides you on without crampons. Returns true if a turn passed. */
export function movePlayer(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    playerStrike(state, foe);
    return true;
  }
  if (!isPassableTile(state, nx, ny)) {
    const t = tileAt(state, nx, ny);
    if (t === T.CHASM) log(state, 'A black chasm. You need the Rope to cross.');
    else if (t === T.RUBBLE) log(state, 'Rubble blocks the way — the pass changed here.');
    else log(state, 'Blocked.');
    return false;
  }
  p.x = nx;
  p.y = ny;
  // Ice without crampons: you slide on in the same direction until solid ground.
  if (tileAt(state, p.x, p.y) === T.ICE && !p.gear.has('crampons')) {
    while (true) {
      const sx = p.x + dx;
      const sy = p.y + dy;
      if (tileAt(state, sx, sy) !== T.ICE || !isPassableTile(state, sx, sy) || enemyAt(state, sx, sy)) break;
      p.x = sx;
      p.y = sy;
    }
    log(state, 'You slide across the ice — no crampons, no stopping!');
  }
  afterPlayerStep(state);
  return true;
}

function afterPlayerStep(state) {
  const p = state.player;
  const region = regionAt(p.x, p.y);
  if (!state.visited.has(region)) {
    state.visited.add(region);
    log(state, `Region ${region + 1} — ${regionName(region)}.`);
  }
  pickup(state);
  readClue(state);
  tryQuest(state);
  // Home with the quest done: the run ends in victory.
  if (state.qs.done && region === 0 && p.x === state.trailhead.x && p.y === state.trailhead.y) {
    state.over = { won: true, cause: 'home', turns: state.turn };
    log(state, 'You are home. The mountain lets you go.');
  }
}

export function regionName(idx) {
  const names = ['Trailhead', 'Pine Hollow', 'Goat Crags', 'Frozen Tarn', 'Wolf Den', 'Old Shrine', 'Chasm Crossing', 'Dark Hollow', 'The Summit'];
  return names[idx];
}

export function waitTurn(state) {
  log(state, 'You wait, listening to the mountain.');
  return true;
}

export function restTurn(state) {
  const p = state.player;
  const near = state.enemies.some((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 2);
  if (near) {
    log(state, 'Too close to danger to rest.');
    return false;
  }
  if (p.hp >= 20) {
    log(state, 'You are already hale. No need to rest.');
    return false;
  }
  p.hp = Math.min(20, p.hp + REST_HEAL);
  log(state, `You rest a turn and catch your breath. (+${REST_HEAL} health)`);
  return true;
}

export function eatRation(state) {
  const p = state.player;
  if (p.rations <= 0) {
    log(state, 'No rations left.');
    return false;
  }
  if (p.hp >= 20) {
    log(state, 'You are already hale. Save the ration.');
    return false;
  }
  p.rations -= 1;
  p.hp = Math.min(20, p.hp + RATION_HEAL);
  log(state, `You eat a ration. (+${RATION_HEAL} health, ${p.rations} left)`);
  return true;
}

/** Throw a torch at the nearest wolf or beast within 4 tiles: it flees, dropping its crouch. */
export function throwTorch(state) {
  const p = state.player;
  if (p.torches <= 0) {
    log(state, 'No torches left.');
    return false;
  }
  let best = null;
  let bestD = 99;
  for (const e of state.enemies) {
    if (e.kind !== 'wolf' && e.kind !== 'beast') continue;
    const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (d <= 4 && d < bestD) {
      best = e;
      bestD = d;
    }
  }
  if (!best) {
    log(state, 'No wolf or beast in torch range (4 tiles).');
    return false;
  }
  p.torches -= 1;
  best.crouchDir = null;
  best.state = 'flee';
  best.hp -= 2;
  log(state, `You throw a torch! ${attackName(best.kind)} yelps and flees into the dark.`);
  if (best.hp <= 0) {
    state.enemies.splice(state.enemies.indexOf(best), 1);
    state.player.kills += 1;
    if (best.kind === 'beast') completeQuest(state, 'beast');
  }
  return true;
}

// ---- enemy turns ----

function clearPath(state, x0, y0, x1, y1) {
  const dx = Math.sign(x1 - x0);
  const dy = Math.sign(y1 - y0);
  let x = x0;
  let y = y0;
  while (x !== x1 || y !== y1) {
    x += dx;
    y += dy;
    if (x === x1 && y === y1) break;
    if (!isPassableTile(state, x, y) || enemyAt(state, x, y)) return false;
  }
  return true;
}

function stepToward(state, e, tx, ty) {
  const dx = Math.sign(tx - e.x);
  const dy = Math.sign(ty - e.y);
  const options = [];
  if (dx !== 0) options.push([dx, 0]);
  if (dy !== 0) options.push([0, dy]);
  if (options.length === 2 && Math.abs(tx - e.x) < Math.abs(ty - e.y)) options.reverse();
  for (const [sx, sy] of options) {
    const nx = e.x + sx;
    const ny = e.y + sy;
    if (isPassableTile(state, nx, ny) && !enemyAt(state, nx, ny) && !(nx === state.player.x && ny === state.player.y)) {
      e.x = nx;
      e.y = ny;
      return true;
    }
  }
  return false;
}

function wolfTurn(state, e) {
  const p = state.player;
  const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
  if (e.winded) {
    e.winded = false;
    log(state, 'The wolf is winded from its missed lunge — it stands open!');
    return;
  }
  // The telegraph fires: the crouched wolf lunges in a straight line.
  if (e.crouchDir) {
    const [dx, dy] = e.crouchDir;
    e.crouchDir = null;
    let hit = false;
    for (let i = 0; i < WOLF_LUNGE_RANGE; i += 1) {
      const nx = e.x + dx;
      const ny = e.y + dy;
      if (nx === p.x && ny === p.y) {
        hurtPlayer(state, e.kind === 'beast' ? WOLF_LUNGE_ATK + 2 : WOLF_LUNGE_ATK, `the ${e.kind === 'beast' ? 'Grey Beast' : 'snow wolf'}'s lunge`);
        log(state, `The ${e.kind === 'beast' ? 'Grey Beast' : 'snow wolf'} LUNGES and catches you! (-${e.kind === 'beast' ? WOLF_LUNGE_ATK + 2 : WOLF_LUNGE_ATK})`);
        hit = true;
        break;
      }
      if (!isPassableTile(state, nx, ny) || enemyAt(state, nx, ny)) break;
      e.x = nx;
      e.y = ny;
    }
    if (!hit) {
      e.winded = true;
      log(state, `The ${e.kind === 'beast' ? 'Grey Beast' : 'snow wolf'} lunges past you and is WINDED — hit it now, it takes double!`);
    }
    return;
  }
  if (e.state === 'flee') {
    // Run three tiles away from the player, then go back to hunting.
    for (let i = 0; i < 3; i += 1) stepToward(state, e, e.x + Math.sign(e.x - p.x) * 5, e.y + Math.sign(e.y - p.y) * 5);
    e.state = 'hunt';
    return;
  }
  if (d === 1) {
    hurtPlayer(state, enemyAttack(e.kind), attackName(e.kind));
    log(state, `${attackName(e.kind)} bites you. (-${enemyAttack(e.kind)})`);
    return;
  }
  // Telegraph: a straight line, 2-3 away, clear path — the wolf crouches.
  const straight = (e.x === p.x && d >= 2 && d <= WOLF_LUNGE_RANGE) || (e.y === p.y && d >= 2 && d <= WOLF_LUNGE_RANGE);
  if (straight && clearPath(state, e.x, e.y, p.x, p.y)) {
    const roll = state.rng();
    if (roll < 0.6) {
      e.crouchDir = [Math.sign(p.x - e.x), Math.sign(p.y - e.y)];
      log(state, `! The ${e.kind === 'beast' ? 'Grey Beast' : 'snow wolf'} CROUCHES — it will LUNGE next turn! Sidestep, hide behind rock, or throw a torch (T).`);
      return;
    }
  }
  if (d <= 6) stepToward(state, e, p.x, p.y);
  else {
    // Wander.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[Math.floor(state.rng() * 4)];
    if (isPassableTile(state, e.x + dx, e.y + dy) && !enemyAt(state, e.x + dx, e.y + dy)) {
      e.x += dx;
      e.y += dy;
    }
  }
}

function goatTurn(state, e) {
  const p = state.player;
  const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
  if (d === 1) {
    hurtPlayer(state, GOAT_ATK, 'the rock goat');
    log(state, `The rock goat butts you. (-${GOAT_ATK})`);
    return;
  }
  if (d <= 5) stepToward(state, e, p.x, p.y);
}

function batTurn(state, e) {
  const p = state.player;
  const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
  if (d === 1) {
    hurtPlayer(state, BAT_ATK, 'the cave bat');
    log(state, `The cave bat nips you. (-${BAT_ATK})`);
    return;
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [dx, dy] = dirs[Math.floor(state.rng() * 4)];
  if (isPassableTile(state, e.x + dx, e.y + dy) && !enemyAt(state, e.x + dx, e.y + dy) && !(e.x + dx === p.x && e.y + dy === p.y)) {
    e.x += dx;
    e.y += dy;
  }
}

/** Every living enemy takes its turn. */
export function enemiesTurn(state) {
  for (const e of [...state.enemies]) {
    if (state.over) break;
    if (e.kind === 'wolf' || e.kind === 'beast') wolfTurn(state, e);
    else if (e.kind === 'goat') goatTurn(state, e);
    else batTurn(state, e);
  }
}

/** One full turn: the player's action, then the enemies. */
export function doTurn(state, action) {
  if (state.over) return;
  let acted = false;
  if (action.type === 'move') acted = movePlayer(state, action.dx, action.dy);
  else if (action.type === 'wait') acted = waitTurn(state);
  else if (action.type === 'rest') acted = restTurn(state);
  else if (action.type === 'ration') acted = eatRation(state);
  else if (action.type === 'torch') acted = throwTorch(state);
  if (!acted || state.over) return;
  state.turn += 1;
  enemiesTurn(state);
}
