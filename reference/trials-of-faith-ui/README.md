# Trials of Faith painted UI: reference copy

These are the painted F-components and their sass from trials-of-faith (commit 8107b46), kept as the template for Volt Flicker's painted UI pass.

- **Art:** the painted art itself is live in the app tree:
  - `src/assets/ui-kit/`: corners (gold and silver), plaque, ribbon, crest, studs, sprig, finial, medallion, divider and stone;
  - `src/assets/ui-icons/`;
  - `src/components/rune/`: `uiKitArt.ts`, OrnateFrame, OrnateDivider and RuneRibbon;
  - `src/assets/css/_rune-kit.sass`, `rune-tokens.sass` and `rune.sass`.
- **Not built:** this folder is outside `src/`, so neither the build, the type-check nor the tests pick it up.
- **Plan:** repaint every slot in the Volt style with Art Desk, cut the paintings with `scripts/art/ui-cut.py`, and port these components onto that art. The tech-plate CSS stays as the fallback. See the roadmap, Phase 2.
