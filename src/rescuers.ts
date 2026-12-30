import { rescueGear } from './gear'
import { motion } from './simulation'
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
  const gear = people.map(() => rescueGear(root))
  // Each WASM call reuses its output. Retain one pose per crew member.
  const strokes = people.map(() => ({ ...motion.tow(0, 0, 0, 0) }))
  function tow(crew: Catch[], elapsed: number, age: number, formation: number) {
    const support = 1 - formation
    crew.forEach(({ id }, i) => {
      const p = Object.assign(strokes[i], motion.tow(id, i, elapsed, age))
      if (i >= rescueCrewSize) return
      fish.position.y += support * p.buoyancy
      fish.position.x -= support * p.haul * 0.095
      fish.rotation.z += support * p.tilt * p.haul * 0.4
    })
  }
  const snare = net(root)
  // Cutter on the right, two lifters on the left and below, then the four corners.
  const stations = [0, 3, 5, 1, 2, 6, 4]
  const cords = Array.from({ length: rescueCrewSize }, () =>
    rod(root, flat('#ffdf84'), [0, 0, 0], [0, 1, 0], 0.014),
  )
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
    const lift = fade(age, 0.08, 0.72)
    const close = fade(elapsed, finale.rescueCut - 0.18, finale.rescueCut)
    const size = fish.scale.x
    for (const { blade, side } of blades) blade.rotation.z = side * (0.6 - 0.54 * close)
    people.forEach((person, i) => {
      gear[i].root.visible = person.root.visible = i < crew.length
      if (!person.root.visible) return
      const extra = i >= rescueCrewSize
      const cutter = i === 0
      const station = stations[i]
      const angle = (tau * (station + 0.25)) / finale.catchNumber
      const left = i === 1 || (extra && cos(angle) < 0)
      const side = left ? -1 : 1
      const angleToNet = Math.atan2(sin(angle) * side, cos(angle) * side)
      const stroke = strokes[i]
      const { arrive, drive, progress, haul, gap, tilt } = stroke
      const body = person.root
      person.pose(crew[i].id, t + i + drive * 0.19, 0.46 + 0.32 * drive)
      body.scale.setScalar(size * 0.98)
      body.rotation.set(
        0,
        -side * 0.21,
        (cutter ? 0.69 : left ? -0.55 : -0.82) + 0.11 * sin(t * 5 + i) + side * tilt * haul,
      )
      // First brace the shears against the line, then tow from three points.
      const mooring = fish.position
        .clone()
        .add(
          cutter
            ? v(size * 0.8, -size * 0.12, size * 0.32)
            : left
              ? v(-size * 0.82, 0, size * 0.25)
              : v(-size * 0.32, -size * 0.8, size * 0.48),
        )
      const target = cutter
        ? point
            .clone()
            .add(v(0.3, 0, 0))
            .lerp(mooring.clone().add(v(size * 0.46, 0, 0)), lift)
        : mooring.clone().add(left ? v(-size * 0.39, 0, 0) : v(-size * 0.41, -size * 0.33, 0))
      const formation = extra ? arrive : together ? gather : 0
      if (formation) {
        body.scale.lerp(v(0.52, 0.52, 0.52), formation)
        body.rotation.z += (angleToNet * (1 - rise) - body.rotation.z) * formation
      }
      const tool = gear[i]
      const direction = left ? 1 : -1
      const span = tool.equip(
        crew[i].id,
        drive,
        progress,
        gap,
        (1 - formation) * (tilt + stroke.lift) + formation * angleToNet,
        body.scale.x * 1.65,
        direction,
      )
      body.position.set(0, 0, 0)
      const hand = person.reach(left ? 1 : -1, 1)
      body.position
        .set(side * (cutter ? 4.7 : left ? 4.3 : 0.6), i === 2 ? -4 : 2.55, 0.48)
        .lerp(target.sub(span).sub(hand), arrive)
      if (together) {
        const pull = fade(age, 2.1, finale.defeat)
        const x = (2.35 + pull * (0.23 + haul * 0.28)) * cos(angle)
        const y = -0.36 + (1.8 + pull * (0.14 + haul * 0.21)) * sin(angle)
        const grip = v(x, y + 0.046 * sin(t * 4 + i), -1.54)
        grip.lerp(v(x * 0.74, 7.6 + sin(angle), 0), rise)
        if (extra) body.position.set(side * 5.2, sin(angle) * 4.8, -1.8)
        body.position.lerp(grip.sub(hand), formation)
      }
      tool.root.position.copy(body.position).add(hand)
      const tip = tool.root.position.clone().add(span)
      if (!extra) {
        const cord = cords[i]
        cord.visible = arrive > 0.95 && formation < 0.24 && (!cutter || age > 0.26)
        if (cord.visible) {
          cord.position.copy(tip).lerp(mooring, 0.5)
          cord.scale.y = tip.distanceTo(mooring)
          cord.quaternion.setFromUnitVectors(v(0, 1, 0), mooring.sub(tip).normalize())
        }
      }
      if (together) hands[station] = tip
      if (cutter) {
        shears.position.copy(tip)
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
    for (const tool of gear) tool.root.visible = false
    for (const cord of cords) cord.visible = false
    const together = crew.length === finale.catchNumber
    people.forEach((person, i) => {
      person.root.visible = i < crew.length
      if (!person.root.visible) return
      const frame = motion.crew(i, t, age, Number(together))
      person.root.scale.setScalar(0.49)
      person.root.position.set(frame.x, frame.y, frame.z)
      person.root.rotation.set(0, frame.yaw, frame.roll)
      person.pose(crew[i].id, frame.phase, 0)
    })
  }
  return { root, people, tow, dive, surface }
}
