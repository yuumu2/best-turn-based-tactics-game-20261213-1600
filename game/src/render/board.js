import { layout, palette as c } from '../config.js';
import { attackBounds, dangerRange, distance, halfCoverEdges, movementRange, neighbors, onBoard, tileAt, tileKey, unitAt } from '../engine/grid.js';
import { beatFor } from '../engine/timeline.js';
import { disc, drawProp, drawStatusBadge, drawTerrain, drawUnit, line, polygon } from './sprites.js';

const board = layout.board;
const size = board.tile;
const dangerCache = new WeakMap();

export function tileCenter({ x, y }) {
  return { x: board.x + (x + .5) * size, y: board.y + (y + .5) * size };
}

export function boardPoint(x, y) {
  const point = { x: Math.floor((x - board.x) / size), y: Math.floor((y - board.y) / size) };
  return onBoard(point) ? point : null;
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
    line(ctx, segment, c.ink, 6);
    line(ctx, segment, c.brass, 3);
    disc(ctx, center.x, center.y - 20, 4, c.brass);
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
  ctx.fillStyle = c.ink;
  ctx.fillRect(x + 17, y + 43, 32, 10);
  for (let grate = 20; grate < 48; grate += 4) line(ctx, [[x + grate, y + 44], [x + grate, y + 51]], c.bronze);
}

function intentVector(ctx, state, view) {
  if (!view.showRange || state.map.id !== 1) return;
  for (const token of state.tokens.filter(turn => !turn.acted)) {
    for (const intent of token.intents.filter(entry => !entry.broken)) {
      const enemy = state.units.find(unit => unit.id === intent.unitId && unit.hp > 0);
      if (!enemy) continue;
      const from = tileCenter(enemy), step = tileCenter(intent.origin), to = tileCenter(intent.aim ?? intent.origin);
      if (distance(enemy, intent.origin)) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        line(ctx, [[from.x, from.y], [step.x, step.y]], c.ember, 2);
        ctx.restore();
        disc(ctx, step.x, step.y, 8, c.shadow, c.ember);
        line(ctx, [[step.x - 3, step.y], [step.x + 3, step.y]], c.ember, 2);
      }
      if (intent.aim) {
        line(ctx, [[step.x, step.y], [to.x, to.y]], c.ember, 2);
        disc(ctx, to.x, to.y, 5, c.ember);
      }
      impactPill(ctx, 'B' + token.beat, to.x + 16, to.y - 26, c.ember);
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
  ctx.fillRect(x - 18, y + 16, Math.round(36 * unit.hp / unit.maxHp), 3);
  const beat = beatFor(state, unit);
  if (beat != null) {
    ctx.fillStyle = current ? c.brass : c.ink;
    ctx.fillRect(x - 13, y + 22, 26, 12);
    ctx.fillStyle = current ? c.ink : hue;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('B' + beat, x, y + 31);
  }
  const statuses = Object.keys(unit.status).filter(key => unit.status[key] && statusBadges[key]);
  statuses.forEach((key, i) => {
    drawStatusBadge(ctx, x + 14, y - 27 + i * 12, statusBadges[key], key === 'burn' ? c.ember : c.brass);
  });
  if (selected || collateral) {
    const label = selected ? (view.preview.remaining ? view.preview.total + ' DMG' : 'KILL') : '-' + collateral.amount + ' BREAK';
    impactPill(ctx, label, x, y - 43);
  }
}

export function renderBoard(ctx, state, view = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(board.x, board.y, board.width, board.height);
  ctx.clip();
  const actor = state.units.find(unit => unit.id === state.activeId);
  for (const [y, row] of state.tiles.entries()) {
    for (const [x, code] of row.entries()) {
      const left = board.x + x * size, top = board.y + y * size;
      drawTerrain(ctx, code, left, top, size, (x + y) % 2);
      if (state.map.id === 3) foundryFloor(ctx, code, left, top, { x, y });
      if (code !== 'X' && code !== 'P') {
        const point = { x, y };
        for (const edge of halfCoverEdges(state, point)) {
          const midX = left + size / 2 + (edge.x - x) * 29, midY = top + size / 2 + (edge.y - y) * 29;
          const dx = (point.y - edge.y) * 5, dy = (edge.x - point.x) * 5;
          line(ctx, [[midX - dx, midY - dy], [midX + dx, midY + dy]],
            tileAt(state, point).elevation === 2 ? c.ink : c.parchment, 2);
        }
        ctx.font = 'bold 9px monospace';
        ctx.fillStyle = code === '2' ? c.slate : c.parchment;
        ctx.textAlign = 'left';
        const height = tileAt(state, point).elevation;
        if (code !== 'C' && neighbors(point).some(edge => !tileAt(state, edge).impassable && tileAt(state, edge).elevation !== height)) {
          ctx.fillText('H' + height, left + 5, top + 12);
        }
      }
    }
  }
  if (state.phase === 'BRIEFING') {
    const points = state.map.deployment.map(([x, y]) => ({ x, y }));
    for (const point of points) tileFill(ctx, point, c.ice, .25);
  }
  const danger = view.danger ? [...unionDanger(state).values()] : [];
  for (const point of danger) tileFill(ctx, point, c.ember, .14);
  if (actor && !view.preview && view.showMove !== false) {
    const points = [...movementRange(state, actor).values()];
    for (const point of points) {
      tileFill(ctx, point, c.ice, tileAt(state, point).elevation === 2 ? .12 : .22);
    }
    outline(ctx, points, c.ice);
  }
  outline(ctx, danger, c.ember, 2, size / 2 - 4, c.ink);
  if (actor && !view.preview && (view.showRange || view.skillIndex != null)) {
    const [, maximum] = attackBounds(state, actor, actor.skills[view.skillIndex ?? 0]);
    const reach = state.tiles.flatMap((row, y) => row.map((_, x) => ({ x, y })))
      .filter(point => distance(actor, point) <= maximum);
    outline(ctx, reach, c.brass, 3, size / 2, c.ink);
  }
  if (state.phase !== 'BRIEFING') intentTiles(ctx, state);
  intentVector(ctx, state, view);
  drawDrops(ctx, state, view);
  if (actor && view.aim && onBoard(view.aim)) {
    const from = tileCenter(actor), to = tileCenter(view.aim);
    outline(ctx, [view.aim], c.brass);
    if (view.preview?.target) {
      line(ctx, [[from.x, from.y], [to.x, to.y]], c.shadow, 5);
      line(ctx, [[from.x, from.y], [to.x, to.y]], c.brass, 3);
    }
  }
  for (const [y, row] of state.tiles.entries()) {
    for (const [x, code] of row.entries()) {
      const center = tileCenter({ x, y });
      drawProp(ctx, code, center.x, center.y);
      if (code === 'C' && state.map.id === 1) impactPill(ctx, '+1 SHUNT', center.x, center.y - 25);
    }
    for (const unit of state.units.filter(unit => unit.y === y && unit.hp > 0)) drawFigure(ctx, state, unit, view);
  }
  if (view.preview?.target?.archetype === 'pyre') {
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
