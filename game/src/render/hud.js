import { deploymentSize, layout, palette as c } from '../config.js';
import { classes } from '../data/classes.js';
import { enemies } from '../data/enemies.js';
import { maps } from '../data/maps.js';
import { relics } from '../data/relics.js';
import { attackMath, formatForecast, scoreBattle } from '../engine/combat.js';
import { attackBounds, movementBudget, movementRange, tileAt, unitAt } from '../engine/grid.js';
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
  roster: classes.map((_, index) => ({ x: 812 + index % 2 * 224, y: 147 + Math.floor(index / 2) * 63, w: 216, h: 60 })),
  maps: maps.map((_, index) => ({ x: 812 + index * 29.4, y: 404, w: 27, h: 30 })),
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
  const rail = layout.collisionRail.height;
  panel(ctx, 0, 0, 1280, rail, c.ink, null);
  panel(ctx, 8, 5, 1264, rail - 11, c.shadow, c.bronze);
  line(ctx, [[0, rail - 2], [1280, rail - 2]], c.brass);
  if (state.phase === 'BRIEFING') {
    bell(ctx, 46, 44, 41);
    label(ctx, 'BELLSTRIKE', 75, 54, { size: 42, face: 'Georgia, serif', weight: 750 });
    label(ctx, 'Shunt foes down the 12-Beat Turn Track: +6 Crash & Break on enemies, +5 Intercept on allies',
      76, 78, { color: c.brass, size: 15 });
    label(ctx, 'CAMPAIGN  /  ' + state.map.id + ' OF ' + maps.length, 1250, 53, { color: c.ice, align: 'right', face: 'monospace' });
    return;
  }
  const { centers, impact: crash } = collisionLane(state, view);
  const intercept = view.intercept && view.preview?.shunt?.events.find(event => event.kind === 'Intercept');
  const impact = crash || intercept;
  const row = 57;
  label(ctx, 'TURN', 18, 42, { face: 'monospace', color: c.brass });
  label(ctx, 'TRACK', 18, 58, { face: 'monospace', color: c.brass });
  line(ctx, [[92, row], [1250, row]], c.slate, 2);
  for (const x of centers) for (const dx of [-26, -23, 23, 26]) {
    line(ctx, [[x + dx, row - 3], [x + dx, row + 4]], c.bronze);
  }
  const preview = view.preview;
  if (impact) {
    const from = centers[preview.shunt.from - 1], to = centers[impact.beat - 1];
    ctx.beginPath();
    ctx.moveTo(from + 8, row - 15);
    ctx.quadraticCurveTo((from + to) / 2, -12, to - 17, row - 15);
    const accent = intercept ? c.ice : c.brass;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    polygon(ctx, [[to - 25, row - 15], [to - 17, row - 15], [to - 20, row - 23]], accent, null);
    const shiftX = intercept ? from - 17 : (from + to) / 2;
    railPill(ctx, 'SHUNT +' + (preview.shunt.to - preview.shunt.from), shiftX, 9, accent);
    line(ctx, [[to, 26], [to, row - 20]], accent, 2);
    railPill(ctx, intercept ? 'ALLY INTERCEPT! +' + impact.hits[0].amount : 'CRASH! +' + impact.hits[0].amount + ' EACH', to, 9, accent);
    if (view.hitstop) {
      ctx.save();
      ctx.globalAlpha = .65;
      for (const dy of [-4, 1, 6]) line(ctx, [[from + 24, row + dy], [to - 26 - Math.abs(dy) * 2, row + dy - 8]], c.brass, 2);
      ctx.restore();
    }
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
    if (destination && crash) starburst(ctx, x, row);
    if (destination && intercept) disc(ctx, x, row, 24, c.ice);
    disc(ctx, x, row, 17, c.ink, source || (destination && crash) ? c.brass : token ? teamColor : c.steel);
    if (unit) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, row, 15, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = token.acted || (view.hitstop && source) ? .46 : 1;
      drawUnit(ctx, unit, x, row + 8, .67);
      ctx.restore();
    }
    label(ctx, 'B' + beat, x, row + 27, { align: 'center', face: 'monospace', size: 11, color: active ? c.brass : c.parchment });
    if (unit || token?.anchor) {
      const name = unit ? railUnitName(state, unit) : 'ANCHOR';
      label(ctx, name, x, 99, { align: 'center', size: 11, face: 'monospace', color: token.team === 'enemy' ? '#ff9380' : teamColor, max: 88 });
      const intent = token.intents.find(entry => entry.unitId === unit?.id);
      const call = intent?.name.split(' ')[0].toUpperCase();
      const tag = intercept && destination ? 'COUNTER-STRIKE' :
        source && intent ? (view.hitstop ? 'PYRE BROKEN' : call) : destination && intent ? call + ' BROKEN' : intent?.broken ? 'BROKEN' :
        token.acted && !token.anchor ? 'ACTED' : intent?.name.toUpperCase();
      if (tag) label(ctx, tag, x, 113,
        { align: 'center', size: 11, face: 'monospace', color: source || destination ? c.brass : c.parchment, max: 88 });
    }
  }
}

