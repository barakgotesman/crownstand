# Balance and performance notes

Numbers from the headless harness in `src/game/engine/balance/`. Regenerate any time with:

```
BALANCE_REPORT=docs/balance-latest.md BALANCE_MATCHES=100 npx vitest run src/game/engine/balance/report.test.ts
```

Every class starts in exactly two warbands and the three personalities are spread evenly, in a seeded random order, so a
"strength" of 1.00 means a class (or personality) won exactly as often as chance would give it. The goal is roughly 0.5 to
1.8, and the tuning aims tighter than that.

## Milestone 8 balance checks (CLAUDE.md section 12)

| Check | Target | Before | After |
|---|---|---|---|
| Strongest class | below about 1.8 | Shieldman 1.79 | Shieldman 1.21 |
| Weakest class | above about 0.5 | Peddler 0.53 | Peddler 0.78 |
| Personalities | no big gap | 0.84 to 1.20 | 0.91 to 1.07 |
| Warbands routed in the first 20 s | few (at most 1.5) | 1.46 | 1.44 |
| Match length | ends within the biome time plus sudden death | mean 116 s, 23 of 400 hit sudden death | mean 115 s, 26 of 400 hit sudden death |

400 bot-only matches each, 100 per biome, same seeds before and after.

### What was changed (starting numbers only, no rule changes)

- Shieldman health 60 to 52. It was winning nearly twice its share because it simply outlasted everything.
- Peddler health 32 to 36 and damage 3 to 4. Its coin bonus barely matters when chests, not coin, limit growth.
- Bog Imp damage 2 to 1.5 and aggro range 6 to 5; Cinder Boar damage 7 to 6 and aggro range 7 to 6. A lone starting unit was
  dying to a den too often in the opening seconds.

### Findings the numbers cannot fix

- **Knighting almost never happens: 0.0 per match.** Every map has 12 chests for 10 warbands, so each warband opens about
  one or two. Even with 20 chests per map, more starting coin and a higher new-unit chance the rate only reaches 0.1 to
  0.3 per match, because the class of a new unit is picked uniformly from five classes and three of a kind is rare.
  Making it reachable needs a rule-level decision (for example weighting a new unit toward classes already owned), which
  is the lead's call under "do not change without asking".
- **Chest supply, not coin, limits growth.** 11.9 of 12 chests are opened in an average match.
- **Cautious bots win least** (0.91 against 1.07 for greedy), well inside the target. Bot personalities live in
  `src/game/ai/bot.ts`, which another change was editing, so they were left alone.

## Performance

Measured headless on the development PC (a phone must still be profiled).

- **Simulation step:** about 1 ms with ten warbands at the 8-unit cap (80 units), bots and obstacles included.
  `src/game/engine/balance/performance.test.ts` fails above 4 ms. At 30 steps a second that is about 3 percent of one
  core here; a mid-range phone may be five to ten times slower, so it is worth watching on a real device.
- **Draw calls:** the instanced rigs together cost 87 to 88 per match (units 62, map 11 to 12, props 6, effects 3,
  warband circles 3, health bars 2), plus the ground, the Tide ring and the chest labels. The budget is 150 and
  `src/game/rendering/drawCalls.test.ts` fails if the rigs alone reach 120. Rivers and bridges will add some map meshes.
- **Needs a real phone:** frame rate, thermal throttling, memory and load time under 3 s on a mobile connection.
