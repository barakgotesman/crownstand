# CLAUDE.md: Crownstand

This file is the source of truth for the project. Read it before making architectural decisions. Check that the title is free to use before any public release.

## 1. Product

A mobile-first 3D squad battle royale in a medieval world of our own. The player leads a small warband that grows during the match. Nine bot warbands compete while a living wildfire closes in. The last warband standing wins.

- **Platform:** web, mobile first and **landscape only on phones**, desktop supported.
- **Language:** English only in v1, with all UI text in i18n files.
- **Match length:** 2 to 3 minutes.
- **v1 scope:** single player against bots, 5 unit classes, 4 biomes with procedurally generated maps.
- **Not in v1:** multiplayer, accounts, backend, analytics, purchases, meta progression beyond local stats.

### Originality

All names, characters, models, maps, sounds and UI are our own. Do not copy the look, names or assets of any existing game. Genre mechanics are fine; recognizable designs are not.

### World and story

**The setting is medieval with a touch of fantasy. This is a hard rule for every model, map, sound, name and line of text.**

King Aldren ruled from the Ashen Keep. To win a war he was losing, he bound a living fire into his crown. The fire won the war, then turned on him. The king burned, the crown was scorched black, and the flame escaped to the edges of the kingdom. Now it creeps back toward the crown, swallowing fields, abbeys and mountain passes. People call it **the Cinder Tide**.

The lords are dead or gone. What remains are small warbands of guards, hunters, healers and craftsmen. Whoever reaches the end alive claims the **Burnt Crown** and the right to rule what is left.

**Why "Crownstand":** it is the last stand for the crown. It also names the central skill: a warband must stand still to fight.

- **The crown is the emblem of the game:** it appears in the logo, and the winner lifts it on the victory screen.
- **Every match is one night of that struggle.** Coin is the old king's mint, chests are abandoned royal supplies, and warriors are knighted in the field because no king is left to do it.
- Tell the story through the world, a line on the title screen and short map descriptions. No long cutscenes or dialogue.

### How much fantasy

Roughly **four parts medieval, one part fantasy**. People, buildings, clothes, tools and weapons are believable for the Middle Ages. Magic is rare, old and a little frightening, and it comes from a few known sources only:

- the Cinder Tide and creatures touched by it
- Relics
- herb lore and alchemy
- small signs in the landscape, such as embers drifting upward or a frozen flame in the pass

| Belongs | Does not belong |
|---|---|
| wood, iron, leather, wool, stone, parchment, wax seals | plastic, chrome, neon, glass panels, holograms |
| swords, shields, bows, staves, flasks, hammers | guns, gears-and-steam machines, electricity |
| castles, abbeys, mills, villages, palisades, banners | modern or science-fiction structures |
| torches, candles, moonlight, firelight | electric-looking glow on everyday objects |
| lute, hand drum, horn, bells, choir hum | electronic music, synth sounds |
| plain English with a light old-world flavor | internet slang, modern jokes, hard-to-read archaic English |

When unsure, ask: "Could this stand in a medieval village, or in a tale told by its fire?" If not, redesign it.

## 2. Game feeling

Describe and judge every visual, sound and motion decision against these words. **Do not hardcode colors, palettes or font choices in this file.** They are decided in the design-system phase (section 12), then live as named tokens in one place.

- **A tabletop come alive.** The world looks like a hand-carved miniature set on a war table: chunky, tactile, readable, with soft shadows and visible facets.
- **Storybook medieval, not grim.** Adventurous and a little mischievous. Danger is real, but there is no gore. Fallen units topple like toy figures and leave their coin behind.
- **Cozy at the start, desperate at the end.** A match opens calm, bright and spacious. As the Tide advances, light grows harsher, ash drifts, music tightens and the arena feels small.
- **Growth you can see.** A warband of seven must look and sound far stronger than one of two. Ranks change the model, not only a number.
- **Every tap answers.** Buttons feel like pressing wax seals and wooden tokens. Chests thump, creak and burst.
- **Readable first.** On a small phone in daylight, the player must tell at a glance: my units, enemy units, unit class, danger and loot.

## 3. Core rules

Numbers below are starting values from the first prototype. They live in `src/game/config/` and are tuned by playtest.

### Loop

1. Start with one unit of your chosen class and a little coin.
2. Collect coin, hunt wild creatures, open supply chests.
3. Grow the warband, raise its ranks, and knight three of a kind.
4. Fight or avoid other warbands.
5. Survive the Cinder Tide.

