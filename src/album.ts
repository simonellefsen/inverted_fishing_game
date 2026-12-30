import * as T from 'three'
import { swimmers, type Catch } from './game'
import { Records } from './records'
import { swimmer } from './swimmer'

const key = 'fishing-inversion.collection.v1'
const el = (id: string) => document.getElementById(id)!

function studio(renderer: T.WebGLRenderer) {
  const scene = new T.Scene()
  const actor = swimmer(scene)
  const camera = new T.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 10)
  camera.position.z = 4
  const background = new T.Color('#14526a')
  const light = new T.DirectionalLight('#fff3dd', 2.45)
  light.position.set(-2, 4, 5)
  scene.add(light, new T.HemisphereLight('#fffaff', '#93c5de', 1.85))
  const shadow = new T.MeshBasicMaterial({ color: '#0a263b' })
  const size = 192
  const target = new T.WebGLRenderTarget(size, size, { samples: 4 })
  target.texture.colorSpace = T.SRGBColorSpace
  const pixels = new Uint8Array(size * size * 4)
  const cache = new Map<number, HTMLCanvasElement>()
  // Render only the outline of unknown swimmers. No hidden full-colour thumbnails.
  function portrait(id: number, found: boolean) {
    const slot = found ? id : ~id
    const cached = cache.get(slot)
    if (cached) return cached
    actor.pose(id, id * 0.68, 0.35, false, 0.35)
    actor.root.rotation.y = id % 2 ? 0.25 : -0.25
    scene.overrideMaterial = found ? null : shadow
    const previous = renderer.getRenderTarget()
    const alpha = renderer.getClearAlpha()
    try {
      renderer.setClearAlpha(0)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.setClearAlpha(alpha)
      scene.overrideMaterial = null
    }
    const photo = document.createElement('canvas')
    photo.width = photo.height = size
    const ctx = photo.getContext('2d')!
    const data = ctx.createImageData(size, size)
    for (let row = 0; row < size; row++) {
      const start = row * size * 4
      data.data.set(pixels.subarray(start, start + size * 4), (size - row - 1) * size * 4)
    }
    ctx.putImageData(data, 0, 0)
    cache.set(slot, photo)
    return photo
  }
  function draw(id: number, time: number) {
    actor.pose(id, time, 0.24, false, 0.3)
    actor.root.rotation.y = 0.55 * Math.sin(time * 0.95)
    scene.background = background
    renderer.render(scene, camera)
    scene.background = null
  }
  return { portrait, draw }
}

export function swimmerAlbum(renderer: T.WebGLRenderer, resize: () => void) {
  let saved = null,
    sessionOnly = false
  try {
    saved = localStorage.getItem(key)
  } catch {
    sessionOnly = true
  }
  const records = new Records(saved)
  const dialog = el('albumFish') as HTMLDialogElement
  const grid = el('fishGrid'),
    profile = el('profile'),
    cards = el('portraits')
  const canvas = renderer.domElement
  let stage: ReturnType<typeof studio> | undefined
  let host: HTMLElement,
    selected: number | undefined,
    time = 0,
    scroll = 0
  function discover(log: Catch[]) {
    if (records.add(log)) {
      try {
        localStorage.setItem(key, records.save())
      } catch {
        sessionOnly = true
      }
    }
    el('fishCount').textContent = records.best.size + '/' + swimmers.length
  }
  function inspect(c: Catch) {
    selected = c.id
    time = 0
    scroll = dialog.scrollTop
    const person = swimmers[c.id]
    el('fishName').textContent = person.name
    el('profession').textContent = person.job
    el('styleName').textContent = person.style + ' · ' + person.difficulty
    el('styleTip').textContent = person.tip
    el('aidName').textContent = 'Rescue · ' + person.aid
    el('aidTip').textContent = person.aidTip
    el('fishQuote').textContent = person.quote
    el('record').textContent = 'Longest catch · ' + c.length + ' cm · ' + c.mass + ' g'
    grid.hidden = true
    profile.hidden = false
    host = canvas.parentElement!
    el('model').append(canvas)
    resize()
    dialog.scrollTop = 0
    el('allFish').focus({ preventScroll: true })
  }
  function back() {
    if (selected === undefined) return
    host.append(canvas)
    resize()
    profile.hidden = true
    grid.hidden = false
    dialog.scrollTop = scroll
    ;(cards.children[selected] as HTMLElement).focus({ preventScroll: true })
    selected = undefined
  }
  function open() {
    stage ??= studio(renderer)
    const n = records.best.size
    el('fishProgress').textContent = n + ' of ' + swimmers.length + ' discovered'
    el('fishNote').textContent = sessionOnly
      ? 'Collection storage unavailable on this device.'
      : n === swimmers.length
        ? 'Collection complete!'
        : n
          ? 'Tap a swimmer to inspect your catch.'
          : 'Try casting at different distances to discover swimmers.'
    cards.replaceChildren()
    for (const [id, person] of swimmers.entries()) {
      const c = records.best.get(id)
      const card = document.createElement('button')
      const label = document.createElement('span')
      label.textContent = c ? person.name : '???'
      card.disabled = !c
      card.setAttribute('aria-label', c ? 'Inspect ' + person.name : 'Undiscovered swimmer ' + (id + 1))
      if (c) card.onclick = () => inspect(c)
      card.append(stage.portrait(id, !!c), label)
      cards.append(card)
    }
    dialog.showModal()
    dialog.scrollTop = 0
  }
  el('menuFish').onclick = el('tankFish').onclick = open
  el('allFish').onclick = back
  el('closeFish').onclick = () => {
    back()
    dialog.close()
  }
  dialog.oncancel = (e) => {
    if (selected !== undefined) {
      e.preventDefault()
      back()
    }
  }
  return {
    discover,
    get active() {
      return dialog.open
    },
    draw(dt: number) {
      if (selected === undefined) return
      time += dt
      stage!.draw(selected, time)
    },
  }
}
