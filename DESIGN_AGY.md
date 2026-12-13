# BELLSTRIKE — Independent Game Design Draft

> **TWIST:** Units fight on both the `12×8` tile grid and the visible **12-Beat Turn Track**, where attacks **SHUNT** enemies rightward along the initiative rail so colliding turn tokens trigger **Timeline Crashes** (`+6` true damage + breaking their telegraphed attack) or **Ally Intercepts** (`+5` free counter-strikes), turning turn order itself into a physical collision board.

---

## 1. Pitch, Platform & Visual Direction

- **Title:** **BELLSTRIKE** *(Subtitle: Strike the Grid. Shunt the Clock.)*
- **Format:** Static HTML5 Canvas (`1280×720`, 60 fps, zero build step, ES Modules, mouse + full keyboard support, Web Audio synth).
- **Aesthetic (Compression-First):** Sunlit horological citadel—architectural slate-stone terraces, warm ivory high ground, recessed cobalt canals, inlaid brass Beat conduits, crisp cel-shaded silhouettes (`Cobalt & Ivory` Bellguard squad vs. `Crimson & Charcoal-Iron` Bell-Cult automatons), and molten-gold `SHUNT / CRASH` lightning arcs.
- **Why this style wins screenshots:** High figure-ground contrast, flat architectural planes (no noisy Perlin textures), crisp `1px` vector edges, and a restrained 12-color palette keep every `1280×720` PNG sheet razor-sharp and well under the `256 KiB` cap (`~110–175 KiB` target per sheet).

---

## 2. Core Rules & Deterministic Combat Arithmetic

### 2.1 The 12-Beat Turn Track & `SHUNT` Physics
- Every Round runs strictly left-to-right across **12 numbered Beats (`B1`–`B12`)** displayed across the top of the screen (`y: 0..52`).
- At Round Start, all living units are slotted onto `B1..B11` in descending `SPD` order (ties break Player-first, then West-to-East column). Every enemy immediately telegraphs its **Intent** (target tile(s), damage, and effect) both on the grid (hatched crimson overlay) and beneath its Beat medallion.
- Every unit on the grid wears a miniature **`B1`–`B12` chip** on its base linking grid position directly to its Beat medallion.
- When an attack applies **`SHUNT +N`**, the target's token slides `N` slots rightward (`D = currentBeat + N`):
  1. **Empty Beat (`D <= 12`):** Target slides cleanly to `D`, delaying its turn if it has not acted yet.
  2. **Timeline Crash (`D` occupied by an Enemy):** Both colliding enemies take **`+6` true damage** (ignores Armor/Cover). The occupant becomes **Staggered** (immediately cancels its telegraphed Intent and applies `-3 DMG` to its next strike) and is bumped `+1` Beat right—triggering **Chain-Crashes** (up to `3` links per action) if the next Beat is also occupied.
  3. **Ally Intercept (`D` occupied by an Ally):** That waiting ally executes an automatic **`+5` true damage** counter-strike (zero damage to the ally), and the shunted enemy bounces `+1` Beat right (which can still chain into a Crash or Clockout).
  4. **Clockout (`D > 12`):** The shunted enemy falls off the end of the Round, taking **`+6` true damage**, forfeiting any remaining turn this Round (marked `ACTED`), and clamping to the rightmost open Beat.
  5. **Rewind (`SHUNT −N`, Horologist support):** Pulls an ally leftward into an earlier open Beat (or swaps two allied Beats) to accelerate slow heavies or park an ally directly in the path of an incoming enemy Shunt to manufacture an **Ally Intercept**.
  6. **Enemy Shunt (Elite threat):** Only the **Bell-Breaker** and **Arch-Horologer Vesper** can telegraph `+1 SHUNT` against allies; shoving an ally into another ally's Beat applies **Jammed** (`−2 MV` on next Beat) rather than friendly damage.

### 2.2 Transparent Hit & Damage Arithmetic
Every combat modifier is a flat integer or `5%` increment—zero hidden multipliers, zero rounding drift:
- **Hit Chance (`[35%, 100%]`):**
  - Base Accuracy: `95%` Melee · `85%` Ranged · `100%` Arcane / Lob AoE
  - Elevation: `+10%` High Ground (`attacker H > target H`) · `−10%` Low Ground (`attacker H < target H`)
  - Positioning: `−10%` Half Cover (pillar edge between attacker & target) · `+10%` Flank (melee with an ally adjacent on opposite/side tile) or target `Exposed`/`Staggered`
- **Damage Formula:**
  - `Direct = max(1, BaseDMG + HighGround(+3) + Flank(+3) − Armor(0..3) − Cover(2))`
  - `Total  = Direct + Crash(+6) + Intercept(+5) + Clockout(+6)` *(true damage added on top)*

---

## 3. Full-Scale Content Census (Built Big From Line One)

