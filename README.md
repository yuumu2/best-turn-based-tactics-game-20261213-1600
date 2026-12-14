[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yuumu2/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yuumu2/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Competition:** [make.fun/bounty/best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

# BELLSTRIKE

A turn-based tactics game where units fight on both a 12x8 tile grid and the visible 12-Beat Turn Track: attacks SHUNT enemies rightward along the initiative rail, and colliding turn tokens trigger Timeline Crashes (+6 true damage and a broken telegraph) or Ally Intercepts (+5 free counter-strikes) — turn order itself is a physical collision board.

Deploy four heroes and check the forecast before committing an attack. Pick a relic after each clear and chase the next medal threshold across fifteen maps, ending with Vesper and his two Bell-Breakers.

**8 CLASSES - 40 ABILITIES - 18 ENEMIES + TWIN-BEAT BOSS - 15 MAPS - 12 RELICS**

## Play locally

Run `node serve.ts` with Node.js 22.18 or newer, then open `http://localhost:8080` in a desktop browser.

| Control | Action |
| --- | --- |
| Click or arrows + Enter | Move once before acting |
| 1–3 | Select a skill |
| Tab / Shift+Tab | Cycle targets |
| Enter or second click | Confirm the aimed action |
| Space / Z | Wait / undo |
| T / M / H | Toggle danger overlay / sound / help |
| Esc | Cancel targeting |

Select a Beat medallion to target that token. Vanguard’s Beat Anchor uses an empty Beat. Horologist’s Rewind Gear can swap two upcoming allies with Shift-click or Shift+Enter on each.

## Verify and package

Run `node game/check-sheets.mjs` before capturing. The four `?sheet=1` through `?sheet=4` URLs in [shots.json](shots.json) open the battle forecast, movement overlay, deployment briefing, and victory debrief at 1280 × 720.

With the local server running, use Chromium at device scale 1. Repeat for each manifest entry with its filename and query.

```bash
chromium --headless --window-size=1280,720 --force-device-scale-factor=1 \
  --hide-scrollbars --virtual-time-budget=1200 --screenshot=screenshots/1-battle.png \
  'http://localhost:8080/?sheet=1'
```

Run `MAKEFUN_OUTPUT_DIR=/path/to/fresh-output node main.ts` to package the static game, captures, and dossier. See [DESIGN.md](DESIGN.md) for the locked design.
