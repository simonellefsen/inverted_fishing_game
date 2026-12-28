import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Sound } from '../../src/audio.ts'
import { Game, finale } from '../../src/game.ts'

// Count the sources Web Audio would start. There is no audio device in CI.
function listen(t: TestContext) {
  let starts = 0
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }
  const node = () => ({
    gain: param,
    frequency: param,
    connect() {
      return this
    },
    stop() {},
    disconnect() {},
    start() {
      starts++
    },
  })
  class Context {
    currentTime = 0
    sampleRate = 8000
    state = 'running'
    createGain = node
    createOscillator = node
    createBufferSource = node
    createBiquadFilter = node
    createBuffer() {
      return { getChannelData: () => new Float32Array(16) }
    }
    suspend() {
      this.state = 'suspended'
    }
    resume() {
      this.state = 'running'
    }
  }
  Object.assign(globalThis, { window: { AudioContext: Context }, AudioContext: Context })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'AudioContext')
  })
  const sound = new Sound()
  sound.unlock()
  return { sound, count: () => starts }
}

test('no scheduled bursts at the dock or underwater, even after dark and after mute or pause', (t) => {
  const { sound, count } = listen(t)
  const g = new Game(Array(6).fill({ id: 1, length: 24, mass: 202 }))
  for (const stage of [
    'ready',
    'power',
    'flight',
    'sink',
    'bite',
    'reel',
    'rescued',
    'lost',
    'land',
    'caught',
  ] as const) {
    g.stage = stage
    g.loss = 'Line snapped!'
    g.elapsed = 0
    g.held = true
    const before = count()
    sound.update(g)
    const once = count()
    assert.equal(once - before, stage === 'ready' ? 0 : 1, stage)
    for (let i = 0; i < 200; i++) {
      g.clock += 0.1
      g.elapsed += 0.1
      sound.update(g)
    }
    assert.equal(count(), once, stage)
  }
  const last = count()
  sound.pause()
  g.paused = true
  sound.update(g)
  g.paused = false
  sound.unlock()
  sound.toggle()
  g.stage = 'sink'
  sound.update(g)
  sound.toggle()
  sound.update(g)
  assert.equal(count(), last)
})

test('cinematic cues fire only once per crossing and stop at all four endings', (t) => {
  const { sound, count } = listen(t)
  for (const releases of [0, 1, 3, 7]) {
    const g = new Game(Array(7).fill({ id: 0, length: 24, mass: 200 }))
    for (let i = 0; i < releases; i++) g.releaseSwimmer(i)
    g.replayEnding()
    const before = count()
    for (let i = 0; i < 300 && !g.finished; i++) {
      g.tick(0.1)
      sound.update(g)
      const n = count()
      sound.update(g)
      assert.equal(count(), n)
      if (releases === 1 && g.canCut) g.press()
    }
    assert.equal(g.finished, true)
    assert.ok(count() > before)
    const last = count()
    g.tick(60)
    sound.update(g)
    assert.equal(count(), last)
  }
})

test('returning from the gallery does not repeat the live sound cue', (t) => {
  const { sound, count } = listen(t)
  const game = new Game()
  game.stage = 'sink'
  sound.update(game)
  const live = count()
  const movie = new Game()
  movie.stage = 'ending'
  sound.update(movie)
  assert.ok(count() > live)
  const after = count()
  sound.sync(game)
  sound.update(game)
  assert.equal(count(), after)
  const silent = new Sound()
  silent.sync(game)
  silent.update(game)
  assert.equal(count(), after)
})
