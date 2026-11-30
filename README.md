# Volt Ball

You're a tiny fluffy ball of lightning, and your **Volt is EVERYTHING**: your health AND your ammo. Every blast costs you, so wall-jump up high, charge that big shot and make it count. Grab capsules, go OVERPOWERED, hop into a robot suit and punch straight through steel. Then the bosses show up, and at half health they totally lose it.

A 2D action platformer: 13 hand-painted stages (one flown on an airship), hidden secrets, medals, a ghost of your best run and a boss rush at the end.

**Play it right now:** [Volt Ball](https://konstantinsteinmiller.github.io/volt-ball/)

![A boss diving at you in the open sky](promotion/screenshots/3-boss-dive.png)

| | |
|---|---|
| ![The start of stage 1](promotion/screenshots/1-start-with-hud.png) | ![The robot suit punching through steel](promotion/screenshots/2-robot-punch.png) |
| ![High up in the vault tower](promotion/screenshots/4-tower-climb.png) | ![OVERPOWERED](promotion/screenshots/5-overpowered.png) |

## How to play, in four lines

- Your Volt bar is your life and your ammo. Don't waste it!
- Tap for a little zap, hold for the big one (the only thing that cracks armor and crystal).
- Jump twice, slide down walls, kick off them.
- Go past 110 % and you're OVERPOWERED. Go smash something.

Plays with keyboard and mouse, gamepad or touch, in portrait and landscape. The full rules, the controls table and the store texts live in [description.md](description.md).

## Where it's headed

Built for CrazyGames first, then Poki, Playgama, GamePix, GameMonetize, GameDistribution, itch.io, Yandex, Glitch and Wavedash.

## Run it

```bash
pnpm install
pnpm dev            # local dev server
pnpm test           # vitest
pnpm type-check
```

| Command | What you get |
|---|---|
| `pnpm build:<portal>` | a portal build: `crazy-web`, `crazy-basic`, `poki`, `playgama`, `gamepix`, `gamemonetize`, `game-distribution`, `yandex`, `itch`, `glitch`, `wavedash` |
| `pnpm audit:builds` | checks the portal builds |
| `pnpm preview:video` | records preview clips (`preview:video:cg` for the CrazyGames formats) |
| `node tools/screenshots/capture.mjs` | retakes the store screenshots (start `pnpm dev --port 5931` first) |

## Under the hood

Vue 3, TypeScript (strict), Vite 7, Tailwind 4, vue-i18n (39 languages), Vitest and Biome.

- **Engine:** `src/game/volt/`, plain ES modules on Canvas2D with a fixed 120 Hz step, painted art plus procedural lightning. Sound effects, music and voice lines ship as files in `public/audio/`.
- **UI:** the F-component kit (FButton, FModal, FHudButton, FSlider, FSelect, FTabs…) in a futuristic tech-plate look: cut-corner plates, hexagon sockets and ruler-ticked tracks.
- **Shell:** the studio's shared web-game base: the portal SDK layer, the ads abstraction, the pause gates and the `SaveManager` cloud save (one blob, `volt_ball_state`).
