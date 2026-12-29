import { Simulation } from './simulation.ts'
import { F, U } from './engine.generated.ts'

export type { Stage, Loss } from './simulation.ts'

export const swimmers = [
  {
    name: 'Milo',
    job: 'Lifeguard',
    quote: '“There were six of us in the water.”',
    skin: '#e39864',
    hair: '#66301e',
    shirt: '#ef452c',
    length: 23,
    mass: 188,
  },
  {
    name: 'June',
    job: 'Park ranger',
    quote: '“It knew my name before I got in.”',
    skin: '#975436',
    hair: '#281925',
    shirt: '#eed331',
    length: 26,
    mass: 233,
  },
  {
    name: 'Arthur',
    job: 'Retired angler',
    quote: '“I used to sit on that dock.”',
    skin: '#f6ae86',
    hair: '#e9e3cf',
    shirt: '#5996ee',
    length: 29,
    mass: 320,
  },
  {
    name: 'Bea',
    job: 'Dive instructor',
    quote: '“Whatever you do, don’t look down.”',
    skin: '#cf8058',
    hair: '#501815',
    shirt: '#ed5286',
    length: 27,
    mass: 248,
  },
  {
    name: 'Otis',
    job: 'Boat builder',
    quote: '“It keeps the ones that scream.”',
    skin: '#8d5033',
    hair: '#251927',
    shirt: '#5ad693',
    length: 31,
    mass: 379,
  },
  {
    name: 'Nina',
    job: 'Lake biologist',
    quote: '“You can still put me back.”',
    skin: '#ffb18b',
    hair: '#202036',
    shirt: '#ff9129',
    length: 25,
    mass: 219,
  },
]
// The log offset at dawn identifies a day, including day zero in older saves.
export type Catch = { id: number; length: number; mass: number; releasedOn?: number }
export const endings = {
  bait: { title: 'The end', line: 'You were the bait.' },
  escape: { title: 'Secret ending', line: 'You got away.' },
  rescue: { title: 'Rescued', line: 'They came back.' },
  restored: { title: 'All seven united', line: 'The lake is free.' },
} as const
export type Ending = keyof typeof endings
export const flightTime = 0.88,
  diveTime = 3.45,
  landingTime = 1.6,
  rescueTime = 1.85,
  tankSize = 7,
  rescueCrewSize = 3

// Seconds on the game clock. The camera, sound and controls all pause together.
export const finale = {
  catchNumber: 7,
  warning: 2.45,
  cast: 0.65,
  hook: 1.65,
  pull: 3.65,
  splash: 4.93,
  underwater: 5.38,
  cutStart: 6.62,
  cutEnd: 7.34,
  rescueCut: 8.07,
  lunge: 9.18,
  snap: 9.68,
  finish: 11.5,
  // Measured from the instant the line breaks.
  defeat: 3.15,
  battle: 3.9,
  surface: 2.26,
  safe: 5.76,
} as const

export function readLog(input: string | null): Catch[] {
  try {
    const data = JSON.parse(input ?? '[]')
    if (Array.isArray(data))
      return data
        .filter(
          (c) =>
            c &&
            Number.isInteger(c.id) &&
            swimmers[c.id] &&
            Number.isFinite(c.length) &&
            Number.isFinite(c.mass),
        )
        .map(({ id, length, mass, releasedOn }) => {
          const c: Catch = { id, length, mass }
          if (Number.isSafeInteger(releasedOn) && releasedOn >= 0 && releasedOn <= data.length)
            c.releasedOn = releasedOn
          return c
        })
  } catch {
    /* Invalid local records can be discarded. */
  }
  return []
}

const warnings = [
  '“The birds knew when to leave.”',
  '“My brother drowned last year. That’s him by the cabin.”',
  '“Don’t wave back.”',
  '“I can feel it breathing under the dock.”',
  '“We were the bait.”',
  '“It’s holding the other end of your line.”',
]

const results: Ending[] = ['bait', 'escape', 'rescue', 'restored']

// The browser owns the persistent log and cosmetic data. Blood owns the live
// state machine and decides when a swimmer lands, escapes, or joins the crew.
export class Game extends Simulation {
  paused = false
  catch: Catch = { id: 0, length: 0, mass: 0 }
  log: Catch[]
  private dawn: number
  crew: Catch[] = []

