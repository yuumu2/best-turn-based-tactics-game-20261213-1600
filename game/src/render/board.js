import { layout, palette as c } from '../config.js';
import { attackBounds, dangerRange, distance, movementRange, neighbors, onBoard, tileAt, tileKey, unitAt } from '../engine/grid.js';
import { attackMath } from '../engine/combat.js';
import { beatFor, tokensFor } from '../engine/timeline.js';
import { disc, drawProp, drawStatusBadge, drawTerrain, drawUnit, line, polygon } from './sprites.js';

const board = layout.board;
const size = board.tile;
const dangerCache = new WeakMap();
const boardTop = layout.collisionRail.height;
const verticalScale = (layout.forecast.y - boardTop) / board.height;

export function tileCenter({ x, y }) {
  return { x: board.x + (x + .5) * size, y: board.y + (y + .5) * size };
}

export function boardPoint(x, y) {
  const point = { x: Math.floor((x - board.x) / size), y: Math.floor((y - boardTop) / (size * verticalScale)) };
  return onBoard(point) ? point : null;
}

export function screenTileCenter(point) {
  const { x, y } = tileCenter(point);
  return { x, y: boardTop + (y - board.y) * verticalScale };
}

export function collisionLane(state, view = {}) {
  const preview = view.preview;
  const impact = preview?.shunt?.events.find(event => event.kind === 'Crash' || event.kind === 'Self-Crash');
  const target = preview?.target;
  const other = impact?.collateral?.length && state.units.find(unit => unit.id === impact.collateral[0].id);
  const stops = [{ beat: 0, x: 77 }, { beat: 13, x: 1297 }];
  if (target && other && preview.shunt.from < impact.beat) {
    const from = tileCenter(target).x, to = tileCenter(other).x;
    if (from - 77 >= preview.shunt.from * 29 && to - from >= (impact.beat - preview.shunt.from) * 29 &&
        1297 - to >= (13 - impact.beat) * 29) {
      stops.splice(1, 0, { beat: preview.shunt.from, x: from }, { beat: impact.beat, x: to });
    }
  }
  const centers = Array.from({ length: 12 }, (_, i) => {
    const beat = i + 1;
    const index = stops.findIndex(stop => stop.beat >= beat);
    const a = stops[index - 1], b = stops[index];
    return Math.round(a.x + (b.x - a.x) * (beat - a.beat) / (b.beat - a.beat));
  });
  return { centers, impact, target, other };
}

function unionDanger(state) {
  const key = state.tiles.map(row => row.join('')).join('') + '/' +
    state.units.map(unit => [unit.id, unit.x, unit.y, unit.hp, unit.status.pinned, unit.status.jammed].join(':')).join('/');
  const previous = dangerCache.get(state);
  if (previous?.key === key) return previous.tiles;
  const tiles = dangerRange(state);
  dangerCache.set(state, { key, tiles });
  return tiles;
}

function tileFill(ctx, point, color, alpha) {
  const center = tileCenter(point);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(center.x - size / 2 + 1, center.y - size / 2 + 1, size - 2, size - 2);
  ctx.globalAlpha = 1;
}

