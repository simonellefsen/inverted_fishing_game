// Only some browsers expose a native prompt. Safari uses its Share sheet.
type InstallPrompt = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function setupInstall() {
  if (!window.isSecureContext || location.protocol === 'file:') return
  const button = document.getElementById('install')!
  const help = document.getElementById('installHelp') as HTMLDialogElement
  const display = matchMedia('(display-mode: standalone)')
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/.test(navigator.userAgent)
  document.getElementById(apple ? 'appleHelp' : android ? 'androidHelp' : 'desktopHelp')!.hidden = false

  let pending: InstallPrompt | undefined
  let installed = !!(navigator as Navigator & { standalone?: boolean }).standalone
  function update() {
    button.hidden = installed || display.matches
  }
  update()
  display.addEventListener('change', update)
  window.addEventListener('appinstalled', () => {
    installed = true
    help.close()
    update()
  })
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    pending = event as InstallPrompt
  })
  button.onclick = async () => {
    if (pending) {
      const current = pending
      pending = undefined
      try {
        await current.prompt()
        if ((await current.userChoice).outcome === 'accepted') {
          installed = true
          update()
        }
        return
      } catch {
        // A prompt may expire if installation was started in the browser menu.
      }
    }
    help.showModal()
  }

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The online game still works if browser policy blocks offline storage.
    })
  }
}
