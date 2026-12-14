import { damageSources, medals, score } from '../config.js';
import { relics as relicDefinitions } from '../data/relics.js';
import { areaMask, direction, distance, elevationDelta, hasCover, inAttackRange, isFlanked, neighbors, tileAt, tileKey, unitAt } from './grid.js';
import { addAnchor, beatFor, breakIntents, resolveShunt, swapBeats, tokensFor } from './timeline.js';

export function createLedger() {
  return { dealt: Object.fromEntries(damageSources.map(source => [source, 0])), enemyHealed: 0, overkill: 0,
    damageTaken: 0, healed: 0 };
}

export function applyDamage(state, unit, amount, source, token) {
  if (unit.hp <= 0 || amount <= 0) return 0;
  const lost = Math.min(unit.hp, amount);
  unit.hp -= lost;
  if (unit.team === 'enemy') {
    state.ledger.dealt[source] += amount;
    state.ledger.overkill += amount - lost;
  } else {
    state.ledger.damageTaken += lost;
  }
  if (unit.clockoutAnchor && token?.homeBeat === unit.clockoutAnchor.breaksWhenHitOrStaggered) unit.anchorBroken = true;
  if (!unit.hp) {
    for (const turn of tokensFor(state, unit)) {
      if (turn.unitIds.every(id => id === unit.id || !state.units.find(body => body.id === id)?.hp)) breakIntents(state, turn, 'Defeated');
    }
  }
  state.effects.push({ type: 'damage', source, id: unit.id, x: unit.x, y: unit.y, amount });
  return lost;
}

export function applyHeal(state, unit, amount) {
  if (unit.hp <= 0) return 0;
  const healed = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += healed;
  state.ledger[unit.team === 'enemy' ? 'enemyHealed' : 'healed'] += healed;
  return healed;
}

export function attackMath(state, actor, target, skill) {
  const height = elevationDelta(state, actor, target);
  const cover = !actor.passive?.ignoresCover && !skill.lob && hasCover(state, actor, target);
  const ranged = (skill.hit ?? 95) === 85;
  const flank = skill.teleport === 'behindTarget' || (!ranged && (skill.hit ?? 95) !== 100 && isFlanked(state, actor, target));
  const exposed = Boolean(target.status.exposed);
  const staggered = Boolean(target.status.staggered);
  const relics = actor.team === 'ally' ? state.relics : [];
  const hit = Math.max(35, Math.min(100, (skill.hit ?? 95) + Math.sign(height) * 10 - (cover ? 10 : 0) +
    (flank ? 10 : 0) + (exposed ? 10 : 0) + (staggered ? 10 : 0) +
    relicDefinitions.reduce((sum, relic) => sum + (relic.hitBonus && relic.elevation === tileAt(state, actor).elevation &&
      relics.includes(relic.id) ? relic.hitBonus : 0), 0)));
  const bulwark = neighbors(target).some(point => {
    const ally = unitAt(state, point);
    return ally?.team === target.team && ally.passive?.adjacentAllyArmor;
  });
  const piercing = actor.passive?.atRange === distance(actor, target) ? actor.passive.armorPierce : 0;
  const armor = exposed ? 0 : Math.max(0, target.armor + Number(bulwark) - piercing);
  const base = skill.damage;
  const terms = [
    [height > 0 ? 3 : 0, 'HIGH'], [flank ? 3 + (actor.passive?.flankDamageBonus ?? 0) : 0, 'FLANK'],
    [-armor, 'ARM'], [cover ? -2 : 0, 'COVER'], [target.status.guarded ? -3 : 0, 'GUARD'],
    [actor.status.staggered ? -3 : 0, 'STAGGER'], [skill.bonusAgainst?.some(status => target.status[status]) ? skill.bonusDamage : 0, 'STATUS'],
    [relics.includes('twinBellCrest') && actor.startedAdjacent ? 2 : 0, 'CREST'],
    [target.team === 'ally' && state.relics.includes('ironCounterweight') && ranged ? -1 : 0, 'COUNTERWEIGHT'],
  ].filter(([value]) => value);
  return { base, terms, hit, flank, direct: Math.max(1, base + terms.reduce((sum, [value]) => sum + value, 0)) };
}

