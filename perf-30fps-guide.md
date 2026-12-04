# 30 fps on weak phones: what holds Volt Ball back, and the plan

*4 Dec 2026, after the 0.8.1 Poki playtest on an Adreno 506 phone (Android 10, 8 cores, screen ratio 1.75): 4–8 fps at the
start, 16–20 fps in play, 2–5 fps at the double-jump lesson, then the player quit.*

## How it was measured

`tools/perf` has the older probes. For this pass, a probe emulates that phone in headless Chrome:
- its WebGL renderer string, so the game boots the same weak-phone tier;
- an Android user agent, touch, and a 823×412 landscape view at ratio 1.75;
- the 2D canvas drawn in software (`--disable-accelerated-2d-canvas --disable-gpu-compositing`), so pixel work lands on the
  main thread where it can be seen;
- the CPU throttled 4× or 8×. At 8× the probe matches the playtest: 16–20 fps at 1.5×.

Per scenario it records:
- frames produced per second;
- main-thread busy ms/s;
- script, style and layout ms/s;
- the game's own per-section times (`PERF`);
- painted pixels per frame (megapixels per canvas, and per render section through `PERF.onMark`).

Two traps:
- **The rAF median lies once the main thread is saturated.** It still reads 16.7 ms while far fewer frames come out. Count
  frames per second and read Chrome's `TaskDuration`.
- **Painted-pixel counts include the parts of a draw outside the canvas.** The platform figures below are upper bounds.

## What one frame costs on that phone

| | share of the frame |
|---|---|
| JavaScript (sim, drawing calls, HUD) | 15–30 % |
| **Pixel work (raster and compositing)** | **70–85 %** |

Pixels painted per frame at 1× (the canvas itself is 0.34 MP):

| section | MP / frame | screens |
|---|---|---|
| backdrop (the still plate on reduced effects) | 0.34 | 1.0 |
| platforms (stone slabs: tiles, caps, contours) | 0.45–0.62 | 1.3–1.8 (upper bound) |
| everything else (hero, foes, capsules, effects) | < 0.05 | — |
| **the lesson overlay, before this change** | **1.0–3.2** | **3–9** |

**The answer to "what is holding it back":** the number of pixels painted per frame, not the code and not the draw calls
(about 110 a frame). The worst offender was the tutorial overlay: a second full-screen canvas, kept at the screen's full
ratio after the game itself had stepped down to 1×. During a lesson it painted three times the game's pixels. A lesson with
the dim paints three full-screen passes on top of that: a clear, the dim and a halftone pattern, plus a Gaussian blur on
each hole. That is the 2–5 fps at the double-jump lesson, and most of the slow start (the move coach).

## Done now (#perf-5)

