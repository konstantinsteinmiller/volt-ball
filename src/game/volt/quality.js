// quality.js — the "reduced effects" tier for weak devices. The full look stays exactly as it is; the low tier draws
// less (no blur glow, a still background, a simpler ball glow, half the sparks) and plays identically.
//
// Resolution (owner's decision, 2026-11-29): a device that still runs under 20 fps WITH reduced effects may also drop
// to 2 canvas pixels per CSS pixel. That is the only case: never lower than 2, never under the Full setting, and a
// screen of 2x or less is always drawn at its own resolution.
//
// Who gets it, when the setting is Auto:
//   at boot   a device whose graphics are known to be weak: a software renderer, an old or entry-level GPU,
//             WebGL 1 only, a low-memory phone, a basic Chromebook
//   in play   a device that measures slow: median frame above 40 ms (under 25 fps)
// A drop found in play is remembered, and never undone by itself (picking Auto again clears it).
//
// #perf-3 (owner's decision, 2026-12-03, after a 0.7.1 playtest on a Mali-G71 phone at 3–11 fps): a device STILL under 15 fps with
// reduced effects steps further down — 1.5 then 1 canvas pixel per CSS pixel (a screen of 1.75 never reached the old 2x cap) — and
// one still under 12 fps at its lowest resolution gets the MINIMUM tier (render.js: at most 30 frames a second, no screen-wide
// glows, a quarter of the sparks). The Mali-G56/G57 and the first Bifrost parts (G71/G72/G76) count as weak GPUs from the start.
//
// #perf-4 (0.7.5 mobile fit test, report action 2: 60 % of the phones flagged weak-gpu, and the first 60 s decide the funnel):
// the target is 30 fps, not 20 / 15 / 12 — every step down fires under ~28 fps (the minimum tier under 25), each watch judges
// 1 s windows after a 1 s warm-up, so a slow device has reached its last tier by ~10-12 s instead of ~60; and a phone KNOWN to be
// very weak starts at the 1.5x step with reduced effects (owner's call through the report: below the screen's own ratio, like
// #perf-3's measured steps).
//
// #perf-5 (owner, 4 Dec 2026: "30 fps on all devices"; the 0.8.1 playtest's Adreno 506 at 1.75 ran 4-8 fps, then 16-20, then 2-5
// at the double-jump lesson): measured on an emulated weak phone (software canvas, CPU throttled), the frame is PIXELS — the JS
// and the draw calls are a small part, and 1x draws 40-60 % more frames than 1.5x. So a phone known to be very weak starts at 1x
// (its css area is what it draws), and the lesson overlay draws at the game canvas's own ratio (it drew 3x the game's pixels).

// #perf-2 (owner's decision, 2026-12-01): a phone KNOWN to be very weak (weak GPU, software renderer, WebGL 1 only, little memory) starts
// at the 2x cap straight away instead of waiting to be measured slow, and keeps one spark in three; a mid-range phone keeps the full look
// with half the sparks. The Full setting overrides all of it.

/** Software rasterisers (what a blocklisted GPU falls back to; WARP is Windows' own). */
export const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render|lavapipe|\bwarp\b/i;

/** GPUs that cannot fill a phone or laptop screen several times a frame: entry-level and pre-2018 parts. */
export const WEAK_GPU = [
  /mali[- ]?(4\d\d|t\d{3})/i, /mali[- ]?g(31|51|52|56|57|71|72|76)\b/i,
  /adreno[^0-9]{0,8}[345]\d\d\b/i,
  /powervr (sgx|rogue ge)/i, /videocore/i, /tegra [234]\b/i,
  /intel.{0,40}(gma|hd graphics (2000|2500|3000|4000|4200|4400|4600|[45]\d\d)\b|uhd graphics 6(00|05)\b)/i,
  /intel\(r\) hd graphics(?! \d)/i,
  /radeon (hd [2-6]\d{3}|r[34] graphics)/i, /geforce (8|9|[1-6]\d{2})(m|gt|gs)?\b/i
];

/** A Chromebook with graphics like these is not a basic one. */
const STRONG_GPU = /iris|\bxe\b|\barc\b|geforce (rtx|gtx)|radeon (rx|780m|680m)|apple/i;

/**
 * The verdict from what the device says about itself, or null when nothing marks it as weak.
 * @param {{ renderer?: string, caveat?: boolean, webgl?: number, ua?: string, memory?: number, cores?: number }} d
 */
export const weakReason = (d) => {
  const gpu = d.renderer || '', ua = d.ua || '';
  if (SOFTWARE_GPU.test(gpu) || d.caveat) return 'software-gpu';
  if (WEAK_GPU.some((r) => r.test(gpu))) return 'weak-gpu';
  if (d.webgl === 1) return 'webgl1-only';
  if (d.memory && d.memory <= 2) return 'low-memory';
  const phone = /Android|iPhone|iPod|Mobile/i.test(ua);
  if (phone && d.memory && d.memory <= 3) return 'low-memory';
  if (/\bCrOS\b/.test(ua) && !STRONG_GPU.test(gpu) && ((d.cores || 8) <= 4 || (d.memory || 8) <= 4)) return 'basic-chromebook';
  return null;
};

const PHONE = /Android|iPhone|iPod|Mobile/i;
/** A phone whose graphics are known to be weak: it starts at 2 canvas pixels per CSS pixel and thins the sparks to a third (#perf-2). */
export const veryWeakPhone = (d) => PHONE.test(d.ua || '') && ['software-gpu', 'weak-gpu', 'webgl1-only', 'low-memory'].includes(weakReason(d));
/** A mid-range phone (few cores or little memory): the full look with half the sparks. */
export const mediumPhone = (d) => PHONE.test(d.ua || '') && ((d.cores || 8) <= 6 || (d.memory || 8) <= 4);
/** How many sparks are dropped between two that are kept: 0 none, 1 every other, 2 two of three. */
export const sparkThinning = (d, lite) => (lite ? (veryWeakPhone(d) ? 2 : 1) : mediumPhone(d) ? 1 : 0);

