import { finale, type Game, type Stage } from './game'

// Short synthesized foley. No remote assets or audio before a user gesture.
export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private last: Stage = 'ready'
  private due = 0
  private tickDue = 0
  private nextKnock = 0
  private lastFrame = -1
  muted = false
  unlock() {
    if (this.muted || !window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0.29
      this.master.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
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
      hiss.loop = true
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
  private escape(time: number, previous: number) {
    const crossed = (cue: number) => previous < cue && time >= cue
    if (crossed(0)) {
      this.effect(7800, 1300, 0.19, 1.08, 0, 'noise')
      this.effect(1940, 390, 0.23, 0.25, 0.04, 'triangle')
      this.effect(276, 53, 0.62, 0.67)
    }
    if (crossed(0.82)) {
      this.effect(136, 26, 1.08, 0.82, 0, 'triangle')
      this.effect(185, 1800, 1.86, 0.8, 0, 'noise')
    }
    for (const splash of [finale.surface, finale.surface + 1.24]) {
      if (crossed(splash)) this.effect(2600, 170, 1.21, 0.97, 0, 'noise')
    }
    if (crossed(finale.surface + 2.18)) {
      this.effect(1590, 2840, 0.29, 0.084)
      this.effect(2190, 1490, 0.23, 0.091, 0.24)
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
      this.effect(158, 37, 0.82, 0.99)
      this.effect(620, 114, 0.96, 0.34, 0.12, 'triangle')
    }
    if (crossed(finale.hook + 0.69)) {
      this.effect(240, 58, 1.54, 0.74, 0, 'noise')
      this.effect(102, 48, 1.7, 0.52, 0, 'triangle')
    }
    if (crossed(finale.pull)) {
      this.effect(180, 41, 0.44, 0.9, 0, 'triangle')
      this.effect(2500, 320, 1.44, 0.52, 0, 'noise')
      for (let i = 0; i < 14; i++) this.effect(680 + i * 69, 298, 0.09, 0.16, i * 0.075, 'triangle')
    }
    if (crossed(finale.splash)) {
      this.effect(1400, 49, 1.59, 1.64, 0, 'noise')
      this.effect(92, 23, 1.77, 0.99)
    }
    if (canCut && crossed(cutStart)) {
      this.effect(2430, 2590, 0.58, 0.26)
      this.effect(4920, 4300, 0.36, 0.09)
    }
    for (const beat of [0, 0.95, 1.74, 2.38, 2.88]) {
      if (!crossed(finale.underwater + beat)) continue
      this.effect(94, 32, 0.48, 0.8)
      this.effect(74, 38, 0.32, 0.55, 0.15)
      this.effect(205, 96, 0.92, 0.51, 0, 'noise')
    }
    if (crossed(finale.lunge)) this.effect(138, 1620, 0.73, 1.08, 0, 'noise')
    if (crossed(finale.snap)) {
      this.effect(6400, 220, 0.21, 1.06, 0, 'noise')
      this.effect(153, 28, 0.43, 0.98, 0, 'triangle')
    }
  }
  update(g: Game, deep: boolean) {
    if (g.paused) return
    const previous = this.lastFrame
    this.lastFrame = g.stage === 'ending' || g.stage === 'escape' ? g.elapsed : -1
    if (!this.ctx || this.muted) return
    if (g.stage === 'escape') {
      this.escape(g.elapsed, this.last === 'escape' ? previous : -1)
      this.last = g.stage
      return
    }
    if (g.stage === 'ending') {
      this.last = g.stage
      this.ending(g.elapsed, previous, g.canCut, g.cutStart)
      return
    }
    if (g.finished) {
      this.last = g.stage
      return
    }
    const depth = g.dread / 8
    const night = Math.min(1, g.dread / 6)
    if (g.stage !== this.last) {
      this.last = g.stage
      this.due = 0
      switch (g.stage) {
        case 'power':
          this.effect(330, 770, 0.18, 0.27, 0, 'triangle')
          break
        case 'flight':
          this.effect(1400, 190, 0.65, 0.56, 0, 'noise')
          break
        case 'sink':
          this.effect(3300, 230, 1.3, 1, 0, 'noise')
          this.effect(117, 31, 2, 0.61)
          break
        case 'bite':
          this.effect(107, 28, 1.22, 0.91, 0.08, 'triangle')
          this.effect(1905, 1200, 0.65, 0.27)
          break
        case 'rescued':
          this.effect(1900, 380, 0.18, 0.63, 0, 'noise')
          this.effect(530, 115, 0.32, 0.24, 0, 'triangle')
          this.effect(610, 1940, 1.4, 0.82, 0.13, 'noise')
          break
        case 'lost':
          this.effect(900, 150, 0.19, 0.59, 0, 'triangle')
          this.effect(7100, 1420, 0.19, 0.55, 0, 'noise')
          break
        case 'land':
          this.effect(420, 2650, 1.3, 0.9, 0, 'noise')
          break
        case 'caught':
          // Each laugh gets lower and more ragged. A second voice answers from the lake.
          for (let i = 0; i < 5; i++) {
            const shift = 1 - 0.56 * night
            const delay = i * (0.17 + 0.051 * night)
            this.effect((262 - i * 12) * shift, 113 * shift, 0.254, 0.59, delay, 'triangle')
            this.effect(553 * shift, 387 * shift, 0.24, 0.14, delay)
            if (g.catchesToday >= 3) this.effect(121, 49, 0.55, 0.22, delay + 0.54, 'triangle')
          }
          if (g.catchesToday >= 2) {
            this.effect(89, 26, 2.4, 0.51, 0.69)
            this.effect(130, 470, 2.6, 0.38, 0.77, 'noise')
          }
          this.nextKnock = g.clock + 2.3
          break
      }
    }
    if (g.clock > this.due) {
      if (deep) {
        this.effect(51 + 17 * night, 26, 1.4, 0.51)
        this.effect(47 + 13 * night, 30, 0.49, 0.39, 0.2)
        this.effect(320, 840, 0.19, 0.15, 0.41)
        if (night > 0.3) this.effect(240 - 120 * night, 51, 1.64, 0.52 * night, 0, 'noise')
        this.due = g.clock + (g.stage === 'reel' ? 0.6 - depth * 0.19 : 1.04 - depth * 0.4)
      } else {
        this.effect(660 - 420 * night, 223 - 133 * night, 2.4, 0.17 + 0.14 * night, 0, 'noise')
        if (g.dread < 1 && Math.random() > 0.66 && g.stage === 'ready') {
          this.effect(1620, 2609, 0.29, 0.068)
          this.effect(2150, 1540, 0.21, 0.076, 0.25)
        }
        if (g.dread > 1.5 && g.clock > this.nextKnock) {
          for (let i = 0; i < Math.min(3, Math.floor(g.dread)); i++) {
            const delay = i * 0.32 + Math.random() * 0.076
            this.effect(204, 68, 0.29, 0.26, delay, 'triangle')
            this.effect(930, 110, 0.25, 0.35, delay, 'noise')
          }
          if (g.dread > 3) {
            this.effect(430, 1420, 2, 0.22, 0.85, 'noise')
            this.effect(66, 39, 2.31, 0.29, 1.25)
          }
          this.nextKnock = g.clock + 6 - depth * 3 + Math.random()
        }
        this.due = g.clock + 1.12
      }
    }
    if (g.stage === 'reel' && g.held && g.clock > this.tickDue) {
      this.tickDue = g.clock + 0.081
      this.effect(956 + g.tension * 600, 322, 0.056, 0.195, 0, 'triangle')
    }
  }
}
