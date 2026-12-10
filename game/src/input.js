// Keyboard input: one job — turn key presses into game actions.
// Arrows / WASD / hjkl move; E eats; F/S/O/T answer a wolf; Enter starts;
// R climbs again after the run ends.
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_ENCOUNTER, SCREEN_OVER } from './game.js';

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function createInput(state, hooks) {
  const onKey = (event) => {
    const key = event.key;
    if (state.screen === SCREEN_TITLE && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      hooks.start();
      return;
    }
    if (state.screen === SCREEN_OVER && (key === 'r' || key === 'R')) {
      hooks.restart();
      return;
    }
    if (state.screen === SCREEN_ENCOUNTER) {
      const lower = key.toLowerCase();
      if (['f', 's', 'o', 't'].includes(lower)) {
        event.preventDefault();
        hooks.encounter(lower);
      }
      return;
    }
    if (state.screen !== SCREEN_PLAY) return;
    if (MOVES[key]) {
      event.preventDefault();
      const [dx, dy] = MOVES[key];
      hooks.move(dx, dy);
      return;
    }
    if (key === 'e' || key === 'E') {
      event.preventDefault();
      hooks.eat();
    }
  };
  window.addEventListener('keydown', onKey);
  return { destroy() { window.removeEventListener('keydown', onKey); } };
}
