/**
 * Volt Flicker — the COVER manifest: the four scenarios, the aspect families, the portal sizes and the prompt text.
 * Plain Node (no TS, no vite) so scripts/art/tof/covers.mjs can import it directly.
 *
 * The four rules of the promotion side step (art-generation-pipeline/PROMOTION.md) hold here:
 *  1. the cover carries no text, no UI and no logo (the logo is its own layer, composited bottom-right, never top-left);
 *  2. a size is only ever cut from a master of its OWN aspect family;
 *  3. the plate is the fallback (a family without a painting still ships, from its plate);
 *  4. the plates and prompts live in art-sheets/promotion/tof/, out of the Art Desk's scan.
 */

/** family -> plate size (the family's largest deliverable, or an exact multiple of it) */
export const FAMILIES = {
  '16x9': { w: 1920, h: 1080, shot: 'land' },
  '9x16': { w: 1080, h: 1920, shot: 'port' },
  '2x3': { w: 1024, h: 1536, shot: 'port' },
  '1x1': { w: 1024, h: 1024, shot: 'sq' },
  '8x5': { w: 1360, h: 850, shot: 'land' },
  '4x3': { w: 1024, h: 768, shot: 'card' },
  '3x2': { w: 1024, h: 680, shot: 'card' },
}

/** [w, h, family, formats without the logo, formats with the logo] — the roadmap's list, verbatim */
export const SIZES = [
  [800, 800, '1x1', ['jpg', 'webp'], ['jpg', 'webp']],
  [1920, 1080, '16x9', ['jpg', 'webp'], ['jpg', 'webp']],
  [1080, 1920, '9x16', ['jpg'], ['jpg']],
  [800, 1200, '2x3', ['webp'], ['webp']],
  [1360, 850, '8x5', [], ['jpg']],
  [800, 450, '16x9', [], ['webp']],
  [400, 225, '16x9', [], ['jpg']],
  [512, 512, '1x1', [], ['jpg']],
  [628, 628, '1x1', [], ['jpg']],
  [512, 384, '4x3', [], ['jpg']],
  [512, 340, '3x2', [], ['jpg']],
]

// ─── the cast, as the game paints it ────────────────────────────────────────────────────────────────────────────────

const ANUBIS = `ANUBIS: a sleek BLACK jackal-headed god, very tall pointed ears, a thin gold band across the brow, a gold-and-lapis striped head-cloth falling either side of his face, a broad turquoise-and-gold collar, almond amber eyes, a calm sly confident half-smile.`
const AMMIT = `AMMIT THE DEVOURER: a huge lion-headed beast with a vast mane of flame-red fur, glowing red eyes, a wide-open snarling mouth full of big fangs, a heavy gold collar. Scary-fun, never gore.`
const SET = `SET: a red-ochre god with a long curved snout and two tall square-topped ears, glowing red eyes and a sly smirk, a deep red tunic and a gold collar.`
const DICE = `THE DICE: ivory-cream cube dice with rounded corners and thin dark-brown outlines. These are the game's own dice and they have NO PIPS AT ALL. EVERY face of every die, the front face AND the top face AND the side faces, everything you can see at any angle, carries ONE big, bold game icon instead of dots. The only icons that exist are the game's real die-face icons: a red double-bladed AXE on a wrapped wooden handle; an ARROW with orange fletching and a bronze head; a blue-and-gold HELM with a dark visor slit; a teal-and-gold round-boss SHIELD; an open tan HAND. Each visible face shows one of these five, and the faces you can see of ONE die must show DIFFERENT icons: a die seen at an angle shows THREE faces, and those three faces carry three DIFFERENT icons (for example axe on the front, shield on the top, helm on the side). The same icon on two or three visible faces of one die is WRONG: never three shields, never two helms, never axe-axe-axe. ALL FACES USE GAME ICONS, NEVER PIPS. A die with an icon on one face and plain dots on the other faces is WRONG, a die with dots anywhere is WRONG, a die with a number or letter is WRONG.`

