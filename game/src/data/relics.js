export const relicDraftSize = 3;

export const relics = [
  { id: 'brassEscapement', name: 'Brass Escapement', crashDamageBonus: 2 },
  { id: 'pendulumBoots', name: 'Pendulum Boots', moveBonus: 1, round: 1 },
  { id: 'chimeResonator', name: 'Chime Resonator', interceptDamageBonus: 2, interceptStatus: 'guarded' },
  { id: 'sunDialSight', name: 'Sun-Dial Sight', elevation: 2, hitBonus: 15 },
  { id: 'gildedMainspring', name: 'Gilded Mainspring', firstShuntPerRoundCooldownRefund: 1 },
  { id: 'ironCounterweight', name: 'Iron Counterweight', rangedDamageReduction: 1, knockbackImmune: true },
  { id: 'tickingTalisman', name: 'Ticking Talisman', clockoutHeal: 4 },
  { id: 'twinBellCrest', name: 'Twin-Bell Crest', adjacentAllyAtBeatStartDamageBonus: 2 },
  { id: 'bridgeSpurs', name: 'Bridge Spurs', moveBonus: 2, round: 1 },
  { id: 'crownSextant', name: 'Crown Sextant', elevation: 2, hitBonus: 10 },
  { id: 'fleetRatchet', name: 'Fleet Ratchet', moveBonus: 1, round: 2 },
  { id: 'canalLens', name: 'Canal Lens', elevation: 0, hitBonus: 15 },
];

export const statuses = [
  { id: 'staggered', name: 'Staggered', breaksIntent: true, nextAttackDamagePenalty: 3, incomingHitBonus: 10 },
  { id: 'guarded', name: 'Guarded', damageReduction: 3, turns: 1 },
  { id: 'pinned', name: 'Pinned', move: 0, turns: 1 },
  { id: 'burn', name: 'Burn', damageOnBeat: 3, rounds: 2 },
  { id: 'exposed', name: 'Exposed', incomingHitBonus: 10, armor: 0, rounds: 1 },
  { id: 'jammed', name: 'Jammed', nextBeatMovePenalty: 2 },
];
