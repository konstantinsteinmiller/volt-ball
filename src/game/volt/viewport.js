// viewport.js — how much of the level a window shows (roadmap #2). The view always scales to the window: a window that
// gets narrower zooms out instead of cutting the sides off. What stays in view is a slice of the level that depends
// only on the window's shape, never on its size.
//
//   wide (4:3 and up)    at least VIEW_W units across, and VIEW_H tall when the shape allows
//   portrait phone       NARROW_W units across (a thumb-sized hero; the open sky above shows what is coming)
//   in between           eased from one to the other, so dragging a window never makes the view jump

export const VIEW_H = 640;
export const VIEW_W = 1060;
export const NARROW_W = 480;
/** a portrait boss room pulls back at least this far, and as far as the second (the whole arena) when hero and
 *  boss stand far apart: a boss cut by the screen edge is worse than a smaller ball */
export const PORTRAIT_BOSS_W = 620;
export const PORTRAIT_BOSS_MAX = 1400;
/** the room left beside the outer one of the two */
export const PORTRAIT_BOSS_PAD = 50;
/** how far a tall screen's camera may look below the level, as a share of the view: the bottom strip belongs to the touch
 *  buttons, and a camera that stopped at the level's floor put the hero level with them */
export const PORTRAIT_FLOOR_ROOM = 0.16;
const FROM = 0.65, TO = 1.35; // width / height

export const wantedWidth = (cssW, cssH) => {
  const k = Math.max(0, Math.min(1, (cssW / cssH - FROM) / (TO - FROM)));
  return NARROW_W + (VIEW_W - NARROW_W) * k * k * (3 - 2 * k);
};

/** CSS pixels per world unit. */
export const fitScale = (cssW, cssH) => Math.min(cssH / VIEW_H, cssW / wantedWidth(cssW, cssH));
