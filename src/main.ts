import { swimmerAlbum } from './album'
import { benchmark } from './benchmark'
import './style.css'
import * as T from 'three'
import { Game, endings, swimmers, finale, tankSize, rescueCrewSize } from './game'
import { surface } from './surface'
import { depths } from './depths'
import { Sound } from './audio'
import flick from './sounds/flick.mp3?inline'
import sweep from './sounds/sweep.mp3?inline'
import plop from './sounds/plop.mp3?inline'
import splash from './sounds/splash.mp3?inline'
import { endingGallery } from './gallery'
import { setupInstall } from './install'
import { fitPhone } from './viewport'
import { loadGame, saveGame } from './save'

const el = (id: string) => document.getElementById(id)!
const panel = el('panel') as HTMLDialogElement
const isTouch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
const tapKey = 'fishing-inversion.tap.v1'
const tapInput = el('toggleTap') as HTMLInputElement
let tapping = isTouch
if (isTouch) {
  try {
    tapping = localStorage.getItem(tapKey) !== 'off'
  } catch {
    /* Default to tap controls. */
  }
  el('touchSetting').hidden = false
  tapInput.checked = tapping
  tapInput.onchange = () => {
    tapping = tapInput.checked
    updateInstructions()
    try {
      localStorage.setItem(tapKey, tapping ? 'on' : 'off')
    } catch {
      /* Session only. */
    }
  }
}
function updateInstructions() {
  el('holding').hidden = tapping
  el('tapping').hidden = !tapping
}
updateInstructions()
const cast = el('cast') as HTMLButtonElement
const sound = new Sound({ flick, sweep, plop, splash })
const saved = loadGame()
const game = saved ?? new Game()
let hasSave = !!saved
let sessionOnly = false
function checkpoint() {
  album.discover(game.log)
  sessionOnly = !saveGame(game)
  return !sessionOnly
}
game.touch = isTouch
const root = el('game')
root.classList.toggle('touch', isTouch)
if (isTouch) fitPhone(root)
const canvas = document.createElement('canvas')
if (!canvas.getContext('webgl2', { antialias: true })) {
  el('game').classList.remove('menu')
  el('label').textContent = 'WebGL 2 unavailable'
  el('hint').textContent = 'Enable hardware acceleration to play.'
  throw new Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({ canvas, antialias: true })
const view = el('view')
view.appendChild(canvas)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const dock = surface(renderer)
const underwater = depths(dock.fish)
const glass = el('glass')
const model = el('model')
let inspecting = false,
  page = 0,
  tankTime = 0
function resize() {
  const host = canvas.parentElement!
  const width = host.clientWidth,
    height = host.clientHeight
  if (!width || !height) return
  const ratio = Math.min(
    window.devicePixelRatio,
    isTouch ? 1.5 : 1.75,
    Math.sqrt(2950000 / (width * height)),
  )
  if (canvas.width === Math.floor(width * ratio) && canvas.height === Math.floor(height * ratio)) return
  renderer.setPixelRatio(ratio)
  renderer.setSize(width, height, false)
}
resize()
// WebKit can deliver the window event before it commits the new layout.
const observer = new ResizeObserver(resize)
observer.observe(view)
observer.observe(glass)
observer.observe(model)
const album = swimmerAlbum(renderer, resize)
album.discover(game.log)
window.addEventListener('resize', resize)
const gallery = endingGallery(game, sound, renderWorld, canvas, mute)
const preview = new Game()
const perf = benchmark(canvas, renderWorld, () => renderWorld(inMenu() ? preview : game))
const menu = el('mainMenu')
const confirmNew = el('confirmNew') as HTMLDialogElement
const resume = el('continueGame') as HTMLButtonElement
const start = el('newGame')
function inMenu() {
  return root.classList.contains('menu')
}
function showMenu() {
  root.classList.add('menu')
  resume.disabled = !hasSave
  if (hasSave) {
    menu.prepend(resume)
    resume.className = 'primary'
    start.className = 'navbutton'
    el('saveInfo').textContent = sessionOnly
      ? 'Session only'
      : game.finished
        ? 'Day complete'
        : game.catchesToday + ' caught today'
  }
  el('galleryCount').textContent = gallery.count
}
function play() {
  ui(renderWorld(game))
  root.classList.remove('menu')
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  sound.unlock()
}
function startGame() {
  confirmNew.close()
  game.newGame()
  checkpoint()
  hasSave = true
  previousStage = ''
  sound.sync(game)
  play()
}
start.onclick = () => {
  if (game.log.length > 0) confirmNew.showModal()
  else startGame()
}
el('startFresh').onclick = startGame
resume.onclick = play
el('menuGallery').onclick = gallery.open
el('toMenu').onclick = () => {
  panel.close()
  game.paused = false
  sound.sync(game)
  showMenu()
  resume.focus({ preventScroll: true })
}
// Import a completed save from before the gallery existed, even if the player
// goes straight to the gallery or starts a new game from this screen.
gallery.discover()
showMenu()
setupInstall()

function close() {
  panel.close()
  if (inspecting) {
    inspecting = false
    view.append(canvas)
    panel.classList.remove('tank')
    resize()
  }
  sound.unlock()
  game.paused = false
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
function open(book = false) {
  if (panel.open || (book && !game.canInspect)) return
  game.interrupt()
  game.paused = true
  sound.pause()
  el('heading').textContent = book ? 'Catch tank' : 'Paused'
  el('instructions').hidden = book
  el('journal').hidden = !book
  el('restart').hidden = game.finalCatch
  el('morning').hidden = game.catchesToday === 0
  if (book) {
    inspecting = true
    page = 0
    panel.classList.add('tank')
    glass.append(canvas)
    el('stats').textContent = game.log.length
      ? game.log.length + ' caught · ' + game.uniqueCount + ' of ' + swimmers.length + ' found'
      : 'No catches yet. Try casting at different distances to find all twelve swimmers.'
    showPage()
  }
  panel.showModal()
  panel.scrollTop = 0
  if (book) resize()
}
function showReleases() {
  el('freedom').hidden = !game.log.length
  const n = game.releasedCount
  const enough = game.rescueReady
  el('hearts').replaceChildren()
  for (let i = 0; i < rescueCrewSize; i++) {
    const heart = document.createElement('span')
    heart.textContent = '♥'
    heart.classList.toggle('filled', i < n)
    el('hearts').append(heart)
  }
  const status = el('releaseStatus')
  if (game.allFree) {
    status.textContent =
      game.finished && !game.restoring ? 'All seven free! Replay the ending.' : 'All seven are free!'
  } else if (enough) {
    status.textContent =
      (game.finished && !game.crew.length ? 'Replay for help' : 'Rescue ready') +
      ' · ' +
      game.freedCount +
      '/' +
      finale.catchNumber +
      ' free this round'
  } else status.textContent = n + ' of ' + rescueCrewSize + ' released today'
}
function showPage() {
  dock.tank.leaving.clear()
  showReleases()
  el('list').scrollTop = 0
  el('newer').toggleAttribute('disabled', page === 0)
  el('older').toggleAttribute('disabled', page + 1 >= game.tankCount)
  el('pages').classList.toggle('single', game.tankCount === 1)
  el('pageName').textContent = game.tankCount > 1 ? 'Tank ' + (page + 1) + ' of ' + game.tankCount : ''
  el('list').replaceChildren()
  game
    .tank(page)
    .reverse()
    .forEach((c, i) => {
      const row = document.createElement('div')
      row.className = 'entry'
      const person = swimmers[c.id]
      const no = document.createElement('small'),
        name = document.createElement('b'),
        size = document.createElement('span')
      const index = game.log.length - page * tankSize - i - 1
      no.textContent = '#' + (index + 1)
      no.style.borderLeftColor = person.shirt
      name.textContent = person.name + ' · ' + person.job
      size.textContent = c.length + ' cm · ' + c.mass + ' g'
      const details = document.createElement('div')
      details.append(name, size)
      const release = document.createElement('button')
      const markReleased = () => {
        release.disabled = true
        release.textContent = 'Released'
        release.setAttribute('aria-label', person.name + ' released')
      }
      release.textContent = 'Release'
      release.setAttribute('aria-label', 'Release ' + person.name + ', catch ' + (index + 1))
      if (c.releasedOn !== undefined) markReleased()
      release.onclick = () => {
        if (!game.releaseSwimmer(index)) return
        dock.tank.leaving.set(game.log[index], tankTime)
        markReleased()
        showReleases()
        if (!checkpoint()) el('releaseStatus').textContent += ' · Session only'
      }
      row.append(no, details, release)
      el('list').append(row)
    })
}
el('newer').onclick = () => {
  page--
  showPage()
}
el('older').onclick = () => {
  page++
  showPage()
}
el('pause').onclick = () => open()
el('book').onclick = () => open(true)
el('galleryButton').onclick = gallery.open
el('resume').onclick = el('close').onclick = close
el('restart').onclick = () => {
  game.reset()
  close()
}
el('freeLast').onclick = () => {
  game.chooseLast(true)
  checkpoint()
}
el('keepLast').onclick = () => game.chooseLast(false)
el('replay').onclick = () => {
  sound.unlock()
  game.replayEnding()
  el('replay').blur()
}
el('morning').onclick = el('again').onclick = () => {
  game.newMorning()
  checkpoint()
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
    perf.active ||
    inMenu() ||
    e.button !== 0 ||
    game.paused ||
    !e.isPrimary ||
    (e.target as Element).closest('nav,dialog,#finale,#lastChoice')
  )
    return
  e.preventDefault()
  sound.unlock()
  if (e.target === canvas && game.canTapTank) {
    const bounds = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((e.clientY - bounds.top) / bounds.height) * 2,
      ),
      dock.camera,
    )
    if (ray.intersectObject(dock.tank.root).length) {
      open(true)
      return
    }
  }
  if (tapping) {
    game.tap()
    return
  }
  pointer = e.pointerId
  game.press()
})
window.addEventListener('pointerup', (e) => {
  if (pointer === e.pointerId) {
    if (!gallery.active && !inMenu()) game.release()
    pointer = undefined
  }
})
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === pointer) {
    pointer = undefined
    game.interrupt()
  }
})
// Screen readers can activate a button without emitting pointer events.
for (const button of [cast, el('cut')])
  button.addEventListener('click', (e) => {
    if (e.detail === 0 && !game.paused) {
      sound.unlock()
      game.tap()
    }
  })
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (album.active || perf.active || e.repeat || e.ctrlKey || e.altKey || e.metaKey || panel.open) return
  if (gallery.active) {
    if (e.code === 'KeyG') gallery.back()
    if (e.code === 'KeyM') gallery.mute()
    return
  }
  if (inMenu()) {
    if (e.code === 'KeyG' && !document.querySelector('dialog[open]')) gallery.open()
    return
  }
  if (e.code === 'KeyG') gallery.open()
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
  if (!gallery.active && !inMenu() && (e.code === 'Space' || e.code === 'Enter')) game.release()
})
function blur() {
  if (perf.active) return
  if (gallery.active) {
    gallery.pause()
    return
  }
  if (inMenu()) return
  game.interrupt()
  if (game.autoPause) open()
}
window.addEventListener('blur', blur)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) blur()
})

