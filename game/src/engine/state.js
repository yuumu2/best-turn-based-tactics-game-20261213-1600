import { combat, deploymentSize } from '../config.js';
import { classes } from '../data/classes.js';
import { enemies } from '../data/enemies.js';
import { maps } from '../data/maps.js';
import { relics, relicDraftSize } from '../data/relics.js';
import { executeChargedIntents, executeEnemyBeat, planIntents } from './ai.js';
import { applyDamage, canUseSkill, createLedger, executeSkill } from './combat.js';
import { distance, movementRange, neighbors, tileAt, tileKey, unitAt } from './grid.js';
import { hasLivingBody, slotTimeline, tokenAt, tokenUnits } from './timeline.js';

export const phases = { BRIEFING: 'BRIEFING', BATTLE: 'BATTLE', ANIMATING: 'ANIMATING', VICTORY: 'VICTORY', DEFEAT: 'DEFEAT' };
export const defaultDeployment = ['vanguard', 'halberdier', 'arbalest', 'horologist'];
const storageKey = 'bellstrike-campaign-v1';

export function loadCampaign(storage) {
  try {
    const value = JSON.parse(storage?.getItem(storageKey));
    return { mapIndex: Math.max(0, Math.min(maps.length - 1, Number.isInteger(value?.mapIndex) ? value.mapIndex : 0)),
      relics: [...new Set(Array.isArray(value?.relics) ? value.relics.filter(id => relics.some(relic => relic.id === id)) : [])] };
  } catch {
    return { mapIndex: 0, relics: [] };
  }
}

export function saveCampaign(storage, game) {
  try {
    storage?.setItem(storageKey, JSON.stringify({ mapIndex: game.mapIndex, relics: game.relics }));
  } catch {
    // The current campaign remains playable when storage is unavailable.
  }
}

