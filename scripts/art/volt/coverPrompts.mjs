/**
 * Cover scenarios (roadmap #120): four new key-art ideas, painted once each in
 * 16:9, then the winner(s) repainted for the tall and square shapes.
 *
 *   node scripts/art/volt/paint.mjs cover-a-wide cover-b-wide cover-c-wide cover-d-wide
 *
 * The account's Gemini takes no attachments, so the hero is described in full
 * every time, as the game draws it today (a fluffy spiky ball, not a smooth one).
 */

const HERO = 'the HERO "Volt": a small fluffy BALL of living electricity with NO arms and NO legs, its whole outline spiky and fuzzy like a puffed-up fur ball, bright sulfur-yellow with a cream-white glowing middle, a thick black ink outline, two or three little yellow lightning bolts poking out of the fur, TWO VERY BIG round teal eyes with big white highlights, a tiny cute mouth'

const STYLE = 'Style: bold hand-inked comic game key art, thick black ink outlines, halftone shading, glossy chunky toy-like shapes, flat punchy colours (sulfur yellow, teal, rust orange, cream) against a DARK storm-blue and deep violet background. Very high contrast: the hero is by far the brightest thing. ONE clear focal point, few large shapes, no small clutter, readable when shrunk to a tiny thumbnail. NO sparkle stars, no glitter. Full-bleed painting, NO text, NO letters, NO logo, NO frame, NO border, NO UI.'

const SCENES = {
  // A: face-off, near collision
  a: `${HERO}, with a fierce excited grin, leaping from the left straight at the villain and firing a thick white-yellow lightning beam into it. The VILLAIN: a huge angry round robot BIRD, a chunky glossy rust-orange ball body with a cream belly, furious cartoon eyes with heavy brows, a big yellow beak wide open, two great spread TEAL feathered wings with cream tips, diving in from the upper right. The two are about to collide, big bright impact burst between them.`,
  // B: the ride-in robot punching through steel
  b: `${HERO}, sitting as the pilot in the round open cockpit on top of a chunky ROBOT SUIT, grinning wildly. The suit is a stubby toy-like walker painted sulfur yellow and teal with cream rings, short legs and ENORMOUS round fists. One giant fist punches straight TOWARD THE VIEWER, huge in the foreground, smashing through a riveted steel wall, torn metal plates and bolts flying outward.`,
  // C: one face, filling the frame
  c: `a giant CLOSE-UP of ${HERO}. Its face fills most of the picture: enormous shining eyes, eyebrows pushed down, a wide determined open-mouthed battle grin, blazing at full power with thick lightning bolts bursting out of its fur in all directions and bright speed lines behind it. Behind it, very small, three little rust-orange round robot bugs with scared eyes are being blasted away.`,
  // D: tiny against colossal
  d: `a David-against-Goliath standoff. The VILLAIN fills the upper two thirds: a COLOSSAL angry robot GORILLA KING made of glossy rust-orange armour plates with a cream muzzle and a small golden crown, furious eyes glowing, two huge arms with big yellow knuckled fists, one fist raised to slam down. In front, much smaller but glowing brilliantly, ${HERO}, seen from a three-quarter view, brave and wide-eyed, charging a crackling ball of lightning, looking up at the giant.`
}

const SHAPES = {
  wide: ['Paint ONE wide landscape 16:9 picture, game cover key art.', 'Compose for a wide frame: the characters large, filling the height. Keep the bottom right corner fairly calm and dark (the title is added there later) and put nothing important in the top left corner.'],
  tall: ['Paint ONE tall portrait 2:3 picture, game cover key art.', 'Compose for a tall frame: stack the characters vertically, large, filling the width. Paint the background all the way to every edge: NO flat bar, band or empty strip at the top or the bottom. Keep the bottom quarter fairly calm (the title is added there later).'],
  square: ['Paint ONE SQUARE 1:1 picture, game cover key art.', 'Compose for a square frame: the characters very large. Keep the bottom quarter fairly calm (the title is added there later).']
}

export const COVER_JOBS = Object.entries(SCENES).flatMap(([key, scene]) =>
  Object.entries(SHAPES).map(([shape, [open, frame]]) => ({
    id: `cover-${key}-${shape}`,
    prompt: `${open} The scene: ${scene} ${frame} ${STYLE}`
  }))
)
