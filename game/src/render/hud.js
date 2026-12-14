import { deploymentSize, layout, palette as c } from '../config.js';
import { classes } from '../data/classes.js';
import { enemies } from '../data/enemies.js';
import { maps } from '../data/maps.js';
import { relics } from '../data/relics.js';
import { attackMath, formatForecast, scoreBattle } from '../engine/combat.js';
import { attackBounds, movementBudget, movementRange, tileAt } from '../engine/grid.js';
import { tokenAt, tokenUnits } from '../engine/timeline.js';
import { collisionLane } from './board.js';
import { bell, disc, drawUnit, line, polygon } from './sprites.js';

export function label(ctx, value, x, y, { size = 13, color = c.parchment, align = 'left', face = 'system-ui', weight = 600, max } = {}) {
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px ' + face;
  if (max == null) ctx.fillText(value, x, y);
  else ctx.fillText(value, x, y, max);
}

export function panel(ctx, x, y, w, h, fill = c.shadow, stroke = c.slate) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
}

export function button(ctx, rect, text, enabled = true, primary = false) {
  const { x, y, w, h } = rect;
  panel(ctx, x, y, w, h, primary && enabled ? c.brass : c.ink, enabled ? c.brass : c.slate);
  label(ctx, text, x + w / 2, y + h / 2 + 4, { align: 'center', color: !enabled ? c.steel : primary ? c.ink : c.brass, max: w - 14, weight: 750 });
}

export const hudRegions = {
  roster: classes.map((_, index) => ({ x: 812 + index % 2 * 224, y: 153 + Math.floor(index / 2) * 86, w: 216, h: 78 })),
  deploy: { x: 812, y: 570, w: 440, h: 37 },
  skills: [0, 1, 2].map(index => ({ x: 812, y: 242 + index * 54, w: 440, h: 48 })),
  confirm: { x: 812, y: 570, w: 440, h: 37 },
};

