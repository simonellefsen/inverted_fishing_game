import * as T from 'three'
import type { Game } from './game'
import { fade } from './atmosphere'
import {
  bake,
  ball,
  curve,
  flat,
  group,
  mesh,
  PI,
  random,
  ring,
  rod,
  sin,
  cos,
  type Point,
} from './shape'

// Visible against the sky, but also in the mirrored view beneath the water.
function theLanded(scene: T.Scene, x: number, z: number, size: number, start: number) {
  const root = group(scene, x, 0, z)
  const body = group(root)
  const shadow = '#090a18'
  const cord = '#21122a'
  ball(body, shadow, 0, 1.58, 0, 0.142, 0.2, 0.137)
  rod(body, shadow, [0, 1.38, 0], [0, 1.5, 0], 0.068)
  ball(body, shadow, 0, 1.098, 0, 0.226, 0.316, 0.14)
  rod(body, shadow, [0, 0.64, 0], [0, 1.17, 0], 0.158, 0.205)
  rod(body, cord, [0, 1.75, 0], [0, 16, 0], 0.006)
  ball(body, '#fa341b', 0, 2.1, 0, 0.055, 0.092, 0.055)
  for (const s of [-1, 1]) {
    rod(body, shadow, [0.076 * s, 0.75, 0], [0.104 * s, -0.2, 0], 0.094, 0.052)
    curve(
      body,
      shadow,
      [
        [0.085 * s, 1.28, 0],
        [0.224 * s, 1.198, 0],
        [s * 0.276, 0.902, 0.045],
        [0.306 * s, 0.42, 0.074],
      ],
      0.045,
    )
    ball(body, shadow, s * 0.306, 0.418, 0.074, 0.052, 0.095, 0.044)
    ball(body, '#ffeeb3', s * 0.055, 1.59, 0.131, 0.02, 0.026, 0.015)
  }
  bake(body, false)
  root.scale.setScalar(size)
  const ripple = ring(scene, flat('#ff7956'), x, 0.019, z, size * 0.5, 0.014)
  ripple.rotation.x = PI / 2
  ripple.castShadow = false
  return (time: number, level: number) => {
    const risen = fade(level, start, start + 1.1)
    root.visible = ripple.visible = risen > 0
    if (!root.visible) return
    const sway = sin(time * 1.21 + x)
    root.position.y =
      size * (-1.88 + risen * (1.46 + 0.33 * sin(x) + 0.34 * fade(level, 4, 7)) + 0.04 * sway)
    body.rotation.z = 0.046 * sin(x * 3.1) + 0.016 * sway
    body.rotation.y = Math.atan2(-x, 7 - z) + sway * 0.135
    ripple.scale.setScalar(0.91 + 0.14 * sway)
    ripple.visible = root.position.y > -1.6 * size
  }
}

