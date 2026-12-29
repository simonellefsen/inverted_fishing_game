import { actions, bytecode, F, losses, roundSize, stages, U } from './engine.generated.ts'

type Fishing = {
  memory: WebAssembly.Memory
  __wasm_call_ctors: () => void
  blood_alloc: (size: number, alignment: number) => number
  advance: (ptr: number, action: number, dt: number) => void
}

// Synchronous startup keeps the portable HTML build usable even from file://.
// The tiny Wasm module has no imports, async calls, or dynamic allocation in advance.
const bytes = Uint8Array.from(atob(bytecode), (c) => c.charCodeAt(0))
const module = new WebAssembly.Module(bytes)
const wasm = new WebAssembly.Instance(module).exports as unknown as Fishing
wasm.__wasm_call_ctors()
const ptr = wasm.blood_alloc(roundSize, 16) >>> 0
if (!ptr) throw new Error('Could not allocate the Blood simulation')
const scratch = new Uint8Array(wasm.memory.buffer, ptr, roundSize)

export type Stage = (typeof stages)[number]
const reasons = {
  [losses.Missed]: 'Got away!',
  [losses.Early]: 'Too soon!',
  [losses.Snapped]: 'Line snapped!',
  [losses.Rescued]: 'Rescued!',
} as const
export type Loss = (typeof reasons)[keyof typeof reasons]

// A single reusable Wasm allocation serves every independent game and replay.
// The named field offsets and action IDs come from Blood's generated C header.
export class Simulation {
  private readonly frame = new Uint8Array(roundSize)
  protected readonly f = new Float64Array(this.frame.buffer)
  protected readonly u = new Uint32Array(this.frame.buffer)

  protected advance(action: keyof typeof actions, dt = 0) {
    scratch.set(this.frame)
    wasm.advance(ptr, actions[action], dt)
    this.frame.set(scratch)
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
  get perfect() {
    return this.u[U.perfect] !== 0
  }
  get canCut() {
    return this.u[U.can_cut] !== 0
  }
  get lastChoice() {
    return this.u[U.choice] !== 0
  }
  get fighting() {
    return this.u[U.fighting] !== 0
  }
  get catchesToday() {
    return this.u[U.today]
  }
}
