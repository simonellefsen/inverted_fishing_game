import * as T from 'three'
import { ball, box, curve, flat, group, PI, rod, ring, sin, cos, v } from './shape'
import { swimmers } from './game'

export function swimmer(parent: T.Object3D) {
  const root = group(parent),
    head = group(root, 0, 0.49, 0)
  const skin = new T.MeshStandardMaterial(),
    hair = skin.clone(),
    shirt = skin.clone()
  const shorts = '#172b44'
  ball(root, shirt, 0, 0.038, 0, 0.236, 0.368, 0.147)
  rod(root, skin, [0, 0.262, 0], [0, 0.352, 0], 0.089)
  ball(head, skin, 0, 0, 0, 0.261, 0.29, 0.238)
  ball(head, hair, 0, 0.136, -0.061, 0.274, 0.208, 0.238)
  for (let i = 0; i < 6; i++) {
    ball(
      head,
      hair,
      (i - 2.5) * 0.084,
      0.204 + 0.035 * sin(i * 0.88),
      0.096,
      0.074,
      0.102,
      0.107,
    ).rotation.z = -0.43
  }
  const bun = ball(head, hair, 0, 0.267, -0.166, 0.152)
  const moustache = ball(head, hair, 0, -0.076, 0.233, 0.123, 0.03, 0.021)
  ball(head, skin, 0, -0.032, 0.237, 0.044, 0.042, 0.034)
  const mouth = ball(head, '#3e1121', 0, -0.139, 0.201, 0.068, 0.074, 0.032)
  const arms: { arm: T.Group; elbow: T.Group; s: number }[] = []
  const legs: { thigh: T.Group; knee: T.Group; s: number }[] = []
  for (const s of [-1, 1]) {
    ball(head, skin, s * 0.252, -0.015, 0, 0.047, 0.069, 0.037)
    ball(head, '#ffffef', s * 0.101, 0.039, 0.208, 0.086, 0.099, 0.048)
    ball(head, '#160d1c', s * 0.089, 0.057, 0.255, 0.033, 0.047, 0.016)
    ball(head, flat('#ffffff'), s * 0.091, 0.076, 0.27, 0.008)
    curve(
      head,
      hair,
      [
        [s * 0.029, 0.18, 0.18],
        [s * 0.078, 0.164, 0.195],
        [s * 0.165, 0.119, 0.172],
      ],
      0.017,
    )
    const arm = group(root, s * 0.182, 0.21, 0)
    const elbow = group(arm, 0, -0.306, 0)
    rod(arm, skin, [0, 0, 0], [0, -0.306, 0], 0.078, 0.06)
    rod(arm, shirt, [0, 0.012, 0], [0, -0.165, 0], 0.099, 0.098)
    ball(arm, shirt, 0, 0, 0, 0.099)
    ball(elbow, skin, 0, 0, 0, 0.061)
    rod(elbow, skin, [0, 0, 0], [0, -0.254, 0], 0.064, 0.041)
    ball(elbow, skin, 0, -0.287, 0, 0.067, 0.083, 0.045)
    for (let i = -1; i < 2; i++)
      ball(elbow, skin, i * 0.043, -0.351, 0, 0.018, 0.062, 0.015).rotation.z = i * 0.22
    ball(elbow, skin, s * 0.059, -0.293, 0.014, 0.028, 0.052, 0.025).rotation.z = s * 0.62
    arms.push({ arm, elbow, s })
    const thigh = group(root, s * 0.104, -0.185, 0)
    const knee = group(thigh, 0, -0.389, 0)
    rod(thigh, skin, [0, 0, 0], [0, -0.387, 0], 0.095, 0.069)
    rod(thigh, shorts, [0, 0, 0], [0, -0.255, 0], 0.103, 0.116)
    ball(knee, skin, 0, 0, 0, 0.076)
    rod(knee, skin, [0, 0, 0], [0, -0.359, 0], 0.069, 0.044)
    ball(knee, skin, 0, -0.369, 0.065, 0.065, 0.053, 0.133)
    legs.push({ thigh, knee, s })
  }
  const vest = box(root, shorts, 0, -0.208, 0, 0.395, 0.13, 0.255, 0.057)
  vest.rotation.y = 0.02
  function pose(id: number, t: number, panic: number, dangling = false, still = 0) {
    const person = swimmers[id]
    skin.color.set(person.skin)
    shirt.color.set(person.shirt)
    hair.color.set(person.hair)
    bun.visible = id % 2 === 1
    moustache.visible = id === 2 || id === 4
    mouth.scale.y = 0.051 + panic * (0.021 + 0.021 * sin(t * 13))
    head.rotation.z = sin(t * 4.8) * 0.104
    head.rotation.x = -panic * 0.25
    head.rotation.y = 0.16 * sin(t * 3.1)
    head.rotation.z *= 1 - still
    head.rotation.x *= 1 - still
    head.rotation.y *= 1 - still
    for (const { arm, elbow, s } of arms) {
      arm.rotation.z = s * ((dangling ? 1.26 : 1.88) + 0.64 * sin(t * 6.92 + s * 1.6) + 0.27 * panic)
      arm.rotation.x = 0.43 * sin(t * 8 + s)
      elbow.rotation.z = s * (0.76 + 0.38 * sin(t * 7.45 + s))
      elbow.rotation.x = 0.25 + 0.42 * sin(t * 4 + s)
      arm.rotation.z = arm.rotation.z * (1 - still) + s * 0.27 * still
      arm.rotation.x *= 1 - still
      elbow.rotation.z *= 1 - still
      elbow.rotation.x *= 1 - still
    }
    for (const { thigh, knee, s } of legs) {
      thigh.rotation.x = -0.19 + s * 0.6 * sin(t * 7.85)
      thigh.rotation.z = s * (0.25 + 0.21 * panic + 0.17 * cos(t * 6.81 + s))
      knee.rotation.x = 0.49 + 0.46 * cos(t * 7.85 + s)
      knee.rotation.z = s * 0.2
      thigh.rotation.x *= 1 - still
      thigh.rotation.z = thigh.rotation.z * (1 - still) + s * 0.09 * still
      knee.rotation.x *= 1 - still
      knee.rotation.z *= 1 - still
    }
  }
  // Blend a waving arm into a reaching pose. Return its palm in world
  // coordinates so the other swimmer can keep hold during the struggle.
  function reach(side: -1 | 1, amount: number) {
    const { arm, elbow } = arms[side === 1 ? 1 : 0]
    arm.rotation.z += (side * 1.63 - arm.rotation.z) * amount
    arm.rotation.x *= 1 - amount
    elbow.rotation.z += (side * 0.21 - elbow.rotation.z) * amount
    elbow.rotation.x *= 1 - amount
    return elbow.localToWorld(v(0, -0.305, 0))
  }
  // Solve the right elbow from the shoulder and the lure, keeping both
  // bones at their modelled lengths as the left hand is pulled sideways.
  function gripHook(point: T.Vector3) {
    const { arm, elbow } = arms[1]
    const goal = root.worldToLocal(point.clone()).sub(arm.position)
    const length = T.MathUtils.clamp(goal.length(), 0.05, 0.61)
    const aim = goal.normalize()
    const along = (0.306 ** 2 - 0.305 ** 2 + length ** 2) / (2 * length)
    const bend = v(aim.y, -aim.x, 0).normalize()
    const joint = aim
      .clone()
      .multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, 0.306 ** 2 - along ** 2)))
    const down = v(0, -1, 0)
    arm.quaternion.setFromUnitVectors(down, joint.clone().normalize())
    const forearm = aim
      .multiplyScalar(length)
      .sub(joint)
      .applyQuaternion(arm.quaternion.clone().invert())
    elbow.quaternion.setFromUnitVectors(down, forearm.normalize())
  }
  return { root, pose, head, reach, gripHook, arms, legs }
}

