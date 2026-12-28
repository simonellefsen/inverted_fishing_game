import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, finale, diveTime, flightTime, landingTime, readLog, swimmers } from '../../src/game.ts'

function cast(power = 0.75, game = new Game()) {
  game.press()
  assert.equal(game.stage, 'power')
  game.tick(power / 0.82)
  game.release()
  assert.equal(game.stage, 'flight')
  game.tick(flightTime)
  assert.equal(game.stage, 'sink')
  return game
}
function bite(power?: number, game?: Game) {
  const g = cast(power, game)
  g.tick(diveTime)
  assert.equal(g.stage, 'bite')
  return g
}
function reelIn(g: Game, dt = 1 / 60) {
  g.press()
  for (let i = 0; i < 12 / dt && g.stage === 'reel'; i++) {
    if (g.fighting || g.tension > 0.66) g.release()
    else if (g.tension < 0.3) g.press()
    g.tick(dt)
  }
  assert.equal(g.stage, 'land')
}

function land(g: Game, dt = 1 / 60) {
  reelIn(g, dt)
  const count = g.log.length
  g.tick(landingTime)
  g.tick(4)
  assert.equal(g.stage, 'caught')
  assert.equal(g.log.length, count + 1)
  assert.deepEqual(g.log.at(-1), g.catch)
}
test('charging bounces at the limit and duplicate presses do not restart it', () => {
  const g = new Game()
  g.press()
  g.tick(1 / 0.82)
  assert.ok(Math.abs(g.distance - 15) < 1e-10)
  g.press()
  g.tick(0.5 / 0.82)
  assert.ok(Math.abs(g.power - 0.5) < 1e-10)
  g.interrupt()
  assert.equal(g.stage, 'ready')
  g.release()
  assert.equal(g.distance, 4)
})
test('early and late strikes lose the catch without recording it', () => {
  const g = cast()
  g.press() // Ignore the initial splash.
  assert.equal(g.stage, 'sink')
  g.tick(2)
  g.press()
  assert.equal(g.loss, 'Too soon!')
  assert.equal(g.stage, 'lost')
  g.press()
  bite(0.7, g)
  g.tick(g.biteWindow)
  assert.equal(g.loss, 'Got away!')
  assert.equal(g.stage, 'lost')
  assert.deepEqual(g.log, [])
})
test('a perfect cast has a longer window and a heavier catch', () => {
  const near = bite(0.67),
    perfect = bite(0.75),
    far = bite(0.9)
  assert.ok(perfect.biteWindow > near.biteWindow)
  assert.ok(perfect.catch.mass > far.catch.mass)
  assert.equal(near.catch.id, perfect.catch.id)
  assert.equal(far.catch.id, perfect.catch.id)
})
test('continuous pressure snaps the line', () => {
  const g = bite()
  g.press()
  for (let i = 0; i < 60; i++) g.tick(0.05)
  assert.equal(g.stage, 'lost')
  assert.equal(g.loss, 'Line snapped!')
  assert.equal(g.log.length, 0)
})
test('too much slack gives the swimmer time to escape', () => {
  const g = bite()
  g.press()
  g.tick(0.23)
  g.release()
  for (let i = 0; i < 48; i++) g.tick(0.1)
  assert.equal(g.stage, 'lost')
  assert.equal(g.loss, 'Got away!')
  assert.equal(g.log.length, 0)
})
test('pausing stops the countdown and releases the reel', () => {
  const g = bite()
  g.paused = true
  g.press()
  g.tick(99)
  assert.equal(g.stage, 'bite')
  assert.equal(g.elapsed, 0)
  g.paused = false
  g.press()
  assert.equal(g.stage, 'reel')
  g.interrupt()
  assert.equal(g.held, false)
  g.tick(0.1)
  assert.ok(g.tension < 0.19)
})
test('all six swimmers can be logged and recovered at different frame rates', () => {
  for (const dt of [1 / 120, 1 / 30, 0.1]) {
    let g = new Game()
    for (const power of [0, 0.45, 0.78, 0.27, 0.54, 1]) {
      land(bite(power, g), dt)
      g.press()
      assert.equal(g.stage, 'ready')
      assert.equal(g.tension, 0)
      assert.equal(g.progress, 0)
      g = new Game(readLog(JSON.stringify(g.log)))
    }
    assert.equal(new Set(g.log.map((c) => c.id)).size, swimmers.length)
  }
})
test('invalid saved records cannot break the log', () => {
  for (const input of [null, '', '{', '{}', '[null,{"id":-1},{"id":0,"mass":78}]'])
    assert.deepEqual(readLog(input), [])
})

