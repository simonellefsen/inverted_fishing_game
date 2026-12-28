import './style.css'
import * as T from 'three'
import { Game, readLog, swimmers, finale } from './game'
import { surface } from './surface'
import { depths } from './depths'
import { Sound } from './audio'

const el = (id: string) => document.getElementById(id)!
const panel = el('panel') as HTMLDialogElement
const isTouch = matchMedia('(pointer:coarse)').matches
const cast = el('cast') as HTMLButtonElement
const sound = new Sound()
const storageKey = 'fishing-inversion.log.v1'
const dawnKey = 'fishing-inversion.dawn.v1'
const escapeKey = 'fishing-inversion.escape.v1'
function load() {
  try {
    return new Game(
      readLog(localStorage.getItem(storageKey)),
      Number(localStorage.getItem(dawnKey)),
      Number(localStorage.getItem(escapeKey)),
    )
  } catch {
    return new Game()
  }
}
const game = load()
const canvas = document.createElement('canvas')
if (!canvas.getContext('webgl2', { antialias: true })) {
  el('label').textContent = 'WebGL 2 unavailable'
  el('hint').textContent = 'Enable hardware acceleration to play.'
  throw new Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({ canvas, antialias: true })
el('view').appendChild(canvas)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const dock = surface(renderer)
const underwater = depths(dock.fish)
function resize() {
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 1.75, Math.sqrt(2950000 / (innerWidth * innerHeight))),
  )
  renderer.setSize(innerWidth, innerHeight)
}
resize()
window.addEventListener('resize', resize)
function close() {
  panel.close()
  sound.unlock()
  game.paused = false
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
function open(book = false) {
  if (panel.open) return
  game.interrupt()
  game.paused = true
  sound.pause()
  el('heading').textContent = book ? 'Catch log' : 'Paused'
  el('instructions').hidden = book
  el('journal').hidden = !book
  el('restart').hidden = game.finalCatch
  el('morning').hidden = game.catchesToday === 0
  if (book) {
    const unique = new Set(game.log.map((c) => c.id))
    el('stats').textContent = game.log.length
      ? game.log.length + ' caught · ' + unique.size + ' of ' + swimmers.length + ' found'
      : 'No catches yet. Try casting at different distances to find all six swimmers.'
    el('list').replaceChildren()
    for (const c of game.log.slice().reverse()) {
      const row = document.createElement('div')
      row.className = 'entry'
      const name = document.createElement('b'),
        size = document.createElement('span')
      name.textContent = swimmers[c.id].name
      size.textContent = c.length + ' cm · ' + c.mass + ' g'
      row.append(name, size)
      el('list').append(row)
    }
  }
  panel.showModal()
}
el('pause').onclick = () => open()
el('book').onclick = () => open(true)
el('resume').onclick = el('close').onclick = close
el('restart').onclick = () => {
  game.reset()
  close()
}
el('replay').onclick = () => {
  sound.unlock()
  game.replayEnding()
  el('replay').blur()
}
el('morning').onclick = el('again').onclick = () => {
  game.newMorning()
  try {
    localStorage.setItem(dawnKey, String(game.log.length))
    localStorage.removeItem(escapeKey)
  } catch {
    /* This session still returns to daylight. */
  }
  close()
}
panel.oncancel = (e) => {
  e.preventDefault()
  close()
}
function mute() {
  sound.toggle()
  el('sound').classList.toggle('muted', sound.muted)
  el('sound').setAttribute('aria-label', sound.muted ? 'Unmute' : 'Mute')
}
el('sound').onclick = () => {
  mute()
  el('sound').blur()
}
let pointer: number | undefined
window.addEventListener('pointerdown', (e) => {
  if (
    e.button !== 0 ||
    game.paused ||
    !e.isPrimary ||
    (e.target as Element).closest('nav,dialog,#finale')
  )
    return
  e.preventDefault()
  sound.unlock()
  pointer = e.pointerId
  game.press()
})
window.addEventListener('pointerup', (e) => {
  if (pointer === e.pointerId) {
    game.release()
    pointer = undefined
  }
})
window.addEventListener('pointercancel', () => game.interrupt())
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || panel.open) return
  if (e.code === 'Escape') {
    // Don't let this same keystroke dismiss the newly opened dialog.
    e.preventDefault()
    open()
    return
  }
  if (e.code === 'KeyL') open(true)
  if (e.code === 'KeyM') mute()
  if (e.code === 'Space' || e.code === 'Enter' || (e.code === 'KeyC' && game.stage === 'ending')) {
    if (e.target instanceof HTMLButtonElement && e.target !== cast && e.target.matches(':focus-visible'))
      return
    e.preventDefault()
    sound.unlock()
    game.press()
  }
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') game.release()
})
function blur() {
  game.interrupt()
  if (
    !game.finished &&
    !['ready', 'lost'].includes(game.stage) &&
    (game.stage !== 'caught' || game.finalCatch)
  )
    open()
}
window.addEventListener('blur', blur)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) blur()
})

