// The screenshot scenes behind ?shot=start|encounter|return|end. Each one
// plays the real rules forward from a fresh world, steered by a simple
// autopilot (breadth-first path to the next objective, eat when hurt, answer
// a wolf with food when it can spare it), so every frame is what a real
// climb looks like and the same seed always gives the same frame.
import { COLS, ROWS } from './config.js';
import { walkable } from './world.js';
import {
  SCREEN_PLAY, SCREEN_ENCOUNTER, SCREEN_OVER, move, eatRation, encounterKey,
} from './game.js';

const MAX_STEPS = 2000;

// Breadth-first path from the player to a tile. With avoidFoes the path
// steps around foes (a climber walks around a wolf); without it, a foe on
// the way is a fight, not a wall — step onto it and the bump is an attack.
// The one exception either way: a wight without cold iron cannot be hurt
// at all, so the autopilot must go around it (it cannot).
function findPath(state, tx, ty, avoidFoes) {
  const world = state.world;
  const seen = new Map();
  const queue = [{ x: state.player.x, y: state.player.y }];
  seen.set(`${state.player.x},${state.player.y}`, null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let node = cur;
      while (node) {
        path.unshift(node);
        node = seen.get(`${node.x},${node.y}`);
      }
      return path.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (!walkable(world, nx, ny, state.gear)) continue;
      const foe = world.enemies.find((e) => e.hp > 0 && e.x === nx && e.y === ny);
      if (foe && foe.kind === 'wight' && !state.gear.charm) continue;
      if (foe && avoidFoes && !(nx === tx && ny === ty)) continue;
      seen.set(key, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

// Walk one step along the path; answer a wolf, eat when hurt. When
// fightAdjacent is set, a foe standing next to you gets hit instead of
// walked around — detouring forever while it chews on you is how climbs end.
function stepToward(state, tx, ty, fightAdjacent) {
  if (state.screen === SCREEN_ENCOUNTER) {
    if (state.gear.rations >= 2 && state.hp >= 12) encounterKey(state, 'o');
    else if (state.gear.torch > 0) encounterKey(state, 't');
    else encounterKey(state, 'f');
    return true;
  }
  if (state.screen !== SCREEN_PLAY) return false;
  if (state.hp < 14 && state.gear.rations > 0) eatRation(state);
  if (state.screen !== SCREEN_PLAY) return false;
  if (fightAdjacent) {
    const adjacent = state.world.enemies.find(
      (e) => e.hp > 0 && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1
        && !(e.kind === 'wight' && !state.gear.charm),
    );
    if (adjacent) {
      move(state, adjacent.x - state.player.x, adjacent.y - state.player.y);
      return true;
    }
  }
  const path = findPath(state, tx, ty, true) ?? findPath(state, tx, ty, false);
  if (!path || path.length === 0) return false;
  const next = path[0];
  move(state, next.x - state.player.x, next.y - state.player.y);
  return true;
}

// Drive the autopilot at one objective until it stands on it (or dies).
// If the distance stops shrinking, the way is blocked by something that
// has to be fought — stop detouring and hit it.
function driveTo(state, tx, ty, budget) {
  let steps = 0;
  let lastDist = Math.abs(tx - state.player.x) + Math.abs(ty - state.player.y);
  let stuck = 0;
  while (steps < budget) {
    if (state.screen === SCREEN_OVER) return false;
    if (state.player.x === tx && state.player.y === ty) return true;
    const fight = stuck >= 5;
    if (!stepToward(state, tx, ty, fight)) return false;
    steps += 1;
    const dist = Math.abs(tx - state.player.x) + Math.abs(ty - state.player.y);
    if (dist < lastDist) {
      lastDist = dist;
      stuck = 0;
    } else {
      stuck += 1;
    }
  }
  return state.player.x === tx && state.player.y === ty;
}

// The next thing the climb needs, in pass order.
function nextObjective(state) {
  const world = state.world;
  const itemAt = (kind) => world.items.find((it) => it.kind === kind);
  if (!state.gear.rope && itemAt('rope')) return { x: itemAt('rope').x, y: itemAt('rope').y, what: 'rope' };
  if (!state.clueFound) return { x: world.clue.x, y: world.clue.y, what: 'clue' };
  if (!state.gear.charm && itemAt('charm')) return { x: itemAt('charm').x, y: itemAt('charm').y, what: 'charm' };
  if (!state.gear.lantern && itemAt('lantern')) return { x: itemAt('lantern').x, y: itemAt('lantern').y, what: 'lantern' };
  return { x: world.target.x, y: world.target.y, what: 'target' };
}

// Play the climb up to the quest's end: gear, clue, target. Returns true
// when the quest is done and the pass has changed.
function playToQuestDone(state) {
  let guard = 0;
  while (!state.questDone && guard < MAX_STEPS) {
    if (state.screen === SCREEN_OVER) return false;
    const obj = nextObjective(state);
    if (state.world.quest.key === 'beast' && obj.what === 'target') {
      // The beast is a foe: fight it from beside it.
      const beast = state.world.enemies.find((e) => e.kind === 'beast' && e.hp > 0);
      if (!beast) return false;
      const spot = findPath(state, beast.x, beast.y, false);
      if (!spot) return false;
      // Step next to it, then bump it until it falls.
      let steps = 0;
      while (state.screen === SCREEN_PLAY && steps < 400) {
        const d = Math.abs(beast.x - state.player.x) + Math.abs(beast.y - state.player.y);
        if (d === 1) {
          move(state, beast.x - state.player.x, beast.y - state.player.y);
        } else if (!stepToward(state, beast.x, beast.y, false)) {
          break;
        }
        steps += 1;
        if (state.questDone || state.screen === SCREEN_OVER) break;
      }
      if (state.questDone) break;
      return false;
    }
    if (!driveTo(state, obj.x, obj.y, 400)) return false;
    guard += 1;
  }
  return state.questDone && state.screen !== SCREEN_OVER;
}

// Play the whole climb: gear, clue, target, then back to the Trailhead.
function playFullClimb(state) {
  if (!playToQuestDone(state)) return false;
  // The way back: walk the pass home.
  return driveTo(state, state.world.playerStart.x, state.world.playerStart.y, 800);
}

export function stageShot(name, state) {
  if (name === 'encounter') {
    // Hunt the nearest wolf until it stops you.
    let steps = 0;
    while (state.screen === SCREEN_PLAY && steps < 500) {
      const wolf = state.world.enemies.find((e) => e.kind === 'wolf' && e.hp > 0);
      if (!wolf) break;
      if (!stepToward(state, wolf.x, wolf.y)) break;
      steps += 1;
    }
    return { screen: state.screen === SCREEN_ENCOUNTER ? SCREEN_ENCOUNTER : SCREEN_PLAY };
  }
  if (name === 'return') {
    // Finish the quest, then walk back to the changed gate — the frame
    // shows the player beside the rockfall and the goat trail, with the
    // RETURN banner in the HUD and the change in the log.
    if (!playToQuestDone(state)) return { screen: state.screen };
    const trail = state.world.gates.find((g) => g.goatTrail);
    if (trail) driveTo(state, trail.x - 1, trail.y, 400);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    playFullClimb(state);
    return { screen: state.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  // start: walk toward the clue a little way — a live frame, mid-climb.
  let steps = 0;
  while (state.screen === SCREEN_PLAY && steps < 40) {
    if (!stepToward(state, state.world.clue.x, state.world.clue.y)) break;
    steps += 1;
  }
  return { screen: SCREEN_PLAY };
}
