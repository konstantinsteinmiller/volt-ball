# Volt Ball

A 2D action platformer in the spirit of Mega Man 2. You are a living spark, and **Volt is everything**: your health, your ammo and your clock in one meter. Every shot spends it, a full-charge blast can take half of it, and running dry is the end. Wall-jump up to a vantage point, charge a Max Power shot and tear through the turret, the crystal plug or the boss that no smaller shot can crack. Clear each stage to its extraction gate, or beat the boss waiting at its end.

Built for CrazyGames first, then Poki, Playgama, GamePix, GameMonetize, itch.io, Yandex, Glitch and Wavedash. Desktop keyboard and mouse, gamepad, and phone or tablet touch, in portrait and landscape.

Play: [Volt Ball](https://konstantinsteinmiller.github.io/volt-ball/)

## Stack

Vue 3 + TypeScript (strict) + Vite 7 + Tailwind 4 + vue-i18n (39 locales) + vitest + biome.

- **Engine:** `src/game/volt/`, plain ES modules on Canvas2D with a fixed 120 Hz step and procedural lightning art. Its audio is synthesised with Web Audio, so it ships no sound files.
- **UI:** the F-component kit (FButton, FModal, FHudButton, FSlider, FSelect, FTabs…) in the futuristic tech-plate material from mega-droid: cut-corner plates, hexagon sockets and ruler-ticked tracks, set in Russo One.
- **Shell:** the studio's shared web-game base: the portal SDK layer, the ads abstraction, the pause gates and the `SaveManager` cloud save (one blob, `volt_ball_state`).