// art.js — the Storm Ink art layer (art-generation-pipeline, LOADING.md).
//
// Painted sprites stand IN FRONT of the procedural drawing; every miss falls back
// to it. The index (art-index.json, written by scripts/art/volt/slice.mjs) is
// imported at build time, so the engine only ever requests a sprite that shipped:
// no 404 can reach a portal's QA console.
//
// Three layers of switch, most specific first:
//   URL      ?art=off | ?art=on        remembered on this device (localStorage volt_art)
//   console  __art.off() / __art.on()  live, no reload
//   build    VITE_ENABLE_ART_OVERRIDES=false  the kill switch for a whole build
//
// The motion stays code (ANIMATE.md): one painted body per STATE, and the engine's
// squash, stretch, bob, arcs and bursts animate it.

import INDEX from './art-index.json';

const KEY = 'volt_art';
const buildOn = (() => { try { return import.meta.env?.VITE_ENABLE_ART_OVERRIDES !== 'false'; } catch { return true; } })();

const readFlag = () => {
  try {
    const q = new URLSearchParams(globalThis.location?.search || '').get('art');
    if (q === 'on' || q === 'off') { globalThis.localStorage?.setItem(KEY, q); return q === 'on'; }
    const v = globalThis.localStorage?.getItem(KEY);
    if (v === 'on' || v === 'off') return v === 'on';
  } catch { /* storage blocked: fall through */ }
  return true;
};

export const ART = { on: buildOn && readFlag(), base: '/' };
try { ART.base = import.meta.env?.BASE_URL || '/'; } catch { /* plain node */ }

const cache = new Map();

// A URL handed to CSS must be absolute: portal builds use a relative base ('./'),
// and a relative url() inside a custom property resolves against the STYLESHEET's
// folder (assets/), so every painted UI piece 404'd on those builds.
export const fromPage = (path, base = globalThis.document?.baseURI) => (base ? new URL(path, base).href : path);

/**
 * The painted sprite for `key` ('hero/idle', 'enemy/patrol', …) once it has
 * loaded, else null (the caller draws its procedural fallback). The first call
 * starts the load; nothing is ever requested for a key the index does not list.
 */
const request = (key, priority) => {
  if (!ART.on) return null;
  const meta = INDEX[key];
  if (!meta) return null;
  let e = cache.get(key);
  if (!e) {
    if (typeof Image === 'undefined') return null;
    e = { img: new Image(), ok: false, meta };
    e.img.decoding = 'async';
    if (priority) e.img.fetchPriority = priority; // 'high' for a stage being entered, 'low' for what can wait
    e.img.onload = () => { e.ok = true; };
    e.img.src = `${ART.base}images/art/${key}.webp`;
    cache.set(key, e);
  }
  return e;
};

/** Keys a draw asked for before their painting was in (a pop-in); read by __art.status(). */
const misses = new Set();

/**
 * The painted sprite for `key` once it has loaded, else null (the caller draws its
 * procedural fallback). Asking starts the load.
 */
export const sprite = (key) => {
  const e = request(key);
  if (!e) return null;
  if (e.ok) return e;
  misses.add(key);
  return null;
};

/** The URL of a shipped painted sprite (for DOM use: cards, portraits), or null. */
export const artUrl = (key) => (ART.on && INDEX[key] ? fromPage(`${ART.base}images/art/${key}.webp`) : null);

export const artKeys = () => Object.keys(INDEX);

/** Is every one of `keys` already in (or failed for good)? A stage change waits only when the answer is no. */
export const artReady = (keys) => !ART.on || keys.every((k) => {
  if (!INDEX[k]) return true;
  const e = cache.get(k);
  return !!e && (e.ok || e.img.complete);
});

/** Resolves once `key` is in and drawable (or has failed: the procedural drawing stands in). */
const loaded = (key, priority) => {
  const e = request(key, priority);
  if (!e || e.ok) return Promise.resolve();
  return new Promise((resolve) => {
    const img = e.img;
    const done = () => { if (img.naturalWidth) e.ok = true; resolve(); };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
    if (img.complete) done();
  });
};

/**
 * Load `keys`, `width` at a time (all at once starves the stage that is waiting),
 * reporting how many of them are in. Resolves when every one is in or has failed.
 */
