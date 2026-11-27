// The predecessor's atmospheric playlist. Volt Ball plays its own composed music (game/audio/music.ts), so the three recordings
// (2.4 MB) are parked under src/assets/ (with the predecessor's other files) and NOT bundled: these are plain names, never imported as assets. The legacy
// MusicDeck still reads them, which keeps its tests meaningful.
export const ATMOS_URLS: string[] = ['atmos-cloister.ogg', 'atmos-crossing.ogg', 'atmos-hearth.ogg']
/** The track a first-time player always hears first. */
export const FIRST_ATMOS_URL: string = 'atmos-crossing.ogg'
