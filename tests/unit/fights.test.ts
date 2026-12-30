import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, swimmers, flightTime, diveTime } from '../../src/game.ts'

// Select the next swimmer via real zone history. A new morning lets us
// exercise the same swimmer both with a helper and entirely alone.
function hook(id: number, touch: boolean, assisted: boolean) {
  const zone = id % 3
  const ids = [zone, zone + 6, zone + 3, zone + 9]
  const previous = ids.slice(0, ids.indexOf(id))
  const log = previous.map((id) => ({ id, length: 21, mass: 202 }))
  if (!assisted) log.push({ id: (zone + 1) % 3, length: 23, mass: 215 })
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
