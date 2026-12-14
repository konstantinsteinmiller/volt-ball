// callouts.js — the comic voice. Short shouts and mutters pop up over the hero's head and comment on what just happened:
// a jagged starburst for the big moments, a speech bubble with a tail for the small ones, in a comic face.
//
//   one at a time        a louder one replaces a quieter one; a quieter one waits its turn out (it is dropped)
//   never a chatterbox   each kind has its own cool-down, and the small ones keep a gap between each other
//   cheap                each callout is painted once into a bitmap; every frame after that is one drawImage
//
// The words are i18n keys (volt.say.<kind>). `CALLOUTS` is the whole list.

export const CALLOUT_FONT = "'Bangers','Russo One','Segoe UI',system-ui,sans-serif";

/** priority: higher interrupts · cool: seconds before the same kind speaks again · style: how it is drawn */
export const CALLOUTS = {
  cranked: { pri: 5, cool: 2, style: 'burst', fill: '#ffd23a', ink: '#fffdf2', size: 46 },
  boom: { pri: 4, cool: 6, style: 'burst', fill: '#2fe6c8', ink: '#fffdf2', size: 40 },
  bye: { pri: 5, cool: 1, style: 'burst', fill: '#ff9d1e', ink: '#fffdf2', size: 38 },
  oof: { pri: 4, cool: 3, style: 'bubble', fill: '#fff4e0', ink: '#c2361f', size: 30 },
  ouch: { pri: 3, cool: 4, style: 'bubble', fill: '#fff4e0', ink: '#c2361f', size: 30 },
  low: { pri: 3, cool: 14, style: 'bubble', fill: '#dfe4ee', ink: '#3b4256', size: 26 },
  shiny: { pri: 4, cool: 1, style: 'burst', fill: '#b08bff', ink: '#fffdf2', size: 38 },
  open: { pri: 3, cool: 3, style: 'bubble', fill: '#fff4e0', ink: '#17796c', size: 28 },
  saved: { pri: 2, cool: 8, style: 'bubble', fill: '#fff4e0', ink: '#17796c', size: 28 },
  pow: { pri: 2, cool: 7, style: 'burst', fill: '#ff6a3d', ink: '#fffdf2', size: 34 },
  yum: { pri: 1, cool: 8, style: 'bubble', fill: '#fff4e0', ink: '#a86a00', size: 28 },
  whee: { pri: 1, cool: 9, style: 'bubble', fill: '#fff4e0', ink: '#6a3fd0', size: 28 },
  // (no voice clips for these three yet: `silent`)
  bside: { pri: 5, cool: 1, style: 'burst', fill: '#ffd23a', ink: '#fffdf2', size: 40, silent: true },
  core: { pri: 6, cool: 1, style: 'burst', fill: '#ffc21a', ink: '#fffdf2', size: 46, silent: true },
  // (white words in the ink outline, as every burst: the dark ink it had sank into its own outline — owner, 14 Dec 2026)
  woof: { pri: 4, cool: 2, style: 'burst', fill: '#1fb4dc', ink: '#fffdf2', size: 38, silent: true },
  nohit: { pri: 5, cool: 1, style: 'bubble', fill: '#fff4e0', ink: '#c2361f', size: 30, silent: true }
};
const LIFE = 1.15, SMALL_GAP = 1.6;
/** The Storm Flutter's taunt from the sky (roadmap #11): a speech bubble in the bird's own colours. */
export const TAUNT = { style: 'bubble', fill: '#fff1d6', ink: '#c2361f', size: 30 };

export const createCallouts = () => ({ cur: null, clock: 0, last: {}, quietUntil: 0 });

/** Ask for a callout. Returns true when it takes the stage. */
export const say = (c, kind) => {
  const def = CALLOUTS[kind];
  if (!def) return false;
  if (c.clock - (c.last[kind] ?? -99) < def.cool) return false;
  if (c.cur && CALLOUTS[c.cur.kind].pri >= def.pri && c.cur.age < 0.7) return false;
  if (def.pri <= 2 && c.clock < c.quietUntil) return false;
  c.last[kind] = c.clock; c.quietUntil = c.clock + SMALL_GAP;
  c.cur = { kind, age: 0, tilt: (c.clock * 7.3 % 1) * 0.22 - 0.11, img: null };
  return true;
};

export const updateCallouts = (c, dt) => {
  c.clock += dt;
  if (c.cur && (c.cur.age += dt) >= LIFE) c.cur = null;
};
export const clearCallout = (c) => { c.cur = null; };

