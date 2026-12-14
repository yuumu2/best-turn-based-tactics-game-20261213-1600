import assert from 'node:assert/strict';
import { classes } from './src/data/classes.js';
import { enemies } from './src/data/enemies.js';
import { maps, terrain } from './src/data/maps.js';
import { relics, statuses } from './src/data/relics.js';
import { attackMath, formatForecast, ledgerSummary, scoreBattle } from './src/engine/combat.js';
import { attackBounds, distance, movementRange, tileAt, unitAt } from './src/engine/grid.js';
import { beatFor, slotTimeline, tokenAt, tokensFor } from './src/engine/timeline.js';
import { createSheet, sheetSpeeds } from './src/sheets.js';

const battle = createSheet(1);
const before = battle.view.hitstop.before;
const move = createSheet(2);
const briefing = createSheet(3);
const { state } = createSheet(4);
const find = (scene, id) => scene.units.find(unit => unit.id === id);

const slots = [
  ['ironward-0', 'horologist', 'sexton-2', 'arbalest', 'pyre-3', 'halberdier', 'acolyte-4', 'vanguard', 'ironward-1'],
  ['bombardier', 'hound-4', 'chronoblade', 'acolyte-5', 'halberdier', 'breaker-6', 'vanguard', 'pyre-2', 'pyre-3', 'ironward-0', 'ironward-1'],
];
for (const [index, scene] of [before, move.state].entries()) {
  const units = scene.units.map(unit => ({ ...unit, speed: sheetSpeeds[index + 1][unit.id] ?? unit.speed }));
  assert.deepEqual(slotTimeline(units).map(token => [token.beat, token.unitIds[0]]),
    slots[index].map((id, beat) => [beat + 1, id]));
}

const arbalest = find(before, 'arbalest');
const pyre = find(before, 'pyre-3');
assert.deepEqual([arbalest.x, arbalest.y, pyre.x, pyre.y, distance(arbalest, pyre)], [4, 3, 7, 3, 3]);
assert.deepEqual([4, 5, 7].map(beat => tokenAt(before, beat).unitIds[0]), ['arbalest', 'pyre-3', 'acolyte-4']);
assert.equal(tokenAt(before, 8), undefined);
assert.equal(tokenAt(before, 10).unitIds[0], 'vanguard');
const acolyte = find(before, 'acolyte-4');
assert.ok(before.tiles.slice(0, acolyte.y).every(row => row[acolyte.x] !== 'P'));
assert.deepEqual([arbalest.speed, find(briefing.state, 'arbalest').speed], [9, 9]);
const pinnedForecast = 'SHUNT B5->B7 | 95% HIT | 10 BASE + 3 HIGH - 1 ARM + 6 CRASH = 18 DMG - KILL (16 HP) | ' +
  'B7 ACOLYTE -6 - SURVIVES 9 HP - MEND BROKEN | THREAT: NONE - PYRE BROKEN';
assert.equal(formatForecast(before, battle.view.preview), pinnedForecast);
assert.deepEqual([pyre.hp, find(battle.state, pyre.id).hp, acolyte.hp, find(battle.state, acolyte.id).hp,
  beatFor(battle.state, find(battle.state, acolyte.id)), battle.view.hitstop.saved], [16, 0, 15, 9, 8, 3]);
assert.equal(tokenAt(battle.state, 8).intents[0].broken, 'Crash');
assert.equal(battle.state.tokens.find(token => token.id === pyre.id).intents[0].broken, 'Defeated');

const { state: spire, view: intercept } = move;
const bombardier = find(spire, spire.activeId);
const hound = intercept.preview.target;
const skill = bombardier.skills[intercept.skillIndex];
const impact = intercept.preview.shunt.events[0];
assert.deepEqual([spire.map.id, spire.map.name, spire.round, spire.beat, bombardier.id],
  [5, 'Astral Spire Ramparts', 2, 1, 'bombardier']);
assert.deepEqual([bombardier.x, bombardier.y, bombardier.hp, tileAt(spire, bombardier).elevation,
  distance(bombardier, hound), movementRange(spire, bombardier).size - 1], [4, 3, 20, 2, 4, 22]);
assert.deepEqual(attackBounds(spire, bombardier, skill), [2, 4]);
assert.equal(skill.name, 'Concussion Bell');
assert.ok(spire.deployed.includes('chronoblade') && spire.deployed.includes('bombardier'));
assert.deepEqual([intercept.preview.shunt.from, intercept.preview.shunt.to, tokenAt(spire, 3).unitIds[0],
  impact.kind, impact.hits[0].amount], [2, 3, 'chronoblade', 'Intercept', 5]);
