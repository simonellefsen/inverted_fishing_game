import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Game,
  rescueTime,
  finale,
  diveTime,
  flightTime,
  landingTime,
  readLog,
  swimmers,
} from '../../src/game.ts'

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
test('too much slack gives an unassisted swimmer time to escape', () => {
  const g = bite(0.75, new Game([{ id: 0, length: 21, mass: 202 }]))
  g.press()
  g.tick(0.23)
  g.release()
  for (let i = 0; i < 48; i++) g.tick(0.1)
  assert.equal(g.stage, 'lost')
  assert.equal(g.loss, 'Got away!')
  assert.equal(g.log.length, 1)
  assert.equal(g.help, 0)
})
test('another swimmer can rescue a hooked friend and neither is added to the tank', () => {
  const game = bite()
  game.press()
  assert.notEqual(game.helperId, game.catch.id)
  game.tick(0.12)
  game.release()
  for (let i = 0; i < 36; i++) game.tick(0.05)
  assert.equal(game.help, 1)
  assert.ok(game.rescue > 0 && game.rescue < 1)
  game.press()
  for (let i = 0; i < 8; i++) game.tick(0.05)
  assert.equal(game.rescue, 0)
  game.release()
  for (let i = 0; i < 43; i++) game.tick(0.05)
  assert.equal(game.stage, 'rescued')
  assert.equal(game.help, 1)
  game.press()
  game.paused = true
  game.tick(2)
  assert.equal(game.stage, 'rescued')
  game.paused = false
  game.tick(rescueTime)
  assert.equal(game.loss, 'Rescued!')
  assert.equal(game.stage, 'lost')
  assert.equal(game.catchesToday, 0)
  assert.deepEqual(game.tank(), [])
  game.press()
  assert.equal(game.rescue, 0)
  land(bite(0.72, game))
  assert.equal(game.tank().length, 1)
})
test('tap controls can land a catch without holding a key or keeping a finger down', () => {
  const g = new Game()
  g.touch = true
  g.tap()
  g.tick(0.9)
  g.tap()
  assert.equal(g.stage, 'flight')
  g.tick(flightTime)
  g.tick(diveTime)
  assert.ok(g.biteWindow > 2.45)
  g.tap()
  for (let i = 0; i < 180 && g.stage === 'reel'; i++) {
    if (g.held && (g.fighting || g.tension > 0.63)) g.tap()
    if (!g.held && !g.fighting && g.tension < 0.42) g.tap()
    g.tick(0.05)
  }
  g.tick(landingTime)
  assert.equal(g.stage, 'caught')
  assert.equal(g.log.length, 1)
})
test('the touch cut window is longer and still accepts just one attempt', () => {
  const g = replay()
  g.touch = true
  g.tick(finale.cutStart - 0.1)
  assert.equal(g.canCut, true)
  g.paused = true
  g.tap()
  assert.equal(g.stage, 'ending')
  g.paused = false
  g.tap()
  assert.equal(g.stage, 'escape')
  g.tick(finale.safe)
  g.replayEnding()
  g.tick(finale.underwater)
  g.tap()
  g.tick(1.42)
  g.tap()
  assert.equal(g.stage, 'ending')
})
test('tanks hold the latest seven, preserve duplicates and page through previous mornings', () => {
  const catches = Array.from({ length: 16 }, (_, i) => ({ id: i % 6, length: 25, mass: 200 + i }))
  const game = new Game(catches)
  assert.equal(game.tankCount, 3)
  assert.deepEqual(game.tank(), catches.slice(9))
  assert.deepEqual(game.tank(1), catches.slice(2, 9))
  assert.deepEqual(game.tank(2), catches.slice(0, 2))
  assert.deepEqual(game.tank(3), [])
  game.newMorning()
  assert.deepEqual(game.tank(), catches.slice(9))
  assert.equal(new Game().tankCount, 1)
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
test('all twelve swimmers can be logged and recovered at different frame rates', () => {
  for (const dt of [1 / 120, 1 / 30, 0.1]) {
    let g = new Game()
    for (const power of [0, 0.45, 0.78, 0.27, 0.54, 1, 0, 0.5, 0.9, 0.1, 0.42, 0.73]) {
      if (g.catchesToday === 6) g.newMorning()
      land(bite(power, g), dt)
      g.press()
      assert.equal(g.stage, 'ready')
      assert.equal(g.tension, 0)
      assert.equal(g.progress, 0)
      g = new Game(readLog(JSON.stringify(g.log)), g.dawn)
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
  assert.equal(new Set(game.log.map((c) => c.id)).size, 4)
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

function replay() {
  const g = new Game(Array(7).fill({ id: 0, length: 22, mass: 210 }))
  g.replayEnding()
  return g
}
test('first underwater press must hit the glint, including its first frame but not its end', () => {
  for (const [at, win] of [
    [finale.underwater, false],
    [finale.cutStart - 0.001, false],
    [finale.cutStart, true],
    [finale.cutEnd - 0.001, true],
    [finale.cutEnd, false],
    [finale.lunge, false],
  ] as const) {
    const g = replay()
    g.tick(at)
    assert.equal(g.canCut, win)
    g.press()
    assert.equal(g.stage, win ? 'escape' : 'ending')
    assert.equal(g.canCut, false)
    if (at < finale.cutStart) {
      g.tick(finale.cutStart - at + 0.01)
      g.press()
      assert.equal(g.stage, 'ending')
    }
    g.tick(finale.finish)
    assert.equal(g.stage, win ? 'escaped' : 'ended')
    assert.equal(g.finished, true)
    assert.equal(g.log.length, 7)
  }
})
test('the first play and each replay offer a fresh chance, with pausable timing', () => {
  const g = new Game(Array(6).fill({ id: 1, length: 23, mass: 202 }))
  reelIn(bite(0.75, g))
  g.tick(landingTime)
  g.tick(finale.warning)
  g.tick(finale.hook)
  g.press()
  g.tick(7 - finale.hook)
  g.paused = true
  g.tick(5)
  g.press()
  assert.equal(g.stage, 'ending')
  g.paused = false
  g.press()
  assert.equal(g.stage, 'escape')
  assert.equal(g.cutAt, 7)
  g.paused = true
  g.tick(finale.safe)
  assert.equal(g.elapsed, 0)
  g.paused = false
  g.press()
  g.tick(finale.safe)
  assert.equal(g.stage, 'escaped')
  g.press()
  assert.equal(g.stage, 'escaped')
  g.replayEnding()
  assert.equal(g.cutAt, 0)
  g.tick(finale.finish)
  assert.equal(g.stage, 'ended')
  g.replayEnding()
  g.tick(7)
  g.press()
  assert.equal(g.stage, 'escape')
  g.tick(finale.safe)
  assert.equal(g.stage, 'escaped')
  assert.equal(g.log.length, 7)
})
test('escape belongs to the completed day and never changes the lifetime catch log', () => {
  const log = replay().log
  const won = new Game(log, 0, log.length)
  assert.equal(won.stage, 'escaped')
  assert.equal(new Game(log, 0, log.length - 1).stage, 'ended')
  assert.equal(new Game(log, log.length, log.length).stage, 'ready')
  won.newMorning()
  assert.equal(won.finished, false)
  assert.equal(won.catchesToday, 0)
  assert.equal(won.log.length, 7)
  assert.equal(won.stage, 'ready')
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

test('releasing a catch once keeps its record, duplicate catches and lake progression intact', () => {
  const entry = { id: 1, length: 26, mass: 233 }
  const game = new Game([entry, entry])
  game.paused = true
  const level = game.dread
  assert.equal(game.releaseSwimmer(0), true)
  assert.equal(game.releaseSwimmer(0), false)
  assert.equal(game.releaseSwimmer(2), false)
  assert.equal(game.releaseSwimmer(-1), false)
  assert.deepEqual(game.tank(), [{ ...entry, releasedOn: 0 }, entry])
  assert.equal(game.dread, level)
  assert.equal(game.catchesToday, 2)
  const saved = new Game(readLog(JSON.stringify(game.log)))
  assert.deepEqual(saved.releasedToday, [game.log[0]])
  assert.equal(saved.releaseSwimmer(0), false)
  assert.equal(saved.releaseSwimmer(1), true)
  assert.equal(saved.releasedToday.length, 2)
  const bad = ['0', null, -1, 0.1, 90, false].map((releasedOn) => ({ ...entry, releasedOn }))
  assert.deepEqual(
    readLog(JSON.stringify(bad)),
    bad.map(() => entry),
  )
})

test('three releases bring the swimmers back to cut the line on the seventh landing', () => {
  const g = new Game()
  for (let i = 0; i < 6; i++) {
    land(bite((i % 3) * 0.3 + 0.15, g))
    if (i % 2 === 0) {
      assert.equal(g.releaseSwimmer(i), true)
      assert.equal(g.catch.releasedOn, 0)
    }
    g.press()
  }
  reelIn(bite(0.75, g))
  g.tick(landingTime)
  assert.equal(g.stage, 'caught')
  assert.equal(g.catchesToday, 7)
  g.tick(finale.warning)
  assert.equal(g.stage, 'ending')
  assert.deepEqual(
    g.crew.map((c) => c.id),
    [0, 2, 7],
  )
  assert.equal(g.releaseSwimmer(6), false)
  g.tick(finale.cutStart)
  assert.equal(g.canCut, false)
  g.tap()
  g.tick(finale.rescueCut - finale.cutStart - 0.01)
  g.paused = true
  g.tick(10)
  assert.equal(g.stage, 'ending')
  g.paused = false
  g.tick(0.02)
  assert.equal(g.stage, 'escape')
  assert.ok(g.cutAt < finale.lunge)
  assert.equal(g.savedEscape, null)
  g.tick(finale.safe)
  assert.equal(g.stage, 'escaped')
  const saved = new Game(readLog(JSON.stringify(g.log)), 0, g.savedEscape)
  assert.equal(saved.stage, 'escaped')
  assert.deepEqual(saved.crew, g.crew)
  assert.equal(saved.log.length, 7)
  saved.replayEnding()
  saved.tick(finale.rescueCut)
  assert.equal(saved.stage, 'escape')
  saved.tick(finale.safe)
  assert.equal(saved.savedEscape, g.savedEscape)
})

test('two releases preserve both original endings, a third from the end screen affects replay', () => {
  const game = new Game(replay().log)
  game.touch = true
  game.releaseSwimmer(0)
  game.releaseSwimmer(1)
  game.replayEnding()
  game.tick(finale.finish)
  assert.equal(game.stage, 'ended')
  assert.equal(game.savedEscape, null)
  game.replayEnding()
  game.tick(game.cutStart)
  game.tap()
  game.tick(finale.safe)
  assert.equal(game.stage, 'escaped')
  assert.equal(game.savedEscape, '7')
  game.releaseSwimmer(2)
  game.releaseSwimmer(3)
  const loaded = new Game(game.log, 0, game.savedEscape)
  assert.deepEqual(loaded.crew, [])
  assert.equal(loaded.stage, 'escaped')
  loaded.replayEnding()
  assert.equal(loaded.crew.length, 3)
  loaded.tick(finale.rescueCut)
  loaded.tick(finale.safe)
  assert.equal(loaded.stage, 'escaped')
  assert.equal(loaded.log.length, 7)
})

test('a new morning keeps old releases out of the tank but needs three new releases', () => {
  const game = new Game(replay().log)
  for (const i of [1, 2, 3]) game.releaseSwimmer(i)
  game.replayEnding()
  game.tick(finale.rescueCut)
  game.tick(finale.safe)
  const staleWin = game.savedEscape
  game.newMorning()
  assert.deepEqual(game.crew, [])
  assert.deepEqual(game.releasedToday, [])
  assert.equal(game.releaseSwimmer(1), false)
  const today = new Game([...game.log, ...replay().log], 7, staleWin)
  assert.equal(today.stage, 'ended')
  assert.equal(today.tankCount, 2)
  assert.equal(today.releaseSwimmer(0), true)
  assert.equal(today.tank(1)[0].releasedOn, 7)
  today.replayEnding()
  today.tick(finale.finish)
  assert.equal(today.stage, 'ended')
  today.releaseSwimmer(8)
  today.releaseSwimmer(13)
  today.replayEnding()
  today.tick(finale.rescueCut)
  assert.equal(today.stage, 'escape')
  assert.equal(today.catchesToday, 7)
  assert.equal(today.releasedToday.length, 3)
})

function lastChoice() {
  const g = new Game()
  for (let i = 0; i < 6; i++) {
    land(bite(0.75, g))
    g.releaseSwimmer(i)
    g.press()
  }
  reelIn(bite(0.75, g))
  g.tick(landingTime)
  return g
}

test('releasing the seventh catch starts a longer battle and restores daylight even with repeat catches', () => {
  const g = lastChoice()
  assert.equal(g.lastChoice, true)
  assert.match(g.lastWords, /Together/)
  g.tap()
  g.tick(30)
  assert.equal(g.stage, 'caught')
  g.paused = true
  g.chooseLast(true)
  assert.equal(g.allFree, false)
  g.paused = false
  g.chooseLast(true)
  g.chooseLast(false)
  assert.equal(g.allFree, true)
  assert.equal(g.crew.length, 7)
  assert.deepEqual(g.crew, g.log)
  assert.equal(g.dread, 8)
  g.tick(finale.cutStart)
  g.tap()
  assert.equal(g.stage, 'ending')
  g.tick(finale.rescueCut - finale.cutStart)
  assert.equal(g.stage, 'escape')
  assert.ok(g.surfaceTime > finale.defeat)
  g.tick(finale.defeat)
  g.paused = true
  g.tick(20)
  assert.equal(g.elapsed, finale.defeat)
  g.paused = false
  g.tick(finale.safe - finale.defeat)
  assert.equal(g.stage, 'escape')
  g.tick(g.safeTime - finale.safe)
  assert.equal(g.stage, 'escaped')
  assert.equal(g.dread, 0)
  assert.equal(g.savedEscape, 'restored:7')
  const saved = new Game(readLog(JSON.stringify(g.log)), 0, g.savedEscape)
  assert.equal(saved.restoring, true)
  assert.equal(saved.dread, 0)
  saved.replayEnding()
  assert.equal(saved.dread, 8)
  assert.equal(saved.crew.length, 7)
  saved.newMorning()
  assert.equal(saved.catchesToday, 0)
  assert.equal(saved.restoring, false)
  assert.equal(saved.savedEscape, null)
  assert.equal(saved.releasedToday.length, 0)
  assert.equal(saved.log.length, 7)
})

test('keeping the last swimmer gives the rescue, freeing them later changes only a replay', () => {
  const g = lastChoice()
  g.chooseLast(false)
  g.tick(finale.rescueCut)
  g.tick(finale.safe)
  assert.equal(g.savedEscape, 'rescue:7')
  assert.equal(g.crew.length, 3)
  assert.equal(new Game(g.log, 0, 'restored:7').restoring, false)
  assert.equal(g.releaseSwimmer(6), true)
  const saved = new Game(g.log, 0, g.savedEscape)
  assert.equal(saved.allFree, true)
  assert.equal(saved.restoring, false)
  saved.replayEnding()
  assert.equal(saved.restoring, true)
  assert.equal(saved.log.length, 7)
})

test('the tank can free the last catch and older releases cannot substitute for a current catch', () => {
  const g = lastChoice()
  g.releaseSwimmer(6)
  g.tick(finale.warning)
  assert.equal(g.restoring, true)
  const log = [...replay().log, ...replay().log]
  const today = new Game(log, 7)
  for (const i of [0, 7, 8, 9, 10, 11, 12]) today.releaseSwimmer(i)
  assert.equal(today.releasedToday.length, 7)
  assert.equal(today.freedCatches.length, 6)
  today.replayEnding()
  assert.equal(today.restoring, false)
  today.tick(finale.rescueCut)
  today.tick(finale.safe)
  assert.equal(today.releaseSwimmer(13), true)
  today.replayEnding()
  assert.equal(today.restoring, true)
  assert.deepEqual(today.crew, today.log.slice(7))
})

test('growing the Wasm log keeps earlier releases, crew order and other rounds intact', () => {
  // Start close to the end of a large imported log. The next cast forces
  // both a larger catch buffer and new views on WebAssembly memory.
  const history = Array.from({ length: 4095 }, (_, i) => ({ id: i % 6, length: 25, mass: 200 + i }))
  const game = new Game(history, history.length)
  const other = new Game(history, history.length)
  assert.equal(game.uniqueCount, 6)
  assert.ok(game.releaseSwimmer(14))
  land(bite(0.75, game))
  assert.equal(game.log.length, 4096)
  assert.ok(!game.releaseSwimmer(14))
  assert.ok(game.releaseSwimmer(4095))
  assert.ok(game.releaseSwimmer(2))
  assert.equal(game.releasedCount, 3)
  assert.equal(game.freedCount, 1)
  assert.ok(game.rescueReady)
  assert.deepEqual(other.log, history)
  assert.equal(other.releasedCount, 0)
  assert.equal(other.catchesToday, 0)
  assert.equal(other.stage, 'ready')
  for (let n = 1; n < 7; n++) {
    game.press()
    reelIn(bite(0.55, game))
    game.tick(landingTime)
  }
  game.tick(finale.warning)
  const expected = [game.log[2], game.log[14], game.log[4095]]
  assert.deepEqual(game.crew, expected)
  const movie = Game.watch('rescue', game.tank(), game.crew)
  movie.tick(finale.rescueCut)
  movie.tick(movie.safeTime)
  assert.equal(movie.outcome, 'rescue')
  assert.equal(game.stage, 'ending')
  assert.equal(game.elapsed, 0)
  assert.equal(game.log.length, 4102)
  game.newGame()
  assert.equal(game.uniqueCount, 0)
  assert.equal(game.log.length, 0)
  assert.equal(game.tankCount, 1)
  assert.deepEqual(movie.crew, expected)
})

test('the bridge exposes Blood encounter and input cues, frozen during pause', () => {
  const game = new Game()
  assert.ok(game.canTapTank)
  cast(0.75, game)
  assert.equal(game.deep, true)
  assert.equal(game.canTapTank, false)
  assert.equal(game.autoPause, true)
  assert.equal(game.dip, 0)
  assert.equal(game.reach, 0)
  game.tick(diveTime / 2)
  assert.equal(game.dip, 0.5)
  assert.equal(game.fear, 0.43)
  assert.equal(game.threat, 0.43 * 0.82)
  game.tick(diveTime / 2)
  assert.equal(game.reach, 1)
  game.tap()
  game.tick(1.4)
  assert.equal(game.assist, 1)
  assert.equal(game.grip, 1)
  assert.equal(game.warning, true)
  const clock = game.clock
  game.paused = true
  game.tap()
  game.tick(10)
  assert.equal(game.held, true)
  assert.equal(game.clock, clock)
  game.paused = false
  game.tap()
  game.tick(1)
  assert.equal(game.warning, false)
  assert.ok(game.rescue > 0)
  game.tick(1)
  assert.equal(game.stage, 'rescued')
  game.tick(rescueTime / 2)
  assert.equal(game.tow, 0.5)
  game.tick(rescueTime / 2)
  assert.equal(game.deep, false)
  assert.equal(game.autoPause, false)
})

test('the lake returns to daylight after surfacing', () => {
  const g = lastChoice()
  g.chooseLast(true)
  assert.equal(g.canInspect, false)
  assert.equal(g.deep, false)
  g.tick(finale.underwater)
  assert.equal(g.deep, true)
  assert.equal(g.threat, 1)
  g.tick(finale.rescueCut - finale.underwater)
  assert.equal(g.stage, 'escape')
  assert.equal(g.deep, true)
  g.tick(g.surfaceTime)
  assert.equal(g.deep, false)
  assert.equal(g.aboveWater, 0)
  g.tick(g.safeTime - g.surfaceTime)
  assert.equal(g.level, 0)
  assert.equal(g.approach, 0)
  assert.equal(g.rise, 0)
  assert.equal(g.canInspect, true)
})

test('flop, short and perfect casts have distinct bite windows and head starts', () => {
  const flop = bite(0.1),
    short = bite(0.25),
    perfect = bite(0.75)
  assert.equal(flop.flop, true)
  assert.equal(short.flop, false)
  assert.equal(short.catch.id, flop.catch.id)
  assert.ok(flop.biteWindow < short.biteWindow && short.biteWindow < perfect.biteWindow)
  for (const g of [flop, short, perfect]) g.press()
  assert.deepEqual([flop.progress, short.progress, perfect.progress], [0, 0.055, 0.3])
})

test('leg pulls take distance and fierce rescuers tug harder and escape sooner', () => {
  const gil = bite(0.25),
    pearl = bite(0.5),
    finn = bite(0.75)
  const games = [gil, pearl, finn]
  assert.deepEqual(
    games.map((g) => swimmers[g.helperId].name),
    ['Gil', 'Pearl', 'Finn'],
  )
  assert.deepEqual(
    games.map((g) => g.legPull),
    [true, false, false],
  )
  assert.deepEqual(
    games.map((g) => g.aggressive),
    [false, false, true],
  )
  const pulls = games.map((g) => {
    g.press()
    // Ease just before the first strong stroke so even Arthur stays hooked.
    g.tick(1.1)
    g.release()
    g.tick(0.3)
    g.press()
    g.tick(0.1)
    assert.equal(g.stage, 'reel')
    const tension = g.tension
    g.tick(0.08)
    const surge = g.tension - tension
    g.release()
    for (let i = 0; i < 75; i++) g.tick(1 / 60)
    assert.equal(g.stage, 'reel')
    const progress = g.progress
    g.tick(0.2)
    return { surge, loss: progress - g.progress }
  })
  assert.ok(pulls[2].surge > pulls[1].surge)
  assert.ok(pulls[0].loss > pulls[1].loss)
  assert.ok(finn.rescue > pearl.rescue)
})
