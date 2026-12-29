# dusk-sheet-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Anju2411/dusk-sheet-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Anju2411/dusk-sheet-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser: Ember vs Lagoon, 8 stones a side,
hammer, guards, draws, freezes and takeouts on pebbled dusk ice. Aim the
skip's broom with the mouse, set the turn with A/D, hold and release to set
the weight, then sweep — scrubbing the mouse stretches the stone's run and
holds its line, leaving a frost trail behind the brush. Play the AI skip
(three levels, it reads the house and calls its shots) or a friend on the
same machine, over 4, 6 or 8 ends. Real rules throughout: closest stone
scores the end, hammer passes to the team that did not score, guards are
protected in the free-guard zone early, hogged stones come off, tied matches
go to an extra end.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` to `/output`, writes the
dossier): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