| change | measured (emulated phone) |
|---|---|
| the lesson overlay draws at the game canvas's own ratio and follows its steps | 1×, move coach: 33 → 45 fps · 1×, a lesson with the dim: 19 → 43 fps · 1.5×, a lesson with the dim: 16 → 27 fps (CPU 4×) |
| with reduced effects the dim is one pass with hard-edged holes (no halftone fill, no blur) | (included above) |
| a phone known to be very weak (weak GPU, software renderer, WebGL 1, little memory) starts at 1×, not 1.5× | 1.5× → 1×: +40–60 % frames in every scenario |
| (the slow-device watch already steps a device down under ~28 fps, by ~10–12 s: #perf-4) | |

At CPU 8×, the speed of that phone, the double-jump lesson goes from 14 to 20 fps. Normal play at 1× runs about 22–29 fps.
That is close, but **not yet 30 on that phone**, so the plan below continues.

## Done now (#perf-6): steps 1–7 measured on five weak phones

How it was measured:
- **The phones:** Adreno 506 at 1.75 (the playtest phone), Mali-G52 at 2, PowerVR GE8320 at 2, Adreno 308 at 1.5, Mali-T830 at 2.
  Each one boots its own tier: very weak, so reduced effects at 1×.
- **The setup:** CPU 8×, software canvas.
- **The scenes:** standing at a double wall, running, the move coach on screen, and a dimmed lesson (the wall-jump freeze).
- **The design is PAIRED, because the machine was shared with other sessions' jobs (82 % CPU):** one boot per phone, every variant
  switched in turn in 3 s windows, ABAB… 3–4 rounds. Drift then falls on every variant alike. Absolute fps is depressed by the
  load; the ratios and the painted megapixels are what to read.
- **Each step has a switch,** turned off one at a time against "old" (all off) and "base" (all on).

| step | verdict | measured |
|---|---|---|
| 1 cache the static stone in 1024-px tiles (reduced effects) | **kept** | painted MP/frame −35 to −45 % on every phone (e.g. Mali-T830 0.60 → 0.35, Adreno 506 0.96 → 0.54); with only the cache off, fps falls back to old (T830 standing +36 % → −17 %, Adreno 308 +39 % → −1 %) |
| 2 don't paint the backdrop under the floor | **dropped** | 0–0.04 MP saved (the floor has gaps in most views, so the clip seldom applies), no fps difference beyond the noise |
| 3a the live coach drawn into the game canvas (the overlay canvas hidden) | **kept** | coach on screen: 0.33–0.48 MP/frame instead of 0.59–0.86 with the overlay; the coach move alone +13 to +18 % over old; with the cache on, coach in the game canvas vs on the overlay +40 to +55 % (Adreno 506, PowerVR, Mali-T830) |
| 3b the dim as a permanent CSS layer (mask holes, opacity) | **dropped** | canvas MP −0.3, but fps the same as the canvas dim (Adreno 506 20.0 vs 20.4, G52 19.7 vs 21.6, PowerVR 19.6 vs 19.4): the inked rings round the holes keep the overlay canvas up during a dim, so the CSS layer was a second full-screen layer, not a replacement |
| 4 a weak phone under 45 fps held at a steady 30 | **kept (a trade)** | on a phone drawing an uneven 35–55: frame jitter sd 7.9 → 1.4 ms and main thread −24 % (less heat), but 30 frames shown instead of ~45. Only engages after 2 s under 45 fps |
| 5 sim at 1/60 on the minimum tier | **not built** | the sim is 4.8–6.3 ms of a 70–150 ms frame at CPU 8× (5–8 %); halving it would win ≤ 4 % against every route test pinned at 1/120 |
| 6 the current stage's art as ImageBitmaps (off-thread decode) | **dropped** | three alternating boot pairs, no difference in hitches (0–1 frames over 100 ms either way), and it pinned 35 MB on a weak phone |
| 7 `bound` event with `fps_on`: what holds a slow frame back (Long Animation Frames) | **kept** | `bound / S01 / js·render·gpu·ok`; the field answer to "is it the CPU or the GPU" that no emulation gives |

**All on vs all off, the same windows:**

| | standing | running | move coach | dimmed lesson |
|---|---|---|---|---|
| Adreno 506 | +253 % | +99 % | +45 % | +42 % |
| Mali-G52 | +68 % | +31 % | +61 % | +44 % |
| PowerVR GE8320 | +39 % | +60 % | +51 % | +28 % |
| Adreno 308 | +39 % | +15 % | +54 % | +56 % |
| Mali-T830 | +36 % | +33 % | +70 % | +1 % (a load spike in its later windows) |

(The Adreno 506 standing figure rests on one fast window of three; read it as "large", not as 3.5×.)

Every screenshot of the changed scenes measured SHARP (render-sharpness-guard). The cached tiles were pixel-checked against the
live drawing: the same content, off by at most the anti-aliasing of a half-pixel line, because a tile is laid on whole device
pixels.

## The plan to 30 fps, in order

Each step is a hypothesis: A/B it with the probe (three runs a side, CPU 8×, software canvas) and keep it only if it wins.

1. **Cache the static level in chunks** (expected: the biggest remaining win).
   - Every frame, each visible slab is redrawn from scratch: stone tiles, its cap, the halftone and an ink contour. That is
     about 1.3–1.8 screens of pixels and most of the draw calls.
   - Instead, paint the slabs that never change once into world-space chunk canvases, for example 1024 world units wide and
     the level's height, at the canvas's current device scale. Each frame then lays down one or two images.
   - Movers, crumbling and threshold slabs, the spring pads and the doors stay live.
   - Rebuild a chunk only when the resolution step or the camera zoom bucket changes.
   - Expected: platforms at ≤ 1 screen and a few calls. The skill's catalogue B13 measured +30–80 % for the same pattern in
     another game.
2. **Don't paint the backdrop under the floor.** The floor is opaque and covers about 40 % of a landscape screen. Clip the
   still backdrop's copy to the area above the topmost visible floor edge: −0.3 to −0.4 screen a frame.
3. **Fold the live coach into the game canvas.** With no dim up (the move and double-jump coaches, the ghosts, the tip
   glyphs), the overlay still costs a full-screen layer to composite: 45 fps against 55 with it hidden. Draw those parts at
   the end of the game's frame and keep the overlay canvas only for the dim.
   - The finger on the touch button must stay above the button, so it becomes a small DOM element.
4. **Pace weak phones at a steady 30.** The minimum tier already caps drawing at 30 frames a second. A weak phone that
   measures 30–40 fps would feel smoother held at 30, and the freed time goes to the sim. This doesn't raise the floor.
5. **Fewer sim steps per drawn frame on the minimum tier.** The sim runs fixed 1/120 s steps: at 25 fps that's about 5 steps
   a frame (2.3–2.6 ms at CPU 8×). Steps of 1/60 there would halve that, but every route test pins 1/120, so this one is
   risky.
6. **Decode a stage's sprites off the main thread** (a fix for the first seconds' hitches, not the fps).
   - In Chrome, `img.decode()` does not stop `drawImage` decoding again on the main thread. `createImageBitmap` does decode
     off it.
   - Use bitmaps only for the current stage's art on weak phones, and close them on a stage change. The game loads every
     stage's art in the background, and pinning all of it decoded is up to 147 MB on a 2–3 GB phone.
