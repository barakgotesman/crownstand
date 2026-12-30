/** The part of ZzFX this project uses. The package ships no types. */
declare module 'zzfx' {
  export const ZZFX: {
    /** Samples per second of the generated sound. */
    sampleRate: number
    /** Builds the samples of a sound from ZzFX parameters without playing it. */
    buildSamples(...parameters: number[]): number[]
  }
}
