/**
 * ─── Volt Ball — preview-video configuration ───────────────────────────
 *
 *   pnpm preview:video                          # every format, every scenario
 *   pnpm preview:video --formats 10s            # the 10 s pair only
 *   pnpm preview:video --only-setup             # stop on the opening frame (the authoring loop)
 *   pnpm preview:video --keep-frames            # keep the PNGs for scrubbing / contact sheets
 *   pnpm preview:video --help
 *
 * Output — one folder per quality, each a complete, uniformly named set:
 *   preview-videos/lossless/<scenario>-<format>-<orientation>-<W>x<H>.mp4 (+ .png poster)
 *   preview-videos/high/…     the same clips as upload-ready H.264 4:2:0
 *
 * The clip is the game's own best minute: the first boss fought from the perch — charge, the Max Power beam, armor plates tearing off,
 * the refuel capsules arcing home — to the kill and the new-weapon result. It is driven through the debug handle `window.__prism`
 * (game.js installDebugApi) and recorded WITH the interface: the Volt bar and the boss armor bar are why the premise reads at a glance.
 */

export default {
  // The port-ownership check: the served <title> must contain this.
  title: 'Volt Ball',

  // The DEV server (the recording never depends on a portal build). Its own port and its own dependency pre-bundle, so the `pnpm dev` already running
  // is never re-bundled under its feet. `node vite.js` rather than `pnpm exec vite`: the latter hangs on this machine.
  server: {
    mode: 'dev',
    port: 5796,
    command: 'node',
    args: ['node_modules/vite/bin/vite.js', '--port', '{port}', '--strictPort'],
    env: { VITE_CACHE_DIR: 'node_modules/.vite-preview' },
    // The recording page never hears HMR: a file written by another session mid-take must not reload it.
    hotReload: false
  },

  // ── The deliverables ──
  //
  // Output PIXELS; the game lays out for width/dpr x height/dpr CSS px. Portrait is a 360x640 phone, landscape a 640x360 phone held sideways
  // (the HUD becomes two columns around the table). Both at dpr 2: the render pins its own pixel ratio to the display's, never below it.
  formats: {
    '10s': {
      durationMs: 10_000,
      urlParams: { tier: 'high', watch: '0' },
      orientations: {
        portrait: { width: 720, height: 1280, dpr: 2, isMobile: true, hasTouch: true },
        landscape: { width: 1280, height: 720, dpr: 2, isMobile: true, hasTouch: true }
      }
    },
    // A different story, not a longer one: the whole first boss at its shipping 4 plates, to the result card.
    '30s': {
      durationMs: 30_000,
      urlParams: { tier: 'high', watch: '0' },
      orientations: {
        portrait: { width: 1080, height: 1920, dpr: 3, isMobile: true, hasTouch: true },
        landscape: { width: 1920, height: 1080, dpr: 3, isMobile: true, hasTouch: true }
      },
      scenarios: { success: 'success-30s' }
    },
    // The CrazyGames upload (`pnpm preview:video:cg`): 15-20 s, 1080p, no sound, opening on the cover, never fast-forwarded (see
    // scenarios/cg.mjs). Landscape 16:9 and portrait 2:3 as the docs ask; `tall` is the same take at 9:16 for a form that wants that.
    crazygames: {
      durationMs: 18_500,
      quality: ['high'],
      urlParams: { tier: 'high', watch: '0' },
      orientations: {
        landscape: { width: 1920, height: 1080, dpr: 3, isMobile: true, hasTouch: true },
        portrait: { width: 1080, height: 1620, dpr: 2, isMobile: true, hasTouch: true },
        tall: { width: 1080, height: 1920, dpr: 3, isMobile: true, hasTouch: true }
      },
      scenarios: { success: 'cg' }
    }
  },
  scenarios: ['success'],

  fps: 30,
  //   lossless — `-qp 0 -pix_fmt yuv444p`: the master. Big, and Safari and QuickTime will not play 4:4:4.
  //   high     — CRF 14, yuv420p, High profile: the "MP4 · H.264" upload.
  quality: ['lossless', 'high'],
  outDir: 'preview-videos',
  capture: 'virtual',
  seedRandom: 7,

  // The interface stays on (see the header): no clean feed.
  clean: { enabled: false, keep: [], hide: [], suppressCanvasText: false, urlParams: {} },

  // The forced dark-mode guard never starts. (Each format also pins the render: the high tier and no tier watchdog — a recording machine has
  // no GPU, so the watchdog would otherwise drop the look to low mid-take.)
  urlParams: { darkguard: 'off' },

  // Every capture is English, whatever language the recording machine runs.
  locale: 'en-US',

  async onPageReady() {}
}
