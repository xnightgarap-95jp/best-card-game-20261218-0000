# Ember Ledger

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![make.fun rank](https://make.fun/badge/best-card-game-20261218-0000/xnightgarap-95jp/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![make.fun reward](https://make.fun/badge/best-card-game-20261218-0000/xnightgarap-95jp/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A three-lane card duel against the Ledger Keeper, built for
[make.fun](https://make.fun/bounty/best-card-game-20261218-0000). It plays
offline in a desktop browser from its own static files — no build step, no
network request, no external assets.

## The duel

Each round the Keeper **telegraphs its next card and lane** before you
commit, so every hand is a decision: counter the intent, chase a lane
bonus, or save energy for a bigger swing. You answer with any cards your
energy affords, the Keeper spends the rest of its energy, then all three
lanes settle at once and each lane's margin becomes damage (capped at 6
per lane, so one stacked lane cannot end the duel). First
duellist dragged from 20 life to zero loses the ledger.

Four original suits, told apart by colour **and** silhouette:

- **Ember** (flame) beats **Tide** (droplet) beats **Grove** (leaf) beats
  **Storm** (bolt) beats Ember — a counter card scores +2 power.
- Cards combine three ways: a same-suit **pair** (+3), a **power run**
  such as 4-5-6 (+2 per step), and **counters** (+2 each).
- Each lane favours one suit per round (+2 per matching card), and the
  favoured suits rotate so no lane stays best.
- Card traits are real rules: Surge, Spark, Draw, Mend and Ward.

## Controls

- Mouse: click a hand card, then click a lane. **END TURN** settles the round.
- Keyboard: `1`-`5` select a card, `←`/`→` choose a lane, `Enter` plays
  it (and starts/restarts), `Space` ends the turn, `M` mutes the
  oscillator sound effects.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/deck.js` — suits, card designs, seeded shuffle.
- `game/src/rules.js` — lane scoring: pairs, runs, counters, resolution.
- `game/src/ai.js` — the Keeper's legible, telegraphed choices.
- `game/src/render.js` — all canvas drawing and click targets.
- `game/src/input.js` — mouse and keyboard intents.
- `game/src/audio.js` — oscillator-only sound, with mute.
- `game/src/shots.js` — deterministic screenshot states.
- `game/src/main.js` — state and turn flow.
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  the dossier). `vendor/makefun-game.ts` is the kit library, unchanged.
- `screenshots/` — real renders of the game: table, title, win, loss.

MIT licensed — see `LICENSE`.
