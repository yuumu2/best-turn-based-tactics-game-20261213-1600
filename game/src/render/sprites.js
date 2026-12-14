import { palette as c } from '../config.js';

export function polygon(ctx, points, fill, stroke = c.ink) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

export function line(ctx, points, color, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function disc(ctx, x, y, radius, fill, stroke = c.ink) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

export function bell(ctx, x, y, size, color = c.brass) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  disc(ctx, 0, 6, 3, color);
  polygon(ctx, [[-9, 5], [-6, 1], [-5, -5], [-2, -8], [2, -8], [5, -5], [6, 1], [9, 5]], color);
  line(ctx, [[-6, 3], [6, 3]], c.ink);
  ctx.restore();
}

const forms = {
  vanguard: { width: 15, crest: 'crown', weapon: 'mace', shield: true, mantle: true },
  halberdier: { width: 11, crest: 'plume', weapon: 'pike' },
  arbalest: { width: 11, crest: 'hood', weapon: 'crossbow', mantle: true },
  horologist: { width: 10, crest: 'hood', weapon: 'staff', mantle: true },
  bombardier: { width: 16, crest: 'cap', weapon: 'mortar' },
  chronoblade: { width: 9, crest: 'plume', weapon: 'blades', mantle: true },
  militia: { width: 11, crest: 'cap', weapon: 'pike' },
  ironward: { width: 16, crest: 'crown', weapon: 'hammer', shield: true },
  sexton: { width: 10, crest: 'cap', weapon: 'crossbow' },
  pyre: { width: 15, crest: 'horns', weapon: 'censer', mantle: true },
  hound: { animal: true, paired: false },
  acolyte: { width: 7, crest: 'crown', weapon: 'bell', mantle: true },
  breaker: { width: 16, crest: 'horns', weapon: 'hammer' },
  longbow: { width: 9, crest: 'plume', weapon: 'bow' },
  rustward: { width: 14, crest: 'cap', weapon: 'hammer', rusty: true },
  twins: { animal: true, paired: true },
  scout: { width: 9, crest: 'hood', weapon: 'pike' },
  sapper: { width: 14, crest: 'hood', weapon: 'mortar' },
  lancer: { width: 12, crest: 'horns', weapon: 'pike' },
  warden: { width: 17, crest: 'crown', weapon: 'hammer', shield: true, mantle: true },
  cantor: { width: 8, crest: 'plume', weapon: 'bell', mantle: true },
  bellwright: { width: 17, crest: 'cap', weapon: 'hammer', hue: c.bronze },
  wayfinder: { width: 8, crest: 'hood', weapon: 'bow', hue: c.moss },
  clapper: { width: 20, crest: 'horns', weapon: 'mace', mantle: true, hue: c.bronze },
  weaver: { width: 7, crest: 'plume', weapon: 'crossbow', hue: c.plum },
  mourner: { width: 12, crest: 'hood', weapon: 'staff', mantle: true, hue: c.slate },
  vesper: { width: 14, crest: 'crown', weapon: 'staff', mantle: true, clock: true },
};

function weapon(ctx, name, metal, trim) {
  switch (name) {
    case 'pike':
    case 'staff':
      line(ctx, [[15, 16], [17, -22]], c.ink, 4);
      line(ctx, [[15, 15], [17, -22]], trim, 2);
      if (name === 'pike') polygon(ctx, [[17, -33], [22, -23], [17, -18], [13, -23]], metal);
      else { disc(ctx, 17, -25, 6, c.brass); disc(ctx, 17, -25, 3, c.ink); }
      break;
    case 'mace':
    case 'hammer':
      line(ctx, [[10, 8], [22, -19]], c.ink, 5);
      line(ctx, [[11, 6], [22, -19]], trim, 2);
      polygon(ctx, [[16, -25], [21, -29], [29, -25], [30, -18], [24, -14], [16, -18]], metal);
      line(ctx, [[21, -28], [21, -17], [25, -15]], trim);
      break;
    case 'crossbow':
      polygon(ctx, [[-14, 3], [20, -5], [21, -1], [-12, 8]], trim);
      line(ctx, [[5, -14], [18, -8], [22, 1], [14, 7], [5, -14]], c.ink, 3);
      line(ctx, [[6, -14], [19, -8], [22, 1], [14, 7]], metal, 2);
      break;
    case 'bow':
      line(ctx, [[13, -25], [21, -18], [24, -6], [18, 6], [13, 9]], trim, 3);
      line(ctx, [[13, -25], [13, 9]], metal);
      break;
    case 'censer':
      line(ctx, [[12, 1], [20, 1], [23, 13]], c.brass, 2);
      polygon(ctx, [[18, 12], [27, 12], [28, 17], [22, 22], [17, 17]], metal);
      line(ctx, [[20, 9], [19, 5], [22, 2]], c.ember, 2);
      break;
    case 'bell': bell(ctx, 18, 8, 16, metal); break;
    case 'mortar':
      polygon(ctx, [[4, 2], [9, -7], [24, -16], [29, -9], [25, 0], [12, 8]], trim);
      disc(ctx, 25, -12, 5, c.ink, metal);
      break;
    case 'blades':
      polygon(ctx, [[-11, 4], [-27, -7], [-20, 6], [-11, 8]], metal);
      polygon(ctx, [[10, 2], [25, -12], [20, 4], [12, 7]], metal);
      break;
  }
}

