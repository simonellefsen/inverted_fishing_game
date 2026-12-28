import * as T from 'three'
import { fade } from './atmosphere'
import { finale } from './game'
import { ball, cos, flat, group, mix, random, ring, rod, sin, tau, v } from './shape'

// Seven hand lines draw a luminous net across the jaws. Its knots follow
// the same shrinking radius as the creature until the lines break apart.
export function net(parent: T.Group) {
  const root = group(parent)
  const web = group(root)
  const foam = flat('#acffff')
  const gold = flat('#ffe084')
  const up = v(0, 1, 0)
  function cord(material: T.Material, width: number) {
    const strand = rod(web, material, [0, 0, 0], [0, 1, 0], width, width, 6)
    return (start: T.Vector3, end: T.Vector3, thickness: number) => {
      strand.position.copy(start).lerp(end, 0.5)
      strand.scale.set(thickness, start.distanceTo(end), thickness)
      strand.quaternion.setFromUnitVectors(up, end.clone().sub(start).normalize())
    }
  }
  const ropes = Array.from({ length: finale.catchNumber }, () => ({
    knot: ball(web, gold, 0, 0, 0, 0.074),
    hand: cord(gold, 0.023),
    edge: cord(foam, 0.022),
    cross: cord(foam, 0.012),
  }))
  const wash = group(root, 0, -0.36, -2.14)
  const wave = ring(wash, foam, 0, 0, 0, 1, 0.014)
  const rng = random(497)
  const sparks = Array.from({ length: 66 }, (_, i) => {
    const angle = tau * rng()
    const speed = 0.9 + rng() * 4.8
    const direction = v(cos(angle) * speed, sin(angle) * speed, 1.8 * rng())
    const star = ball(wash, i % 3 ? foam : gold, 0, 0, 0, 0.05)
    star.rotation.z = angle
    return { star, direction }
  })
  function draw(hands: T.Vector3[], age: number) {
    root.visible = age > 1.18 && age < finale.defeat + 1.55
    if (!root.visible) return
    const cast = fade(age, 1.18, 1.93)
    const pull = fade(age, 2.1, finale.defeat)
    const burst = fade(age, finale.defeat - 0.1, finale.defeat + 0.93)
    web.visible = age < finale.defeat + 0.21
    if (web.visible) {
      const thickness = cast * (1 - fade(age, finale.defeat, finale.defeat + 0.21))
      const knots = ropes.map(({ knot }, i) => {
        const angle = (tau * (i + 0.25)) / ropes.length
        const reach = 1 - 0.97 * pull
        knot.scale.setScalar(0.074 * thickness)
        return knot.position
          .copy(hands[i])
          .lerp(v(2.28 * reach * cos(angle), -0.36 + 1.64 * reach * sin(angle), -2.14), cast)
      })
      ropes.forEach(({ hand, edge, cross }, i) => {
        hand(hands[i], knots[i], thickness)
        edge(knots[i], knots[(i + 1) % ropes.length], thickness)
        cross(knots[i], knots[(i + 2) % ropes.length], thickness)
      })
    }
    wash.visible = burst > 0
    if (!wash.visible) return
    wave.scale.setScalar(0.18 + 5.32 * burst)
    wave.visible = burst < 1
    const fadeOut = 1 - fade(age, finale.defeat + 0.39, finale.defeat + 1.55)
    sparks.forEach(({ star, direction }) => {
      star.position.copy(direction).multiplyScalar(burst)
      star.position.y += (1 - fadeOut) * 1.32
      star.scale.set(mix(0.22, 0.045, burst) * fadeOut, 0.036 * fadeOut, 0.03 * fadeOut)
    })
  }
  return { root, draw }
}
