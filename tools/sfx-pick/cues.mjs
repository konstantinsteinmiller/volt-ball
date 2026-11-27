// The cues of the dice resolution that get recorded takes to choose from. `seconds` is the length asked for; `note` says where the game plays it.
export const CUES = [
  {
    id: 'charge',
    title: 'Charge-up',
    note: 'Plays as an attacker rears back before a strike lands (about 0.3 s, then the weapon flies).',
    prompts: [
      { text: 'Short rising magical charge-up, golden energy gathering fast, clean game sound effect, no music', seconds: 0.8 },
      { text: 'Quick war axe wind-up: a metallic shimmer rising in pitch, then cut off sharply, game sfx', seconds: 0.7 },
      { text: 'Fast ascending energy swell with a bright crystalline sparkle on top, ends abruptly, game sfx', seconds: 0.8 },
      { text: 'Low rumble of power rising into a bright airy whistle, short charge before a heavy blow, game sfx', seconds: 0.9 },
      { text: 'Whoosh of air and a rising humming tone as a heavy weapon is raised overhead, short, game sfx', seconds: 0.7 }
    ]
  },
  {
    id: 'crack',
    title: 'Stone crack',
    note: 'Plays when a weapon lands in a life stone and the stone cracks but holds (or just before it bursts).',
    prompts: [
      { text: 'A single sharp crack of a gemstone fracturing, dry and short, game sound effect', seconds: 0.6 },
      { text: 'Heavy axe striking a crystal gem: hard impact with a glassy crack, short, game sfx', seconds: 0.7 },
      { text: 'Stone and ceramic splitting with a crisp crack and tiny falling debris, short, game sfx', seconds: 0.8 },
      { text: 'Crisp crystal crack with a deep thud underneath, short, impactful, game sfx', seconds: 0.7 },
      { text: 'An arrow thunks into a stone with a light crack and a short ring, game sfx', seconds: 0.6 }
    ]
  },
  {
    id: 'block-helm',
    title: 'Axe hits a helmet',
    note: 'Plays when an axe is stopped by a helm (the blocker rises out of its die and takes the blow).',
    prompts: [
      { text: 'A heavy battle axe striking a bronze helmet: a loud metallic clang with a short ring, game sfx', seconds: 0.8 },
      { text: 'Axe blade clanging off a metal helmet, sharp metallic impact and a brief ring-out, game sound effect', seconds: 0.7 },
      { text: 'Dull heavy clang of an axe on a bronze helm with a small spark shimmer, short, game sfx', seconds: 0.8 },
      { text: 'Hard metal-on-metal block, a deep gong-like clang, cut short, fantasy game sfx', seconds: 0.9 },
      { text: 'A sword-fight parry on armour: a bright metallic clash followed by a quick rattle, game sfx', seconds: 0.7 }
    ]
  },
  {
    id: 'block-shield',
    title: 'Arrow hits a shield',
    note: 'Plays when an arrow is stopped by a shield.',
    prompts: [
      { text: 'An arrow thudding into a wooden shield with a hollow knock and a small twang, game sfx', seconds: 0.6 },
      { text: 'Arrow striking a metal-rimmed shield: a sharp tock and a quick vibrating ping, game sound effect', seconds: 0.7 },
      { text: 'A short hollow wooden thump of an arrow hitting a round shield, with a faint rattle, game sfx', seconds: 0.6 },
      { text: 'Arrow deflected off a bronze shield, a bright tink and a ricochet whistle, fantasy game sfx', seconds: 0.7 },
      { text: 'Solid thunk of an arrow stopped dead by a shield, then a tiny shaft wobble twang, game sfx', seconds: 0.7 }
    ]
  },
  {
    id: 'hand-steal',
    title: 'Hand steals a faith token',
    note: 'Plays when a hand reaches out and snatches a faith coin from the other side.',
    prompts: [
      { text: 'A quick sneaky snatch of a gold coin: a swish and a small bright coin clink, game sfx', seconds: 0.7 },
      { text: 'A hand grabbing a coin off a plate, a soft whoosh then a metallic coin tink, game sound effect', seconds: 0.7 },
      { text: 'Cheeky magical theft: a rising shimmer and a single coin chime, short, game sfx', seconds: 0.8 },
      { text: 'Light fast pickpocket sound, cloth swipe and a coin jingle, game sfx', seconds: 0.6 },
      { text: 'Gold coin whisked away with a tiny magical whoosh and a sparkle, game sfx', seconds: 0.8 }
    ]
  },
  {
    id: 'god-damage',
    title: 'God stone deals damage',
    note: 'Plays when a god effect (Sobek, Babi, Anubis...) destroys enemy life stones.',
    prompts: [
      { text: 'A divine bolt of power striking down: a booming magical impact with crackling energy, fantasy game sfx', seconds: 1.0 },
      { text: 'A god smiting an enemy: a deep rumbling blast and a bright crack of lightning, game sfx', seconds: 1.0 },
      { text: 'Fiery magical explosion with a heavy sub-bass thud and sizzling debris, short, game sfx', seconds: 0.9 },
      { text: 'Ancient curse hitting its target: a dark whoosh then a violent crunching impact, game sfx', seconds: 1.0 },
      { text: 'Powerful holy strike, a thunderclap followed by a shimmering shockwave, game sfx', seconds: 1.0 }
    ]
  },
  {
    id: 'god-heal',
    title: 'God stone heals you',
    note: 'Plays when a god effect (Tawaret, Isis, Osiris...) restores life stones.',
    prompts: [
      { text: 'A gentle magical healing chime: warm rising harp-like sparkles that resolve softly, game sfx', seconds: 1.0 },
      { text: 'Soft restoring glow, shimmering bells ascending with a warm airy swell, fantasy game sfx', seconds: 1.0 },
      { text: 'A calm blessing sound, soft choir-like pad swelling with twinkling chimes, game sfx', seconds: 1.2 },
      { text: 'Crystals reforming: tinkling glassy notes rising and a soft whoosh of light, game sfx', seconds: 1.0 },
      { text: 'Quick healing spell, bright ascending sparkle glissando and a warm chord, game sfx', seconds: 0.9 }
    ]
  },
  {
    id: 'god-power',
    title: 'God stone powers up unblocked damage',
    note: 'Plays when a god effect (Serqet, Horus) strengthens the hits that get through.',
    prompts: [
      { text: 'A power-up surge: a rising aggressive energy swell with a metallic shimmer, then a punchy accent, game sfx', seconds: 1.0 },
      { text: 'Weapons empowered by a god: a fiery whoosh and a growling rising tone ending in a bright ping, game sfx', seconds: 1.0 },
      { text: 'Battle-cry magic buff, a deep pulse and a rising brassy shimmer, fantasy game sfx', seconds: 1.0 },
      { text: 'Sharpening and charging: a quick blade scrape rising into a glowing energy hum, game sfx', seconds: 0.9 },
      { text: 'Strength blessing, a warm thump and a rising sparkling whoosh, short, game sfx', seconds: 0.9 }
    ]
  },
  {
    id: 'die-removed',
    title: 'An enemy die is destroyed',
    note: 'Plays when a god effect (Set, Geb, Nut) removes dice: they dissolve.',
    prompts: [
      { text: 'A die dissolving into dust: a soft crumbling hiss with a low magical fade, game sfx', seconds: 0.9 },
      { text: 'Magical disintegration, glassy particles scattering and a descending whoosh, game sfx', seconds: 0.9 },
      { text: 'Stone cube crumbling to sand with a dark whisper, short, fantasy game sfx', seconds: 0.9 },
      { text: 'A curse snuffing out an object: a sucking whoosh and a faint pop, game sfx', seconds: 0.8 },
      { text: 'Wooden dice cracking and turning to ash, brittle crackles and a soft exhale, game sfx', seconds: 0.9 }
    ]
  },
  {
    id: 'die-stolen',
    title: 'A die is taken (Nekhbet)',
    note: 'Plays when an enemy die flies over to your side.',
    prompts: [
      { text: 'A vulture swooping and snatching a prize: a feathery whoosh and a sharp talon snap, game sfx', seconds: 0.9 },
      { text: 'Magical pull, an object being yanked across a table with a rising whoosh and a soft thud, game sfx', seconds: 0.8 },
      { text: 'A quick bird of prey swoop with a screech accent and a clack of a die landing, game sfx', seconds: 0.9 },
      { text: 'Sleight-of-hand theft: a whoosh, a little magical sparkle, and a die clacking down, game sfx', seconds: 0.8 },
      { text: 'Wings flapping once with a rising whoosh then a wooden clack, short, game sfx', seconds: 0.8 }
    ]
  },
  {
    id: 'cast-cancel',
    title: 'A cast is cancelled (Bes)',
    note: 'Plays when the god Bes cancels an enemy cast.',
    prompts: [
      { text: 'A spell fizzling out: a deflating whoosh and a comedic downward pop, game sfx', seconds: 0.8 },
      { text: 'Magic being cancelled, a sharp zap then a descending power-down whine, game sfx', seconds: 0.8 },
      { text: 'Spell countered: a glassy shatter of energy and a short buzzer-like thud, game sfx', seconds: 0.8 },
      { text: 'A cheeky dwarf-god blowing a raspberry, short, with a deflating spell fizz, game sfx', seconds: 0.9 },
      { text: 'Energy snuffed out, a sudden vacuum suck and a soft thump, short, game sfx', seconds: 0.7 }
    ]
  },
  {
    id: 'god-faith',
    title: 'God stone grants faith',
    note: 'Plays when an economy god (Nephthys) pays faith.',
    prompts: [
      { text: 'A shower of golden coins and sparkles, bright jingling and a warm shimmer, game sfx', seconds: 1.0 },
      { text: 'Blessing of wealth: ascending chimes with a rich coin cascade, fantasy game sfx', seconds: 1.0 },
      { text: 'Glittering magical coins falling into a bowl with a pleasant ring, game sfx', seconds: 1.0 },
      { text: 'Sparkling harp glissando with a few gold coin clinks, short, game sfx', seconds: 0.9 },
      { text: 'A warm sparkle burst and soft metallic ting-ting-ting rising, game sfx', seconds: 0.8 }
    ]
  }
]
