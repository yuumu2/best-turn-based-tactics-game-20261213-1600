// Skills appear in hotkey order. An omitted cooldown is zero.
export const classes = [
  {
    id: 'vanguard', name: 'Vanguard', hero: 'Ser Corvin',
    hp: 28, move: 4, range: [1, 1], armor: 3, speed: 6,
    passive: { name: 'Bulwark', adjacentAllyArmor: 1 },
    variants: [{ name: 'Gatekeeper Strike', damage: 7, hit: 95, range: [1, 1], knockback: 1, cooldown: 2 }],
    skills: [
      { name: 'Pendulum Mace', damage: 9, hit: 95, range: [1, 1], shunt: 1 },
      { name: 'Bell-Shield Bash', damage: 8, hit: 95, range: [1, 1], shunt: 2, knockback: 1, cooldown: 2 },
      { name: 'Beat Anchor', target: 'emptyBeat', anchor: { intercept: true, invulnerable: true }, cooldown: 3 },
    ],
  },
  {
    id: 'halberdier', name: 'Halberdier', hero: 'Lyra Vane',
    hp: 22, move: 4, range: [1, 2], armor: 2, speed: 8,
    passive: { name: 'Sweep Edge', armorPierce: 1, atRange: 2 },
    variants: [{ name: 'Stave Sweep', damage: 6, hit: 90, range: [1, 2], area: 'arc', status: 'pinned', cooldown: 2 }],
    skills: [
      { name: 'Escapement Pike', damage: 9, hit: 95, range: [1, 2] },
      { name: 'Pendulum Cleave', damage: 10, hit: 90, range: [1, 2], area: 'arc', areaSize: 2, shunt: 2, cooldown: 2 },
      { name: 'Sundering Hook', damage: 8, hit: 95, range: [2, 2], pull: 1, status: 'exposed', cooldown: 3 },
    ],
  },
  {
    id: 'arbalest', name: 'Arbalest', hero: 'Toren Holt',
    hp: 18, move: 4, range: [2, 5], armor: 1, speed: 9,
    passive: { name: 'Perch Sight', elevation: 2, maxRangeBonus: 1 },
    variants: [{ name: 'Bodkin Shot', damage: 8, hit: 85, range: [2, 5], status: 'exposed', cooldown: 2 }],
    skills: [
      { name: 'Clockwork Bolt', damage: 9, hit: 85, range: [2, 5] },
      { name: 'Pinning Shunt', damage: 10, hit: 85, range: [2, 5], shunt: 2, status: 'pinned', cooldown: 2 },
      { name: 'Overwatch Snare', damage: 8, hit: 85, range: [1, 4], area: 'cone', trigger: 'firstEnemyMove', shunt: 1, cooldown: 3 },
    ],
  },
  {
    id: 'horologist', name: 'Horologist', hero: 'Mireille Oren',
    hp: 17, move: 4, range: [1, 4], armor: 0, speed: 10,
    passive: { name: 'Metronome', mapOpeningBeats: [1, 2] },
    variants: [
      { name: 'Mercy Chime', target: 'ally', range: [1, 3], heal: 5, cooldown: 2 },
    ],
    skills: [
      { name: 'Chronal Spark', damage: 7, hit: 100, range: [1, 4], shunt: 1 },
      { name: 'Rewind Gear', target: 'ally', range: [1, 4], shunt: -2, canSwapBeats: true, cooldown: 2 },
      { name: 'Chime Pulse', damage: 5, hit: 100, range: [1, 3], area: 'cross', shunt: 2, allyHeal: 6, cooldown: 3 },
    ],
  },
  {
    id: 'bombardier', name: 'Bombardier', hero: 'Bram Kettle',
    hp: 20, move: 3, range: [2, 4], armor: 2, speed: 5,
    passive: { name: 'Arc Shell', lob: true, ignoresCover: true },
    variants: [
      { name: 'Ember Canister', damage: 5, hit: 100, range: [2, 4], area: 'cross', status: 'burn', cooldown: 2 },
    ],
    skills: [
      { name: 'Brass Mortar', damage: 8, hit: 100, range: [2, 4], area: 'cross', splashDamage: 4 },
      { name: 'Concussion Bell', damage: 7, hit: 100, range: [2, 4], area: 'cross', shunt: 1, status: 'burn', cooldown: 2 },
      { name: 'Crater Charge', damage: 12, hit: 100, range: [2, 3], destroysPillar: true, detonatesBrazier: true, shunt: 2, cooldown: 3 },
    ],
  },
  {
    id: 'chronoblade', name: 'Chronoblade', hero: 'Sable Kestrel',
    hp: 19, move: 5, range: [1, 1], armor: 1, speed: 11,
    passive: { name: 'Slipstream', flankDamageBonus: 3 },
    variants: [{ name: 'Second Hand', damage: 7, hit: 95, range: [1, 3], teleport: 'behindTarget', status: 'exposed', cooldown: 3 }],
    skills: [
      { name: 'Twin Escapement', damage: 8, hit: 95, range: [1, 1], status: 'exposed' },
      { name: 'Step-Slip', damage: 7, hit: 95, range: [1, 3], teleport: 'behindTarget', shunt: 2, cooldown: 2 },
      { name: 'Midnight Sever', damage: 11, hit: 95, range: [1, 1], bonusAgainst: ['staggered', 'exposed'], bonusDamage: 4, shunt: 1, cooldown: 3 },
    ],
  },
  {
    id: 'bellwright', name: 'Bellwright', hero: 'Iona Flint',
    hp: 21, move: 3, range: [1, 3], armor: 2, speed: 7,
    passive: { name: 'Lap Weld', adjacentAllyArmor: 1 },
    skills: [
      { name: 'Tuning Fork', damage: 7, hit: 95, range: [1, 2], shunt: 1 },
      { name: 'Quench', target: 'ally', range: [1, 3], heal: 5, cooldown: 2 },
      { name: 'Casting Bell', damage: 7, hit: 100, range: [2, 3], area: 'cross', status: 'burn', cooldown: 3 },
    ],
    variants: [{ name: 'Bell Rivet', damage: 8, hit: 95, range: [1, 2], status: 'exposed', cooldown: 2 }],
  },
  {
    id: 'wayfinder', name: 'Wayfinder', hero: 'Neris Reed',
    hp: 16, move: 5, range: [2, 4], armor: 1, speed: 9,
    passive: { name: 'High Bearings', elevation: 2, maxRangeBonus: 1 },
    skills: [
      { name: 'Reed Dart', damage: 7, hit: 85, range: [2, 4] },
      { name: 'Tide Marker', damage: 8, hit: 85, range: [2, 4], shunt: 2, status: 'pinned', cooldown: 2 },
      { name: 'Trail Lantern', damage: 5, hit: 100, range: [1, 3], area: 'cross', status: 'exposed', cooldown: 3 },
    ],
    variants: [{ name: 'Wake Dart', damage: 6, hit: 85, range: [2, 5], shunt: 1, cooldown: 2 }],
  },
];