7. **Measure real players, not only the emulation.**
   - Read the `fps_on / S0x / fNN` and `stuck_fps` buckets from the 0.8.1 data.
   - Add the Long Animation Frames API (Chrome 123+) to the perf events. Long main-thread frames mean JavaScript is the cost;
     low fps with short main-thread frames means the GPU or compositor is.
   - Check `chrome://gpu` on one such phone, if any tester can, to see whether its 2D canvas is hardware accelerated.

**Not recommended now: rewriting the renderer in WebGL** ("one draw call for everything", PixiJS-style batching).
- Batching cuts draw-call overhead, which is CPU work, and that is not where the time goes here.
- A phone whose 2D canvas runs in software would run WebGL in software too (SwiftShader), which is worse.
- It would rewrite about 4000 lines of `render.js`.
- Revisit it only if, after steps 1–3, the field data shows GPU-accelerated phones bound by draw calls.

**Below 1×** (for example 0.75×) is the remaining lever if a phone is still under 30 after steps 1–3. It is visibly soft, so
it's a product decision.

## Sources

- [MDN: Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) (offscreen pre-rendering, layers, integer coordinates, `alpha: false`)
- [web.dev: Improving HTML5 canvas performance](https://web.dev/canvas-performance/) (pre-render large parts; keep the cache canvas tight)
- [Android: Reduce overdraw](https://developer.android.com/topic/performance/rendering/overdraw) (low-end GPUs have limited fill rate)
- [Web Performance Calendar 2025: non-blocking image to canvas](https://calendar.perfplanet.com/2025/non-blocking-image-canvas/) (`decode()` blocks Chrome's `drawImage`; `createImageBitmap` does not)
- [Chrome: the desynchronized hint](https://developer.chrome.com/blog/desynchronized) (only for a canvas with nothing on top: not this game)
- [Chrome: Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames) (field attribution)
- [web.dev: OffscreenCanvas](https://web.dev/articles/offscreen-canvas) (moves work off the main thread; it does not remove pixel work)
- [PixiJS performance tips](https://pixijs.com/8.x/guides/concepts/performance-tips) (batching rules, if a WebGL port is ever done)
- [Chromium software rendering list](https://chromium.googlesource.com/chromium/src/+/main/gpu/config/software_rendering_list.json) (which GPUs lose canvas acceleration)
