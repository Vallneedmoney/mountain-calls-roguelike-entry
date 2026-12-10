// The mountain pass: nine regions, one quest, gear that gates danger.
// One job: build the seeded map and everything placed in it, and change
// the pass when the quest is done.
import {
  COLS, ROWS, T_WALL, T_FLOOR, T_TRAIL, T_GATE, T_ROCK, T_STREAM, T_BRIDGE,
  T_PINE, T_GRASS, G_WOLF, G_CROW, G_WIGHT, G_BEAST, G_ROPE, G_CHARM,
  G_LANTERN, G_RATION, G_TORCH, G_RELIC, G_SHRINE, G_CLUE, REGIONS, QUESTS,
  FOES,
} from './config.js';

// Region rectangles: 3 columns x 3 rows, walls between them. The pass snakes
// 1-2-3 across the top, 4-5-6 back across the middle, 7-8-9 across the bottom.
const REGION_RECT = {
  1: { x0: 1, y0: 1, w: 20, h: 9 },
  2: { x0: 22, y0: 1, w: 20, h: 9 },
  3: { x0: 43, y0: 1, w: 20, h: 9 },
  4: { x0: 43, y0: 11, w: 20, h: 8 },
  5: { x0: 22, y0: 11, w: 20, h: 8 },
  6: { x0: 1, y0: 11, w: 20, h: 8 },
  7: { x0: 1, y0: 20, w: 20, h: 9 },
  8: { x0: 22, y0: 20, w: 20, h: 9 },
  9: { x0: 43, y0: 20, w: 20, h: 9 },
};

// The one gate between each pair of consecutive regions (the pass is linear).
const GATES = [
  { x: 21, y: 5, from: 1, to: 2 },
  { x: 42, y: 5, from: 2, to: 3 },
  { x: 52, y: 10, from: 3, to: 4 },
  { x: 42, y: 14, from: 4, to: 5 },
  { x: 21, y: 14, from: 5, to: 6 },
  { x: 10, y: 19, from: 6, to: 7 },
  { x: 21, y: 24, from: 7, to: 8 },
  { x: 42, y: 24, from: 8, to: 9 },
];

function emptyTiles() {
  const tiles = [];
  for (let y = 0; y < ROWS; y += 1) tiles.push(new Array(COLS).fill(T_WALL));
  return tiles;
}

function freeFloor(rng, tiles, rect, taken) {
  for (let tries = 0; tries < 200; tries += 1) {
    const x = rect.x0 + 1 + rng.int(rect.w - 2);
    const y = rect.y0 + 1 + rng.int(rect.h - 2);
    if (tiles[y][x] !== T_FLOOR) continue;
    if (taken.some((t) => t.x === x && t.y === y)) continue;
    return { x, y };
  }
  return { x: rect.x0 + 2, y: rect.y0 + 2 };
}

