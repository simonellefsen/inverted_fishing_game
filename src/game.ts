import { clamp, mix } from './math.ts'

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
export type Stage =
  | 'ready'
  | 'power'
  | 'flight'
  | 'sink'
  | 'bite'
  | 'reel'
  | 'rescued'
  | 'land'
  | 'caught'
  | 'lost'
  | 'ending'
  | 'ended'
  | 'escape'
  | 'escaped'
export const endings = {
  bait: { title: 'The end', line: 'You were the bait.' },
  escape: { title: 'Secret ending', line: 'You got away.' },
  rescue: { title: 'Rescued', line: 'They came back.' },
  restored: { title: 'All seven united', line: 'The lake is free.' },
} as const
export type Ending = keyof typeof endings
export type Loss = 'Too soon!' | 'Got away!' | 'Line snapped!' | 'Rescued!'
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

// The last landing brings the creature all the way to the dock.
function nightfall(count: number) {
  return count < finale.catchNumber ? count : 8
}

const warnings = [
  '“The birds knew when to leave.”',
  '“My brother drowned last year. That’s him by the cabin.”',
  '“Don’t wave back.”',
  '“I can feel it breathing under the dock.”',
  '“We were the bait.”',
  '“It’s holding the other end of your line.”',
]

export class Game {
  stage: Stage = 'ready'
  elapsed = 0
  clock = 0
  power = 0
  tension = 0
  progress = 0
  slack = 0
  rescue = 0
  touch = false
  held = false
  paused = false
  loss: Loss = 'Got away!'
  catch: Catch = { id: 0, length: 0, mass: 0 }
  log: Catch[]
  private dawn: number
  private lastLanding = -Infinity
  private attemptedCut = false
  private playback?: Ending
  cutAt = 0
  crew: Catch[] = []
  constructor(log: Catch[] = [], dawn = 0, escapedAt: number | string | null = null) {
    this.log = log
    this.dawn = Number.isSafeInteger(dawn) && dawn >= 0 && dawn <= log.length ? dawn : 0
    if (this.finalCatch) {
      this.catch = log.at(-1)!
      // Reloading during the last choice or movie must not award an unseen ending.
      if (escapedAt === 'pending:' + log.length) {
        this.set('caught')
        return
      }
      // A release from the end screen only affects the next replay.
      if (escapedAt === 'rescue:' + log.length) this.crew = this.rescueParty()
      if (escapedAt === 'restored:' + log.length && this.allFree) this.crew = this.freedCatches
      this.set(this.crew.length || String(escapedAt) === String(log.length) ? 'escaped' : 'ended')
    }
  }
  get outcome(): Ending | undefined {
    if (this.stage === 'ended') return 'bait'
    if (this.stage !== 'escaped') return
    return this.restoring ? 'restored' : this.crew.length ? 'rescue' : 'escape'
  }
  // The gallery watches an isolated round. The normal Replay ending
  // button still lets the player make a different choice.
  static watch(ending: Ending, catches: Catch[], crew: Catch[]) {
    const movie = new Game(catches.map((c) => ({ ...c })))
    movie.set('ending')
    movie.playback = ending
    movie.crew = crew.map((c) => ({ ...c }))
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
  get lastChoice() {
    return (
      this.stage === 'caught' &&
      this.finalCatch &&
      this.catch.releasedOn === undefined &&
      this.freedCatches.length === finale.catchNumber - 1
    )
  }
  chooseLast(release: boolean) {
    if (!this.lastChoice || this.paused) return
    if (release) this.releaseSwimmer(this.log.length - 1)
    this.set('ending')
  }
  get restoring() {
    return this.crew.length === finale.catchNumber
  }
  get surfaceTime() {
    return finale.surface + (this.restoring ? finale.battle : 0)
  }
  get safeTime() {
    return finale.safe + (this.restoring ? finale.battle + 1.25 : 0)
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
    return true
  }
  get finished() {
    return this.stage === 'ended' || this.stage === 'escaped'
  }
  // More time for a thumb to reach the cut control.
  get cutStart() {
    return finale.cutStart - (this.touch ? 0.18 : 0)
  }
  get cutEnd() {
    return finale.cutEnd + (this.touch ? 0.22 : 0)
  }
  get canCut() {
    return (
      this.stage === 'ending' &&
      !this.playback &&
      !this.crew.length &&
      !this.attemptedCut &&
      this.elapsed >= this.cutStart &&
      this.elapsed < this.cutEnd
    )
  }
  get finalCatch() {
    return this.catchesToday >= finale.catchNumber
  }
  get catchesToday() {
    return this.log.length - this.dawn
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
  get help() {
    if (this.stage === 'rescued') return 1
    return this.stage === 'reel' && this.catchesToday % 2 === 0 ? clamp((this.elapsed - 0.18) / 1.22) : 0
  }
  get dread() {
    const n = this.catchesToday
    if (!n || (this.restoring && this.stage === 'escaped')) return 0
    // Keep changing even if the player immediately dismisses the catch card.
    const u = clamp((this.clock - this.lastLanding) / 1.8)
    return mix(nightfall(n - 1), nightfall(n), u * u * (3 - 2 * u))
  }
  get lastWords() {
    const n = this.catchesToday
    if (this.lastChoice) return '“Let me go. Together we can stop it.”'
    if (n < 2) return swimmers[this.catch.id].quote
    return warnings[Math.min(n - 2, warnings.length - 1)]
  }
  replayEnding() {
    if (this.finished) this.set('ending')
  }
  newGame() {
    this.log = []
    this.clock = 0
    this.catch = { id: 0, length: 0, mass: 0 }
    this.newMorning()
  }
  newMorning() {
    this.dawn = this.log.length
    this.reset()
    this.lastLanding = -Infinity
  }
  get perfect() {
    return this.power >= 0.68 && this.power <= 0.86
  }
  get biteWindow() {
    return (this.perfect ? 2.45 : 1.75) + (this.touch ? 0.45 : 0)
  }
  get distance() {
    return 4 + this.power * 11
  }
  get fighting() {
    return this.stage === 'reel' && this.elapsed % 2.25 > 1.46
  }
  private set(stage: Stage) {
    if (stage === 'ending' || stage === 'ready') {
      this.crew = stage === 'ready' ? [] : this.allFree ? this.freedCatches : this.rescueParty()
      this.attemptedCut = false
      this.cutAt = 0
    }
    this.stage = stage
    this.elapsed = 0
    this.held = false
  }
  reset() {
    if (this.finalCatch) return
    this.set('ready')
    this.power = this.tension = this.progress = this.slack = this.rescue = 0
  }
  private breakLine() {
    this.cutAt = this.elapsed
    this.set('escape')
  }
  private lose(reason: Loss) {
    this.loss = reason
    this.set('lost')
  }
  tap() {
    if (this.paused) return
    if (this.held) this.release()
    else this.press()
  }
  press() {
    if (this.paused || this.held) return
    switch (this.stage) {
      case 'ending':
        // Take only the first press under water. Holding the reel or
        // repeatedly tapping through the scene cannot guarantee an escape.
        if (this.elapsed >= finale.underwater && !this.attemptedCut) {
          if (this.canCut) this.breakLine()
          this.attemptedCut = true
        }
        break
      case 'ready':
        this.set('power')
        this.held = true
        break
      case 'sink':
        if (this.elapsed > 1.5) this.lose('Too soon!')
        break
      case 'bite':
        this.set('reel')
        this.tension = 0.19
        this.progress = 0.055
        this.held = true
        break
      case 'reel':
        this.held = true
        break
      case 'lost':
      case 'caught':
        this.reset()
        break
    }
  }
  release() {
    if (!this.held) return
    this.held = false
    if (this.stage !== 'power') return
    const zone = Math.min(2, Math.floor(this.power * 3))
    const id = zone + (this.log.filter((c) => c.id % 3 === zone).length % 2) * 3
    const person = swimmers[id]
    const scale = this.perfect ? 1.18 : 0.93 + 0.16 * this.power
    this.catch = {
      id,
      length: Math.round(person.length * scale),
      mass: Math.round(person.mass * scale ** 3),
    }
    this.set('flight')
  }
  interrupt() {
    if (this.stage === 'power') this.reset()
    this.held = false
  }
  tick(dt: number) {
    if (this.paused) return
    this.clock += dt
    this.elapsed += dt
    switch (this.stage) {
      case 'power':
        this.power = 1 - Math.abs(1 - ((this.elapsed * 0.82) % 2))
        break
      case 'flight':
        if (this.elapsed >= flightTime) this.set('sink')
        break
      case 'sink':
        if (this.elapsed >= diveTime) this.set('bite')
        break
      case 'bite':
        if (this.elapsed >= this.biteWindow) this.lose('Got away!')
        break
      case 'reel':
        if (this.held) {
          this.tension += dt * (this.fighting ? 0.95 : mix(0.37, 0.45, this.power))
          this.progress += dt * (this.perfect ? 0.36 : 0.29) * (this.fighting ? 0.45 : 1)
          this.slack = 0
        } else {
          this.tension = clamp(this.tension - dt * 0.83)
          this.progress = Math.max(0, this.progress - dt * 0.048)
          this.slack = this.tension === 0 ? this.slack + dt : 0
        }
        // A rescuer needs sustained slack to unhook their friend. Reeling
        // undoes that work, leaving room to ease off during normal pulls.
        if (this.help === 1) {
          const pulling = !this.held && this.tension < 0.18
          this.rescue = clamp(this.rescue + dt * (pulling ? 0.69 : -1.45))
          if (pulling) this.progress = Math.max(0, this.progress - dt * 0.06)
        }
        if (this.rescue >= 1) this.set('rescued')
        else if (this.tension >= 1) this.lose('Line snapped!')
        else if (this.slack > 3.1) this.lose('Got away!')
        else if (this.progress >= 1) {
          this.progress = 1
          this.set('land')
        }
        break
      case 'rescued':
        if (this.elapsed >= rescueTime) this.lose('Rescued!')
        break
      case 'caught':
        if (this.finalCatch && !this.lastChoice && this.elapsed >= finale.warning) this.set('ending')
        break
      case 'escape':
        if (this.elapsed >= this.safeTime) this.set('escaped')
        break
      case 'ending':
        if (this.playback === 'escape' && this.elapsed >= (finale.cutStart + finale.cutEnd) / 2)
          this.breakLine()
        else if (this.crew.length && this.elapsed >= finale.rescueCut) this.breakLine()
        else if (this.elapsed >= finale.finish) this.set('ended')
        break
      case 'land':
        if (this.elapsed >= landingTime) {
          this.log.push(this.catch)
          this.lastLanding = this.clock
          this.set('caught')
        }
        break
    }
  }
}
