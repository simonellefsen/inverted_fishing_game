import { finale, Game, readLog, type Catch, type Ending } from './game.ts'
import { results } from './engine.generated.ts'
import { unlock } from './simulation.ts'

export const slots = results.filter((id): id is Ending => id !== 'none')
export const galleryKey = 'fishing-inversion.endings.v1'

type Snapshot = { ending: Ending; catches: Catch[]; crew: Catch[] }

// Record the cast of the first viewing. A rescuer can come from an older
// tank, so the seven most recent catches alone don't identify the crew.
export class Gallery {
  private unlocked = new Map<Ending, Snapshot>()

  private mask = 0
  private record(snapshot: Snapshot) {
    const { ending, catches, crew } = snapshot
    const next = unlock(this.mask, results.indexOf(ending), catches.length, crew.length)
    if (next === this.mask) return false
    this.mask = next
    this.unlocked.set(ending, snapshot)
    return true
  }

  constructor(saved: string | null = null) {
    try {
      const entries = JSON.parse(saved ?? '[]')
      if (!Array.isArray(entries)) return
      for (const entry of entries) {
        if (!slots.includes(entry?.ending)) continue
        const { ending } = entry
        const catches = readLog(JSON.stringify(entry.catches))
        const crew = readLog(JSON.stringify(entry.crew))
        this.record({ ending, catches, crew })
      }
    } catch {
      // Corrupt gallery data must never block fishing or loading the catch log.
    }
  }

  get size() {
    return this.unlocked.size
  }
  has(ending: Ending) {
    return this.unlocked.has(ending)
  }
  discover(game: Game) {
    const ending = game.outcome
    if (!ending || this.has(ending)) return false
    const catches = game.log.slice(-finale.catchNumber).map((c) => {
      // The copy has a single day, starting at log offset zero.
      return c.releasedOn === undefined ? { ...c } : { ...c, releasedOn: 0 }
    })
    const crew = game.crew.map((c) => ({ ...c, releasedOn: 0 }))
    return this.record({ ending, catches, crew })
  }
  play(ending: Ending) {
    const record = this.unlocked.get(ending)
    if (record) return Game.watch(record.ending, record.catches, record.crew)
  }
  save() {
    return JSON.stringify([...this.unlocked.values()])
  }
}
