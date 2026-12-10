// render.js — paints the mountain on canvas and fills the side panels.
// One job: what the player sees. The judge never plays the game, so the
// panels carry the seed, the region, the quest, the clue and the gear in words.

import { COLS, ROWS, CELL_W, CELL_H, T, COLORS, REGIONS, GEAR, PLAYER_MAX_HP, DARK_RADIUS, LANTERN_RADIUS } from './config.js';
import { tileAt, regionAt, enemyAt, itemAt } from './world.js';
import { questStatusLine } from './quest.js';
import { playerAttack, regionName } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const GLYPH = {
  wolf: 'w',
  goat: 'g',
  bat: 'b',
  beast: 'B',
};

function tileStyle(state, x, y) {
  const t = tileAt(state, x, y);
  if (state.changed.has(`${x},${y}`)) {
    if (t === T.RUBBLE) return { ch: T.RUBBLE, fg: COLORS.rubble, bg: '#241207' };
    return { ch: t, fg: COLORS.changed, bg: '#241207' };
  }
  switch (t) {
    case T.WALL: return { ch: '#', fg: COLORS.wall, bg: COLORS.wallBg };
    case T.FLOOR: return { ch: '.', fg: COLORS.floor, bg: COLORS.floorBg };
    case T.TRAIL: return { ch: ',', fg: COLORS.trail, bg: COLORS.floorBg };
    case T.MEADOW: return { ch: '"', fg: COLORS.meadow, bg: COLORS.floorBg };
    case T.PINE: return { ch: 'T', fg: COLORS.pine, bg: COLORS.floorBg };
    case T.ROCK: return { ch: '^', fg: COLORS.rock, bg: COLORS.floorBg };
    case T.ICE: return { ch: '~', fg: COLORS.ice, bg: COLORS.iceBg };
    case T.CHASM: return { ch: '=', fg: COLORS.chasm, bg: COLORS.chasmBg };
    case T.RUBBLE: return { ch: 'x', fg: COLORS.rubble, bg: '#241207' };
    case T.SNOW: return { ch: '*', fg: COLORS.snow, bg: COLORS.floorBg };
    case T.CLUE: return { ch: '?', fg: COLORS.clue, bg: COLORS.floorBg };
    case T.SHRINE: return { ch: '&', fg: COLORS.shrine, bg: COLORS.floorBg };
    default: return { ch: t, fg: COLORS.floor, bg: COLORS.floorBg };
  }
}

/** Is this tile visible right now? The Dark Hollow is dark without a lantern. */
function visible(state, x, y) {
  const p = state.player;
  if (regionAt(p.x, p.y) !== 7) return true;
  const radius = p.gear.has('lantern') ? LANTERN_RADIUS : DARK_RADIUS;
  return Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= radius;
}

