import { test } from 'node:test'
import assert from 'node:assert/strict'
import { workload, summarize } from '../../src/benchmark.ts'
import { motion, random, sprayVelocity, sprayPositions } from '../../src/simulation.ts'
import { swimmers } from '../../src/game.ts'

test('benchmark includes long frames in throughput and reports the nearest-rank p95', () => {
  const samples = [...Array(19).fill(10), 110]
  assert.deepEqual(summarize(samples), { fps: 20000 / 300, p95: 10, slow: 1 })
  assert.deepEqual(summarize([]), { fps: 0, p95: 0, slow: 0 })
})

test('benchmark scenes play the same fight regardless of display cadence', () => {
  const run = workload()
  assert.equal(run(0).stage, 'ready')
  assert.equal(run(4500).stage, 'flight')
  assert.equal(run(5000).stage, 'sink')
  assert.equal(run(9000).stage, 'bite')
  assert.equal(run(12000).stage, 'reel')
  const last = run(14999)
  for (const hz of [30, 60, 120]) {
    const sample = workload()
    for (let i = 0; i < 15 * hz; i++) sample((1000 * i) / hz)
    const end = sample(14999)
    assert.equal(end.stage, 'reel')
    assert.equal(end.tension, last.tension)
    assert.equal(end.helperId, last.helperId)
  }
})

test('seeded scenery stays deterministic across interleaved batch refills', () => {
  const seeds = [123, 4294967295]
  const streams = seeds.map(random)
  for (let n = 0; n < 800; n++)
    streams.forEach((next, i) => {
      seeds[i] = (Math.imul(seeds[i], 1664525) + 1013904223) >>> 0
      assert.equal(next(), seeds[i] / 4294967296)
    })
})

test('WASM pose and droplet buffers resolve in the browser bridge', () => {
  const grip = motion.grip(0.22, -0.32, 0.17)
  assert.ok(Math.abs(grip.jx + grip.fx - 0.22) < 1e-6)
  sprayVelocity.set([1, 3, -2])
  assert.deepEqual(Array.from(sprayPositions(0.5).slice(0, 3)), [0.5, 0, -1])
})

test('existing catch IDs stay stable and every swimmer has a distinct profession', () => {
  assert.deepEqual(
    swimmers.map((s) => s.name),
    ['Milo', 'June', 'Arthur', 'Bea', 'Otis', 'Nina', 'Gil', 'Pearl', 'Finn', 'Marina', 'Ray', 'Coral'],
  )
  assert.equal(new Set(swimmers.map((s) => s.job)).size, 12)
})