// A curved mouth follows the same ellipsoid as the skull. The second row
// interlocks with the first as the jaw rises through the surface.
function leviathan(scene: T.Scene) {
  const root = group(scene),
    face = group(root)
  const skin = '#110c20',
    dark = '#030310',
    ridge = '#321127',
    bone = '#ffa682'
  ball(face, skin, 0, 0, 0, 3.24, 2.12, 1.67)
  const eyes: T.Group[] = []
  for (const s of [-1, 1]) {
    const x = s * 1.48
    ball(face, dark, x, 0.785, 1.26, 0.795, 0.716, 0.36)
    ball(face, '#ff401e', x, 0.785, 1.345, 0.585, 0.561, 0.328)
    ball(face, '#ffad41', x, 0.785, 1.474, 0.455, 0.444, 0.219)
    const eye = group(root, x, 0.785, 1.566)
    ball(eye, flat(dark), 0, 0, 0, 0.336, 0.397, 0.182)
    ball(eye, flat('#ffeb8c'), 0, 0.012, 0.178, 0.073, 0.086, 0.02)
    eyes.push(eye)
    curve(
      face,
      ridge,
      [
        [s * 0.5, 1.08, 1.5],
        [s * 1.38, 1.5, 1.07],
        [s * 2.08, 1.19, 0.876],
        [s * 2.44, 0.76, 0.98],
      ],
      0.108,
    )
    for (let i = 0; i < 5; i++) {
      const a = i * 0.35
      const fin = ball(
        face,
        skin,
        s * (2.88 + 0.25 * cos(a)),
        1.28 - i * 0.55,
        -0.26,
        1.37 - 0.11 * i,
        0.27,
        0.15,
      )
      fin.rotation.z = s * (0.76 - 0.26 * i)
    }
    curve(
      face,
      skin,
      [
        [s * 2.08, 0.32, 1.01],
        [s * 3.1, 0.19, 0.89],
        [s * 3.66, -0.47, 0.76],
        [s * 3.84, -1.92, 0.17],
        [s * 4.76, -3.3, 1],
      ],
      0.097,
    )
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.399,
      y = 1.89 - 0.082 * x * x
    rod(
      face,
      skin,
      [x, y - 0.45, -0.251],
      [x * 1.14, y + 0.24 + 0.28 * cos(i * 8), -0.62],
      0.268,
      0.012,
      6,
    )
  }
  function lip(t: number, f: number, offset = 0): Point {
    const x = t * 2.41
    const y = 0.43 - (1 - t * t) * (0.68 + 1.42 * f)
    const z = 1.67 * Math.sqrt(1 - (x / 3.24) ** 2 - (y / 2.12) ** 2) + 0.066 + offset
    return [x, y, z]
  }
  const mouth = new T.PlaneGeometry(1, 1, 55, 14)
  const pos = mouth.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...lip(pos.getX(i) * 2, 0.5 - pos.getY(i)))
  mesh(face, mouth, dark)
  for (const row of [0, 1]) {
    curve(
      face,
      ridge,
      Array.from({ length: 37 }, (_, i) => lip(i / 18 - 1, row)),
      0.087,
      48,
    )
    for (let i = -14; i <= 14; i++) {
      const t = (i + row * 0.48) / 15
      const length = (row ? 0.33 : 0.47) + sin(i * 4.6) * 0.124
      rod(
        face,
        bone,
        lip(t, row, 0.032),
        lip(t * 0.96, row ? 1 - length : length, 0.058),
        0.091,
        0.002,
        5,
      )
    }
  }
  const skull = bake(face, false)
  // Use the surface normals to catch a crimson rim, keeping the glowing
  // eye and tooth colors legible in silhouette.
  const normals = skull.geometry.getAttribute('normal')
  const colors = skull.geometry.getAttribute('color')
  for (let i = 0; i < normals.count; i++) {
    const edge = Math.pow(1 - Math.abs(normals.getZ(i)), 2)
    const glow = Math.max(0, normals.getY(i)) * 0.7 + 0.17
    colors.setX(i, colors.getX(i) + 0.29 * edge * glow)
    colors.setZ(i, colors.getZ(i) + 0.033 * edge * glow)
  }
  const fins = [-1, 1].map((s) => {
    const coil = group(root, 3.18 * s, -2.62, -0.69)
    const spine = new T.CatmullRomCurve3([
      new T.Vector3(),
      new T.Vector3(0.73 * s, 2.25, 0),
      new T.Vector3(2.21 * s, 3.74, 0),
      new T.Vector3(2.45 * s, 5.08, -0.28),
      new T.Vector3(1.45 * s, 5.82, -0.6),
    ])
    const part = group(coil)
    const tube = new T.TubeGeometry(spine, 54, 0.391, 10)
    const positions = tube.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      const u = tube.getAttribute('uv').getX(i)
      const point = new T.Vector3().fromBufferAttribute(positions, i).lerp(spine.getPointAt(u), u)
      positions.setXYZ(i, point.x, point.y, point.z)
    }
    mesh(part, tube, skin)
    for (let i = 0; i < 9; i++) {
      const p = spine.getPointAt(i * 0.087 + 0.151)
      ball(part, ridge, p.x, p.y, p.z + 0.36 * (1 - i * 0.1), 0.124 - 0.01 * i)
    }
    bake(part, false)
    return { coil, s }
  })
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.castShadow = false
      obj.receiveShadow = false
    }
  })
  return (time: number, rise: number, approach: number) => {
    root.visible = rise > 0
    if (!root.visible) return root
    root.position.set(
      -0.36,
      -3.6 + 5.88 * rise + 0.1 * sin(time * 0.89) + 0.34 * approach,
      -16 + approach * 7.3,
    )
    root.rotation.z = 0.028 * sin(0.82 * time)
    for (const eye of eyes) eye.position.y = 0.79 + 0.073 * sin(time * 0.94)
    for (const { coil, s } of fins)
      coil.rotation.z = s * (0.14 * sin(time * 1.47 + s) + 0.27 * cos(time * 0.7))
    return root
  }
}

export function hauntLake(scene: T.Scene) {
  const figures = [
    theLanded(scene, 7.44, -15.31, 1.79, 1.69),
    theLanded(scene, -1.58, -5.7, 1.13, 2.58),
    theLanded(scene, 6.81, -6.69, 1.76, 3.19),
    theLanded(scene, 1.64, -7.41, 0.84, 3.84),
    theLanded(scene, 3.45, -2.95, 1.18, 4.32),
    theLanded(scene, 3.62, 0.14, 1.13, 5.13),
  ]
  const monster = leviathan(scene)
  const rng = random(247)
  const points = new T.BufferGeometry()
  const positions = new Float32Array(320 * 3)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = rng() * 24 - 12
    positions[i + 1] = rng() * 11 - 2
    positions[i + 2] = rng() * 15 - 13
  }
  points.setAttribute('position', new T.BufferAttribute(positions, 3))
  const ash = new T.Points(
    points,
    new T.PointsMaterial({ color: '#ffad72', size: 0.034, transparent: true, depthWrite: false }),
  )
  scene.add(ash)
  return (game: Game, ended: boolean) => {
    const { clock: time, level, rise, approach } = game
    const beast = monster(time, rise, approach)
    for (const figure of figures) figure(time, ended ? 0 : level)
    ash.visible = level > 2.51
    if (!ash.visible) return beast
    points.setDrawRange(0, Math.floor(320 * fade(level, 2.51, 7.6)))
    ash.material.opacity = 0.62 + 0.21 * sin(time * 1.73)
    ash.position.set(0.68 * sin(time * 0.75), sin(time * 0.61), 0)
    ash.rotation.z = 0.14 * cos(time * 0.83)
    return beast
  }
}