function relevantToken(state, unit, tokenId) {
  const tokens = tokensFor(state, unit);
  return tokens.find(token => token.id === tokenId) ?? tokens.find(token => !token.acted) ?? tokens[0];
}

function displacement(state, actor, target, skill) {
  if ((!skill.knockback && !skill.pull) || (target.team === 'ally' && state.relics.includes('ironCounterweight'))) return;
  const vector = skill.pull ? direction(target, actor) : direction(actor, target);
  for (let step = 0; step < (skill.knockback ?? skill.pull); step++) {
    const point = { x: target.x + vector.x, y: target.y + vector.y };
    const tile = tileAt(state, point);
    if (tile?.fallDamage) applyDamage(state, target, tile.fallDamage, 'Fall');
    if (!tile || tile.impassable || unitAt(state, point)) return;
    Object.assign(target, point);
  }
}

function shift(state, actor, target, amount, flank, tokenId) {
  return resolveShunt(state, relevantToken(state, target, tokenId), amount, { source: actor, flank }, {
    damage: (...args) => applyDamage(state, ...args),
    heal: (...args) => applyHeal(state, ...args),
  });
}

function detonate(state, actor, point) {
  state.tiles[point.y][point.x] = '1';
  state.effects.push({ type: 'brazier', ...point });
  const mask = areaMask(actor, point, { area: 'cross' });
  const bodies = mask.map(tile => unitAt(state, tile)).filter(Boolean)
    .sort((a, b) => (beatFor(state, a) ?? Infinity) - (beatFor(state, b) ?? Infinity));
  for (const body of bodies) {
    applyDamage(state, body, 6, 'Brazier');
    if (body.hp > 0) shift(state, actor, body, 1, false);
  }
  for (const tile of mask) if (state.tiles[tile.y][tile.x] === 'B') detonate(state, actor, tile);
}

export function canUseSkill(state, actor, skill, aim) {
  if (!actor?.hp || !skill || !aim) return false;
  if (skill.target === 'emptyBeat') return Number.isInteger(aim.beat) && aim.beat > state.beat && aim.beat <= 12 &&
    !state.tokens.some(token => token.beat === aim.beat && (token.anchor || token.unitIds.some(id => state.units.find(unit => unit.id === id)?.hp)));
  if (!inAttackRange(state, actor, skill, aim)) return false;
  const target = unitAt(state, aim);
  if (skill.target === 'ally' || skill.target === 'lowestHpAlly') return target?.team === actor.team;
  if (skill.teleport) {
    if (!target || target.team === actor.team) return false;
    const vector = direction(actor, target);
    const behind = { x: target.x + vector.x, y: target.y + vector.y };
    const tile = tileAt(state, behind);
    return Boolean(tile && !tile.impassable && !unitAt(state, behind));
  }
  return Boolean(skill.area || target && target.team !== actor.team || state.tiles[aim.y][aim.x] === 'B' ||
    skill.destroysPillar && state.tiles[aim.y][aim.x] === 'P');
}

