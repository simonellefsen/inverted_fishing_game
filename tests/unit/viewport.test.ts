import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitPhone, fitViewport } from '../../src/viewport.ts'

test('the game fits a zoomed phone and follows panning to the bottom controls', () => {
  const view = { scale: 2, width: 201, height: 437, offsetLeft: 0, offsetTop: 0 }
  assert.equal(fitViewport(view, 402, 874), 'translate(-100.5px, -218.5px) scale(0.5)')
  view.offsetLeft = 100.5
  view.offsetTop = 437
  assert.equal(fitViewport(view, 402, 874), 'translate(0px, 218.5px) scale(0.5)')
})

test('rotation and zoom reset leave no stale transform', () => {
  const view = { scale: 2, width: 437, height: 201, offsetLeft: 30, offsetTop: 80 }
  assert.equal(fitViewport(view, 874, 402), 'translate(-188.5px, -20.5px) scale(0.5)')
  assert.equal(fitViewport({ ...view, scale: 1 }, 874, 402), 'none')
  assert.equal(fitViewport({ ...view, width: 0 }, 874, 402), 'none')
  assert.equal(fitViewport(view, 0, 402), 'none')
})

test('touch guard leaves one-finger scroll available and refits on resume', (t) => {
  const style = new Map<string, string>()
  const game = Object.assign(new EventTarget(), {
    clientWidth: 402,
    clientHeight: 874,
    style: { setProperty: (name: string, value: string) => style.set(name, value) },
  })
  const view = Object.assign(new EventTarget(), {
    scale: 1,
    width: 402,
    height: 874,
    offsetLeft: 0,
    offsetTop: 0,
  })
  const browser = Object.assign(new EventTarget(), { visualViewport: view as typeof view | null })
  Object.assign(globalThis, { window: browser, document: new EventTarget() })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'document')
  })
  fitPhone(game as unknown as HTMLElement)
  const gesture = (name: string, fingers = 1) =>
    game.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { touches: Array(fingers) }))
  assert.ok(gesture('touchstart'))
  assert.ok(!gesture('touchstart', 2))
  assert.ok(!gesture('gesturestart'))
  assert.ok(!gesture('gesturechange'))
  assert.equal(style.get('--game-fit'), 'none')
  Object.assign(view, { width: 201, height: 437, scale: 2 })
  browser.dispatchEvent(new Event('pageshow'))
  assert.equal(style.get('--game-fit'), 'translate(-100.5px, -218.5px) scale(0.5)')
  view.offsetLeft = 100
  view.dispatchEvent(new Event('scroll'))
  assert.equal(style.get('--game-fit'), 'translate(-0.5px, -218.5px) scale(0.5)')
  view.scale = 1
  view.dispatchEvent(new Event('resize'))
  assert.equal(style.get('--game-fit'), 'none')
  browser.visualViewport = null
  fitPhone(new EventTarget() as HTMLElement)
})