test('nightfall follows catches, including repeats, even if the player immediately casts again', () => {
  const game = new Game()
  assert.equal(game.dread, 0)
  const lines = new Set()
  for (let i = 1; i <= 6; i++) {
    const previous = game.dread
    land(bite(0.76, game))
    lines.add(game.lastWords)
    assert.equal(game.catchesToday, i)
    assert.ok(game.dread > previous && game.dread < 8)
    assert.equal(game.dread, i)
    game.press()
    const saved = new Game(readLog(JSON.stringify(game.log)))
    assert.equal(game.dread, saved.dread)
  }
  assert.equal(lines.size, 6)
  assert.equal(new Set(game.log.map((c) => c.id)).size, 2)
})
test('only landing the seventh catch starts the ending and cast input cannot skip it', () => {
  const g = new Game()
  g.replayEnding()
  for (let i = 0; i < 6; i++) {
    land(bite(0.75, g))
    g.press()
  }
  bite(0.75, g)
  g.tick(g.biteWindow)
  assert.equal(g.finalCatch, false)
  g.press()
  reelIn(bite(0.75, g))
  assert.equal(g.catchesToday, 6)
  g.tick(landingTime)
  assert.equal(g.catchesToday, 7)
  assert.match(g.lastWords, /other end/)
  g.press()
  g.tick(finale.warning - 0.01)
  assert.equal(g.stage, 'caught')
  assert.equal(g.dread, 8)
  g.tick(0.02)
  assert.equal(g.stage, 'ending')
  g.tick(finale.hook)
  g.paused = true
  g.tick(30)
  assert.equal(g.elapsed, finale.hook)
  g.paused = false
  g.reset()
  g.press()
  g.tick(finale.underwater - finale.hook)
  assert.equal(g.stage, 'ending')
  g.tick(finale.finish - finale.underwater)
  assert.equal(g.stage, 'ended')
  g.press()
  g.tick(30)
  assert.equal(g.stage, 'ended')
  assert.equal(g.log.length, 7)
})

test('old and completed saves can replay the ending or fish another day without losing catches', () => {
  const entry = { id: 2, length: 25, mass: 258 }
  for (const n of [7, 12]) {
    const g = new Game(Array(n).fill(entry))
    assert.equal(g.stage, 'ended')
    assert.deepEqual(g.catch, entry)
    assert.equal(g.dread, 8)
    g.replayEnding()
    assert.equal(g.stage, 'ending')
    g.tick(finale.finish)
    assert.equal(g.stage, 'ended')
    assert.equal(g.log.length, n)
    g.newMorning()
    assert.equal(g.stage, 'ready')
    assert.equal(g.dread, 0)
    land(bite(0.75, g))
    const saved = new Game(g.log, n)
    assert.equal(saved.catchesToday, 1)
    assert.equal(saved.stage, 'ready')
    assert.equal(saved.log.length, n + 1)
    const sixth = new Game(g.log, n - 5)
    reelIn(bite(0.75, sixth))
    sixth.tick(landingTime)
    sixth.tick(finale.warning)
    assert.equal(sixth.stage, 'ending')
  }
})
test('the change begins on landing and continues across the next cast, respecting pause', () => {
  const game = bite()
  reelIn(game, 0.05)
  game.tick(landingTime)
  assert.equal(game.dread, 0)
  game.tick(0.9)
  assert.ok(Math.abs(game.dread - 0.5) < 1e-8)
  game.press()
  game.paused = true
  const paused = game.dread
  game.tick(12)
  assert.equal(game.dread, paused)
  game.paused = false
  game.press()
  game.tick(1)
  assert.equal(game.dread, 1)
})
test('failure never advances the lake, and morning keeps a persistent lifetime log', () => {
  const game = new Game()
  land(bite(0.45, game))
  game.reset()
  bite(0.7, game)
  game.tick(9)
  assert.equal(game.stage, 'lost')
  assert.equal(game.dread, 1)
  game.newMorning()
  assert.equal(game.log.length, 1)
  assert.equal(game.dread, 0)
  const dawn = game.log.length
  land(bite(0.76, game))
  const reloaded = new Game(game.log, dawn)
  assert.equal(reloaded.dread, 1)
  assert.equal(reloaded.log.length, 2)
  for (const bad of [NaN, -1, 1.5, 124]) {
    assert.equal(new Game(game.log, bad).dread, 2)
  }
})