const skillFacts = (skill, range) => [
  skill.damage && skill.damage + ' DMG', skill.range && range,
  skill.shunt && 'SHUNT ' + (skill.shunt > 0 ? '+' : '') + skill.shunt,
  skill.knockback && 'KB ' + skill.knockback, skill.status?.toUpperCase(),
  skill.allyHeal && 'HEAL ' + skill.allyHeal, skill.anchor && 'ALLIED INTERCEPT TOKEN',
  skill.trigger && 'FIRST ENEMY MOVE', skill.cooldown && 'CD ' + skill.cooldown,
].filter(Boolean).join('  ·  ');

const passiveText = {
  vanguard: 'Adjacent allies gain +1 ARM.', halberdier: 'Thrusts at range 2 pierce 1 ARM.',
  arbalest: 'On H2, maximum range increases by 1.', horologist: 'Opens each map on B1 or B2.',
  bombardier: 'Lobs over pillars and ignores half cover.', chronoblade: 'Flank attacks deal +6 DMG.',
  bellwright: 'Adjacent allies gain +1 ARM.', wayfinder: 'On H2, maximum range increases by 1.',
};

const abilityCount = classes.reduce((sum, hero) => sum + hero.skills.length + hero.variants.length + Number(Boolean(hero.passive)), 0);
const enemyCount = enemies.filter(enemy => enemy.tier !== 'boss').length;

function briefing(ctx, state, view) {
  label(ctx, 'ROSTER ' + state.deployed.length + '/' + classes.length, 812, 134, { size: 21, face: 'Georgia, serif' });
  label(ctx, state.deployed.length + ' DEPLOYED', 1252, 134, { align: 'right', color: c.ice, face: 'monospace' });
  classes.forEach((hero, index) => {
    const { x, y, w, h } = hudRegions.roster[index];
    const deployed = state.deployed.includes(hero.id);
    panel(ctx, x, y, w, h, c.ink, deployed ? c.ice : c.slate);
    drawUnit(ctx, { ...hero, team: 'ally' }, x + 29, y + 31, .72);
    label(ctx, hero.name.toUpperCase() + ' / ' + hero.hero, x + 56, y + 17, { size: 11, max: 127 });
    label(ctx, hero.skills.length + ' skills + passive: ' + hero.passive.name, x + 56, y + 34, { size: 10, color: c.ice, max: 151 });
    label(ctx, 'HP ' + hero.hp + '  MV ' + hero.move + '  ARM ' + hero.armor + '  SPD ' + hero.speed,
      x + 56, y + 49, { size: 10, face: 'monospace', max: 151 });
    if (deployed) label(ctx, '✓', x + 204, y + 18, { align: 'right', color: c.ice });
  });
  const contract = maps.find(map => map.id === view.contractMapId) ?? state.map;
  const finale = maps.at(-1);
  for (const [index, map] of maps.entries()) {
    const { x, y, w, h } = hudRegions.maps[index];
    const current = map.id === contract.id;
    panel(ctx, x, y, w, h, current ? c.brass : c.ink, current || map === finale ? c.brass : c.slate);
    label(ctx, map.id + (map === finale ? '★' : ''), x + w / 2, y + 20,
      { align: 'center', size: 11, color: current ? c.ink : c.parchment, face: 'monospace' });
  }
  panel(ctx, 812, 453, 440, 106, c.ink, c.bronze);
  label(ctx, 'MAP ' + contract.id + ' CONTRACT' + (contract === finale ? ' / TWIN-BEAT BOSS' : ''),
    826, 472, { face: 'monospace', size: 11, color: c.brass });
  label(ctx, contract.name, 826, 496, { size: 23, face: 'Georgia, serif' });
  const hp = contract.hostiles.reduce((sum, [id]) => sum + enemies.find(enemy => enemy.id === id).hp, 0);
  label(ctx, contract.objective + ' · ' + hp + ' HP · PAR ' + contract.par + ' / CAP ' + contract.cap, 826, 518, { size: 13 });
  button(ctx, hudRegions.deploy, 'DEPLOY SQUAD  [ENTER]', state.deployed.length === deploymentSize, true);
}

