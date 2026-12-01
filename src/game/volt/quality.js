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
// #perf-2 (owner's decision, 2026-12-01): a phone KNOWN to be very weak (weak GPU, software renderer, WebGL 1 only, little memory) starts
// at the 2x cap straight away instead of waiting to be measured slow, and keeps one spark in three; a mid-range phone keeps the full look
// with half the sparks. The Full setting overrides all of it.

/** Software rasterisers (what a blocklisted GPU falls back to; WARP is Windows' own). */
export const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render|lavapipe|\bwarp\b/i;

/** GPUs that cannot fill a phone or laptop screen several times a frame: entry-level and pre-2018 parts. */
export const WEAK_GPU = [
  /mali[- ]?(4\d\d|t\d{3})/i, /mali[- ]?g(31|51|52)\b/i,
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

export const WATCH = { warmMs: 1500, windowMs: 1500, minFrames: 3, stallMs: 3000, slowMs: 40, verySlowMs: 80 };
/** The second step: under 20 fps with reduced effects already on. */
export const TOO_SLOW = { slowMs: 50, verySlowMs: 100 };
/** Canvas pixels per CSS pixel: the screen's own up to 3, or capped at 2 on a device that is too slow. */
export const FULL_DPR = 3;
export const SLOW_DPR = 2;
export const canvasDpr = (device, lowRes) => Math.min(device || 1, lowRes ? SLOW_DPR : FULL_DPR);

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
