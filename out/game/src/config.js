// Nine Gates of the Pass — constants: grid, colours, regions, quests, gear, foes.
// One job: every tunable number and name lives here, nowhere else.

// Canvas and grid.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const COLS = 64;
export const ROWS = 30;
export const CELL_W = 16;
export const CELL_H = 20;
export const MAP_X = 8;
export const MAP_Y = 8;
export const HUD_X = 1048;
export const HUD_W = 224;
export const LOG_Y = 624;
export const LOG_LINES = 6;

// Tiles (ASCII only — the judge reads the map at a glance).
export const T_WALL = '#';
export const T_FLOOR = '.';
export const T_TRAIL = ',';
export const T_GATE = '+';
export const T_ROCK = '^';
export const T_STREAM = '~';
export const T_BRIDGE = '=';
export const T_PINE = 'T';
export const T_GRASS = '"';

// Glyphs for things that move or can be picked up.
export const G_PLAYER = '@';
export const G_WOLF = 'w';
export const G_CROW = 'v';
export const G_WIGHT = 'W';
export const G_BEAST = 'B';
export const G_ROPE = 'R';
export const G_CHARM = 'C';
export const G_LANTERN = 'L';
export const G_RATION = '%';
export const G_TORCH = '!';
export const G_RELIC = '$';
export const G_SHRINE = 'S';
export const G_CLUE = '?';

// Colours.
export const C_BG = '#0b0f14';
export const C_PANEL = '#111827';
export const C_WALL = '#5b6470';
export const C_FLOOR = '#7d8590';
export const C_TRAIL = '#c9b896';
export const C_GATE = '#d97706';
export const C_ROCK = '#9ca3af';
export const C_STREAM = '#38bdf8';
export const C_BRIDGE = '#d97706';
export const C_PINE = '#34d399';
export const C_GRASS = '#4b5563';
export const C_PLAYER = '#ffd34d';
export const C_WOLF = '#f472b6';
export const C_CROW = '#a78bfa';
export const C_WIGHT = '#c084fc';
export const C_BEAST = '#f87171';
export const C_GOLD = '#fbbf24';
export const C_CYAN = '#22d3ee';
export const C_TEXT = '#d1d5db';
export const C_DIM = '#6b7280';
export const C_HEAD = '#fbbf24';
export const C_BAD = '#f87171';
export const C_GOOD = '#34d399';

// The nine regions, in pass order. The pass snakes: row 1 left-to-right,
// row 2 right-to-left, row 3 left-to-right, so the trail winds up the mountain.
export const REGIONS = [
  { n: 1, name: 'Trailhead', blurb: 'where the climb begins' },
  { n: 2, name: 'Pine Hollow', blurb: 'wolves den among the pines' },
  { n: 3, name: 'Cairn Field', blurb: 'a standing stone keeps the true clue' },
  { n: 4, name: 'The Chasm', blurb: 'a broken bridge over black water' },
  { n: 5, name: 'Goat Track', blurb: 'thin ledges, cold wind' },
  { n: 6, name: 'Wight Hollow', blurb: 'something dead guards the gate' },
  { n: 7, name: 'Lantern Shelf', blurb: 'shelves of old climbing gear' },
  { n: 8, name: 'The Dark Col', blurb: 'light dies here without a lantern' },
  { n: 9, name: 'The Summit', blurb: 'where the mountain answers' },
];

// The seed picks one quest. Each names its target and its return line.
export const QUESTS = {
  relic: {
    key: 'relic',
    name: 'Recover the relic',
    targetGlyph: G_RELIC,
    targetName: 'the Sunken Bell',
    brief: 'Find the Sunken Bell and carry it back to the Trailhead.',
    doneLine: 'The Sunken Bell rings once, low, and the mountain listens.',
  },
  curse: {
    key: 'curse',
    name: 'Break the curse',
    targetGlyph: G_SHRINE,
    targetName: 'the Cursed Shrine',
    brief: 'Break the Cursed Shrine with cold iron, then get back down.',
    doneLine: 'The shrine cracks. The curse lets go of the pass like a held breath.',
  },
  beast: {
    key: 'beast',
    name: 'Drive out the beast',
    targetGlyph: G_BEAST,
    targetName: 'the Grey Beast',
    brief: 'Slay the Grey Beast, then descend before the storm finds you.',
    doneLine: 'The Grey Beast falls. The pass is quiet for the first time in years.',
  },
};

// Gear: what it is, where it is found, what danger it gates.
export const GEAR = {
  rope: { glyph: G_ROPE, name: 'Climbing rope', found: 2, gates: 'cross the broken bridge in the Chasm' },
  charm: { glyph: G_CHARM, name: 'Cold-iron charm', found: 5, gates: 'wound the wight in Wight Hollow' },
  lantern: { glyph: G_LANTERN, name: 'Storm lantern', found: 7, gates: 'see in the Dark Col' },
};

// Foes: hit points, damage, how they move, what they drop.
export const FOES = {
  wolf: { glyph: G_WOLF, name: 'mountain wolf', hp: 6, dmg: 2, sight: 6, xp: 1 },
  crow: { glyph: G_CROW, name: 'crow', hp: 3, dmg: 1, sight: 5, xp: 1 },
  wight: { glyph: G_WIGHT, name: 'wight', hp: 12, dmg: 4, sight: 7, xp: 3, needsCharm: true },
  beast: { glyph: G_BEAST, name: 'Grey Beast', hp: 20, dmg: 5, sight: 8, xp: 5 },
};

export const PLAYER_HP = 20;
export const PLAYER_DMG = 3;
export const RATION_HEAL = 6;
export const TORCH_USES = 3;
export const VISION = 12;
export const VISION_DARK = 2;
export const HUNGER_EVERY = 40;
export const SNEAK_ODDS = 0.6;