export function renderInspector(ctx, state, view = {}) {
  const { x, y, width, height } = layout.inspector;
  panel(ctx, x, y, width, height, c.shadow, null);
  line(ctx, [[x + .5, y], [x + .5, y + height]], c.brass);
  if (state.phase === 'BRIEFING') { briefing(ctx, state, view); return; }
  label(ctx, 'MAP ' + state.map.id + ' / ' + maps.length + '     ROUND ' + state.round + '     B' + state.beat, 812, 138,
    { size: 12, face: 'monospace', color: c.brass });
  label(ctx, state.map.name, 812, 160, { size: 22, face: 'Georgia, serif' });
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
      const boost = skill.range && actor.passive.maxRangeBonus && tileAt(state, actor).elevation === actor.passive.elevation;
      const range = skill.range && 'RNG ' + attackBounds(state, actor, skill).join('-') + (boost ? ' (+1 H2)' : '');
      const facts = skillFacts(skill, range);
      ctx.font = '600 11px monospace';
      const width = ctx.measureText(facts).width;
      const size = width > box.w - 22 ? Math.floor(110 * (box.w - 22) / width) / 10 : 11;
      for (const part of facts.split(/(SHUNT \+[0-9]+|RNG [0-9]+-[0-9]+ \(\+1 H2\))/)) {
        label(ctx, part, detailX, box.y + 37, { face: 'monospace', size, color: /SHUNT \+|\+1 H2/.test(part) ? c.brass : c.ice });
        detailX += ctx.measureText(part).width;
      }
      if (actor.cooldowns[index]) label(ctx, actor.cooldowns[index] + ' RD', box.x + box.w - 10, box.y + 19, { color: c.ember, align: 'right' });
    });
    label(ctx, actor.passive.name + '  /  ' + passiveText[actor.archetype], 812, 421, { size: 12, color: c.brass, max: 440 });
  }
  if (view.hitstop) {
    const { target, collateral, remaining } = view.preview;
    const hit = collateral[0];
    const acolyte = view.hitstop.before.units.find(unit => unit.id === hit.id);
    panel(ctx, 812, 434, 440, 108, c.ink, c.brass);
    label(ctx, 'CRASH RESOLUTION', 826, 456, { size: 16, color: c.brass, face: 'Georgia, serif' });
    label(ctx, target.name + ' ' + target.hp + '->' + remaining + ' KILL', 826, 477, { size: 13 });
    label(ctx, acolyte.name + ' ' + acolyte.hp + '->' + hit.hp + ' · MEND BROKEN · B' + hit.event.beat + '->B' + (hit.event.beat + 1),
      826, 498, { size: 13 });
    label(ctx, 'PYRE CANCELLED · ' + view.hitstop.saved + ' ALLIES SAVED', 826, 520, { size: 13, color: c.ice, face: 'monospace' });
    const held = state.relics.map(id => relics.find(relic => relic.id === id)?.name).filter(Boolean);
    label(ctx, 'HELD RELICS · ' + held.join(' · '), 812, 563, { size: 12, color: c.ice, max: 440 });
    button(ctx, { ...hudRegions.confirm, y: 577, h: 31 }, 'PINNING SHUNT LANDED · B5 → B7', true);
  } else if (view.preview?.hit && !view.intercept) {
    const { target, collateral, remaining } = view.preview;
    label(ctx, 'TARGET  /  ' + target.name.toUpperCase(), 812, 456, { size: 13, color: c.ember, face: 'monospace' });
    label(ctx, target.hp + ' HP → ' + remaining + ' HP', 1252, 456, { align: 'right', face: 'monospace' });
    collateral.slice(0, 3).forEach((impact, index) => {
      const unit = state.units.find(body => body.id === impact.id);
      label(ctx, 'B' + impact.event.beat + ' ' + unit.name.toUpperCase() +
        (impact.event.kind === 'Crash' ? ' / BUMPED TO B' + (impact.event.beat + 1) : '') + ' / ' + unit.hp + ' -> ' + impact.hp + ' HP',
        812, 482 + index * 21, { size: 12, color: c.brass, face: 'monospace' });
    });
    const held = state.relics.map(id => relics.find(relic => relic.id === id)?.name).filter(Boolean);
    if (held.length) label(ctx, 'HELD RELICS / ' + held.join(' · '), 812, 552, { size: 12, color: c.ice, max: 440 });
    button(ctx, hudRegions.confirm, 'FIRE ' + (actor?.skills[view.skillIndex]?.name ?? 'SKILL').toUpperCase() + '  [ENTER]', true, true);
  } else {
    label(ctx, 'UPCOMING ENEMY INTENTS', 812, 451, { face: 'monospace', color: c.ember });
    const upcoming = state.tokens.filter(token => !token.acted).sort((a, b) => a.beat - b.beat)
      .flatMap(token => token.intents.map(intent => ({ token, intent }))).slice(0, 7);
    upcoming.forEach(({ token, intent }, index) => {
      const unit = state.units.find(body => body.id === intent.unitId);
      label(ctx, 'B' + token.beat + '   ' + unit.name + '  /  ' + intent.name, 812, 471 + index * 20,
        { size: 12, color: intent.broken ? c.steel : c.parchment, max: 215 });
      const skill = intent.skill;
      const victim = (intent.aim && unitAt(state, intent.aim)) ??
        intent.mask.map(point => unitAt(state, point)).find(body => body?.team === 'ally');
      const net = victim && skill?.damage && attackMath(state, { ...unit, ...intent.origin }, victim, skill);
      const math = net && net.terms.map(([value, name]) => (value < 0 ? ' - ' : ' + ') + Math.abs(value) + ' ' + name).join('');
      if (skill) label(ctx, intent.broken ? 'BROKEN' : net ?
        net.direct + ' DMG (' + net.base + (math || ' - 0 ARM') + ')' + (skill.knockback ? ' · KNOCKBACK' : '') :
        skill.heal ? '+' + skill.heal + ' HP' : skill.damage ? skill.damage + ' DMG' : 'SHUNT ' + skill.shunt, 1252, 471 + index * 20,
      { size: 11, align: 'right', color: c.ember, face: 'monospace', max: 238 });
    });
    if (view.intercept) {
      const { hit, collisionDamage } = view.preview;
      label(ctx, hit.math.direct + ' DIRECT + ' + collisionDamage + ' INTERCEPT · COUNTER-STRIKE', 812, 611,
        { size: 12, color: c.ice, face: 'monospace' });
    }
  }
}

