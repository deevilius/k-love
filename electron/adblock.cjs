// Werbeblocker (für eingebettete YouTube-Videos)
// Filterlisten (EasyList, EasyPrivacy …) werden zwischengespeichert und wöchentlich erneuert.
const path = require('node:path')
const fs = require('node:fs')

const ENGINE_MAX_AGE = 7 * 24 * 60 * 60 * 1000

function setupAdblock({ ipcMain, net, session, userData, database }) {
  let blockerPromise = null

  function loadBlocker() {
    blockerPromise ??= (async () => {
      const { ElectronBlocker } = require('@ghostery/adblocker-electron')
      const file = path.join(userData, 'adblock-engine.bin')
      const fresh = fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < ENGINE_MAX_AGE
      if (!fresh) {
        try {
          const blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(net.fetch)
          await fs.promises.writeFile(file, blocker.serialize())
          return blocker
        } catch {
          /* offline → unten die alte Kopie verwenden */
        }
      }
      return ElectronBlocker.fromPrebuiltAdsAndTracking(net.fetch, { path: file, read: fs.promises.readFile, write: fs.promises.writeFile })
    })().catch((e) => {
      blockerPromise = null // beim nächsten Einschalten erneut versuchen
      throw e
    })
    return blockerPromise
  }

  async function setAdblock(enabled) {
    try {
      const blocker = await loadBlocker()
      const ses = session.defaultSession
      if (enabled && !blocker.isBlockingEnabled(ses)) blocker.enableBlockingInSession(ses)
      if (!enabled && blocker.isBlockingEnabled(ses)) blocker.disableBlockingInSession(ses)
      return true
    } catch (e) {
      console.warn('Werbeblocker nicht verfügbar:', e?.message ?? e)
      return false
    }
  }

  ipcMain.handle('klove:adblock-get', () => database.getAdblock())
  ipcMain.handle('klove:adblock-set', async (_e, enabled) => {
    database.setAdblock(!!enabled)
    await setAdblock(!!enabled)
    return !!enabled
  })
  if (database.getAdblock()) void setAdblock(true)
}

module.exports = { setupAdblock }
