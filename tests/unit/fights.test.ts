import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, swimmers, flightTime, diveTime } from '../../src/game.ts'

// Select the next swimmer via real zone history. A new morning lets us
// exercise the same swimmer both with a helper and entirely alone.
function hook(id: number, touch: boolean, assisted: boolean, today = 0) {
  const zone = id % 3
  const ids = [zone, zone + 6, zone + 3, zone + 9]
  const previous = ids.slice(0, ids.indexOf(id))
  const log = previous.map((id) => ({ id, length: 21, mass: 202 }))
  for (let i = 0; i < (assisted ? today : 1); i++)
    log.push({ id: (zone + 1) % 3, length: 23, mass: 215 })
  const game = new Game(log, previous.length)
  game.touch = touch
  const press = () => (touch ? game.tap() : game.press())
  const release = () => (touch ? game.tap() : game.release())
  press()
  game.tick([0.22, 0.5, 0.91][zone] / 0.82)
  release()
  game.tick(flightTime)
  game.tick(diveTime)
  press()
  assert.equal(game.swimmerId, id)
  assert.equal(game.stage, 'reel')
  return { game, press, release }
}

test('each profession has a distinct rhythm with a windup before every stroke', () => {
  const rhythms = new Set<string>()
  for (const id of swimmers.keys()) {
    const { game: g, release } = hook(id, false, false)
    release()
    let rhythm = ''
    for (let i = 0; i < 180; i++) {
      g.tick(1 / 60)
      if (g.fighting && !rhythm.endsWith('!')) assert.ok(rhythm.endsWith('+'))
      rhythm += g.fighting ? '!' : g.winding ? '+' : '.'
    }
    assert.ok(rhythm.includes('!'))
    rhythms.add(rhythm)
  }
  assert.equal(rhythms.size, 12)
  assert.equal(new Set(swimmers.map((s) => s.style)).size, 12)
})

test('all professions can be landed by following the warnings with a reaction delay', () => {
  for (const touch of [false, true])
    for (const assisted of [false, true])
      for (const hz of [30, 60, 120]) {
        const times = swimmers.map(({ name }, id) => {
          const { game: g, press, release } = hook(id, touch, assisted)
          let reaction = 0,
            frames = 0
          while (g.stage === 'reel' && frames < 20 * hz) {
            reaction = g.held === g.warning ? reaction + 1 : 0
            if (reaction >= 0.2 * hz) {
              if (g.held) release()
              else press()
              reaction = 0
            }
            g.tick(1 / hz)
            frames++
          }
          assert.equal(g.stage, 'land', JSON.stringify({ name, hz, touch, assisted }))
          return frames / hz
        })
        assert.ok(times[8] > times[1] * 1.5 && times[9] > times[1] * 1.5)
      }
})

test('every helper has a distinct rescue pattern and slack lets all 48 pairings escape', () => {
  const patterns = new Set<string>()
  const helpers = new Set<number>()
  for (const today of [0, 2, 4, 6])
    for (const id of swimmers.keys()) {
      const { game: g, release } = hook(id, true, true, today)
      const log = g.log.slice()
      assert.notEqual(g.helperId, id)
      helpers.add(g.helperId)
      release()
      const rates = []
      for (let i = 0; i < 240 && g.stage === 'reel'; i++) {
        g.tick(1 / 60)
        if (g.help < 1) assert.equal(g.rescue, 0)
        if (i === 100) {
          const before = [g.rescue, g.aidGap, g.aidLift, g.aidDrive]
          g.paused = true
          g.tick(2)
          assert.deepEqual([g.rescue, g.aidGap, g.aidLift, g.aidDrive], before)
          g.paused = false
        }
        if (i >= 84 && i <= 133 && i % 6 === 0) rates.push(g.rescue.toFixed(4))
      }
      if (today === 0) patterns.add(rates.join(','))
      assert.equal(g.stage, 'rescued', swimmers[g.helperId].name)
      assert.deepEqual(g.log, log)
    }
  assert.equal(helpers.size, 12)
  assert.equal(patterns.size, 12)
  assert.equal(new Set(swimmers.map((s) => s.aid)).size, 12)
})

test('all rescue techniques can be countered on each assisted catch', () => {
  for (const today of [0, 2, 4, 6])
    for (const id of swimmers.keys()) {
      const { game: g, press, release } = hook(id, false, true, today)
      let reaction = 0
      for (let frame = 0; frame < 1200 && g.stage === 'reel'; frame++) {
        reaction = g.held === g.warning ? reaction + 1 : 0
        if (reaction === 12) {
          if (g.held) release()
          else press()
          reaction = 0
        }
        g.tick(1 / 60)
      }
      assert.equal(g.stage, 'land', swimmers[g.helperId].name)
    }
})