export function renderForecast(ctx, state, view = {}) {
  const { y, height } = layout.forecast;
  panel(ctx, 0, y, 1280, height, c.ink, null);
  line(ctx, [[0, y + .5], [1280, y + .5]], c.brass);
  if (state.phase === 'BRIEFING') {
    bell(ctx, 33, y + 37, 23);
    label(ctx, 'SHUNT +N', 53, y + 41, { size: 20, color: c.brass, face: 'monospace' });
    for (const [index, text] of ['ENEMY SLOT  /  CRASH +6 EACH & BREAK', 'ALLY SLOT  /  INTERCEPT +5', 'PAST B12  /  CLOCKOUT +6'].entries()) {
      label(ctx, '|  ' + text, 228 + index * 344, y + 40, { size: 14, face: 'monospace', max: 327 });
    }
    return;
  }
  const preview = view.preview;
  if (view.hitstop) {
    const formula = formatForecast(view.hitstop.before, preview).split(' | ')[2].replace(' DMG - KILL', ' DMG — KILL');
    const collateral = preview.collateral[0];
    const acolyte = view.hitstop.before.units.find(unit => unit.id === collateral.id);
    const beat = collateral.event.beat;
    label(ctx, formula, 18, y + 31, { size: 22, face: 'monospace', color: c.brass });
    label(ctx, 'B' + beat + ' ACOLYTE -' + collateral.amount + ' · ' + acolyte.hp + '->' + collateral.hp +
      ' HP · MEND BROKEN · B' + beat + '->B' + (beat + 1), 18, y + 55, { size: 14, face: 'monospace', color: c.ice });
    return;
  }
  if (view.intercept) {
    const { hit, shunt, total, target, remaining, collisionDamage } = preview;
    const math = hit.math.base + ' BASE' + hit.math.terms.map(([n, name]) => (n < 0 ? ' - ' : ' + ') + Math.abs(n) + ' ' + name).join('');
    label(ctx, 'B' + shunt.from + ' → B' + shunt.to + ' · ALLY INTERCEPT! +' + collisionDamage + ' · ' + hit.math.hit + '% HIT',
      18, y + 26, { size: 16, face: 'monospace', color: c.ice });
    label(ctx, math + ' + ' + collisionDamage + ' INTERCEPT = ' + total + ' DMG · ' + target.hp + ' → ' + remaining + ' HP',
      18, y + 53, { size: 16, face: 'monospace', color: c.brass });
    return;
  }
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
    details.slice(0, 3).forEach((detail, index) => label(ctx,
      detail.startsWith('B7 ACOLYTE -6 - ') ? detail.replaceAll(' - ', ' · ') + ' · BUMPED TO B8' : detail, 1256, y + 23 + index * 19,
      { align: 'right', size: 13, face: 'monospace', color: c.ice, max: Math.max(130, 1256 - hpX - 81) }));
    return;
  }
  const actor = state.units.find(unit => unit.id === state.activeId);
  if (!actor) return;
  const range = attackBounds(state, actor, actor.skills[view.skillIndex ?? 0]).join('–');
  label(ctx, 'ACTIVE  /  ' + actor.name.toUpperCase() + '   B' + state.beat + '   H' + tileAt(state, actor).elevation,
    18, y + 29, { size: 15, face: 'monospace', color: c.brass });
  panel(ctx, 18, y + 42, 12, 12, c.ice, null);
  label(ctx, 'MV ' + movementBudget(state, actor) + ' (' + (movementRange(state, actor).size - 1) + ' TILES)   ·   RNG ' + range +
    '   ·   DANGER ' + (view.danger ? 'ON' : 'OFF'), 37, y + 53, { size: 13, face: 'monospace', color: c.ice });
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
  if (view.showRange && view.aim && actor.skills[view.skillIndex]?.shunt) {
    const skill = actor.skills[view.skillIndex];
    label(ctx, skill.name.toUpperCase() + ' · SHUNT +' + skill.shunt, 1252, y + 53,
      { size: 14, align: 'right', face: 'monospace', color: c.brass });
  }
}

