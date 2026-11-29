- [x] #art-2 Extraction dynamo, double-jump sign, jump arrows, tower walls, climb sign, switch stand, girder, hatch and 50% floor painted and wired (2026-11-29).
- [x] #art-3 Checkpoint repainted: the sparks are no longer cut off.
- [] #1 add a robot to jump in like in MegaMan X
- [x] #hot-1 let's do another round of optimizing hot-path loading during start up, postponing non-critical assets to lazy loading after all critical assets were loaded for the current scene based on player progress and level position.  
  That should make the game startup faster and happier players (should not create asset pop-ins)
- [x] #sound-1 Create world-class music inspired by MegaMan X music tracks, using the same instruments and composition, but with adjusted melodies based on the storm ink art style of Volt Ball. Create 1 track for the normal gameplay of ~1 minute length, perfectly loopable, no loop seams. Create another perfectly loopable ~1 minute track for the boss fight stages and wire all music in. Create 3 variations of each of the 2 music tracks and open a browser report for me to select the final music track selection. The music must be mind-blowingly fantastic, fluent and have beautifully clean instrument sounds, no crispiness and not synthesizer recognizable, it must sound as if it was created by an expert AAA game studie sound designer with industry standard music desinger tools. Download and install those free tools if needed to achieve the task.
- [x] #art-1 I feel like the player art could be improved further to have a cute, yet very electrical ball like storm ink design, paint 5 variations and give open a browser report for me to choose the best fit.
- [x] #2 the game does not properly resize the game viewport to the available space, make it work like e.g. trials-of-faith or merge-golf-army. Currently resizing the window, just cuts-off play field and makes the game harder to play instead of auto-scaling the viewport.
- [x] #perf-1 try to make a low performance impact game for weak
  mobile and weak desktop devices. If needed implement an improved
  transpiler that transforms the vue app into super optimized javascript
  (test if it increases performance), reduce weak device mode with less
  effects and less rendering for higher fps (detected if device is having
  <25fps) or if the device shows a known weak WebGL version/renderer ->
  based on device determinism like for chromebooks and weak phones.