let previousStage = ''
function ui(deep: boolean) {
  const { stage, tension, progress, held, warning } = game
  const reel = stage === 'reel',
    bite = stage === 'bite',
    power = stage === 'power'
  const labels = {
    ready: tapping ? 'Tap to cast' : 'Hold to cast',
    power: tapping ? 'Tap to release' : 'Release to cast',
    flight: game.perfect ? 'Perfect cast!' : game.flop ? 'Flop!' : 'Casting…',
    sink: 'Wait for a bite…',
    bite: tapping ? 'Tap to hook!' : 'Hook!',
    reel: tapping
      ? held
        ? warning
          ? 'Tap to ease!'
          : 'Tap to ease'
        : warning
          ? 'Wait…'
          : 'Tap to reel'
      : warning
        ? held
          ? 'Release!'
          : 'Ease off…'
        : held
          ? 'Reeling…'
          : 'Hold to reel',
    rescued: 'They got away!',
    land: 'Reeling in…',
    caught: game.finalCatch ? game.lastWords : 'Cast again',
    ending:
      game.crew.length && deep
        ? 'The swimmers you released are coming back!'
        : game.canCut
          ? 'Cut the line!'
          : deep
            ? 'The creature pulls you deeper.'
            : 'The creature hooks the angler and drags the fish beneath the surface.',
    escape: game.restoring
      ? game.elapsed < finale.defeat
        ? 'All seven swimmers cast a net around the creature.'
        : 'The creature is defeated. Sunlight returns to the lake.'
      : game.crew.length
        ? 'The swimmers cut the line and carry you to the surface.'
        : 'You cut the line and swim for the surface.',
    escaped: game.restoring
      ? 'Lake restored. The lake is free.'
      : game.crew.length
        ? 'Rescued. They came back.'
        : 'Secret ending. You got away.',
    ended: 'The end. You were the bait.',
    lost: 'Try again',
  }
  const label = labels[stage]
  if (el('label').textContent !== label) {
    el('label').textContent = label
    el('announcement').textContent = label
  }
  const hint =
    (stage === 'flight' || stage === 'sink') && game.perfect
      ? 'Start 30% reeled in'
      : (stage === 'flight' || stage === 'sink') && game.flop
        ? 'Quick bite, no head start'
        : reel
          ? game.slackWarning
            ? 'Hurry, the line is going slack!'
            : warning
              ? held
                ? game.winding
                  ? 'A pull is coming!'
                  : 'The line is too tight!'
                : 'Let tension fall'
              : tapping
                ? held
                  ? 'Reeling in…'
                  : 'Ready to reel'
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
  el('cut').hidden = !(isTouch && game.canCut)
  const helping = game.help > 0
  el('rescue').hidden = !helping
  if (helping) {
    const person = swimmers[game.helperId]
    const saved = stage === 'rescued'
    const status = saved ? person.name + ' saved them!' : person.name + ' · ' + person.aid
    const info = saved ? '' : game.rescue > 0 && !warning ? 'Reel to stop the rescue' : person.aidHint
    if (el('rescuer').textContent !== status) el('rescuer').textContent = status
    if (el('rescueHint').textContent !== info) el('rescueHint').textContent = info
    el('rescueFill').style.transform = 'scaleX(' + game.rescue + ')'
  }
  const glint = el('glint')
  glint.toggleAttribute('hidden', !game.canCut)
  if (game.canCut) {
    const p = dock.fish.cutPoint.clone().project(underwater.camera)
    glint.style.left = 50 * (1 + p.x) + '%'
    glint.style.top = 50 * (1 - p.y) + '%'
    const u = (game.elapsed - game.cutStart) / (game.cutEnd - game.cutStart)
    glint.style.transform = 'translate(-50%, -50%) scale(' + (0.76 + 0.38 * Math.sin(Math.PI * u)) + ')'
  }
  if (el('lastChoice').hidden === game.lastChoice) {
    el('lastChoice').hidden = !game.lastChoice
    if (game.lastChoice) el('quote').textContent = game.lastWords
  }
  if (stage !== previousStage) {
    // Opening a save on the last choice or end screen is read-only.
    const continuing = previousStage === ''
    previousStage = stage
    world.classList.toggle('cinematic', stage === 'ending' || stage === 'escape' || game.finished)
    world.classList.toggle('free', stage === 'escape' || stage === 'escaped')
    world.classList.toggle('restored', game.restoring && stage === 'escaped')
    el('action').hidden = game.finalCatch
    el('finale').hidden = !game.finished
    if (game.finished) {
      const { title, line } = endings[game.outcome!]
      el('endingName').textContent = title
      el('outcome').textContent = line
      gallery.discover()
      if (!continuing) checkpoint()
    }
    el('game').classList.toggle('reel', reel)
    el('game').classList.toggle('bite', bite)
    el('mouse').style.display = isTouch || !['ready', 'reel', 'bite'].includes(stage) ? 'none' : ''
    cast.disabled = stage === 'flight' || stage === 'sink' || stage === 'land' || stage === 'rescued'
    el('result').hidden = !['lost', 'caught'].includes(stage)
    el('gauge').hidden = !power && !reel && !bite
    el('haul').hidden = !reel
    if (stage === 'caught') {
      const c = game.catch,
        person = swimmers[c.id]
      el('eyebrow').textContent = 'Catch #' + game.log.length + ' · ' + person.job
      el('who').textContent = person.name
      el('freeLast').textContent = 'Release ' + person.name
      el('details').textContent = c.length + ' cm  ·  ' + c.mass + ' g'
      el('quote').textContent = game.lastWords
      if (!continuing && !checkpoint()) el('eyebrow').textContent += ' · Session only'
    }
    if (stage === 'lost') {
      el('eyebrow').textContent = game.loss === 'Rescued!' ? 'Two got away' : 'Empty hook'
      el('who').textContent = game.loss
      el('details').textContent =
        game.loss === 'Rescued!'
          ? swimmers[game.helperId].name +
            ' freed ' +
            swimmers[game.catch.id].name +
            ' while the line was slack.'
          : game.loss === 'Line snapped!'
            ? 'Let go before the tension fills up.'
            : game.loss === 'Too soon!'
              ? 'Wait until you see “Hook!”'
              : 'Press on “Hook!” and keep the line tight.'
      el('quote').textContent = ''
    }
    el('total').textContent = String(game.log.length)
  }
  el('fightCue').hidden = !reel
  if (reel) {
    const opponent = swimmers[game.swimmerId]
    const move = opponent.name + ' · ' + opponent.style
    if (el('move').textContent !== move) el('move').textContent = move
    const beat = game.fighting ? 'Surge' : game.winding ? 'Brace' : 'Lull'
    if (el('beat').textContent !== beat) {
      el('beat').textContent = beat
      el('beat').className = game.fighting ? 'pull' : game.winding ? 'brace' : ''
    }
  }
  if (reel || power || bite) {
    const fill = reel ? tension : power ? game.power : 1 - game.elapsed / game.biteWindow
    el('meterName').textContent = reel
      ? 'Line tension'
      : power
        ? game.flop
          ? 'Too weak'
          : game.perfect
            ? 'Perfect!'
            : 'Cast power'
        : 'Bite!'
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
  if (album.active) {
    album.draw(dt)
    return
  }
  if (perf.active) {
    perf.draw(now)
    return
  }
  if (gallery.active) {
    gallery.draw(dt)
    return
  }
  if (inMenu()) {
    preview.tick(dt)
    renderWorld(preview)
    return
  }
  if (inspecting) {
    // Reuse the game's context. Only the tank animates while the game is paused.
    tankTime += dt
    dock.tank.inspect(game.tank(page), tankTime, canvas.width / canvas.height)
    renderer.render(dock.tank.scene, dock.tank.camera)
    return
  }
  if (game.paused) return
  game.tick(dt)
  const deep = renderWorld(game)
  ui(deep)
  sound.update(game)
}
renderer.setAnimationLoop(draw)

// The same captions follow the recorded crew in the gallery and in live play.
const returning = el('returning')
let shownCrew: Game['crew'] | undefined
let netTeam = false
function crewCaption(round: Game) {
  const escaping = round.stage === 'escape'
  const visible =
    round.crew.length > 0 &&
    round.deep &&
    (escaping || (round.stage === 'ending' && round.elapsed > finale.underwater + 0.48))
  returning.hidden = !visible
  if (!visible) return
  const net = round.restoring && escaping && round.elapsed > 0.6
  if (shownCrew === round.crew && netTeam === net) return
  shownCrew = round.crew
  netTeam = net
  const team = net ? round.crew.slice(rescueCrewSize) : round.crew.slice(0, rescueCrewSize)
  returning.replaceChildren(
    ...team.map(({ id }) => {
      const row = document.createElement('span')
      const name = document.createElement('strong')
      name.textContent = swimmers[id].name
      row.append(name, swimmers[id].aid)
      return row
    }),
  )
}

function renderWorld(round: Game, aspect = canvas.width / canvas.height) {
  crewCaption(round)
  const deep = round.deep
  const world = deep ? underwater : dock
  world.update(round, aspect)
  renderer.render(world.scene, world.camera)
  return deep
}
