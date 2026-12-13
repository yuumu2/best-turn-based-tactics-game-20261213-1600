import { applyDamage, applyHeal, forecast } from './engine/combat.js';
import { advance, createState, phases, startRound } from './engine/state.js';
import { resolveShunt, tokenAt } from './engine/timeline.js';

export const heldRelics = ['pendulumBoots', 'ironCounterweight'];

export const sheetSpeeds = {
  1: { 'ironward-0': 20, horologist: 19, 'sexton-2': 18, arbalest: 17,
    'pyre-3': 16, halberdier: 15, 'acolyte-4': 14, vanguard: 13, 'ironward-1': 12 },
  2: { horologist: 20, 'sexton-3': 19, arbalest: 18, 'militia-0': 17,
    halberdier: 16, 'ironward-2': 15, vanguard: 14, 'militia-1': 13, 'sexton-4': 12 },
};

function unit(state, id) {
  return state.units.find(body => body.id === id);
}

function stageSpeeds(state, sheet) {
  for (const body of state.units) {
    const speed = sheetSpeeds[sheet][body.id];
    if (speed != null) body.speed = speed;
  }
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
  const actor = unit(state, 'arbalest');
  const target = unit(state, 'pyre-3');
  const acolyte = unit(state, 'acolyte-4');
  stageSpeeds(state, 1);
  startRound(state, { openingPassive: false });
  // An earlier push cleared B8 so the forecast shows one Crash and one bump.
  resolveShunt(state, tokenAt(state, 8), 2, {}, {
    damage: (...args) => applyDamage(state, ...args),
    heal: (...args) => applyHeal(state, ...args),
  });
  stageActiveBeat(state, 4, actor.id);
  const aim = { x: target.x, y: target.y };
  const preview = forecast(state, actor, actor.skills[1], aim);
  if (!preview?.collateral?.some(impact => impact.id === acolyte.id)) throw new Error('Sheet 1 lost its Crash target');
  state.effects.length = 0;
  return { state, view: { aim, preview, skillIndex: 1, showMove: false } };
}

function courtyardSheet(briefing) {
  const state = createState();
  stageSpeeds(state, 2);
  startRound(state, { openingPassive: false });
  if (briefing) {
    state.round = 0;
    return { state, view: {} };
  }
  stageActiveBeat(state, 3, 'arbalest');
  return { state, view: { danger: true, showMove: true, showRange: true } };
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
