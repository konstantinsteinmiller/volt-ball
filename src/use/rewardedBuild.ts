// Does this build have a rewarded-ad backend? A build-time literal that depends on nothing but the env flags, so the progress module can
// read it without importing the ad stack (useAds -> useAssets -> useProgress would be a cycle).
//
// Same meaning as `speedIsGated` in useSpeedBoost: an ad portal is wired AND the basic-launch rule "rewards cost coins instead" does not
// apply (a CrazyGames build that is not flagged as the full release). Where it is true, the table themes and dice finishes are
// bought with one rewarded video each; everywhere else they are earned through the campaign (stars, the Offering Urn).
const env = import.meta.env
const adPortal =
  env.VITE_APP_CRAZY_WEB === 'true' || env.VITE_APP_GAME_DISTRIBUTION === 'true' || env.VITE_APP_PLAYGAMA === 'true' ||
  env.VITE_APP_GAMEPIX === 'true' || env.VITE_APP_GAME_MONETIZE === 'true' || env.VITE_APP_YANDEX === 'true' || env.VITE_APP_POKI === 'true'
const crazyBasic = env.VITE_APP_CRAZY_WEB === 'true' && env.VITE_APP_CRAZY_GAMES_FULL_RELEASE !== 'true'

export const rewardedBuild: boolean = adPortal && !crazyBasic
