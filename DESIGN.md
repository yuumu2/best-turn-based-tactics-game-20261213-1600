# DESIGN (LOCKED v2) — BELLSTRIKE

Locked 2026-12-13 after the hybrid round: DESIGN_MEI.md (BREAKWATER) + DESIGN_AGY.md (BELLSTRIKE) -> synthesis v1 -> DESIGN_AGY_CRITIQUE.md -> this v2. Mei's responses to the critique are marked [R#]. Where the critique and the manager's "full scale from line one" instruction conflict, the resolution is: the census below IS the final size from line one (no v1, no mid-flight scale-up); its size is set by what the sheets can show and the engine can honestly implement.

## Twist (one sentence)
"Units fight on both the 12x8 tile grid and the visible 12-Beat Turn Track: attacks SHUNT enemies rightward along the initiative rail, and colliding turn tokens trigger Timeline Crashes (+6 true damage and a broken telegraph) or Ally Intercepts (+5 free counter-strikes) — turn order itself is a physical collision board."

## Census (final, from line one) [R1]
- 6 hero classes, 18 active skills + 6 passives (footer prints 24 ABILITIES), deploy 4 of 6.
- 11 enemy archetypes + the twin-Beat boss Vesper (footer: 11 ENEMIES + TWIN-BEAT BOSS).
- 9 campaign maps [R1 partial dissent: maps are declarative data in maps.js — cheap once the engine exists, and the count is real scope on the briefing sheet. Maps 7-8 kept as data variants (canal-heavy, chasm-heavy); Map 9's 13th Beat is CUT (it breaks Clockout); Map 9 = The Thirteenth Bell as a name only, a double-boss-free finale: Vesper with two Bell-Breaker escorts on the clock-face arena.]
- 8 relics, 6 statuses, 7 terrain types.
- Census footer (runtime counts, every frame): "BELLSTRIKE | 6 CLASSES - 24 ABILITIES - 11 ENEMIES + TWIN-BEAT BOSS - 9 MAPS - 8 RELICS | <map & phase> | <squad & enemy counts> | <hotkeys>".
- Warden is cut as a class; its Beat Anchor is folded into Vanguard, replacing Aegis Toll: "Beat Anchor (CD 3): place an Anchor token on an empty Beat; it counts as an allied token for Intercepts and is never damaged." Ringer is cut (redundant AoE shunts). 4th skills are cut ([1-3] hotkeys stand).

## Core rules (locked)
- Round start slotting: TEAM-ALTERNATING SPD INTERLEAVE [R2] — sort each team by SPD descending, then alternate teams starting with the faster team's first unit; this yields legal staged Beats and natural Round-1 Intercepts. sheets.js must produce every staged Beat through engine/timeline.js — no manual Beat overrides; staging SPD values are chosen so the engine legally yields the pinned frames.
- SHUNT +N arcs directly to the landing Beat D = current + N, ignoring intermediate Beats [R3a]. Empty D: slide. Enemy at D: Timeline Crash — both take +6 true damage, the occupant is Staggered (intent cancelled, next strike -3 DMG) and bumps +1 (chains up to 3). Ally at D: Ally Intercept — that ally deals +5 true damage to the shunted enemy, which bounces +1. D > 12: Clockout — +6 true damage, forfeits the rest of the round. SHUNT -N (Rewind) pulls allies earlier / manufactures Intercepts.
- Lethal order [R3b]: if Direct damage kills the target, SHUNT is cancelled (no corpse-shunts). If the Crash impact kills the shunted unit, the occupant still bumps +1 before the corpse leaves the Track.
- Simultaneous AoE SHUNT resolves leftmost-Beat-first [R3c].
- Twin Tick-Hounds [R3d]: two bodies share one Beat token; shunting either body shunts the shared token; a Crash damages and staggers both bodies.
- Combat math (flat integers): HIT in [35%,100%] = base 95 melee / 85 ranged / 100 arcane, +10 high ground, -10 low ground, -10 half cover, +10 flank, +10 vs Staggered, +10 vs Exposed [R3e restored]. Damage = max(1, Base + 3 high + 3 flank - Armor - 2 cover) + Crash 6 / Intercept 5 / Clockout 6 true. Exposed sets ARM = 0 [R3e].
- Anchored (BREAKWATER restoration) [R6]: Bell-Breaker resists SHUNT by -1 unless Exposed or Flanked. Vesper's B8 token is Anchored (immune to Clockout) until his B2 token is hit or staggered that round; shunting B2 into his own B8 triggers a SELF-CRASH (+10 true).
- Two-way pressure (BREAKWATER restoration) [R6]: Ironward's Tower Slam (present from Map 1) telegraphs SHUNT +1; an enemy shunt that pushes an ally past B12 Clockouts the ally (forfeits the round, no bonus damage on allies). Enemy shunts into allied tokens apply Jammed (-2 MV) instead of damage.
- Terrain: H0 canal (2 MV entry, -10% firing up), H1 flagstone, H2 terrace (+10% HIT / +3 DMG vs lower), stone pillars (impassable, half cover), gear chasms (impassable; knock-in +8 fall damage, returns to edge), chime-pads (+1 SHUNT on attacks made from the tile), resonance braziers (1 HP prop; explodes in a cross: 6 DMG + SHUNT +1).
- Grid knockback (KB) exists only where a skill says so (Vanguard's Bell-Shield Bash KB 1; Ironward's Tower Slam KB 1).
- Statuses: Staggered, Guarded, Pinned, Burn, Exposed, Jammed (definitions per DESIGN_AGY.md 3.4).

## Classes (6) — stats and skills per DESIGN_AGY.md 3.1, with Vanguard's [3] replaced by Beat Anchor (above).
Vanguard (Ser Corvin), Halberdier (Lyra Vane), Arbalest (Toren Holt), Horologist (Mireille Oren), Bombardier (Bram Kettle), Chronoblade (Sable Kestrel). Deploy 4 of 6.

## Enemies (11 + boss)
AGY's 8 (Bell-Militia, Ironward [with SHUNT +1 slam], Crossbow-Sexton, Censer-Pyre, Tick-Hound, Chime-Acolyte, Bell-Breaker [Anchored -1], Arch-Horologer Vesper [twin-Beat B2 & B8, Anchored B8]) + Longbow-Sexton (2-Beat charge shot) + Rustward (Armor cracks to 0 after its first Crash) + Twin Tick-Hounds (shared Beat). Per-archetype stats and intents per DESIGN_AGY.md 3.2 plus the three additions in the same format.

## Maps (9)
AGY's 6 (Sunken Courtyard; Pendulum Viaduct; Foundry Bell-Steps; Clockwork Cloister; Astral Spire Ramparts; The Twelfth Belfry) + 7 Drowned Arcade (canal-heavy), 8 Gearworks Descent (chasm-heavy), 9 The Thirteenth Bell (clock-face arena, Vesper + 2 Bell-Breakers). Par/Cap per map in maps.js; Map 3: Par 5, Cap 9.

## Scoring and medals [R4]
- Score: Enemies Defeated x60; Crashes & Intercepts x50; Enemy Intents Broken x40; Rounds Spared = (Par - Rounds Used + 4) x60 [Par-relative, keeps the pinned sheet-4 total]; Surviving Squad x75; minus GROSS Damage Taken x5 (gross, before healing — stated on the sheet).
- Medals are per-map normalised: thresholds = fractions of the map's par score (Bronze 55%, Silver 70%, Gold 82%, Platinum 90%, Chrono-S 100% of par score). Map 3's par score is 1,450, so the pinned chase line stands (PLATINUM at 1,305; CHRONO-S at 1,450; +145 to go).
- Combat ledger partitions ALL damage by source: Direct / Crash / Intercept / Clockout / Burn / Fall / Brazier. Reconciliation identity: Total Dealt = Enemy Base HP + Enemy Healed + Overkill. Squad line: Max HP - Damage Taken (gross) + Healed = Current HP.
- Staged Map 3 held relics are pinned: Pendulum Boots + Iron Counterweight (neither touches HIT% or Crash damage).

## Sheets (1280x720, PNG <= 256 KiB [R7], census footer on every frame)
Layout: the 12-Beat Turn Track is a dedicated 96px COLLISION RAIL at the top [R5] (grid tiles 66px, board 792x528 — still dominant); right inspector rail; forecast strip; census footer.
1. 1-battle.png — Map 3 Foundry Bell-Steps, Round 2: Arbalest (H2 terrace) aims Pinning Shunt at Censer-Pyre; the rail stages "B5 --SHUNT +2--> B7 CRASH +6" with kinetic motion streaks on the B5 token and a starburst at B7; NO horizontal grid tether — instead two vertical brass drop-lines fall from the B5 and B7 medallions onto the two grid units. Forecast strip reads: "SHUNT B5->B7 | 95% HIT | 10 BASE + 3 HIGH - 1 ARM + 6 CRASH = [18 DMG - KILL] (16 HP) | B7 ACOLYTE -6 - SURVIVES 9 HP - MEND BROKEN | THREAT: NONE - PYRE BROKEN", with "18 DMG - KILL" as the oversized hero numeral at the strip's right end. All staged Beats engine-legal under the interleave rule.
2. 2-move.png — Map 1, Round 1: Arbalest active on the H2 bridge; move diamond, range ring, UNION danger-range overlay (toggleable, shown ON) [R6], enemy telegraphs, Beat chips, upcoming intents in the rail, 3 skill cards + passive.
3. 3-briefing.png — live Map 1 board; 2x3 roster grid (6 classes, 4 DEPLOYED); campaign shown as 9 compact numbered nodes with the current map named in full on the contract card (no full-name pills) [R1]; twist legend strip (SHUNT -> CRASH / INTERCEPT / CLOCKOUT).
4. 4-victory.png — Map 3 cleared debrief over the dimmed board: header "VICTORY - MAP 3/9: FOUNDRY BELL-STEPS CLEARED (ROUND 4 / PAR 5)", PLATINUM 1,305 PTS; chase line "NEXT TIER: CHRONO-S at 1,450 pts - +145 to go"; combat ledger (Direct 51 + Crash 36 + Intercept 15 + Brazier 6 = 108 dealt = 101 enemy HP + 0 healed + 7 overkill; squad 85 - 15 gross + 6 healed = 76/85); score table (360 + 300 + 120 + 300 + 300 - 75 = 1,305); relic draft 1-of-3 (Brass Escapement / Chime Resonator / Gilded Mainspring); continue + replay.

## File plan (one job per file, <300 lines each)
index.html, styles.css; src/config.js; src/data/classes.js, src/data/enemies.js, src/data/maps.js, src/data/relics.js; src/engine/grid.js, src/engine/timeline.js, src/engine/combat.js, src/engine/ai.js, src/engine/state.js; src/render/sprites.js, src/render/board.js, src/render/hud.js, src/render/debrief.js; src/input.js, src/audio.js, src/sheets.js, src/main.js; shots.json, README.md, main.ts (kit entrypoint — must carry at least one genuinely new agent-written line).

## Build assertions (run before captures are accepted)
- engine/timeline.js reproduces the staged Beats for sheets 1-2 from the staged SPD tables (interleave rule).
- The sheet-1 forecast string equals the pinned text (modulo the hero-numeral styling).
- The sheet-4 ledger identities hold exactly (108 = 101 + 0 + 7; 76 = 85 - 15 + 6; 1,305 total; chase gap 145).
