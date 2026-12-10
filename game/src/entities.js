// How things fight, move and bargain. One job: combat, enemy turns and the
// wolf encounter's four choices — the game's one real tactical decision.
import { PLAYER_DMG, SNEAK_ODDS, TORCH_USES } from './config.js';
import { tileAt, walkable, regionAt } from './world.js';

// The player's bump attack. The wight cannot be hurt without cold iron;
// cold iron doubles the hurt against the dead and the beast.
export function playerAttack(state, foe) {
  if (foe.kind === 'wight' && !state.gear.charm) {
    return { dealt: 0, text: `Your blade passes through the ${foe.name} — cold iron would bite.` };
  }
  let dmg = PLAYER_DMG;
  if (state.gear.charm && (foe.kind === 'wight' || foe.kind === 'beast')) dmg *= 2;
  foe.hp -= dmg;
  if (foe.hp <= 0) {
    state.kills += 1;
    return { dealt: dmg, killed: true, text: `You strike the ${foe.name} for ${dmg}. It falls.` };
  }
  return { dealt: dmg, text: `You strike the ${foe.name} for ${dmg} (${foe.hp} left).` };
}

export function foeAttack(state, foe) {
  state.hp -= foe.dmg;
  state.lastHit = `a ${foe.name}`;
  return `The ${foe.name} hits you for ${foe.dmg}.`;
}

// One enemy turn: adjacent foes attack (one attack a turn each — the
// roguelike rhythm); foes that can see you close in; crows drift; the
// wight holds its gate; the beast waits in its lair.
export function stepEnemy(world, state, foe, rng) {
  if (foe.hp <= 0) return;
  const dx = state.player.x - foe.x;
  const dy = state.player.y - foe.y;
  const dist = Math.abs(dx) + Math.abs(dy);
  if (foe.kind === 'wight') return; // the wight holds its gate and never leaves it
  if (dist === 1) {
    state.log.push(foeAttack(state, foe));
    return;
  }
  if (foe.kind === 'beast' && dist > foe.sight) return;
  let mx = 0;
  let my = 0;
  if (dist <= foe.sight && dist > 1) {
    if (Math.abs(dx) > Math.abs(dy)) mx = Math.sign(dx);
    else my = Math.sign(dy);
  } else if (foe.kind === 'crow' || foe.kind === 'wolf' || dist > foe.sight) {
    const dir = rng.int(4);
    mx = dir === 0 ? 1 : dir === 1 ? -1 : 0;
    my = dir === 2 ? 1 : dir === 3 ? -1 : 0;
  }
  if (mx === 0 && my === 0) return;
  const nx = foe.x + mx;
  const ny = foe.y + my;
  if (!walkable(world, nx, ny, state.gear)) return;
  if (nx === state.player.x && ny === state.player.y) {
    state.log.push(foeAttack(state, foe));
    return;
  }
  if (world.enemies.some((e) => e !== foe && e.hp > 0 && e.x === nx && e.y === ny)) return;
  foe.x = nx;
  foe.y = ny;
}

// The wolf encounter: four real choices, four different endings.
export function encounterOptions(state) {
  const opts = [
    { key: 'f', label: 'Fight it', hint: 'bump combat, it hits back' },
    { key: 's', label: 'Sneak past', hint: 'quiet — or it notices you' },
    { key: 'o', label: 'Offer food', hint: 'costs 1 ration, safe passage' },
  ];
  if (state.gear.torch > 0) {
    opts.push({ key: 't', label: 'Raise your torch', hint: `scares it off (${state.gear.torch} uses left)` });
  }
  return opts;
}

export function resolveEncounter(state, foe, key, rng) {
  const region = regionAt(foe.x, foe.y);
  if (key === 'f') {
    const hit = playerAttack(state, foe);
    state.log.push(hit.text);
    if (!hit.killed) state.log.push(foeAttack(state, foe));
    if (foe.hp <= 0) state.enemies = state.enemies.filter((e) => e !== foe);
    return 'fought';
  }
  if (key === 's') {
    if (rng.chance(SNEAK_ODDS)) {
      state.log.push(`You slip past the ${foe.name} in Region ${region}, quiet as snowfall.`);
      foe.x += foe.x < state.player.x ? -1 : 1;
      return 'snuck';
    }
    state.log.push(`The ${foe.name} hears you. It turns, teeth bared.`);
    state.log.push(foeAttack(state, foe));
    return 'spotted';
  }
  if (key === 'o') {
    if (state.gear.rations <= 0) {
      state.log.push('You have no rations to offer. The wolf waits.');
      return 'none';
    }
    state.gear.rations -= 1;
    state.log.push(`You set down a ration. The ${foe.name} takes it and trots off.`);
    state.enemies = state.enemies.filter((e) => e !== foe);
    return 'fed';
  }
  if (key === 't') {
    if (state.gear.torch <= 0) return 'none';
    state.gear.torch -= 1;
    state.log.push(`The torch flares. The ${foe.name} yelps and bolts into the pines.`);
    state.enemies = state.enemies.filter((e) => e !== foe);
    return 'scared';
  }
  return 'none';
}

export { TORCH_USES };
