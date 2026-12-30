import { Simulation } from './simulation.ts'
import type { Catch } from './simulation.ts'
import { results, rules, saves, U } from './engine.generated.ts'

export type { Stage, Loss, Catch } from './simulation.ts'

export const swimmers = [
  {
    name: 'Milo',
    job: 'Lifeguard',
    quote: '“There were twelve of us in the water.”',
    skin: '#e39864',
    hair: '#66301e',
    shirt: '#ef452c',
  },
  {
    name: 'June',
    job: 'Park ranger',
    quote: '“It knew my name before I got in.”',
    skin: '#975436',
    hair: '#281925',
    shirt: '#eed331',
  },
  {
    name: 'Arthur',
    job: 'Retired angler',
    quote: '“I used to sit on that dock.”',
    skin: '#f6ae86',
    hair: '#e9e3cf',
    shirt: '#5996ee',
  },
  {
    name: 'Bea',
    job: 'Dive instructor',
    quote: '“Whatever you do, don’t look down.”',
    skin: '#cf8058',
    hair: '#501815',
    shirt: '#ed5286',
  },
  {
    name: 'Otis',
    job: 'Boat builder',
    quote: '“It keeps the ones that scream.”',
    skin: '#8d5033',
    hair: '#251927',
    shirt: '#5ad693',
  },
  {
    name: 'Nina',
    job: 'Lake biologist',
    quote: '“You can still put me back.”',
    skin: '#ffb18b',
    hair: '#202036',
    shirt: '#ff9129',
  },
  {
    name: 'Gil',
    job: 'Businessman',
    fin: '#28c7f5',
    quote: '“I thought we had a deal.”',
    skin: '#be774c',
    hair: '#321c24',
    shirt: '#22467b',
  },
  {
    name: 'Pearl',
    job: 'Nurse',
    fin: '#ff8d97',
    quote: '“That heartbeat isn’t mine.”',
    skin: '#854632',
    hair: '#29162c',
    shirt: '#18b7ae',
  },
  {
    name: 'Finn',
    job: 'Firefighter',
    fin: '#ffb125',
    quote: '“I can smell smoke underwater.”',
    skin: '#edad72',
    hair: '#853a17',
    shirt: '#c52b21',
  },
  {
    name: 'Marina',
    job: 'Athlete',
    fin: '#44ffdf',
    quote: '“The finish line keeps moving.”',
    skin: '#9a5134',
    hair: '#27172c',
    shirt: '#9737da',
  },
  {
    name: 'Ray',
    job: 'Engineer',
    fin: '#58c5f9',
    quote: '“I built this dock. It never had a basement.”',
    skin: '#d99058',
    hair: '#46261d',
    shirt: '#fc8318',
  },
  {
    name: 'Coral',
    job: 'Professor',
    fin: '#cf88fb',
    quote: '“I counted the teeth. Then I counted again.”',
    skin: '#f4b597',
    hair: '#eee8d8',
    shirt: '#593659',
  },
]
export const endings = {
  bait: { title: 'The end', line: 'You were the bait.' },
  escape: { title: 'Secret ending', line: 'You got away.' },
  rescue: { title: 'Rescued', line: 'They came back.' },
  restored: { title: 'All seven united', line: 'The lake is free.' },
} as const
export type Ending = keyof typeof endings
export const flightTime = rules.flight,
  diveTime = rules.dive,
  landingTime = rules.landing,
  rescueTime = rules.rescue,
  tankSize = rules.catchNumber,
  rescueCrewSize = rules.rescuers

export const finale = rules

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

// Keep the v1 browser storage format. Only an exact match for this log can
// mark a day complete. Blood decides whether the requested outcome is valid.
function saveCode(value: number | string | null, count: number) {
  if (value === 'pending:' + count) return saves.Pending
  if (value === 'rescue:' + count) return saves.Rescue
  if (value === 'restored:' + count) return saves.Restored
  return String(value) === String(count) ? saves.Escape : saves.None
}

export class Game extends Simulation {
  constructor(log: Catch[] = [], dawn = 0, escapedAt: number | string | null = null) {
    super(log, dawn, saveCode(escapedAt, log.length))
  }
  get outcome(): Ending | undefined {
    const result = results[this.u[U.outcome]]
    return result === 'none' ? undefined : result
  }
  static watch(ending: Ending, catches: Catch[], crew: Catch[]) {
    const movie = new Game(catches)
    movie.watchRecord(results.indexOf(ending), crew)
    return movie
  }
  get pending() {
    return this.u[U.save] === saves.Pending
  }
  get savedEscape() {
    switch (this.u[U.save]) {
      case saves.Restored:
        return 'restored:' + this.log.length
      case saves.Rescue:
        return 'rescue:' + this.log.length
      case saves.Escape:
        return String(this.log.length)
      default:
        return null
    }
  }
  get releasedToday() {
    return this.log.filter((c) => c.releasedOn === this.dawn)
  }
  get freedCatches() {
    return this.log.slice(this.u[U.round_start]).filter((c) => c.releasedOn === this.dawn)
  }
  chooseLast(release: boolean) {
    this.advance(release ? 'FreeLast' : 'Choose')
  }
  releaseSwimmer(index: number) {
    if (!Number.isSafeInteger(index) || index < 0 || index >= this.log.length) return false
    this.advance('Free', 0, index)
    return this.u[U.changed] !== 0
  }
  tank(page = 0) {
    const end = this.log.length - page * tankSize
    return end > 0 ? this.log.slice(Math.max(0, end - tankSize), end) : []
  }
  get lastWords() {
    if (this.lastChoice) return '“Let me go. Together we can stop it.”'
    return warnings[this.u[U.quote] - 1] ?? swimmers[this.catch.id].quote
  }
  replayEnding() {
    this.advance('Replay')
  }
  newGame() {
    this.advance('NewGame')
  }
  newMorning() {
    this.advance('Morning')
  }
  reset() {
    this.advance('Reset')
  }
  tap() {
    this.advance('Tap')
  }
  press() {
    this.advance('Press')
  }
  release() {
    this.advance('Release')
  }
  interrupt() {
    this.advance('Interrupt')
  }
  tick(dt: number) {
    this.advance('Tick', dt)
  }
}
