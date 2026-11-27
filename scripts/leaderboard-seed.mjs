/**
 * ─── The seeded board, for the builds that can never gain a player ──────────
 *
 * Poki forbids every external runtime request, Yandex rejects third-party
 * storage URLs at moderation, and the Playgama archive is also the YouTube
 * Playables submission, which allows no external server calls. Those builds
 * ship `VITE_LEADERBOARD_URL` empty: they cannot READ the live board and, more
 * to the point, they can never WRITE to it. Their baked copy is not a stale
 * snapshot of a living board — it is the whole board, for the life of the
 * build, and nobody playing it will ever appear on it.
 *
 * Seeding it from the live board would not work either: a live board is a
 * record of everyone who ever opened the game once — a survivorship sample,
 * frozen with whatever skew it had on build day. So this generates the board
 * from a stated RETENTION CURVE instead. It is modelled data, and it says so in
 * the file it writes (`source: 'seeded:retention-curve'`).
 *
 * NO NAMES. This game shows the player a rank and a population — "#1,130 of
 * 15,876" — and never a list, so the seeded board publishes no rows at all.
 * Nobody invented is ever shown as a real player.
 *
 * ── Determinism is the point ──
 *
 * There is no randomness in here at all, and the timestamps are fixed, so
 * re-running this produces a byte-identical file. A board that churned on every
 * run would move every player's rank for no reason, and a rank that moves
 * without the player doing anything is worse than no rank.
 *
 *     pnpm leaderboard:seed
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SEED_FILE = resolve(
  fileURLToPath(new URL('../data/leaderboard-seed.json', import.meta.url))
)

/** How many players the board claims. */
const TOTAL = 973

/**
 * The two players at the very top, placed by hand: the best reached area 212,
 * the runner-up area 163. Real tops of a board are outliers, so they are stated,
 * not interpolated. The curve below models everyone else and its own best must
 * stay below the runner-up (asserted in `buildSeed`).
 *
 * MERGE GOLF ARMY: the board's score is the FURTHEST AREA (a lifetime best), not
 * a wave. The bot sim (`pnpm sim:golf`, sim-out/golf-sim.csv) anchors the curve:
 * a weak bot dies in areas 6-12, an average one between 7 and 30, a strong one
 * clears 30 and beyond. Every 5th area is a boss gate, so the quit histogram
 * steps down after areas 5, 10, 15 and 20.
 */
const TOP = [212, 163]

/** When this curve was stated. Fixed, so the file is reproducible. */
const STATED_AT = Date.UTC(2026, 10, 4)

/**
 * The retention curve for everyone below the top two:
 * `best area -> fraction whose best is >= it`.
 *
 * The population is players who entered at least area 2 (the client posts
 * nothing before that), so it starts at 2.
 *
 *     areas   2-3    ~8 %   left right after the tutorial table
 *     areas   4-6   ~20 %   the first boss gate (area 5) is the quit PEAK
 *     areas  7-12   ~30 %   the median best is around area 10 (second gate)
 *     areas 13-25   ~21 %   key holes, mines, moving hazards
 *     areas 26-50   ~14 %   the committed
 *     areas 51-100  ~5.5 %
 *     areas 101+    ~1 %    the endless tail
 */
const SURVIVAL = [
  [2, 1],
  [3, 0.965],
  [4, 0.9071],
  [5, 0.829996],
  [6, 0.738697],
  [7, 0.664827],
  [8, 0.604993],
  [9, 0.556593],
  [10, 0.514942],
  [12, 0.44661],
  [14, 0.391499],
  [17, 0.327069],
  [20, 0.277707],
  [25, 0.217335],
  [30, 0.174647],
  [40, 0.117847],
  [50, 0.0820449],
  [70, 0.0401739],
  [100, 0.0125463],
  [120, 0.00512557],
  [140, 0.00173397],
  [160, 0.000466196],
  [180, 0.000100798],
  [200, 1.81673e-05]
]

// ─── Monotone cubic interpolation of log(S) (Fritsch–Carlson) ───────────────

const xs = SURVIVAL.map(([w]) => w)
const ys = SURVIVAL.map(([, s]) => Math.log(s))
const N = xs.length

/** Endpoint-limited tangents: the classic Fritsch–Carlson construction, which
 *  keeps the interpolant monotone (a survival curve never rises). */
const tangents = (() => {
  const d = []
  for (let i = 0; i < N - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  const m = new Array(N)
  m[0] = d[0]
  m[N - 1] = d[N - 2]
  for (let i = 1; i < N - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < N - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i]
    const b = m[i + 1] / d[i]
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * d[i]
      m[i + 1] = t * b * d[i]
    }
  }
  return m
})()

