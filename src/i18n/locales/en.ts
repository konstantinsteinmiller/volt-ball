// English source bundle. Single source of truth for translation keys — every
// new player-facing string gets a key here first; the per-language files in
// this folder mirror the shape. Vite ships each non-English locale as its own
// lazy chunk (see `src/i18n/index.ts`).
export default {
  'volt': {
    'level': {
      '1': "Spark",
      '2': "Conductor",
      '3': "Gunner",
      '4': "Threshold",
      '5': "Sealed Vault",
      '6': "Storm Flutter",
      '7': "Capacitor Run",
      '8': "Substation",
      '9': "Bastion Flicker",
      '10': "Cascade",
      '11': "Meltdown Approach",
      '12': "The Final Flicker",
      '13': "Sky Raid",
      '14': "Gap Run",
      '15': "Generator Yard",
    },
    'boss': {
      '3': {
        'title': "Artillery core",
        'name': "Gunner"
      },
      '6': {
        'title': "Storm diver",
        'name': "Storm Flutter"
      },
      '9': {
        'title': "Relay warden",
        'name': "Bastion Flicker"
      },
      '12': {
        'title': "Grid overlord",
        'name': "The Final Flicker"
      },
      '13': {
        'title': "Flying Fortress",
        'name': "Iron Nimbus"
      },
      'warning': "Warning"
    },
    'hud': {
      'stages': "Stages",
      'debt': "Debt {n}%",
      'weapon': "Switch weapon",
      'tank': "Use energy tank",
      'bolt': "Call Bolt",
      'volt': "Volt",
      'tankHint': "Full energy",
      'tankHintTouch': "Tap: full energy",
      'progress': "Stage {n} of {total}",
    },
    'legend': {
      'move': "Move",
      'jump': "Jump",
      'dash': "Dash",
      'beam': "Charge shot",
      'radial': "Discharge",
      'hold': "hold"
    },
    'touch': {
      'beam': "Beam",
      'burst': "Burst",
      'punch': "Punch",
      'eject': "Hop out",
      'rise': "RISE",
      'dash': "Dash",
      'jump': "Jump"
    },
    'result': {
      'extracted': "Extracted",
      'bossDown': "Boss down",
      'stageClear': "Stage clear",
      'road': "Stages to the boss: {n}",
      'bossNext': "Boss next!",
      'newSkill': "New skill ahead!",
      'systemPurged': "System purged",
      'time': "Time",
      'voltLeft': "Volt left",
      'hits': "Hits taken",
      'next': "Next",
      'replay': "Replay",
      'best': "Best",
      'newBest': "New best!",
      'newWeapon': "New weapon",
      'finaleTitle': "Grid restored",
      'finaleStages': "All {n} stages cleared",
      'finaleMedals': "Medals {got} / {total}",
      'stages': "Stages"
    },
    'select': {
      'title': "Select stage",
      'boss': "Boss"
    },
    'options': {
      'reduceMotion': "Reduce motion",
      'resetBody': "All unlocked stages will be lost. Start again from stage 1?",
      'difficulty': "Difficulty",
      'graphics': "Effects",
      'ghost': "Best-run ghost",
      'golden': "Golden hero",
      'controls': "Controls",
      'keyboard': {
        'auto': "Detect keyboard layout",
        'layout': "Keyboard layout",
        'detected': "Detected: {layout}",
        'bindings': "Key bindings",
        'press': "Press a key… (Esc to cancel)",
        'reset': "Reset keys"
      },
      'actions': {
        'jump': "Jump",
        'dash': "Dash",
        'beam': "Charge shot",
        'radial': "Discharge",
        'weapon': "Switch weapon",
        'tank': "Use energy tank",
        'bolt': "Call Bolt",
        'levels': "Menu",
        'move': "Move"
      }
    },
    'fx': {
      'overpowered': "OVERPOWERED",
      'retry': "RETRY",
      'respawn': "RESPAWN",
      'shielded': "SHIELDED",
      'tank': "ENERGY TANK",
      'tankUsed': "FULL POWER",
      'lastStand': "LAST STAND",
      'rampage': "Rampage!",
      'emptyBar': "OUT OF ENERGY",
      'tankAuto': "TANK SAVE!",
    },
    'tut': {
      'hold': "HOLD",
      'tap': "TAP",
      'walljump': "WALL JUMP",
      'life': "Life",
      'ammo': "Ammo",
      'skip': "Skip tutorial",
      'replay': "Replay tutorial"
    },
    'hint': {
      'boss': "Climb high. Only a full charge cracks its armor.",
      'relays': "Destroy the relay nodes first: the shield falls with them.",
      'finale': "Dodge its charge. Release a full charge while it clings to a wall."
    },
    'down': {
      'title': "Power lost",
      'continue': "Continue here",
      'restart': "Restart stage",
      'beacon': "Back to the beacon"
    },
    'medal': {
      'speed': "Speed",
      'power': "Power",
      'untouched': "No hits",
      'title': "Medals"
    },
    'tip': {
      'walljump': "Jump, hold toward the wall, jump again!",
      'beacon': "Beacons save your spot",
      'spring': "Land on springs to launch",
      'crumble': "Cracked slabs fall",
      'switch': "Shoot the switch",
      'weapon': "Switch weapons",
      'threshold': "Solid only while charged",
      'surge': "Spend Volt to pass",
      'over': "Overpowered! Ram them",
      'updraft': "Ride the wind",
      'strike': "Lightning! Take cover",
      'chase': "Outrun the blackout!",
      'tank': "Drink an energy tank",
      'relay': "Break the relays first",
      'wall': "Hit it on the wall",
      'phase': "Dash through thin walls",
      'burst': "Hold burst: it passes through walls",
      'burst2': "Burst through the wall again",
      'shield': "A shield? Discharge pops it, then shoot!",
      'hop': "Stuck? Hop out, go on foot",
      'zap': "Charged field! Only a dash gets through",
      'guardian': "The gate is sealed: beat its guardian",
      'mech': "Hop into the robot!",
      'punch': "Its fists smash steel",
      'swarm': "Shoot the swarm!",
      'bomber': "Duck under girders",
      'mole': "Dash against the pull!",
      'mirror': "Mirrors throw shots back",
      'jelly': "One full charge pops it",
      'runner': "Shoot it near its friends",
      'snail': "Look away to open it",
      'spider': "Dash to snap the cable",
      'mimic': "Some capsules bite",
      'wheel': "A burst stalls it",
      'airship': "Hop into the skimmer!",
      'fly': "Hold jump to climb",
      'walljumpTouch': "Jump, push toward the wall, then keep tapping jump!",
      'chargeTouch': "Hold the shot to charge, tap it to fire: a full charge cracks armor!",
      'burstTouch': "Hold burst to charge, tap it to fire: it passes through walls",
      'crystal': "Spark crystal: jump again!",
      'dash': "Dash to close the gap!",
      'charge': "Hold the shot to full: a full charge cracks armor!",
      'rail': "Land on the cable to ride it: jump to hop to the next one!",
      'bolt': "Bolt is yours! Press {key} to call him: he drops in as a spring pad (it costs Volt)."
    },
    'rush': {
      'title': "Boss rush"
    },
    'difficulty': {
      'easy': "Easy",
      'medium': "Medium",
      'hard': "Hard",
      'challenger': "Challenger"
    },
    'say': {
      'cranked': "CRANKED!",
      'boom': "BOOM!",
      'bye': "SEE YA!",
      'oof': "OOF!",
      'ouch': "OUCH!",
      'low': "LOW JUICE…",
      'shiny': "SHINY!",
      'open': "GO GO!",
      'saved': "SAVED!",
      'pow': "KAPOW!",
      'yum': "YUM!",
      'whee': "WHEE!",
      'bside': "B-SIDE!",
      'core': "GOLDEN CORE!",
      'nohit': "NO HITS!",
      'woof': "WOOF!",
      'taunt': "CATCH ME IF YOU CAN! HA HA HA!",
    },
    'bside': {
      'nohit': "No-hit challenge!",
      'locked': "Clear this stage to open",
    },
    'graphics': {
      'auto': "Auto",
      'full': "Full",
      'lite': "Reduced"
    },
    'keys': {
      'space': "Space",
      'shift': "Shift",
      'tab': "Tab",
      'enter': "Enter",
      'caps': "Caps Lock",
      'backspace': "Backspace",
      'mouseLeft': "Left mouse button",
      'mouseRight': "Right mouse button"
    },
    'weapon': {
      'buster': "Volt Buster",
      'mortar': "Arc Mortar",
      'feather': "Storm Feather",
      'coil': "Boomer Coil"
    }
  },
  'ui': {
    'play': "Play",
    'pause': "Pause",
    'menu': "Menu",
    'home': "Home",
    'back': "Back",
    'forward': "Forward",
    'info': "Info",
    'replay': "Replay",
    'next': "Next"
  },
  'cancel': "Cancel",
  'app': {
    'title': "Volt Ball"
  },

  'gameName': "Volt Ball",
  'close': "Close",
  'ok': "Ok",
  'continue': "Continue",
  'tapToContinue': "Tap to continue",
  'clickToContinue': "Click to continue",
  'rewards': "REWARDS",
  'crazyGamesOnly': "This game is only available on",
  'options': {
    'title': "Options",
    'general': "General",
    'audio': "Audio",
    'language': "Language",
    'difficulty': "Difficulty",
    'soundEffects': "Sound Effects",
    'music': "Music",
    'musicTrack': "Music Track",
    'musicTracks': {
      'atmos': "Atmospheric Mix",
      'cozy': "Cozy Harmony",
      'battle': "Battle Theme"
    },
    'close': "Save & Close",
    'difficulties': {
      'easy': "Easy",
      'medium': "Medium",
      'hard': "Hard"
    },
    'resetProgress': "Clear campaign progress",
    'resetTitle': "Start over?",
    'resetBody': "This deletes ALL your progress: areas, stars, achievements, Army Track unlocks, tools, units and settings of the campaign. You will begin again at area 1 like a new player. This cannot be undone.",
    'resetConfirm': "Yes, delete everything",
    'resetCancel': "Keep my progress",
    'difficultyHints': {
      'easy': "Fewer mines, sand and water fields. Enemies hit 25% softer.",
      'medium': "The standard, balanced pace.",
      'hard': "More mines, bigger sand and water fields."
    }
  },
  'adsBlocked': {
    'title': "Couldn't show ad",
    'body': "We tried to show you a video so you could earn your reward, but something on your browser is blocking ads.",
    'allowPrefix': "Please allow ads on",
    'allowSuffix': "(or pause your ad-blocker for this game) and try again.",
    'gotIt': "Got it"
  },
  'saveStatus': {
    'restoredTitle': "Cloud save restored",
    'restoredBody': "+{n} bonus coins for the recovery",
    'tap': "tap",
    'pausedTitle': "Cloud sync paused",
    'pausedBody': "Playing offline. Your progress is saved here.",
    'retry': "Retry",
    'dismiss': "dismiss"
  },
  'loading': {
    'tooLong': "Loading taking too long? Try disabling your ad blocker and refresh."
  },
  'license': {
    'denied': "Access Denied: Please purchase a license."
  },

  'forcedDark': {
    'title': "Please turn off dark mode for this game",
    'body': "Your browser or an extension is recolouring this page. The game has its own colours and doesn't work with dark-mode overrides.",
    'waiting': "The game continues automatically as soon as it's off.",
    'continueAnyway': "Continue at own risk",
    'hint': {
      'darkReader': "Dark Reader: click its icon and switch it off for this site.",
      'extension': "Open your dark-mode extension and turn it off for this site.",
      'chromiumFlag': "Open {flagUrl} and set \"Auto Dark Mode for Web Contents\" to Default, or turn off \"dark theme for sites\" in your browser's theme settings.",
      'samsung': "Samsung Internet: open the menu and turn off Dark mode, or turn on Labs → \"Use website dark theme\".",
      'forcedColors': "Windows: turn off Contrast themes in Settings → Accessibility → Contrast themes.",
      'firefoxColors': "Firefox: Settings → General → Website contrast → \"Override colors\": Off."
    }
  }
}