All counts below are exact, data-driven (`src/data/*.js`), and audited live in the Census Footer on every frame.

| Category | Exact Count | Summary |
|---|---:|---|
| **Playable Hero Classes** | **6** | Deploy 4 of 6 per battle from the Bellguard Roster |
| **Active Unit Skills** | **18** | 3 distinct hotkeys (`1/2/3`) per class + **6** Class Passives (`24` total abilities) |
| **Enemy Archetypes** | **8** | 6 regular classes + 1 Elite (`Bell-Breaker`) + 1 Twin-Beat Final Boss (`Vesper`) |
| **Campaign Maps** | **6** | Hand-crafted `12×8` tactical arenas with distinct elevation & gimmick layouts |
| **Terrain & Prop Types** | **7** | 3 elevations (`H0/H1/H2`), Half-Cover Pillars, Chasms, Chime-Pads, Braziers |
| **Status Effects** | **6** | `Staggered`, `Guarded`, `Pinned`, `Burn`, `Exposed`, `Jammed` |
| **Horological Relics** | **8** | Post-victory 1-of-3 draft passives carried across the 6-map campaign |
| **Scoring Medal Tiers** | **5** | `Bronze`, `Silver`, `Gold`, `Platinum`, `Chrono-S` with reconciling ledger |
| **Procedural Audio Cues** | **10** | Web Audio brass chimes, Crash bell-clang, Intercept ping, clockout gong |

### 3.1 Playable Hero Classes (`6`) & Skills (`18` Active + `6` Passives)

| # | Class (Named Hero) | HP | MV | RNG | ARM | SPD | Passive | `[1]` Basic · `[2]` Shunt Signature (CD) · `[3]` Tactical Utility (CD) |
|---|---|---:|---:|---:|---:|---:|---|---|
| 1 | **Vanguard** *(Ser Corvin)* | 28 | 4 | 1 | 3 | 6 | **Bulwark:** Adjacent allies gain `+1 ARM`. | **1. Pendulum Mace** (`9 DMG, 95%, RNG 1, SHUNT +1`) · **2. Bell-Shield Bash** (`8 DMG, 95%, RNG 1, SHUNT +2, KB 1, CD 2`) · **3. Aegis Toll** (`Self + adj allies Guarded −3 DMG, CD 3`) |
| 2 | **Halberdier** *(Lyra Vane)* | 22 | 4 | 1–2 | 2 | 8 | **Sweep Edge:** Ignores `1` Armor on `RNG 2` thrusts. | **1. Escapement Pike** (`9 DMG, 95%, RNG 1–2`) · **2. Pendulum Cleave** (`10 DMG, 90%, 2-tile arc, SHUNT +2, CD 2`) · **3. Sundering Hook** (`8 DMG, 95%, RNG 2, Pulls target 1 tile + Exposed, CD 3`) |
| 3 | **Arbalest** *(Toren Holt)* | 18 | 4 | 2–5 | 1 | 9 | **Perch Sight:** `+1 Max RNG` while on `H2` High Ground. | **1. Clockwork Bolt** (`9 DMG, 85%, RNG 2–5`) · **2. Pinning Shunt** (`10 DMG, 85%, RNG 2–5, SHUNT +2, Pinned, CD 2`) · **3. Overwatch Snare** (`Arms 4-tile cone; 8 DMG + SHUNT +1 on first enemy move, CD 3`) |
| 4 | **Horologist** *(Mireille Oren)* | 17 | 4 | 1–4 | 0 | 10 | **Metronome:** Starts every map at Beat `B1` or `B2`. | **1. Chronal Spark** (`7 DMG, 100%, RNG 1–4, SHUNT +1`) · **2. Rewind Gear** (`Ally RNG 1–4: SHUNT −2 Beats or Swap Beats, CD 2`) · **3. Chime Pulse** (`5 DMG, 100%, 5-tile cross at RNG 1–3, SHUNT +2 all enemies + Heals allies 6 HP, CD 3`) |
| 5 | **Bombardier** *(Bram Kettle)* | 20 | 3 | 2–4 | 2 | 5 | **Arc Shell:** Attacks lob over Pillars and ignore Half Cover. | **1. Brass Mortar** (`8 DMG, 100%, RNG 2–4 lob, +` splash `4 DMG` adj) · **2. Concussion Bell** (`7 DMG, 100%, 5-tile cross, SHUNT +1 + Burn, CD 2`) · **3. Crater Charge** (`12 DMG, 100%, single tile RNG 2–3, destroys Pillar or detonates Brazier, SHUNT +2, CD 3`) |
| 6 | **Chronoblade** *(Sable Kestrel)* | 19 | 5 | 1 | 1 | 11 | **Slipstream:** `+3` extra Flank DMG (total `+6` Flank). | **1. Twin Escapement** (`8 DMG, 95%, RNG 1, applies Exposed`) · **2. Step-Slip** (`Teleport behind enemy RNG 1–3, 7 DMG, SHUNT +2, CD 2`) · **3. Midnight Sever** (`11 DMG, 95%, RNG 1, +4 DMG vs Staggered/Exposed, SHUNT +1, CD 3`) |