/** Fraction of the curve's players whose best wave is at least `wave`. */
export const survival = (wave) => {
  if (wave <= xs[0]) return 1
  if (wave >= xs[N - 1]) return 0
  let i = 0
  while (wave > xs[i + 1]) i++
  const h = xs[i + 1] - xs[i]
  const t = (wave - xs[i]) / h
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1
  const h10 = t ** 3 - 2 * t ** 2 + t
  const h01 = -2 * t ** 3 + 3 * t ** 2
  const h11 = t ** 3 - t ** 2
  return Math.exp(h00 * ys[i] + h10 * h * tangents[i] + h01 * ys[i + 1] + h11 * h * tangents[i + 1])
}

// ─── Build ──────────────────────────────────────────────────────────────────

export const buildSeed = ({ areas = false } = {}) => {
  const rest = TOTAL - TOP.length

  // Per-wave counts from the ROUNDED CUMULATIVE curve, not rounded per wave.
  // `n(w) = round(rest·S(w)) − round(rest·S(w+1))` telescopes to exactly
  // `rest` players in total, and — the reason for it — places the sparse deep
  // tail at its true quantiles. Rounding each wave on its own rounds every
  // wave that expects 0.2 players down to nobody, which quietly shaved the top
  // of the old board off.
  const cumulative = (w) => Math.round(rest * survival(w))
  const counts = []
  for (let wave = xs[0]; wave <= xs[N - 1]; wave++) {
    const n = cumulative(wave) - cumulative(wave + 1)
    if (n > 0) counts.push([wave, n])
  }

  const curveBest = counts.reduce((best, [w]) => Math.max(best, w), 0)
  if (curveBest >= Math.min(...TOP)) {
    throw new Error(`the curve's best (${curveBest}) reaches the hand-placed top (${TOP.join(', ')})`)
  }

  // The hand-placed top, then score-DESC — the order every rank walk relies on.
  // The board now ranks STAR POINTS x 4 (1 star 4, 2 stars 6, 3 stars 9 per cleared area), not the furthest area. The curve
  // above still models how far players get; each area depth maps to the points an average player of that depth earns:
  // shallow players mostly one or two stars (~1.1 points per area), deep players mostly three (up to ~1.7).
  const toBoard = (area) => {
    const cleared = Math.max(0, area - 1)
    return Math.round(4 * cleared * (1 + 0.6 * Math.min(1, cleared / 25)))
  }
  // `areas: true` keeps the modelled furthest-area scale (the tests pin the curve's shape in it); the file uses the board scale.
  const dist = [...counts, ...TOP.map((w) => [w, 1])].map(([w, n]) => [areas ? w : toBoard(w), n]).sort((a, b) => b[0] - a[0])

  return {
    source: 'seeded:retention-curve',
    fetchedAt: STATED_AT,
    updatedAt: STATED_AT,
    total: dist.reduce((a, [, n]) => a + n, 0),
    // No published rows — see the header. The rank badge reads `dist` + `total`.
    entries: [],
    dist
  }
}

// ─── CLI ────────────────────────────────────────────────────────────────────

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const seed = buildSeed()
  mkdirSync(dirname(SEED_FILE), { recursive: true })
  writeFileSync(SEED_FILE, JSON.stringify(seed, null, 2) + '\n', 'utf-8')

  const band = (lo, hi) => seed.dist.filter(([s]) => s >= lo && s <= hi).reduce((a, [, n]) => a + n, 0)
  const above = (x) => seed.dist.filter(([s]) => s > x).reduce((a, [, n]) => a + n, 0)
  const pct = (n) => `${((100 * n) / seed.total).toFixed(1)}%`.padStart(6)
  const row = (label, n) => console.log(`[seed]   ${label.padEnd(12)} ${String(n).padStart(6)} ${pct(n)}`)
  console.log(`[seed] ${seed.total} players, top areas ${seed.dist.slice(0, 5).map(([w]) => w).join(', ')}`)
  row('area 2-3', band(2, 3))
  row('area 4-6', band(4, 6))
  row('area 7-12', band(7, 12))
  row('area 13-25', band(13, 25))
  row('area 26-50', band(26, 50))
  row('area 51-100', band(51, 100))
  row('area 101+', above(100))
  for (const w of [5, 10, 25, 50, 100, 150, 200]) {
    console.log(`[seed]   a best of ${String(w).padStart(3)} ranks #${above(w) + 1} of ${seed.total}`)
  }
  console.log(`[seed] wrote ${SEED_FILE}`)
}