const INK = '#0a0812';
const TAU = Math.PI * 2;

/** Paint one callout (box + words) into its own canvas, at 2x for crispness. (Also the flying boss's taunt: render.js drawFlyby.) */
export const bake = (def, text) => {
  const k = 2, size = def.size;
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `${size}px ${CALLOUT_FONT}`;
  const tw = Math.ceil(x.measureText(text).width);
  const bw = tw + size * 1.5, bh = size * (def.style === 'burst' ? 2.2 : 1.55);
  const W = bw + size * 1.2, H = bh + size * 1.2;
  c.width = Math.ceil(W * k); c.height = Math.ceil(H * k);
  x.scale(k, k); x.translate(W / 2, H / 2); x.lineJoin = 'round'; x.lineCap = 'round';
  if (def.style === 'burst') {
    const n = 14, spikes = () => {
      x.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * TAU, r = i % 2 ? 0.8 : 1.06 + ((i * 37) % 5) * 0.045;
        const px = Math.cos(a) * bw * 0.56 * r, py = Math.sin(a) * bh * 0.54 * r;
        if (i) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.closePath();
    };
    x.save(); x.translate(4, 5); spikes(); x.fillStyle = INK; x.fill(); x.restore(); // the comic drop shadow
    spikes(); x.fillStyle = def.fill; x.fill(); x.strokeStyle = INK; x.lineWidth = 4.5; x.stroke();
  } else {
    const r = bh / 2, path = () => {
      x.beginPath();
      x.moveTo(-bw / 2 + r, -bh / 2); x.lineTo(bw / 2 - r, -bh / 2); x.arc(bw / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
      x.lineTo(-bw * 0.04, bh / 2); x.lineTo(-bw * 0.2, bh / 2 + size * 0.5); x.lineTo(-bw * 0.18, bh / 2); // the tail
      x.lineTo(-bw / 2 + r, bh / 2); x.arc(-bw / 2 + r, 0, r, Math.PI / 2, -Math.PI / 2); x.closePath();
    };
    x.save(); x.translate(3, 4); path(); x.fillStyle = INK; x.fill(); x.restore();
    path(); x.fillStyle = def.fill; x.fill(); x.strokeStyle = INK; x.lineWidth = 4; x.stroke();
  }
  x.font = `${size}px ${CALLOUT_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (def.style === 'burst') {
    x.strokeStyle = INK; x.lineWidth = size * 0.22; x.strokeText(text, 0, size * 0.06);
  }
  x.fillStyle = def.ink; x.fillText(text, 0, size * 0.06);
  return { canvas: c, w: W, h: H };
};

/**
 * Over the hero's head, inside the view and under the HUD. `text(kind)` is the localised word; `calm` (reduced motion)
 * drops the bounce and the tilt.
 */
export const drawCallout = (ctx, c, player, view, text, calm) => {
  const cur = c.cur;
  if (!cur || !player) return;
  const def = CALLOUTS[cur.kind];
  cur.img ||= bake(def, text(cur.kind));
  const { canvas, w, h } = cur.img;
  const a = cur.age;
  const pop = calm ? 1 : a < 0.11 ? 0.3 + (a / 0.11) * 0.95 : a < 0.2 ? 1.25 - ((a - 0.11) / 0.09) * 0.25 : 1;
  const out = a > LIFE - 0.16 ? Math.max(0, (LIFE - a) / 0.16) : 1;
  const half = w / 2 + 6;
  let x = player.cx + (def.style === 'bubble' ? w * 0.18 : 0), y = player.y - h / 2 - 6 - (calm ? 0 : Math.min(1, a) * 8);
  if (view) {
    x = Math.max(view.camX + half, Math.min(view.camX + view.w - half, x));
    y = Math.max(view.camY + h / 2 + 76 / (view.scale || 1), Math.min(view.camY + view.h - h / 2, y)); // never under the HUD
  }
  ctx.save();
  ctx.translate(x, y);
  if (!calm) ctx.rotate(cur.tilt + (def.style === 'burst' ? Math.sin(a * 38) * 0.035 * Math.max(0, 1 - a * 2) : 0));
  const s = pop * (0.55 + 0.45 * out);
  ctx.scale(s, s);
  ctx.globalAlpha = out;
  ctx.drawImage(canvas, -w / 2, -h / 2, w, h);
  ctx.restore();
};