export const loadArt = async (keys, onProgress, width = 8, priority) => {
  let next = 0, done = 0;
  const total = keys.length;
  const worker = async () => {
    while (next < total) {
      await loaded(keys[next++], priority);
      onProgress?.(++done, total);
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, total) }, worker));
};

/**
 * Draw sprite `e` centred on (x, y) at `scale` (world units per sprite pixel),
 * flipped when it faces the other way than `facing` (+1 right, -1 left).
 * anchor 'centre' | 'feet' (y is then the ground line under it).
 */
export const drawSprite = (ctx, e, x, y, scale, facing = 1, anchor = 'centre') => {
  const w = e.meta.w * scale, h = e.meta.h * scale;
  const native = e.meta.faces === 'left' ? -1 : 1;
  const flip = e.meta.faces !== 'front' && facing !== native;
  ctx.save();
  ctx.translate(x, anchor === 'feet' || anchor === 'bottom' ? y - h / 2 : y); // ('bottom' = 'feet': y is the lower edge; it was silently centred before)
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(e.img, -w / 2, -h / 2, w, h);
  ctx.restore();
};

/**
 * A painted BAND (a strip painted edge to edge, its ends cut flat: fx/beam-1, fx/laser, fx/hp-frame) laid from x0 to x1,
 * centred on yC, `h` tall: tiles of the painting, every second one mirrored so the seams meet themselves, shifted by
 * `scroll` world units (a beam's energy runs along it). Clipped to the span. false = not painted (the caller draws).
 */
export const drawBand = (ctx, key, x0, x1, yC, h, scroll = 0) => {
  const s = sprite(key);
  if (!s || !(h > 0)) return false;
  const lo = Math.min(x0, x1), hi = Math.max(x0, x1), tw = s.meta.w * (h / s.meta.h);
  if (!(tw > 1) || hi - lo < 1) return true;
  ctx.save(); ctx.beginPath(); ctx.rect(lo, yC - h / 2 - 1, hi - lo, h + 2); ctx.clip();
  const off = ((scroll % (tw * 2)) + tw * 2) % (tw * 2); // a whole mirrored pair, so the flip pattern never jumps
  let i = Math.floor((lo - off) / tw);
  for (let x = off + i * tw; x < hi; x += tw, i++) {
    if (i & 1) { ctx.save(); ctx.translate(x + tw, 0); ctx.scale(-1, 1); ctx.drawImage(s.img, 0, yC - h / 2, tw + 0.5, h); ctx.restore(); }
    else ctx.drawImage(s.img, x, yC - h / 2, tw + 0.5, h);
  }
  ctx.restore();
  return true;
};

/** A white hit flash over a sprite: the same draw, additive, at `amount` (0..1). */
export const flashSprite = (ctx, e, x, y, scale, facing, anchor, amount) => {
  if (amount <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, amount);
  drawSprite(ctx, e, x, y, scale, facing, anchor);
  ctx.restore();
};

/**
 * Skin the F-components with the painted UI kit (src/assets/css/art-ui.sass):
 * set <html class="art-ui"> and hand the sheet's pieces to CSS as --art-<piece>.
 * Only when the art layer is on AND the kit shipped; otherwise the tech plates stay.
 */
const UI_PIECES = ['btn-primary', 'btn-secondary', 'btn-danger', 'plaque', 'corner', 'close', 'socket', 'ribbon', 'divider', 'bar', 'stud', 'gem'];
export const applyArtUi = () => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const has = ART.on && UI_PIECES.every((k) => INDEX[`ui/${k}`]);
  root.classList.toggle('art-ui', has);
  if (has) for (const k of UI_PIECES) root.style.setProperty(`--art-${k}`, `url("${fromPage(`${ART.base}images/art/ui/${k}.webp`)}")`);
};

if (typeof window !== 'undefined') {
  window.__art = {
    on: () => { ART.on = true; try { localStorage.setItem(KEY, 'on'); } catch { /* ignore */ } applyArtUi(); },
    off: () => { ART.on = false; try { localStorage.setItem(KEY, 'off'); } catch { /* ignore */ } applyArtUi(); },
    status: () => ({ on: ART.on, sprites: Object.keys(INDEX).length, loaded: [...cache.values()].filter((e) => e.ok).length, misses: [...misses] }),
    clearMisses: () => misses.clear()
  };
}
