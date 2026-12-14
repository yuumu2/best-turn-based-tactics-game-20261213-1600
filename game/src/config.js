export const layout = {
  width: 1280, height: 720,
  collisionRail: { x: 0, y: 0, width: 1280, height: 125 },
  board: { x: 0, y: 96, width: 792, height: 528, columns: 12, rows: 8, tile: 66 },
  inspector: { x: 792, y: 125, width: 488, height: 499 },
  forecast: { x: 0, y: 624, width: 1280, height: 72 },
  census: { x: 0, y: 696, width: 1280, height: 24 },
};

export const palette = {
  ink: '#141722', shadow: '#252638', slate: '#41465c', steel: '#696d81',
  parchment: '#f5e6c6', brass: '#e5aa54', bronze: '#a86446', ember: '#e46a56',
  canal: '#386687', ice: '#7fc7d5', moss: '#668d76', plum: '#9873a4',
};

export const combat = { beats: 12, crash: 6, intercept: 5, clockout: 6, selfCrash: 10, maxChain: 3 };
export const damageSources = ['Direct', 'Crash', 'Intercept', 'Clockout', 'Burn', 'Fall', 'Brazier'];
export const deploymentSize = 4;
export const score = { defeated: 60, collisions: 50, intentsBroken: 40, roundsSpared: 60, surviving: 75, damageTaken: -5 };
export const medals = [
  { name: 'BRONZE', fraction: 0.55 },
  { name: 'SILVER', fraction: 0.70 },
  { name: 'GOLD', fraction: 0.82 },
  { name: 'PLATINUM', fraction: 0.90 },
  { name: 'CHRONO-S', fraction: 1 },
];
