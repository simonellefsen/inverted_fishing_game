import { readLog, type Catch } from './game.ts'

// One actual catch per swimmer. Releasing it never erases a discovery.
export class Records {
  readonly best = new Map<number, Catch>()
  constructor(saved: string | null) {
    this.add(readLog(saved))
  }
  add(log: Catch[]) {
    let changed = false
    for (const { id, length, mass } of log) {
      const old = this.best.get(id)
      if (old && (old.length > length || (old.length === length && old.mass >= mass))) continue
      this.best.set(id, { id, length, mass })
      changed = true
    }
    return changed
  }
  save() {
    return JSON.stringify([...this.best.values()])
  }
}
