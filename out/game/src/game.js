// The turn engine: one move is one turn, and every turn the mountain
// answers. One job: the state machine — title, play, encounter, over —
// and what each move does to it.
import {
  PLAYER_HP, RATION_HEAL, HUNGER_EVERY, REGIONS, QUESTS,
  T_WALL, T_ROCK, T_STREAM, T_BRIDGE, T_PINE, T_GATE,
  G_CLUE,
} from './config.js';
import { createRandom } from './random.js';
import { createWorld, regionAt, tileAt, walkable, applyReturnChange } from './world.js';
import { playerAttack, foeAttack, stepEnemy, resolveEncounter } from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ENCOUNTER = 'encounter';
export const SCREEN_OVER = 'over';

export function createGame(seed) {
  const rng = createRandom(seed);
  const world = createWorld(seed, rng);
  const quest = world.quest;
  const state = {
    seed,
    rng,
    world,
    screen: SCREEN_TITLE,
    phase: 'out',
    player: { ...world.playerStart },
    hp: PLAYER_HP,
    maxHp: PLAYER_HP,
    gear: { rope: false, charm: false, lantern: false, torch: 0, rations: 1 },
    clueFound: false,
    questDone: false,
    hasRelic: false,
    kills: 0,
    turns: 0,
    region: 1,
    visited: new Set([1]),
    encounter: null,
    outcome: null,
    lastHit: null,
    log: [],
  };
  state.log.push(`Seed ${seed}. Quest: ${quest.name} — ${quest.brief}`);
  state.log.push(`Rumour: a shepherd swears ${quest.targetName} lies in ${REGIONS[world.decoys[0] - 1].name}.`);
  state.log.push(`Rumour: a crow caws that it lies in ${REGIONS[world.decoys[1] - 1].name}.`);
  state.log.push('Only the standing stone in the Cairn Field tells the truth. Find it.');
  state.log.push('Arrows / WASD to move. E eats a ration. Enter begins.');
  return state;
}

export function startRun(state) {
  state.screen = SCREEN_PLAY;
  state.log.push('You shoulder your pack at the Trailhead. The mountain calls.');
}

function die(state, cause) {
  state.screen = SCREEN_OVER;
  state.outcome = {
    won: false,
    cause,
    text: `The run ends in Region ${state.region}, ${REGIONS[state.region - 1].name}, after ${state.turns} turns.`,
  };
  state.log.push(`You die — ${cause}.`);
}

function completeQuest(state) {
  state.questDone = true;
  state.phase = 'back';
  state.log.push(state.world.quest.doneLine);
  state.log.push('THE PASS HAS CHANGED — the way back will not be the way up.');
  for (const note of applyReturnChange(state.world, state.rng)) state.log.push(note);
}

function checkDeath(state) {
  if (state.hp > 0) return false;
  die(state, state.lastHit ? `slain by ${state.lastHit}` : 'the mountain itself');
  return true;
}

function enemyTurns(state) {
  for (const foe of state.world.enemies.slice()) {
    if (foe.hp <= 0) continue;
    stepEnemy(state.world, state, foe, state.rng);
    if (state.hp <= 0) break;
  }
  state.world.enemies = state.world.enemies.filter((e) => e.hp > 0);
}

function bumpText(tile) {
  if (tile === T_WALL) return 'The mountain wall does not move.';
  if (tile === T_ROCK) return 'A boulder blocks the way.';
  if (tile === T_PINE) return 'A pine stands in the way, roots deep as the mountain.';
  if (tile === T_STREAM) return 'Black water, fast and cold. No crossing here.';
  if (tile === T_BRIDGE) return 'The bridge is broken — a rope would hold you across.';
  return 'You cannot go that way.';
}