function hound(ctx, color, trim, offset) {
  ctx.save();
  ctx.translate(offset, 6);
  line(ctx, [[-13, 4], [-23, -4], [-26, 0]], trim, 3);
  polygon(ctx, [[-20, 0], [-14, -8], [3, -8], [10, -1], [14, 8], [9, 11], [4, 5],
    [-8, 6], [-12, 14], [-18, 13], [-16, 6]], color);
  polygon(ctx, [[3, -6], [7, -16], [10, -10], [15, -13], [18, -4], [23, 0], [21, 5], [9, 4]], trim);
  line(ctx, [[13, -5], [17, -4]], c.ember, 2);
  disc(ctx, -8, -2, 4, c.brass);
  ctx.restore();
}

export function drawUnit(ctx, unit, x, y, size = 1) {
  const form = forms[unit.archetype ?? unit.id] ?? forms.militia;
  const ally = unit.team === 'ally';
  const color = form.hue ?? (ally ? c.canal : (form.rusty ? c.bronze : c.ember));
  const metal = ally ? c.parchment : c.steel;
  const trim = ally ? c.ice : c.shadow;
  const w = form.width;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.ellipse(3, 19, 24, 8, 0, 0, Math.PI * 2);
  const shade = ctx.createRadialGradient(1, 19, 3, 3, 19, 24);
  shade.addColorStop(0, '#141722b8');
  shade.addColorStop(1, '#14172210');
  ctx.fillStyle = shade;
  ctx.fill();
  if (form.animal) {
    if (form.paired) { ctx.save(); ctx.translate(1, -7); ctx.scale(.74, .74); hound(ctx, c.bronze, metal, -9); ctx.restore(); }
    hound(ctx, color, metal, form.paired ? 3 : 0);
    ctx.restore();
    return;
  }
  if (form.clock) {
    disc(ctx, 0, -12, 24, c.shadow, c.brass);
    disc(ctx, 0, -12, 20, c.slate, c.bronze);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      line(ctx, [[Math.cos(a) * 19, -12 + Math.sin(a) * 19], [Math.cos(a) * 22, -12 + Math.sin(a) * 22]], c.brass);
    }
  }
  if (form.mantle) polygon(ctx, [[-w, -12], [w, -11], [w + 7, 15], [w, 20], [-w - 7, 18]], trim);
  polygon(ctx, [[-w + 1, 1], [w - 1, 1], [w, 16], [w - 6, 18], [2, 12], [-3, 12], [-7, 18], [-w, 16]], c.ink);
  polygon(ctx, [[-w, -12], [-5, -17], [6, -17], [w, -11], [w + 2, 0], [w - 4, 9], [-w + 3, 8], [-w - 2, 0]], color);
  polygon(ctx, [[-w, -11], [-5, -15], [-2, -7], [-w + 3, -5]], metal);
  polygon(ctx, [[6, -15], [w, -10], [w - 2, -5], [3, -7]], metal);
  line(ctx, [[-w + 3, 5], [w - 3, 5]], c.ink, 3);
  disc(ctx, 0, 5, 2, c.brass);
  const helmet = form.crest === 'hood' ?
    [[-11, -12], [-9, -24], [-2, -30], [6, -28], [11, -20], [10, -11], [1, -9]] :
    [[-9, -17], [-8, -25], [-3, -28], [6, -27], [9, -23], [8, -15], [2, -11], [-5, -12]];
  polygon(ctx, helmet, form.crest === 'hood' ? color : metal);
  if (form.crest === 'plume') polygon(ctx, [[1, -27], [-1, -34], [4, -36], [11, -33], [7, -29]], color);
  if (form.crest === 'crown') polygon(ctx, [[-8, -24], [-9, -31], [-4, -28], [0, -33], [4, -28], [9, -31], [8, -24]], c.brass);
  if (form.crest === 'horns') {
    polygon(ctx, [[-9, -19], [-15, -24], [-15, -32], [-10, -28], [-5, -24]], metal);
    polygon(ctx, [[9, -19], [15, -24], [15, -32], [10, -28], [5, -24]], metal);
  }
  polygon(ctx, [[-7, -21], [7, -21], [5, -15], [-5, -15]], c.ink);
  line(ctx, [[-4, -19], [4, -19]], ally ? c.ice : c.ember, 2);
  weapon(ctx, form.weapon, metal, ally ? c.brass : c.bronze);
  if (form.shield) {
    polygon(ctx, [[-23, -5], [-14, -9], [-6, -5], [-8, 7], [-14, 14], [-21, 7]], metal);
    polygon(ctx, [[-20, -3], [-14, -6], [-9, -3], [-11, 6], [-14, 10], [-18, 6]], color);
    bell(ctx, -14, 1, 10);
  }
  ctx.restore();
}

