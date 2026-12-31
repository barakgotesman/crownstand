# UI redesign plan, from the reference study

Images are in `refs/` (numbers below, see `refs/SOURCES.md`). We study principles only. We keep landscape-first, our vocabulary (warband, coin, royal chest, March, Cinder Tide, routed) and our wood, parchment and wax-seal world.

## Summary

The refs keep the match screen almost empty: a small counter pair top-left, coin and chest price top-right, one joystick ring bottom-left, one round action button bottom-right, and the arena everywhere else. All outside-match screens are one large hero model or scene, a few thick-bordered chips, and a single bright primary button. Text is big, bold, rounded, with a dark outline or dark chip behind it. Celebrations are full-width banners with speed lines that last a second and wait for one tap. We already follow most of this in `Hud.tsx`; the lifts are in weight, contrast, size and the celebration moments.

## Observations from the refs

- **Match HUD (05, 18, 19, 20, 21).** Top-left: a small dark chip with a count (alive 9/10). Under it, a huge rank numeral with outline (1st, 4th) and a three-line mini leaderboard. Top-center: one timer, bold. Top-right: coin chip, then a chest-price chip with an icon. Bottom-right: one large round button (about 15 percent of screen height) with a count badge, and a second, dimmer round control. Joystick is a faint ring that appears where the thumb lands. No minimap. Zone feedback is a colored screen-edge tint (05, 21).
- **Objective card (20, 17).** A small card at top-center with a progress bar and an icon, collapsed so it never covers the field.
- **Match intro (17).** A centered card over the arena: objective title in big colored outline text, an event card, two icon-and-label pairs (drag to move, stop to attack), "tap to continue" in small caps at the bottom.
- **Setup / unit view (01, 02, 10, 29).** Hero model on a stone dais, name top-left with rarity word in color, role chip, two stat rows with icons (attack, health), one outline button ("Details"). Bottom strip: a chain of tier tiles linked by chevrons, each tile showing progress (3/10) and a lock.
- **New unit and rank-up banners (12 to 16).** Full-width bright band with speed lines, title at top in big outlined capitals, model center, ability card right, one dark OK button bottom-right.
- **Chest reveal (03, 30).** Chest alone on a glowing gradient, rarity word above, small hint line below, step pips at the bottom.
- **Result (08).** The arena stays visible behind black letterbox bars. Huge rank numeral top-left, one bordered strip of tallies (place, loot, total), one bright yellow action button bottom-right with icon and two-line label.
- **Popups (04, 28, 29, 31).** Dark rounded panel, thick border, bold title, close X top-right, image area inset, big price button.
- **Collection grids (22).** Cards with colored header, progress bar with numbers, small claim button.
- **Typography feel.** Heavy rounded display face for numerals and titles, with a dark outline and drop shadow; small caps for hints; numbers always larger than labels.

## Prioritized changes

1. **Rank numeral and standing (high).** `src/features/match/Scoreboard.tsx`: show our place as one huge outlined numeral under the top-left count, with the three-line list below it. Use "Warbands left" wording, never "players". Numeral uses the `heading` font token with a dark stroke.
2. **Stand-to-fight cue in the HUD (high).** `src/features/match/Hud.tsx` and `Hints.tsx`: pair the new floor fight ring (see redesign-3d) with a tiny "standing = fighting" icon pair in the first-match hint, in the style of the drag-to-move / stop-to-attack card (17). Our three-hint rule stays.
3. **Bigger March button (high).** `Hud.tsx` and `SprintIcon.tsx`: raise the button to about 72 to 80 px, round, wood and wax-seal face, winged boot, no text, with the recharge arc around it as well as on the floor. Keep it inside right-thumb reach and safe areas. The Relic button becomes a smaller, dimmer second seal above it.
4. **Chip system (high).** `src/styles/tokens.ts` plus `src/components/ui`: define one `chip` style (dark walnut, thin gold line, radius `RADIUS.chip`, large number, small icon) used for warbands left, coin, chest price and timer. Raise numeral size and contrast; confirm 48 px targets for tappable chips.
5. **Result screen (high).** `src/features/result/ResultScreen.tsx`: keep the arena behind the panel, a huge placement numeral, one parchment strip with place, routed warbands, time survived and coin, the map seed in small type, and "Play again" as a single large wax-seal button bottom-right.
6. **War table (medium).** `src/features/units/UnitsScreen.tsx`: name and class title top-left, role chip, two stat rows with icons, a bottom chain of five class tiles linked by chevrons; the rotating 3D miniature stays on a round stone or wood dais.
7. **Knighting and rank-up banner (medium).** New small component under `src/features/match/` driven by GSAP (200 to 400 ms in, hold 800 ms, never blocks input, honors reduced motion): a wide banner band with a few rays, the Knight title in `heading` font, a one-line "what changed" card. No OK button mid-match: auto-dismiss. A full version with an OK button can be used on the first knighting only.
8. **Chest moment (medium).** `ChestPriceLabels.tsx` and `Toasts.tsx`: price chip with a coin icon and a shaken, red-tinted state when unaffordable; on open, a ring pulse and a short "+ unit" toast near the chest.
9. **Intro card (medium).** `src/features/match/Intro.tsx`: centered card with the biome name, its one-line description, and the two controls icons; tap to skip.
10. **Settings and popups (low).** `src/features/settings/SettingsScreen.tsx` and `ScreenFrame.tsx`: thick border, bold title, close seal top-right, toggles as large wooden switches with 48 px targets.
11. **Zone feedback (low).** `Vignette.tsx` and `EdgeArrows.tsx`: keep the edge glow, make it a warm ember tint of about 20 to 30 percent opacity that pulses with the heat haptic. Still one arrow only, toward safe ground.

## Motion and feedback notes

- Banners slide in about 250 ms with a slight overshoot, hold, leave in 200 ms. Counters tick with a small scale bump (`MOTION.counter`).
- Buttons sink about 2 to 4 px on press (`MOTION.press`); no input delay.
- Haptics: short tick on coin, thump on chest, double pulse on knighting, steady pulse in the Tide.

## What must stay ours

- Wood, parchment, iron, wax seals and heraldic shields as the frame; no glossy plastic, no gem-green or candy gradients, no purple swirl backgrounds.
- Our vocabulary only: warband, rival warband, coin, royal chest, relic, March, routed, the Cinder Tide, safe ground. No "players", "bots", "gems", "squad", "evolution".
- Our fonts (Cinzel and Nunito) and token colors; only the weight, outline and sizing ideas carry over.
- No per-unit cards, no minimap, no arrows toward rival warbands (CLAUDE.md section 7).
- Do not echo the reference's character portraits, event card art, logo shape or button iconography.
