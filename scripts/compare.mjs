import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game as New } from '../src/game.ts'

// Compare against the exact TypeScript release deployed when the branch split.
// This runs locally in a full Git checkout, outside the Render build.
const baseline = 'aed91631f4fc4cb89de8070a7cfac40c6cd3ff8d'
mkdirSync('output/baseline', { recursive: true })
for (const file of ['game.ts', 'math.ts']) {
  writeFileSync('output/baseline/' + file, execFileSync('git', ['show', baseline + ':src/' + file]))
}
const { Game: Old } = await import('../output/baseline/game.ts')
let steps = 0
let catches = 0
let results = []
const keys =
  'elapsed stage power dread distance perfect held fighting help cutStart cutEnd canCut loss cutAt safeTime surfaceTime catchesToday finished outcome finalCatch allFree lastChoice savedEscape restoring tankCount'.split(
    ' ',
  )
for (const hz of [30, 60, 120])
  for (const touch of [false, true])
    for (const outcome of ['bait', 'escape', 'rescue', 'restored']) {
      const a = new Old(),
        b = new New()
      a.touch = b.touch = touch
      const call = (action, ...args) => {
        const x = a[action](...args)
        const y = b[action](...args)
        assert.deepEqual(x, y)
        steps++
        for (const k of keys)
          if (a[k] !== b[k] && !(typeof a[k] === 'number' && Math.abs(a[k] - b[k]) < 1e-12))
            throw Error(
              JSON.stringify({
                k,
                a: a[k],
                b: b[k],
                stage: a.stage,
                action,
                args,
                hz,
                touch,
                outcome,
                steps,
              }),
            )
        if (!b.flop) assert.equal(a.biteWindow, b.biteWindow)
        if (a.stage === 'ready')
          for (const k of ['tension', 'progress', 'slack', 'rescue']) assert.equal(a[k], b[k])
        const threshold = a.held ? (a.fighting ? 0.48 : 0.68) : a.fighting ? 0.18 : 0.33
        assert.equal(b.warning, a.stage === 'reel' && a.tension > threshold)
        assert.equal(
          b.deep,
          ['sink', 'bite', 'reel', 'rescued'].includes(a.stage) ||
            (a.stage === 'ending' && a.elapsed >= 5.38) ||
            (a.stage === 'escape' && a.elapsed < a.surfaceTime),
        )
        if (action !== 'tick' || a.elapsed === 0) {
          assert.equal(b.releasedCount, a.releasedToday.length)
          assert.equal(b.freedCount, a.freedCatches.length)
          if (a.catchesToday >= 2) assert.equal(a.lastWords, b.lastWords)
          // The expanded roster changes names and sizes, but keeps the
          // three casting zones and the same recruitment/release order.
          const identity = (c) => [c.id % 3, c.releasedOn]
          assert.notEqual(b.helperId, b.catch.id)
          assert.equal(b.uniqueCount, new Set(b.log.map((c) => c.id)).size)
          for (const k of ['log', 'crew']) assert.deepEqual(a[k].map(identity), b[k].map(identity))
          assert.deepEqual(identity(a.catch), identity(b.catch))
        }
      }
      const dt = 1 / hz
      const next = () => call('tick', dt)
      const until = (stage, n = 20 * hz) => {
        while (a.stage !== stage && --n) next()
        assert.equal(a.stage, stage)
      }
      const press = touch ? 'tap' : 'press'
      const release = touch ? 'tap' : 'release'
      for (let n = 0; n < 7; n++) {
        if (a.stage === 'caught') call(press)
        call(press)
        call('tick', [0.11, 0.26, 0.41, 0.62, 0.728, 0.82, 0.95][n] / 0.82)
        call(release)
        until('bite')
        // Cast bonuses and helper tactics intentionally change fight length.
        // Apply the same controller to each version and rejoin at landing.
        for (const game of [a, b]) {
          game[press]()
          let remaining = 12 * hz
          while (game.stage === 'reel' && --remaining) {
            const limit = game.held
              ? game.fighting
                ? 0.48
                : game.winding
                  ? 0.54
                  : 0.68
              : game.fighting
                ? 0.18
                : 0.33
            if (game === b) assert.equal(b.warning, b.tension > limit)
            if (game.held && (game.fighting || game.tension > 0.66)) game[release]()
            else if (!game.held && !game.fighting && game.tension < 0.3) game[press]()
            game.tick(dt)
          }
          assert.equal(game.stage, 'land')
          assert.equal(game.progress, 1)
        }
        until('caught')
        catches++
        if ((outcome === 'rescue' && n < 3) || (outcome === 'restored' && n < 6))
          call('releaseSwimmer', n)
      }
      if (outcome === 'restored') call('chooseLast', true)
      until('ending')
      if (outcome === 'escape') {
        while (!a.canCut && a.stage === 'ending') next()
        call(press)
      }
      until(outcome === 'bait' ? 'ended' : 'escaped', 30 * hz)
      assert.equal(b.outcome, outcome)
      results.push(b.outcome)
      call('newMorning')
      call('newGame')
    }
console.log({ steps, catches, rounds: results.length, endings: [...new Set(results)] })