export function executeSkill(state, actor, skill, aim, { roll = () => 0, locked = false } = {}) {
  if (!locked && !canUseSkill(state, actor, skill, aim)) return null;
  if (skill.target === 'emptyBeat') return addAnchor(state, aim.beat) ? { hits: [], shifts: [] } : null;
  const target = unitAt(state, aim);
  if (skill.trigger) {
    actor.overwatch = { skill, tiles: areaMask(actor, aim, skill).map(tileKey) };
    return { hits: [], shifts: [] };
  }
  if (skill.target === 'ally' || skill.target === 'lowestHpAlly') {
    if (!target || target.team !== actor.team) return { hits: [], shifts: [] };
    if (skill.heal) applyHeal(state, target, skill.heal);
    if (aim.swap && skill.canSwapBeats) {
      const partner = state.tokens.find(token => token.id === aim.swapTokenId && token.team === actor.team);
      return swapBeats(state, partner, relevantToken(state, target)) ? { hits: [], shifts: [] } : null;
    }
    return { hits: [], shifts: skill.shunt ? [shift(state, actor, target, skill.shunt, false)] : [] };
  }
  if (skill.teleport && target) {
    const vector = direction(actor, target);
    actor.x = target.x + vector.x;
    actor.y = target.y + vector.y;
  }
  const mask = areaMask(actor, aim, skill);
  const aimedTile = state.tiles[aim.y]?.[aim.x];
  if (aimedTile === 'P' && skill.destroysPillar) state.tiles[aim.y][aim.x] = '1';
  const shuntBonus = tileAt(state, actor).shuntBonus ?? 0;
  const targets = mask.map(point => unitAt(state, point)).filter(Boolean)
    .sort((a, b) => (beatFor(state, a) ?? Infinity) - (beatFor(state, b) ?? Infinity));
  const hits = [], shifts = [];
  for (const victim of targets) {
    if (victim.team === actor.team) {
      if (skill.allyHeal) applyHeal(state, victim, skill.allyHeal);
      continue;
    }
    const splash = skill.splashDamage && victim !== target;
    const math = attackMath(state, actor, victim, splash ? { ...skill, damage: skill.splashDamage } : skill);
    hits.push({ id: victim.id, hp: victim.hp, math, landed: roll() * 100 < math.hit });
  }
  for (const hit of hits.filter(hit => hit.landed)) {
    const victim = state.units.find(unit => unit.id === hit.id);
    applyDamage(state, victim, hit.math.direct, 'Direct', relevantToken(state, victim, aim.tokenId));
    if (victim.hp > 0 && skill.status) victim.status[skill.status] = skill.status === 'burn' ? 2 : 1;
  }
  const shiftedTokens = new Set();
  for (const hit of hits.filter(hit => hit.landed)) {
    const victim = state.units.find(unit => unit.id === hit.id);
    if (!victim.hp) continue;
    const token = relevantToken(state, victim, aim.tokenId);
    if ((skill.shunt || shuntBonus) && token && !shiftedTokens.has(token.id)) {
      shiftedTokens.add(token.id);
      shifts.push({ id: victim.id, ...shift(state, actor, victim, (skill.shunt ?? 0) + shuntBonus, hit.math.flank, token.id) });
    }
    if (victim.hp > 0) displacement(state, actor, victim, skill);
  }
  for (const point of mask) if (state.tiles[point.y][point.x] === 'B' && skill.damage) detonate(state, actor, point);
  if (skill.jamsAdjacentBeats && target) {
    const targetBeat = beatFor(state, target);
    for (const unit of state.units) if (unit.team !== actor.team && Math.abs(beatFor(state, unit) - targetBeat) === 1) unit.status.jammed = 1;
  }
  if (skill.damage) delete actor.status.staggered;
  return { hits, shifts };
}

export function forecast(state, actor, skill, aim) {
  const { storage, undo, ...snapshot } = state;
  const trial = structuredClone(snapshot);
  const outcome = executeSkill(trial, trial.units.find(unit => unit.id === actor.id), skill, aim);
  const target = unitAt(state, aim);
  const hit = outcome?.hits.find(entry => entry.id === target?.id);
  if (!hit) return outcome;
  const shunt = outcome.shifts.find(entry => entry.id === target.id);
  const events = outcome.shifts.flatMap(entry => entry.events);
  const impacts = events.flatMap(event => [...(event.hits ?? []), ...(event.collateral ?? [])].map(impact => ({ ...impact, event })));
  const targetImpacts = impacts.filter(impact => impact.id === target.id);
  const collisionDamage = targetImpacts.reduce((sum, impact) => sum + impact.amount, 0);
  const collateral = impacts.filter(impact => impact.id !== target.id);
  const remaining = trial.units.find(unit => unit.id === target.id).hp;
  return { ...outcome, hit, target, remaining, shunt, targetImpacts, collisionDamage, collateral,
    total: hit.math.direct + collisionDamage, projected: trial };
}