### Rules that define the game (do not change without asking)

- **Move or fight.** Units attack only while the warband stands still. This is the central skill: choosing when to stop.
- **Warband follows the leader point.** The player steers one point; units hold a loose formation around it.
- **Chests cost coin.** Price is `3 + 2 × units`.
- **Chest contents are random:** a new unit, or a higher rank for a class already in the warband. An optional mode offers a choice of three while the match keeps running.
- **Knighting:** three base units of one class are knighted into one Knight, stronger and visibly different. Fewer units also means cheaper chests.
- **Elimination:** a warband with no units is out.
- **The Tide** burns every warband outside the safe circle, the player's included.

### Extras

- **Forced March:** a short burst of speed with a recharging meter. Short button label: "March".
- **Relics:** one held at a time, earned by routing a warband or slaying a great beast. Saint's Chalice (heals the warband), Winter Horn (freezes nearby foes), Pitch Barrel (fire blast around the warband).

## 4. Unit classes

| Class | Who they are | Role | Attack | Special | Knighted form |
|---|---|---|---|---|---|
| **Shieldman** | a castle guard with no castle left | tank | short shield bash, high health | takes hits first | **Knight of the Gate:** tower shield, knockback |
| **Longbowman** | a hunter of the royal forest | archer | long range, single target | longest reach | **Knight of the Hunt:** two arrows |
| **Alchemist** | a scholar who studied the cursed flame | area damage | lobbed flask, slow | splash | **Knight of the Flask:** burning puddle |
| **Herbalist** | a village healer who knows the old plants | healer | weak staff strike | heals the most wounded ally | **Knight of the Grove:** heals in an area |
| **Peddler** | a traveling trader who smells coin | collector | quick short strike | chance of bonus coin | **Knight of the Purse:** pulls coin from afar |

Wild creatures (neutral, killed for coin). Each biome holds its own kinds, so every map has at least two different creatures to hunt besides the coin lying around:

| Creature | Lives in | Who they are | Coin |
|---|---|---|---|
| **Bog Imp** | Kingsmead ditches, Drowned Abbey | small, common, mischievous | 2 |
| **Field Wolf** | Kingsmead | quick and low, hunts in pairs | 3 |
| **Mire Wight** | Drowned Abbey | a drowned monk, slow, tough, hits hard | 7 |
| **Rime Wolf** | Wyrmpass | a frost-touched wolf of the pass | 4 |
| **Frost Troll** | Wyrmpass | the great beast of the pass, rare | 12 |
| **Cinder Hound** | Ashen Keep | a hound touched by the Tide, quick and scorched | 4 |
| **Cinder Boar** | Ashen Keep | the great beast, large, rare, touched by the Tide, drops a Relic | 10 |

Creatures never join a warband; they bite units that stray close, and drop coin when they fall. Their health bars show only when the player is near them.

### Vocabulary

Use these words in the UI, code names and docs. The left column is the only wording a player ever sees.

| In the game | Meaning |
|---|---|
| Warband | the player's group, and each rival group |
| Rival warband | a bot opponent (never write "bot" in the UI) |
| Knighting / Knight | three of a class joined into one stronger unit |
| Rank | upgrade level of a class |
| Coin | currency |
| Royal chest | loot chest |
| Relic | single-use power |
| March | speed burst |
| Routed | eliminated |
| The Cinder Tide | the closing fire |
| Safe ground | the area inside the circle |

## 5. 3D art direction and modeling

### Style

- Low-poly carved miniature. Flat-shaded facets, rounded silhouettes, no photo textures.
- Proportions: head about 40% of height, short legs, oversized hands, weapon and headgear.
- Each figure stands on a small round wooden base that carries the team banner.
- Teams differ by **banner shape and emblem as well as color**, for color-blind players. The player's warband also has a brighter base ring.
- One key light with soft shadows, plus ambient fill. Gentle depth fog. No heavy post-processing.

### Silhouette test

Every class must be recognizable as a solid black shape from the gameplay camera. If two classes look alike at phone size, change the shape, not only the color.