### 3.2 Enemy Archetypes (`8`)

| # | Enemy Name | Tier | HP | MV | RNG | ARM | SPD | Telegraphed Intent & Tactical Role |
|---|---|---|---:|---:|---:|---:|---:|---|
| 1 | **Bell-Militia** | Regular | 14 | 4 | 1 | 1 | 7 | `Halberd Slash` (`7 DMG` melee). Fodder blocker; cheap Crash ammunition. |
| 2 | **Ironward** | Regular | 22 | 3 | 1 | 3 | 4 | `Tower Slam` (`10 DMG + 1 tile KB`). Slow late Beat (`B6–B9`); high Armor makes Crash true damage vital. |
| 3 | **Crossbow-Sexton** | Regular | 14 | 4 | 2–4 | 0 | 8 | `Snipe` (`8 DMG` ranged). Seeks `H2` terraces; fragile once shunted into a Crash. |
| 4 | **Censer-Pyre** | Regular | 16 | 3 | 2–3 | 1 | 6 | `Pyre Lob` (`7 DMG + Burn` in `+` cross). Forces movement or Beat-Crash cancellation. |
| 5 | **Tick-Hound** | Regular | 12 | 6 | 1 | 0 | 12 | `Spring Lunge` (`6 DMG + Exposed`). Occupies `B1/B2`; punishes unguarded backliners. |
| 6 | **Chime-Acolyte** | Regular | 15 | 4 | 1–3 | 0 | 9 | `Mend Bell` (`Heals lowest ally +6 HP`) or `Hasten` (`Pulls ally −2 Beats`). Priority Crash target. |
| 7 | **Bell-Breaker** | Elite | 26 | 4 | 1–2 | 2 | 7 | `Sunder Toll` (`11 DMG + Enemy SHUNT +1`, can **Jam** adjacent allied Beats). |
| 8 | **Arch-Horologer Vesper** | Boss | 48 | 4 | 1–4 | 2 | 10 | **Twin-Beat Sovereign:** Occupies **TWO Beats (`B2` & `B8`)** each Round! Casts `Toll Beam` (`9 DMG` 4-tile line) on `B2` and `Grand Rewind` (`Summons/Hastens` or `10 DMG` pulse + `SHUNT +1`) on `B8`. Shunting his `B2` token into his own `B8` token triggers a **SELF-CRASH (`+10` true DMG)**! |

### 3.3 Campaign Maps (`6` Hand-Crafted `12×8` Arenas)

| Map | Name | Elevation & Key Features | Hostile Roster (Count / Total HP) | Par / Cap | Objective |
|---:|---|---|---|---|---|
| 1 | **Sunken Courtyard** | Central `H2` stone bridge over twin `H0` canals; `4` Cover Pillars; `1` center Chime-Pad | **5** (`78 HP`): 2 Militia, 1 Ironward, 2 Sextons | 4 / 8 | Defeat all 5 hostiles |
| 2 | **Pendulum Viaduct** | Twin narrow `H2` catwalks over central Chasm; `2` Pillars; `1` Chime-Pad | **6** (`92 HP`): 2 Militia, 1 Ironward, 1 Sexton, 1 Pyre, 1 Hound | 5 / 9 | Defeat all 6 hostiles |
| 3 | **Foundry Bell-Steps** | Stepped `H0→H1→H2` foundry terraces; `4` Pillars; `3` Resonance Braziers (`6 DMG + 1 SHUNT` cross) | **6** (`101 HP`): 2 Ironwards, 1 Sexton, 1 Pyre, 1 Acolyte, 1 Hound | 5 / 9 | Defeat all 6 hostiles |
| 4 | **Clockwork Cloister** | Symmetrical colonnade (`8` Cover Pillars), raised `H2` East dais, flank alleys | **7** (`119 HP`): 2 Militia, 1 Ironward, 2 Sextons, 1 Acolyte, 1 Bell-Breaker | 6 / 10 | Slay Bell-Breaker & garrison |
| 5 | **Astral Spire Ramparts** | Concentric 3-tier fortress (`H0` moat, `H1` outer ring, `H2` inner keep); `2` Chime-Pads; `2` Braziers | **7** (`129 HP`): 2 Ironwards, 2 Pyres, 1 Hound, 1 Acolyte, 1 Bell-Breaker | 6 / 10 | Defeat all 7 hostiles |
| 6 | **The Twelfth Belfry** | Grand octagonal clock-face arena (`H2` outer gallery, `H1` dial, `H0` gear pits, `4` Braziers) | **6** (`137 HP`, 7 Beat tokens): **Arch-Horologer Vesper** (`B2`&`B8`), 2 Ironwards, 1 Sexton, 1 Pyre, 1 Acolyte | 7 / 12 | Slay Vesper & clear the Belfry |

