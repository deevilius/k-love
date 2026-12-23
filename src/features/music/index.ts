/**
 * Musik, Radio, OST und Player: was andere Bereiche benutzen dürfen (geprüft in src/architecture.test.ts).
 * Verzögert geladene Seiten holt App.tsx direkt per import(), damit sie nicht im Startpaket landen.
 */
export { canFindOst, ensureOst } from './logic/autoOst'
export {
  duckBgm,
  getRadio,
  pauseRadio,
  playRadio,
  radioBarVisible,
  setLofiEnabled,
  setLofiVolume,
  setXmasMusic,
  startBgmOnStartup,
  toggleLofi,
  useLofi,
  useLofiVolume,
  useRadio,
} from './logic/bgm'
export { getPlayer, togglePlay, usePlayer } from './logic/player'
export { MiniPlayer } from './MiniPlayer'
export { default as OstSection } from './OstSection'