  constructor(log: Catch[] = [], dawn = 0, escapedAt: number | string | null = null) {
    super()
    this.log = log
    this.dawn = Number.isSafeInteger(dawn) && dawn >= 0 && dawn <= log.length ? dawn : 0
    this.u[U.today] = log.length - this.dawn
    this.f[F.landed_at] = -2
    for (const c of log) this.u[U.zone_mask] ^= 1 << (c.id % 3)
    if (this.finalCatch) {
      this.catch = log.at(-1)!
      // Releases after a completed day only affect the next replay.
      if (escapedAt === 'pending:' + log.length) this.stage = 'caught'
      else {
        if (escapedAt === 'rescue:' + log.length) this.crew = this.rescueParty()
        if (escapedAt === 'restored:' + log.length && this.allFree) this.crew = this.freedCatches
        this.stage = this.crew.length || String(escapedAt) === String(log.length) ? 'escaped' : 'ended'
      }
    }
    this.syncLog()
  }
  private syncLog() {
    this.u[U.released] = this.releasedToday.length
    this.u[U.freed] = this.freedCatches.length
    this.u[U.last_free] = Number(this.catch.releasedOn !== undefined)
    this.u[U.crew] = this.crew.length
    this.advance('Sync')
  }
  get outcome(): Ending | undefined {
    return results[this.u[U.outcome] - 1]
  }
  static watch(ending: Ending, catches: Catch[], crew: Catch[]) {
    const movie = new Game(catches.map((c) => ({ ...c })))
    movie.stage = 'ending'
    movie.u[U.playback] = results.indexOf(ending) + 1
    movie.crew = crew.map((c) => ({ ...c }))
    movie.syncLog()
    return movie
  }
  get savedEscape() {
    if (this.stage !== 'escaped') return null
    return (this.restoring ? 'restored:' : this.crew.length ? 'rescue:' : '') + this.log.length
  }
  get releasedToday() {
    return this.log.filter((c) => c.releasedOn === this.dawn)
  }
  // Older captives can help rescue the fish. Breaking the curse requires
  // releasing every catch from this round, including repeat catches.
  get freedCatches() {
    return this.log
      .slice(Math.max(this.dawn, this.log.length - finale.catchNumber))
      .filter((c) => c.releasedOn === this.dawn)
  }
  get allFree() {
    return this.freedCatches.length === finale.catchNumber
  }
  chooseLast(release: boolean) {
    if (!this.lastChoice || this.paused) return
    if (release) this.releaseSwimmer(this.log.length - 1)
    this.advance('Choose')
    this.loadCrew()
  }
  get restoring() {
    return this.crew.length === finale.catchNumber
  }
  private loadCrew() {
    const size = this.u[U.crew]
    this.crew = size === finale.catchNumber ? this.freedCatches : this.releasedToday.slice(0, size)
  }
  private rescueParty() {
    const released = this.releasedToday
    return released.length >= rescueCrewSize ? released.slice(0, rescueCrewSize) : []
  }
  releaseSwimmer(index: number) {
    const c = this.log[index]
    if (!c || c.releasedOn !== undefined || this.stage === 'ending' || this.stage === 'escape')
      return false
    const released = { ...c, releasedOn: this.dawn }
    this.log[index] = released
    if (this.catch === c && index === this.log.length - 1) this.catch = released
    this.syncLog()
    return true
  }
  get finished() {
    return this.stage === 'ended' || this.stage === 'escaped'
  }
  get finalCatch() {
    return this.catchesToday >= finale.catchNumber
  }
  get tankCount() {
    return Math.max(1, Math.ceil(this.log.length / tankSize))
  }
  tank(page = 0) {
    const end = this.log.length - page * tankSize
    return end > 0 ? this.log.slice(Math.max(0, end - tankSize), end) : []
  }
  get helperId() {
    return (this.catch.id + 1 + (this.catchesToday % 5)) % swimmers.length
  }
  get lastWords() {
    const n = this.catchesToday
    if (this.lastChoice) return '“Let me go. Together we can stop it.”'
    if (n < 2) return swimmers[this.catch.id].quote
    return warnings[Math.min(n - 2, warnings.length - 1)]
  }
  replayEnding() {
    if (!this.finished) return
    this.advance('Replay')
    this.loadCrew()
  }
  newGame() {
    this.log = []
    this.f[F.clock] = 0
    this.u[U.zone_mask] = 0
    this.catch = { id: 0, length: 0, mass: 0 }
    this.newMorning()
  }
  newMorning() {
    this.dawn = this.log.length
    this.crew = []
    this.advance('Morning')
  }
  get distance() {
    return 4 + this.power * 11
  }
  reset() {
    this.advance('Reset')
  }
  tap() {
    if (this.paused) return
    if (this.held) this.release()
    else this.press()
  }
  press() {
    if (!this.paused) this.advance('Press')
  }
  release() {
    if (!this.held) return
    this.advance('Release')
    if (this.stage !== 'flight') return
    const id = this.u[U.swimmer]
    const person = swimmers[id]
    const scale = this.f[F.scale]
    this.catch = {
      id,
      length: Math.round(person.length * scale),
      mass: Math.round(person.mass * scale ** 3),
    }
  }
  interrupt() {
    this.advance('Interrupt')
  }
  tick(dt: number) {
    if (this.paused) return
    const before = this.stage
    this.advance('Tick', dt)
    if (before === this.stage) return
    if (this.stage === 'caught') {
      this.log.push(this.catch)
      this.u[U.zone_mask] ^= 1 << (this.catch.id % 3)
    }
    if (this.stage === 'ending') this.loadCrew()
  }
}
