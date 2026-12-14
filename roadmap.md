- [x] #art-2 Extraction dynamo, double-jump sign, jump arrows, tower walls, climb sign, switch stand, girder, hatch and 50% floor painted and wired (2026-11-29).
- [x] #art-3 Checkpoint repainted: the sparks are no longer cut off.
- [x] #1 add a robot to jump in like in MegaMan X and control a robot device like in Megaman X, that has strong fist attacks and ~30% higher jumps with a double jump like the main character. Build a specific game passage that uses such a mechanical exoskelet robot machine in stage 4 and 7. This should increase the fun value of the player. Add a very short ~8-10 seconds game passage using such a robot on level 1, extend the level therefore and add painted tutorial lessons if there is something to explain or a sign to place down near the robot hull.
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
- [x] #1 short left mouse button clicks should also be able to release a weak laser, same for right clicks, even minimally short tips, otherwise the game feels unresponsive. set default music volume to 0.07. that part of the parallax foreground looks weird as its half transparent ![img.png](img.png). this enemy is annoying ![img_2.png](img_2.png) because it always stays below the player ever after first hitting the player and that read as a clipping but, the enemy should instead ram the player upon landing on the ground and only closely follow the player with a small acceleration delay, so it can ram into the player character.
- [x] #4 the ![img_3.png](img_3.png) movable arm of this robot is misplaced and therefore looks weird, place it perfectly even after rotating is should sit perfectlic in the arm pit hole. the camera does not follow fast enough when the player is falling, making scenes like this possible [img_4.png](img_4.png) where the robot is at the bottom edge and a tutorial freeze happens. the robot arm ist much brighter when the robot is put off ![img_5.png](img_5.png).
- [x] #5 add a new level 5, placed between current level 4 and 5 (moves all other levels 1 up after current level 4). The new level start by jumping in a robot like aircraft hull, that is powered by the players energy and can use similar charge attacks to kill incoming flying enemies, this plays like a regular auto-sidescroller where enemies appear from the right side and start firing at the player with lasers, shells, rockets etc., at the end there is a small boss fight against a tanky flying fortress (during the airship battle the players energy also deplete like in normal mode, but there are plenty of energy capsules dropped by the enemies and boss to refill the energy, no overcharged state in airship), when the boss is killed, the player jumps off the airship and lands near the extraction gate with the super sayan pump scene, the airship crashes and gets destroyed.
- [x] #6 paint the super sayan pump art with art-desk so everything looks consistent and cool.
- [x] #7 update the loading bar on the FLogoProgress/loadingscreen/initial html with the player character getting charged from empty (whitish character) to overcharged state from 0%->100%, while it moves from left to right like the progressbar and on the -5% there is a checkpoint image with the bulb head, which is the charging for the loading bar character, paint new art if needed with art-desk.
- [x] #8 Introduce a new mini-boss fight in the middle of level 2 that can be fought with a robot exoskeleton suit and other gadgets like exploding barrels, the robot exoskeleton can be destroyed and then breaks apart and falls to the ground while the player jumps out of it and keeps fighting. Add this mini-boss passage as and additional level passage and dont replace existing level elements, add a gate door entry like in MegaMan 2 or MegaMan X, that leads the player into this isolated boss room mid level, exits this rooms with such a corridor and gate like in MegaMan too.
- [x] #9 add a small screen shake on hitting enemies or bosses with a fully charged shot, the screen shake should not go overboard, check c:/users/konst/chaos-arena project, it had a useScreenshake composable just as Nexusorbiter or Spin&Mow.
- [x] #10 are there any unpainted assets left in the game? list them in art-todo.md
- [x] #11 rename "Storm Flicker" to "Storm Flutter". Make the boss fly-by like on level 1 for every level after a boss level, the next boss is shorty previewed like the first boss on level 1.
- [x] #12 picking up an energy tank should have the number in the badge flash yellow and grow cartoonishly to 2x for 0.75seconds, so the player notices what he just picked up. the poki recordings still renders the action buttons over the thumb stick ![img_6.png](img_6.png) on touch devices. I feel like most player are overwhelmed by too many tutorial interuptions, maybe remove the 2 first lightbox tutorials and freezes, to let the player find out the base controls on his own first, before giving him lectures. real player got stuck here as he wasnt able to jump left and right with his touch device![img_7.png](img_7.png). The B-side rooms should clearly state that its a no-hit challenge, show a label for 5 seconds after entering the room, every entry shows that label e.g. "No-hit Challenge!" move the double jump lesson a bit later in the stage 1, as it's too complex for the first-time player, better start with some very simple platform jumps that are easy to pull off and a simple enemy that is easy to kill and where falling down from a platform does not kill you but you can keep moving forward, put capsules on the simple platforms. To solve the big problem with the dash tutorial hurdle, show a ghost(dashing trough it on a loop, remove the big arrow that is weird and covers too much of the screen) of the player character dashing through the full lighting wall. 
- [x] #13 Some players don't seem to understand that the charged shot is the best way to kill the first boss, so lets place some fully charge shot icons there in the air, so the player takes the hint. Put a sign here ![img_8.png](img_8.png) with a dash icon like we did it for the double jump tutorial, so that the player is reminded to use E/dash button to get through the lighning spark area without getting damaged. The background shadow of the background walker walks unnaturally and not like a robot walker ![img_9.png](img_9.png), turn that shadow into a Starwars like walker instead and mimic his walk cycle to not make it look weird.  
- [x] #14 I like the idea of the airship flying by and dropping enemies (which happens on level 1, but maybe add more dropped enemy variations), try to incoporate that into every level 1-2 times per normal level (bosses and airship level excluded).
- [ ] #15 SKY RUN — a short, light airship flight between stage 2 (Gap Run) and stage 3 (Generator Yard). The Sky Raid flight is fun,
  but only ~2 % of the fit-test players ever reach it (it comes after Threshold). Put a small version of it into the first hour
  as an interlude, not a fourth platforming stage (the Gunner stays "three stages" in: the flight is a ~75 s break between them).
  - Gap Run's gate opens onto the airfield: a short walk, the parked skimmer, board it (the lightning-arrival / cable rule: the only
    path is into the ship, no lightbox). The landing sets the ball down at Generator Yard's start.
  - ~40 s of flight on the four beats: drones alone (they only cross, nothing shoots), then gunships one at a time (the laser with
    its warning line), a short twist (a storm front: lightning gates to steer through, or the hero's own airship flying with you),
    then a LIGHT boss: the Overlord's drop-ship (the airship that drops enemies on every stage — the hook pays off) with 3 bars,
    one slow attack (twin lasers with a long warning), plenty of capsules; about 20–30 s for a casual player.
  - Only the shot and the dash (the burst is Generator Yard's lesson: its button stays hidden), no rockets or bombard shells, no
    OVERPOWERED. Gentle: a death restarts at take-off or at the boss with full Volt, never the continue screen.
  - Touch: hold JUMP to climb is the one new control — the fly tip shows it wordlessly, and the flash on the jump button helps.
  - The full Sky Raid stays after Threshold as the developed version (rockets, shells, more gunships, the fortress): introduce
    early, develop later, as the formula asks for across stages.
  - Analytics: the play-order labels shift (Generator Yard S03 → S04, the Gunner S04 → S05 …): the next event analysis maps
    labels to stage ids before comparing builds. Measure in the next fit test: share that finishes the flight, Generator Yard
    reach (today 60 % of Gap Run's players go on), the Gunner reach, and the average playtime against 0.10.x.
- [ ] #16
- [ ] #17
- [ ] #18
- [ ] #19
- [ ] #1
- [ ] #2
- [ ] #2
- [ ] #2
- [ ] #2
- [ ] #2
- [ ] #2
- [ ] #2
- [ ] #2

- [x] #keyboard-layout  build a controls key-rebinding tab on desktop like in   
  __p/mega-droid project, also add the automatic keyboard layout detection like implemented in mega-droid and make the game UI show the adjusted     
  keys instead e.g. in tutorial screens and whenever keyboard keys are displayed as helpers to the player, that should help players to find the right controls faster than trying out all keys. Make it as elaborate as with Mega Droid game project.

- [x] #120 The game needs better ULTRA-HIGH-CTR(20%+) cover images painted with
  Gemini for all the platforms (800x800, 1920x1080, 1080x1920(only jpg), 800x1200(only webp), 1360x850(only with logo, only jpg), 800x450(only with logo, only webp), 400x225(only with logo, only jpg),
  512x512(only with logo, only jpg), 628x628(only with logo, only jpg), 512x384(only with logo, only jpg), 512x340(only with logo, only jpg) in jpg, and webp, once without a logo, once with a logo somewhere that is not in the top left corner as CG banners are placed in top left corner up to the middle of the image horizontally).
  Create 4 different new cover image scenarios (like the current non-painted ones), paint them once in Gemini and compare them with the old cover images(not painted) for the CTR value. Go with the best results that would potentially and based on web-search evidence yield the best CTR results on web game platforms and Steam.
  put into promotion folder in the project root.

- [ ] #X1 Create a cinematic trailer using the gameplay-preview-pipeline (but use a separate package.json script called "cinematic-trailer" with the file name called trailer to 
  volt-bolt-cinematic-trailer.mp4) which shows off the correct in game behaviour to the watching audience and make it epic with epic 
  gameplay mechanics like the robot shell, the charge sayajing minigame, bosses and other cool mechanics like the overchargd and different attack skills being useful at taking down hard enemies, secrets, shortcuts etc. . the cinematic trailer uses english elevenlab voice or a very emphatic sounding narrator to tell a short story of what the game is about and what's so exciting about playing the game
  . make it energetic and cool. The cinematic trailer should be around 60-90 seconds long. Dont include HUD.
- [x] #vid-3 use the preview-video skill: `pnpm preview:video` records 8 clips into preview-videos/{lossless,high}: success + fail, 10 s and 30 s, portrait and landscape; the headless balance bot plays the real
  Volt Ball game and the action keeps climbing: wall-jumping up a tower, the charged shot tearing through turrets and crystal plugs, grabbing energy capsules and secret tanks, the OVERPOWERED rush, the ride-in robot punching through steel barricades, and ends with a boss going down, rampage and all; the 30 s clips continue with the Storm Dynamo charge-up and more cool game moments. create platform videos using preview:video for Volt Ball, choose the best scene to show off the best part of the gameplay, so the video is a compelling reason to click on the game. Dont include HUD. take a look at #X1 for refrence on cool scenes.
  create a 2:3 portrait video too like crazygames requires it now with e.g. 1080x1620 format like in C:\Users\konst\Documents\__p\trials-of-faith\preview-videos.
  videos should be in full-hd, hd and the requested 1080x1620.mp4 format as at __p/trials-of-faith/preview-videos.
- [x] #Screen-1 Do create 5 different screenshots, 1 with hud at the start of stage 1 before the player moves, the other 4 of different action scenarios: 1 of the ride-in robot punching through a steel barricade, 1 of a boss fight mid-attack (e.g. Storm Flicker diving in the open sky), 1 of a tall tower climb with a long drop below and some shiny energy capsules and a secret tank around the player to pickup, and 1 of the OVERPOWERED rush through enemies. Use different stages so every screenshot has its own backdrop. Put all screens into promotion/screenshots.
- [x] #Description also create a description.md with a short description (max 150 chars), a description (max 500 chars) and a "how to play" section and a "controls" section, make the texts sound like an excited young adult and not like an AI writer. Update Readme.md
- [x] #ad-trigger-1 create a 20 click/tap chord on the levelBadge (within 25 seconds) triggers a rewarded ad on ad-Provider builds (no counters shown), similarly trigger an interstitial ad when 20 click/taps on the energy bar of the player during a level gameplay.
- [x] #perf-2 instrumentalise the code to measure cycles on        
  mobile 4x throttles weak mobile phones. What easy     
  way is there to bring the game from 6-7 fps to 30+.   
  e.g. painting less collectables? generate less tiles  
  around the players viewport? calculate all item       
  positions underground in a webworker before the run,  
  or even for the next run ahead in time? remove        
  polish animations? less particles? Give me real       
  solutions and then implement and test them. This is   
  such a simple game, it should run butter smooth 
give me a report and open a structured report in      
  brave that details code time spent and optimizations  
  options that can cut features and therefore times spent per frame. 
  First of all I think we can safely move the background art and parallax art onto a background canvas that renders once per level and is not overwritten, instead the foreground canvas is cleared with transparent pixels and only paints the moving characters, enemies and other dynamic parts in the game that have more than one state, that should already reduce the paint time by a lot. Then you could reduce particle density for weak/medium phones and weak desktop devices like chromebooks.

- [x] #Analytics-1 please add a full gameplay events recording for Pokis playtests e.g.    
  Player Fit test, so we can gather large scale data on when the player quits the game, how often in total per session and  how often on each level is the player dying. how many capsules they connect in % per level. how often they die from enemies per level, how often they die from falling below the worlds edge per level, how much time they spend per level, how long they need for the first input since spawn in seconds per       
  level, highest level reached per player session, at witch point in the game, level and position the player quits the game session (before      
  tab or game viewport teardown hooked). all this events should fire during the Player fit test to get Big Data analysis to be able to       
  optimize levels and gameplay behaviour. I want to use this data collection with the next and following Poki builds

- [ ] #Event-Analysis I ran a Player Fit Test was an average playtime
 of 4 minutes 11 seconds with version "0.10.1" and "0.10.3". In order for this game to be successful it 
 needs to reach a minimum of 8 minutes' average playtime (which is the new goal). 
 Analyze the game events page https://app.poki.dev/hyperg8/games/b5145cb0-d20d-4fd3-ac90-7e2c5748f92f/game-events/progress-events as we had added the analytics events. 
 Find out why the players are quitting at certain moments and how we can avoid that. 
 Is it something in the level design that we can change to make the game more interesting to play? Is it some point in the level that is frustrating or some point in the level that is so boring that people quit? How can we raise the average playtime and keep more players engaged because I can see a lot of players are playing for 5 to 10 minutes? A big cohort is actually playing exactly 5 minutes. How can we keep early quitters from quitting? The lightning strike entrance is already a cool start but maybe it needs some kind of attention hook. Maybe something in the background flying around or maybe some other cool shit that is happening early, which surprises 
 the player and keeps him interested in the game to try out.
 create and open a structured report in brave

- [ ] #playtest-2 run an opus high effort subagent that reruns the        
  playtest from file:///C:/Users/konst/Documents/__p/volt-ball/reports/  
  pt-2026-11-28/report.html and update the report and opens in brave

- [ ] #playtest-flaws Run a different type of playtesters with 3 opus playtester subagents, 1
  desktop, 1 mobile phone, one tablet, all play in landscape mode. They only play through levels 1-5 and report on whether the pacing of the levels is good or boring or too hard or to repetitive or have other flaws, which flaws
  does the onboarding have? The goal is to optimize the first levels, so the average casual first-time player is guided through these levels without   getting bored and dropping off. The playtesters must play like usual gamers
  or young audiences would, jumping a lot, bored shots here and there, not acting like a stupid bot. At the end create and open a structured browser report in brave.

- [ ] #playtest-readout read out the https://app.poki.dev/hyperg8/games/b5145cb0-d20d-4fd3-ac90-7e2c  
  5748f92f/game-events/progress-events game events page for 0.6.1 which was a   
  500 player Player Fit Test with desktop players only, and derive actionable   
  imp

- [ ] #ads-1.0 **REVERT BEFORE 1.0.0.** The first interstitial of a session waits 8 minutes of active play (`BREAK_AD_FIRST_GAP_S = 480`,
  `src/use/useBreakInterstitial.ts`) only while the pre-1.0 Poki Player Fit Tests run (owner, 3 Dec 2026). Set it back to
  `BREAK_AD_FIRST_GAP_RELEASE_S` (240 s) no later than the version that reaches 1.0.0 — `tests/platforms/breakInterstitial.test.ts`
  fails from 1.0.0 on until it is.

