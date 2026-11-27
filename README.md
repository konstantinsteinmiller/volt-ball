# Volt Ball

A 2D action platformer in the spirit of Mega Man 2. You are a living spark, and **Volt is everything**: your health, your ammo and your clock in one meter. Every shot spends it, a full-charge blast can take half of it, and running dry is the end. Wall-jump up to a vantage point, charge a Max Power shot and tear through the turret, the crystal plug or the boss that no smaller shot can crack. Clear each stage to its extraction gate, or beat the boss waiting at its end.

Built for CrazyGames first, then Poki, Playgama, GamePix, GameMonetize, itch.io, Yandex, Glitch and Wavedash. Desktop keyboard and mouse, gamepad, and phone or tablet touch, in portrait and landscape.

## Stack

Vue 3 + TypeScript (strict) + Vite 7 + Tailwind 4 + vue-i18n (39 locales) + vitest + biome.

- **Engine:** `src/game/volt/`, plain ES modules on Canvas2D with a fixed 120 Hz step and procedural lightning art. Its audio is synthesised with Web Audio, so it ships no sound files.
- **UI:** the F-component kit (FButton, FModal, FHudButton, FSlider, FSelect, FTabs…) in the futuristic tech-plate material from mega-droid: cut-corner plates, hexagon sockets and ruler-ticked tracks, set in Russo One.
- **Shell:** the studio's shared web-game base: the portal SDK layer, the ads abstraction, the pause gates and the `SaveManager` cloud save (one blob, `volt_ball_state`).

## How the game meets the shell

The engine owns nothing but its canvas. Everything the player reads or taps is Vue, reached through one bridge (`src/game/volt/host.ts`):

| Shell signal | What the engine does |
|---|---|
| `isGamePaused` (an ad, a hidden tab, a platform pause, any open modal) | freezes the step and drops held inputs |
| `isAudioPaused` (an ad, a hidden tab) | suspends its Web Audio context, so nothing sounds under an ad |
| `useUser().userSoundVolume` | sets the master gain of the synthesised SFX |
| `setDuelActive` | gameplayStart / gameplayStop follow the stage being played |
| `useGameState` | progress is one key (`volt_progress`) of the single save blob |
| vue-i18n | stage names, HUD, result card and the labels the canvas paints |

## Repository layout

| Path | What |
|---|---|
| `src/game/volt/` | the engine: world, player, skills, enemies and bosses, levels, renderer, juice, audio, the Vue bridge, progress |
| `src/components/volt/` | the HUD, boss overlay, key legend, touch controls, result card and stage select |
| `src/components/atoms`, `molecules`, `organisms`, `icons` | the tech-plate F-kit and GameIcon |
| `src/views/VoltScene.vue` | the one game scene: canvas, engine and overlays |
| `src/use/`, `src/platforms/`, `src/utils/save/` | the shared shell: ads, pause gates, platform SDKs, save |
| `tests/volt/` | the route bot (every stage route clears, every gate holds), i18n coverage, progress |
| `scripts/i18n/` | the Volt UI strings for every locale and their merge into `src/i18n/locales` |
| `scripts/art/brand/` | the logo and app icon source and their renderer |
| `scripts/art/volt/` | the Storm Ink art pipeline: `sheets.mjs` (manifest), `prompts.mjs` + `paint.mjs` (Art Desk / Gemini, text-only), `slice.mjs` (key, find, cut → `public/images/art/`) |
| `art-styles/` | the three candidate art styles painted with Art Desk |
| `old-tech-root/` | the previous Construct-3-hosted prototype, kept for reference |

## Develop

```bash
pnpm install
pnpm dev                               # http://localhost:5173
pnpm test                              # vitest
pnpm type-check                        # vue-tsc
pnpm build:crazy-web                   # one build per portal, see package.json
node scripts/i18n/merge-volt.mjs       # after editing scripts/i18n/volt-strings.mjs
node scripts/art/brand/render-brand.mjs  # after editing the logo / icon source
node scripts/art/volt/paint.mjs          # paint every Storm Ink sheet not painted yet (throttled, daily cap)
node scripts/art/volt/slice.mjs          # cut every painted sheet into sprites (+ src/game/volt/art-index.json)
```

In dev builds, **F2** opens the level editor. In dev builds and on localhost, `window.__prism` is the verification API (`snapshot`, `loadLevel`, `pin`, `hold`, `jump`, `dash`, `cycleWeapon`, …); it is never installed on a portal domain.

## Controls

| | Keyboard / mouse | Gamepad | Touch |
|---|---|---|---|
| Move | A / D, arrow keys | stick, D-pad | ◀ ▶ |
| Jump, wall jump | Space, W, ↑ | A | JUMP |
| Dash | E, L, Shift | RB / RT | DASH |
| Charge shot (hold) | J, left mouse button | X | BEAM |
| Discharge (hold) | K, right mouse button | B | BURST |
| Switch weapon (after the first boss) | Q | LB / LT | tap the weapon chip |
| Energy tank (once found) | T | Y | tap the tank chip |
| Stages / pause | Esc, P | Start | ❚❚ |

## Documentation

- [smash-success-hit-roadmap.md](smash-success-hit-roadmap.md): the evaluation and the phased plan to a CrazyGames hit
- [game-implementation-plan.md](game-implementation-plan.md): the step-by-step execution checklist and log
- [description.md](description.md): store copy for the portals
- [game-design-overpowered.md](old-tech-root/game-design-overpowered.md): the original design document
