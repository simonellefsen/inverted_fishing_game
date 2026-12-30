import {
  bindMotion,
  actions,
  bytecode,
  entry,
  F,
  losses,
  roundSize,
  rules,
  stages,
  U,
} from './engine.generated.ts'

export type Catch = { id: number; length: number; mass: number; releasedOn?: number }
type Fishing = {
  memory: WebAssembly.Memory
  __wasm_call_ctors: () => void
  blood_alloc: (size: number, alignment: number) => number
  blood_free: (ptr: number, size: number) => void
  advance: (
    ptr: number,
    log: number,
    capacity: number,
    crew: number,
    slots: number,
    action: number,
    dt: number,
    index: number,
  ) => void
  unlock: (mask: number, ending: number, count: number, crew: number) => number
}

// Compile once. Each live game, menu preview and movie has its own memory.
// Instantiating from the embedded bytes also works offline and on file://.
const bytes = Uint8Array.from(atob(bytecode), (c) => c.charCodeAt(0))
const module = new WebAssembly.Module(bytes)
function instantiate() {
  const wasm = new WebAssembly.Instance(module).exports as unknown as Fishing
  wasm.__wasm_call_ctors()
  return wasm
}
// Stateless animation and generation calls share one instance. All memory
// is reserved once at startup. Consume each result before repeating its call.
const effects = instantiate()
export const unlock = effects.unlock
function allocate(bytes: number) {
  const ptr = effects.blood_alloc(bytes, 16) >>> 0
  if (!ptr) throw Error('Could not allocate scene data')
  return new Float64Array(effects.memory.buffer, ptr, bytes / 8)
}
const api = effects as unknown as Record<string, (...args: number[]) => number>
export const motion = bindMotion(api, allocate)
const block = allocate(256 * 8)
export function random(seed: number) {
  const samples = new Float64Array(block.length)
  let index = samples.length
  return () => {
    if (index === samples.length) {
      seed = api.scatter(block.byteOffset, block.length, seed) >>> 0
      samples.set(block)
      index = 0
    }
    return samples[index++]
  }
}
export const sprayVelocity = allocate(64 * 3 * 8)
const positions = allocate(sprayVelocity.byteLength)
export function sprayPositions(time: number) {
  api.droplets(
    positions.byteOffset,
    positions.length,
    sprayVelocity.byteOffset,
    sprayVelocity.length,
    time,
  )
  return positions
}

export type Stage = (typeof stages)[number]
const reasons = {
  [losses.Missed]: 'Got away!',
  [losses.Early]: 'Too soon!',
  [losses.Snapped]: 'Line snapped!',
  [losses.Rescued]: 'Rescued!',
} as const
export type Loss = (typeof reasons)[keyof typeof reasons]

// The renderer reads the round directly from Wasm memory. Keep JS objects
// for the tank and localStorage, replacing only the row changed by Blood.
export class Simulation {
  private readonly wasm = instantiate()
  private readonly ptr = this.allocate(roundSize)
  private readonly team = this.allocate(entry.size * rules.catchNumber)
  private records = 0
  private capacity = 0
  protected f!: Float64Array
  protected u!: Uint32Array
  readonly log: Catch[] = []
  crew: Catch[] = []

  private allocate(size: number) {
    const ptr = this.wasm.blood_alloc(size, 16) >>> 0
    if (!ptr) throw Error('Could not allocate the Blood simulation')
    return ptr
  }

  private reserve(count: number) {
    if (count <= this.capacity) return
    const capacity = Math.max(16, 2 * this.capacity, count)
    const ptr = this.allocate(capacity * entry.size)
    const buffer = this.wasm.memory.buffer
    if (this.records) {
      const size = this.capacity * entry.size
      new Uint8Array(buffer, ptr, size).set(new Uint8Array(buffer, this.records, size))
      this.wasm.blood_free(this.records, size)
    }
    this.records = ptr
    this.capacity = capacity
    // memory.grow detaches previous views.
    this.f = new Float64Array(buffer, this.ptr, roundSize / 8)
    this.u = new Uint32Array(buffer, this.ptr, roundSize / 4)
  }

