// run8: the measured numbers into playtest.json's placeholders (written once the timing and sharpness runs were in)
const fs = require('fs'), f = 'playtest.json'
let s = fs.readFileSync(f, 'utf8')
const J = (x) => JSON.stringify(x).slice(1, -1)
const R = {
  __BLUR_SUMMARY__: 'Sharpness: all 33 desktop screenshots probe SHARP; at 3x on phones 46 of 70 probe SOFT overall and none BLURRY, while the live probe finds every canvas at full resolution (ratio 1.00) on both builds: the softness is the painted backdrop (1920x1072) shown about 2.4x tall on a 3x portrait phone, plus empty sky.',
  __BLUR_COUNT__: 'Sharpness of all 103 screenshots taken: desktop 33 of 33 SHARP; phones at 3x 24 of 70 SHARP and 46 SOFT, none BLURRY (live probe: canvas ratio 1.00 everywhere).',
  __BLUR_SHORT__: 'Desktop shots all SHARP; at 3x most phone shots probe SOFT (none BLURRY) with the canvas at full resolution: the backdrop paintings are upscaled on a 3x portrait screen.',
  __AB_CPU4_DESK_OLD__: '580b9f4: 30.2 ms', __AB_CPU4_DESK_NEW__: 'current tree: 28.2 ms',
  __AB_CPU4_DESK_NOTE__: 'mean of the four stage medians, 5 alternating rounds; 3 of 4 stages a little faster in the new build (id 1 36.6 to 25.4, but stage 1 is a different, shorter stage now; id 4 30.7 to 29.2; id 8 33.5 to 32.2; id 12 19.9 to 26.0). Single runs ranged 17 to 108 ms for the same build: no regression, no proven gain.',
  __AB_CPU4_PHONE_OLD__: '580b9f4: 34.0 ms', __AB_CPU4_PHONE_NEW__: 'current tree: 30.5 ms',
  __AB_CPU4_PHONE_NOTE__: 'same method: id 1 23.0 to 23.1, id 4 33.3 to 34.8, id 8 51.6 to 33.3, id 12 28.3 to 30.9 ms; only 1 of 4 stages faster, the mean is carried by one noisy stage. Inconclusive; no sign of a regression from the wider portrait view.',
  __AB_OTHER_OLD__: 'unthrottled 16.7 / 16.7 ms; no GPU: desktop 21.7, phone 40.1 ms', __AB_OTHER_NEW__: 'unthrottled 16.7 / 16.7 ms; no GPU: desktop 18.8, phone 37.3 ms',
  __AB_OTHER_NOTE__: 'unthrottled both builds sit on the 60 Hz cap on every stage, desktop and phone. With the GPU off (software raster) the new build was faster on 4 of 4 desktop stages and 3 of 4 phone stages, by 1 to 5 ms; three rounds, so a direction, not a size. The phone without a GPU still averages 32 to 51 ms on these stages.',
  __AB_CALLS_OLD__: 'desktop 520 / 458 / 712 / 362; phone 459 / 400 / 635 / 351', __AB_CALLS_NEW__: 'desktop 289 / 463 / 703 / 358; phone 256 / 428 / 676 / 349',
  __AB_CALLS_NOTE__: 'medians over all conditions (the counter does not move with load). Stage 1 -44 % (it is a shorter stage now). Desktop otherwise flat. Portrait phone +7 % on id 4 and +6 % on id 8 in every condition: the 30 % wider portrait view draws more of the stage. The boss stage (id 12) is flat.',
  __LOAD_FAST_OLD__: '2.17 s (580b9f4)', __LOAD_FAST_NOW__: '', __LOAD_FAST_NEW__: '2.14 s',
  __LOAD_FAST_NOTE__: 'median of 6, alternating, fresh profile each (old 2.07 to 3.45 s, new 2.11 to 2.30 s). Headless and a quieter definition than pass 7, so only the pair counts.',
  __LOAD_HERO_OLD__: '3.73 s', __LOAD_HERO_NEW__: '3.66 s',
  __LOAD_HERO_NOTE__: 'median of 6; the spawn hold shows as 1.52 s after playable (1.54 s on the old build): unchanged, by design.',
  __LOAD_SLOW_OLD__: '7.06 s (580b9f4)', __LOAD_SLOW_NEW__: '6.47 s',
  __LOAD_SLOW_NOTE__: 'median of 3 (old 6.88 to 7.44, new 6.21 to 7.08 s): the ranges overlap, so a lean, not a proven gain. Hero visible 8.79 against 8.19 s.',
  __IMG_OLD__: '123 paintings, 1,756 KB', __IMG_NEW__: '89 paintings, 1,451 KB',
  __IMG_NOTE__: 'counted on the slow link (500 KB/s), where only the first-load set is in by the time stage 1 plays; median of 3, the same in every run. On a fast link both builds have already fetched the background set (219 and 227). The door and trap pieces now load late and stage 1 is smaller.',
  __PERF_WHY__: 'No regression against the previous build in 4x-CPU, unthrottled and no-GPU runs (medians of alternating rounds; the new build leans faster without a GPU). Stage 1 draws 44 % fewer canvas calls and plays after 34 fewer paintings on a slow link; portrait draws 6 to 7 % more on wide stages. A 4x-throttled or GPU-less phone still averages 30 to 50 ms a frame. One machine, no real low-end phone. Unchanged at 7.',
  __P4_TITLE__: '[PARTLY] Weak machines are still not smooth',
  __P4_WHAT__: 'Tonight, previous build against current, alternating: 4x CPU desktop 30.2 to 28.2 ms (mean of four stage medians), phone 34.0 to 30.5 ms; no GPU desktop 21.7 to 18.8 ms, phone 40.1 to 37.3 ms; unthrottled both at the 60 Hz cap. No regression, but a slow phone still runs at 20 to 33 fps on these stages.',
  __P4_CHECK__: 'Production builds of 580b9f4 and the current tree, headless, own profiles; single runs ranged 17 to 108 ms for one build, so only medians and the canvas-call counter are used. Real low-end hardware still untested.',
  __P5_TITLE__: '[PARTLY] First load is long on slow connections',
  __P5_WHAT__: 'At 500 KB/s with 4x CPU the stage is playable after 6.47 s (median; 7.06 s for the previous build, ranges overlapping) and the hero shows 1.7 s later. It fetches 89 paintings before play instead of 123.',
  __P28_TITLE__: '[OPEN] The hero appears about 1.5 s after the stage is playable',
  __P28_WHAT__: 'By design (the 2 s spawn hold). Tonight 1.52 s after playable on the current tree and 1.54 s on the previous build, median of 6 each.',
  __P29_TITLE__: '[FIXED] Stage 1 first load grew by five paintings',
  __P29_WHAT__: 'Door and trap pieces now load late when none is near the start, and stage 1 is a short stage: on a 500 KB/s link 89 paintings (1,451 KB) are fetched before stage 1 plays, against 123 (1,756 KB) for the previous build.',
  __P30_TITLE__: '[PARTLY] Canvas calls: the boss stage held, portrait grew on wide stages',
  __P30_WHAT__: 'Against the previous build tonight the boss stage (id 12) is flat (-1 %, desktop and phone), so the +7 to +14 % of pass 7 did not grow. New: portrait draws +7 % on stage id 4 and +6 % on id 8 in every condition, from the 30 % wider portrait view.',
  __P30_SUGGEST__: 'Nothing urgent; if a weak phone struggles in portrait, cull the extra width harder (the backdrop props and far decor first).',
  __P38_TITLE__: '[OPEN] Phone screenshots probe SOFT at 3x; the canvas is full resolution',
  __P38_WHAT__: 'Desktop: 33 of 33 screenshots SHARP. Phones at 3x: 46 of 70 SOFT overall, none BLURRY. The live probe (CPU 4x, 20 s) finds every canvas at ratio 1.00 on both builds in all three viewports, so nothing is stretched. The previous build\'s portrait opening probed SHARP (0.205) and tonight\'s SOFT (0.178); landscape was SOFT on both (0.167 / 0.166). The backdrop paintings are 1920x1072 and are drawn about 2.4x tall on a 3x portrait screen, and the wider portrait view shows more of them.',
  __P38_CHECK__: 'blur-probe image on all 103 screenshots (run8/blur.json) and blur-probe live on both builds (run8/blur-live.json).',
  __AB_LIMIT__: 'Single frame times swung from 17 to 108 ms for the same build at 4x CPU; the comparison is \'no regression\', not a gain. A first attempt that also throttled the browser while it booted took about 3 min per run and was stopped; its partial numbers are not used.'
}
for (const [k, v] of Object.entries(R)) s = s.split(k).join(J(v))
const left = s.match(/__[A-Z0-9_]+__/g)
fs.writeFileSync(f, s)
JSON.parse(s)
console.log('placeholders left:', left)