export function move(state, dx, dy) {
  if (state.screen !== SCREEN_PLAY) return;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const tile = tileAt(state.world, nx, ny);

  // Bump combat: stepping into a foe is an attack. One attack a turn each —
  // the foe answers on its own turn, not twice.
  const foe = state.world.enemies.find((e) => e.hp > 0 && e.x === nx && e.y === ny);
  if (foe) {
    const hit = playerAttack(state, foe);
    state.log.push(hit.text);
    state.turns += 1;
    if (hit.killed) {
      state.world.enemies = state.world.enemies.filter((e) => e !== foe);
      if (foe.kind === 'beast') {
        state.log.push('The Grey Beast is driven out. The pass breathes again.');
        completeQuest(state);
      }
    }
    if (checkDeath(state)) return;
    enemyTurns(state);
    checkDeath(state);
    return;
  }

  if (!walkable(state.world, nx, ny, state.gear)) {
    state.log.push(bumpText(tile));
    return;
  }

  state.player.x = nx;
  state.player.y = ny;
  state.turns += 1;

  // Hunger: the climb is long.
  if (state.turns % HUNGER_EVERY === 0) {
    state.hp -= 1;
    state.lastHit = 'hunger on a cold mountain';
    state.log.push('Your stomach growls. The cold takes 1 HP.');
    if (checkDeath(state)) return;
  }

  // A new region: say so, and say what the dark does to you.
  const region = regionAt(nx, ny);
  if (region !== 0 && region !== state.region) {
    state.region = region;
    state.visited.add(region);
    state.log.push(`Region ${region} — ${REGIONS[region - 1].name}. ${REGIONS[region - 1].blurb}.`);
    if (region === 8 && !state.gear.lantern) {
      state.log.push('Darkness presses in. Without a lantern you can barely see two steps.');
    }
  }

  // The gate itself is a moment: name it.
  if (tile === T_GATE) state.log.push('You pass through the gate. The wind changes.');

  // Pick up what lies on the ground.
  const itemIndex = state.world.items.findIndex((it) => it.x === nx && it.y === ny);
  if (itemIndex >= 0) {
    const item = state.world.items[itemIndex];
    state.world.items.splice(itemIndex, 1);
    if (item.kind === 'rope') {
      state.gear.rope = true;
      state.log.push('You take the CLIMBING ROPE — now the broken bridge in the Chasm can be crossed.');
    } else if (item.kind === 'charm') {
      state.gear.charm = true;
      state.log.push('You take the COLD-IRON CHARM — now your blade can wound the wight.');
    } else if (item.kind === 'lantern') {
      state.gear.lantern = true;
      state.log.push('You take the STORM LANTERN — now the Dark Col can be seen.');
    } else if (item.kind === 'ration') {
      state.gear.rations += 1;
      state.log.push('You pocket a ration. (E to eat, +6 HP.)');
    } else if (item.kind === 'torch') {
      state.gear.torch += 3;
      state.log.push('You take a torch. (Raise it with T when a wolf blocks you.)');
    }
  }

  // The standing stone: the one true clue.
  if (!state.clueFound && nx === state.world.clue.x && ny === state.world.clue.y) {
    state.clueFound = true;
    state.log.push(state.world.clue.text);
  }

  // The quest target.
  const target = state.world.target;
  if (!state.questDone && nx === target.x && ny === target.y) {
    if (state.world.quest.key === 'relic') {
      state.hasRelic = true;
      state.log.push('You lift the Sunken Bell from the snow. It is heavier than a secret.');
      completeQuest(state);
    } else if (state.world.quest.key === 'curse') {
      if (state.gear.charm) {
        state.log.push('Cold iron meets the shrine. It cracks like thin ice.');
        completeQuest(state);
      } else {
        state.log.push('The shrine hums with the curse. Cold iron would break it — you carry none.');
      }
    }
  }

  // A wolf beside you stops you: this is the encounter, a real choice.
  if (!state.questDone || state.phase === 'back') {
    const wolf = state.world.enemies.find(
      (e) => e.hp > 0 && e.kind === 'wolf' && Math.abs(e.x - nx) + Math.abs(e.y - ny) === 1,
    );
    if (wolf && state.screen === SCREEN_PLAY) {
      state.screen = SCREEN_ENCOUNTER;
      state.encounter = { foe: wolf };
      state.log.push(`A mountain wolf blocks the path, teeth bared. It is watching you.`);
    }
  }

  // The way back ends where it began.
  if (state.phase === 'back' && state.region === 1) {
    state.screen = SCREEN_OVER;
    state.outcome = {
      won: true,
      cause: '',
      text: `You reach the Trailhead after ${state.turns} turns, ${state.kills} foes faced, ${state.visited.size} of 9 regions walked. The mountain lets you go — this time.`,
    };
    state.log.push('You are down. The climb is done.');
    return;
  }

  enemyTurns(state);
  checkDeath(state);
}

export function eatRation(state) {
  if (state.screen !== SCREEN_PLAY) return;
  if (state.gear.rations <= 0) {
    state.log.push('No rations left. The mountain provides nothing for free.');
    return;
  }
  if (state.hp >= state.maxHp) {
    state.log.push('You are already hale. Save the ration.');
    return;
  }
  state.gear.rations -= 1;
  state.hp = Math.min(state.maxHp, state.hp + RATION_HEAL);
  state.turns += 1;
  state.log.push(`You eat. +${RATION_HEAL} HP.`);
  enemyTurns(state);
  checkDeath(state);
}

export function encounterKey(state, key) {
  if (state.screen !== SCREEN_ENCOUNTER || !state.encounter) return;
  const foe = state.encounter.foe;
  // The choice IS the turn: the foe's answer is inside the resolution
  // (a fight's counterattack, a failed sneak's free hit), so no extra
  // enemy turn follows it.
  const result = resolveEncounter(state, foe, key, state.rng);
  if (result === 'none') return;
  state.encounter = null;
  state.screen = SCREEN_PLAY;
  checkDeath(state);
}

// What the HUD shows for the quest right now.
export function questLine(state) {
  const q = state.world.quest;
  if (state.questDone) return `${q.name}: DONE — return to the Trailhead`;
  if (q.key === 'curse' && !state.gear.charm) return `${q.name}: find cold iron first`;
  return `${q.name}: ${q.targetName} in Region ${state.world.targetRegion} ${state.clueFound ? '(clue found)' : '(find the cairn!)'}`;
}

export function clueLine(state) {
  if (state.clueFound) return state.world.clue.text;
  return '??? — the standing stone in the Cairn Field (Region 3) tells the truth.';
}

export { QUESTS };