  private write(ptr: number, row: number, c: Catch) {
    const start = ptr + row * entry.size
    const buffer = this.wasm.memory.buffer
    const f = new Float64Array(buffer, start, entry.size / 8)
    const u = new Uint32Array(buffer, start, entry.size / 4)
    f[entry.floats.length] = c.length
    f[entry.floats.mass] = c.mass
    u[entry.words.id] = c.id
    u[entry.words.freed_on] = (c.releasedOn ?? -1) + 1
  }

  private read(ptr: number, row: number): Catch {
    const start = ptr + row * entry.size
    const buffer = this.wasm.memory.buffer
    const f = new Float64Array(buffer, start, entry.size / 8)
    const u = new Uint32Array(buffer, start, entry.size / 4)
    const c: Catch = {
      id: u[entry.words.id],
      length: f[entry.floats.length],
      mass: f[entry.floats.mass],
    }
    const day = u[entry.words.freed_on]
    if (day) c.releasedOn = day - 1
    return c
  }

  protected constructor(log: Catch[], dawn: number, save: number) {
    this.reserve(log.length + 1)
    this.u.fill(0)
    this.u[U.total] = log.length
    this.u[U.dawn] = Number.isSafeInteger(dawn) && dawn >= 0 && dawn <= log.length ? dawn : 0
    this.u[U.save] = save
    log.forEach((c, i) => {
      this.write(this.records, i, c)
      this.log.push({ ...c })
    })
    this.advance('Load')
  }

  protected watchRecord(ending: number, crew: Catch[]) {
    if (crew.length > rules.catchNumber) throw Error('Invalid replay crew')
    crew.forEach((c, i) => this.write(this.team, i, c))
    this.u[U.playback] = ending
    this.u[U.crew] = crew.length
    this.advance('Watch')
  }

  protected advance(action: keyof typeof actions, dt = 0, index = 0) {
    // Always leave one slot for a landing, independent of the current stage.
    this.reserve(this.u[U.total] + 1)
    this.wasm.advance(
      this.ptr,
      this.records,
      this.capacity,
      this.team,
      rules.catchNumber,
      actions[action],
      dt,
      index,
    )
    const row = this.u[U.changed] - 1
    if (row >= 0) this.log[row] = this.read(this.records, row)
    if (this.log.length !== this.u[U.total]) this.log.length = this.u[U.total]
    const n = this.u[U.crew]
    if (n !== this.crew.length || action === 'Replay' || action === 'Watch')
      this.crew = Array.from({ length: n }, (_, i) => this.read(this.team, i))
  }