export function random(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

function spawn(definition, id, team, x, y, sharedTokenGroup) {
  return { ...definition, archetype: definition.id, id, team, x, y, maxHp: definition.hp, status: {},
    cooldowns: [0, 0, 0], sharedTokenGroup, anchorBroken: false };
}

export function createState({ mapIndex = 0, deployed = defaultDeployment, heldRelics = [], seed = 0xb311, storage } = {}) {
  const map = maps[mapIndex];
  const allies = deployed.map((id, index) => spawn(classes.find(hero => hero.id === id), id, 'ally', ...map.deployment[index]));
  const hostile = map.hostiles.map(([id, x, y, group], index) => spawn(enemies.find(enemy => enemy.id === id), id + '-' + index, 'enemy', x, y, group));
  return { phase: phases.BRIEFING, mapIndex, map, deployed: [...deployed], relics: [...heldRelics],
    tiles: map.rows.map(row => [...row]), units: [...allies, ...hostile], seed: seed >>> 0,
    round: 0, beat: 0, tokens: [], pendingIntents: [], activeId: null, moved: false,
    ledger: createLedger(), stats: { collisions: 0, intentsBroken: 0 }, effects: [],
    draft: [], chosenRelic: null, undo: [], storage };
}

export function toggleDeployment(state, id) {
  if (state.phase !== phases.BRIEFING || !classes.some(hero => hero.id === id)) return false;
  const index = state.deployed.indexOf(id);
  if (index >= 0) state.deployed.splice(index, 1);
  else if (state.deployed.length < deploymentSize) state.deployed.push(id);
  else return false;
  const hostile = state.units.filter(unit => unit.team === 'enemy');
  state.units = [...state.deployed.map((hero, index) => spawn(classes.find(definition => definition.id === hero), hero, 'ally',
    ...state.map.deployment[index])), ...hostile];
  return true;
}

export function startRound(state, { openingPassive = true, initiative } = {}) {
  state.round++;
  state.beat = 0;
  state.activeId = null;
  state.moved = false;
  state.pendingIntents = [];
  state.shuntRefundUsed = false;
  for (const unit of state.units) {
    unit.anchorBroken = false;
    delete unit.overwatch;
    unit.cooldowns = unit.cooldowns.map(cooldown => Math.max(0, cooldown - 1));
  }
  const horologist = openingPassive && state.round === 1 && state.units.find(unit => unit.hp && unit.passive?.mapOpeningBeats);
  const openingSpeed = Math.max(...state.units.filter(unit => unit.team === 'ally').map(unit => unit.speed)) + 1;
  const lineup = state.units.map(unit => {
    // A fixture can control slotting without rewriting the unit's displayed stats.
    const speed = initiative?.[unit.id] ?? (unit === horologist ? openingSpeed : unit.speed);
    return speed === unit.speed ? unit : { ...unit, speed };
  });
  state.tokens = slotTimeline(lineup);
  planIntents(state);
}

export function activeUnit(state) {
  return state.units.find(unit => unit.id === state.activeId && unit.hp > 0);
}

export function startBattle(state) {
  if (state.phase !== phases.BRIEFING || state.deployed.length !== deploymentSize) return false;
  state.phase = phases.BATTLE;
  startRound(state);
  advance(state);
  return true;
}

function endIfResolved(state) {
  if (state.phase === phases.VICTORY || state.phase === phases.DEFEAT) return true;
  if (!state.units.some(unit => unit.team === 'enemy' && unit.hp > 0)) {
    state.phase = phases.VICTORY;
    const available = relics.filter(relic => !state.relics.includes(relic.id));
    state.draft = [];
    while (available.length && state.draft.length < relicDraftSize) {
      state.draft.push(available.splice(Math.floor(random(state) * available.length), 1)[0].id);
    }
  } else if (!state.units.some(unit => unit.team === 'ally' && unit.hp > 0)) {
    state.phase = phases.DEFEAT;
  }
  if (state.phase === phases.BATTLE || state.phase === phases.ANIMATING) return false;
  state.activeId = null;
  return true;
}

function beginBeat(state, unit) {
  unit.startedAdjacent = neighbors(unit).some(point => unitAt(state, point)?.team === unit.team);
  if (unit.status.burn && unit.burnRound !== state.round) {
    unit.burnRound = state.round;
    applyDamage(state, unit, 3, 'Burn');
    if (--unit.status.burn === 0) delete unit.status.burn;
  }
}

function finishBeat(unit) {
  for (const status of ['guarded', 'pinned', 'jammed']) delete unit.status[status];
}

function moveAlong(state, actor, point) {
  const reached = movementRange(state, actor);
  let destination = reached.get(tileKey(point));
  if (!destination || destination.via == null) return false;
  const path = [];
  while (destination.via != null) {
    path.unshift(destination);
    destination = reached.get(destination.via);
  }
  const originalBeat = tokenAt(state, state.beat);
  for (const step of path) {
    actor.x = step.x;
    actor.y = step.y;
    state.effects.push({ type: 'step', id: actor.id, x: actor.x, y: actor.y });
    for (const watcher of state.units) {
      if (watcher.hp <= 0 || watcher.team === actor.team || !watcher.overwatch?.tiles.includes(tileKey(step))) continue;
      const { skill } = watcher.overwatch;
      delete watcher.overwatch;
      executeSkill(state, watcher, { ...skill, trigger: null, area: null }, step, { locked: true, roll: () => random(state) });
      if (!actor.hp) return true;
    }
    if (originalBeat && (originalBeat.beat !== state.beat || originalBeat.intents.some(intent => intent.unitId === actor.id && intent.broken))) break;
  }
  return true;
}

function summon(state, id, point) {
  if (!tileAt(state, point) || tileAt(state, point).impassable || unitAt(state, point)) return;
  if (state.units.filter(unit => unit.team === 'enemy' && unit.hp > 0).length >= 6) return;
  state.units.push(spawn(enemies.find(enemy => enemy.id === id), id + '-summon-' + state.units.length, 'enemy', point.x, point.y));
}

export function advance(state) {
  if (endIfResolved(state)) return;
  state.phase = phases.BATTLE;
  state.activeId = null;
  const actions = { roll: () => random(state), move: (actor, point) => moveAlong(state, actor, point),
    summon: (id, point) => summon(state, id, point) };
  while (state.phase === phases.BATTLE) {
    if (++state.beat > combat.beats) {
      if (state.round >= state.map.cap) {
        state.phase = phases.DEFEAT;
        return;
      }
      for (const unit of state.units) delete unit.status.exposed;
      startRound(state);
      continue;
    }
    executeChargedIntents(state, actions);
    if (endIfResolved(state)) return;
    const token = tokenAt(state, state.beat);
    if (!token || token.acted || !hasLivingBody(state, token)) continue;
    const bodies = tokenUnits(state, token).filter(unit => unit.hp > 0);
    for (const body of bodies) beginBeat(state, body);
    if (endIfResolved(state)) return;
    if (token.team === 'ally' && bodies[0]?.hp) {
      state.activeId = bodies[0].id;
      state.moved = false;
      return;
    }
    if (token.team === 'enemy') executeEnemyBeat(state, token, actions);
    if (token.beat === state.beat) {
      token.acted = true;
      for (const body of bodies) finishBeat(body);
    }
    if (endIfResolved(state)) return;
  }
}

function checkpoint(state) {
  const { undo, storage, ...data } = state;
  undo.push(structuredClone(data));
}

export function undoAction(state) {
  if (!state.undo.length || state.phase === phases.BRIEFING || state.chosenRelic) return false;
  Object.assign(state, state.undo.pop());
  return true;
}

export function moveActive(state, point) {
  const actor = activeUnit(state);
  if (state.phase !== phases.BATTLE || !actor || state.moved || !tileAt(state, point) || distance(actor, point) === 0 ||
      !movementRange(state, actor).has(tileKey(point))) return false;
  checkpoint(state);
  moveAlong(state, actor, point);
  state.moved = true;
  return true;
}

function closeAction(state, actor) {
  const token = tokenAt(state, state.beat);
  if (token) token.acted = true;
  finishBeat(actor);
  state.activeId = null;
  if (!endIfResolved(state)) state.phase = phases.ANIMATING;
}

export function useSkill(state, index, aim) {
  const actor = activeUnit(state), skill = actor?.skills[index];
  if (state.phase !== phases.BATTLE || !skill || actor.cooldowns[index] || !canUseSkill(state, actor, skill, aim)) return null;
  checkpoint(state);
  const outcome = executeSkill(state, actor, skill, aim, { roll: () => random(state) });
  if (!outcome) {
    undoAction(state);
    return null;
  }
  actor.cooldowns[index] = skill.cooldown ?? 0;
  if (outcome.shifts.some(shift => shift.from !== shift.to) && !state.shuntRefundUsed && state.relics.includes('gildedMainspring')) {
    actor.cooldowns[index] = Math.max(0, actor.cooldowns[index] - 1);
    state.shuntRefundUsed = true;
  }
  closeAction(state, actor);
  return outcome;
}

export function waitTurn(state) {
  const actor = activeUnit(state);
  if (state.phase !== phases.BATTLE || !actor) return false;
  checkpoint(state);
  closeAction(state, actor);
  return true;
}

export function chooseRelic(state, id) {
  if (state.phase !== phases.VICTORY || state.chosenRelic || !state.draft.includes(id)) return false;
  state.relics.push(id);
  state.chosenRelic = id;
  saveCampaign(state.storage, state);
  return true;
}

export function nextMap(state, replay = false) {
  if (!replay && (state.phase !== phases.VICTORY || state.draft.length && !state.chosenRelic || state.mapIndex >= maps.length - 1)) return state;
  const next = createState({ mapIndex: state.mapIndex + (replay ? 0 : 1), deployed: state.deployed,
    heldRelics: state.relics, seed: state.seed, storage: state.storage });
  saveCampaign(next.storage, next);
  return next;
}
