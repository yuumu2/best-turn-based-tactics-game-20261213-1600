import { applyDamage, applyHeal, forecast } from './engine/combat.js';
import { advance, createState, moveActive, phases, startRound } from './engine/state.js';
import { resolveShunt, tokenAt } from './engine/timeline.js';
import { maps } from './data/maps.js';

export const heldRelics = ['pendulumBoots', 'ironCounterweight'];

export const sheetSpeeds = {
  1: { 'ironward-0': 13, horologist: 10, 'sexton-2': 12, arbalest: 9,
    'pyre-3': 11, halberdier: 8, 'acolyte-4': 8, vanguard: 6, 'ironward-1': 4 },
  2: { bombardier: 13, 'hound-4': 12, chronoblade: 11, halberdier: 8, vanguard: 6 },
};

function unit(state, id) {
  return state.units.find(body => body.id === id);
}

function stageActiveBeat(state, beat, id) {
  const token = tokenAt(state, beat);
  if (!token?.unitIds.includes(id)) throw new Error('Invalid sheet pacing at B' + beat);
  for (const earlier of state.tokens.filter(entry => entry.beat < beat)) earlier.acted = true;
  state.beat = beat;
  state.activeId = id;
  state.phase = phases.BATTLE;
}

function battleSheet() {
  const state = createState({ mapIndex: 2, heldRelics });
  state.round = 1;
  const hound = unit(state, 'hound-5');
  applyDamage(state, hound, hound.hp, 'Direct');
  const ironward = unit(state, 'ironward-1');
  applyDamage(state, ironward, 7, 'Direct');
  applyDamage(state, unit(state, 'ironward-0'), 5, 'Direct');
  applyDamage(state, unit(state, 'vanguard'), 8, 'Direct');
  const actor = unit(state, 'arbalest');
  const target = unit(state, 'pyre-3');
  const acolyte = unit(state, 'acolyte-4');
  Object.assign(ironward, { x: 10, y: 5 });
  Object.assign(acolyte, { x: 10, y: 4 });
  unit(state, 'sexton-2').x = 11;
  startRound(state, { openingPassive: false, initiative: sheetSpeeds[1] });
  const vanguardToken = tokenAt(state, 8);
  // Retain the actual displacement for the rail's B8 annotation.
  resolveShunt(state, vanguardToken, 2, {}, {
    damage: (...args) => applyDamage(state, ...args),
    heal: (...args) => applyHeal(state, ...args),
  });
  stageActiveBeat(state, 4, actor.id);
  const aim = { x: target.x, y: target.y };
  const preview = forecast(state, actor, actor.skills[1], aim);
  if (!preview?.collateral?.some(impact => impact.id === acolyte.id)) throw new Error('Sheet 1 lost its Crash target');
  state.effects.length = 0;
  const pyreIntent = tokenAt(state, 5).intents[0];
  const saved = state.units.filter(body => body.team === 'ally' && body.hp > 0 &&
    pyreIntent.mask.some(point => point.x === body.x && point.y === body.y));
  return { state: { ...preview.projected, undo: [] }, view: { aim, preview, skillIndex: 1, showMove: false,
    hitstop: { before: state, saved: saved.length } } };
}

function interceptSheet() {
  const state = createState({ mapIndex: 4, deployed: ['halberdier', 'bombardier', 'chronoblade', 'vanguard'] });
  startRound(state, { openingPassive: false, initiative: sheetSpeeds[2] });
  stageActiveBeat(state, 1, 'bombardier');
  if (!moveActive(state, { x: 4, y: 3 })) throw new Error('Sheet 2 terrace move is blocked');
  startRound(state, { openingPassive: false, initiative: sheetSpeeds[2] });
  stageActiveBeat(state, 1, 'bombardier');
  const actor = unit(state, 'bombardier');
  const enemy = unit(state, 'hound-4');
  const aim = { x: enemy.x, y: enemy.y };
  const preview = forecast(state, actor, actor.skills[1], aim);
  if (preview?.shunt?.events[0]?.kind !== 'Intercept') throw new Error('Sheet 2 lost its Ally Intercept');
  state.undo.length = 0;
  state.effects.length = 0;
  return { state, view: { danger: true, showMove: true, showRange: true, skillIndex: 1, aim, preview, intercept: true } };
}

function briefingSheet() {
  const state = createState({ mapIndex: maps.length - 1 });
  startRound(state);
  state.round = 0;
  return { state, view: {} };
}

function victorySheet() {
  const state = createState({ mapIndex: 2, heldRelics });
  const hostiles = state.units.filter(body => body.team === 'enemy');
  const direct = [13, 13, 8, 10, 6, 1];
  for (const [index, body] of hostiles.entries()) applyDamage(state, body, direct[index], 'Direct');
  for (const body of hostiles) applyDamage(state, body, 6, 'Crash');
  for (const index of [0, 1, 4]) applyDamage(state, hostiles[index], 5, 'Intercept');
  applyDamage(state, hostiles[5], 6, 'Brazier');
  const vanguard = unit(state, 'vanguard');
  applyDamage(state, vanguard, 15, 'Direct');
  applyHeal(state, vanguard, 6);
  state.round = 4;
  state.stats.collisions = 6;
  state.stats.intentsBroken = 3;
  state.phase = phases.BATTLE;
  advance(state);
  state.draft = ['brassEscapement', 'chimeResonator', 'gildedMainspring'];
  state.effects.length = 0;
  return { state, view: {} };
}

const sheets = [null, battleSheet, interceptSheet, briefingSheet, victorySheet];

export function createSheet(number) {
  return sheets[number]?.() ?? null;
}