function starburst(ctx, x, y) {
  const points = Array.from({ length: 24 }, (_, i) => {
    const a = i * Math.PI / 12;
    const r = i % 2 ? 19 : 23;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  polygon(ctx, points, c.brass, c.parchment);
}

function railPill(ctx, value, x, y, fill = c.brass) {
  ctx.font = '800 12px monospace';
  const width = Math.ceil(ctx.measureText(value).width) + 16;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y, width, 17, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  label(ctx, value, x, y + 12, { size: 12, align: 'center', face: 'monospace', color: c.ink, weight: 800 });
}

function railUnitName(state, unit) {
  const names = { vesper: 'VESPER', sexton: 'SEXTON', militia: 'MILITIA', longbow: 'LONGBOW',
    pyre: 'CENSER-PYRE', acolyte: 'CHIME-ACOLYTE' };
  const identical = state.units.filter(body => body.archetype === unit.archetype && body.team === unit.team);
  const suffix = identical.length > 1 && !unit.sharedTokenGroup ? ' ' + (identical.indexOf(unit) + 1) : '';
  return (names[unit.archetype] ?? unit.name).toUpperCase() + suffix;
}

export function renderRail(ctx, state, view = {}) {
  panel(ctx, 0, 0, 1280, 96, c.ink, null);
  line(ctx, [[0, 94.5], [1280, 94.5]], c.brass);
  if (state.phase === 'BRIEFING') {
    bell(ctx, 46, 44, 41);
    label(ctx, 'BELLSTRIKE', 75, 54, { size: 42, face: 'Georgia, serif', weight: 750 });
    label(ctx, 'SHUNT THE CLOCK  /  BREAK THE LINE', 397, 53, { color: c.brass, size: 15, face: 'monospace' });
    label(ctx, 'CAMPAIGN  /  ' + state.map.id + ' OF ' + maps.length, 1250, 53, { color: c.ice, align: 'right', face: 'monospace' });
    return;
  }
  const { centers, impact } = collisionLane(state, view);
  const row = 44;
  label(ctx, 'TURN', 18, 42, { face: 'monospace', color: c.brass });
  label(ctx, 'TRACK', 18, 58, { face: 'monospace', color: c.brass });
  line(ctx, [[92, row], [1250, row]], c.slate, 2);
  const preview = view.preview;
  if (impact) {
    const from = centers[preview.shunt.from - 1], to = centers[impact.beat - 1];
    ctx.beginPath();
    ctx.moveTo(from + 8, row - 15);
    ctx.quadraticCurveTo((from + to) / 2, -12, to - 17, row - 15);
    ctx.strokeStyle = c.brass;
    ctx.lineWidth = 2;
    ctx.stroke();
    polygon(ctx, [[to - 25, row - 15], [to - 17, row - 15], [to - 20, row - 23]], c.brass, null);
    railPill(ctx, 'SHUNT +' + (preview.shunt.to - preview.shunt.from), (from + to) / 2, 2);
    line(ctx, [[to, 20], [to, row - 20]], c.brass, 2);
    railPill(ctx, impact.kind.toUpperCase() + ' +' + (impact.hits[0]?.amount ?? 6), to, 2);
    if (impact.kind === 'Crash' && impact.beat < centers.length) {
      const bumpX = centers[impact.beat];
      ctx.save();
      ctx.setLineDash([3, 3]);
      line(ctx, [[to + 23, row + 4], [bumpX - 22, row + 4]], c.brass, 2);
      ctx.restore();
      label(ctx, '→ B' + (impact.beat + 1), (to + bumpX) / 2, row - 4,
        { align: 'center', face: 'monospace', size: 11, color: c.brass });
    }
  }
  for (const [i, x] of centers.entries()) {
    const beat = i + 1;
    const token = tokenAt(state, beat);
    const unit = tokenUnits(state, token).find(body => body.hp > 0);
    const active = beat === state.beat;
    const source = impact && beat === preview.shunt.from;
    const destination = impact && beat === impact.beat;
    const teamColor = token?.team === 'ally' ? c.ice : c.ember;
    if (active) disc(ctx, x, row, 22, c.shadow, c.brass);
    if (source) {
      for (let j = 0; j < 2; j++) {
        const left = x - 31 + j * 7;
        line(ctx, [[left, row - 6], [left + 6, row], [left, row + 6]], c.brass, 2);
      }
    }
    if (destination) starburst(ctx, x, row);
    disc(ctx, x, row, 17, destination ? c.ink : active ? c.brass : !token || token.acted ? c.shadow : teamColor,
      source || destination ? c.brass : token ? c.ink : c.steel);
    label(ctx, 'B' + beat, x, row + 4, { align: 'center', face: 'monospace', size: 12,
      color: active || token && !token.acted && !destination ? c.ink : c.parchment });
    if (unit || token?.anchor) {
      const name = unit ? railUnitName(state, unit) : 'ANCHOR';
      label(ctx, name, x, 76, { align: 'center', size: 11, face: 'monospace', color: teamColor, max: 88 });
      const intent = token.intents.find(entry => entry.unitId === unit?.id);
      const call = intent?.name.split(' ')[0].toUpperCase();
      const tag = view.previousShift?.to === beat ? 'FROM B' + view.previousShift.from :
        source && intent ? call : destination && intent ? call + ' BROKEN' : intent?.broken ? 'BROKEN' :
        token.acted && !token.anchor ? 'ACTED' : intent?.name.toUpperCase();
      if (tag) label(ctx, tag, x, 90,
        { align: 'center', size: 11, face: 'monospace', color: source || destination ? c.brass : c.parchment, max: 88 });
    } else if (view.previousShift?.from === beat) {
      label(ctx, 'VACATED', x, 76, { align: 'center', size: 11, face: 'monospace', color: c.ice });
      label(ctx, 'SHUNT → B' + view.previousShift.to, x, 90, { align: 'center', size: 11, face: 'monospace', color: c.parchment });
    }
  }
}

const skillFacts = skill => [
  skill.damage && skill.damage + ' DMG', skill.range && 'RNG ' + skill.range.join('–'),
  skill.shunt && 'SHUNT ' + (skill.shunt > 0 ? '+' : '') + skill.shunt,
  skill.knockback && 'KB ' + skill.knockback, skill.status?.toUpperCase(),
  skill.allyHeal && 'HEAL ' + skill.allyHeal, skill.anchor && 'ALLIED INTERCEPT TOKEN',
  skill.trigger && 'ON FIRST ENEMY MOVE', skill.cooldown && 'CD ' + skill.cooldown,
].filter(Boolean).join('  ·  ');

const passiveText = {
  vanguard: 'Adjacent allies gain +1 ARM.', halberdier: 'Thrusts at range 2 pierce 1 ARM.',
  arbalest: 'On H2, maximum range increases by 1.', horologist: 'Opens each map on B1 or B2.',
  bombardier: 'Lobs over pillars and ignores half cover.', chronoblade: 'Flank attacks deal +6 DMG.',
};

function briefing(ctx, state) {
  label(ctx, 'BELLGUARD ROSTER', 812, 134, { size: 21, face: 'Georgia, serif' });
  label(ctx, state.deployed.length + ' DEPLOYED', 1252, 134, { align: 'right', color: c.ice, face: 'monospace' });
  classes.forEach((hero, index) => {
    const { x, y, w, h } = hudRegions.roster[index];
    const deployed = state.deployed.includes(hero.id);
    panel(ctx, x, y, w, h, c.ink, deployed ? c.ice : c.slate);
    drawUnit(ctx, { ...hero, team: 'ally' }, x + 33, y + 40, .91);
    label(ctx, hero.name.toUpperCase(), x + 66, y + 27, { size: 13 });
    label(ctx, hero.hero, x + 66, y + 45, { size: 12, color: c.ice });
    label(ctx, 'HP ' + hero.hp + '  MV ' + hero.move + '  ARM ' + hero.armor + '  SPD ' + hero.speed,
      x + 66, y + 63, { size: 10, face: 'monospace', max: 143 });
    if (deployed) label(ctx, '✓', x + 204, y + 18, { align: 'right', color: c.ice });
  });
  for (const [index, map] of maps.entries()) {
    const x = 812 + index * 37;
    const current = map.id === state.map.id;
    panel(ctx, x, 413, 33, 30, current ? c.brass : c.ink, current ? c.brass : c.slate);
    label(ctx, '' + map.id, x + 16.5, 433, { align: 'center', color: current ? c.ink : c.parchment, face: 'monospace' });
  }
  panel(ctx, 812, 453, 440, 106, c.ink, c.bronze);
  label(ctx, 'MAP ' + state.map.id + ' CONTRACT', 826, 475, { face: 'monospace', size: 11, color: c.brass });
  label(ctx, state.map.name, 826, 502, { size: 23, face: 'Georgia, serif' });
  const hp = state.units.filter(unit => unit.team === 'enemy').reduce((sum, unit) => sum + unit.maxHp, 0);
  label(ctx, state.map.objective + '  ·  ' + hp + ' HP', 826, 525, { size: 13 });
  label(ctx, 'PAR ' + state.map.par + ' ROUNDS    CAP ' + state.map.cap, 826, 545, { face: 'monospace', size: 11, color: c.ice });
  button(ctx, hudRegions.deploy, 'DEPLOY SQUAD  [ENTER]', state.deployed.length === deploymentSize, true);
}

export function renderInspector(ctx, state, view = {}) {
  const { x, y, width, height } = layout.inspector;
  panel(ctx, x, y, width, height, c.shadow, null);
  line(ctx, [[x + .5, y], [x + .5, y + height]], c.brass);
  if (state.phase === 'BRIEFING') { briefing(ctx, state); return; }
  label(ctx, 'MAP ' + state.map.id + ' / ' + maps.length + '     ROUND ' + state.round + '     B' + state.beat, 812, 122,
    { size: 12, face: 'monospace', color: c.brass });
  label(ctx, state.map.name, 812, 151, { size: 26, face: 'Georgia, serif' });
  const actor = state.units.find(unit => unit.id === state.activeId);
  if (actor) {
    panel(ctx, 812, 164, 440, 68, c.ink);
    drawUnit(ctx, actor, 846, 200, .92);
    label(ctx, actor.hero.toUpperCase() + '  /  ' + actor.name.toUpperCase(), 880, 188, { size: 15 });
    const range = attackBounds(state, actor, actor.skills[0]).join('–');
    label(ctx, 'HP ' + actor.hp + '/' + actor.maxHp + '   MV ' + movementBudget(state, actor) + '   RNG ' + range +
      '   ARM ' + actor.armor + '   SPD ' + actor.speed + '   H' + tileAt(state, actor).elevation, 880, 212,
      { size: 12, face: 'monospace', color: c.ice, max: 357 });
    actor.skills.forEach((skill, index) => {
      const box = hudRegions.skills[index];
      const selected = view.skillIndex === index;
      panel(ctx, box.x, box.y, box.w, box.h, selected ? c.slate : c.ink, selected ? c.brass : c.slate);
      label(ctx, '[' + (index + 1) + ']  ' + skill.name, box.x + 11, box.y + 19, { color: selected ? c.brass : c.parchment });
      let detailX = box.x + 11;
      for (const part of skillFacts(skill).split(/(SHUNT \+[0-9]+)/)) {
        label(ctx, part, detailX, box.y + 37, { face: 'monospace', size: 11, color: part.startsWith('SHUNT +') ? c.brass : c.ice });
        detailX += ctx.measureText(part).width;
      }
      if (actor.cooldowns[index]) label(ctx, actor.cooldowns[index] + ' RD', box.x + box.w - 10, box.y + 19, { color: c.ember, align: 'right' });
    });
    label(ctx, actor.passive.name + '  /  ' + passiveText[actor.archetype], 812, 421, { size: 12, color: c.brass, max: 440 });
  }
  if (view.preview?.hit) {
    const { target, collateral, remaining } = view.preview;
    label(ctx, 'TARGET  /  ' + target.name.toUpperCase(), 812, 456, { size: 13, color: c.ember, face: 'monospace' });
    label(ctx, target.hp + ' HP → ' + remaining + ' HP', 1252, 456, { align: 'right', face: 'monospace' });
    collateral.slice(0, 3).forEach((impact, index) => {
      const unit = state.units.find(body => body.id === impact.id);
      label(ctx, 'B' + impact.event.beat + '  ' + unit.name.toUpperCase() + '  /  ' + unit.hp + ' → ' + impact.hp + ' HP',
        812, 482 + index * 21, { size: 12, color: c.brass, face: 'monospace' });
    });
    button(ctx, hudRegions.confirm, 'FIRE ' + (actor?.skills[view.skillIndex]?.name ?? 'SKILL').toUpperCase() + '  [ENTER]', true, true);
  } else {
    label(ctx, 'UPCOMING ENEMY INTENTS', 812, 451, { face: 'monospace', color: c.ember });
    const upcoming = state.tokens.filter(token => !token.acted).sort((a, b) => a.beat - b.beat)
      .flatMap(token => token.intents.map(intent => ({ token, intent }))).slice(0, 6);
    upcoming.forEach(({ token, intent }, index) => {
      const unit = state.units.find(body => body.id === intent.unitId);
      label(ctx, 'B' + token.beat + '   ' + unit.name + '  /  ' + intent.name, 812, 473 + index * 21,
        { size: 12, color: intent.broken ? c.steel : c.parchment, max: 370 });
      const skill = intent.skill;
      const net = actor && view.showRange && token.beat === 4 && skill?.damage ?
        attackMath(state, { ...unit, ...intent.origin }, actor, skill).direct : null;
      if (skill) label(ctx, intent.broken ? 'BROKEN' : net != null && net !== skill.damage ?
        net + ' DMG (' + skill.damage + ' - ' + (skill.damage - net) + ' ARM)' : skill.heal ? '+' + skill.heal + ' HP' : skill.damage ?
        skill.damage + ' DMG' + (skill.knockback ? ' + KB' : '') : 'SHUNT ' + skill.shunt, 1252, 473 + index * 21,
      { size: 11, align: 'right', color: c.ember, face: 'monospace' });
    });
  }
}

export function renderForecast(ctx, state, view = {}) {
  const { y, height } = layout.forecast;
  panel(ctx, 0, y, 1280, height, c.ink, null);
  line(ctx, [[0, y + .5], [1280, y + .5]], c.brass);
  if (state.phase === 'BRIEFING') {
    bell(ctx, 33, y + 37, 23);
    label(ctx, 'SHUNT +N', 53, y + 41, { size: 20, color: c.brass, face: 'monospace' });
    for (const [index, text] of ['ENEMY SLOT  /  CRASH +6 & BREAK', 'ALLY SLOT  /  INTERCEPT +5', 'PAST B12  /  CLOCKOUT +6'].entries()) {
      label(ctx, '|  ' + text, 228 + index * 344, y + 40, { size: 14, face: 'monospace', max: 327 });
    }
    return;
  }
  const preview = view.preview;
  if (preview?.hit) {
    const parts = formatForecast(state, preview).split(' | ');
    const shift = parts[0].startsWith('SHUNT') ? parts.shift() : null;
    const [hit, formula, ...details] = parts;
    const main = preview.total + ' DMG - ' + (preview.remaining ? 'SURVIVES' : 'KILL');
    const [arithmetic, resultDetail = ''] = formula.split(main);
    const formulaText = arithmetic.trimEnd();
    label(ctx, [shift, hit].filter(Boolean).join('  |  '), 18, y + 20,
      { size: 13, face: 'monospace', color: c.ice });
    label(ctx, formulaText, 18, y + 51, { size: 15, face: 'monospace', color: c.parchment });
    const resultX = 18 + ctx.measureText(formulaText).width + 12;
    label(ctx, main, resultX, y + 53, { size: 36, face: 'Georgia, serif', color: c.brass, max: 357 });
    const hpX = resultX + Math.min(ctx.measureText(main).width, 357) + 9;
    label(ctx, resultDetail.trim(), hpX, y + 51, { size: 14, face: 'monospace', color: c.parchment });
    details.slice(0, 3).forEach((detail, index) => label(ctx, detail, 1256, y + 23 + index * 19,
      { align: 'right', size: 13, face: 'monospace', color: c.ice, max: Math.max(130, 1256 - hpX - 81) }));
    return;
  }
  const actor = state.units.find(unit => unit.id === state.activeId);
  if (!actor) return;
  const range = attackBounds(state, actor, actor.skills[view.skillIndex ?? 0]).join('–');
  label(ctx, 'ACTIVE  /  ' + actor.name.toUpperCase() + '   B' + state.beat + '   H' + tileAt(state, actor).elevation,
    18, y + 29, { size: 15, face: 'monospace', color: c.brass });
  label(ctx, 'MV ' + movementBudget(state, actor) + ' (' + (movementRange(state, actor).size - 1) + ' TILES)   ·   RNG ' + range +
    '   ·   DANGER ' + (view.danger ? 'ON' : 'OFF'), 18, y + 53, { size: 13, face: 'monospace', color: c.ice });
  if (view.danger) {
    line(ctx, [[479, y + 48], [497, y + 48]], c.ember, 3);
    label(ctx, 'ENEMY REACH', 505, y + 53, { size: 12, face: 'monospace', color: c.parchment });
  }
  if (view.showRange || view.skillIndex != null) {
    line(ctx, [[622, y + 48], [640, y + 48]], c.brass, 3);
    label(ctx, 'MAX RANGE', 648, y + 53, { size: 12, face: 'monospace', color: c.parchment });
  }
  label(ctx, view.skillIndex == null ? 'SELECT SKILL [1–3] OR CLICK TILE TO MOVE' : 'SELECT A TARGET  [ESC] CANCEL', 1252, y + 29,
    { size: 14, align: 'right', face: 'monospace' });
}

export function renderCensus(ctx, state, view = {}) {
  const { y, height } = layout.census;
  panel(ctx, 0, y, 1280, height, c.shadow, null);
  const abilities = classes.reduce((sum, hero) => sum + hero.skills.length + hero.variants.length + Number(Boolean(hero.passive)), 0);
  const anatomy = 'BELLSTRIKE | ' + classes.length + ' CLASSES - ' + abilities + ' ABILITIES - ' +
    enemies.filter(enemy => enemy.tier !== 'boss').length + ' ENEMIES + TWIN-BEAT BOSS - ' + maps.length + ' MAPS - ' + relics.length + ' RELICS';
  const living = team => state.units.filter(unit => unit.team === team && unit.hp).length;
  const closing = ['VICTORY', 'DEFEAT'].includes(state.phase);
  const current = 'MAP ' + state.map.id + '/' + maps.length + ' ' + (closing || state.phase === 'BRIEFING' ? state.phase : 'R' + state.round + ' B' + state.beat);
  const count = 'SQUAD ' + living('ally') + '/' + (state.phase === 'BRIEFING' ? classes.length : state.deployed.length) +
    '  ENEMIES ' + living('enemy') + '/' + state.units.filter(unit => unit.team === 'enemy').length;
  const hotkeys = view.preview?.hit ? '[ENTER] FIRE [ESC] CANCEL [TAB] TARGET [1-3] SKILL' :
    state.phase === 'BRIEFING' ? '[CLICK] ROSTER  [ENTER] DEPLOY' :
    closing ? '[1–3] RELIC  [ENTER] CONTINUE  [R] REPLAY' : '[1–3] SKILL  [Z] UNDO  [T] DANGER  [SPACE] WAIT';
  label(ctx, anatomy, 12, y + 16, { size: 11, face: 'monospace', weight: 800 });
  const x = 12 + ctx.measureText(anatomy).width + 7;
  label(ctx, '| ' + [current, count, hotkeys].join(' | '), x, y + 16, { size: 11, face: 'monospace', max: 1268 - x });
}