// ─── the four scenarios ─────────────────────────────────────────────────────────────────────────────────────────────

export const SCENARIOS = {
  s1: {
    name: 'The throw',
    idea: 'a die hurled at the camera, a god smirking behind it',
    moment: `THE MOMENT: six ivory dice are hurled straight at the viewer out of a blinding burst of gold light, and the nearest one, ENORMOUS, shows a red AXE face. Behind it Anubis watches with a sly confident smirk, lit gold from below. The dice have not landed yet.`,
    cast: [ANUBIS, DICE],
    land: `LEFT TO RIGHT it reads as one burst: a shield die and a hand die tumble in on the left, the enormous axe die fills the centre and bottom, a helm die and an arrow die tumble in on the right, Anubis' face above and behind the big die.`,
    card: `The enormous axe die fills the lower centre, Anubis' face above and behind it in the gold burst, and only ONE shield die and ONE helm die tumble in at the sides. No other dice.`,
    sq: `STACKED, centre-weighted: Anubis' face in the upper middle, glowing in the gold burst; the enormous axe die fills the lower middle; only a shield die and a helm die (one each side, mid-height) tumble in beside it. No other dice.`,
    port: `TOP TO BOTTOM: Anubis' face in the upper third, lit gold from below inside the burst; the enormous axe die fills the lower middle; a shield die and a helm die tumble in at the two sides at mid-height; a small hand die and a small arrow die near the bottom edge on the left and in the lower middle (the lower-right stays calm).`,
    faces: {
      land: `Big centre die: front AXE, top SHIELD, side HELM. Left die one: front ARROW, side HAND, top SHIELD. Left die two: front HELM, side HAND, bottom AXE. Right die one: front SHIELD, side HELM, top AXE. Right die two: front HAND, side HELM, top ARROW.`,
      card: `Big centre die: front AXE, top SHIELD, side HELM. Left die: front SHIELD, side ARROW, top HAND. Right die: front HELM, side HAND, top ARROW.`,
      sq: `Big centre die: front AXE, top SHIELD, side HELM. Left die: front SHIELD, side ARROW, top HAND. Right die: front HELM, side HAND, top ARROW.`,
      port: `Big centre die: front AXE, top SHIELD, side HELM. Shield-side die: front SHIELD, side ARROW, top HAND. Helm-side die: front HELM, side HAND, top AXE. Small hand die: front HAND, side ARROW, top SHIELD. Small arrow die: front ARROW, side HELM, top AXE.`,
    },
    focus: `The enormous axe die and Anubis' face are the two things the eye lands on; the die alone is at least 40% of the frame's height.`,
    floor: `a deep lapis-blue table with tiny gold star dust, and a cream sand-coloured table surface under the dice`,
  },
  s2: {
    name: 'The duel',
    idea: 'two gods eye to eye across the table, two dice crackling between them',
    moment: `THE MOMENT: Anubis (left) and Ammit the Devourer (right) glare at each other across the table, very close to the camera, and two dice hang in the air between them: an AXE die and a HELM die, about to meet in a crackle of gold light. Nothing has hit yet. Anubis has the calm, sly, confident look; Ammit snarls with its mouth open.`,
    cast: [ANUBIS, AMMIT, DICE],
    land: `LEFT TO RIGHT: Anubis' head fills the left third, Ammit's head the right third, both in profile-leaning three-quarter view looking at each other, and the gap between them holds the two dice and the gold clash light.`,
    sq: `STACKED: Anubis' head in the upper half, Ammit's head in the lower half, both facing the middle where the two dice and the gold clash light sit.`,
    port: `TOP TO BOTTOM: Anubis' head fills the upper third, Ammit's head the lower third, both facing the middle where the two dice and the gold clash light sit.`,
    faces: `The AXE die: front AXE, top SHIELD, side ARROW. The HELM die: front HELM, top HAND, side AXE.`,
    focus: `The two faces and the gold light between them. A strong gold rim light on both faces; the faces are the biggest, sharpest things in the frame.`,
    floor: `a deep lapis-blue table with tiny gold star dust, and a cream sand-coloured table surface along the bottom`,
  },
  s3: {
    name: 'The smash',
    idea: 'a giant axe cracking a helm, shards and dice flying',
    moment: `THE MOMENT: a huge red double-bladed AXE swung down hits a blue-and-gold HELM, and the helm CRACKS and bursts into gold-edged blue shards with a flash of white-gold light, while dice fly out of the impact. Behind the impact the red-ochre god Set looms with a sly grin. This is the first instant of impact: the first crack and the first flying shards, not a finished wreck.`,
    cast: [SET, DICE],
    land: `The axe comes in from the upper left on a diagonal, the helm cracks at the centre, shards fan out to the right and bottom, Set's face is large and soft behind the impact on the left, and a hand-icon die and a shield-icon die tumble out on the right.`,
    sq: `The axe comes in diagonally from the upper left, the helm cracks in the centre, shards fan out around it, Set's face looms soft above the impact, one hand die tumbles out on the right.`,
    port: `TOP TO BOTTOM: Set's face looms soft in the upper third, the axe swings down diagonally into the helm in the middle third, shards and a hand die and a shield die fan out below it.`,
    faces: `The hand-icon die: front HAND, top ARROW, side HELM. The shield-icon die: front SHIELD, top AXE, side ARROW.`,
    focus: `The axe-on-helm impact is the whole picture, the biggest and brightest thing in the frame, with the axe blade at least a third of the frame's width.`,
    floor: `a deep lapis-blue table with tiny gold star dust, and a cream sand-coloured table surface under the impact`,
  },
  s4: {
    name: 'The weighing',
    idea: 'Ammit rises behind the golden scales of the verdict',
    moment: `THE MOMENT: the Weighing of the Heart. A pair of big golden scales stands in a lit temple hall, a hand-icon die in one pan and a round gold FAITH COIN with an ankh engraved on it in the other, the beam just starting to tip, while Ammit the Devourer rises behind the scales with its jaws open, waiting for the verdict. Three glowing god-stone tablets rest at the foot of the scales. The verdict has not come yet.`,
    cast: [AMMIT, DICE],
    land: `The scales stand left of centre, big and golden; Ammit's huge snarling head fills the right half behind them; the three tablets glow small at the bottom left; stone pillars and a violet-starry ceiling recede behind.`,
    sq: `Ammit's huge snarling head fills the upper middle, the big golden scales stand in front of it in the lower middle, the tablets glow small at the bottom left.`,
    port: `TOP TO BOTTOM: Ammit's huge snarling head in the upper third, the big golden scales in the middle third, the tablets glowing small at the bottom left.`,
    faces: `The die in the pan: front HAND, top SHIELD, side AXE.`,
    focus: `The golden scales and Ammit's face; the scales are one clear golden silhouette against the bright light behind them.`,
    floor: `a pale temple floor of cream stone with a gold glow, violet-and-cream pillars and a starry violet ceiling`,
  },
}