export function lure(parent: T.Object3D) {
  const root = group(parent)
  const steel = new T.MeshStandardMaterial({ color: '#b0bfce', roughness: 0.19, metalness: 0.31 })
  const point = '#172239',
    blood = '#db1534'
  ring(root, steel, 0, 0, 0, 0.059, 0.022)
  rod(root, steel, [0, -0.062, 0], [0, -0.65, 0], 0.029)
  ball(root, blood, 0, -0.22, 0, 0.161, 0.207, 0.155)
  for (let i = 0; i < 3; i++) {
    const barb = group(root)
    barb.rotation.y = (i * 2 * PI) / 3
    curve(
      barb,
      steel,
      [
        [0, -0.58, 0],
        [0.041, -0.782, 0],
        [0.19, -0.893, 0],
        [0.343, -0.841, 0],
        [0.389, -0.685, 0],
      ],
      0.033,
    )
    rod(barb, point, [0.389, -0.71, 0], [0.321, -0.416, 0], 0.048, 0.001)
    rod(barb, steel, [0.36, -0.557, 0], [0.269, -0.659, 0], 0.026, 0.001)
    rod(barb, blood, [0, -0.337, 0], [0.073, -0.547, 0], 0.041, 0.014)
  }
  for (const s of [-1, 1]) {
    ball(root, '#ffb537', 0.041 * s, -0.199, 0.136, 0.07, 0.07, 0.042)
    ball(root, point, 0.04 * s, -0.2, 0.176, 0.025, 0.048, 0.014)
  }
  return root
}