/** Ask the browser about itself. Throwaway WebGL contexts, released at once; every failure counts as "unknown". */
export const readDevice = () => {
  const d = { renderer: '', caveat: false, webgl: 0, ua: '', memory: 0, cores: 0 };
  try {
    d.ua = navigator.userAgent; d.memory = navigator.deviceMemory || 0; d.cores = navigator.hardwareConcurrency || 0;
    const c = document.createElement('canvas');
    const gl2 = c.getContext('webgl2');
    const gl = gl2 || document.createElement('canvas').getContext('webgl');
    if (!gl) return d;
    d.webgl = gl2 ? 2 : 1;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    d.renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (!SOFTWARE_GPU.test(d.renderer)) { // Firefox hides the name: ask whether it would be slow
      const strict = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
      d.caveat = !strict;
      strict?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* an unknown device is judged by its frame times */ }
  return d;
};

export const WATCH = { warmMs: 1000, windowMs: 1000, minFrames: 3, stallMs: 3000, slowMs: 36, verySlowMs: 66 };
/** The second step: under ~28 fps with reduced effects already on (a screen denser than 2x drops to 2x). (#perf-4: was 20 fps) */
export const TOO_SLOW = { slowMs: 36, verySlowMs: 66 };
/** Below 2x: a device still under ~28 fps (1.5x, then 1x). (#perf-4: was 15 fps; the name stays for its callers) */
export const UNDER_15 = { slowMs: 36, verySlowMs: 80 };
/** The minimum tier: still under 25 fps at the lowest resolution. (#perf-4: was 12 fps) */
export const UNDER_12 = { slowMs: 40, verySlowMs: 100 };
/** The resolution step a phone known to be very weak starts at: 1x (#perf-5). (#perf-4: 1.5x; before that 2x.) */
export const WEAK_PHONE_STEP = 3;
/** Canvas pixels per CSS pixel at each resolution step: the screen's own (up to 3), then capped at 2, 1.5 and 1. */
export const RES_CAPS = [3, 2, 1.5, 1];
export const FULL_DPR = RES_CAPS[0];
export const SLOW_DPR = RES_CAPS[1];
/** `step`: 0..3 (a boolean from older callers counts as step 1). */
export const canvasDpr = (device, step) => Math.min(device || 1, RES_CAPS[Math.max(0, Math.min(RES_CAPS.length - 1, Number(step) | 0))]);
/** The next step that really draws fewer pixels on this screen, or null at the floor (a 1.75 screen goes 0 → 2 → 3: 1.5, then 1). */
export const nextResStep = (step, device) => {
  const now = canvasDpr(device, step);
  for (let s = (step | 0) + 1; s < RES_CAPS.length; s++) if (canvasDpr(device, s) < now - 0.01) return s;
  return null;
};
/** How slow is too slow to take step `next` (to 2x: under 20 fps; below 2x: under 15). */
export const limitsForStep = (next) => (next <= 1 ? TOO_SLOW : UNDER_15);

/**
 * Judges live play by the median of each window (a page-build hitch is one long frame, not a slow device).
 * `frame(dtSeconds)` returns true exactly once: two windows in a row over the limit, or one far over it.
 */
export const createSlowWatch = (limits = WATCH) => {
  const buf = new Float32Array(256);
  let warm = 0, ms = 0, n = 0, strikes = 0, done = false;
  return {
    get done() { return done; },
    frame(dt) {
      const t = dt * 1000;
      if (done) return false;
      if (t > WATCH.stallMs) { ms = 0; n = 0; return false; } // a hidden tab or a stall, not the device's pace
      if (warm < WATCH.warmMs) { warm += t; return false; }
      if (n < buf.length) buf[n++] = t;
      ms += t;
      if (ms < WATCH.windowMs || n < WATCH.minFrames) return false;
      const median = buf.subarray(0, n).sort()[n >> 1];
      ms = 0; n = 0;
      strikes = median > limits.slowMs ? strikes + 1 : 0;
      done = strikes >= 2 || median > limits.verySlowMs;
      return done;
    }
  };
};

/**
 * The setting decides; Auto looks at the device and at what was already learnt about it.
 * `?lite=1` / `?lite=0` in the address forces a tier for testing.
 */
export const forcedTier = (search) => { const m = /[?&]lite=([01])\b/.exec(search); return m ? m[1] === '1' : null; };

export const startsLite = ({ setting = 'auto', autoLite = false, search = '', device = readDevice } = {}) => {
  const forced = forcedTier(search);
  if (forced !== null) return forced;
  if (setting === 'lite') return true;
  if (setting === 'full') return false;
  return autoLite || weakReason(device()) !== null;
};

/**
 * #perf-6 (perf-30fps-guide.md step 4): should a weak phone be held at a steady 30? Fed the interval between rAF ticks (ms);
 * true once, after 2 s of frames, when their running average is slower than 45 fps (22 ms): a phone that draws an uneven
 * 30-45 then draws an even 30 (a 33 ms beat; the time it frees goes to the sim and the browser). Gaps over 200 ms (a hidden tab,
 * a stage load) are not frames.
 */
export const PACE_FROM_MS = 22;
export const createPaceWatch = (from = PACE_FROM_MS) => {
  let n = 0, avg = 0;
  return {
    frame(ms) {
      if (!(ms > 0 && ms < 200)) return false;
      avg = avg ? avg * 0.95 + ms * 0.05 : ms;
      return ++n > 120 && avg > from;
    }
  };
};