assert.deepEqual(intercept.preview.hit.math.terms, [[3, 'HIGH']]);
assert.deepEqual([hound.hp, hound.armor, intercept.preview.hit.math.base, intercept.preview.hit.math.hit,
  intercept.preview.hit.math.direct, intercept.preview.total, intercept.preview.remaining], [12, 0, 7, 100, 10, 15, 0]);
assert.ok(intercept.danger && intercept.showMove && intercept.showRange);
const net = spire.tokens.flatMap(token => token.intents).filter(intent => intent.skill?.damage).map(intent => {
  const source = find(spire, intent.unitId);
  const victim = unitAt(spire, intent.aim) ?? intent.mask.map(point => unitAt(spire, point)).find(body => body?.team === 'ally');
  const math = attackMath(spire, { ...source, ...intent.origin }, victim, intent.skill);
  assert.deepEqual(math.terms, [[-2, 'ARM']]);
  return [intent.name, math.direct];
});
assert.deepEqual(net, [['Spring Lunge', 4], ['Pyre Lob', 5], ['Pyre Lob', 5], ['Tower Slam', 8], ['Tower Slam', 8]]);

assert.equal(briefing.state.phase, 'BRIEFING');
assert.deepEqual(briefing.state.deployed, ['vanguard', 'halberdier', 'arbalest', 'horologist']);
assert.equal(briefing.state.map, maps.at(-1));
const vesper = briefing.state.units.find(unit => unit.tier === 'boss');
assert.deepEqual(tokensFor(briefing.state, vesper).map(token => token.beat), [2, 8]);
assert.deepEqual([briefing.state.map.id, briefing.state.map.par, briefing.state.map.cap,
  briefing.state.units.filter(unit => unit.team === 'enemy').reduce((sum, unit) => sum + unit.maxHp, 0)], [15, 7, 12, 100]);

assert.equal(state.phase, 'VICTORY');
assert.deepEqual(state.relics, ['pendulumBoots', 'ironCounterweight']);
assert.deepEqual(state.draft, ['brassEscapement', 'chimeResonator', 'gildedMainspring']);
const ledger = ledgerSummary(state);
assert.deepEqual(ledger.dealt, { Direct: 51, Crash: 36, Intercept: 15, Clockout: 0, Burn: 0, Fall: 0, Brazier: 6 });
assert.deepEqual([ledger.totalDealt, ledger.enemyBaseHp, ledger.enemyHealed, ledger.overkill], [108, 101, 0, 7]);
assert.equal(ledger.totalDealt, ledger.enemyBaseHp + ledger.enemyHealed + ledger.overkill);
assert.deepEqual([ledger.squadHp, ledger.squadMaxHp, ledger.damageTaken, ledger.healed], [76, 85, 15, 6]);
assert.equal(ledger.squadHp, ledger.squadMaxHp - ledger.damageTaken + ledger.healed);
const score = scoreBattle(state);
assert.deepEqual(score.rows.map(row => row.points), [360, 300, 120, 300, 300, -75]);
assert.deepEqual([score.total, score.medal.name, score.next.name, score.next.points, score.gap],
  [1305, 'PLATINUM', 'CHRONO-S', 1450, 145]);
assert.deepEqual([state.map.par, state.map.cap, ledger.enemyBaseHp], [5, 9, 101]);

const abilities = classes.flatMap(hero => [...hero.skills, ...hero.variants, hero.passive]);
assert.equal(new Set(abilities.map(ability => ability.name)).size, abilities.length);
assert.deepEqual([classes.length, abilities.length, enemies.filter(enemy => enemy.tier !== 'boss').length,
  enemies.filter(enemy => enemy.tier === 'boss').length, maps.length, relics.length, statuses.length, Object.keys(terrain).length],
  [8, 40, 18, 1, 15, 12, 6, 7]);
for (const [index, map] of maps.entries()) {
  assert.equal(map.id, index + 1);
  assert.equal(map.rows.length, 8);
  assert.ok(map.rows.every(row => row.length === 12 && [...row].every(code => terrain[code])));
  const spawns = [...map.deployment, ...map.hostiles.map(([id, x, y]) => {
    assert.ok(enemies.some(enemy => enemy.id === id));
    return [x, y];
  })];
  assert.equal(new Set(spawns.map(point => point.join(','))).size, spawns.length);
  for (const [x, y] of spawns) assert.ok(terrain[map.rows[y][x]].moveCost);
}
console.log('BELLSTRIKE sheet assertions passed.');