// ─── per-aspect paragraph ───────────────────────────────────────────────────────────────────────────────────────────

const SHOT = {
  '16x9': `THE SHOT: 16:9 WIDE HERO BANNER. The full-width image at the top of a game page, with room for the whole story left to right.`,
  '8x5': `THE SHOT: 8:5 WIDE BANNER (1360 x 850). Almost the wide hero banner, a little taller. Same story left to right; keep the focus a bit larger than in 16:9.`,
  '4x3': `THE SHOT: 4:3 CARD (1024 x 768). Small tiles at 512 px: FEWER things, each BIGGER than in the wide banner. Only the focus and one supporting element; drop the small extras.`,
  '3x2': `THE SHOT: 3:2 CARD (1024 x 680). Small tiles at 512 px: FEWER things, each BIGGER than in the wide banner. Only the focus and one supporting element; drop the small extras.`,
  '1x1': `THE SHOT: 1:1 SQUARE (1024 x 1024), shown as a 512 px tile. Centre-weighted: ONE subject fills the middle two thirds. Fewer things than the wide banner, each bigger; the story is stacked up-and-down, not left-to-right.`,
  '9x16': `THE SHOT: 9:16 TALL POSTER (1080 x 1920). ONE vertical gesture read top to bottom, NOT the landscape picture turned on its side: the focus sits in the middle third, the secondary face or object above or below it, the burst of light in the centre.`,
  '2x3': `THE SHOT: 2:3 TALL POSTER (1024 x 1536). ONE vertical gesture read top to bottom, NOT the landscape picture turned on its side: the focus sits in the middle third, the secondary face or object above or below it, the burst of light in the centre.`,
}