export function drawTerrain(ctx, code, x, y, size, parity) {
  const colors = { '0': [c.canal, c.canal], '1': [c.slate, c.steel], '2': [c.parchment, c.parchment], X: [c.ink, c.shadow] };
  const fill = (colors[code] ?? colors['1'])[parity];
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = code === '2' ? c.steel : c.shadow;
  ctx.strokeRect(x + .5, y + .5, size - 1, size - 1);
  if (code === '0') {
    for (let i = 0; i < 3; i++) line(ctx, [[x + 9 + i * 7, y + 21 + i * 10], [x + 38 + i * 5, y + 21 + i * 10]], c.ice);
  } else if (code === 'X') {
    polygon(ctx, [[x, y], [x + size, y], [x + size - 9, y + 10], [x + 9, y + 10]], c.steel);
    line(ctx, [[x + 12, y + 47], [x + 38, y + 27], [x + 53, y + 41]], c.slate, 3);
  } else {
    const joint = x + (parity ? 39 : 24);
    line(ctx, [[x + 6, y + 54], [x + 60, y + 54]], code === '2' ? c.steel : c.shadow);
    line(ctx, [[joint, y + 54], [joint, y + size - 1]], code === '2' ? c.steel : c.shadow);
    if (code === '2') line(ctx, [[x + 1, y + size - 4], [x + size - 1, y + size - 4]], c.brass, 3);
    ctx.save();
    ctx.globalAlpha = .12;
    const inset = parity ? 10 : 15;
    line(ctx, [[x + inset, y + 24], [x + inset + size / 3, y + 24], [x + inset + size / 3 + 6, y + 27]],
      code === '2' ? c.slate : c.parchment);
    ctx.restore();
  }
}

export function drawProp(ctx, code, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (code === 'P') {
    const shade = ctx.createRadialGradient(9, 18, 2, 9, 18, 27);
    shade.addColorStop(0, '#141722a0');
    shade.addColorStop(1, '#14172200');
    ctx.fillStyle = shade;
    ctx.fillRect(-22, -7, 51, 39);
    polygon(ctx, [[-22, 18], [-12, 12], [13, 12], [22, 18], [12, 25], [-12, 25]], c.shadow);
    polygon(ctx, [[-15, -21], [0, -26], [15, -21], [15, 13], [0, 20], [-15, 13]], c.slate);
    polygon(ctx, [[0, -15], [15, -21], [15, 13], [0, 20]], c.shadow);
    polygon(ctx, [[-15, -21], [0, -26], [15, -21], [0, -15]], c.parchment);
    line(ctx, [[-15, 1], [0, 7], [15, 0]], c.steel);
  } else if (code === 'C') {
    disc(ctx, 0, 7, 21, c.shadow, c.brass);
    disc(ctx, 0, 7, 17, c.slate, c.brass);
    bell(ctx, 0, 7, 24);
  } else if (code === 'B') {
    const glow = ctx.createRadialGradient(0, -4, 1, 0, -4, 31);
    glow.addColorStop(0, '#ffd383b0');
    glow.addColorStop(.5, '#e5aa5450');
    glow.addColorStop(1, '#e5aa5400');
    ctx.fillStyle = glow;
    ctx.fillRect(-32, -33, 64, 64);
    polygon(ctx, [[-12, 5], [12, 5], [7, 12], [4, 14], [7, 21], [-7, 21], [-4, 14], [-7, 12]], c.bronze);
    polygon(ctx, [[-9, 5], [-13, -5], [-6, -2], [-5, -14], [0, -9], [6, -23], [9, -9], [13, -4], [8, 5]], c.ember);
    polygon(ctx, [[-5, 4], [-5, -4], [0, -1], [4, -12], [6, -2], [4, 4]], c.brass, null);
  }
  ctx.restore();
}

export function drawStatusBadge(ctx, x, y, text, color = c.brass) {
  ctx.fillStyle = c.ink;
  ctx.fillRect(x, y, 16, 11);
  ctx.fillStyle = color;
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 8, y + 8);
}