| Model | Silhouette anchor | Parts to build | Idle | Attack |
|---|---|---|---|---|
| Shieldman | wide square: shield + kettle helm | torso block, helm with brim, kite shield, short mace | shield rises and settles | lean in, shield slam |
| Longbowman | tall point: hood + bow arc | slim torso, pointed hood, longbow, quiver, short cape | scans left and right | draw, hold, release with recoil |
| Alchemist | round bulk: pack of flasks | leather apron torso, hooded cowl and cloth mask, wooden back-rack of clay and glass bottles, flask in hand | bottles clink and wobble | overhead lob with full-body follow-through |
| Herbalist | vertical staff + leaf hat | robe cone, broad leaf hat, crooked staff with seed lantern, satchel | lantern sways | staff lifts, motes drift to ally |
| Peddler | low and lumpy: huge sack | stubby torso, felt cap with a feather, overflowing sack of pots, cloth and candlesticks, walking stick | sack shifts on back | quick double jab with the stick |
| Bog Imp | squat blob with ears | body, two eyes, ears, tiny feet | breathing squash | hop and bite |
| Cinder Boar | long wedge with tusks | body, head, tusks, mane ridge, legs | snorts embers | lower head, charge |
| Field Wolf, Rime Wolf, Cinder Hound | low lean wedge with pricked ears and a tail | body, head, ears, tail, four legs (coat and glow differ by kind) | breathes, ears and tail twitch | crouch, pounce and bite |
| Mire Wight | tall hunched hood | hooded robe, head, long arms, tattered hem, glow | sways slowly | heavy two-handed swing |
| Frost Troll | huge round shoulders | body, head, long arms, club, ice crest | breathes frost | overhead slam |
| Supply chest | banded box | base, hinged lid, iron bands, seal | faint rattle | lid flips, burst of coin |
| Coin | thick stamped disc | disc with raised emblem | spin and bob | arcs toward the collector |
| Cinder Tide | wall of flame tongues | instanced flame shapes, ember particles, charred ground | constant flicker | surges when the circle shrinks |

### Knight and rank visuals

- Knight: about 1.4× scale, one new signature part (crest, second weapon, mantle), a heraldic cloak and a small floating crown marker.
- Rank: add studs on the base; at level 3 add a shoulder or weapon detail.

### Pipeline

1. **v1: build models in code** as a kit of parts (`rendering/models/`), each factory returning named parts (`head`, `torso`, `weapon`, `base`). No external art is needed.
2. Animate the named parts procedurally. No skeletal rigs in v1.
3. **Later:** swap a factory for a GLB made in Blender behind the same interface, without touching game logic.

### Model budget (mobile)

- Unit: up to 800 triangles. Great beast: up to 2,000. Prop: up to 300.
- Share geometries and materials. Merge static parts. Use `InstancedMesh` for trees, rocks, coins, flames and repeated units where practical.
- Dispose of geometries, materials and textures when a match ends.

## 6. Random maps

Every match generates a new map from a **seed**. The same seed, biome and generator version always produce the same map. Show the seed on the result screen and allow replaying it.

### Biomes

| Biome | Feeling | Landmark | Obstacles | Special ground |
|---|---|---|---|---|
| **Kingsmead** | peaceful farmland about to be lost | windmill | hedges, hay carts, orchards | tall wheat hides units |
| **Drowned Abbey** | hushed, misty, sunken | broken bell tower | arches, gravestones, willows | mire slows movement |
| **Wyrmpass** | sharp, cold, exposed | frozen watchtower | pines, ice shards, palisades | ice makes movement faster and looser |
| **Ashen Keep** | ruin at the heart of the fire | burnt castle gate | rubble, fallen beams, braziers | ember pits burn |

### Generation steps

1. Create a seeded random generator. Never use `Math.random` inside map generation or game rules.
2. Lay out a round arena and place the landmark at or near the center.
3. Place 10 spawn points evenly around an outer ring, with small random offsets.
4. Place 5 to 7 points of interest (chest clusters, creature dens).
5. Carve paths from each spawn toward the center.
6. Fill obstacle clusters with Poisson-disk sampling, keeping paths clear.
7. Add special ground patches.
8. Scatter coin and decoration.
9. **Validate:** flood fill proves every spawn and point of interest is reachable; each spawn has similar coin and chest access; no hazard or creature sits on a spawn. If validation fails, retry with a derived seed.

The safe circle's final center is chosen from the seed, inside the middle third of the arena, so endings differ between matches.

Unit-test the generator across many seeds for reachability, fairness and determinism.

## 7. UI and UX

### Principles