  get castPose() {
    return motion.cast(this.clock, this.power, this.elapsed, this.u[U.stage], Number(this.finalCatch))
  }
  get swimmerId() {
    return this.u[U.swimmer]
  }
  get catch(): Catch {
    return (
      this.log[this.u[U.active] - 1] ?? {
        id: this.swimmerId,
        length: this.f[F.length],
        mass: this.f[F.mass],
      }
    )
  }
  get paused() {
    return this.u[U.paused] !== 0
  }
  set paused(value: boolean) {
    this.advance(value ? 'Pause' : 'Resume')
  }
  get distance() {
    return this.f[F.distance]
  }
  get helperId() {
    return this.u[U.helper]
  }
  get finalCatch() {
    return this.u[U.last] !== 0
  }
  get finished() {
    return this.u[U.outcome] !== 0
  }
  get restoring() {
    return this.u[U.restoring] !== 0
  }
  get allFree() {
    return this.u[U.all_free] !== 0
  }
  get rescueReady() {
    return this.u[U.enough] !== 0
  }
  get releasedCount() {
    return this.u[U.released]
  }
  get freedCount() {
    return this.u[U.freed]
  }
  get dawn() {
    return this.u[U.dawn]
  }
  get tankCount() {
    return this.u[U.pages]
  }
  get uniqueCount() {
    return this.u[U.unique]
  }
  get warning() {
    return this.u[U.warning] !== 0
  }
  get slackWarning() {
    return this.u[U.slack_warning] !== 0
  }
  get canInspect() {
    return this.u[U.can_inspect] !== 0
  }
  get canTapTank() {
    return this.u[U.tank_hit] !== 0
  }
  get autoPause() {
    return this.u[U.auto_pause] !== 0
  }
  get deep() {
    return this.u[U.deep] !== 0
  }
  get level() {
    return this.f[F.level]
  }
  get aboveWater() {
    return this.f[F.above_water]
  }
  get fear() {
    return this.f[F.fear]
  }
  get threat() {
    return this.f[F.threat]
  }
  get rise() {
    return this.f[F.rise]
  }
  get approach() {
    return this.f[F.approach]
  }
  get dip() {
    return this.f[F.dip]
  }
  get reach() {
    return this.f[F.reach]
  }
  get tow() {
    return this.f[F.tow]
  }
  get grip() {
    return this.f[F.grip]
  }
  get assist() {
    return this.f[F.assist]
  }

  get stage() {
    return stages[this.u[U.stage]]
  }
  set stage(stage: Stage) {
    this.u[U.stage] = stages.indexOf(stage)
  }
  get loss() {
    return reasons[this.u[U.loss] as keyof typeof reasons]
  }
  set loss(reason: Loss) {
    this.u[U.loss] = Object.values(reasons).indexOf(reason)
  }
  get touch() {
    return this.u[U.touch] !== 0
  }
  set touch(touch: boolean) {
    this.u[U.touch] = Number(touch)
    this.advance('Sync')
  }
  get held() {
    return this.u[U.held] !== 0
  }
  set held(held: boolean) {
    this.u[U.held] = Number(held)
  }
  get elapsed() {
    return this.f[F.elapsed]
  }
  set elapsed(elapsed: number) {
    this.f[F.elapsed] = elapsed
  }
  get power() {
    return this.f[F.power]
  }
  set power(power: number) {
    this.f[F.power] = power
  }
  get clock() {
    return this.f[F.clock]
  }
  set clock(clock: number) {
    this.f[F.clock] = clock
  }
  get tension() {
    return this.f[F.tension]
  }
  get progress() {
    return this.f[F.progress]
  }
  get slack() {
    return this.f[F.slack]
  }
  get rescue() {
    return this.f[F.rescue]
  }
  get cutAt() {
    return this.f[F.cut_at]
  }
  get dread() {
    return this.f[F.dread]
  }
  get help() {
    return this.f[F.help]
  }
  get biteWindow() {
    return this.f[F.bite_window]
  }
  get cutStart() {
    return this.f[F.cut_start]
  }
  get cutEnd() {
    return this.f[F.cut_end]
  }
  get surfaceTime() {
    return this.f[F.surface_time]
  }
  get safeTime() {
    return this.f[F.safe_time]
  }
  get flop() {
    return this.u[U.flop] !== 0
  }
  get aidGap() {
    return this.f[F.aid_gap]
  }
  get aidLift() {
    return this.f[F.aid_lift]
  }
  get aidDrive() {
    return this.f[F.aid_drive]
  }
  get legPull() {
    return this.u[U.legs] !== 0
  }
  get aggressive() {
    return this.u[U.fierce] !== 0
  }
  get perfect() {
    return this.u[U.perfect] !== 0
  }
  get canCut() {
    return this.u[U.can_cut] !== 0
  }
  get lastChoice() {
    return this.u[U.choice] !== 0
  }
  get winding() {
    return this.u[U.winding] !== 0
  }
  get tug() {
    return this.f[F.tug]
  }
  get fighting() {
    return this.u[U.fighting] !== 0
  }
  get catchesToday() {
    return this.u[U.today]
  }
}
