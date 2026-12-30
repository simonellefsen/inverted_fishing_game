import { motion } from '../../src/simulation.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game, finale, type Catch, type Ending } from '../../src/game.ts'
import { Gallery, slots } from '../../src/endings.ts'

function log(count = 7) {
  return Array.from({ length: count }, (_, i): Catch => ({ id: i % 6, mass: 202 + i, length: 24 }))
}
function finish(ending: Ending) {
  const g = new Game(log())
  const n = ending === 'restored' ? 7 : ending === 'rescue' ? 3 : 0
  for (let i = 0; i < n; i++) g.releaseSwimmer(i)
  g.replayEnding()
  g.tick(finale.cutStart)
  if (ending === 'escape') g.press()
  g.tick(finale.finish - finale.cutStart)
  g.tick(g.safeTime)
  assert.equal(g.outcome, ending)
  return g
}

test('no gallery spoilers or replays for locked, incomplete or interrupted endings', () => {
  const gallery = new Gallery()
  for (const id of slots) {
    assert.equal(gallery.has(id), false)
    assert.equal(gallery.play(id), undefined)
  }
  for (const g of [new Game(), new Game(log(6)), new Game(log(), 0, 'pending:7')]) {
    assert.equal(gallery.discover(g), false)
  }
  const pending = new Game(log(), 0, 'pending:7')
  assert.equal(pending.stage, 'caught')
  pending.tick(finale.warning)
  assert.equal(pending.stage, 'ending')
  pending.tick(finale.cutStart)
  pending.press()
  assert.equal(pending.stage, 'escape')
  assert.equal(gallery.discover(pending), false)
  pending.tick(pending.safeTime)
  assert.equal(gallery.discover(pending), true)
  assert.equal(gallery.size, 1)
  assert.equal(gallery.has('escape'), true)
  assert.equal(gallery.has('bait'), false)
})

test('restoring an old save imports only its actual ending, even after more releases', () => {
  const g = finish('rescue')
  for (let i = 3; i < 7; i++) g.releaseSwimmer(i)
  const gallery = new Gallery()
  const restored = new Game(g.log, 0, g.savedEscape)
  assert.equal(gallery.discover(restored), true)
  assert.equal(gallery.discover(restored), false)
  assert.equal(gallery.size, 1)
  assert.equal(gallery.play('rescue')?.crew.length, 3)
  assert.equal(gallery.play('restored'), undefined)
  restored.replayEnding()
  assert.equal(gallery.discover(restored), false)
  restored.tick(finale.rescueCut)
  restored.tick(restored.safeTime)
  assert.equal(gallery.discover(restored), true)
  assert.equal(gallery.size, 2)
})

test('all four movies replay their own endings with no timing input or save changes', () => {
  let gallery = new Gallery()
  for (const id of slots) {
    const game = finish(id)
    assert.equal(gallery.discover(game), true)
    game.newMorning()
    gallery = new Gallery(gallery.save())
  }
  assert.equal(gallery.size, 4)
  const before = gallery.save()
  for (const id of slots) {
    const movie = gallery.play(id)!
    assert.equal(movie.stage, 'ending')
    movie.tick(finale.hook)
    movie.paused = true
    movie.tick(100)
    assert.equal(movie.elapsed, finale.hook)
    movie.paused = false
    for (let i = 0; i < 240 && !movie.finished; i++) {
      movie.tick(0.1)
      assert.equal(movie.canCut, false)
      if (i % 2 === 0) movie.tap()
    }
    assert.equal(movie.outcome, id)
    movie.log[0].mass = 1
    if (movie.crew.length) movie.crew[0].mass = 1
    movie.newMorning()
    assert.equal(gallery.save(), before)
    assert.equal(gallery.play(id)!.stage, 'ending')
  }
})

test('a gallery copy keeps rescuers from older pages and its original tank', () => {
  const game = new Game(log(14), 7)
  for (const i of [1, 3, 5, 8]) game.releaseSwimmer(i)
  game.replayEnding()
  game.tick(finale.rescueCut)
  game.tick(game.safeTime)
  const gallery = new Gallery()
  gallery.discover(game)
  game.releaseSwimmer(13)
  game.newMorning()
  const movie = new Gallery(gallery.save()).play('rescue')!
  assert.equal(movie.catchesToday, 7)
  assert.deepEqual(
    movie.crew.map((c) => c.id),
    [1, 3, 5],
  )
  assert.equal(movie.catch.releasedOn, undefined)
  assert.equal(movie.freedCatches.length, 1)
})

test('invalid saved cards stay locked and other entries survive', () => {
  const g = new Gallery()
  g.discover(finish('bait'))
  const saved = JSON.parse(g.save())
  for (const data of [
    'bad',
    '{}',
    '[null]',
    JSON.stringify([{ ending: 'escape', catches: [], crew: [] }]),
  ]) {
    assert.equal(new Gallery(data).size, 0)
  }
  saved.push(
    { ending: 'invented', catches: log(), crew: [] },
    { ending: 'restored', catches: log(), crew: log(3) },
  )
  const copy = new Gallery(JSON.stringify(saved))
  assert.equal(copy.size, 1)
  assert.equal(copy.has('bait'), true)
})

test('all twelve rescuers contribute distinct strokes, with stable timing during replay', () => {
  const styles = new Set<string>()
  for (let id = 0; id < 12; id++) {
    const poses = [0, 0.42, 0.75, 1.8].map((age) => ({ ...motion.tow(id, 0, finale.rescueCut, age) }))
    for (const p of poses) {
      assert.equal(p.arrive, 1)
      assert.ok(p.gap > 0 && p.haul > 0)
      assert.ok(Object.values(p).every(Number.isFinite))
    }
    styles.add(JSON.stringify(poses))
  }
  assert.equal(styles.size, 12)
})

test('the first rescue keeps duplicate tools in separate slots after a later release', () => {
  const catches = log()
  const ids = [8, 10, 3, 7, 10, 6, 0]
  catches.forEach((c, i) => (c.id = ids[i]))
  const game = new Game(catches)
  for (const i of [1, 2, 4]) game.releaseSwimmer(i)
  game.replayEnding()
  game.tick(finale.rescueCut)
  game.tick(game.safeTime)
  const gallery = new Gallery()
  assert.ok(gallery.discover(game))
  game.releaseSwimmer(0)
  game.replayEnding()
  assert.deepEqual(
    game.crew.map((c) => c.id),
    [8, 10, 3],
  )
  const movie = new Gallery(gallery.save()).play('rescue')!
  movie.tick(finale.underwater + 1)
  assert.deepEqual(
    movie.crew.map((c) => c.id),
    [10, 3, 10],
  )
  const arrivals = movie.crew.map(({ id }, i) => motion.tow(id, i, movie.elapsed, 0).arrive)
  assert.ok(arrivals[0] > arrivals[2])
  movie.tick(finale.rescueCut - movie.elapsed)
  movie.tick(movie.safeTime)
  assert.equal(movie.outcome, 'rescue')
})
