import * as T from 'three'
import { fade } from './atmosphere'
import { type Catch, finale, rescueCrewSize } from './game'
import { net } from './net'
import { ball, cos, flat, group, ring, rod, sin, tau, v } from './shape'
import { swimmer } from './swimmer'

// Travel with the fish's rig so the same swimmers break the surface.
export function rescuers(rig: T.Group, fish: T.Group) {
  const root = group(rig)
  const smallSphere = new T.SphereGeometry(1, 14, 10)
  const people = Array.from({ length: finale.catchNumber }, () => {
    const person = swimmer(root)
    // All seven fit in a single shot. Keep the joints, reduce the mesh detail.
    person.root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      if (m.geometry.type === 'SphereGeometry') m.geometry = smallSphere
      m.castShadow = false
    })
    return person
  })
  const snare = net(root)
  // Cutter on the right, two lifters on the left and below, then the four corners.
  const stations = [0, 3, 5, 1, 2, 6, 4]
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
    const together = crew.length === finale.catchNumber
    const gather = fade(age, 0.08, 1.45)
    const rise = fade(age, finale.battle, finale.battle + finale.surface)
    const hands: T.Vector3[] = []
    snare.root.visible = false
    const lift = fade(age, 0.08, 1.14)
    const close = fade(elapsed, finale.rescueCut - 0.18, finale.rescueCut)
    const size = fish.scale.x
    for (const { blade, side } of blades) blade.rotation.z = side * (0.6 - 0.54 * close)
    people.forEach((person, i) => {
      person.root.visible = i < crew.length
      if (!person.root.visible) return
      const extra = i >= rescueCrewSize
      const cutter = i === 0
      const station = stations[i]
      const angle = (tau * (station + 0.25)) / finale.catchNumber
      const left = i === 1 || (extra && cos(angle) < 0)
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
      const formation = extra ? arrive : together ? gather : 0
      if (formation) {
        body.scale.lerp(v(0.52, 0.52, 0.52), formation)
        const turn = Math.atan2(sin(angle) * side, cos(angle) * side)
        body.rotation.z += (turn * (1 - rise) - body.rotation.z) * formation
      }
      body.position.set(0, 0, 0)
      const hand = person.reach(left ? 1 : -1, 1)
      body.position
        .set(side * (cutter ? 4.7 : left ? 4.3 : 0.6), i === 2 ? -4 : 2.55, 0.48)
        .lerp(target.sub(hand), arrive)
      if (together) {
        const pull = fade(age, 2.1, finale.defeat)
        const x = (2.35 + pull * 0.23) * cos(angle)
        const y = -0.36 + (1.8 + pull * 0.14) * sin(angle)
        const grip = v(x, y + 0.046 * sin(t * 4 + i), -1.54)
        grip.lerp(v(x * 0.74, 7.6 + sin(angle), 0), rise)
        if (extra) body.position.set(side * 5.2, sin(angle) * 4.8, -1.8)
        body.position.lerp(grip.sub(hand), formation)
        hands[station] = body.position.clone().add(hand)
      }
      if (cutter) {
        shears.position.copy(body.position).add(hand)
        shears.position.x -= 0.15
        shears.scale.setScalar(1 - fade(age, 0, 0.32))
        shears.visible = age < 0.32
      }
    })
    if (together) snare.draw(hands, age)
  }
  function surface(crew: Catch[], t: number, age: number) {
    root.visible = true
    shears.visible = snare.root.visible = false
    const together = crew.length === finale.catchNumber
    people.forEach((person, i) => {
      person.root.visible = i < crew.length
      if (!person.root.visible) return
      const phase = i * 1.86
      const rise = fade(age, 0.86 + i * 0.22, 1.59 + i * 0.22)
      person.root.scale.setScalar(0.49)
      // A broad arc with the middle swimmer nearest the camera.
      const side = i - 3
      const x = together ? 0.31 + side * 0.73 : [0.01, 1.52, 2.55][i]
      const z = together ? -1.84 - side * side * 0.235 : [-0.24, 0.1, -1.02][i]
      person.root.position.set(
        x + 0.05 * cos(t * 1.6 + phase),
        (together ? -0.02 : -0.065) + 0.037 * sin(t * 3 + phase) - 0.58 * (1 - rise),
        z + 0.07 * cos(t + phase),
      )
      person.root.rotation.set(0, together ? -0.16 * side : 0.35 - i * 0.44, 0.16 * sin(t * 2 + phase))
      person.pose(crew[i].id, t * 0.58 + phase, 0)
    })
  }
  return { root, people, dive, surface }
}
