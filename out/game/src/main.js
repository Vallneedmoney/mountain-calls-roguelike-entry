// Boot and the one loop: the game is turn-based, so each frame only paints
// what is there; key presses drive the turns.
//
// ?seed=N fixes the pass. ?shot=start|encounter|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createGame, startRun, move, eatRation, encounterKey, SCREEN_TITLE, SCREEN_OVER } from './game.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createGame(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  // Lazy import: the shot stager only runs for screenshots.
  import('./shots.js').then(({ stageShot }) => {
    startRun(state);
    const scene = stageShot(name, state);
    let painted = 0;
    function paint() {
      renderer.draw(state);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    }
    // The stager may leave the encounter open or the run over: draw the
    // screen the state actually holds, not the one the name asked for.
    void scene;
    requestAnimationFrame(paint);
  });
}

function runGame() {
  const input = createInput(state, {
    start() {
      startRun(state);
      announce(`Playing. Seed ${seed}. Find the clue, then the quest.`);
    },
    move(dx, dy) {
      move(state, dx, dy);
      if (state.screen === SCREEN_OVER) {
        announce(state.outcome.won ? 'You are down. The climb is done.' : `You died — ${state.outcome.cause}.`);
      }
    },
    eat() {
      eatRation(state);
    },
    encounter(key) {
      encounterKey(state, key);
    },
    restart() {
      window.location.reload();
    },
  });
  void input;

  function frame() {
    requestAnimationFrame(frame);
    renderer.draw(state);
  }
  announce('Nine Gates of the Pass. Press Enter to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
