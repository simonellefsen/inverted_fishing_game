import { finale, type Game, type Stage } from './game.ts'

type Cue = 'flick' | 'sweep' | 'plop' | 'splash'

// The clips are bundled into the game, including the offline build.
export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private last: Stage = 'ready'
  private lastFrame = -1
  muted = false
  private readonly clips: Partial<Record<Cue, string>>
  private readonly buffers: Partial<Record<Cue, AudioBuffer>> = {}

  constructor(clips: Partial<Record<Cue, string>> = {}) {
    this.clips = clips
  }

  private async decode(ctx: AudioContext, cue: Cue) {
    try {
      const data = await fetch(this.clips[cue]!)
      this.buffers[cue] = await ctx.decodeAudioData(await data.arrayBuffer())
    } catch {
      // Keep synthesized cues available if the browser can't decode a clip.
    }
  }

  private playClip(cue: Cue, volume: number, rate: number) {
    const buffer = this.buffers[cue]
    if (!buffer) return false
    const ctx = this.ctx!
    const amp = ctx.createGain()
    amp.gain.value = volume
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate + (Math.random() - 0.5) * 0.065
    source.connect(amp).connect(this.master!)
    source.start()
    return true
  }

  unlock() {
    if (this.muted || !window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      for (const cue of Object.keys(this.clips) as Cue[]) void this.decode(ctx, cue)
      this.master = ctx.createGain()
      this.master.gain.value = 0.29
      this.master.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  // Drop leftover effects when switching between the live round and a replay.
  sync(game: Game) {
    this.last = game.stage
    this.lastFrame = game.elapsed
    if (!this.ctx || !this.master) return
    this.master.disconnect()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.29
    this.master.connect(this.ctx.destination)
  }
  pause() {
    if (this.ctx?.state === 'running') void this.ctx.suspend()
  }
  toggle() {
    this.muted = !this.muted
    this.unlock()
    if (this.master)
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.29, this.ctx!.currentTime, 0.027)
  }
  private effect(
    from: number,
    to: number,
    length: number,
    loudness: number,
    delay = 0,
    kind: OscillatorType | 'noise' = 'sine',
  ) {
    const ctx = this.ctx!
    const now = ctx.currentTime + delay
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.0001, now)
    amp.gain.exponentialRampToValueAtTime(loudness, now + 0.017)
    amp.gain.exponentialRampToValueAtTime(0.0001, now + length)
    amp.connect(this.master!)
    let source: AudioScheduledSourceNode, frequency: AudioParam
    if (kind === 'noise') {
      const hiss = ctx.createBufferSource()
      hiss.buffer = this.noise!
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      hiss.connect(filter).connect(amp)
      frequency = filter.frequency
      source = hiss
    } else {
      const tone = ctx.createOscillator()
      tone.type = kind
      tone.connect(amp)
      frequency = tone.frequency
      source = tone
    }
    frequency.setValueAtTime(from, now)
    frequency.exponentialRampToValueAtTime(to, now + length)
    source.start(now)
    source.stop(now + length)
  }
  private escape(game: Game, previous: number) {
    const crossed = (cue: number) => previous < cue && game.elapsed >= cue
    if (crossed(0)) {
      this.effect(6400, 1300, 0.14, 0.45, 0, 'noise')
      this.effect(1940, 390, 0.18, 0.13, 0.04, 'triangle')
    }
    if (game.restoring) {
      // One sweep as the net closes, then a soft shimmer as it dissolves.
      if (crossed(1.75)) this.effect(290, 1550, 1.25, 0.28, 0, 'noise')
      if (crossed(finale.defeat)) {
        this.effect(1330, 4800, 1.48, 0.2, 0, 'noise')
        this.effect(1670, 2400, 0.84, 0.08)
      }
    } else if (crossed(0.82)) {
      this.effect(136, 26, 1.08, 0.34, 0, 'triangle')
    }
    if (crossed(game.surfaceTime)) this.effect(1900, 380, 0.83, 0.28, 0, 'noise')
    if (crossed(game.surfaceTime + 2.18)) {
      this.effect(1590, 2840, 0.29, 0.06)
      this.effect(2190, 1490, 0.23, 0.05, 0.24)
    }
  }
  private ending(time: number, previous: number, canCut: boolean, cutStart: number) {
    // Crossed cues only. A pause freezes the audio context, and unmuting
    // mid-scene never plays all the missed effects at once.
    const crossed = (cue: number) => previous < cue && time >= cue
    if (crossed(0)) this.effect(84, 26, 1.3, 0.73, 0, 'triangle')
    if (crossed(finale.cast)) {
      this.effect(190, 3400, 1.35, 0.84, 0, 'noise')
      this.effect(1130, 310, 0.74, 0.11, 0.33)
    }
    if (crossed(finale.hook)) {
      this.effect(3300, 830, 0.29, 0.9, 0, 'noise')
      this.effect(1580, 1480, 0.54, 0.26)
      this.effect(158, 37, 0.82, 0.34)
      this.effect(620, 114, 0.96, 0.34, 0.12, 'triangle')
    }
    if (crossed(finale.hook + 0.69)) {
      this.effect(240, 58, 1.54, 0.74, 0, 'noise')
      this.effect(102, 48, 1.7, 0.52, 0, 'triangle')
    }
    if (crossed(finale.pull)) {
      this.effect(180, 41, 0.44, 0.28, 0, 'triangle')
      this.effect(2500, 320, 1.44, 0.52, 0, 'noise')
    }
    if (crossed(finale.splash)) {
      this.effect(1400, 320, 0.91, 0.41, 0, 'noise')
    }
    if (canCut && crossed(cutStart)) {
      this.effect(2430, 2590, 0.58, 0.26)
      this.effect(4920, 4300, 0.36, 0.09)
    }
    if (crossed(finale.lunge)) this.effect(138, 1620, 0.73, 1.08, 0, 'noise')
    if (crossed(finale.snap)) {
      this.effect(6400, 220, 0.21, 1.06, 0, 'noise')
      this.effect(153, 28, 0.43, 0.98, 0, 'triangle')
    }
  }
  update(g: Game) {
    if (g.paused) return
    const changed = this.last !== g.stage
    const previous = changed ? -1 : this.lastFrame
    // Track transitions even while muted. Resuming audio must never replay
    // an old impact or start a loop while the player waits at the dock.
    this.last = g.stage
    this.lastFrame = g.elapsed
    if (!this.ctx || this.muted) return
    if (g.stage === 'escape') return this.escape(g, previous)
    if (g.stage === 'ending') return this.ending(g.elapsed, previous, g.canCut, g.cutStart)
    if (!changed) return
    switch (g.stage) {
      case 'power':
        // A quiet bail click as the rod draws back.
        this.effect(2700, 1100, 0.095, 0.14, 0, 'noise')
        break
      case 'flight':
        if (!this.playClip(g.power < 0.55 ? 'flick' : 'sweep', 0.66, 0.98 + g.power * 0.06))
          this.effect(1400, 190, 0.49, 0.23, 0, 'noise')
        break
      case 'sink':
        // Use the actual water entry, so pausing in flight delays the splash.
        if (!this.playClip(g.power < 0.55 ? 'plop' : 'splash', 0.74, 1.06 - g.power * 0.1))
          this.effect(1430, 570, 0.27, 0.19, 0, 'noise')
        break
      case 'bite':
        this.effect(1905, 1200, 0.44, 0.2)
        break
      case 'reel':
        this.effect(890, 510, 0.07, 0.12, 0, 'triangle')
        break
      case 'rescued':
        this.effect(610, 1940, 0.76, 0.22, 0, 'noise')
        break
      case 'lost':
        if (g.loss === 'Line snapped!') this.effect(7100, 1420, 0.14, 0.24, 0, 'noise')
        break
      case 'land':
        this.effect(420, 1900, 0.61, 0.2, 0, 'noise')
        break
      case 'caught': {
        const shift = 1 - 0.55 * Math.min(1, g.dread / 6)
        this.effect(415 * shift, 245 * shift, 0.34, 0.14, 0, 'triangle')
        break
      }
    }
  }
}
