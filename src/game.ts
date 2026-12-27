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
export type Catch = { id: number; length: number; mass: number }
export type Stage = 'ready' | 'power' | 'flight' | 'sink' | 'bite' | 'reel' | 'land' | 'caught' | 'lost'
export type Loss = 'Too soon!' | 'Got away!' | 'Line snapped!'
export const flightTime = 0.88,
  diveTime = 3.45,
  landingTime = 1.6

export function readLog(input: string | null): Catch[] {
  try {
    const data = JSON.parse(input ?? '[]')
    if (Array.isArray(data))
      return data.filter(
        (c) =>
          c &&
          Number.isInteger(c.id) &&
          swimmers[c.id] &&
          Number.isFinite(c.length) &&
          Number.isFinite(c.mass),
      )
  } catch {
    /* Invalid local records can be discarded. */
  }
  return []
}

// The first six catches each get a full beat. Subsequent catches draw the
// creature closer without driving any scene or audio parameter out of range.
export function nightfall(count: number) {
  return count <= 6 ? count : 8 - 12 / count
}

const warnings = [
  '“The birds knew when to leave.”',
  '“My brother drowned last year. That’s him by the cabin.”',
  '“Don’t wave back.”',
  '“I can feel it breathing under the dock.”',
  '“We were the bait.”',
  '“It’s holding the other end of your line.”',
  '“How long have you had those teeth?”',
  '“That’s your shadow down there.”',
  '“It knows how to pull you in now.”',
]

export class Game {
  stage: Stage = 'ready'
  elapsed = 0
  clock = 0
  power = 0
  tension = 0
  progress = 0
  slack = 0
  held = false
  paused = false
  loss: Loss = 'Got away!'
  catch: Catch = { id: 0, length: 0, mass: 0 }
  log: Catch[]
  private dawn: number
  private lastLanding = -Infinity
  constructor(log: Catch[] = [], dawn = 0) {
    this.log = log
    this.dawn = Number.isSafeInteger(dawn) && dawn >= 0 && dawn <= log.length ? dawn : 0
  }
  get catchesToday() {
    return this.log.length - this.dawn
  }
  get dread() {
    const n = this.catchesToday
    if (!n) return 0
    // Keep changing even if the player immediately dismisses the catch card.
    const u = clamp((this.clock - this.lastLanding) / 1.8)
    return mix(nightfall(n - 1), nightfall(n), u * u * (3 - 2 * u))
  }
  get lastWords() {
    const n = this.catchesToday
    if (n < 2) return swimmers[this.catch.id].quote
    return warnings[n <= 6 ? n - 2 : 5 + ((n - 7) % (warnings.length - 5))]
  }
  newMorning() {
    this.reset()
    this.dawn = this.log.length
    this.lastLanding = -Infinity
  }
  get perfect() {
    return this.power >= 0.68 && this.power <= 0.86
  }
  get biteWindow() {
    return this.perfect ? 2.45 : 1.75
  }
  get distance() {
    return 4 + this.power * 11
  }
  get fighting() {
    return this.stage === 'reel' && this.elapsed % 2.25 > 1.46
  }
  private set(stage: Stage) {
    this.stage = stage
    this.elapsed = 0
    this.held = false
  }
  reset() {
    this.set('ready')
    this.power = this.tension = this.progress = this.slack = 0
  }
  private lose(reason: Loss) {
    this.loss = reason
    this.set('lost')
  }
  press() {
    if (this.paused || this.held) return
    switch (this.stage) {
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
        if (this.tension >= 1) this.lose('Line snapped!')
        else if (this.slack > 3.1) this.lose('Got away!')
        else if (this.progress >= 1) {
          this.progress = 1
          this.set('land')
        }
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
