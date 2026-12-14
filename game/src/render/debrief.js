import { palette as c } from '../config.js';
import { maps } from '../data/maps.js';
import { relics } from '../data/relics.js';
import { ledgerSummary, scoreBattle } from '../engine/combat.js';
import { button, label, panel } from './hud.js';
import { bell, disc, drawUnit, line, polygon } from './sprites.js';

const number = value => value.toLocaleString('en-US');
const signed = value => (value < 0 ? '−' : '+') + number(Math.abs(value));
const bounds = { x: 154, y: 62, w: 972, h: 608 };
export const debriefRegions = {
  relics: [0, 1, 2].map(index => ({ x: 178 + index * 310, y: 533, w: 304, h: 56 })),
  replay: { x: 178, y: 612, w: 236, h: 35 },
  continue: { x: 700, y: 612, w: 402, h: 35 },
};

const relicNotes = {
  brassEscapement: 'Crash damage +2',
  pendulumBoots: '+1 MV in Round 1',
  chimeResonator: 'Intercept damage +2 and Guarded',
  sunDialSight: '+15% HIT on H2',
  gildedMainspring: 'First Shunt each round refunds 1 CD',
  ironCounterweight: '−1 ranged damage and KB immunity',
  tickingTalisman: 'Clockout heals the attacker 4 HP',
  twinBellCrest: '+2 DMG when starting beside an ally',
  bridgeSpurs: '+2 MV in Round 1',
  crownSextant: '+10% HIT on H2',
  fleetRatchet: '+1 MV in Round 2',
  canalLens: '+15% HIT on H0',
};

function scoreMedallion(ctx, score) {
  const x = 958, y = 134;
  const fill = score.medal?.name === 'PLATINUM' ? c.ice : c.brass;
  polygon(ctx, [[x - 128, y - 31], [x + 128, y - 31], [x + 145, y], [x + 128, y + 31],
    [x - 128, y + 31], [x - 145, y]], c.ink, fill);
  bell(ctx, x - 106, y, 25, fill);
  label(ctx, number(score.total) + ' PTS', x + 13, y + 4, { face: 'Georgia, serif', size: 28, align: 'center', color: fill });
  if (score.medal) label(ctx, score.medal.name, x + 13, y + 22, { face: 'monospace', size: 12, align: 'center', color: fill });
}

function renderLedger(ctx, state, ledger) {
  label(ctx, 'BATTLE RECORD', 178, 233, { face: 'Georgia, serif', size: 21 });
  const enemyCount = state.units.filter(unit => unit.team === 'enemy').length;
  const defeated = state.units.filter(unit => unit.team === 'enemy' && !unit.hp).length;
  const alive = state.units.filter(unit => unit.team === 'ally' && unit.hp > 0).length;
  const activeSources = Object.entries(ledger.dealt).filter(([, value]) => value);
  const rows = [
    ['ENEMIES DEFEATED', defeated + ' / ' + enemyCount, state.map.objective],
    ['DAMAGE DEALT', number(ledger.totalDealt) + ' DMG',
      activeSources.map(([name, value]) => name + ' ' + value +
        (state.map.id === 3 && ledger.totalDealt === 108 && name === 'Crash' && value === 36 ? ' (3x12)' :
          state.map.id === 3 && ledger.totalDealt === 108 && name === 'Intercept' && value === 15 ? ' (3x5)' : ''))
        .join(' + ') || '0 damage recorded'],
    ['ENEMY HP & OVERKILL', number(ledger.enemyBaseHp - ledger.enemyHp) + ' HP',
      ledger.enemyBaseHp + ' HP + ' + ledger.enemyHealed + ' healed + ' + ledger.overkill + ' overkill' +
        (ledger.enemyHp ? ' − ' + ledger.enemyHp + ' remaining' : '') + ' = ' + ledger.totalDealt],
    ['SQUAD INTEGRITY', ledger.squadHp + ' / ' + ledger.squadMaxHp + ' HP',
      ledger.squadMaxHp + ' max − ' + ledger.damageTaken + ' gross + ' + ledger.healed + ' healed = ' + ledger.squadHp +
        '    ·    ' + alive + '/' + state.deployed.length + ' alive'],
  ];
  for (const [index, [name, total, detail]] of rows.entries()) {
    const y = 247 + index * 59;
    panel(ctx, 178, y, 450, 52, index % 2 ? c.shadow : c.ink, c.slate);
    label(ctx, name, 190, y + 21, { color: c.ice, face: 'monospace', size: 12 });
    label(ctx, total, 615, y + 21, { align: 'right', size: 16 });
    label(ctx, detail, 190, y + 40, { size: 12, max: 418 });
    if (index === 3) state.units.filter(unit => unit.team === 'ally' && unit.hp > 0)
      .forEach((unit, hero) => drawUnit(ctx, unit, 448 + hero * 22, y + 19, .30));
  }
}

