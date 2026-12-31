# 3D redesign plan, from the reference study

Images are in `refs/` (numbers below, see `refs/SOURCES.md`). We take principles only. Nothing here copies a shape, name, palette or asset; everything stays medieval-fantasy per CLAUDE.md.

## Summary

The refs read instantly on a phone because of five habits: a steep top-down camera, chunky figures with a head about half their height, a thick dark outline, a very simple flat ground with big readable blocks, and one loud floor marker around the warband that says "you are fighting now". Our look (toon bands, ink outline, wind) is already close. The gaps are mostly proportion, ground simplicity, floor-level feedback, and size of effects.

## Observations from the refs

- **Camera (05, 18, 19, 21).** High, nearly top-down, about 60 to 65 degrees, modest field of view. The squad is about a tenth of screen height; the floor around it is calm so units stand out. Ours is 58 degrees, fov 40: close already.
- **Proportions (32 to 60, 07, 12 to 16).** Head roughly 45 to 55 percent of height, torso and legs short, hands and the held prop oversized, feet big. One strong silhouette prop per character (axe, hat, pack, staff). Faces read through two big eyes and heavy brows.
- **Outline and shading (all character art, 05).** Thick dark outline, 2 to 3 flat tones, one bright rim or highlight. Matches our ink edge; the refs keep outline thickness constant on screen, not in the world.
- **Squad as a blob (05, 21).** A big squad is a dense cluster with shared shadow; each unit has a small colored ring or badge. The squad has one floating hex badge with a number, in the team color.
- **Fight ring (18, 05, 09, 21).** A large orange, spiky-edged ring lies on the floor around the warband while it attacks. It doubles as the attack range and the "standing = fighting" signal. This is the single most useful idea for our move-or-fight rule.
- **Ground (18, 19, 21).** Two-tone checker grass, flat colored tiles, hedges as solid blocks with big leaf shapes, cliffs with a clean vertical face, water as a flat blue band with a few lily pads. Few props, all big, all clearly on a grid.
- **Pickups (21, 05).** Glowing gems and coins are bright against the muted ground and bob; a sparkle trail follows them. Chests sit on a small pad with a bold price chip floating above.
- **Effects (09, 21).** Chest opening: orange ring pulse, confetti rectangles in many colors, new unit hops in. Damage and health are tiny: thin bars, no numbers clutter.
- **Biome mood (27, 24).** Whole palette swaps per world (night with aurora, snow, fire), but the shape language never changes.

## Prioritized changes

1. **Fight ring under the warband (high).** Replace or extend the ring in `src/game/rendering/warbandRing.ts`: when the warband stands still, draw a wide ember-colored ring with a notched, flame-tooth edge sized to the real attack range; fade it out while moving. Keep our team banner and base ring (ours). Add a token `FIGHT_RING_COLOR` in `src/styles/tokens.ts`. Add a test in `warbandRing.test.ts` for the stand/move transition.
2. **Bigger heads, hands and props (high).** In `src/game/rendering/models/kit.ts` and the five class files (`shieldman` via kit, `longbowman.ts`, `alchemist.ts`, `herbalist.ts`, `peddler.ts`) raise head scale toward 50 percent of height, shrink legs, enlarge hands and the signature prop by about 15 to 25 percent. Re-run the silhouette test in `models.test.ts` and keep within the 800-triangle budget. Medieval items only: helm, hood, leaf hat, felt cap, sack.
3. **Calmer ground, bolder blocks (high).** In `src/game/rendering/groundRig.ts` and `mapRig.ts` lower noise and detail in the base color, keep a two-tone tile pattern (a soft cloth or field-strip look, not a copy of a checkerboard), raise contrast between walkable ground and obstacles. In `propRig.ts` and `sceneryPlan.ts` prefer fewer, larger hedges, pines, walls with a clean vertical face.
4. **One squad badge (medium).** `src/features/match/WarbandNameTags.tsx` already labels warbands; add a heraldic shield badge showing unit count in team color and emblem shape (color-blind rule). Rank stays read from models, as CLAUDE.md requires.
5. **Pickup readability (medium).** In `effectsRig.ts` and the coin rig: larger coin discs, stronger bob, a short sparkle trail on spawn; chests get a small plinth and a bigger floating price chip (`ChestPriceLabels.tsx`). Stay with wax, gold and wood.
6. **Constant-size outline (medium).** In `toon.ts` keep outline thickness roughly constant in pixels across zoom (scale by camera distance from `camera.ts`) so it still reads when the warband grows and the camera pulls back.
7. **Chest burst (medium).** In `effectsRig.ts`: ring pulse on the floor, paper-scrap confetti in token colors (no neon), the new unit hops from the chest. Particle budget from `particlePool.ts` and the low-quality setting must still apply.
8. **Health bars (low).** `healthBars.ts`: thinner, wider, dark frame with a lighter fill; keep CLAUDE.md visibility rules (own bar only when hurt, enemy bars only when near).
9. **Light and fog (low).** `lighting.ts`: keep one key light, but raise ambient slightly so shadow sides never go muddy at phone brightness; biome palette swaps live in biome definitions, not in model code.
10. **Camera (low).** `camera.ts`: try `tilt` up to about 1.1 rad (63 degrees) and test on a phone; keep fight widening and per-unit distance.

## What must stay ours

- Medieval materials and shapes: wood, iron, leather, wool, stone; no gems that glow like crystals, no cartoon-store characters, no neon.
- Our five classes, their silhouettes, the carved round wooden base with banner and emblem, the Knight regalia and floating crown marker.
- Our biomes and creatures (Bog Imp, Cinder Boar and so on) and the Cinder Tide as the zone.
- The reference's character faces, outfits, rider-on-beast, mascot animals, crown-wearing hero, goblin and similar designs: never echo them. Study the proportion ratio only.
- No ground logos, swirl backgrounds or gradient banners from the key art.
