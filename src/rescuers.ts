import * as T from 'three'
import { fade } from './atmosphere'
import { type Catch, finale, rescueCrewSize } from './game'
import { ball, cos, flat, group, ring, rod, sin, v } from './shape'
import { swimmer } from './swimmer'

// Travel with the fish's rig so the same three people break the surface.
export function rescuers(rig: T.Group, fish: T.Group) {
  const root = group(rig)
  const people = Array.from({ length: rescueCrewSize }, () => swimmer(root))
  const shears = group(root)
  const edge = flat('#ebffff')
  const grip = flat('#48ebdc')
  const blades = [-1, 1].map((side) => {
    const blade = group(shears, 0, 0, side * 0.008)
    rod(blade, edge, [0.09, 0, 0], [-0.24, 0, 0], 0.033, 0.006)
    ring(blade, grip, 0.145, side * 0.036, 0, 0.059, 0.018)
    return { blade, side }
  })
  ball(shears, grip, 0, 0, 0.02, 0.037)
  const glow = new T.PointLight('#5cffff', 1.65, 2.8)
  shears.add(glow)

  function dive(crew: Catch[], t: number, elapsed: number, age: number, point: T.Vector3) {
    root.visible = shears.visible = true
    const lift = fade(age, 0.08, 1.14)
    const close = fade(elapsed, finale.rescueCut - 0.18, finale.rescueCut)
    const size = fish.scale.x
    for (const { blade, side } of blades) blade.rotation.z = side * (0.6 - 0.54 * close)
    people.forEach((person, i) => {
      const cutter = i === 0
      const left = i === 1
      const side = left ? -1 : 1
      const start = finale.underwater + 0.16 + 0.17 * i
      const arrive = fade(elapsed, start, finale.rescueCut - (cutter ? 0.33 : 0.06))
      const body = person.root
      person.pose(crew[i].id, t + i, 0.46)
      body.scale.setScalar(size * 0.98)
      body.rotation.set(0, -side * 0.21, (cutter ? 0.69 : left ? -0.55 : -0.82) + 0.11 * sin(t * 5 + i))
      // Keep palms on the line, tail and belly as the fish rolls.
      const target = cutter
        ? point
            .clone()
            .add(v(0.3, 0, 0))
            .lerp(fish.position.clone().add(v(size * 1.35, 0, 0.15)), lift)
        : fish.position
            .clone()
            .add(left ? v(-size, 0.03, size * 0.21) : v(-0.7 * size, -size * 0.89, 0.28))
      body.position.set(0, 0, 0)
      const hand = person.reach(left ? 1 : -1, 1)
      body.position
        .set(side * (cutter ? 4.7 : left ? 4.3 : 0.6), i === 2 ? -4 : 2.55, 0.48)
        .lerp(target.sub(hand), arrive)
      if (cutter) {
        shears.position.copy(body.position).add(hand)
        shears.position.x -= 0.15
        shears.scale.setScalar(1 - fade(age, 0, 0.32))
        shears.visible = age < 0.32
      }
    })
  }
  function surface(crew: Catch[], t: number, age: number) {
    root.visible = true
    shears.visible = false
    people.forEach((person, i) => {
      const phase = i * 1.86
      const rise = fade(age, 0.86 + i * 0.22, 1.59 + i * 0.22)
      person.root.scale.setScalar(0.49)
      person.root.position.set(
        [0.01, 1.52, 2.55][i] + 0.05 * cos(t * 1.6 + phase),
        -0.065 + 0.037 * sin(t * 3 + phase) - 0.58 * (1 - rise),
        [-0.24, 0.1, -1.02][i] + 0.07 * cos(t + phase),
      )
      person.root.rotation.set(0, 0.35 - i * 0.44, 0.16 * sin(t * 2 + phase))
      person.pose(crew[i].id, t * 0.58 + phase, 0)
    })
  }
  return { root, people, dive, surface }
}
