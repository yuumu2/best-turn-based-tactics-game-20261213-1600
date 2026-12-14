export const enemies = [
  {
    id: 'militia', name: 'Bell-Militia', tier: 'regular',
    hp: 14, move: 4, range: [1, 1], armor: 1, speed: 7,
    intents: [{ name: 'Halberd Slash', damage: 7, hit: 95 }],
  },
  {
    id: 'ironward', name: 'Ironward', tier: 'regular',
    hp: 22, move: 3, range: [1, 1], armor: 3, speed: 4,
    intents: [{ name: 'Tower Slam', damage: 10, hit: 95, knockback: 1, shunt: 1 }],
  },
  {
    id: 'sexton', name: 'Crossbow-Sexton', tier: 'regular',
    hp: 14, move: 4, range: [2, 4], armor: 0, speed: 8,
    positionPreference: 'highGround',
    intents: [{ name: 'Snipe', damage: 8, hit: 85 }],
  },
  {
    id: 'pyre', name: 'Censer-Pyre', tier: 'regular',
    hp: 16, move: 3, range: [2, 3], armor: 1, speed: 6,
    intents: [{ name: 'Pyre Lob', damage: 7, hit: 100, lob: true, area: 'cross', status: 'burn' }],
  },
  {
    id: 'hound', name: 'Tick-Hound', tier: 'regular',
    hp: 12, move: 6, range: [1, 1], armor: 0, speed: 12,
    intents: [{ name: 'Spring Lunge', damage: 6, hit: 95, status: 'exposed', preference: 'unguardedBackline' }],
  },
  {
    id: 'acolyte', name: 'Chime-Acolyte', tier: 'regular',
    hp: 15, move: 4, range: [1, 3], armor: 0, speed: 9,
    intents: [
      { name: 'Mend Bell', target: 'lowestHpAlly', heal: 6 },
      { name: 'Hasten', target: 'ally', shunt: -2 },
    ],
  },
  {
    id: 'breaker', name: 'Bell-Breaker', tier: 'elite',
    hp: 26, move: 4, range: [1, 2], armor: 2, speed: 7, shuntResistance: 1,
    intents: [{ name: 'Sunder Toll', damage: 11, hit: 95, shunt: 1, jamsAdjacentBeats: true }],
  },
  {
    id: 'longbow', name: 'Longbow-Sexton', tier: 'regular',
    hp: 16, move: 3, range: [3, 6], armor: 0, speed: 7,
    positionPreference: 'highGround',
    intents: [{ name: 'Charged Shot', damage: 12, hit: 85, chargeBeats: 2 }],
  },
  {
    id: 'rustward', name: 'Rustward', tier: 'regular',
    hp: 22, move: 3, range: [1, 1], armor: 3, speed: 4, armorAfterCrash: 0,
    intents: [{ name: 'Rust Slam', damage: 9, hit: 95 }],
  },
  {
    id: 'twins', name: 'Twin Tick-Hounds', tier: 'regular',
    hp: 12, move: 6, range: [1, 1], armor: 0, speed: 12, bodiesPerToken: 2,
    intents: [{ name: 'Spring Lunge', damage: 6, hit: 95, status: 'exposed' }],
  },
  {
    id: 'scout', name: 'Canal Scout', tier: 'regular',
    hp: 15, move: 5, range: [1, 1], armor: 1, speed: 8,
    positionPreference: 'canal',
    intents: [{ name: 'Pike Jab', damage: 7, hit: 95 }],
  },
  {
    id: 'sapper', name: 'Fuse Sapper', tier: 'regular',
    hp: 17, move: 3, range: [2, 4], armor: 1, speed: 7,
    intents: [{ name: 'Fuse Toss', damage: 6, hit: 100, lob: true, area: 'cross', status: 'burn' }],
  },
  {
    id: 'lancer', name: 'Ratchet Lancer', tier: 'regular',
    hp: 18, move: 4, range: [1, 2], armor: 1, speed: 8,
    intents: [{ name: 'Ratchet Thrust', damage: 8, hit: 95, status: 'pinned' }],
  },
  {
    id: 'warden', name: 'Dial Warden', tier: 'elite',
    hp: 24, move: 3, range: [1, 1], armor: 3, speed: 5,
    intents: [{ name: 'Dial Hammer', damage: 9, hit: 95, knockback: 1, shunt: 1 }],
  },
  {
    id: 'cantor', name: 'Glass Cantor', tier: 'regular',
    hp: 16, move: 4, range: [1, 4], armor: 0, speed: 8,
    intents: [
      { name: 'Glass Hymn', damage: 6, hit: 100, status: 'exposed' },
      { name: 'Repair Hymn', target: 'lowestHpAlly', heal: 4 },
    ],
  },
  {
    id: 'clapper', name: 'Clapper Brute', tier: 'elite',
    hp: 26, move: 3, range: [1, 1], armor: 2, speed: 5,
    intents: [{ name: 'Clapper Drop', damage: 12, hit: 95, shunt: 1, knockback: 1 }],
  },
  {
    id: 'weaver', name: 'Wire Weaver', tier: 'regular',
    hp: 15, move: 4, range: [2, 4], armor: 0, speed: 9,
    intents: [{ name: 'Trip Wire', damage: 6, hit: 85, status: 'jammed' }],
  },
  {
    id: 'mourner', name: 'Ash Mourner', tier: 'regular',
    hp: 18, move: 3, range: [1, 3], armor: 1, speed: 6,
    intents: [{ name: 'Ash Wake', damage: 7, hit: 100, area: 'cross', status: 'burn' }],
  },
  {
    id: 'vesper', name: 'Arch-Horologer Vesper', tier: 'boss',
    hp: 48, move: 4, range: [1, 4], armor: 2, speed: 10,
    twinBeats: [2, 8], clockoutAnchor: { beat: 8, breaksWhenHitOrStaggered: 2 },
    intents: [
      { name: 'Toll Beam', beat: 2, damage: 9, hit: 100, area: 'line', range: [1, 4] },
      { name: 'Grand Rewind', beat: 8, summon: 'hound', allyShunt: -2, damage: 10, hit: 100, area: 'cross', shunt: 1 },
    ],
  },
];
