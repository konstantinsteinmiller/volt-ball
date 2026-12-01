// clearance.js — a floating slab or lift never touches the pillar beside it. A platform pressed into (or hairline-close to) a wall reads as
// a mistake: its end vanishes into the stone and the crack between them is too narrow to be anything but a trap for a jump. Every stage runs
// through here once, after it is cut: a narrow slab is moved away until WALL_GAP of air shows (a lift is paired with a ledge, so the pillar beside it is pared back instead), a wide
// floor-like slab that runs into a pillar is cut back to the pillar's face. Slabs built flush against a wall (gap 0: a ledge of a tower room)
// are the design and stay, and so does the inside of a tower room (towers.js lays its ledges out against the walls on purpose).
export const WALL_GAP = 70;
const THIN = 30;     // a slab: not a block of ground
const PILLAR_W = 200; // a wall or pillar: narrower than this and tall; wider blocks are ground, which slabs may sit in or on
const WIDE = 300;    // a slab this wide is a floor: it is cut, never moved

/** @returns {{ id: number, kind: string, x: number, y: number, by: number }[]} the changes made (the test reads them) */
export const clearWalls = (level) => {
  const P = level.platforms || [], done = [];
  const walls = P.filter((w) => !w.move && w.w <= PILLAR_W && w.h >= 100);
  for (const s of P) {
    if (s.wall || s.h > THIN || s.bside || (level.towers || []).some((t) => s.x >= t.x - 40 && s.x <= t.x + t.w + 40)) continue;
    const x0 = Math.min(s.x, s.move?.x2 ?? s.x), x1 = Math.max(s.x, s.move?.x2 ?? s.x) + s.w;
    const y0 = Math.min(s.y, s.move?.y2 ?? s.y), y1 = Math.max(s.y, s.move?.y2 ?? s.y) + s.h;
    for (const w of walls) {
      if (w === s || Math.min(y1, w.y + w.h) - Math.max(y0, w.y) <= 0 || w.h < s.h * 3) continue;
      const gapR = w.x - x1, gapL = x0 - (w.x + w.w);
      const buried = x0 < w.x + w.w && x1 > w.x;
      if (!buried && !(gapR > 0 && gapR < WALL_GAP) && !(gapL > 0 && gapL < WALL_GAP)) continue;
      const fromRight = buried ? (x0 + x1) / 2 < w.x + w.w / 2 : gapR > 0 && gapR < WALL_GAP;
      if (s.w >= WIDE && !s.move) { // a floor: cut to the face
        const cut = fromRight ? x1 - w.x : w.x + w.w - x0;
        if (cut <= 0 || cut >= s.w * 0.5) continue;
        if (!fromRight) s.x += cut; s.w -= cut;
        done.push({ id: level.id, kind: 'cut', x: s.x, y: s.y, by: cut });
      } else if (s.move && !buried && w.w - (WALL_GAP - (fromRight ? gapR : gapL)) >= 60) { // a lift is paired with its ledge: the pillar gives way
        const need = WALL_GAP - (fromRight ? gapR : gapL);
        if (fromRight) { w.x += need; w.w -= need; } else w.w -= need;
        done.push({ id: level.id, kind: 'pare', x: w.x, y: w.y, by: need });
      } else {
        const by = fromRight ? -(x1 - w.x + WALL_GAP) : (w.x + w.w + WALL_GAP) - x0;
        s.x += by; if (s.move) s.move.x2 += by;
        done.push({ id: level.id, kind: 'move', x: s.x, y: s.y, by });
      }
      break;
    }
  }
  return done;
};
