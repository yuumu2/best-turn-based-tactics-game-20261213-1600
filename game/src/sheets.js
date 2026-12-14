import { applyDamage, applyHeal, forecast } from './engine/combat.js';
import { advance, createState, moveActive, phases, startRound, waitTurn } from './engine/state.js';
import { resolveShunt, tokenAt } from './engine/timeline.js';

export const heldRelics = ['pendulumBoots', 'ironCounterweight'];

export const sheetSpeeds = {
  1: { 'ironward-0': 13, horologist: 10, 'sexton-2': 12, arbalest: 9,
    'pyre-3': 11, halberdier: 8, 'acolyte-4': 8, vanguard: 6, 'ironward-1': 4 },
  2: { horologist: 11, 'sexton-3': 9, halberdier: 9, 'militia-0': 8,
    arbalest: 8, 'ironward-2': 7, vanguard: 6, 'militia-1': 6, 'sexton-4': 5 },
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
  const previousShift = resolveShunt(state, vanguardToken, 2, {}, {
    damage: (...args) => applyDamage(state, ...args),
    heal: (...args) => applyHeal(state, ...args),
  });
  stageActiveBeat(state, 4, actor.id);
  const aim = { x: target.x, y: target.y };
  const preview = forecast(state, actor, actor.skills[1], aim);
  if (!preview?.collateral?.some(impact => impact.id === acolyte.id)) throw new Error('Sheet 1 lost its Crash target');
  state.effects.length = 0;
  return { state, view: { aim, preview, previousShift, skillIndex: 1, showMove: false } };
}

function courtyardSheet(briefing) {
  const state = createState();
  Object.assign(unit(state, 'ironward-2'), { x: 5, y: 4 });
  if (!briefing) Object.assign(unit(state, 'halberdier'), { x: 7, y: 4 });
  startRound(state, { openingPassive: false, initiative: sheetSpeeds[2] });
  if (briefing) {
    state.round = 0;
    return { state, view: {} };
  }
  stageActiveBeat(state, 1, 'horologist');
  if (!moveActive(state, { x: 2, y: 6 })) throw new Error('Sheet 2 opening move is blocked');
  const sexton = tokenAt(state, 2);
  Object.assign(sexton.intents[0], { name: 'Advance', skill: null, aim: null, mask: [], origin: { x: 9, y: 4 } });
  waitTurn(state);
  advance(state);
  state.undo.length = 0;
  state.effects.length = 0;
  return { state, view: { danger: true, showMove: true, showRange: true, skillIndex: 1, aim: { x: 8, y: 3 } } };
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

const sheets = [null, battleSheet, () => courtyardSheet(false), () => courtyardSheet(true), victorySheet];

export function createSheet(number) {
  return sheets[number]?.() ?? null;
}