const shortName = unit => ({ pyre: 'PYRE', acolyte: 'ACOLYTE' })[unit.archetype] ?? unit.name.toUpperCase();
const intentName = intent => (intent?.name.split(' ')[0] ?? 'INTENT').toUpperCase();

export function formatForecast(state, preview) {
  if (!preview?.hit) return '';
  const { hit, target, shunt, total, remaining, collateral } = preview;
  const math = hit.math;
  const terms = [...math.terms];
  if (math.direct !== math.base + terms.reduce((sum, [value]) => sum + value, 0)) terms.push([1 - math.base - terms.reduce((sum, [value]) => sum + value, 0), 'MIN']);
  for (const impact of preview.targetImpacts) terms.push([impact.amount, impact.event.kind.toUpperCase()]);
  const formula = math.base + ' BASE' + terms.map(([n, name]) => (n > 0 ? ' + ' : ' - ') + Math.abs(n) + ' ' + name).join('');
  const result = remaining ? 'SURVIVES ' + remaining + ' HP' : 'KILL (' + hit.hp + ' HP)';
  const parts = [shunt && shunt.from !== shunt.to ? 'SHUNT B' + shunt.from + '->B' + shunt.to : null,
    math.hit + '% HIT', formula + ' = ' + total + ' DMG - ' + result];
  for (const impact of collateral) {
    const unit = state.units.find(body => body.id === impact.id);
    const intent = state.tokens.find(token => token.beat === impact.event.beat)?.intents.find(entry => entry.unitId === unit.id);
    parts.push('B' + impact.event.beat + ' ' + shortName(unit) + ' -' + impact.amount + ' - ' +
      (impact.hp ? 'SURVIVES ' + impact.hp + ' HP' : 'KILL') + ' - ' + intentName(intent) + ' BROKEN');
  }
  const liveIntent = tokensFor(preview.projected, target).some(token => !token.acted && token.intents.some(intent => !intent.broken));
  parts.push('THREAT: ' + (liveIntent && remaining ? shortName(target) + ' ACTIVE' : 'NONE - ' + shortName(target) + ' BROKEN'));
  return parts.filter(Boolean).join(' | ');
}

export function ledgerSummary(state) {
  const enemies = state.units.filter(unit => unit.team === 'enemy');
  const allies = state.units.filter(unit => unit.team === 'ally');
  const sum = (units, field) => units.reduce((total, unit) => total + unit[field], 0);
  return { ...state.ledger, totalDealt: Object.values(state.ledger.dealt).reduce((total, amount) => total + amount, 0),
    enemyBaseHp: sum(enemies, 'maxHp'), enemyHp: sum(enemies, 'hp'), squadMaxHp: sum(allies, 'maxHp'), squadHp: sum(allies, 'hp') };
}

export function scoreBattle(state) {
  const rows = [
    ['Enemies Defeated', state.units.filter(unit => unit.team === 'enemy' && !unit.hp).length, score.defeated],
    ['Crashes & Intercepts', state.stats.collisions, score.collisions],
    ['Enemy Intents Broken', state.stats.intentsBroken, score.intentsBroken],
    ['Rounds Spared', state.map.par - state.round + 4, score.roundsSpared],
    ['Surviving Squad', state.units.filter(unit => unit.team === 'ally' && unit.hp).length, score.surviving],
    ['Squad Damage Taken', state.ledger.damageTaken, score.damageTaken],
  ].map(([name, count, weight]) => ({ name, count, weight, points: count * weight }));
  const total = rows.reduce((sum, row) => sum + row.points, 0);
  const tiers = medals.map(medal => ({ ...medal, points: Math.ceil(state.map.parScore * medal.fraction) }));
  const medal = tiers.findLast(tier => total >= tier.points) ?? null;
  const next = tiers.find(tier => total < tier.points) ?? null;
  return { rows, total, medal, next, gap: next ? next.points - total : 0 };
}
