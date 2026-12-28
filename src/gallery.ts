import { Gallery, galleryKey, slots } from './endings'
import { endings, finale, type Ending, type Game } from './game'
import type { Sound } from './audio'

const el = (id: string) => document.getElementById(id)!

export function endingGallery(
  game: Game,
  sound: Sound,
  render: (round: Game, aspect?: number) => void,
  canvas: HTMLCanvasElement,
  toggleSound: () => void,
) {
  const panel = el('gallery') as HTMLDialogElement
  const world = el('game')
  let sessionOnly = false
  let stored = null
  try {
    stored = localStorage.getItem(galleryKey)
  } catch {
    sessionOnly = true
  }
  const gallery = new Gallery(stored)
  const pictures = new Map<Ending, HTMLCanvasElement>()
  const cards = el('postcards')
  let selected: Ending | undefined
  let movie: Game | undefined
  el('movieSound').append(el('sound').querySelector('svg')!.cloneNode(true))

  function discover() {
    if (!gallery.discover(game)) return
    try {
      localStorage.setItem(galleryKey, gallery.save())
    } catch {
      sessionOnly = true
    }
  }

  // Render each unlocked postcard once, in landscape even on a phone.
  // Leave the pictures out of local storage and reuse the WebGL context.
  function picture(id: Ending) {
    const cached = pictures.get(id)
    if (cached) return cached
    const still = gallery.play(id)!
    still.tick(finale.rescueCut)
    still.tick(finale.finish)
    const photo = document.createElement('canvas')
    photo.width = 480
    photo.height = 270
    photo.setAttribute('aria-hidden', 'true')
    render(still, photo.width / photo.height)
    photo.getContext('2d')!.drawImage(canvas, 0, 0, photo.width, photo.height)
    pictures.set(id, photo)
    return photo
  }
  function showCards() {
    cards.replaceChildren()
    const n = gallery.size
    el('discovered').textContent = n + ' of ' + slots.length + ' discovered'
    el('galleryNote').textContent = sessionOnly
      ? 'Progress lasts for this session.'
      : n
        ? 'Watching a replay won’t change your game.'
        : 'Finish a round to uncover your first ending.'
    slots.forEach((id, i) => {
      const card = document.createElement('button')
      const number = String(i + 1).padStart(2, '0')
      card.className = 'postcard'
      const art = document.createElement('div')
      art.className = 'art'
      art.setAttribute('aria-hidden', 'true')
      const badge = document.createElement('span')
      badge.textContent = number
      const line = document.createElement('b')
      if (gallery.has(id)) {
        const name = endings[id].line
        art.append(picture(id))
        line.textContent = name
        card.setAttribute('aria-label', 'Replay ending ' + (i + 1) + ', ' + name)
        card.onclick = () => play(id)
      } else {
        card.disabled = true
        line.textContent = 'Undiscovered'
        card.setAttribute('aria-label', 'Ending ' + (i + 1) + ', undiscovered')
        art.innerHTML =
          '<svg viewBox="0 0 40 44"><path d="M10 19v-6a10 10 0 0 1 20 0v6" stroke-width="5"/><rect x="4" y="17" width="32" height="24" rx="6" fill="currentColor"/><circle cx="20" cy="27" r="4" fill="#163649" stroke="none"/><path d="M20 27v7" stroke-width="4" stroke="#163649"/></svg>'
      }
      art.append(badge)
      card.append(art, line)
      cards.append(card)
    })
  }
  function open() {
    if (panel.open || game.paused) return
    if (!world.classList.contains('menu') && (game.stage === 'ending' || game.stage === 'escape')) return
    game.paused = true
    sound.pause()
    showCards()
    panel.showModal()
    panel.scrollTop = 0
  }
  function updateSoundIcon() {
    const button = el('movieSound')
    button.classList.toggle('muted', sound.muted)
    button.setAttribute('aria-label', sound.muted ? 'Unmute' : 'Mute')
  }
  function mute() {
    toggleSound()
    updateSoundIcon()
  }
  function play(id: Ending) {
    const next = gallery.play(id)
    if (!next) return
    selected = id
    movie = next
    el('album').hidden = true
    el('player').hidden = false
    el('movieEnd').hidden = true
    el('movieTitle').textContent = endings[id].title
    el('movieLine').textContent = endings[id].line
    el('moviePause').hidden = false
    el('moviePause').setAttribute('aria-label', 'Pause replay')
    el('continueMovie').hidden = true
    panel.className = 'watching'
    world.classList.add('watching')
    // Keep an incidental Space press from activating the Back button.
    el('player').focus({ preventScroll: true })
    updateSoundIcon()
    sound.sync(game)
    sound.unlock()
  }
  function back() {
    if (movie) {
      movie = undefined
      sound.pause()
      sound.sync(game)
      panel.className = ''
      world.classList.remove('watching')
      el('album').hidden = false
      el('player').hidden = true
      cards.querySelectorAll('button')[slots.indexOf(selected!)].focus()
    } else {
      panel.close()
      game.paused = false
      sound.unlock()
      el('galleryButton').blur()
    }
  }
  function pause(paused = true) {
    if (!movie || movie.finished) return
    movie.paused = paused
    panel.classList.toggle('paused', paused)
    el('moviePause').setAttribute('aria-label', paused ? 'Resume replay' : 'Pause replay')
    el('continueMovie').hidden = !paused
    if (paused) sound.pause()
    else sound.unlock()
  }
  function draw(dt: number) {
    if (!movie || movie.paused) return
    const finished = movie.finished
    movie.tick(dt)
    render(movie)
    sound.update(movie)
    panel.classList.toggle('snap', movie.stage === 'ending' && movie.elapsed >= finale.snap)
    if (!finished && movie.finished) {
      panel.classList.add('complete')
      panel.classList.toggle('safe', movie.stage === 'escaped')
      el('movieEnd').hidden = false
      el('moviePause').hidden = true
    }
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    back()
  }
  el('closeGallery').onclick = el('backToGallery').onclick = back
  el('moviePause').onclick = () => pause(!movie?.paused)
  el('continueMovie').onclick = () => pause(false)
  el('repeatMovie').onclick = () => play(selected!)
  el('movieSound').onclick = mute
  return {
    open,
    back,
    pause,
    discover,
    draw,
    mute,
    get count() {
      return gallery.size + '/' + slots.length
    },
    get active() {
      return panel.open
    },
  }
}