function outline(ctx, points, color, width = 2, radius = size / 2 - 1, halo) {
  const set = new Set(points.map(tileKey));
  const edges = [
    { dx: 0, dy: -1, a: [-1, -1], b: [1, -1] },
    { dx: 1, dy: 0, a: [1, -1], b: [1, 1] },
    { dx: 0, dy: 1, a: [1, 1], b: [-1, 1] },
    { dx: -1, dy: 0, a: [-1, 1], b: [-1, -1] },
  ];
  ctx.beginPath();
  for (const point of points) {
    const center = tileCenter(point);
    for (const edge of edges) {
      const next = { x: point.x + edge.dx, y: point.y + edge.dy };
      if (onBoard(next) && set.has(tileKey(next))) continue;
      const edgePoints = [edge.a, edge.b].map(([x, y]) => [center.x + x * radius, center.y + y * radius]);
      ctx.moveTo(...edgePoints[0]);
      ctx.lineTo(...edgePoints[1]);
    }
  }
  if (halo) {
    ctx.strokeStyle = halo;
    ctx.lineWidth = width + 3;
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function intentTiles(ctx, state) {
  const points = new Map();
  for (const token of state.tokens) {
    if (token.acted) continue;
    for (const intent of token.intents) {
      if (intent.broken || !intent.skill?.damage) continue;
      for (const point of intent.mask) points.set(tileKey(point), point);
    }
  }
  for (const { x, y } of points.values()) {
    const center = tileCenter({ x, y });
    const left = center.x - 32, top = center.y - 32;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, 64, 64);
    ctx.clip();
    ctx.globalAlpha = .52;
    for (let i = -48; i < 120; i += 9) line(ctx, [[left + i, top + 64], [left + i + 64, top]], c.ember);
    ctx.restore();
  }
  outline(ctx, [...points.values()], c.ember);
}

function drawDrops(ctx, state, view) {
  const { centers, impact, target, other } = collisionLane(state, view);
  if (!impact || !other) return;
  for (const [beat, unit] of [[view.preview.shunt.from, target], [impact.beat, other]]) {
    const center = tileCenter(unit);
    if (center.x !== centers[beat - 1]) continue;
    const segment = [[center.x, board.y + 3], [center.x, center.y - 20]];
    ctx.save();
    ctx.globalAlpha = .24;
    line(ctx, segment, c.brass, 14);
    ctx.globalAlpha = .48;
    line(ctx, segment, c.brass, 7);
    ctx.globalAlpha = .9;
    line(ctx, segment, c.brass, 2);
    ctx.restore();
  }
}

const statusBadges = { staggered: 'ST', guarded: 'GD', pinned: 'PN', burn: 'BR', exposed: 'EX', jammed: 'JM' };

function impactPill(ctx, text, x, y, color = c.brass) {
  ctx.font = '800 12px monospace';
  const width = Math.ceil(ctx.measureText(text).width) + 12;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y, width, 17, 8);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = c.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 13);
}

function foundryFloor(ctx, code, x, y, point) {
  if (!['1', '2', 'B'].includes(code)) return;
  tileFill(ctx, point, c.bronze, code === '2' ? .12 : .22);
  if (code !== '1' || (point.x * 3 + point.y) % 5 !== 0) return;
  polygon(ctx, [[x + 17, y + 42], [x + 49, y + 42], [x + 46, y + 54], [x + 20, y + 54]], c.ink, c.bronze);
  line(ctx, [[x + 22, y + 46], [x + 44, y + 46]], c.slate, 2);
  line(ctx, [[x + 23, y + 50], [x + 43, y + 50]], c.slate);
}

function intentVector(ctx, state, view, badges = false) {
  if (!view.intercept) return;
  const incoming = new Map();
  for (const token of state.tokens.filter(turn => !turn.acted)) {
    for (const intent of token.intents.filter(entry => !entry.broken)) {
      const enemy = state.units.find(unit => unit.id === intent.unitId && unit.hp > 0);
      if (!enemy) continue;
      const from = tileCenter(enemy), step = tileCenter(intent.origin), to = tileCenter(intent.aim ?? intent.origin);
      if (badges) {
        const victim = intent.aim && (unitAt(state, intent.aim) ??
          intent.mask.map(point => unitAt(state, point)).find(body => body?.team === 'ally'));
        const net = victim && intent.skill?.damage && attackMath(state, { ...enemy, ...intent.origin }, victim, intent.skill).direct;
        const prior = victim && incoming.get(victim.id);
        if (net && net > (prior?.net ?? 0)) incoming.set(victim.id, { victim, net });
        continue;
      }
      if (distance(enemy, intent.origin)) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        line(ctx, [[from.x, from.y], [step.x, step.y]], c.ember, 2);
        ctx.restore();
        polygon(ctx, [[step.x, step.y - 5], [step.x + 5, step.y], [step.x, step.y + 5], [step.x - 5, step.y]], c.shadow, c.ember);
      }
      if (intent.aim && (step.x !== to.x || step.y !== to.y)) {
        line(ctx, [[step.x, step.y], [to.x, to.y]], c.ember, 2);
        const angle = Math.atan2(to.y - step.y, to.x - step.x);
        polygon(ctx, [[to.x, to.y], ...[-.5, .5].map(offset =>
          [to.x - 11 * Math.cos(angle + offset), to.y - 11 * Math.sin(angle + offset)])], c.ember, null);
      }
    }
  }
  for (const { victim, net } of incoming.values()) {
    const { x, y } = tileCenter(victim);
    impactPill(ctx, '-' + net, x + 17, y - 30, c.ember);
  }
}

