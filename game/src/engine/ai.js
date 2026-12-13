import { areaMask, attackRange, distance, movementRange, neighbors, tileAt, tileKey, unitAt } from './grid.js';
import { executeSkill } from './combat.js';
import { tokenUnits } from './timeline.js';

const living = (state, team) => state.units.filter(unit => unit.team === team && unit.hp > 0);
const closest = (point, units) => Math.min(...units.map(unit => distance(point, unit)));

function chooseIntent(state, unit, token) {
  const foes = living(state, 'ally');
  const friends = living(state, 'enemy').filter(friend => friend !== unit);
  const origins = [...movementRange(state, unit).values()];
  const candidates = [];
  for (const skill of unit.intents.filter(intent => !intent.beat || intent.beat === token.homeBeat)) {
    for (const origin of origins) {
      const preference = unit.positionPreference === 'highGround' ? tileAt(state, origin).elevation * 3 :
        unit.positionPreference === 'canal' && tileAt(state, origin).elevation === 0 ? 2 : 0;
      for (const aim of attackRange(state, unit, skill, origin)) {
        const mask = areaMask(origin, aim, skill);
        const target = unitAt(state, aim);
        const exposed = foes.filter(foe => mask.some(point => distance(point, foe) === 0));
        let value = 0;
        if (skill.damage && exposed.length) {
          value = skill.damage * exposed.length + exposed.reduce((sum, foe) => sum + (foe.hp <= skill.damage ? 5 : 0), 0);
          if (skill.preference === 'unguardedBackline') value += exposed.some(foe => !foe.status.guarded && foe.range[1] > 2) ? 4 : 0;
        } else if (skill.heal && friends.includes(target) && target.hp < target.maxHp) {
          value = 30 - target.hp / 10;
        } else if (skill.target === 'ally' && friends.includes(target)) {
          value = 3;
        } else if (skill.summon && !target && !tileAt(state, aim).impassable) {
          value = 2;
        }
        if (value) candidates.push({ skill, origin, aim, mask, value: value + preference - origin.cost / 4 });
      }
    }
  }
  candidates.sort((a, b) => b.value - a.value || tileKey(a.aim) - tileKey(b.aim));
  const best = candidates[0];
  const origin = best?.origin ?? origins.sort((a, b) => closest(a, foes) - closest(b, foes) || a.cost - b.cost)[0];
  return { unitId: unit.id, name: best?.skill.name ?? 'Advance', skill: best?.skill ?? null,
    origin: { x: origin.x, y: origin.y }, aim: best?.aim ?? null, mask: best?.mask ?? [],
    summon: Boolean(best?.skill.summon && !best.mask.some(point => foes.some(foe => distance(point, foe) === 0))),
    broken: null };
}

export function planIntents(state) {
  for (const token of state.tokens) {
    token.intents = token.team === 'enemy' ? tokenUnits(state, token).filter(unit => unit.hp > 0).map(unit => chooseIntent(state, unit, token)) : [];
  }
}

function executeIntent(state, token, intent, actions) {
  const actor = state.units.find(unit => unit.id === intent.unitId);
  if (!actor?.hp || intent.broken) return;
  const skill = intent.skill;
  if (intent.summon) {
    const friend = neighbors(actor).map(point => unitAt(state, point)).find(unit => unit?.team === actor.team);
    if (friend) executeSkill(state, actor, { ...skill, target: 'ally', shunt: skill.allyShunt }, friend, { locked: true });
    else actions.summon(skill.summon, intent.aim);
    return;
  }
  if (skill) executeSkill(state, actor, skill, intent.aim, { roll: actions.roll, locked: true });
}

export function executeEnemyBeat(state, token, actions) {
  for (const intent of token.intents) {
    const actor = state.units.find(unit => unit.id === intent.unitId);
    if (!actor?.hp || intent.broken) continue;
    actions.move(actor, intent.origin);
    if (!actor.hp || intent.broken || token.beat !== state.beat) continue;
    if (intent.skill?.chargeBeats) {
      const beat = state.beat + intent.skill.chargeBeats;
      if (beat <= 12) state.pendingIntents.push({ beat, tokenId: token.id, intent });
    } else {
      executeIntent(state, token, intent, actions);
    }
  }
}

export function executeChargedIntents(state, actions) {
  for (const pending of state.pendingIntents.filter(entry => entry.beat === state.beat)) {
    const token = state.tokens.find(entry => entry.id === pending.tokenId);
    executeIntent(state, token, pending.intent, actions);
  }
  state.pendingIntents = state.pendingIntents.filter(entry => entry.beat > state.beat);
}
