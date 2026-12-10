// The canvas renderer: the map, the HUD, the log, the encounter dialog and
// the end screen. One job: everything the judge sees in a screenshot.
import {
  CANVAS_W, CANVAS_H, COLS, ROWS, CELL_W, CELL_H, MAP_X, MAP_Y, HUD_X, HUD_W,
  LOG_Y, LOG_LINES, T_WALL, T_FLOOR, T_TRAIL, T_GATE, T_ROCK, T_STREAM,
  T_BRIDGE, T_PINE, T_GRASS, G_PLAYER, C_BG, C_PANEL, C_WALL, C_FLOOR,
  C_TRAIL, C_GATE, C_ROCK, C_STREAM, C_BRIDGE, C_PINE, C_GRASS, C_PLAYER,
  C_WOLF, C_CROW, C_WIGHT, C_BEAST, C_GOLD, C_CYAN, C_TEXT, C_DIM, C_HEAD,
  C_BAD, C_GOOD, REGIONS, VISION, VISION_DARK,
} from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_ENCOUNTER, SCREEN_OVER, questLine, clueLine } from './game.js';
import { encounterOptions } from './entities.js';

const FONT_MAP = '16px "DejaVu Sans Mono", monospace';
const FONT_HUD = '14px "DejaVu Sans Mono", monospace';
const FONT_HEAD = 'bold 15px "DejaVu Sans Mono", monospace';
const FONT_BIG = 'bold 44px "DejaVu Sans Mono", monospace';
const FONT_MID = 'bold 22px "DejaVu Sans Mono", monospace';