function hitstopEffects(ctx, state, actor, view) {
  if (!view.hitstop || !actor) return;
  const target = view.preview.target, from = tileCenter(actor), to = tileCenter(target);
  const pyre = state.tokens.flatMap(token => token.intents).find(intent => intent.unitId === target.id);
  if (pyre?.aim) {
    for (const point of pyre.mask) {
      const { x, y } = tileCenter(point);
      tileFill(ctx, point, c.ember, .16);
      line(ctx, [[x - 28, y - 19], [x - 5, y + 4], [x + 2, y - 7], [x + 27, y + 22]], c.bronze, 2);
    }
    const marked = tileCenter(pyre.aim);
    impactPill(ctx, 'PYRE CANCELLED', marked.x, marked.y + 13, c.ember);
  }
  ctx.save();
  ctx.globalAlpha = .46;
  line(ctx, [[from.x + 16, from.y - 7], [to.x, to.y - 7]], c.ice, 12);
  ctx.restore();
  line(ctx, [[from.x + 16, from.y - 7], [to.x, to.y - 7]], '#e9feff', 3);
  disc(ctx, from.x + 16, from.y - 7, 6, '#e9feff', c.ice);
  const impacts = [target, ...view.preview.collateral.map(hit => state.units.find(unit => unit.id === hit.id))];
  for (const [index, unit] of impacts.entries()) {
    const { x, y } = tileCenter(unit);
    ctx.save();
    ctx.globalAlpha = index ? .27 : .57;
    disc(ctx, x, y - 4, index ? 17 : 23, index ? c.brass : '#ffffff', null);
    ctx.restore();
    for (const radius of [25, 32]) {
      ctx.beginPath();
      ctx.ellipse(x, y - 3, radius, radius * .64, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.brass;
      ctx.lineWidth = radius === 25 ? 3 : 1.5;
      ctx.stroke();
    }
  }
}

function drawFigure(ctx, state, unit, view) {
  const { x, y } = tileCenter(unit);
  const current = state.activeId === unit.id;
  const selected = view.preview?.target?.id === unit.id;
  const collateral = view.preview?.collateral?.find(hit => hit.id === unit.id);
  const hue = unit.team === 'ally' ? c.ice : c.ember;
  if (current || selected || collateral) {
    polygon(ctx, [[x - 28, y + 1], [x - 19, y - 24], [x + 19, y - 24], [x + 28, y + 1],
      [x + 19, y + 23], [x - 19, y + 23]], null, c.brass);
  }
  drawUnit(ctx, unit, x, y - 3, .86);
  ctx.fillStyle = c.ink;
  ctx.fillRect(x - 19, y + 15, 38, 5);
  ctx.fillStyle = hue;
  const after = view.hitstop && view.preview.projected.units.find(body => body.id === unit.id);
  if (after && after.hp < unit.hp) {
    ctx.fillStyle = c.bronze;
    ctx.fillRect(x - 18, y + 16, Math.round(36 * unit.hp / unit.maxHp), 3);
    ctx.fillStyle = hue;
  }
  ctx.fillRect(x - 18, y + 16, Math.round(36 * (after ? after.hp : unit.hp) / unit.maxHp), 3);
  const beat = beatFor(state, unit);
  if (beat != null) {
    ctx.fillStyle = current ? c.brass : c.ink;
    ctx.fillRect(x - 13, y + 22, 26, 12);
    ctx.fillStyle = current ? c.ink : hue;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    const twin = unit.twinBeats && tokensFor(state, unit).map(token => 'B' + token.beat).join(' / ');
    if (twin) {
      ctx.fillStyle = c.ink;
      ctx.fillRect(x - 26, y + 22, 52, 12);
      ctx.fillStyle = hue;
    }
    ctx.fillText(twin || 'B' + beat, x, y + 31);
  }
  const statuses = Object.keys(unit.status).filter(key => unit.status[key] && statusBadges[key]);
  statuses.forEach((key, i) => {
    drawStatusBadge(ctx, x + 14, y - 27 + i * 12, statusBadges[key], key === 'burn' ? c.ember : c.brass);
  });
  if (!view.hitstop && (selected || collateral)) {
    const label = selected ? (view.preview.remaining ? view.preview.total + ' DMG' : 'KILL') : '-' + collateral.amount + ' BREAK';
    impactPill(ctx, label, x, y - 43);
  }
}

export function renderBoard(ctx, state, view = {}) {
  ctx.save();
  ctx.translate(0, boardTop);
  ctx.scale(1, verticalScale);
  ctx.translate(0, -board.y);
  ctx.beginPath();
  ctx.rect(board.x, board.y, board.width, board.height);
  ctx.clip();
  const actor = state.units.find(unit => unit.id === state.activeId);
  for (const [y, row] of state.tiles.entries()) {
    for (const [x, code] of row.entries()) {
      const left = board.x + x * size, top = board.y + y * size;
      drawTerrain(ctx, code, left, top, size, (x + y) % 2);
      if (state.map.id === 3) foundryFloor(ctx, code, left, top, { x, y });
      const height = tileAt(state, { x, y }).elevation;
      if (neighbors({ x, y }).some(edge => edge.y > y && tileAt(state, edge).elevation < height)) {
        ctx.save();
        ctx.globalAlpha = .46;
        ctx.fillStyle = c.ink;
        ctx.fillRect(left + 1, top + size - 6, size - 2, 5);
        ctx.globalAlpha = .26;
        ctx.fillRect(left + 1, top + size - 10, size - 2, 4);
        ctx.restore();
      }
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = code === '2' ? c.slate : c.parchment;
      ctx.textAlign = 'left';
      ctx.fillText('H' + height, left + 5, top + 12);
    }
  }
  if (state.phase === 'BRIEFING') {
    const points = state.map.deployment.map(([x, y]) => ({ x, y }));
    for (const point of points) tileFill(ctx, point, c.ice, .25);
  }
  const danger = view.danger ? [...unionDanger(state).values()] : [];
  for (const point of danger) tileFill(ctx, point, c.ember, .14);
  if (actor && (!view.preview || view.intercept) && view.showMove !== false) {
    const points = [...movementRange(state, actor).values()];
    for (const point of points) {
      tileFill(ctx, point, c.ice, tileAt(state, point).elevation === 2 ? .12 : .22);
    }
    outline(ctx, points, c.ice);
  }
  if (!view.intercept) outline(ctx, danger, c.ember, 2, size / 2 - 4, c.ink);
  if (actor && (!view.preview || view.intercept) && (view.showRange || view.skillIndex != null)) {
    const [, maximum] = attackBounds(state, actor, actor.skills[view.skillIndex ?? 0]);
    const reach = state.tiles.flatMap((row, y) => row.map((_, x) => ({ x, y })))
      .filter(point => distance(actor, point) <= maximum);
    outline(ctx, reach, c.brass, 3, size / 2, c.ink);
  }
  if (state.phase !== 'BRIEFING' && !view.intercept && !view.hitstop) intentTiles(ctx, state);
  intentVector(ctx, state, view);
  drawDrops(ctx, state, view);
  if (actor && view.aim && onBoard(view.aim)) {
    const from = tileCenter(actor), to = tileCenter(view.aim);
    outline(ctx, [view.aim], c.brass);
    if (view.preview?.target && !view.hitstop && !view.intercept) {
      line(ctx, [[from.x, from.y], [to.x, to.y]], c.shadow, 5);
      line(ctx, [[from.x, from.y], [to.x, to.y]], c.brass, 3);
    }
  }
  for (const [y, row] of state.tiles.entries()) {
    for (const [x, code] of row.entries()) {
      const center = tileCenter({ x, y });
      drawProp(ctx, code, center.x, center.y);
      if (code === 'C') impactPill(ctx, '+1 SHUNT', center.x, center.y - 15);
    }
    for (const unit of state.units.filter(unit => unit.y === y && unit.hp > 0)) drawFigure(ctx, state, unit, view);
  }
  intentVector(ctx, state, view, true);
  if (view.hitstop) {
    hitstopEffects(ctx, state, actor, view);
    const primary = tileCenter(view.preview.target);
    const collateral = view.preview.collateral[0];
    const secondary = tileCenter(state.units.find(unit => unit.id === collateral.id));
    impactPill(ctx, '-' + view.preview.total + ' KILL · PYRE BROKEN', primary.x, primary.y - 43);
    impactPill(ctx, '-' + collateral.amount + ' CRASH · BREAK', secondary.x, secondary.y - 43);
  } else if (view.preview?.target?.archetype === 'pyre') {
    const intent = state.tokens.flatMap(token => token.intents)
      .find(entry => entry.unitId === view.preview.target.id && entry.aim);
    if (intent) {
      const { x, y } = tileCenter(intent.aim);
      impactPill(ctx, 'PYRE', x, y + 10, c.ember);
    }
  }
  if (view.flash) {
    for (const effect of state.effects.filter(effect => effect.type === 'damage' || effect.type === 'brazier')) {
      tileFill(ctx, effect, effect.source === 'Direct' ? c.parchment : c.brass, view.flash * .55);
    }
  }
  ctx.restore();
}
