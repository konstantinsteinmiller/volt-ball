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

/**
 * The painted sprite for `key` ('hero/idle', 'enemy/patrol', …) once it has
 * loaded, else null (the caller draws its procedural fallback). The first call
 * starts the load; nothing is ever requested for a key the index does not list.
 */
export const sprite = (key) => {
  if (!ART.on) return null;
  const meta = INDEX[key];
  if (!meta) return null;
  let e = cache.get(key);
  if (!e) {
    if (typeof Image === 'undefined') return null;
    e = { img: new Image(), ok: false, meta };
    e.img.decoding = 'async';
    e.img.onload = () => { e.ok = true; };
    e.img.src = `${ART.base}images/art/${key}.webp`;
    cache.set(key, e);
  }
  return e.ok ? e : null;
};

/** Start loading every sprite of a kind (or all), so the first frame of a stage has its art. */
export const preloadArt = (kinds) => {
  if (!ART.on) return;
  for (const key of Object.keys(INDEX)) if (!kinds || kinds.includes(key.split('/')[0])) sprite(key);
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
  ctx.translate(x, anchor === 'feet' ? y - h / 2 : y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(e.img, -w / 2, -h / 2, w, h);
  ctx.restore();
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
  if (has) for (const k of UI_PIECES) root.style.setProperty(`--art-${k}`, `url("${ART.base}images/art/ui/${k}.webp")`);
};

if (typeof window !== 'undefined') {
  window.__art = {
    on: () => { ART.on = true; try { localStorage.setItem(KEY, 'on'); } catch { /* ignore */ } applyArtUi(); },
    off: () => { ART.on = false; try { localStorage.setItem(KEY, 'off'); } catch { /* ignore */ } applyArtUi(); },
    status: () => ({ on: ART.on, sprites: Object.keys(INDEX).length, loaded: [...cache.values()].filter((e) => e.ok).length })
  };
}