export function renderCensus(ctx, state, view = {}) {
  const { y, height } = layout.census;
  panel(ctx, 0, y, 1280, height, c.shadow, null);
  const anatomy = 'BELLSTRIKE | ' + classes.length + ' CLASSES - ' + abilityCount + ' ABILITIES - ' +
    enemyCount + ' ENEMIES + TWIN-BEAT BOSS - ' + maps.length + ' MAPS - ' + relics.length + ' RELICS';
  const living = team => state.units.filter(unit => unit.team === team && unit.hp).length;
  const closing = ['VICTORY', 'DEFEAT'].includes(state.phase);
  const current = 'MAP ' + state.map.id + '/' + maps.length + ' ' + (closing || state.phase === 'BRIEFING' ? state.phase : 'R' + state.round + ' B' + state.beat);
  const count = (state.phase === 'BRIEFING' ? 'ROSTER ' : 'SQUAD ') + living('ally') + '/' + (state.phase === 'BRIEFING' ? classes.length : state.deployed.length) +
    '  ENEMIES ' + living('enemy') + '/' + state.units.filter(unit => unit.team === 'enemy').length;
  const hotkeys = view.hitstop ? 'PINNING SHUNT LANDED' : view.preview?.hit ? '[ENTER] FIRE [ESC] CANCEL [TAB] TARGET [1-3] SKILL' :
    state.phase === 'BRIEFING' ? '[CLICK] ROSTER  [ENTER] DEPLOY' :
    closing ? '[1–3] RELIC  [ENTER] CONTINUE  [R] REPLAY' : '[1–3] SKILL  [Z] UNDO  [T] DANGER  [SPACE] WAIT';
  label(ctx, anatomy, 12, y + 16, { size: 11, face: 'monospace', weight: 800 });
  const x = 12 + ctx.measureText(anatomy).width + 7;
  label(ctx, '| ' + [current, count, hotkeys].join(' | '), x, y + 16, { size: 11, face: 'monospace', max: 1268 - x });
}