- **Landscape first, two thumbs.** The phone is held sideways: the left thumb steers, the right thumb presses the buttons. Portrait is not supported in a match; a "turn your device" prompt asks the player to rotate. Desktop uses the same layout.
- **Play within two taps** from opening the game.
- The arena is the hero. HUD stays at the edges and never covers the warband.
- Touch targets at least 48 px. Respect safe areas. No hover-only information.
- Little text during a match; icons with short labels.
- **The interface belongs to the same world:** carved wood, parchment, iron fittings, wax seals and heraldic shields. Keep these as light framing around clean, readable text and numbers.

### Screens

1. **Title:** slow camera drift over a generated map, one large Play button, a settings seal.
2. **War table (setup):** swipe between unit classes, each shown as a rotating 3D miniature with three stat bars. Choose a biome or "Surprise me".
3. **Match intro:** camera flies from a high view down to your warband, then a short countdown. Skippable.
4. **Match HUD.**
5. **Pause:** resume, restart, settings, leave.
6. **Result:** placement, warbands routed, time survived, map seed, "Play again" as the main action.
7. **Settings:** music, effects, haptics, reduced motion, graphics quality, chest mode.

### HUD layout (landscape)

The screen is wide and short, so keep the middle clear and use the corners.

- **Top corners:** time until the Tide moves and warbands left on the left; coin, then the pause and leave buttons on the right. There is no permanent chest price: a chest shows its own cost only when the player is close to it.
- **Edges:** one arrow, toward safe ground, only while the warband is outside the circle. There are no arrows toward rival warbands: finding and hunting them is the game.
- **Left side:** an invisible floating joystick: wherever the left thumb lands becomes the center and dragging steers. Nothing is drawn, because touching the screen to move is obvious.
- **Bottom-right corner, within right-thumb reach:** the March button, a winged-boot icon with no text, and the Relic button. The sprint meter is the player's circle on the floor: an arc that drains while marching and fills like a loader while it recharges.
- **No per-unit cards.** Rank is read from the models (studs, shoulder plate, Knight regalia). Health bars float above units: the player's own only once they are hurt, enemies only when the player is close to them.

### Feedback the player must always get

- A clear "attacking" stance when standing still.
- The chest shows its price in the world, and shows plainly when the player cannot afford it.
- Knighting gets a short celebration that does not block control.
- Being in the fire: screen edge glow, heat sound, haptic pulse and an arrow to safety.
- First match only: three short hints (move, stop to fight, open a chest).

### Motion with GSAP

- GSAP drives screen transitions, camera fly-in, chest reveal, knighting, counters and result screen.
- Per-frame game motion stays in the game loop, not in GSAP.
- Use `@gsap/react` (`useGSAP`) so animations are cleaned up on unmount.
- Keep UI transitions short (about 200 to 400 ms). Never delay input.
- Honor `prefers-reduced-motion` and the in-game setting.

## 8. Sound

| Library | Use |
|---|---|
| **Howler.js** | main engine: music, ambience, effects, audio sprites, fades, spatial panning |
| **ZzFX** | tiny generated placeholder effects while real sounds are missing |
| **jsfxr** | design-time tool for making retro-style effects |
| **Tone.js** | optional later, only if adaptive music outgrows layered loops |

- All audio goes through `services/audio/` using named events (`chest.open`, `unit.knight`). Game logic never imports an audio library.
- Music is layered loops: calm, tension, final circle. Crossfade by match phase.
- Sound direction: wood, leather, iron and parchment; lute, hand drum, low horn, distant bells. No electronic sounds in the final game; ZzFX and jsfxr effects are placeholders only.
- Cap simultaneous voices and vary pitch slightly so repeated hits do not tire the ear.
- Audio starts only after the first user tap, and pauses when the tab is hidden.
- Use assets with a license that allows our use (for example CC0 packs), and record each source in `docs/assets.md`.

## 9. Tech stack

| Area | Choice |
|---|---|
| Language | TypeScript, strict, no `any` |
| Build | Vite |
| UI | React, Tailwind, shadcn/ui |
| 3D | three.js through `@react-three/fiber` and `@react-three/drei` |
| Animation | GSAP with `@gsap/react` |
| State | Zustand for UI and session state only |
| Validation | Zod for anything read from storage |
| Audio | Howler.js, ZzFX |
| Haptics | Vibration API where supported, silently skipped elsewhere |
| Tests | Vitest, Playwright on a landscape mobile viewport |
| Hosting | static deploy |

