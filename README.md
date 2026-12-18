# Emberfall Duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/RyanL99s/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/RyanL99s/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card battler for the desktop browser. You are the **Ember Keeper**;
across the table sits **Morvain, the Ashen Herald**, with 30 life and a deck of
ash. Spend energy to summon creatures and cast spells, order your creatures to
attack, mind the **Guard** creatures that must be fought first, the **Swift**
ones that strike the turn they arrive, and the **Ember** ones that bite back
from beyond the grave — and bring Morvain to 0 life before he does the same
to you.

## Play it

Open `game/index.html` in a desktop browser — it plays offline from its own
files, no network request, no build step. Or serve it:

```sh
node serve.ts        # http://localhost:8080
```

- **Mouse:** click a card in your hand to play it, click a ready creature
  (green glow), then click who it attacks. Damage spells ask for a target.
- **Keyboard:** `1`–`8` select a hand card, `Enter` sends the selected card
  at Morvain, `E` ends the turn, `Esc` cancels.
- **Seeded duels:** `game/index.html?seed=ember-1` always deals the same
  shuffle, so a duel can be replayed and outplayed. The screenshot frames are
  staged with `?shot=title|play|win|loss&seed=ember-1`.

## The game

- 17 original cards, a 24-card deck for each duelist, 30 life each.
- Energy grows by one each turn (up to 10) and refills; draw one card a turn;
  an empty deck means escalating fatigue damage.
- Morvain plays his most expensive affordable cards, aims spells at your
  biggest threat (or your face when you are close to falling), clears Guards,
  trades up when a kill is offered, and otherwise goes for your hero.
- Title screen, both hands and both boards on the table, readable costs,
  attack and life on every card, energy crystals, deck and hand counts,
  victory and defeat screens with the final score.

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built by an AI agent for make.fun's "Make the best card game"
bounty.
