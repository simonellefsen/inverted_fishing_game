import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Sound } from '../../src/audio.ts'
import { Game, finale } from '../../src/game.ts'

// Count the sources Web Audio would start. There is no audio device in CI.
function listen(t: TestContext, clips?: ConstructorParameters<typeof Sound>[0]) {
  const decoded: number[] = []
  let starts = 0
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }
  const node = () => ({
    gain: param,
    buffer: { id: 0 },
    playbackRate: { value: 1 },
    frequency: param,
    connect() {
      return this
    },
    stop() {},
    disconnect() {},
    start() {
      starts++
      if (this.buffer.id) decoded.push(this.buffer.id)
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
    async decodeAudioData(bytes: ArrayBuffer) {
      const id = new Uint8Array(bytes)[0]
      if (!id) throw new Error('Unsupported audio')
      return { id }
    }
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
  const sound = new Sound(clips)
  sound.unlock()
  return { sound, decoded, count: () => starts }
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

test('different casts play different clips, only splashing at water entry', async (t) => {
  const { sound, decoded, count } = listen(t, {
    flick: 'data:audio/mpeg;base64,AQ==',
    sweep: 'data:audio/mpeg;base64,Ag==',
    plop: 'data:audio/mpeg;base64,Aw==',
    splash: 'data:audio/mpeg;base64,BA==',
  })
  await new Promise((resolve) => setImmediate(resolve))
  const game = new Game()
  for (const power of [0.2, 0.9]) {
    game.power = power
    game.stage = 'flight'
    sound.update(game)
    sound.update(game)
    game.paused = true
    game.tick(2)
    sound.update(game)
    assert.equal(game.stage, 'flight')
    game.paused = false
    game.tick(0.9)
    sound.update(game)
    sound.update(game)
  }
  assert.deepEqual(decoded, [1, 3, 2, 4])
  assert.equal(count(), 4)
})

test('an undecodable clip falls back to one synthesized cue', async (t) => {
  const { sound, decoded, count } = listen(t, { flick: 'data:audio/mpeg;base64,AA==' })
  await new Promise((resolve) => setImmediate(resolve))
  const game = new Game()
  game.stage = 'flight'
  sound.update(game)
  sound.update(game)
  assert.deepEqual(decoded, [])
  assert.equal(count(), 1)
})
