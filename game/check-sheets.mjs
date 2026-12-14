import assert from 'node:assert/strict';
import { attackMath, formatForecast, ledgerSummary, scoreBattle } from './src/engine/combat.js';
import { tileAt } from './src/engine/grid.js';
import { slotTimeline, tokenAt } from './src/engine/timeline.js';
import { createSheet, sheetSpeeds } from './src/sheets.js';
import { classes } from './src/data/classes.js';
import { enemies } from './src/data/enemies.js';
import { maps, terrain } from './src/data/maps.js';
import { relics, statuses } from './src/data/relics.js';

const battle = createSheet(1);
const move = createSheet(2);

const expectedSlots = {
  1: ['ironward-0', 'horologist', 'sexton-2', 'arbalest', 'pyre-3', 'halberdier', 'acolyte-4', 'vanguard', 'ironward-1'],
  2: ['horologist', 'sexton-3', 'halberdier', 'militia-0', 'arbalest', 'ironward-2', 'vanguard', 'militia-1', 'sexton-4'],
};

for (const [number, sheet] of [[1, battle], [2, move]]) {
  const units = sheet.state.units.map(unit => ({ ...unit, speed: sheetSpeeds[number][unit.id] ?? unit.speed }));
  assert.deepEqual(slotTimeline(units).map(token => [token.beat, token.unitIds[0]]),
    expectedSlots[number].map((id, index) => [index + 1, id]));
}

assert.deepEqual([4, 5, 7].map(beat => tokenAt(battle.state, beat).unitIds[0]), ['arbalest', 'pyre-3', 'acolyte-4']);
assert.equal(tokenAt(battle.state, 8), undefined);
assert.equal(tokenAt(battle.state, 10).unitIds[0], 'vanguard');
assert.deepEqual([battle.view.previousShift.from, battle.view.previousShift.to], [8, 10]);
const collateral = battle.state.units.find(unit => unit.id === 'acolyte-4');
assert.ok(battle.state.tiles.slice(0, collateral.y).every(row => row[collateral.x] !== 'P'));
assert.equal(tokenAt(move.state, 3).unitIds[0], 'halberdier');
assert.equal(move.state.activeId, 'halberdier');
assert.equal(tileAt(move.state, move.state.units.find(unit => unit.id === 'arbalest')).elevation, 2);
assert.ok(move.view.danger && move.view.showMove && move.view.showRange);
const halberdier = move.state.units.find(unit => unit.id === 'halberdier');
assert.deepEqual([halberdier.x, halberdier.y], [7, 4]);
assert.equal(tileAt(move.state, { x: 6, y: 4 }).shuntBonus, 1);
assert.equal(halberdier.skills[move.view.skillIndex].shunt, 2);
const militia = move.state.units.find(unit => unit.id === tokenAt(move.state, 4).unitIds[0]);
const slash = tokenAt(move.state, 4).intents[0];
assert.deepEqual([militia.x, militia.y, slash.aim?.x, slash.aim?.y], [8, 3, 7, 4]);
assert.equal(attackMath(move.state, { ...militia, ...slash.origin }, halberdier, slash.skill).direct, 5);
const briefing = createSheet(3);
assert.equal(briefing.state.phase, 'BRIEFING');
assert.equal(briefing.state.deployed.length, 4);
assert.equal(briefing.state.map.id, 1);
for (const id of ['horologist', 'sexton-3']) {
  const before = briefing.state.units.find(unit => unit.id === id);
  const after = move.state.units.find(unit => unit.id === id);
  const displacement = Math.abs(before.x - after.x) + Math.abs(before.y - after.y);
  assert.ok(displacement === 1 || displacement === 2, id + ' must advance before B3');
}
assert.deepEqual([battle, move, briefing].map(sheet => sheet.state.units.find(unit => unit.id === 'arbalest').speed), [9, 9, 9]);

const pinnedForecast = 'SHUNT B5->B7 | 95% HIT | 10 BASE + 3 HIGH - 1 ARM + 6 CRASH = 18 DMG - KILL (16 HP) | ' +
  'B7 ACOLYTE -6 - SURVIVES 9 HP - MEND BROKEN | THREAT: NONE - PYRE BROKEN';
assert.equal(formatForecast(battle.state, battle.view.preview), pinnedForecast);

const { state } = createSheet(4);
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

const abilities = classes.flatMap(hero => [...hero.skills, ...hero.variants, hero.passive]);
assert.equal(new Set(abilities.map(ability => ability.name)).size, abilities.length);
assert.deepEqual([classes.length, abilities.length, enemies.filter(enemy => enemy.tier !== 'boss').length,
  enemies.filter(enemy => enemy.tier === 'boss').length, maps.length, relics.length, statuses.length, Object.keys(terrain).length],
  [8, 40, 18, 1, 15, 12, 6, 7]);
assert.deepEqual([state.map.par, state.map.cap, ledger.enemyBaseHp], [5, 9, 101]);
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
