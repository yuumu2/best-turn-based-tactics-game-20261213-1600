import { terrain } from '../data/maps.js';
import { relics } from '../data/relics.js';

export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileKey = ({ x, y }) => y * 12 + x;
export const onBoard = ({ x, y }) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < 12 && y >= 0 && y < 8;
export const neighbors = ({ x, y }) => [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }].filter(onBoard);
export const tileAt = (state, p) => onBoard(p) ? terrain[state.tiles[p.y][p.x]] : undefined;
export const elevationDelta = (state, a, b) => tileAt(state, a).elevation - tileAt(state, b).elevation;
export const unitAt = (state, point) => state.units.find(unit => unit.hp > 0 && distance(point, unit) === 0);

export function movementBudget(state, unit) {
  if (unit.status.pinned) return 0;
  const bonus = unit.team === 'ally' ? relics.reduce((sum, relic) =>
    sum + (relic.round === state.round && state.relics.includes(relic.id) ? relic.moveBonus ?? 0 : 0), 0) : 0;
  return Math.max(0, unit.move + bonus - (unit.status.jammed ? 2 : 0));
}

export function movementRange(state, unit, budget = movementBudget(state, unit)) {
  const start = tileKey(unit);
  const reached = new Map([[start, { x: unit.x, y: unit.y, cost: 0, via: null }]]);
  const queue = [reached.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const point = queue.shift();
    if (reached.get(tileKey(point)) !== point) continue;
    for (const next of neighbors(point)) {
      const tile = tileAt(state, next);
      if (tile.impassable || unitAt(state, next)) continue;
      const cost = point.cost + tile.moveCost;
      const key = tileKey(next);
      if (cost > budget || (reached.get(key)?.cost ?? Infinity) <= cost) continue;
      const step = { ...next, cost, via: tileKey(point) };
      reached.set(key, step);
      queue.push(step);
    }
  }
  return reached;
}

export function lineOfSight(state, from, to) {
  let { x, y } = from;
  const dx = Math.abs(to.x - x), dy = Math.abs(to.y - y);
  const sx = Math.sign(to.x - x), sy = Math.sign(to.y - y);
  let ix = 0, iy = 0;
  while (ix < dx || iy < dy) {
    const horizontal = (1 + 2 * ix) * dy;
    const vertical = (1 + 2 * iy) * dx;
    if (horizontal === vertical) {
      if (tileAt(state, { x: x + sx, y })?.blocksSight && tileAt(state, { x, y: y + sy })?.blocksSight) return false;
      x += sx;
      y += sy;
      ix++;
      iy++;
    } else if (horizontal < vertical) {
      x += sx;
      ix++;
    } else {
      y += sy;
      iy++;
    }
    if ((x !== to.x || y !== to.y) && tileAt(state, { x, y })?.blocksSight) return false;
  }
  return true;
}

export function halfCoverEdges(state, point) {
  return neighbors(point).filter(next => tileAt(state, next).halfCover);
}

export function hasCover(state, from, to) {
  return halfCoverEdges(state, to).some(edge => distance(from, edge) < distance(from, to));
}

export function isFlanked(state, attacker, target) {
  if (distance(attacker, target) > 2) return false;
  const dx = attacker.x - target.x, dy = attacker.y - target.y;
  return neighbors(target).some(point => {
    const ally = unitAt(state, point);
    return ally && ally.id !== attacker.id && ally.team === attacker.team &&
      (point.x - target.x) * dx + (point.y - target.y) * dy <= 0;
  });
}

export function attackBounds(state, unit, skill, origin = unit) {
  const [min, max] = skill.range ?? unit.range;
  const passive = unit.passive;
  return [min, max + (passive?.elevation === tileAt(state, origin).elevation ? passive.maxRangeBonus : 0)];
}

export function inAttackRange(state, unit, skill, point, origin = unit) {
  if (!onBoard(point)) return false;
  const [min, max] = attackBounds(state, unit, skill, origin);
  const length = distance(origin, point);
  const aligned = skill.area !== 'line' || origin.x === point.x || origin.y === point.y;
  return aligned && length >= min && length <= max && (skill.lob || unit.passive?.lob || lineOfSight(state, origin, point));
}

export function attackRange(state, unit, skill, origin = unit) {
  return state.tiles.flatMap((row, y) => row.map((_, x) => ({ x, y })))
    .filter(point => inAttackRange(state, unit, skill, point, origin));
}

export function direction(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  return Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) };
}

export function areaMask(origin, target, skill) {
  const forward = direction(origin, target);
  const along = (point, step, side = 0) => ({
    x: point.x + forward.x * step - forward.y * side,
    y: point.y + forward.y * step + forward.x * side,
  });
  switch (skill.area) {
    case 'cross': return [target, ...neighbors(target)];
    case 'line': return [1, 2, 3, 4].map(step => along(origin, step)).filter(onBoard);
    case 'cone': return [along(origin, 1), along(origin, 2), along(origin, 2, -1), along(origin, 2, 1)].filter(onBoard);
    case 'arc': return [target, along(target, 0, 1)].filter(onBoard);
    default: return [target];
  }
}

export function dangerRange(state) {
  const points = new Map();
  for (const unit of state.units) {
    if (unit.hp <= 0 || unit.team !== 'enemy') continue;
    for (const origin of movementRange(state, unit).values()) {
      for (const skill of unit.intents.filter(intent => intent.damage)) {
        for (const target of attackRange(state, unit, skill, origin)) {
          for (const point of areaMask(origin, target, skill)) points.set(tileKey(point), point);
        }
      }
    }
  }
  return points;
}
