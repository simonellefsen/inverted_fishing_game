import * as T from 'three'
import { bake, ball, box, curve, group, ring, rod, v } from './shape'
import type { Game } from './game'

const white = '#fff6d8',
  red = '#ff4336',
  gold = '#ffbb26',
  steel = '#a5dae5',
  ink = '#193345'
const width = 0.44
// Local x runs from the helper's palm to the swimmer. Only the span
// changes as they pull. Each prop is built and baked once on first use.
function build(id: number) {
  const body = new T.Group()
  const bar = (color: string, r: number) => rod(body, color, [0, 0, 0], [width, 0, 0], r)
  const band = (x: number, color: string, r: number) =>
    rod(body, color, [x - 0.017, 0, 0], [x + 0.017, 0, 0], r)
  const part = new T.Group()
  switch (id) {
    case 0: // Milo's life ring
      ring(body, red, 0.22, 0, 0, 0.18, 0.057)
      for (const s of [-1, 1]) {
        box(body, white, 0.22, s * 0.18, 0, 0.095, 0.119, 0.118, 0.02)
        box(body, white, 0.22 + s * 0.18, 0, 0, 0.119, 0.095, 0.118, 0.02)
      }
      break
    case 1: // June's coiled throw line
      curve(
        body,
        gold,
        [
          [0, 0, 0],
          [0.2, -0.05, 0],
          [0.44, 0, 0],
        ],
        0.024,
      )
      for (let i = 0; i < 3; i++) ring(body, gold, 0.13 + i * 0.025, -0.105, 0, 0.09, 0.016)
      box(body, '#36976c', 0.15, -0.02, 0, 0.1, 0.064, 0.07)
      break
    case 2: // Arthur's pocket reel
      bar('#d59342', 0.024)
      ring(body, steel, 0.16, -0.07, 0, 0.097, 0.024)
      ball(body, ink, 0.16, -0.07, 0, 0.085, 0.085, 0.043)
      part.position.set(0.16, -0.07, 0.05)
      box(part, gold, 0.042, 0, 0, 0.12, 0.024, 0.03)
      ball(part, red, 0.09, 0, 0.025, 0.027)
      break
    case 3: // Bea's inflatable lift bag
      bar(white, 0.018)
      for (const x of [0.05, 0.39]) rod(body, white, [x, 0, 0], [0.22, 0.18, 0], 0.014)
      part.position.set(0.22, 0.12, 0)
      ball(part, '#ff7625', 0, 0.14, 0, 0.177, 0.235, 0.145)
      box(part, white, 0, 0.19, 0, 0.326, 0.06, 0.274, 0.03)
      box(part, ink, 0, -0.055, 0, 0.12, 0.075, 0.1)
      break
    case 4: // Otis's little raft
      for (let i = -1; i <= 1; i++)
        box(body, i ? '#c87632' : '#fdb44b', 0.22, i * 0.075, 0, 0.46, 0.068, 0.085, 0.015)
      for (const x of [0.09, 0.35]) box(body, white, x, 0, 0, 0.031, 0.24, 0.097)
      break
    case 5: // Nina's kelp sling
      curve(
        body,
        '#9ddd46',
        [
          [0, 0, 0],
          [0.18, -0.042, 0],
          [0.44, 0, 0],
        ],
        0.025,
      )
      for (let i = 1; i <= 5; i++)
        ball(
          body,
          i % 2 ? '#99ed68' : '#3cc589',
          i * 0.071,
          i % 2 ? 0.04 : -0.105,
          0,
          0.041,
          0.117,
          0.023,
        ).rotation.z = -0.55
      break
    case 6: // Gil's briefcase
      bar(gold, 0.026)
      box(body, '#8e4225', 0.22, -0.149, 0, 0.44, 0.26, 0.12, 0.036)
      box(body, '#bd6637', 0.22, -0.09, 0.045, 0.44, 0.134, 0.07, 0.024)
      for (const x of [0.09, 0.35]) box(body, gold, x, -0.149, 0.082, 0.061, 0.064, 0.023)
      break
    case 7: // Pearl's pulse monitor
      bar(white, 0.026)
      box(body, white, 0.22, 0, 0, 0.33, 0.25, 0.09, 0.036)
      part.position.set(0.22, 0, 0.056)
      for (const s of [-1, 1])
        ball(part, red, 0.045 * s, 0, 0, 0.055, 0.095, 0.032).rotation.z = -s * 0.61
      break
    case 8: // Finn's hose and brass couplings
      bar(red, 0.052)
      for (const x of [0.07, 0.37]) band(x, gold, 0.073)
      for (const x of [0.15, 0.22, 0.29]) band(x, white, 0.054)
      break
    case 9: // Marina's relay baton
      bar('#f844a4', 0.047)
      for (const x of [0.05, 0.39]) band(x, gold, 0.056)
      for (const x of [0.16, 0.22, 0.28]) band(x, white, 0.048)
      break
    case 10: // Ray's toothed winch
      bar(steel, 0.026)
      part.position.x = 0.22
      ring(part, gold, 0, 0, 0, 0.09, 0.048)
      for (let i = 0; i < 4; i++)
        box(part, gold, 0, 0, 0, 0.32, 0.049, 0.05).rotation.z = (i * Math.PI) / 4
      ball(part, ink, 0, 0, 0.04, 0.055)
      break
    case 11: // Coral's pendulum
      bar('#be7843', 0.023)
      part.position.x = 0.22
      rod(part, gold, [0, 0, 0], [0, -0.23, 0], 0.012)
      ball(part, gold, 0, -0.23, 0, 0.082)
      break
  }
  bake(body)
  if (part.children.length) {
    bake(part)
  }
  body.add(part)
  return { body, part }
}

// Duplicate catches need independent transforms but can share the baked meshes.
const templates = new Map<number, ReturnType<typeof build>>()
function copyGear(id: number) {
  let template = templates.get(id)
  if (!template) {
    template = build(id)
    templates.set(id, template)
  }
  const body = template.body.clone()
  const part = body.children[template.body.children.indexOf(template.part)]
  return { body, part }
}
export function rescueGear(scene: T.Object3D) {
  const root = group(scene)
  const tools = new Map<number, ReturnType<typeof copyGear>>()
  function equip(
    id: number,
    drive: number,
    progress: number,
    gap: number,
    angle: number,
    scale = 1,
    side = 1,
  ) {
    let tool = tools.get(id)
    if (!tool) {
      tool = copyGear(id)
      tools.set(id, tool)
    }
    const { body, part } = tool
    if (body.parent !== root) {
      root.clear()
      root.add(body)
    }
    if (id === 2) part.rotation.z = progress * Math.PI * 4
    if (id === 3) part.scale.setScalar(0.58 + drive * 0.54)
    if (id === 7) part.scale.setScalar(0.65 + drive * 0.65)
    if (id === 10) part.rotation.z = (-drive * Math.PI) / 2
    if (id === 11) part.rotation.z = (drive - 0.5) * 1.8
    root.rotation.z = angle
    root.scale.set((side * scale * gap) / width, scale, scale)
    return v(side * scale * gap, 0, 0).applyQuaternion(root.quaternion)
  }
  function place(game: Game) {
    return equip(
      game.helperId,
      game.aidDrive,
      game.rescue,
      game.aidGap,
      game.aidLift * 1.35 - 0.12 * game.aidDrive,
    )
  }
  return { root, place, equip }
}
