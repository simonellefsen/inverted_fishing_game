import type { Game, Stage } from './game'

// Short synthesized foley. No remote assets or audio before a user gesture.
export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private last: Stage = 'ready'
  private due = 0
  private tickDue = 0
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
  update(g: Game, deep: boolean) {
    if (!this.ctx || this.muted || g.paused) return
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
        case 'lost':
          this.effect(900, 150, 0.19, 0.59, 0, 'triangle')
          this.effect(7100, 1420, 0.19, 0.55, 0, 'noise')
          break
        case 'land':
          this.effect(420, 2650, 1.3, 0.9, 0, 'noise')
          break
        case 'caught':
          for (let i = 0; i < 5; i++) {
            this.effect(262 - i * 12, 113, 0.254, 0.66, i * 0.17, 'triangle')
            this.effect(553, 387, 0.24, 0.14, i * 0.17)
          }
          break
      }
    }
    if (g.clock > this.due) {
      if (deep) {
        this.effect(51, 26, 1.4, 0.51)
        this.effect(47, 30, 0.49, 0.39, 0.2)
        this.effect(320, 840, 0.19, 0.15, 0.41)
        this.due = g.clock + (g.stage === 'reel' ? 0.6 : 1.04)
      } else {
        this.effect(660, 223, 2.4, 0.17, 0, 'noise')
        if (Math.random() > 0.66 && g.stage === 'ready') {
          this.effect(1620, 2609, 0.29, 0.068)
          this.effect(2150, 1540, 0.21, 0.076, 0.25)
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