export function createWorld(seed, rng) {
  const tiles = emptyTiles();
  const taken = [];

  // Carve each region's floor and scatter pines, rocks and grass.
  for (let n = 1; n <= 9; n += 1) {
    const r = REGION_RECT[n];
    for (let y = r.y0; y < r.y0 + r.h; y += 1) {
      for (let x = r.x0; x < r.x0 + r.w; x += 1) tiles[y][x] = T_FLOOR;
    }
    const scatter = n === 4 ? 2 : 10;
    for (let i = 0; i < scatter; i += 1) {
      const x = r.x0 + rng.int(r.w);
      const y = r.y0 + rng.int(r.h);
      if (tiles[y][x] !== T_FLOOR) continue;
      tiles[y][x] = rng.chance(0.55) ? T_PINE : rng.chance(0.5) ? T_ROCK : T_GRASS;
    }
  }

  // A rough trail winds through the regions, gate to gate.
  for (const g of GATES) {
    const a = REGION_RECT[g.from];
    const b = REGION_RECT[g.to];
    const ax = a.x0 + Math.floor(a.w / 2);
    const ay = a.y0 + Math.floor(a.h / 2);
    const bx = b.x0 + Math.floor(b.w / 2);
    const by = b.y0 + Math.floor(b.h / 2);
    let x = ax;
    let y = ay;
    while (x !== g.x || y !== g.y) {
      if (tiles[y][x] === T_FLOOR) tiles[y][x] = T_TRAIL;
      if (x !== g.x) x += Math.sign(g.x - x);
      else if (y !== g.y) y += Math.sign(g.y - y);
    }
    x = g.x;
    y = g.y;
    while (x !== bx || y !== by) {
      if (tiles[y][x] === T_FLOOR) tiles[y][x] = T_TRAIL;
      if (x !== bx) x += Math.sign(bx - x);
      else if (y !== by) y += Math.sign(by - y);
    }
  }

  // The Chasm (region 4): a stream cuts across it; one broken bridge spans it.
  const chasm = REGION_RECT[4];
  const streamX = chasm.x0 + 10;
  for (let y = chasm.y0; y < chasm.y0 + chasm.h; y += 1) tiles[y][streamX] = T_STREAM;
  const bridgeY = chasm.y0 + 4;
  tiles[bridgeY][streamX] = T_BRIDGE;

  // Open the gates.
  const gates = GATES.map((g) => ({ ...g, sealed: false }));
  for (const g of gates) tiles[g.y][g.x] = T_GATE;

  // The quest: the seed picks one, and the target region is one of 7, 8, 9.
  const quest = rng.pick(Object.values(QUESTS));
  const targetRegion = rng.pick([7, 8, 9]);
  const others = [7, 8, 9].filter((n) => n !== targetRegion);
  const targetRect = REGION_RECT[targetRegion];
  const targetSpot = freeFloor(rng, tiles, targetRect, taken);
  taken.push(targetSpot);
  const target = { x: targetSpot.x, y: targetSpot.y, region: targetRegion, kind: quest.key };

  // The true clue stands in the Cairn Field (region 3); it names the region.
  const clueRect = REGION_RECT[3];
  const clueSpot = freeFloor(rng, tiles, clueRect, taken);
  taken.push(clueSpot);
  const clue = {
    x: clueSpot.x,
    y: clueSpot.y,
    text: `The stone reads: "${quest.targetName} lies in ${REGIONS[targetRegion - 1].name} — Region ${targetRegion}. The other tales are crow-talk."`,
  };

  // Gear, each in its region: rope 2, charm 5, lantern 7.
  const items = [];
  const gearSpots = { rope: 2, charm: 5, lantern: 7 };
  for (const [key, region] of Object.entries(gearSpots)) {
    const spot = freeFloor(rng, tiles, REGION_RECT[region], taken);
    taken.push(spot);
    items.push({ x: spot.x, y: spot.y, kind: key, glyph: key === 'rope' ? G_ROPE : key === 'charm' ? G_CHARM : G_LANTERN });
  }
  // Rations and torches, scattered where a climber would need them.
  for (const region of [1, 4, 6]) {
    const spot = freeFloor(rng, tiles, REGION_RECT[region], taken);
    taken.push(spot);
    items.push({ x: spot.x, y: spot.y, kind: 'ration', glyph: G_RATION });
  }
  for (const region of [2, 7]) {
    const spot = freeFloor(rng, tiles, REGION_RECT[region], taken);
    taken.push(spot);
    items.push({ x: spot.x, y: spot.y, kind: 'torch', glyph: G_TORCH });
  }

  // Foes: wolves in the hollows, crows over the cairns, one wight on the
  // gate out of Wight Hollow, and the beast itself in the target region.
  const enemies = [];
  const addFoe = (kind, region, count) => {
    for (let i = 0; i < count; i += 1) {
      const spot = freeFloor(rng, tiles, REGION_RECT[region], taken);
      taken.push(spot);
      enemies.push({ x: spot.x, y: spot.y, kind, ...FOES[kind] });
    }
  };
  addFoe('wolf', 2, 2);
  addFoe('wolf', 5, 1);
  addFoe('wolf', 6, 1);
  addFoe('crow', 3, 2);
  addFoe('crow', 5, 1);
  // The wight stands ON the gate out of Wight Hollow: the only way past it
  // is through it, and cold iron is the only thing that bites.
  const wightGate = gates[5];
  enemies.push({ x: wightGate.x, y: wightGate.y, kind: 'wight', ...FOES.wight });
  if (quest.key === 'beast') {
    const spot = freeFloor(rng, tiles, targetRect, taken);
    taken.push(spot);
    enemies.push({ x: spot.x, y: spot.y, kind: 'beast', ...FOES.beast });
  }

  return {
    seed,
    tiles,
    gates,
    items,
    enemies,
    clue,
    target,
    quest,
    targetRegion,
    decoys: rng.shuffle(others),
    playerStart: { x: 3, y: 7 },
    changed: false,
    storm: false,
  };
}

// Which region a tile is in (0 outside every region).
export function regionAt(x, y) {
  for (let n = 1; n <= 9; n += 1) {
    const r = REGION_RECT[n];
    if (x >= r.x0 && x < r.x0 + r.w && y >= r.y0 && y < r.y0 + r.h) return n;
  }
  return 0;
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return T_WALL;
  return world.tiles[y][x];
}

// Can the player step onto this tile? The bridge needs the rope; a sealed
// gate is rock now; the wight's tile is its own business (combat handles it).
export function walkable(world, x, y, gear) {
  const t = tileAt(world, x, y);
  if (t === T_WALL || t === T_ROCK || t === T_PINE || t === T_STREAM) return false;
  if (t === T_BRIDGE && !gear.rope) return false;
  return true;
}

// The pass changes on the way back: rockfall seals the old Chasm gate, a
// goat trail opens further along the same wall, patrol wolves move in, and
// a storm rolls over the ridge.
export function applyReturnChange(world, rng) {
  if (world.changed) return [];
  world.changed = true;
  world.storm = true;
  const notes = [];
  const gate = world.gates[3];
  gate.sealed = true;
  world.tiles[gate.y][gate.x] = T_ROCK;
  notes.push('Rockfall seals the old gate between the Chasm and the Goat Track.');
  const altY = gate.y + 3 <= REGION_RECT[5].y0 + REGION_RECT[5].h - 1 ? gate.y + 3 : gate.y - 3;
  world.tiles[altY][gate.x] = T_GATE;
  world.gates.push({ x: gate.x, y: altY, from: 4, to: 5, sealed: false, goatTrail: true });
  notes.push('A goat trail opens further along the wall — the only way back through.');
  const taken = world.enemies.map((e) => ({ x: e.x, y: e.y }));
  for (const region of [2, 4, 6]) {
    const spot = freeFloor(rng, world.tiles, REGION_RECT[region], taken);
    taken.push(spot);
    world.enemies.push({ x: spot.x, y: spot.y, kind: 'wolf', ...FOES.wolf });
  }
  notes.push('Patrol wolves move into the regions you already crossed.');
  notes.push('A storm rolls over the ridge. The mountain wants its due.');
  return notes;
}
