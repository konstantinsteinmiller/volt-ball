// Volt Ball sound lab: every in-game sound, five distinct designs each (ElevenLabs Sound Effects).
//   node tools/sound-lab/gen.mjs [--only jump,land] [--takes 5] [--force]   generate the takes
//   node tools/sound-lab/serve.mjs [port]                                  listen, pick, save picks.json
// One sonic identity across all of them: crisp, punchy, stylized-cartoon electric sci-fi
// (a hand-inked storm world, a lightning-ball hero, cute toy robots), never gory, never realistic war.
const STYLE = 'polished modern AAA game sound effect, punchy and crisp, stylized cartoon sci-fi, clean mix, no music, no voice, no reverb tail longer than the sound'
const s = (text, seconds, influence) => ({ text: `${text}. ${STYLE}`, seconds, ...(influence ? { influence } : {}) })

export const CUES = [
  // ── the hero ──
  { id: 'jump', title: 'Jump', note: 'Every jump of the lightning ball (very frequent: must stay pleasant).', prompts: [
    s('A short springy electric hop: a bright upward zip with a tiny static crackle', 0.5),
    s('Quick rising synth blip with a soft electric fizz, cartoon jump', 0.5),
    s('A light whoosh upward with a small spark pop at the start', 0.5),
    s('Bouncy rubber-ball boing mixed with a thin electric chirp', 0.5),
    s('Tiny tesla-coil snap followed by an airy rising swish', 0.5)] },
  { id: 'land', title: 'Land', note: 'The ball lands on the ground after a jump.', prompts: [
    s('Soft heavy thud of a small ball landing on metal with a short static crackle', 0.5),
    s('A muffled bump on stone with a spray of tiny electric sparks', 0.5),
    s('Low punchy landing impact, a squishy bounce with a zap tail', 0.5),
    s('Short metallic clunk on a steel grate with a crackle of electricity', 0.5),
    s('Dull thump with a little sizzling discharge into the floor', 0.5)] },
  { id: 'roll', title: 'Rolling step', note: 'Plays rhythmically while the ball rolls along the floor (very frequent, very quiet in the mix).', prompts: [
    s('A single soft electric tick, like a spark touching metal', 0.5),
    s('Tiny crackle of static as a glowing ball rolls over a seam', 0.5),
    s('Very short soft pebble roll tap with a faint buzz', 0.5),
    s('Small dry zap click, subtle', 0.5),
    s('Soft rubbery roll pat with a micro static fizz', 0.5)] },
  { id: 'dash', title: 'Dash', note: 'A fast horizontal dash (with a lightning streak).', prompts: [
    s('Fast electric whoosh dash, a crackling streak passing by', 0.6),
    s('Sharp sci-fi air dash: a quick swoosh with a buzzing lightning trail', 0.6),
    s('Explosive burst of speed: a thunderclap pop into a fading zip', 0.7),
    s('Jet-like short thrust with sparkling static', 0.6),
    s('Quick whip-crack of electricity and rushing wind', 0.6)] },
  { id: 'wallslide', title: 'Wall slide', note: 'Loops while the ball slides down a wall (we loop a slice of it).', prompts: [
    s('Continuous gritty scrape of a ball sliding down a metal wall with crackling sparks', 1.5),
    s('Sizzling friction hiss with electric crackle, steady', 1.5),
    s('Grinding sparks on steel, steady and not too harsh', 1.5),
    s('Soft rasp of sliding plus buzzing static, steady texture', 1.5),
    s('Electrical arc welding crackle, steady and controlled', 1.5)] },
  { id: 'walljump', title: 'Wall jump', note: 'Kicking off a wall.', prompts: [
    s('Springy kick off a metal wall: a clang and an upward electric zip', 0.6),
    s('Short ricochet ping with a spark burst', 0.5),
    s('Punchy push-off thump into a rising whoosh', 0.6),
    s('Bright tesla zap snap and a quick swish', 0.5),
    s('Metal tap and bouncy electric boing', 0.5)] },
  { id: 'arrive', title: 'Arrive / respawn', note: 'The hero arrives at a stage as a lightning strike from the sky (stage start, respawn, continue).', prompts: [
    s('A lightning bolt strikes the ground: a sharp crack of thunder and a crackling energy materialize', 1.5),
    s('Sci-fi teleport-in: a descending zap, a thunder crack and a bright shimmering form-up', 1.5),
    s('Huge electric strike impact with a short rumble and a cute power-up chime at the end', 1.8),
    s('Fast falling energy whistle ending in a thunderclap and sparkling sizzle', 1.5),
    s('Electric charge rushing down into a punchy boom and a crisp static settle', 1.4)] },
  // ── the weapon ──
  { id: 'charge', title: 'Charge (hold)', note: 'Rises for 2.5 s while the shot is held (the game loops the top part).', prompts: [
    s('Rising electric charge-up whine, building energy, crackling, steadily climbing in pitch', 2.5),
    s('Sci-fi buster charging: a humming tone rising with shimmering sparkles', 2.5),
    s('Tesla coil spinning up, buzzing and getting brighter', 2.5),
    s('Deep power hum swelling into a high bright electric whistle', 2.5),
    s('Pulsing rising synth charge with crackling static, energetic', 2.5)] },
  { id: 'charge-full', title: 'Charge full (lock)', note: 'The moment the charge is full (or locks at what you can afford).', prompts: [
    s('Bright crystalline ding with a crackle: fully charged', 0.6),
    s('Short power-up chime chord with an electric shimmer', 0.7),
    s('A crisp metallic lock click plus a high sparkling ring', 0.6),
    s('Sharp electric snap into a sustained bright note', 0.7),
    s('Two-note rising ping with static sparkle', 0.6)] },
  { id: 'shot', title: 'Charge shot (partial)', note: 'Releasing a partly charged shot (a medium bolt).', prompts: [
    s('Punchy electric blaster shot, a sharp zap with a short crackle', 0.5),
    s('Lightning bolt fired: a whip-crack and a sizzling tail', 0.6),
    s('Compact sci-fi energy shot, bright and snappy', 0.5),
    s('Tesla discharge pop with a quick thunder snap', 0.6),
    s('Laser zap mixed with a crackling spark burst', 0.5)] },
  { id: 'shot-max', title: 'Charge shot (FULL)', note: 'The full-power fat lightning beam: the hero\'s signature sound.', prompts: [
    s('Massive lightning beam blast: a huge thunder crack, a roaring electric beam and a crackling tail', 1.6),
    s('Enormous charged cannon release: a bass boom into a screaming electric beam', 1.6),
    s('Giant tesla discharge: an explosive zap, a sustained crackling roar, a sizzle fade', 1.8),
    s('Epic plasma beam firing with thunder and a shimmering high whine', 1.6),
    s('Powerful kamehameha-like energy wave but electric: whoosh, boom and crackling sustain', 1.8)] },
  { id: 'burst', title: 'Discharge (radial)', note: 'A ring of lightning bursting out all around the hero.', prompts: [
    s('Circular electric shockwave burst: a deep pulse and crackling ring spreading out', 1.0),
    s('EMP blast: a low thump and a sizzling electric ring', 1.0),
    s('Explosive static discharge in all directions, sharp and powerful', 0.9),
    s('Thunderclap with a swirling electric whoosh outward', 1.0),
    s('Energy nova burst: a bright zap and wobbling electric hum', 1.0)] },
  { id: 'fizz', title: 'No energy (refused)', note: 'You try to shoot without enough Volt.', prompts: [
    s('Weak electric fizzle, a sad sputtering spark', 0.5),
    s('Short error buzz with a dying static crackle', 0.5),
    s('Dry click and a tiny fading fizz, empty battery', 0.5),
    s('Low sputter of an engine failing, electric', 0.5),
    s('Cartoon puff of a failed spark', 0.5)] },
  { id: 'weapon-switch', title: 'Weapon switch', note: 'Cycling to another weapon (Arc Mortar, Storm Feather, Boomer Coil).', prompts: [
    s('Mechanical weapon swap click with a short electric chirp', 0.5),
    s('Quick sci-fi gear change: clack and rising blip', 0.5),
    s('Cartridge slot-in click and a bright ping', 0.5),
    s('Short servo whirr ending in a snap', 0.5),
    s('Two quick UI blips with a static tick', 0.5)] },
  // ── pickups ──
  { id: 'capsule', title: 'Volt capsule (small)', note: 'Picking up a small energy capsule (frequent; combos climb in pitch).', prompts: [
    s('Bright sparkly pickup chime with a small electric zap', 0.5),
    s('Cute energy collect blip, upward and shiny', 0.5),
    s('Crystal coin-like ding with a fizz of static', 0.5),
    s('Quick ascending arpeggio blip, electric and cheerful', 0.6),
    s('Soft glassy pop with a sparkle', 0.5)] },
  { id: 'capsule-big', title: 'Volt capsule (big)', note: 'A big capsule: a big refill.', prompts: [
    s('Rich power-up refill: a rising shimmering chord and an electric surge', 1.0),
    s('Big energy pickup: a whoosh up into a bright crackling chime', 1.0),
    s('Satisfying battery charge sound, filling up with sparkles', 1.2),
    s('Magical electric power-up fanfare sting, short', 1.1),
    s('Deep hum rising into a bright crystal ring', 1.0)] },
  { id: 'tank', title: 'Energy tank found', note: 'Finding a hidden energy tank (a secret): should feel special.', prompts: [
    s('Secret discovered jingle: a short sparkling ascending chime with an electric glow', 1.5),
    s('Treasure found power-up sting, bright and rewarding, electric', 1.5),
    s('Glittering magical reveal with a deep energy hum underneath', 1.6),
    s('Heroic little pickup fanfare with crackling sparks', 1.5),
    s('Crystal bells cascade with a satisfying power surge', 1.5)] },
  // ── damage ──
  { id: 'hurt', title: 'Hero hit', note: 'The hero takes damage (must be clear and readable).', prompts: [
    s('Sharp electric shock hit with a crunchy impact and a short distorted buzz', 0.6),
    s('Painful cartoon hit: a punchy smack and a crackling short-circuit', 0.6),
    s('Glitchy damage zap with a quick low thud', 0.5),
    s('Metallic impact and a sputtering electric fizzle', 0.6),
    s('Sudden harsh static burst with a downward pitch drop', 0.6)] },
  { id: 'death', title: 'Hero destroyed', note: 'The lightning ball bursts apart (out of Volt).', prompts: [
    s('Electric ball bursting: a pop, a crackling explosion of sparks and a falling tone', 1.5),
    s('Power failure: a big zap, sparks scattering and a sad descending whine', 1.6),
    s('Shattering energy orb, glassy burst with an electric sizzle fading out', 1.5),
    s('Cartoon short-circuit explosion with a wobbling downward synth', 1.5),
    s('Thunder pop and a dying electric hum winding down', 1.5)] },
  // ── enemies ──
  { id: 'enemy-hit', title: 'Enemy hit (survives)', note: 'A shot hits a cute toy robot that survives (frequent).', prompts: [
    s('Metallic clank on a small toy robot with a spark', 0.5),
    s('Tinny ping hit with a little electric crack', 0.5),
    s('Hollow plastic-and-metal bonk with a zap', 0.5),
    s('Short armor tink and static snap', 0.5),
    s('Punchy small impact on a robot shell, bright', 0.5)] },
  { id: 'enemy-die', title: 'Enemy destroyed', note: 'A cute toy robot pops and breaks into parts.', prompts: [
    s('Small cartoon robot explosion: a pop, flying bolts and springs, a crackle', 0.9),
    s('Punchy little blast with metal parts clattering', 0.9),
    s('Toy robot breaking apart: a boing, a pop and scattering screws', 0.9),
    s('Electric overload pop with a satisfying crunchy boom', 0.8),
    s('Quick bright explosion with sparkly debris', 0.8)] },
  { id: 'turret-fire', title: 'Turret burst', note: 'The little gatling turret fires a burst of three cannonballs.', prompts: [
    s('Toy gatling gun firing three quick puffy pops', 0.7),
    s('Three rapid cartoon cannon thumps', 0.7),
    s('Mechanical rattle burst of three compressed-air shots', 0.7),
    s('Quick triple pew pew pew from a cute robot cannon', 0.7),
    s('Three short punchy blaster pops with a spinning barrel whirr', 0.8)] },
  { id: 'tank-fire', title: 'Tank lobs a shell', note: 'The little tank lobs an arcing shell.', prompts: [
    s('Cartoon tank cannon: a deep hollow thoomp', 0.7),
    s('Mortar launch: a low pop and a rising whistle', 0.9),
    s('Chunky toy cannon boom with a bouncy recoil clank', 0.7),
    s('Thick muffled cannon shot with a springy rattle', 0.7),
    s('Low punchy launch thud with an airy whoosh', 0.8)] },
  { id: 'shell-impact', title: 'Shell explodes', note: 'An enemy shell bursts on a wall or the floor.', prompts: [
    s('Small cartoon explosion with a crunchy boom', 0.7),
    s('Punchy impact blast with dirt and debris', 0.7),
    s('Bright compact explosion with a crackle', 0.6),
    s('Thick thud and fiery puff', 0.6),
    s('Quick boom with metallic shrapnel tinkle', 0.7)] },
  { id: 'charger-rev', title: 'Charger winds up', note: 'The drill robot crouches and revs before it rushes you (the warning).', prompts: [
    s('Small drill revving up fast, whirring and rising', 0.6),
    s('Cartoon engine rev with an angry whine', 0.6),
    s('Spinning drill spool-up with a grinding buzz', 0.6),
    s('Toy motor wind-up getting faster', 0.6),
    s('Revving buzz saw, short and menacing but cute', 0.6)] },
  // ── world ──
  { id: 'shatter', title: 'Crystal plug shatters', note: 'A full charge breaks a crystal wall.', prompts: [
    s('Big crystal shattering into pieces with an electric boom', 1.2),
    s('Glass wall exploding with tinkling shards falling', 1.3),
    s('Heavy ice-like crystal crack and burst', 1.2),
    s('Magical gem smashing with a bright ringing tail', 1.2),
    s('Rock-and-crystal blast with debris clatter', 1.2)] },
  { id: 'switch', title: 'Conductor powered', note: 'A conductor node lights up and powers a lift or bridge.', prompts: [
    s('Electric relay switching on: a clunk and a rising power hum', 1.0),
    s('Machinery powering up with a buzzing surge', 1.1),
    s('Breaker thrown with a zap and a whirring motor start', 1.0),
    s('Bright activation chime with electric crackle', 0.9),
    s('Heavy switch clack and a humming generator spin-up', 1.1)] },
  { id: 'gate', title: 'Stage clear (extraction gate)', note: 'Reaching the exit gate: the win moment before the results.', prompts: [
    s('Victory sting: a bright electric fanfare and a sparkling whoosh', 2.0),
    s('Triumphant short jingle with lightning crackles, energetic', 2.0),
    s('Teleport-out zap into a cheerful rising chime chord', 1.8),
    s('Heroic synth fanfare with a thunder accent, short', 2.0),
    s('Rewarding power-up chord swell with sparkles', 1.8)] },
  // ── bosses ──
  { id: 'boss-warning', title: 'Boss warning', note: 'The boss intro plate (WARNING) as the arena locks.', prompts: [
    s('Alarm siren pulses with a deep electric drone, ominous but stylized', 2.0),
    s('Heavy boss intro: a deep boom and a rising menacing synth', 2.0),
    s('Warning klaxon blasts with thunder rumble', 2.0),
    s('Dramatic sci-fi alert beeps over a low rumble', 2.0),
    s('Big metallic slam and an electric hum swelling', 2.0)] },
  { id: 'boss-crack', title: 'Boss armor cracks', note: 'A full charge cracks one of the boss\'s armor plates (the big payoff).', prompts: [
    s('Heavy armor plate cracking: a huge metallic crunch and an electric explosion', 1.2),
    s('Massive impact with breaking metal and crackling sparks', 1.2),
    s('Thunderous hit with shattering plates and a deep bass boom', 1.3),
    s('Big robot taking damage: clang, crunch, short-circuit buzz', 1.2),
    s('Explosive crack with debris and a distorted electric roar', 1.2)] },
  { id: 'boss-death', title: 'Boss destroyed', note: 'The boss blows up (a chain of explosions).', prompts: [
    s('Chain of explosions building into a huge final blast with electric crackles', 3.0),
    s('Giant robot exploding: rumbling booms, metal debris and a thunder finale', 3.0),
    s('Series of punchy blasts into a massive shockwave and sizzling tail', 3.0),
    s('Big cartoon boss explosion with sparkling debris and a victorious ring', 3.0),
    s('Overloading reactor whine into a colossal electric explosion', 3.0)] },
  // ── the Storm Flutter's taunt (roadmap #11): its takes are MADE, not prompted here — a designed ElevenLabs voice laughing, plus
  // two Sound Effects takes, each with the robot edge: tools/sound-lab/flutter-laugh.mjs. gen.mjs skips a `made` cue.
  { id: 'flutter-laugh', made: 'tools/sound-lab/flutter-laugh.mjs', title: 'Storm Flutter laughs', note: 'The boss bird mocks the hero as it flies over stage 6 ("Catch me if you can! HA HA HA!"): an evil, robotic bird cackle, about 2-3 s.', prompts: [
    { text: 'Designed voice (evil robotic cartoon bird): [mischievously] Heh heh heh... [cackles] HA HA HAAA! + robot edge', seconds: 2.8 },
    { text: 'Designed voice: [mocking laughter] Hehehehe! Ha ha ha ha ha! + robot edge', seconds: 2.8 },
    { text: 'Designed voice: [mocking laughter] HA HA HA HA HA HA! + robot edge', seconds: 2.8 },
    { text: 'Sound effect: small robot bird villain, fast squawking cackle + robot edge', seconds: 2.2 },
    { text: 'Sound effect: evil cartoon villain bird cackling, metallic vocoder edge + robot edge', seconds: 2.2 }] }
]