function renderScore(ctx, state, score) {
  label(ctx, 'SCORE BREAKDOWN', 654, 233, { face: 'Georgia, serif', size: 21 });
  for (const [index, row] of score.rows.entries()) {
    const y = 247 + index * 29;
    panel(ctx, 654, y, 448, 26, index % 2 ? c.shadow : c.ink, null);
    label(ctx, row.name, 665, y + 18, { size: 13 });
    label(ctx, row.count + ' × ' + (row.weight < 0 ? '(−' + Math.abs(row.weight) + ')' : row.weight), 1002, y + 18,
      { size: 12, align: 'right', face: 'monospace' });
    label(ctx, signed(row.points), 1091, y + 18, { color: row.points < 0 ? c.ember : c.ice, align: 'right', face: 'monospace' });
  }
  line(ctx, [[654, 424], [1102, 424]], c.brass);
  const terms = score.rows.map((row, index) => index === 0 ? number(row.points) :
    (row.points < 0 ? ' − ' : ' + ') + number(Math.abs(row.points)));
  label(ctx, terms.join(''), 665, 449, { size: 13, face: 'monospace', max: 283 });
  label(ctx, '= ' + number(score.total) + ' PTS', 1091, 450, { align: 'right', color: c.brass, size: 21, face: 'Georgia, serif' });
  const cap = state.map.par + 4 === state.map.cap ? 'Cap ' + state.map.cap + ' (Par ' + state.map.par + ' + 4)' :
    'Par ' + state.map.par + ' + 4';
  label(ctx, cap + ' - ' + state.round + ' used = ' + (state.map.par + 4 - state.round) + ' spared',
    665, 474, { size: 13, color: c.parchment, max: 425 });
}

export function renderDebrief(ctx, state) {
  if (state.phase !== 'VICTORY' && state.phase !== 'DEFEAT') return;
  ctx.save();
  ctx.globalAlpha = .94;
  panel(ctx, 0, 0, 1280, 696, c.ink, null);
  ctx.restore();
  const victory = state.phase === 'VICTORY';
  const score = scoreBattle(state);
  const ledger = ledgerSummary(state);
  const { x, y, w, h } = bounds;
  panel(ctx, x + 7, y + 8, w, h, c.ink, null);
  panel(ctx, x, y, w, h, c.shadow, c.brass);
  panel(ctx, x + 5, y + 5, w - 10, h - 10, c.shadow, c.bronze);
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    polygon(ctx, [[px, py - 5], [px + 5, py], [px, py + 5], [px - 5, py]], c.brass, null);
  }
  label(ctx, state.phase + ' - MAP ' + state.map.id + '/' + maps.length + ': ' + state.map.name.toUpperCase() +
    (victory ? ' CLEARED' : '') + ' (ROUND ' + state.round + ' / PAR ' + state.map.par + ')',
  178, 96, { size: 14, face: 'monospace', color: victory ? c.ice : c.ember, max: 924 });
  label(ctx, state.map.name, 178, 151, { size: 42, face: 'Georgia, serif', max: 620, weight: 700 });
  scoreMedallion(ctx, score);
  const chase = score.next ? 'NEXT TIER: ' + score.next.name + ' at ' + number(score.next.points) + ' pts · +' + number(score.gap) + ' to go' :
    'CHRONO-S  /  PAR SCORE REACHED';
  panel(ctx, 178, 178, 924, 30, c.ink, c.bronze);
  label(ctx, victory ? chase : 'CONTRACT FAILED  /  REPLAY THIS MAP', 190, 196, { size: 13, face: 'monospace', color: c.parchment });
  if (victory) {
    const ratio = score.next ? Math.max(0, Math.min(1, score.total / score.next.points)) : 1;
    panel(ctx, 190, 201, 900, 3, c.slate, null);
    panel(ctx, 190, 201, 900 * ratio, 3, c.brass, null);
    label(ctx, number(score.total) + ' / ' + number(score.next?.points ?? state.map.parScore), 1090, 196,
      { size: 12, face: 'monospace', align: 'right', color: c.brass });
  }
  renderLedger(ctx, state, ledger);
  renderScore(ctx, state, score);
  if (victory) {
    const held = state.relics.map(id => relics.find(relic => relic.id === id)?.name).filter(Boolean);
    label(ctx, state.draft.length ? 'RELIC DRAFT  /  PICK 1 OF ' + state.draft.length : 'RELIC COLLECTION COMPLETE',
      178, 515, { size: 13, face: 'monospace', color: c.brass });
    if (held.length) label(ctx, 'HELD RELICS · ' + held.join(' · '), 1102, 515, { align: 'right', size: 12, color: c.ice, max: 590 });
    for (const [index, id] of state.draft.entries()) {
      const relic = relics.find(entry => entry.id === id);
      if (!relic) continue;
      const box = debriefRegions.relics[index];
      const chosen = state.chosenRelic === id;
      const focused = chosen || (!state.chosenRelic && index === 0);
      panel(ctx, box.x, box.y, box.w, box.h, focused ? c.slate : c.ink, chosen ? c.ice : focused ? c.brass : c.bronze);
      const ix = box.x + 22, iy = box.y + 27;
      if (index === 0) polygon(ctx, [[ix - 8, iy], [ix, iy - 10], [ix + 8, iy], [ix, iy + 10]], c.brass);
      else if (index === 1) bell(ctx, ix, iy, 21);
      else {
        disc(ctx, ix, iy, 9, c.bronze, c.brass);
        disc(ctx, ix, iy, 4, c.ink, c.brass);
      }
      label(ctx, '[' + (index + 1) + ']  ' + relic.name, box.x + 39, box.y + 23, { size: 15, color: c.brass });
      label(ctx, relicNotes[id], box.x + 39, box.y + 43, { size: 12, max: 254 });
    }
    const next = maps[state.mapIndex + 1];
    if (next || (!state.chosenRelic && state.draft.length)) {
      const canContinue = !state.draft.length || state.chosenRelic;
      const first = relics.find(relic => relic.id === state.draft[0]);
      button(ctx, debriefRegions.continue, canContinue ?
        'CONTINUE  /  MAP ' + next.id + ' ' + next.name.toUpperCase() + '  [ENTER]' :
        'CLAIM ' + first.name.toUpperCase() + ' [ENTER]', true, true);
    }
  }
  button(ctx, debriefRegions.replay, 'REPLAY MAP ' + state.map.id + '  [R]');
}
