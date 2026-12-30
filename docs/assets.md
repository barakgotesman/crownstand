# Assets

Record every third-party asset here with its source and license. v1 uses no third-party art or recordings: all models are built in code, and all sound is generated in code (see Sound below).

| Asset | Source | License |
|---|---|---|

## Sound

No recorded audio is used yet. Everything the player hears is generated at runtime from code in `src/services/audio/`:

| Sound | Made by | License of the tool |
|---|---|---|
| Sound effects (taps, chests, coins, hits, falls, bows, flasks, bells, horns) | ZzFX parameter tables in `sfx.ts`, rendered by the ZzFX library | ZzFX, MIT |
| Music (calm, tension and final loops: lute pluck, frame drum, low horn, distant bell) | Our own procedural synth in `music.ts` (plucked-string, drum, horn and bell models), written to WAV in memory | Our code |
| Playback, mixing, fades and panning | Howler.js | MIT |

These are placeholders. When real recordings (for example CC0 packs) replace them, add each one to the table above with its source and license before shipping.
