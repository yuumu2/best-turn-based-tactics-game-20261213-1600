import { createAudio } from './audio.js';
import { palette as c } from './config.js';
import { canUseSkill, forecast } from './engine/combat.js';
import { activeUnit, advance, createState, loadCampaign, moveActive, nextMap, phases, startBattle, toggleDeployment,
  undoAction, useSkill, waitTurn } from './engine/state.js';
import { bindInput } from './input.js';
import { renderBoard, screenTileCenter } from './render/board.js';
import { renderDebrief } from './render/debrief.js';
import { hudRegions, label, panel, renderCensus, renderForecast, renderInspector, renderRail } from './render/hud.js';
import { createSheet } from './sheets.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const audio = createAudio();
const sheet = createSheet(Number(new URLSearchParams(location.search).get('sheet')));
let storage;
try { storage = globalThis.localStorage; } catch { /* Storage can be disabled. */ }
const campaign = loadCampaign(storage);
let state = sheet?.state ?? createState({ ...campaign, heldRelics: campaign.relics, storage });
let view = { ...(sheet?.view ?? {}) };
let nextBeatAt = 0;
let flashUntil = 0;

function soundEffects() {
  if (!state.effects.length) return;
  const sounds = { Direct: 'impact', Crash: 'crash', Intercept: 'intercept', Clockout: 'clockout', Brazier: 'brazier',
    Burn: 'impact', Fall: 'impact' };
  const heard = new Set();
  for (const effect of state.effects) {
    const cue = effect.type === 'step' ? 'step' : effect.type === 'brazier' ? 'brazier' : sounds[effect.source];
    if (!cue || heard.has(cue)) continue;
    heard.add(cue);
    audio.play(cue);
  }
  if (heard.has('crash')) audio.play('break');
  if (heard.has('intercept') && state.relics.includes('chimeResonator') ||
      state.effects.some(effect => effect.source === 'Direct' && state.units.some(unit => unit.id === effect.id && unit.status.guarded))) {
    audio.play('guard');
  }
  if ([...heard].some(cue => cue !== 'step')) flashUntil = performance.now() + 260;
  else state.effects.length = 0;
}

function resetSelection() {
  delete view.skillIndex;
  delete view.aim;
  delete view.preview;
  delete view.cursor;
  delete view.swapTokenId;
  delete view.showMove;
}

function select(index) {
  const actor = activeUnit(state);
  resetSelection();
  if (index != null && actor?.skills[index] && !actor.cooldowns[index]) view.skillIndex = index;
}

function aimAt(aim) {
  const actor = activeUnit(state);
  const skill = actor?.skills[view.skillIndex];
  if (!canUseSkill(state, actor, skill, aim)) {
    delete view.aim;
    delete view.preview;
    return;
  }
  view.aim = aim;
  view.preview = aim.x == null ? null : forecast(state, actor, skill, aim);
}

function syncView(previousPhase) {
  if (state.phase === phases.VICTORY && previousPhase !== state.phase) audio.play('victory');
  if (state.phase === phases.BATTLE && state.activeId) audio.play('beat', state.beat);
  if (state.phase === phases.ANIMATING) nextBeatAt = performance.now() + 380;
}

function commit(action) {
  const prior = state.phase;
  state.effects.length = 0;
  const result = action();
  if (!result) return false;
  resetSelection();
  soundEffects();
  syncView(prior);
  return true;
}

const game = {
  current: () => ({ state, view }),
  unlock: audio.unlock, mute: audio.toggleMute,
  select, aim: aimAt,
  fire: () => commit(() => useSkill(state, view.skillIndex, view.aim)),
  wait: () => commit(() => waitTurn(state)),
  move: point => {
    const moved = commit(() => moveActive(state, point));
    if (moved) view.showMove = false;
    return moved;
  },
  deploy: () => commit(() => startBattle(state)),
  toggleHero: id => toggleDeployment(state, id),
  undo() {
    if (!undoAction(state)) return false;
    resetSelection();
    state.effects.length = 0;
    flashUntil = nextBeatAt = 0;
    return true;
  },
  continue(replay) {
    const next = nextMap(state, replay);
    if (next === state) return;
    state = next;
    view = { danger: view.danger, muted: view.muted };
    resetInput();
  },
};

const resetInput = bindInput(canvas, game);

function renderKeyboardFocus() {
  if (state.phase === phases.BRIEFING && view.rosterIndex != null) {
    const { x, y, w, h } = hudRegions.roster[view.rosterIndex];
    ctx.strokeStyle = c.brass;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  } else if (state.phase === phases.BATTLE && view.cursor && !view.aim) {
    const { x, y } = screenTileCenter(view.cursor);
    ctx.strokeStyle = c.brass;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 30, y - 30, 60, 60);
  }
}

function renderHelp() {
  panel(ctx, 309, 220, 662, 280, c.ink, c.brass);
  label(ctx, 'FIELD CONTROLS', 335, 259, { size: 24, face: 'Georgia, serif', color: c.brass });
  const rows = [
    'Click a tile or use arrows and Enter to move once per Beat.',
    'Select a skill with 1–3. Tab cycles targets. Enter or a second click fires.',
    'Select a medallion to aim at a specific Beat. Empty Beats accept Anchors.',
    'Rewind Gear: Shift-click or Shift+Enter on each of two allies to swap their Beats.',
    'Space waits. Z undoes. T toggles danger. M toggles sound.',
    'Esc closes this panel or cancels targeting.',
  ];
  rows.forEach((row, index) => label(ctx, row, 335, 293 + index * 32, { size: 14, max: 608 }));
}

function frame(now) {
  if (state.phase === phases.ANIMATING && now >= nextBeatAt) {
    const prior = state.phase;
    state.effects.length = 0;
    advance(state);
    soundEffects();
    syncView(prior);
  }
  view.flash = Math.max(0, Math.min(1, (flashUntil - now) / 260));
  const scene = view.hitstop?.before ?? state;
  renderBoard(ctx, scene, { ...view, showMove: view.showMove ?? !state.moved });
  renderRail(ctx, scene, view);
  renderInspector(ctx, state, view);
  renderForecast(ctx, state, view);
  renderKeyboardFocus();
  renderDebrief(ctx, state);
  renderCensus(ctx, state, view);
  if (view.help) renderHelp();
  globalThis.__BELLSTRIKE_READY__ = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
