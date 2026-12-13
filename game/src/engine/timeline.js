import { combat } from '../config.js';

export const tokenUnits = (state, token) => token?.unitIds.map(id => state.units.find(unit => unit.id === id)).filter(Boolean) ?? [];
export const hasLivingBody = (state, token) => token?.anchor || tokenUnits(state, token).some(unit => unit.hp > 0);
export const tokenAt = (state, beat) => state.tokens.find(token => token.beat === beat && hasLivingBody(state, token));
export const tokensFor = (state, unit) => state.tokens.filter(token => token.unitIds.includes(unit.id));
export const beatFor = (state, unit) => tokensFor(state, unit).find(token => !token.acted)?.beat ?? tokensFor(state, unit)[0]?.beat;

export function slotTimeline(units) {
  const tokens = [], seen = new Set();
  for (const unit of units.filter(unit => unit.hp > 0)) {
    const group = unit.sharedTokenGroup;
    if (group && seen.has(group)) continue;
    if (group) seen.add(group);
    const unitIds = group ? units.filter(body => body.hp > 0 && body.sharedTokenGroup === group).map(body => body.id) : [unit.id];
    for (const homeBeat of unit.twinBeats ?? [null]) {
      tokens.push({ id: homeBeat ? unit.id + ':' + homeBeat : unit.id, unitIds, team: unit.team, speed: unit.speed,
        x: unit.x, y: unit.y, homeBeat, beat: homeBeat, acted: false, intents: [] });
    }
  }
  const order = (a, b) => b.speed - a.speed || a.x - b.x || a.y - b.y || a.id.localeCompare(b.id);
  const ally = tokens.filter(token => !token.homeBeat && token.team === 'ally').sort(order);
  const enemy = tokens.filter(token => !token.homeBeat && token.team === 'enemy').sort(order);
  let team = (ally[0]?.speed ?? -Infinity) >= (enemy[0]?.speed ?? -Infinity) ? 'ally' : 'enemy';
  const queue = { ally, enemy };
  const other = current => current === 'ally' ? 'enemy' : 'ally';
  for (let beat = 1; beat <= combat.beats; beat++) {
    if (tokens.some(token => token.homeBeat === beat)) {
      team = 'ally';
      continue;
    }
    const token = queue[team].shift() ?? queue[other(team)].shift();
    if (!token) break;
    token.beat = beat;
    team = other(token.team);
  }
  return tokens.filter(token => token.beat).sort((a, b) => a.beat - b.beat);
}

export function addAnchor(state, beat) {
  if (!Number.isInteger(beat) || beat < 1 || beat > combat.beats || tokenAt(state, beat)) return false;
  state.tokens.push({ id: 'anchor:' + beat, beat, team: 'ally', acted: true, anchor: true, unitIds: [], intents: [] });
  return true;
}

export function breakIntents(state, token, reason) {
  for (const intent of token.intents) {
    if (intent.broken || (token.acted && !state.pendingIntents?.some(pending => pending.intent === intent))) continue;
    intent.broken = reason;
    if (token.team === 'enemy') state.stats.intentsBroken++;
  }
}

export function swapBeats(state, a, b) {
  if (!a || !b || a === b || a.acted || b.acted || a.team !== b.team || a.beat <= state.beat || b.beat <= state.beat) return false;
  [a.beat, b.beat] = [b.beat, a.beat];
  return true;
}