Frontend only. No backend and no database in v1. Ask before adding any other dependency.

## 10. Architecture

```text
src/
├── app/                shell, routing, providers
├── components/         shared UI (shadcn components in components/ui)
├── features/
│   ├── title/  setup/  match/  result/  settings/
├── game/
│   ├── config/         tunables, class stats, biome definitions
│   ├── engine/         pure simulation: movement, combat, chests, knighting, Tide
│   ├── mapgen/         seeded generator and validation
│   ├── ai/             bot decisions
│   └── rendering/      three.js only: models, effects, camera
├── services/           audio, haptics
├── storage/            settings and local stats, versioned
├── i18n/locales/en.json
└── styles/             design tokens
docs/
e2e/               Playwright tests that drive the whole game on a landscape phone viewport
```

### Rules

- `engine`, `mapgen` and `ai` are plain TypeScript: no React, three.js, DOM or audio. They run headless in tests.
- **Tests live next to the code they test.** `foo.ts` has `foo.test.ts` in the same folder (`unitRig.ts` and `unitRig.test.ts`, `Hud.tsx` and `Hud.test.tsx`). A test that covers several modules sits beside the main one. Only whole-game Playwright tests go in `e2e/`. Never put unit tests in a separate `tests/` folder.
- The simulation uses a **fixed time step**. Rendering reads its state and interpolates.
- **Do not put per-frame positions in React state.** Read them in `useFrame` through refs. The HUD subscribes to a small snapshot updated a few times per second.
- The engine emits events; rendering, audio, haptics and UI react to them.
- Bots read only what a player could see and act through the same commands as the player.
- Bot states: gather, hunt, open chest, fight, flee, escape the Tide. Each bot has a personality (bold, greedy, cautious).

## 11. Performance targets

- 60 fps on a mid-range phone, never below 30.
- Under about 150 draw calls during a match.
- Cap device pixel ratio; offer a low-quality setting that reduces shadows, particles and decoration.
- First playable screen in under 3 seconds on a normal mobile connection.
- No leaked listeners, timers or GPU resources after returning to the menu.

## 12. Milestones

Work one milestone at a time. After each, run the checks, report, and **stop for review**.

1. **Foundation:** project setup, folders, lint, tests, empty screens.
2. **Engine:** movement, move-or-fight, combat, chests, knighting, Tide. Simple shapes only. Bot-only matches run headless.
3. **Map generator:** four biomes, seeds, validation.
4. **Design system:** turn section 2 into proposed tokens (color, type, spacing, motion). Show options and get approval before applying.
5. **Models and animation:** the kit of parts, silhouette review on a phone.
6. **UI and UX:** all screens, HUD, GSAP transitions, tutorial hints.
7. **Sound and haptics.**
8. **Balance and performance:** simulate many matches, tune, profile on a real phone.

### Balance checks

- No class wins far more often than the others across many simulated matches.
- Matches end within the biome's time plus sudden death.
- Few players are eliminated in the first 20 seconds.

## 13. Working agreement

- Prefer simple, maintainable solutions. Do not build ahead of the current milestone.
- Every function gets a short JSDoc; non-obvious blocks get a comment explaining why.
- Write tests alongside engine, mapgen and AI code, in a `*.test.ts` file next to each module (see Architecture).
- Run typecheck, lint, tests and build after meaningful changes, and say what was not run.
- Ask before changing any rule in section 3 or adding product behavior that conflicts with this file.

### Coding

- Write clean, readable code: small focused functions, clear names, no dead code, no duplication.
- **Keep UI and logic apart.** React components render and handle input only. Game rules, calculations and state transitions live in `game/engine`, hooks or services, never inside JSX.
- Every function, hook and component gets a JSDoc saying what it does, its params and its return value.
- Comments must be useful: explain *why* something is done, not *what* the code already says. No filler or commented-out code.

### Git

- **Never commit or push unless I ask.** Wait for an explicit request each time.
- **No AI attribution anywhere:** do not add your name, "Co-Authored-By" lines or "Generated with" notes to commits or PRs.
- **Each commit covers one feature or fix, and its message explains it:** a short summary line, then a body saying what was added or changed and why.

### Definition of done

Works on a phone in landscape and on desktop; loading, empty and error states handled; accessibility basics covered (labels, focus, contrast, reduced motion, shape as well as color); tests and types included; no console errors.