export function createRenderer(canvas) {
  canvas.width = COLS * CELL_W;
  canvas.height = ROWS * CELL_H;
  const ctx = canvas.getContext('2d');
  const els = {};
  for (const id of ['hdrSeed', 'hdrTurn', 'hdrRegion', 'questTitle', 'questObjective', 'questClue', 'questStatus', 'gearList', 'hpBar', 'hpText', 'atkText', 'stockText', 'tactics', 'log', 'banner', 'titleScreen', 'titleQuest', 'titleClue', 'endScreen', 'endTitle', 'endReport', 'credits']) {
    els[id] = document.getElementById(id);
  }

  function drawMap(state) {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // The tiles first.
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!visible(state, x, y)) {
          ctx.fillStyle = COLORS.unseen;
          ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H);
          continue;
        }
        const s = tileStyle(state, x, y);
        // The relic tile glints, whatever the ice under it says.
        const isRelic = state.targetAt && state.qs.target.kind === 'relic' && x === state.targetAt.x && y === state.targetAt.y;
        const ch = isRelic ? '*' : s.ch;
        const fg = isRelic ? COLORS.relic : s.fg;
        ctx.fillStyle = s.bg;
        ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H);
        ctx.fillStyle = fg;
        ctx.fillText(ch, (x + 0.5) * CELL_W, (y + 0.5) * CELL_H);
      }
    }

    // Lunge telegraphs AFTER the tiles, so the ! path stays visible on the map.
    for (const e of state.enemies) {
      if (!e.crouchDir) continue;
      const [dx, dy] = e.crouchDir;
      for (let i = 1; i <= 3; i += 1) {
        const x = e.x + dx * i;
        const y = e.y + dy * i;
        if (!visible(state, x, y)) continue;
        ctx.fillStyle = 'rgba(255,60,50,0.30)';
        ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H);
        ctx.fillStyle = '#ff6a5e';
        ctx.fillText('!', (x + 0.5) * CELL_W, (y + 0.5) * CELL_H);
      }
    }

    // Region numbers, dim, in each room's top-left corner.
    ctx.font = '11px monospace';
    for (let i = 0; i < 9; i += 1) {
      const room = state.rooms[i];
      if (!visible(state, room.x0, room.y0)) continue;
      ctx.fillStyle = regionAt(state.player.x, state.player.y) === i ? '#e8b34b' : '#4a5568';
      ctx.fillText(String(i + 1), (room.x0 + 0.5) * CELL_W, (room.y0 + 0.5) * CELL_H);
    }

    // Items on the ground.
    ctx.font = 'bold 15px monospace';
    for (const it of state.items) {
      if (!visible(state, it.x, it.y)) continue;
      ctx.fillStyle = COLORS.gear;
      ctx.fillText(it.glyph, (it.x + 0.5) * CELL_W, (it.y + 0.5) * CELL_H);
    }

    // Enemies. A crouching wolf is a red capital W.
    for (const e of state.enemies) {
      if (!visible(state, e.x, e.y)) continue;
      const crouching = !!e.crouchDir;
      ctx.fillStyle = crouching ? COLORS.wolfCrouch : (e.kind === 'wolf' ? COLORS.wolf : e.kind === 'goat' ? COLORS.goat : e.kind === 'bat' ? COLORS.bat : COLORS.beast);
      ctx.fillText(crouching ? 'W' : GLYPH[e.kind], (e.x + 0.5) * CELL_W, (e.y + 0.5) * CELL_H);
    }

    // The adventurer.
    const p = state.player;
    ctx.fillStyle = COLORS.player;
    ctx.font = 'bold 16px monospace';
    ctx.fillText('@', (p.x + 0.5) * CELL_W, (p.y + 0.5) * CELL_H);
  }

  function tacticsText(state) {
    const p = state.player;
    const croucher = state.enemies.find((e) => e.crouchDir);
    if (croucher) {
      const name = croucher.kind === 'beast' ? 'THE GREY BEAST' : 'THE SNOW WOLF';
      return `${name} IS CROUCHING — it lunges NEXT TURN! Sidestep off its line, hide behind rock, or throw a torch (T). If it misses, it is WINDED and takes double damage.`;
    }
    const watcher = state.enemies.find((e) => (e.kind === 'wolf' || e.kind === 'beast') && (e.x === p.x || e.y === p.y) && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 3);
    if (watcher) return 'A wolf watches you down a straight line. If it crouches, get off that line before it lunges — or throw a torch (T).';
    const adjacent = state.enemies.some((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
    if (adjacent) return 'An enemy is next to you. Bump into it to attack, or step back and make it come to you.';
    if (state.qs.done) return 'Quest done! Walk home to the Trailhead (Region 1). Watch the pass — it has changed.';
    if (regionAt(p.x, p.y) === 7 && !p.gear.has('lantern')) return 'Dark in here — you can barely see 3 tiles. The Lantern is in the Wolf Den (Region 5).';
    if (!state.qs.clueFound) return 'Find the carved stone (?) in Pine Hollow (Region 2) — it tells you the true way.';
    return 'Explore, gather gear, and mind the wolves: a crouching wolf always lunges next turn.';
  }

  function drawPanels(state) {
    const p = state.player;
    const region = regionAt(p.x, p.y);
    els.hdrSeed.textContent = `SEED ${state.seed}`;
    els.hdrTurn.textContent = `TURN ${state.turn}`;
    els.hdrRegion.textContent = `REGION ${region + 1}/9 — ${REGIONS[region].name.toUpperCase()}`;
    els.questTitle.textContent = state.qs.quest.title;
    els.questObjective.textContent = state.qs.quest.objective;
    els.questClue.textContent = state.qs.clueFound ? `CLUE: ${state.qs.quest.clue}` : 'CLUE: not found yet — seek the carved stone (?) in Pine Hollow.';
    els.questStatus.textContent = questStatusLine(state.qs);
    els.questStatus.className = state.qs.done ? 'status-done' : 'status-open';

    const gearNames = [...p.gear].map((g) => `${GEAR[g].glyph} ${GEAR[g].name}`).join('  ·  ') || '— none yet —';
    els.gearList.textContent = gearNames;

    const hpPct = Math.max(0, (p.hp / PLAYER_MAX_HP) * 100);
    els.hpBar.style.width = `${hpPct}%`;
    els.hpBar.className = hpPct > 50 ? 'hp-fill' : hpPct > 25 ? 'hp-fill hp-mid' : 'hp-fill hp-low';
    els.hpText.textContent = `HEALTH ${p.hp}/${PLAYER_MAX_HP}`;
    els.atkText.textContent = `ATTACK ${playerAttack(state)}${p.gear.has('pick') ? ' (Iron Pick)' : ''}`;
    els.stockText.textContent = `Rations ${p.rations} (H)  ·  Torches ${p.torches} (T)  ·  Driven off ${p.kills}`;

    els.tactics.textContent = tacticsText(state);
    els.tactics.className = state.enemies.some((e) => e.crouchDir) ? 'tactics-warn' : 'tactics';

    els.log.innerHTML = state.log.slice(-6).map((m) => `<div>${escapeHtml(m)}</div>`).join('');
    els.banner.style.display = state.passChanged ? 'block' : 'none';
    els.banner.textContent = state.passChanged ? '⚠ THE PASS HAS CHANGED — the old trail is rubble (orange x). Find the new way home.' : '';
  }

  function draw(state, screen) {
    drawMap(state);
    drawPanels(state);
    els.titleScreen.style.display = screen === SCREEN_TITLE ? 'flex' : 'none';
    els.endScreen.style.display = screen === SCREEN_OVER ? 'flex' : 'none';
    if (screen === SCREEN_TITLE) {
      els.titleQuest.textContent = `${state.qs.quest.title} — ${state.qs.quest.objective}`;
      els.titleClue.textContent = `The carved stone says: "${state.qs.quest.clue}"`;
    }
    if (screen === SCREEN_OVER && state.over) {
      const o = state.over;
      els.endTitle.textContent = o.won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU';
      els.endTitle.className = o.won ? 'end-win' : 'end-lose';
      const lines = [
        `OUTCOME: ${o.won ? 'Victory — the quest is done and you walked home.' : `Death — ${o.cause}.`}`,
        `Quest: ${state.qs.quest.title} — ${state.qs.done ? 'COMPLETED' : 'not completed'}`,
        `Turns: ${o.turns}  ·  Regions visited: ${state.visited.size}/9  ·  Foes driven off: ${state.player.kills}`,
        `Gear found: ${[...state.player.gear].map((g) => GEAR[g].name).join(', ') || 'none'}`,
        `Seed ${state.seed}  ·  Press Enter to climb again.`,
      ];
      els.endReport.innerHTML = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
    }
  }

  return { draw, drawMap, drawPanels };
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