export function resolveShunt(state, token, amount, context, rules) {
  const result = { from: token?.beat, to: token?.beat, events: [] };
  if (!token || !amount || token.beat == null || !hasLivingBody(state, token)) return result;
  const { source, flank = false } = context;
  const bodies = tokenUnits(state, token);
  if (!flank && bodies.some(unit => unit.shuntResistance && !unit.status.exposed)) {
    amount -= Math.sign(amount);
  }
  if (!amount) return result;
  const origin = token.beat;
  const landing = Math.max(1, origin + amount);
  result.to = landing;
  token.beat = null;
  const openBeat = (preferred, minimum = 1) => {
    if (preferred >= minimum && preferred <= combat.beats && !tokenAt(state, preferred)) return preferred;
    for (let beat = combat.beats; beat >= minimum; beat--) if (!tokenAt(state, beat)) return beat;
    return null;
  };
  const place = (moving, beat, fallback) => {
    moving.beat = openBeat(beat, moving.acted ? 1 : state.beat + 1) ?? openBeat(fallback);
    if (moving.beat == null || (!moving.acted && moving.beat <= state.beat)) moving.acted = true;
  };
  const damage = (moving, amount, kind) => {
    const hits = [];
    for (const unit of tokenUnits(state, moving)) {
      if (unit.hp > 0) {
        rules.damage(unit, amount, kind, moving);
        hits.push({ id: unit.id, amount, hp: unit.hp });
      }
    }
    return hits;
  };
  function land(moving, beat, links, fallback) {
    if (beat > combat.beats) {
      const boss = tokenUnits(state, moving).find(unit => unit.clockoutAnchor);
      if (boss && moving.homeBeat === boss.clockoutAnchor.beat && !boss.anchorBroken) {
        place(moving, fallback, fallback);
        result.events.push({ kind: 'Anchored', beat });
        return;
      }
      breakIntents(state, moving, 'Clockout');
      moving.acted = true;
      const hits = moving.team === 'enemy' ? damage(moving, combat.clockout, 'Clockout') : [];
      result.events.push({ kind: 'Clockout', beat, hits });
      if (hasLivingBody(state, moving)) place(moving, combat.beats, fallback);
      if (source?.team === 'ally' && moving.team === 'enemy' && state.relics.includes('tickingTalisman')) rules.heal(source, 4);
      return;
    }
    const occupant = tokenAt(state, beat);
    if (!occupant || links >= combat.maxChain) {
      if (hasLivingBody(state, moving)) place(moving, beat, fallback);
      return;
    }
    if (moving.team === 'ally') {
      if (amount < 0 || occupant.team !== 'ally') {
        place(moving, fallback, fallback);
        return;
      }
      for (const unit of tokenUnits(state, moving)) unit.status.jammed = 1;
      for (const unit of tokenUnits(state, occupant)) unit.status.jammed = 1;
      result.events.push({ kind: 'Jammed', beat, hits: [] });
      land(moving, beat + 1, links + 1, fallback);
      return;
    }
    if (occupant.team === 'ally') {
      const resonator = state.relics.includes('chimeResonator');
      const hits = damage(moving, combat.intercept + (resonator ? 2 : 0), 'Intercept');
      if (resonator) for (const unit of tokenUnits(state, occupant)) unit.status.guarded = 1;
      state.stats.collisions++;
      result.events.push({ kind: 'Intercept', beat, hits });
      if (hasLivingBody(state, moving)) land(moving, beat + 1, links + 1, fallback);
      return;
    }
    if (moving.homeBeat === 2 && occupant.homeBeat === 8 && moving.unitIds[0] === occupant.unitIds[0]) {
      const hits = damage(moving, combat.selfCrash, 'Crash');
      state.stats.collisions++;
      result.events.push({ kind: 'Self-Crash', beat, hits });
      if (hasLivingBody(state, moving)) place(moving, fallback, fallback);
      return;
    }
    const crashDamage = combat.crash + (source?.team === 'ally' && state.relics.includes('brassEscapement') ? 2 : 0);
    const hits = damage(moving, crashDamage, 'Crash');
    const collateral = damage(occupant, crashDamage, 'Crash');
    breakIntents(state, occupant, 'Crash');
    for (const body of tokenUnits(state, occupant)) {
      if (body.hp > 0) body.status.staggered = 1;
    }
    for (const body of [...tokenUnits(state, occupant), ...tokenUnits(state, moving)]) {
      if (body.armorAfterCrash != null) body.armor = body.armorAfterCrash;
      if (body.bodiesPerToken) body.status.staggered = 1;
    }
    if (tokenUnits(state, moving).some(body => body.bodiesPerToken)) breakIntents(state, moving, 'Crash');
    state.stats.collisions++;
    result.events.push({ kind: 'Crash', beat, hits, collateral });
    occupant.beat = null;
    if (hasLivingBody(state, occupant)) land(occupant, beat + 1, links + 1, beat);
    if (hasLivingBody(state, moving)) place(moving, beat, fallback);
  }
  if (amount < 0 && landing <= state.beat) place(token, origin, origin);
  else land(token, landing, 0, origin);
  return result;
}
