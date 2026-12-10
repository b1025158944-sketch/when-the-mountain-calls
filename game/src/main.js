// main.js — boot and the one loop. The game is turn-based, so the loop only
// reads input, spends one turn per action, and paints what is there.
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { createWorld } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import { doTurn } from './combat.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const pausedEl = document.getElementById('paused');
let state = createWorld(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let paused = false;
  const input = createInput(canvas, (x, y) => {
    if (screen !== SCREEN_PLAY || paused || state.over) return;
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0)) {
      doTurn(state, { type: 'move', dx, dy });
      afterTurn();
    }
  });

  function startGame() {
    state = createWorld(Math.floor(Math.random() * 4294967296));
    screen = SCREEN_PLAY;
    paused = false;
    pausedEl.style.display = 'none';
    announce(`Playing. ${state.qs.quest.title}. ${state.qs.quest.objective}`);
  }

  function afterTurn() {
    if (state.over) {
      screen = SCREEN_OVER;
      announce(state.over.won ? 'Victory. You are home.' : `You died. ${state.over.cause}.`);
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (paused) {
        paused = false;
        pausedEl.style.display = 'none';
      }
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      paused = !paused;
      pausedEl.style.display = paused ? 'flex' : 'none';
    }
    if (screen === SCREEN_PLAY && !paused) {
      const action = input.takeAction();
      if (action) {
        doTurn(state, action);
        afterTurn();
      }
    }
    renderer.draw(state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !paused) {
      paused = true;
      pausedEl.style.display = 'flex';
    }
  });

  announce('When the Mountain Calls. Press Enter to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