// ─── the prompt ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const promptFor = (sid, fam, { withPlate = true } = {}) => {
  const s = SCENARIOS[sid]
  const f = FAMILIES[fam]
  const ratio = fam.replace('x', ':')
  const exact = `${f.w} x ${f.h}`
  return `WHAT COMES BACK
ONE finished piece of cover art, ${ratio} (${exact} pixels, or the largest size you can make at exactly that ratio), painted edge to edge. One single image and nothing else: not a sheet of options, not a grid, not two versions side by side, not a mock-up of a store page or a phone screen, not a poster with a border or a mount. The painting runs all the way to all four edges.

WHAT IS NOT IN IT
· NO TEXT ANYWHERE. No title, no game name, no tagline, no caption, no number, no letters, no hieroglyph or rune that reads as a letter, no word on a sign, no signature, no watermark. Every game portal typesets the game's name over this art in its own type, and a painted title crosses theirs. It is the most common reason a cover is sent back.
· NO LOGO and no wordmark. The logo is added later, by hand, as its own layer.
· NO PIPS and no dice dots anywhere: all die faces use the game's icons.
· NO USER INTERFACE of any kind: no buttons, no health bars, no damage numbers, no counters, no badges, no timer, no arrows or hand cursors, no HUD, no phone or browser frame.
· No border, no frame, no rounded corners, no letterboxing, no bars. The art IS the whole rectangle.

WHAT IT IS
Cover art for VOLT FLICKER: a dice duel set in the underworld of ancient Egypt. You roll six dice, keep the best, and lock them in: axes smash helms, arrows pierce shields, golden faces buy faith, and god stones turn the round. The art direction is rich and warm, deep LAPIS BLUE and shining GOLD against cream sand, with the cartoon gods of the game as the characters.
${s.moment}

THE CAST: draw exactly these. They are the game's own characters${withPlate ? ', and the attached plate shows each one' : ''}.
${s.cast.map((c) => `· ${c}`).join('\n')}
· Do NOT add other characters: no humans, no pharaohs, no mummies, no extra gods.

${SHOT[fam]}
${s[f.shot] ?? s.land}
DICE FACES, EXACT (each die shows three DIFFERENT icons, no repeats on one die, no dots): ${typeof s.faces === 'string' ? s.faces : (s.faces[f.shot] ?? s.faces.land)}
${withPlate ? `
READ THE ATTACHED PLATE
The attached image is a rough BLOCKING PLATE, not a picture to copy. Every element in it is the game's own artwork, dropped in at the size and place it belongs. Take exactly these three things from it:
· WHO AND WHAT IS IN IT: these characters and objects, with these silhouettes and these colours.
· WHERE THINGS ARE: each at roughly the size and place the plate gives it.
· WHAT THE WORLD IS: ${s.floor}.
Change everything else. The plate is stiff, flatly stacked, evenly lit and has no atmosphere, and fixing that is the job. The characters in it are flat round portrait medallions: repaint them as real characters with heads, shoulders and volume, in new poses, with the expressions described above. The pale gold rays are only a placeholder for real light. Add real light and shadow, flying gold sparks, dust and depth.
` : ''}
WHAT MAKES IT CLICKABLE: this is the whole job
This image is judged at about 250 pixels wide, for a fifth of a second, in a grid of forty other games. Everything below is about winning THAT look, not about being a nice illustration at full size.
· ONE SUBJECT, ENORMOUS. ${s.focus}
· THE FACE IS THE HOOK. At least one character face is big, clear and full of attitude; the eyes are the brightest, sharpest thing on it.
· THE MOMENT IS THE ONE BEFORE. The hit, the throw or the verdict has NOT landed yet. There is a charged gap. The picture is tension, not aftermath.
· MAXIMUM CONTRAST WHERE THE EYE LANDS. A blinding white-gold burst of light sits directly behind the focus, so the subject is silhouetted against the brightest light in the image; the rest of the frame is the deep lapis blue. A warm gold hero against a cool blue world.
· EVERYTHING POINTS AT IT. Light rays, tumbling dice, flying shards and the gods' gaze all lead back to the focus.
· THREE PLANES OF DEPTH. Something large, sharp and cropped by the frame in the foreground; the subject crisp in the middle; a soft, slightly out-of-focus background.
· A QUIET EDGE AND A BRIGHT CENTRE. The picture darkens and cools toward all four corners.
· NOTHING IMPORTANT IN THE OUTER EIGHTH of the frame on any side, apart from one cropped foreground element. Portals crop this image to shapes nobody warned us about.
· TWO CALM CORNERS. The upper-left corner (about a quarter of the width and a third of the height) holds only soft light, sparks and background: no face and no bright burst. The lower-right corner (about a third of the width and a quarter of the height) holds only floor, soft light and dim background. Logos will be placed in them later, by hand.

THE CAMERA
A slightly low, close three-quarter view with a touch of wide-angle drama: the focus leans toward the camera, with real volume and cast shadows. Not a flat diagram and not a flat side view.

COLOUR
Warm hero, cool world. Deep lapis blue (never black), shining gold, cream ivory for the dice, warm red for the axe and for Ammit's mane, teal accents. Saturated and punchy. The darkest tones are a deep blue, never a muddy brown and never a pure black wash. No sepia, no desaturated grade, no dark or moody version of this.

STYLE: the game's own art direction
· Rich hand-painted cartoon fantasy: bold clean dark-brown outlines, saturated colour with soft painterly cel shading and one crisp glossy highlight per shape, jewel-like gold and lapis. The same finish as the attached cast.
· Chunky, readable silhouettes that still read when the whole image is 250 pixels wide.
· THIS IMAGE KEEPS ITS OWN GROUND. A cover IS the floor, the light and the shadow. Paint a cast shadow under every object, warm bounce light from the burst across the table, a cool rim light, a gentle depth-of-field blur on the far plane, and a vignette.
AVOID: photographic texture, 3D-render plastic gloss, thin grey or broken outlines, fine detail that turns to mush at thumbnail size, gore, and text of any kind.

CHECK BEFORE YOU ANSWER
· Is there a single letter, digit, symbol that reads as writing, or logo anywhere in the image? There must not be one.
· Is there a button, a bar, a badge, a cursor or a frame anywhere? There must not be.
· Does the painting reach all four edges, with no border and no bars?
· Look at every die, face by face, and name the icon on each visible face: are the visible faces of each die three DIFFERENT icons, with no icon repeated on the same die?
· Look at every die, face by face: does EVERY visible face (front, top AND sides) show an axe, arrow, helm, shield or hand icon, with NO dots or pips on any face and no icon-on-one-face-dots-on-the-others dice?
· Is the focus the biggest, brightest and most readable thing, with its face or silhouette against the gold burst?
· Are the upper-left and lower-right corners calm?
· Would a stranger understand "a dice duel between gods" from a 250-pixel-wide copy?

OUTPUT
One image, ${ratio}, ${exact} pixels or the largest exact ${ratio} size you can produce. PNG if you can, JPEG otherwise. No text, no logo, no interface, no border.`
}
