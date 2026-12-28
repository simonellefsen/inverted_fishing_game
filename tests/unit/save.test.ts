import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game, finale } from '../../src/game.ts'
import { Gallery, galleryKey } from '../../src/endings.ts'
import { loadGame, saveGame } from '../../src/save.ts'

function browser() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  }
}
function catches(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: i % 6, mass: 202 + i, length: 24 }))
}

test('Continue distinguishes a first visit, damaged data and a new game with no catches', () => {
  const storage = browser()
  assert.equal(loadGame(storage), undefined)
  storage.setItem('fishing-inversion.log.v1', '[{}]')
  assert.equal(loadGame(storage), undefined)
  assert.ok(saveGame(new Game(), storage))
  assert.equal(loadGame(storage)?.catchesToday, 0)
})

test('an older log continues from the last morning with releases intact', () => {
  const storage = browser()
  storage.setItem('fishing-inversion.log.v1', JSON.stringify(catches(9)))
  storage.setItem('fishing-inversion.dawn.v1', '7')
  const game = loadGame(storage)!
  assert.equal(game.catchesToday, 2)
  game.releaseSwimmer(8)
  saveGame(game, storage)
  const copy = loadGame(storage)!
  assert.equal(copy.dread, 2)
  assert.equal(copy.stage, 'ready')
  assert.deepEqual(copy.releasedToday, [game.log[8]])
  copy.newMorning()
  saveGame(copy, storage)
  assert.equal(loadGame(storage)?.catchesToday, 0)
  assert.equal(loadGame(storage)?.log.length, 9)
})

test('a pending choice and completed ending survive reloads, a new game keeps the gallery', () => {
  const storage = browser()
  const pending = new Game(catches(7), 0, 'pending:7')
  for (let i = 0; i < 6; i++) pending.releaseSwimmer(i)
  saveGame(pending, storage)
  const game = loadGame(storage)!
  assert.equal(game.lastChoice, true)
  assert.equal(game.outcome, undefined)
  game.chooseLast(true)
  game.tick(finale.rescueCut)
  game.tick(game.safeTime)
  saveGame(game, storage)
  const completed = loadGame(storage)!
  assert.equal(completed.outcome, 'restored')
  const gallery = new Gallery()
  gallery.discover(completed)
  storage.setItem(galleryKey, gallery.save())
  completed.touch = true
  completed.newGame()
  assert.equal(completed.touch, true)
  assert.equal(completed.outcome, undefined)
  assert.equal(completed.crew.length, 0)
  assert.equal(completed.dread, 0)
  assert.equal(completed.stage, 'ready')
  saveGame(completed, storage)
  assert.equal(loadGame(storage)?.log.length, 0)
  assert.equal(storage.getItem('fishing-inversion.escape.v1'), null)
  assert.ok(new Gallery(storage.getItem(galleryKey)).play('restored'))
})

test('blocked storage does not prevent a session', () => {
  const denied = () => {
    throw new Error('Storage disabled')
  }
  const store = { getItem: denied, setItem: denied, removeItem: denied }
  assert.equal(loadGame(store), undefined)
  assert.equal(saveGame(new Game(), store), false)
})
