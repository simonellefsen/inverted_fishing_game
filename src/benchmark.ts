import { Game, flightTime, diveTime } from './game.ts'

const key = 'fishing-inversion.benchmark.v1'
const scenes = ['Dock', 'Underwater', 'Reeling']
const warmup = 1000,
  duration = 5000,
  end = warmup + duration * scenes.length

// Run the same 60 Hz simulation on every screen. Rendering still follows
// the device refresh rate. None of these games has access to the live save.
export function workload() {
  const history = [0, 1, 6, 2].map((id) => ({ id, length: 26, mass: 242 }))
  const dock = new Game(history)
  const dive = new Game(history.slice(0, 2))
  const fight = new Game(history)
  function cast(g: Game, power: number) {
    g.press()
    g.tick(power / 0.82)
    g.release()
    g.tick(flightTime)
  }
  cast(dive, 0.5)
  cast(fight, 0.75)
  fight.tick(diveTime)
  fight.press()
  let step = 0
  return (ms: number) => {
    const target = Math.min(900, Math.floor((ms * 60) / 1000))
    while (step < target) {
      if (step < 300) {
        if (step === 180) dock.press()
        if (step === 240) dock.release()
        dock.tick(1 / 60)
      } else if (step < 600) dive.tick(1 / 60)
      else {
        if (fight.held && (fight.fighting || fight.tension > 0.65)) fight.release()
        else if (!fight.held && !fight.fighting && fight.tension < 0.3) fight.press()
        fight.tick(1 / 60)
      }
      step++
    }
    return ms < duration ? dock : ms < 2 * duration ? dive : fight
  }
}

export function summarize(samples: number[]) {
  const sorted = samples.slice().sort((a, b) => a - b)
  const elapsed = samples.reduce((sum, n) => sum + n, 0)
  return {
    fps: elapsed ? (1000 * samples.length) / elapsed : 0,
    p95: sorted[Math.ceil(samples.length * 0.95) - 1] ?? 0,
    slow: samples.filter((n) => n > 50).length,
  }
}

export function benchmark(canvas: HTMLCanvasElement, render: (g: Game) => void, restore: () => void) {
  const el = (id: string) => document.getElementById(id)!
  const dialog = el('benchmark') as HTMLDialogElement
  const pause = el('panel') as HTMLDialogElement
  const root = el('game')
  let fromPause = false
  let run: ReturnType<typeof workload> | undefined
  let start: number | undefined,
    last = 0,
    work = 0,
    shown = -1
  let intervals: number[][] = []
  let resolution = ''
  const size = () => canvas.width + ' × ' + canvas.height
  const display = (running: boolean) => {
    dialog.classList.toggle('running', running)
    root.classList.toggle('testing', running)
    el('benchLive').hidden = !running
    el('benchCard').hidden = running
  }
  function open() {
    fromPause = pause.open
    if (fromPause) pause.close()
    dialog.showModal()
  }
  el('engineTag').onclick = open
  el('benchPause').onclick = open
  function leave() {
    run = undefined
    display(false)
    dialog.close()
    restore()
    if (fromPause) {
      pause.showModal()
      el('benchPause').focus()
    }
  }
  el('benchBack').onclick = el('benchCancel').onclick = leave
  dialog.oncancel = (e) => {
    e.preventDefault()
    leave()
  }
  function interrupt() {
    if (!run) return
    run = undefined
    display(false)
    restore()
    el('benchNote').textContent =
      'Test interrupted. Keep the game visible and the phone in one orientation, then try again.'
    el('benchStart').focus()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interrupt()
  })
  window.addEventListener('blur', interrupt)
  el('benchStart').onclick = () => {
    resolution = size()
    intervals = scenes.map(() => [])
    start = undefined
    work = 0
    shown = -1
    run = workload()
    el('benchTitle').textContent = 'Performance test'
    el('benchResults').replaceChildren()
    display(true)
    el('benchCancel').focus()
  }
  function finish() {
    run = undefined
    display(false)
    restore()
    const samples = intervals.flat()
    const { fps, p95, slow } = summarize(samples)
    const average = fps.toFixed(1)
    let note = 'Results stay on this device.'
    try {
      const previous = localStorage.getItem(key + resolution)
      if (previous && Number.isFinite(Number(previous)))
        note = 'Previous run at this resolution · ' + Number(previous).toFixed(1) + ' FPS'
      localStorage.setItem(key + resolution, average)
    } catch {
      note = 'Storage unavailable. Results last until you reload.'
    }
    const rows = [
      ...scenes.map((label, i) => [label, summarize(intervals[i]).fps.toFixed(1) + ' FPS']),
      ['95th percentile frame', p95.toFixed(1) + ' ms'],
      ['Frames over 50 ms', String(slow)],
      ['Update + render', (work / samples.length).toFixed(2) + ' ms'],
      ['Render size', resolution],
    ]
    el('benchTitle').textContent = average + ' FPS'
    el('benchNote').textContent = note
    el('benchResults').replaceChildren(
      ...rows.flatMap(([label, value]) => {
        const a = document.createElement('dt'),
          b = document.createElement('dd')
        a.textContent = label
        b.textContent = value
        return [a, b]
      }),
    )
    el('benchStart').textContent = 'Run again'
    el('benchStart').focus()
  }
  function draw(now: number) {
    if (!run) return
    if (resolution !== size()) {
      interrupt()
      return
    }
    if (start === undefined) {
      start = now
      last = now
    }
    const elapsed = now - start
    // Attribute each interval to the frame that started it, including
    // slow frames. Start sampling only after warmup.
    if (last - start >= warmup && now > last)
      intervals[Math.floor((last - start - warmup) / duration)].push(now - last)
    if (elapsed >= end) {
      if (intervals.some((s) => !s.length)) {
        interrupt()
        return
      }
      finish()
      return
    }
    const before = performance.now()
    render(run(Math.max(0, elapsed - warmup)))
    if (elapsed >= warmup) work += performance.now() - before
    const second = Math.floor(elapsed / 1000)
    if (second !== shown) {
      shown = second
      const scene = scenes[Math.floor((elapsed - warmup) / duration)]
      el('benchStage').textContent = (scene ?? 'Warming up') + ' · ' + (end / 1000 - second) + 's'
    }
    el('benchProgress').style.transform = 'scaleX(' + elapsed / end + ')'
    last = now
  }
  return {
    draw,
    get active() {
      return dialog.open
    },
  }
}
