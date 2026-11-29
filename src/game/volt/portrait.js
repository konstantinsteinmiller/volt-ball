// portrait.js — a portrait phone sees a tall slice of the stage: much of it is open sky above the platforms.
// Sky drones fill it: floating foes drifting above the route, in reach of a jump and a shot, never inside a wall.
// Pure and deterministic (positions come from the stage geometry, not a random draw), so a replay matches.

const DRONE = { w: 40, h: 40 };

const hitsSolid = (solids, x, y, w, h) => solids.some((s) => s.x < x + w && s.x + s.w > x && s.y < y + h && s.y + s.h > y);

/** Highest solid surface under x (smaller y = higher), or null when nothing is there. */
const surfaceAt = (solids, x) => {
  let top = null;
  for (const s of solids) if (s.x <= x && s.x + s.w >= x && (top == null || s.y < top)) top = s.y;
  return top;
};

/** The extra floating foes for a portrait view of `world`: one every ~620 units along the route, 190-330 above the surface. */
export const skyDrones = (world) => {
  if (world.boss || !world.w || world.w < 2000) return [];
  const solids = world.solids ? world.solids() : world.platforms;
  const out = [];
  const spawnX = world.spawn?.x ?? 0, exitX = world.exit ? world.exit.x : world.w;
  let k = 0;
  for (let x = 900; x < world.w - 500; x += 620, k++) {
    if (Math.abs(x - spawnX) < 500 || Math.abs(x - exitX) < 400) continue;
    if (world.level?.towers?.some((t) => x > t.x - 200 && x < t.x + t.w + 200)) continue; // a tower brings its own foes
    if (world.enemies.some((e) => Math.abs(e.x - x) < 300 && e.y < 560)) { /* an existing foe nearby: keep the sky readable */ if (world.enemies.some((e) => Math.abs(e.x - x) < 260 && e.type === 'float')) continue; }
    const surf = surfaceAt(solids, x);
    if (surf == null) continue;
    const lift = 190 + (k % 3) * 70;
    const y = Math.max(160, surf - lift - DRONE.h); // never up under the HUD rows
    const x1 = x - 110, x2 = x + 110;
    if (hitsSolid(solids, x1, y - 30, x2 - x1 + DRONE.w, DRONE.h + 60)) continue;
    out.push({ x, y, w: DRONE.w, h: DRONE.h, type: 'float', x1, x2, baseY: y, baseX: x, sky: true });
  }
  return out;
};