let previousStage = ''
function ui(deep: boolean) {
  const { stage, tension, progress, held, slack } = game
  const reel = stage === 'reel',
    bite = stage === 'bite',
    power = stage === 'power'
  const warning = reel && (tension > 0.68 || game.fighting)
  const labels = {
    ready: 'Hold to cast',
    power: 'Release to cast',
    flight: game.perfect ? 'Perfect cast!' : 'Casting…',
    sink: 'Wait for a bite…',
    bite: 'Hook!',
    reel: warning ? (held ? 'Release!' : 'Ease off…') : held ? 'Reeling…' : 'Hold to reel',
    land: 'Reeling in…',
    caught: game.finalCatch ? game.lastWords : 'Cast again',
    ending: game.canCut
      ? 'Cut the line!'
      : deep
        ? 'The creature pulls you deeper.'
        : 'The creature hooks the angler and drags the fish beneath the surface.',
    escape: 'You cut the line and swim for the surface.',
    escaped: 'Secret ending. You got away.',
    ended: 'The end. You were the bait.',
    lost: 'Try again',
  }
  const label = labels[stage]
  if (el('label').textContent !== label) {
    el('label').textContent = label
    el('announcement').textContent = label
  }
  const hint = reel
    ? slack > 1
      ? 'Hurry, the line is going slack!'
      : game.fighting
        ? 'It’s pulling!'
        : 'Release to lower tension'
    : ''
  if (el('hint').textContent !== hint) el('hint').textContent = hint
  const world = el('game')
  world.classList.toggle('danger', warning || bite)
  world.classList.toggle('twilight', game.dread >= 2.5)
  world.classList.toggle('midnight', game.dread >= 4.5)
  cast.classList.toggle('pressed', held)
  world.classList.toggle('blackout', stage === 'ending' && game.elapsed >= finale.snap)
  world.classList.toggle('deep', deep)
  const glint = el('glint')
  glint.toggleAttribute('hidden', !game.canCut)
  if (game.canCut) {
    const p = dock.fish.cutPoint.clone().project(underwater.camera)
    glint.style.left = 50 * (1 + p.x) + '%'
    glint.style.top = 50 * (1 - p.y) + '%'
    const u = (game.elapsed - finale.cutStart) / (finale.cutEnd - finale.cutStart)
    glint.style.transform = 'translate(-50%, -50%) scale(' + (0.76 + 0.38 * Math.sin(Math.PI * u)) + ')'
  }
  if (stage !== previousStage) {
    previousStage = stage
    world.classList.toggle('cinematic', stage === 'ending' || stage === 'escape' || game.finished)
    world.classList.toggle('free', stage === 'escape' || stage === 'escaped')
    el('action').hidden = game.finalCatch
    el('finale').hidden = !game.finished
    if (game.finished) {
      const escaped = stage === 'escaped'
      el('endingName').textContent = escaped ? 'Secret ending' : 'The end'
      el('outcome').textContent = escaped ? 'You got away.' : 'You were the bait.'
      try {
        if (escaped) localStorage.setItem(escapeKey, String(game.log.length))
        else localStorage.removeItem(escapeKey)
      } catch {
        // Both endings can still be replayed without local storage.
      }
    }
    el('game').classList.toggle('reel', reel)
    el('game').classList.toggle('bite', bite)
    el('mouse').style.display = isTouch || !['ready', 'reel', 'bite'].includes(stage) ? 'none' : ''
    cast.disabled = stage === 'flight' || stage === 'sink' || stage === 'land'
    el('result').hidden = !['lost', 'caught'].includes(stage)
    el('gauge').hidden = !power && !reel && !bite
    el('haul').hidden = !reel
    if (stage === 'caught') {
      const c = game.catch,
        person = swimmers[c.id]
      el('eyebrow').textContent = 'Catch #' + game.log.length + ' · ' + person.job
      el('who').textContent = person.name
      el('details').textContent = c.length + ' cm  ·  ' + c.mass + ' g'
      el('quote').textContent = game.lastWords
      try {
        localStorage.setItem(storageKey, JSON.stringify(game.log))
      } catch {
        el('eyebrow').textContent += ' · Session only'
      }
    }
    if (stage === 'lost') {
      el('eyebrow').textContent = 'Empty hook'
      el('who').textContent = game.loss
      el('details').textContent =
        game.loss === 'Line snapped!'
          ? 'Let go before the tension fills up.'
          : game.loss === 'Too soon!'
            ? 'Wait until you see “Hook!”'
            : 'Press on “Hook!” and keep the line tight.'
      el('quote').textContent = ''
    }
    el('total').textContent = String(game.log.length)
  }
  if (reel || power || bite) {
    const fill = reel ? tension : power ? game.power : 1 - game.elapsed / game.biteWindow
    el('meterName').textContent = reel ? 'Line tension' : power ? 'Cast power' : 'Bite!'
    el('meterValue').textContent = power
      ? game.distance.toFixed(1) + ' m'
      : reel
        ? Math.round(progress * 100) + '% reeled'
        : (game.biteWindow - game.elapsed).toFixed(1) + ' s'
    el('bar').style.transform = 'scaleX(' + fill + ')'
    el('progress').style.transform = 'scaleX(' + progress + ')'
  }
}
let previous = performance.now()
function draw(now: number) {
  const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000))
  previous = now
  if (game.paused) return
  game.tick(dt)
  const deep =
    ['sink', 'bite', 'reel'].includes(game.stage) ||
    (game.stage === 'ending' && game.elapsed >= finale.underwater) ||
    (game.stage === 'escape' && game.elapsed < finale.surface)
  const world = deep ? underwater : dock
  world.update(game, innerWidth / innerHeight)
  renderer.render(world.scene, world.camera)
  ui(deep)
  sound.update(game, deep)
}
renderer.setAnimationLoop(draw)
