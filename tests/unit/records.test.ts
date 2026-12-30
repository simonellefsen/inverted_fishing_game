import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Records } from '../../src/records.ts'
import { swimmers } from '../../src/game.ts'

test('collection imports releases and keeps the longest actual catch across new games', () => {
  const r = new Records(null)
  const first = { id: 6, length: 29, mass: 251, releasedOn: 0 }
  assert.equal(r.add([first]), true)
  assert.equal(r.add([{ id: 6, length: 28, mass: 300 }]), false)
  assert.equal(r.add([{ id: 6, length: 29, mass: 253 }]), true)
  const saved = new Records(r.save())
  saved.add([])
  assert.deepEqual([...saved.best.values()], [{ id: 6, length: 29, mass: 253 }])
})

test('all twelve slots survive storage and invalid entries cannot unlock a portrait', () => {
  const r = new Records('bad')
  assert.equal(r.best.size, 0)
  const log = swimmers.map((_, id) => ({ id, length: 30, mass: 290 }))
  const loaded = new Records(JSON.stringify([...log, { ...log[0], id: 99 }]))
  assert.deepEqual([...loaded.best.values()], log)
  assert.equal(loaded.best.size, 12)
})