### 3.4 Terrain (`7`), Statuses (`6`), Relics (`8`), Medal Tiers (`5`) & Audio (`10`)
- **Terrain (`7`):** `Flagstone (H1)`, `Rampart Terrace (H2: +10% HIT / +3 DMG vs lower)`, `Sunken Canal (H0: 2 MV entry, −10% firing up)`, `Stone Pillar (Impassable, adj Half Cover −10% HIT / −2 DMG)`, `Gear Chasm (Impassable, ranged passes; knock-in deals +8 Fall DMG & returns to edge)`, `Chime-Pad (+1 SHUNT on attacks from tile)`, `Resonance Brazier (1 HP prop; explodes in 5-tile cross for 6 DMG + SHUNT +1)`.
- **Statuses (`6`):** `Staggered` (Intent broken, next atk −3 DMG), `Guarded` (−3 incoming DMG, 1 turn), `Pinned` (`MV = 0`, 1 turn), `Burn` (`3 DMG` on unit's Beat, 2 rounds), `Exposed` (`+10%` incoming HIT, `ARM = 0`, 1 round), `Jammed` (`−2 MV` next Beat).
- **Relics (`8`, pick 1 of 3 after each clear):** `Brass Escapement` (Crashes `+2 DMG`), `Pendulum Boots` (`+1 MV` Round 1), `Chime Resonator` (Intercepts `+2 DMG` & grant `Guarded`), `Sun-Dial Sight` (`H2` gives `+15% HIT`), `Gilded Mainspring` (1st Shunt/rd refunds `1 CD`), `Iron Counterweight` (`−1` ranged DMG taken, KB immune), `Ticking Talisman` (Clockout heals attacker `4 HP`), `Twin-Bell Crest` (`+2 DMG` when starting Beat adjacent to an ally).
- **Medal Tiers (`5`):** `BRONZE — Apprentice` (`< 800`), `SILVER — Watchman` (`800–1,049`), `GOLD — Bellguard` (`1,050–1,249`), `PLATINUM — Grand Horologist` (`1,250–1,449`), `CHRONO-S — Master of the Twelfth` (`1,450+`).
- **Audio (`10` Web Audio cues):** Tile step tick, Beat chime (12 pentatonic pitches), Melee/Crossbow impact, Crash bronze bell-clang, Intercept crisp chime, Clockout deep gong, Brazier shatter, Shield guard clink, Intent break crack, Victory brass triad.

---

## 4. Canvas Layout & The Four Screenshot Sheets (`1280×720`, each `<= 256 KiB`)

### 4.1 Exact Pixel Layout Grammar (Shared Across Battle Frames)
```
┌────────────────────────────────────────────────────────────────────────────┐ y=0
│ TOP 12-BEAT TURN TRACK  [BELLSTRIKE]  [B1][B2]...[B12]  [RD 2 · MAP 3/6]   │ 52px (y:0..52)
├─────────────────────────────────────────────────────┬──────────────────────┤ y=54
│                                                     │                      │
│  DOMINANT 12×8 TACTICAL BOARD                       │ RIGHT INSPECTOR RAIL │
│  864×576 grid (72×72 tiles) + 4px brass bezel       │ 352×628 px           │
│  x: 20..892, y: 54..638  (68.1% width, 81.1% height)│ x: 908..1260         │
│  Zero HUD overlap on any of the 96 tiles!           │ y: 54..682           │
├─────────────────────────────────────────────────────┤                      │ y=642
│ FORECAST / PLAN ARITHMETIC STRIP  (872×40, y:642..682)                     │ 40px
├────────────────────────────────────────────────────────────────────────────┤ y=688
│ CENSUS FOOTER  (1280×32, y:688..720) — Present on ALL FOUR SHEETS          │ 32px
└────────────────────────────────────────────────────────────────────────────┘ y=720
```
- **Persistent Census Footer Grammar (`y: 688..720`):**
  - Always reads runtime counts from `src/data/*.js` + live battle telemetry:
  - `BELLSTRIKE  |  6 CLASSES · 18 SKILLS · 8 ENEMIES · 6 MAPS · 8 RELICS  |  <MAP & PHASE>  |  <SQUAD & ENEMY COUNTS>  |  <HOTKEYS>`

### 4.2 Sheet 1 — Title, Roster & Live Map Briefing (`?sheet=1`)
- **What it proves:** Immediate visual polish, dominant legible grid even on frame 1, full campaign/class scope, clear opposing armies and win condition.
- **Top Bar (`y: 0..52`):** Engraved **`BELLSTRIKE`** crest, one-line tagline `SHUNT THE CLOCK · BREAK THE LINE`, and 6-map campaign progression pills (`[1 Sunken Courtyard ●]` through `[6 Twelfth Belfry]`).
- **Dominant Live Board (`x: 20..892, y: 54..638`):** Live **Map 1 (*Sunken Courtyard*)** rendered in full daylight slate/ivory clarity—central `H2` stone bridge, twin `H0` canals, `4` stone cover pillars, center brass `Chime-Pad`. `4` Cobalt Blue Bellguard heroes stand on illuminated West deployment tiles (`Vanguard`, `Halberdier`, `Arbalest`, `Horologist`); `5` Crimson Iron enemies hold the East courtyard (`2 Militia`, `1 Ironward`, `2 Sextons`) with their starting Beat chips (`B2, B4, B6, B7, B9`).
- **Forecast/Plan Strip (`y: 642..682`):** Crisp 3-icon twist legend: `SHUNT +N  →  ENEMY SLOT: CRASH (+6 & BREAK)  |  ALLY SLOT: INTERCEPT (+5)  |  PAST B12: CLOCKOUT (+6)`.
- **Right Briefing Rail (`x: 908..1260`):**
  - **6-Class Bellguard Roster Grid** (`2×3` portrait tiles: all 6 classes visible, 4 checked `DEPLOYED`).
  - **Map 1 Contract Card:** `Defeat 5 Hostiles · Total 78 HP · Par 4 Rounds · Cap 8`.
  - Brass CTA button: **`[ DEPLOY SQUAD — ENTER ]`**.
- **Census Footer (`y: 688..720`):**
  `BELLSTRIKE  |  6 CLASSES · 18 SKILLS · 8 ENEMIES · 6 MAPS · 8 RELICS  |  BRIEFING · MAP 1/6: SUNKEN COURTYARD  |  SQUAD 4/6 DEPLOYED · 5 HOSTILES  |  [CLICK] SWAP HERO [ENTER] DEPLOY`

### 4.3 Sheet 2 — Movement, Attack Ranges, Elevation & Turn Order (`?sheet=2`)
- **What it proves:** Crisp square-grid reachability (`MV`), attack range overlay (`RNG`), elevation & cover readability, enemy threat telegraphs, and active 12-Beat Turn Order.
- **Staged Scenario:** **Map 1 (*Sunken Courtyard*)**, Round 1, Beat `B3` (**Arbalest Toren Holt** active on `C4`, `H2` bridge).
- **Top 12-Beat Turn Track (`y: 0..52`):** `B1` Horologist (`✓`), `B2` Crossbow-Sexton A (`✓`), **`B3` Arbalest (ACTIVE GOLD HALO)**, `B4` Militia A (`⚔ 7`), `B5` Halberdier (Ally), `B6` Ironward (`⚔ 10+KB`), `B7` Militia B (`⚔ 7`), `B8` Vanguard (Ally), `B9` Crossbow-Sexton B (`◎ 8`), `B10–B12` Empty open Beats.
- **Dominant Live Board (`x: 20..892, y: 54..638`):**
  - **Cobalt Blue Move Diamond (`MV 4`)** highlights all 21 reachable tiles (visibly curving around pillars and showing `2 MV` cost on `H0` canals).
  - **Soft Amber Range Outline (`RNG 2–6` via `Perch Sight` on `H2`)** rings reachable shot tiles cleanly beyond the move boundary.
  - **Hatched Crimson Enemy Threat Zones** mark `Ironward (B6)`'s slam square and `Sexton B (B9)`'s sightline.
  - Subtle `H0 / H1 / H2` elevation corner glyphs, Half-Cover shield pips on pillar edges, HP bars, and matching `B1–B9` base chips on every unit.
- **Plan Strip (`y: 642..682`):** `ACTIVE: ARBALEST (B3 · H2 HIGH)  |  MV 4 (21 TILES)  ·  RNG 2–6 (+1 PERCH)  |  SELECT SKILL [1–3] OR CLICK TILE TO MOVE`.
- **Right Inspector Rail (`x: 908..1260`):**
  - Hero Card (`TOREN HOLT · ARBALEST`, `HP 18/18`, `MV 4`, `RNG 2–6`, `ARM 1`, `SPD 9`, `H2 HIGH: +10% HIT / +3 DMG`).
  - All `3` Skill cards (`[1] Clockwork Bolt`, `[2] Pinning Shunt`, `[3] Overwatch Snare`) + Passive (`Perch Sight`).
  - Compact **Upcoming Enemy Intents** list (`B4 Militia 7`, `B6 Ironward 10+KB`, `B7 Militia 7`, `B9 Sexton 8`).
- **Census Footer (`y: 688..720`):**
  `BELLSTRIKE  |  6 CLASSES · 18 SKILLS · 8 ENEMIES · 6 MAPS · 8 RELICS  |  MAP 1/6: SUNKEN COURTYARD  |  ROUND 1 · BEAT 3/12  |  ALLIES 4/4 · ENEMIES 5/5  |  [1–3] SKILL [Z] UNDO [T] THREAT [SPACE] WAIT`

### 4.4 Sheet 3 — Active Battle & `SHUNT` Forecast Arithmetic Frame (`?sheet=3`)
- **What it proves:** The game's signature **SHUNT Timeline Crash** in action, multi-map biome & enemy diversity (**Map 3: Foundry Bell-Steps**), and the exact **one-line Forecast Arithmetic Bar**.
- **Staged Scenario:** **Map 3 (*Foundry Bell-Steps*)**, Round 2, Beat `B4` (`5/6` hostiles remaining; `Tick-Hound` felled in Round 1). **Arbalest** (`D3`, `H2` terrace) aims **`[2] Pinning Shunt`** (`Base 10, Acc 85%, SHUNT +2`) at **Censer-Pyre** (`H4`, `H1` floor, `16/16 HP`, `ARM 1`, Beat `B5`, telegraphing a 5-tile `Pyre Lob` over two allies). Beat `B7` (`5 + 2`) is occupied by **Chime-Acolyte** (`J6`, `15/15 HP`, telegraphing `Mend +6`).
- **Top 12-Beat Turn Track (`y: 0..52`):** Molten-gold **SHUNT ARC** leaps from `B5` (`Censer-Pyre`) directly into `B7` (`Chime-Acolyte`), detonating a crisp **`CRASH +6`** starburst badge with a knock-on arrow nudging `Chime-Acolyte` to `B8` (`INTENT BROKEN`).
- **Dominant Live Board (`x: 20..892, y: 54..638`):**
  - Unused move overlay is cleared for laser focus.
  - Glowing golden targeting beam connects `Arbalest (D3, H2)` → `Censer-Pyre (H4, H1)` (Manhattan distance `5`, clear LoS), displaying preview **`KILL`** badge over `H4` and crossing out `Censer-Pyre`'s red `Pyre Lob` floor telegraph.
  - Live dashed gold **Crash Tether** bridges `Censer-Pyre (H4)` ↔ `Chime-Acolyte (J6)` with floating callout **`B7 CRASH −6 · MEND BROKEN`**.
  - `3` glowing **Resonance Braziers**, stepped `H0→H1→H2` foundry masonry, and remaining `Ironwards` + `Crossbow-Sexton` frame the arena.
- **Forecast Arithmetic Line (`x: 20..892, y: 642..682`, High-Contrast Gold-Trimmed Ribbon):**
  ```
  95% HIT  |  10 BASE + 3 HIGH − 1 ARM + 6 CRASH = 18 DMG  →  KILL (16 HP) + B7 ACOLYTE −6 & BROKEN
  ```
  *(Exact verification: `85% + 10% H2 = 95% HIT`; `10 + 3 − 1 + 6 = 18 >= 16 HP → KILL`; `B5 + 2 = B7` hits Acolyte `15 − 6 = 9/15 HP` & cancels `Mend`.)*
- **Right Inspector Rail (`x: 908..1260`):**
  - Target Card (`CENSER-PYRE · B5 → B7 CRASH`, `16/16 HP`, `ARM 1`, `H1 LOW`).
  - Crash Collateral Card (`CHIME-ACOLYTE · B7 → B8`, `15 → 9 HP`, `STAGGERED: MEND CANCELLED`).
  - Highlighted **`[ CLICK / ENTER ] FIRE PINNING SHUNT`** button.
- **Census Footer (`y: 688..720`):**
  `BELLSTRIKE  |  6 CLASSES · 18 SKILLS · 8 ENEMIES · 6 MAPS · 8 RELICS  |  MAP 3/6: FOUNDRY BELL-STEPS  |  ROUND 2 · BEAT 4/12  |  ALLIES 4/4 · ENEMIES 5/6  |  [ENTER] EXECUTE [ESC] CANCEL [TAB] TARGET`

### 4.5 Sheet 4 — Reconciling Victory Debrief, Chase Line & Relic Draft (`?sheet=4`)
- **What it proves:** The map cleanly ends, every combat and scoring number reconciles to the exact integer, a clear **Chase Line** names the next medal tier, and campaign progression continues into Map 4.
- **Background:** Cleared **Map 3 (*Foundry Bell-Steps*)** visible under a flat `25%` slate scrim (`no blur`, keeping PNG size tiny) with the `4` surviving heroes in their victory tiles.
- **Central Brass-Framed Debrief Plaque (`x: 150..1130, y: 66..668`):**
  - **Header:** `VICTORY — MAP 3/6: FOUNDRY BELL-STEPS CLEARED (ROUND 4 / PAR 5)` · Badge: **`PLATINUM — GRAND HOROLOGIST · 1,305 PTS`**.
  - **Chase Line Banner (directly beneath header, high-contrast gold strip):**
    `▲ NEXT TIER: CHRONO-S (Master of the Twelfth) at 1,450 pts — +145 pts needed (spare 1 Round +60 & land 1 more Crash + Break +90)`
  - **Left Column — Combat Ledger (Every Sum Reconciles):**
    - **Enemies Defeated:** `6 / 6` *(2 Direct + 3 Crash + 1 Brazier = 6)*
    - **Damage Dealt:** `108 DMG` *(51 Direct + 36 Crash [3 pairs × 12] + 15 Intercept [3 × 5] + 6 Brazier = 108)*
    - **Enemy HP Cleared:** `101 HP` *(2 Ironwards 44 + Sexton 14 + Pyre 16 + Acolyte 15 + Hound 12 = 101; + 7 Overkill = 108)*
    - **Squad Integrity:** `76 / 85 HP` *(85 Max − 15 Taken + 6 Healed = 76; 4/4 Alive)*
  - **Right Column — Score Reconciliation (`Count × Weight = Pts`):**
    - `Enemies Defeated` : `6 × 60` = **`+360`**
    - `Crashes & Intercepts` : `6 × 50` = **`+300`** *(3 Crashes + 3 Intercepts)*
    - `Enemy Intents Broken` : `3 × 40` = **`+120`** *(3 Crash Staggers)*
    - `Rounds Spared (Cap 9 − 4)` : `5 × 60` = **`+300`**
    - `Surviving Squad` : `4 × 75` = **`+300`**
    - `Damage Taken Penalty` : `15 × (−5)` = **`−75`**
    - **TOTAL SCORE:** `360 + 300 + 120 + 300 + 300 − 75` = **`1,305 PTS`** ✓
  - **Bottom Strip — Relic Draft (Pick 1 of 3):** `Brass Escapement` (`Crash +2 DMG`), `Chime Resonator` (`Intercept +2 DMG + Guard`), `Gilded Mainspring` (`1st Shunt/rd −1 CD`) + **`[ CONTINUE TO MAP 4: CLOCKWORK CLOISTER → ]`** & **`[ REPLAY MAP 3 ]`**.
- **Census Footer (`y: 688..720`):**
  `BELLSTRIKE  |  6 CLASSES · 18 SKILLS · 8 ENEMIES · 6 MAPS · 8 RELICS  |  VICTORY · MAP 3/6 CLEARED  |  SCORE 1,305 (PLATINUM) · RELICS 2/8  |  [1–3] PICK RELIC [ENTER] NEXT MAP [R] REPLAY`

---

## 5. Modular File Plan (One Clear Job Per File — Zero Monoliths)

Pure static ES Modules (`20` files, `~100–300` lines each; rules engine completely decoupled from Canvas2D so logic can be unit-verified headlessly):

| File Path | Single Clear Responsibility |
|---|---|
| `index.html` | Static host shell with centered `1280×720` `<canvas>` and `<script type="module" src="./src/main.js">`. |
| `styles.css` | Viewport centering, pixel-crisp canvas scaling, zero scrollbars, dark surround. |
| `src/config.js` | Layout coordinates (`1280×720`, `72px` tiles, rects), 12-color palette tokens, combat constants, score weights, medal tiers. |
| `src/data/classes.js` | Declarative data for all `6` hero classes, base stats, `6` passives, and `18` active skills. |
| `src/data/enemies.js` | Declarative data for all `8` enemy archetypes (including twin-beat Boss `Vesper`) and intent profiles. |
| `src/data/maps.js` | Hand-crafted `12×8` definitions for all `6` maps (elevation, pillars, canals, chasms, chime-pads, braziers, spawns, Par/Cap). |
| `src/data/relics.js` | Declarative data for all `8` Horological Relics and `6` Status Effects. |
| `src/engine/grid.js` | Pure spatial queries: Dijkstra `MV` reachability, `RNG` & LoS checks, elevation delta, half-cover edges, flank checks, AoE masks. |
| `src/engine/timeline.js` | Pure 12-Beat Turn Track engine: Round init, `SHUNT` physics (Empty, Crash, 3-link Chain-Crash, Ally Intercept, Clockout, Rewind, Twin-Beat Boss). |
| `src/engine/combat.js` | Pure forecast & execution engine: hit%, integer damage math, one-line forecast formatter, skill execution, Brazier blasts, reconciled ledger tracking. |
| `src/engine/ai.js` | Enemy telegraph planner & Beat executor: assigns readable round intents, cancels intents on Stagger, executes moves/strikes. |
| `src/engine/state.js` | Top-level state machine (`BRIEFING`, `BATTLE`, `ANIMATING`, `VICTORY`, `DEFEAT`), Move Undo stack (`Z`), squad/relic persistence, seeded RNG. |
| `src/render/sprites.js` | Procedural Canvas2D vector art for all `6` hero silhouettes, `8` enemy silhouettes, `7` terrain/prop types, and status/intent badges. |
| `src/render/board.js` | Renders `12×8` grid, stepped elevation cliffs, move/range overlays, enemy telegraphs, units with Beat chips, targeting beams, Crash tethers, and hit flashes. |
| `src/render/hud.js` | Renders Top 12-Beat Turn Track (including golden `SHUNT` arcs & Crash bursts), Right Inspector/Briefing rail, Forecast Arithmetic Strip, and Census Footer. |
| `src/render/debrief.js` | Renders Victory/Defeat modal: reconciling Combat Ledger, Score table, Medal badge, Chase Line banner, and 3-card Relic Draft. |
| `src/input.js` | Mouse hit-testing (grid tiles, Beat chambers, buttons) and full keyboard navigation (`1–3`, `Tab`, `Space`, `Z`, `T`, `H`, `M`, `R`, `Enter`, `Esc`). |
| `src/audio.js` | Zero-asset Web Audio API synthesizer producing all `10` horological & combat sound cues. |
| `src/sheets.js` | Deterministic `?sheet=1..4` harness injecting exact live battle/briefing/debrief states into `engine/state.js` for reproducible screenshots. |
| `src/main.js` | Bootstrapper, `requestAnimationFrame` loop, event wiring between `state`, `render/*`, `input`, `audio`, and `sheets`. |

---

## 6. Top 5 Design Risks & How the Four Sheets Defend Against Them

1. **Risk: The `SHUNT` turn-order twist feels abstract or unreadable in static screenshots.**
   - *Sheet Defense:* **Sheet 2** binds every grid unit to its Beat medallion using matching `B1–B12` chips on unit bases and links enemy floor telegraphs to their Beat slots. **Sheet 3** draws an unmissable golden **SHUNT ARC** across `B5 → B7` (`CRASH +6`) on the top ribbon synchronized with a live gold tether between both units on the grid (`H4 ↔ J6`, `B7 CRASH −6 · MEND BROKEN`) and spells `+ 6 CRASH` directly inside the Forecast Arithmetic Bar.

2. **Risk: Visual crowding turns the `1280×720` frame into cluttered UI instead of a readable tactics board.**
   - *Sheet Defense:* Strict pixel budgets verified on **Sheets 1–3** guarantee the `12×8` grid occupies `872×584` (`68.1%` width × `81.1%` height) with **zero** HUD elements overlapping any of the `96` tiles. **Sheet 2** isolates planning overlays (Blue Move + Amber Range + Crimson Threat), while **Sheet 3** automatically clears unused Move tiles while aiming so the beam, Crash tether, and Forecast Ribbon dominate cleanly.

3. **Risk: Forecast vs. actual damage drift or Victory Debrief numbers failing to reconcile.**
   - *Sheet Defense:* Pure flat-integer combat math (`engine/combat.js`) drives BOTH **Sheet 3**'s one-line Forecast Arithmetic Bar (`10 + 3 − 1 + 6 = 18 → KILL 16 HP`) and **Sheet 4**'s dual reconciliation (Combat Ledger `51 + 36 + 15 + 6 = 108 = 101 HP + 7 Overkill`; Score Table `360 + 300 + 120 + 300 + 300 − 75 = 1,305`; Chase Gap `1,450 − 1,305 = +145`). Any discrepancy fails an automated assertion before screenshots are exported.

4. **Risk: PNG screenshot sheets exceed the `256 KiB` contest size limit.**
   - *Sheet Defense:* All **4 Sheets** enforce a flat-plane, cel-shaded 12-color palette with crisp vector strokes and zero noisy grain textures or Gaussian blurs (including **Sheet 4**'s flat-alpha backdrop scrim). Every `?sheet=1..4` capture targets `110–175 KiB` lossless PNG at native `1280×720`.

5. **Risk: 1-day build scope overrun leaves late maps or classes stubbed out.**
   - *Sheet Defense:* All classes, skills, enemies, maps, and relics live in compact declarative schemas (`src/data/*.js`) executed by one generic rules engine. The **Census Footer on all 4 Sheets** dynamically reads `data/*.js` array lengths at runtime, **Sheet 1** renders all `6` hero classes in the Roster Selector, and **Sheets 3–4** jump straight to **Map 3 (*Foundry Bell-Steps*)** with mid-campaign enemies, Braziers, and the Relic Draft—proving multi-map depth is genuinely implemented, not mocked.