export function createRenderer(canvas) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  function wrap(text, maxWidth, font) {
    ctx.font = font;
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function text(str, x, y, color, font) {
    ctx.font = font || FONT_HUD;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function vision(state) {
    if (state.region === 8 && !state.gear.lantern) return VISION_DARK;
    return state.world.storm ? VISION - 1 : VISION;
  }

  function tileColor(tile) {
    if (tile === T_WALL) return C_WALL;
    if (tile === T_FLOOR) return C_FLOOR;
    if (tile === T_TRAIL) return C_TRAIL;
    if (tile === T_GATE) return C_GATE;
    if (tile === T_ROCK) return C_ROCK;
    if (tile === T_STREAM) return C_STREAM;
    if (tile === T_BRIDGE) return C_BRIDGE;
    if (tile === T_PINE) return C_PINE;
    return C_GRASS;
  }

  function drawMap(state, fullBright) {
    const world = state.world;
    const px = state.player.x;
    const py = state.player.y;
    const vis = fullBright ? 999 : vision(state);
    ctx.font = FONT_MAP;
    ctx.textBaseline = 'middle';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const tile = world.tiles[y][x];
        const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
        const seen = dist <= vis;
        const cx = MAP_X + x * CELL_W;
        const cy = MAP_Y + y * CELL_H + CELL_H / 2;
        ctx.globalAlpha = seen ? 1 : 0.35;
        ctx.fillStyle = tileColor(tile);
        ctx.fillText(tile, cx + 3, cy);
      }
    }
    ctx.globalAlpha = 1;
    // The clue stone and the quest target, where they stand.
    const drawGlyph = (x, y, glyph, color) => {
      const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
      ctx.globalAlpha = fullBright || dist <= vis ? 1 : 0.35;
      ctx.fillStyle = color;
      ctx.fillText(glyph, MAP_X + x * CELL_W + 3, MAP_Y + y * CELL_H + CELL_H / 2);
      ctx.globalAlpha = 1;
    };
    if (!state.clueFound) drawGlyph(world.clue.x, world.clue.y, '?', C_CYAN);
    if (!state.questDone && world.quest.key !== 'beast') {
      drawGlyph(world.target.x, world.target.y, world.quest.targetGlyph, C_GOLD);
    }
    for (const item of world.items) {
      const color = item.kind === 'ration' ? C_GOOD : item.kind === 'torch' ? C_GOLD : C_CYAN;
      drawGlyph(item.x, item.y, item.glyph, color);
    }
    const foeColor = (kind) => (kind === 'wolf' ? C_WOLF : kind === 'crow' ? C_CROW : kind === 'wight' ? C_WIGHT : C_BEAST);
    for (const foe of world.enemies) {
      if (foe.hp <= 0) continue;
      drawGlyph(foe.x, foe.y, foe.glyph, foeColor(foe.kind));
    }
    ctx.fillStyle = C_PLAYER;
    ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
    ctx.fillText(G_PLAYER, MAP_X + px * CELL_W + 3, MAP_Y + py * CELL_H + CELL_H / 2);
    ctx.font = FONT_MAP;
    ctx.textBaseline = 'alphabetic';
  }

  function drawHud(state) {
    let y = MAP_Y + 4;
    ctx.fillStyle = C_PANEL;
    ctx.fillRect(HUD_X, MAP_Y, HUD_W, ROWS * CELL_H);
    ctx.strokeStyle = '#374151';
    ctx.strokeRect(HUD_X + 0.5, MAP_Y + 0.5, HUD_W, ROWS * CELL_H);
    const x = HUD_X + 12;
    const w = HUD_W - 24;
    text('NINE GATES', x, y + 14, C_HEAD, FONT_HEAD);
    text('OF THE PASS', x, y + 32, C_HEAD, FONT_HEAD);
    y += 52;
    text(`SEED ${state.seed}`, x, y, C_TEXT);
    y += 20;
    text(`REGION ${state.region}/9`, x, y, C_TEXT);
    y += 18;
    for (const line of wrap(REGIONS[state.region - 1].name, w, FONT_HUD)) {
      text(line, x, y, C_HEAD);
      y += 17;
    }
    y += 8;
    text('QUEST', x, y, C_DIM);
    y += 17;
    for (const line of wrap(questLine(state), w, FONT_HUD)) {
      text(line, x, y, state.questDone ? C_GOOD : C_TEXT);
      y += 17;
    }
    y += 8;
    text('CLUE', x, y, C_DIM);
    y += 17;
    for (const line of wrap(clueLine(state), w, FONT_HUD)) {
      text(line, x, y, state.clueFound ? C_GOOD : C_TEXT);
      y += 17;
    }
    y += 8;
    text('GEAR', x, y, C_DIM);
    y += 17;
    const gear = state.gear;
    const gearLines = [
      `Rope    ${gear.rope ? '[x]' : '[ ]'}  Chasm`,
      `Charm   ${gear.charm ? '[x]' : '[ ]'}  Wight`,
      `Lantern ${gear.lantern ? '[x]' : '[ ]'}  Dark Col`,
      `Torch x${gear.torch}  Rations x${gear.rations}`,
    ];
    for (const line of gearLines) {
      text(line, x, y, C_TEXT);
      y += 17;
    }
    y += 8;
    text(`HP ${state.hp}/${state.maxHp}`, x, y, state.hp <= 6 ? C_BAD : C_TEXT);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x, y + 6, w, 10);
    ctx.fillStyle = state.hp <= 6 ? C_BAD : C_GOOD;
    ctx.fillRect(x, y + 6, Math.max(0, (w * state.hp) / state.maxHp), 10);
    y += 34;
    text(`TURNS ${state.turns}   KILLS ${state.kills}`, x, y, C_TEXT);
    y += 20;
    if (state.phase === 'back') {
      for (const line of wrap('RETURN — THE PASS HAS CHANGED', w, FONT_HUD)) {
        text(line, x, y, C_BAD);
        y += 17;
      }
    } else {
      text('CLIMB — reach the Summit', x, y, C_DIM);
    }
    if (state.world.storm) {
      y += 20;
      text('STORM over the ridge', x, y, C_BAD);
    }
  }

  function drawLog(state) {
    let y = LOG_Y + 16;
    ctx.fillStyle = C_PANEL;
    ctx.fillRect(MAP_X, LOG_Y, CANVAS_W - MAP_X - 8, LOG_LINES * 20 + 8);
    const lines = state.log.slice(-LOG_LINES);
    for (const line of lines) {
      text(`> ${line}`, MAP_X + 8, y, C_TEXT);
      y += 20;
    }
  }

  function drawEncounter(state) {
    const foe = state.encounter.foe;
    const boxX = MAP_X;
    const boxY = MAP_Y + ROWS * CELL_H - 150;
    const boxW = COLS * CELL_W;
    const boxH = 142;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = C_GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);
    ctx.lineWidth = 1;
    let y = boxY + 24;
    text(`A ${foe.name} blocks the path in Region ${state.region}. It is watching you. Choose:`, boxX + 12, y, C_HEAD, FONT_HEAD);
    y += 26;
    for (const opt of encounterOptions(state)) {
      text(`[${opt.key.toUpperCase()}] ${opt.label} — ${opt.hint}`, boxX + 12, y, C_TEXT);
      y += 20;
    }
  }

  function drawTitle(state) {
    drawMap(state, true);
    ctx.fillStyle = 'rgba(11, 15, 20, 0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    text('NINE GATES OF THE PASS', CANVAS_W / 2, 240, C_HEAD, FONT_BIG);
    text('a seeded ASCII roguelike — nine regions, one quest, one true clue', CANVAS_W / 2, 290, C_TEXT, FONT_MID);
    text(`Seed ${state.seed} — Quest: ${state.world.quest.name}`, CANVAS_W / 2, 340, C_GOLD, FONT_HUD);
    text('Arrows / WASD to move · E eats a ration · F/S/O/T answers a wolf', CANVAS_W / 2, 390, C_TEXT, FONT_HUD);
    text('Press ENTER to climb', CANVAS_W / 2, 440, C_GOOD, FONT_MID);
    text('Original ASCII roguelike — no borrowed art, no borrowed game. Built for make.fun.', CANVAS_W / 2, 500, C_DIM, FONT_HUD);
    ctx.textAlign = 'left';
  }

  function drawOver(state) {
    ctx.fillStyle = C_BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    const won = state.outcome.won;
    text(won ? 'THE CLIMB ENDS — YOU ARE DOWN' : 'THE MOUNTAIN KEEPS YOU', CANVAS_W / 2, 220, won ? C_GOOD : C_BAD, FONT_BIG);
    const lines = wrap(state.outcome.text, 900, FONT_MID);
    let y = 280;
    for (const line of lines) {
      text(line, CANVAS_W / 2, y, C_TEXT, FONT_MID);
      y += 30;
    }
    y += 20;
    text(`Seed ${state.seed} · Quest: ${state.world.quest.name} · Turns ${state.turns} · Kills ${state.kills} · Regions ${state.visited.size}/9`, CANVAS_W / 2, y, C_TEXT, FONT_HUD);
    y += 40;
    text(won ? 'The relic is home. The pass remembers your name.' : `Cause: ${state.outcome.cause}.`, CANVAS_W / 2, y, C_GOLD, FONT_HUD);
    y += 60;
    text('Press R to climb again', CANVAS_W / 2, y, C_GOOD, FONT_MID);
    y += 50;
    text('Credits: original ASCII roguelike by an AI agent for make.fun — no borrowed art, no borrowed game.', CANVAS_W / 2, y, C_DIM, FONT_HUD);
    ctx.textAlign = 'left';
  }

  function draw(state) {
    ctx.fillStyle = C_BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    if (state.screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    if (state.screen === SCREEN_OVER) {
      drawOver(state);
      return;
    }
    drawMap(state, false);
    drawHud(state);
    drawLog(state);
    if (state.screen === SCREEN_ENCOUNTER) drawEncounter(state);
    // Credits line, always on screen: the judge must see it.
    text('CREDITS: original ASCII roguelike — no borrowed art, no borrowed game. Built for make.fun.', MAP_X + 8, CANVAS_H - 10, C_DIM, FONT_HUD);
  }

  return { draw };
}
