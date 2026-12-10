// input.js — keyboard (and click) turns. One job: turn keys into actions.
// Arrows / WASD move, . or Space waits, R rests, H eats a ration, T throws a
// torch, Enter confirms, P pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas, onTileClick) {
  const queue = [];
  let actions = 0;

  function onKey(e) {
    if (e.repeat) return;
    if (MOVES[e.code]) {
      e.preventDefault();
      queue.push({ type: 'move', dx: MOVES[e.code][0], dy: MOVES[e.code][1] });
    } else if (e.code === 'Period' || e.code === 'Space') {
      e.preventDefault();
      queue.push({ type: 'wait' });
    } else if (e.code === 'KeyR') {
      queue.push({ type: 'rest' });
    } else if (e.code === 'KeyH') {
      queue.push({ type: 'ration' });
    } else if (e.code === 'KeyT') {
      queue.push({ type: 'torch' });
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      actions |= ACTION_CONFIRM;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      actions |= ACTION_PAUSE;
    }
  }

  function onClick(e) {
    if (!onTileClick) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * 60);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * 30);
    onTileClick(x, y);
  }

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('click', onClick);

  return {
    /** Drain the queued actions (one per frame at most is handled by the caller). */
    takeAction() {
      return queue.shift() || null;
    },
    hasQueued() {
      return queue.length > 0;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
