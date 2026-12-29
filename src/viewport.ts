type View = Pick<VisualViewport, 'scale' | 'offsetLeft' | 'offsetTop' | 'width' | 'height'>

// A phone can restore a pinch-zoomed page on app switch or rotation. Keep
// the game and centered native dialogs inside the same visible rectangle.
export function fitViewport(view: View, width: number, height: number) {
  if (view.scale <= 1 || !width || !height || !view.width || !view.height) return 'none'
  const scale = Math.min(view.width / width, view.height / height)
  const x = view.offsetLeft + (view.width - width) / 2
  const y = view.offsetTop + (view.height - height) / 2
  return `translate(${x}px, ${y}px) scale(${scale})`
}

export function fitPhone(game: HTMLElement) {
  // Safari also fires native gesture events. Leave single-finger scrolling
  // in the instructions, gallery and catch log alone.
  const prevent = (e: Event) => e.preventDefault()
  game.addEventListener('gesturestart', prevent, { passive: false })
  game.addEventListener('gesturechange', prevent, { passive: false })
  game.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 1) e.preventDefault()
    },
    { passive: false },
  )

  const view = window.visualViewport
  if (!view) return
  const fit = () => {
    game.style.setProperty('--game-fit', fitViewport(view, game.clientWidth, game.clientHeight))
  }
  view.addEventListener('resize', fit)
  view.addEventListener('scroll', fit)
  window.addEventListener('resize', fit)
  window.addEventListener('pageshow', fit)
  document.addEventListener('visibilitychange', fit)
  fit()
}
