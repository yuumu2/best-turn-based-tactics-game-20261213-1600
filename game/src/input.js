import { layout } from './config.js';
import { classes } from './data/classes.js';
import { canUseSkill } from './engine/combat.js';
import { attackRange, distance, movementRange, onBoard, tileKey, unitAt } from './engine/grid.js';
import { activeUnit, chooseRelic, phases } from './engine/state.js';
import { beatFor, tokenAt } from './engine/timeline.js';
import { boardPoint, collisionLane } from './render/board.js';
import { debriefRegions } from './render/debrief.js';
import { hudRegions } from './render/hud.js';

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const inside = (point, box) => point.x >= box.x && point.y >= box.y && point.x < box.x + box.w && point.y < box.y + box.h;
const sameAim = (a, b) => a && b && a.x === b.x && a.y === b.y && a.beat === b.beat && a.tokenId === b.tokenId;

export function bindInput(canvas, game) {
  let cursor = null;
  let rosterIndex = 0;
  let primed = null;
  const session = () => game.current();

  function reset() {
    cursor = null;
    primed = null;
    rosterIndex = 0;
  }

  function targets(state, actor, skill) {
    if (skill.target === 'emptyBeat') return Array.from({ length: 12 }, (_, i) => ({ beat: i + 1 }))
      .filter(aim => canUseSkill(state, actor, skill, aim));
    const eligible = attackRange(state, actor, skill).filter(aim => canUseSkill(state, actor, skill, aim));
    const rank = aim => {
      const target = unitAt(state, aim);
      return target ? (beatFor(state, target) ?? 13) : 20 + distance(actor, aim);
    };
    return eligible.sort((a, b) => rank(a) - rank(b) || tileKey(a) - tileKey(b)).flatMap(aim => {
      const unit = unitAt(state, aim);
      if (!unit?.twinBeats) return [aim];
      return state.tokens.filter(token => token.unitIds.includes(unit.id)).map(token => ({ ...aim, tokenId: token.id }));
    });
  }

  function swapPartner(state, view, aim) {
    const target = unitAt(state, aim);
    const token = state.tokens.find(entry => entry.team === 'ally' && entry.beat > state.beat && !entry.acted &&
      entry.unitIds.includes(target.id));
    if (!token) return;
    if (view.swapTokenId && view.swapTokenId !== token.id) {
      game.aim({ ...aim, swap: true, swapTokenId: view.swapTokenId });
      game.fire();
    } else {
      view.swapTokenId = token.id;
    }
  }

  function selectSkill(index) {
    const { state, view } = session();
    const actor = activeUnit(state);
    if (!actor?.skills[index] || actor.cooldowns[index]) return;
    primed = null;
    game.select(index);
    const aim = targets(state, actor, actor.skills[index])[0];
    if (aim) {
      cursor = aim.x != null ? aim : null;
      game.aim(aim);
    } else cursor = null;
    view.cursor = cursor;
  }

  function cycle(direction) {
    const { state, view } = session();
    const actor = activeUnit(state);
    if (!actor) return;
    if (view.skillIndex == null) { selectSkill(0); return; }
    const options = targets(state, actor, actor.skills[view.skillIndex]);
    if (!options.length) return;
    const index = options.findIndex(aim => sameAim(view.aim, aim));
    const next = options[(index < 0 ? (direction < 0 ? options.length - 1 : 0) : (index + direction + options.length) % options.length)];
    game.aim(next);
    cursor = next.x != null ? next : null;
    view.cursor = cursor;
    primed = null;
  }

  function aimAt(state, point, view) {
    if (point.y >= layout.collisionRail.height || state.phase !== phases.BATTLE || view.skillIndex == null) return boardPoint(point.x, point.y);
    const { centers } = collisionLane(state, view);
    const index = centers.findIndex(x => Math.abs(x - point.x) < 20);
    if (index < 0) return null;
    const token = tokenAt(state, index + 1);
    const target = token?.unitIds.map(id => state.units.find(unit => unit.id === id)).find(unit => unit?.hp);
    return target ? { x: target.x, y: target.y, tokenId: token.id } : { beat: index + 1 };
  }

  function pointer(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  }

  function click(event) {
    if (event.button !== 0) return;
    canvas.focus();
    game.unlock();
    const { state, view } = session();
    const point = pointer(event);
    if (state.phase === phases.BRIEFING) {
      const index = hudRegions.roster.findIndex(box => inside(point, box));
      const mapIndex = hudRegions.maps.findIndex(box => inside(point, box));
      if (index >= 0) { rosterIndex = index; game.toggleHero(classes[index].id); }
      else if (mapIndex >= 0) view.contractMapId = mapIndex + 1;
      else if (inside(point, hudRegions.deploy)) game.deploy();
      return;
    }
    if (state.phase === phases.VICTORY || state.phase === phases.DEFEAT) {
      const index = debriefRegions.relics.findIndex(box => inside(point, box));
      if (index >= 0) chooseRelic(state, state.draft[index]);
      else if (inside(point, debriefRegions.continue)) {
        if (state.phase === phases.VICTORY && !state.chosenRelic && state.draft.length) chooseRelic(state, state.draft[0]);
        else game.continue(false);
      }
      else if (inside(point, debriefRegions.replay)) game.continue(true);
      return;
    }
    if (state.phase !== phases.BATTLE) return;
    const index = hudRegions.skills.findIndex(box => inside(point, box));
    if (index >= 0) { selectSkill(index); return; }
    if (inside(point, hudRegions.confirm) && view.aim) { game.fire(); return; }
    const aim = aimAt(state, point, view);
    if (!aim) return;
    if (view.skillIndex == null) {
      if (unitAt(state, aim)?.team === 'enemy') { game.select(0); game.aim(aim); primed = view.aim; }
      else if (game.move(aim)) reset();
      return;
    }
    const actor = activeUnit(state);
    const skill = actor?.skills[view.skillIndex];
    if (event.shiftKey && skill?.canSwapBeats && canUseSkill(state, actor, skill, aim)) {
      swapPartner(state, view, aim);
      return;
    }
    if (view.swapTokenId && skill?.canSwapBeats) { game.aim({ ...aim, swap: true, swapTokenId: view.swapTokenId }); game.fire(); return; }
    if (sameAim(aim, primed) && sameAim(aim, view.aim)) { if (game.fire()) reset(); return; }
    game.aim(aim);
    primed = sameAim(aim, view.aim) ? aim : null;
  }

  function hover(event) {
    const { state, view } = session();
    if (state.phase !== phases.BATTLE) return;
    const point = pointer(event);
    const aim = aimAt(state, point, view);
    if (primed && !sameAim(primed, aim)) primed = null;
    if (aim?.x != null) {
      cursor = aim;
      view.cursor = cursor;
    }
    if (view.skillIndex != null && aim && !sameAim(aim, view.aim)) game.aim(aim);
  }

  function keydown(event) {
    const { state, view } = session();
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const index = ['1', '2', '3'].indexOf(key);
    const arrow = arrows[key];
    if (!arrow && index === -1 && !['Enter', 'Escape', 'Tab', ' ', 'z', 't', 'h', 'm', 'r'].includes(key)) return;
    event.preventDefault();
    if (event.repeat && !arrow) return;
    game.unlock();
    if (key === 'm') { view.muted = game.mute(); return; }
    if (key === 'h') { view.help = !view.help; return; }
    if (key === 'Escape' && view.help) { view.help = false; return; }
    if (state.phase === phases.BRIEFING) {
      if (key === 'Enter') game.deploy();
      if (key === ' ') game.toggleHero(classes[rosterIndex].id);
      if (key === 'Tab' || arrow) {
        rosterIndex = (rosterIndex + (arrow ? arrow[0] + 2 * arrow[1] : event.shiftKey ? -1 : 1) + classes.length) % classes.length;
        view.rosterIndex = rosterIndex;
      }
      return;
    }
    if (state.phase === phases.VICTORY || state.phase === phases.DEFEAT) {
      if (index >= 0) chooseRelic(state, state.draft[index]);
      else if (key === 'r') game.continue(true);
      else if (key === 'Enter') {
        if (state.phase === phases.VICTORY && !state.chosenRelic && state.draft.length) chooseRelic(state, state.draft[0]);
        else game.continue(false);
      }
      else if (key === 'z') game.undo();
      return;
    }
    if (key === 'z') { game.undo(); reset(); return; }
    if (state.phase !== phases.BATTLE) return;
    if (key === 't') view.danger = !view.danger;
    else if (key === 'Escape') { game.select(null); reset(); }
    else if (index >= 0) selectSkill(index);
    else if (key === 'Tab') cycle(event.shiftKey ? -1 : 1);
    else if (key === ' ') { game.wait(); reset(); }
    else if (key === 'Enter') {
      const skill = activeUnit(state)?.skills[view.skillIndex];
      if (event.shiftKey && skill?.canSwapBeats && view.aim) swapPartner(state, view, view.aim);
      else if (view.skillIndex != null) { if (game.fire()) reset(); }
      else if (cursor && activeUnit(state) && movementRange(state, activeUnit(state)).has(tileKey(cursor))) { if (game.move(cursor)) reset(); }
    } else if (arrow) {
      const origin = cursor ?? activeUnit(state);
      if (!origin) return;
      const next = { x: origin.x + arrow[0], y: origin.y + arrow[1] };
      if (!onBoard(next)) return;
      cursor = next;
      view.cursor = next;
      if (view.skillIndex != null) game.aim(next);
    }
  }

  canvas.addEventListener('pointerdown', click);
  canvas.addEventListener('pointermove', hover);
  canvas.addEventListener('keydown', keydown);
  canvas.addEventListener('contextmenu', event => { event.preventDefault(); game.select(null); reset(); });
  return reset;
}
