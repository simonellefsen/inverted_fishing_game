import * as T from 'three'
import { fade } from './atmosphere'
import { ball, box, curve, flat, group, mesh, PI, ring, rod, sin, tint, v, type Point } from './shape'

const orange = '#ff7a19',
  red = '#e74714',
  ivory = '#fff3c4',
  ink = '#20192a',
  teal = '#146457'
const brass = new T.MeshStandardMaterial({ color: '#ffba38', metalness: 0.36, roughness: 0.32 })
const steel = new T.MeshStandardMaterial({ color: '#bdced1', metalness: 0.42, roughness: 0.23 })

// The fish faces local +X. The taper leaves a big, round face and a narrow tail.
function body(parent: T.Object3D) {
  const geo = new T.SphereGeometry(1, 72, 56)
  const pos = geo.getAttribute('position')
  const warm = new T.Color('#ff9a19'),
    deep = new T.Color('#ef4612'),
    belly = new T.Color('#ffdf84')
  tint(geo, (x, y) =>
    warm
      .clone()
      .lerp(deep, Math.min(1, Math.max(0, y + 0.14 - x * 0.14)))
      .lerp(belly, Math.min(1, Math.max(0, (-y - 0.15) * 7))),
  )
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      taper = 1 + 0.205 * x
    pos.setXYZ(i, x * 1.14, pos.getY(i) * 0.905 * taper, pos.getZ(i) * 0.86 * taper)
  }
  geo.computeVertexNormals()
  mesh(parent, geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 }))
  for (const s of [-1, 1]) {
    for (const [x, y, z, r] of [
      [-0.31, 0.32, 0.71, 0.12],
      [-0.12, 0.47, 0.72, 0.074],
      [-0.5, 0.48, 0.54, 0.11],
      [-0.26, 0.59, 0.56, 0.052],
      [0.01, 0.57, 0.67, 0.046],
    ]) {
      ball(parent, '#ce3912', x, y, s * z, r, r * 0.86, 0.037).rotation.x = -s * y
    }
    const cheek = ball(parent, '#ff5426', 0.52, 0.005, 0.802 * s, 0.21, 0.103, 0.036)
    cheek.rotation.y = 0.27 * s
    for (let j = 0; j < 3; j++)
      ball(parent, '#ffbb43', 0.44 + 0.08 * j, 0.023 - 0.043 * (j % 2), (0.85 - 0.022 * j) * s, 0.022)
    // Swept gill.
    curve(
      parent,
      '#cd400d',
      [
        [0.18, 0.18, s * 0.864],
        [0.09, 0.038, s * 0.874],
        [0.11, -0.085, s * 0.865],
        [0.195, -0.17, s * 0.861],
      ],
      0.016,
    )
  }
}

function grin(parent: T.Object3D) {
  const smile = group(parent)
  function point(t: number, bottom: number, off = 0): Point {
    const z = 0.715 * t
    const y = -0.12 + 0.114 * t * t - bottom * (0.325 * (1 - t * t))
    const x = 1.14 * Math.sqrt(1 - (z / 0.985) ** 2 - (y / 1.055) ** 2) + 0.052 + off
    return [x, y, z]
  }
  const geo = new T.PlaneGeometry(1, 1, 44, 12)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...point(pos.getX(i) * 2, 0.5 - pos.getY(i)))
  geo.computeVertexNormals()
  mesh(smile, geo, new T.MeshStandardMaterial({ color: '#481127', side: T.DoubleSide }))
  for (const bottom of [0, 1]) {
    const pts = Array.from({ length: 39 }, (_, i) => point(i / 19 - 1, bottom))
    curve(smile, bottom ? '#ff8b23' : '#f96611', pts, bottom ? 0.057 : 0.047, 48)
  }
  const enamel = new T.MeshStandardMaterial({ color: ivory, emissive: '#ffbc79', emissiveIntensity: 0 })
  const lower = group(smile)
  for (let i = -5; i <= 5; i++) {
    const t = i * 0.162
    const a = point(t, 0, 0.012),
      b = point(t, 0.45, 0.022)
    rod(smile, enamel, a, b, 0.073, 0.012, 6)
    if (i < 4 && i > -5)
      rod(lower, enamel, point(t + 0.08, 1, 0.025), point(t + 0.08, 0.6, 0.03), 0.06, 0.002, 6)
  }
  return (level: number, scared: boolean) => {
    smile.visible = !scared
    const grown = fade(level, 3, 5.5)
    lower.visible = grown > 0
    lower.position.y = -0.088 * (1 - grown)
    lower.position.x = -0.17 * (1 - grown)
    enamel.emissiveIntensity = 0.33 * grown
  }
}

export function hat(parent: T.Object3D) {
  const h = group(parent, 0.0, 0.912, 0)
  h.scale.set(1.05, 1.26, 1.04)
  h.rotation.z = 0.12
  const crown = '#ffbe24',
    rim = '#ffd344'
  const profile = [
    [0, 0.37],
    [0.35, 0.37],
    [0.465, 0.352],
    [0.51, 0.316],
    [0.568, 0.07],
    [0.72, -0.03],
    [0.74, -0.067],
    [0.726, -0.1],
    [0.67, -0.1],
    [0.5, -0.05],
    [0, 0],
  ]
  mesh(
    h,
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      64,
    ),
    crown,
  )
  ring(h, rim, 0, -0.077, 0, 0.728, 0.023).rotation.x = PI / 2
  rod(h, '#663928', [0, 0.045, 0], [0, 0.149, 0], 0.594, 0.557, 48)
  for (const y of [0.054, 0.139]) ring(h, '#994320', 0, y, 0, 0.603 - 0.31 * y, 0.01).rotation.x = PI / 2
  for (const x of [-0.15, 0.06]) {
    const z = Math.sqrt(0.531 ** 2 - x * x)
    ring(h, brass, x, 0.235, z, 0.034, 0.01).rotation.y = x * 2
    ball(h, '#67352b', x, 0.235, z, 0.029, 0.029, 0.013)
  }
  // An old hand-tied fly tucked into the band.
  curve(
    h,
    steel,
    [
      [0.31, 0.24, 0.446],
      [0.37, 0.11, 0.467],
      [0.38, 0.034, 0.497],
      [0.432, 0.027, 0.461],
      [0.448, 0.095, 0.412],
    ],
    0.012,
  )
  for (let j = 0; j < 3; j++)
    ball(
      h,
      j === 1 ? '#fff5ba' : '#f03822',
      0.31 - j * 0.04,
      0.29,
      0.45,
      0.045,
      0.134,
      0.03,
    ).rotation.z = 0.28 + j * 0.36
  return h
}

function tackle(parent: T.Object3D) {
  const pivot = group(parent)
  const dark = '#35242b'
  rod(pivot, dark, [-0.48, 0, 0], [0.5, 0, 0], 0.06, 0.044)
  rod(pivot, '#ad5526', [-0.445, 0, 0], [0.36, 0, 0], 0.062, 0.056)
  for (let i = 0; i < 13; i++)
    rod(pivot, '#653323', [-0.42 + i * 0.06, 0, 0], [-0.414 + i * 0.06, 0, 0], 0.062)
  for (const i of [-0.45, -0.04, 0.21, 0.39])
    rod(pivot, brass, [i - 0.024, 0, 0], [i + 0.024, 0, 0], 0.072)
  const reel = group(pivot, 0.075, -0.13, 0.052)
  box(reel, dark, 0, 0.08, 0, 0.062, 0.12, 0.064)
  rod(reel, dark, [0, 0, -0.09], [0, 0, 0.096], 0.149, 0.149, 32)
  rod(reel, brass, [0, 0, 0.096], [0, 0, 0.122], 0.131, 0.131, 32)
  ring(reel, dark, 0, 0, 0.127, 0.1, 0.011)
  const crank = group(reel, 0, 0, 0.129)
  rod(crank, steel, [0, 0, 0], [0.106, 0, 0.026], 0.023)
  rod(crank, dark, [0.106, 0, 0.026], [0.106, 0, 0.119], 0.032)
  ball(crank, brass, 0, 0, 0, 0.033)
  const length = 3.63
  const pos = (n: number): Point => [0.41 + n * length, -0.42 * n ** 3, 0]
  for (let i = 0; i < 16; i++) {
    const t = i / 16,
      r = 0.041 - 0.029 * t
    rod(pivot, i % 4 === 0 ? '#69311e' : '#d88032', pos(t), pos(t + 0.064), r, r - 0.0018)
  }
  const guides: Point[] = []
  for (const t of [0, 0.28, 0.54, 0.76, 0.93, 1]) {
    const [x, y] = pos(t),
      r = 0.052 - t * 0.03
    rod(pivot, dark, [x - 0.057, y, 0], [x + 0.013, y, 0], r)
    rod(pivot, brass, [x - 0.058, y, 0], [x - 0.04, y, 0], r + 0.003)
    ring(pivot, dark, x, y - r * 1.56, 0, r * 0.79, 0.01).rotation.y = PI / 2
    guides.push([x, y - r * 1.56, 0])
  }
  curve(pivot, '#fef5cc', [[0.09, -0.18, 0], ...guides], 0.005)
  const tip = group(pivot, ...guides.at(-1)!)
  return { pivot, tip, crank }
}

export function angler(scene: T.Scene) {
  const rig = group(scene)
  const fish = group(rig)
  const torso = group(fish)
  body(torso)
  const teeth = grin(torso)
  const cap = hat(torso)
  const gasp = group(torso, 1.065, -0.23, 0)
  ball(gasp, '#f97919', 0, 0, 0, 0.135, 0.286, 0.485)
  ball(gasp, flat('#25061a'), 0.048, 0, 0, 0.108, 0.242, 0.434)
  ball(gasp, '#ff4445', 0.103, -0.124, 0, 0.048, 0.086, 0.26)
  const tail = group(torso, -0.88, 0, 0)
  for (const s of [-1, 1]) {
    const fin = group(tail, -0.12, 0.04, 0)
    fin.rotation.z = s * 0.48
    ball(fin, red, -0.4, 0, 0, 0.62, 0.244, 0.124)
    for (let i = -1; i < 2; i++)
      ball(fin, orange, -0.51, i * 0.098, 0.116, 0.34, 0.026, 0.015).rotation.z = -i * 0.1
  }
  for (let i = 0; i < 4; i++) {
    ball(torso, red, -0.45 - i * 0.13, 0.67 - i * 0.085, 0, 0.164, 0.32 - i * 0.036, 0.079).rotation.z =
      0.66
  }
  const eyes: { eye: T.Group; iris: T.Mesh }[] = []
  const sclera = new T.MeshStandardMaterial({ color: '#fffbea' })
  const glints = flat('#fffff5'),
    pupil = flat('#ff7326')
  const sockets: { socket: T.Group; stare: T.Group }[] = []
  const black = new T.Color('#100919')
  for (const s of [-1, 1]) {
    const eye = group(torso, 0.68, 0.362, s * 0.602)
    eye.rotation.y = -s * 0.85
    ball(eye, red, -0.063, 0.008, 0, 0.278, 0.365, 0.36)
    ball(eye, sclera, 0, 0, 0, 0.275, 0.329, 0.32)
    const iris = ball(eye, ink, 0.211, -0.028, -s * 0.086, 0.094, 0.207, 0.185)
    eyes.push({ eye, iris })
    const socket = group(eye, 0, 0, 0)
    ball(socket, glints, 0.302, 0.058, -s * 0.074, 0.048)
    ball(socket, glints, 0.295, -0.108, -s * 0.009, 0.019)
    const stare = group(eye, 0.312, -0.024, -s * 0.078)
    ball(stare, pupil, 0, 0, 0, 0.026, 0.103, 0.071)
    ball(stare, flat('#ffef8a'), 0.023, 0, 0, 0.013, 0.055, 0.029)
    sockets.push({ socket, stare })
    curve(
      eye,
      '#8e300f',
      [
        [0.083, 0.326, s * 0.148],
        [0.106, 0.371, 0],
        [0.139, 0.34, -s * 0.119],
      ],
      0.036,
    )
  }
  // Padded waistcoat with brass snaps and the fish's split lower fins.
  ball(torso, teal, -0.165, -0.475, 0, 0.946, 0.545, 0.849)
  for (const s of [-1, 1]) {
    const side = group(torso, 0, 0, 0)
    side.scale.z = s
    const strap = group(side, -0.198, -0.34, 0.784)
    strap.rotation.z = 0.24
    box(strap, '#267d68', 0, 0, 0, 0.51, 0.55, 0.144, 0.069)
    box(strap, '#17493f', -0.01, -0.1, 0.084, 0.385, 0.235, 0.09, 0.04)
    box(strap, '#61a06b', -0.01, -0.038, 0.145, 0.388, 0.096, 0.065, 0.028)
    ball(strap, brass, 0, -0.059, 0.182, 0.032)
    curve(
      side,
      '#73ada0',
      [
        [-0.71, 0.16, 0.51],
        [-0.55, 0.139, 0.715],
        [-0.31, 0.058, 0.826],
        [-0.117, -0.049, 0.864],
      ],
      0.078,
    )
    curve(
      side,
      '#ffb032',
      [
        [-0.72, 0.21, 0.53],
        [-0.54, 0.2, 0.737],
        [-0.33, 0.115, 0.85],
        [-0.095, 0.01, 0.895],
      ],
      0.021,
    )
    ball(side, '#f66b12', 0.727, -0.954, 0.36, 0.19, 0.32, 0.188).rotation.z = -0.49
    ball(side, red, 0.928, -1.249, 0.36, 0.322, 0.127, 0.204).rotation.z = 0.14
    for (let i = 0; i < 3; i++)
      ball(side, orange, 0.995, -1.23, 0.26 + i * 0.102, 0.295, 0.111, 0.077).rotation.z = 0.2
  }
  const { pivot, tip, crank } = tackle(rig)
  const arms = [-1, 1].map((s) => {
    const fin = group(rig)
    ball(fin, red, 0, 0, 0, 0.188, 0.54, 0.145)
    for (let i = -1; i <= 1; i++)
      ball(fin, orange, 0.098 * i, 0.096, 0.068, 0.074, 0.435, 0.081).rotation.z = i * 0.116
    return { fin, s }
  })
  function update(
    time: number,
    angle: number,
    joy: number,
    reeling: boolean,
    level: number,
    panic = 0,
    drop = 0,
  ) {
    const gaze = fade(level, 2.4, 5.2) * (1 - panic)
    gasp.visible = panic > 0.3
    gasp.scale.y = 1 + 0.12 * sin(time * 15)
    teeth(level, gasp.visible)
    sclera.emissive.set('#ffeabf')
    sclera.emissiveIntensity = panic * 0.86
    sclera.color.set('#fffbea').lerp(black, gaze)
    for (const { socket, stare } of sockets) {
      socket.scale.setScalar(1 - gaze)
      stare.scale.setScalar(gaze * (1 + 0.064 * sin(time * 2.7)))
    }
    const bounce = sin(time * 13) * joy
    torso.position.y = 0.024 * sin(time * 2.7) + bounce * 0.058
    torso.rotation.z = 0.012 * sin(2 * time) + joy * 0.125 + bounce * 0.035
    tail.rotation.y = 0.4 * sin(time * (3 + joy * 9)) + panic * 0.54 * sin(time * 18)
    tail.rotation.z = panic * 0.36 * sin(time * 15)
    cap.rotation.z = 0.115 + 0.03 * sin(time * 2.7) + 0.09 * bounce
    const blink = Math.min(1, Math.abs(((time + 1) % 4.8) - 0.16) * 9)
    for (const { eye, iris } of eyes) {
      eye.scale.y = panic > 0 ? 1 + panic * 0.12 : Math.max(0.08, blink - joy * 0.28) * (1 - gaze) + gaze
      iris.scale.set(0.094, 0.207 - panic * 0.124, 0.185 - panic * 0.117)
      iris.position.x = 0.211 + panic * 0.014
    }
    pivot.visible = drop < 1
    pivot.position.set(
      -0.754 + drop * 1.6,
      1.264 + torso.position.y + joy * 0.16 - 2.65 * drop * drop,
      0.946 - drop * 2,
    )
    pivot.rotation.set(0, 0.73, angle + 0.012 * sin(time * 2.4) - drop * 1.49, 'YXZ')
    if (reeling) crank.rotation.z = time * 19
    arms.forEach(({ fin, s }) => {
      const a = torso.localToWorld(v(-0.035, -0.44, 0.785 * s))
      const b = pivot.localToWorld(v(s > 0 ? -0.237 : 0.312, 0, s * 0.035))
      if (drop > 0) {
        const flail = time * (panic < 0.9 ? 2.9 : 12) + s * 1.65
        b.lerp(
          torso.localToWorld(v(-0.32 + 0.46 * sin(flail), -0.24 + 0.69 * sin(flail + 1.6), 1.42 * s)),
          Math.min(1, drop * 4),
        )
      }
      fin.position.copy(a).lerp(b, 0.5)
      fin.scale.set(fish.scale.x, a.distanceTo(b) * 1.03, fish.scale.x)
      fin.quaternion.setFromUnitVectors(v(0, 1, 0), b.sub(a).normalize())
    })
    return tip.getWorldPosition(v())
  }
  const mouth = () => torso.localToWorld(v(1.124, -0.267, 0.362))
  return { rig, fish, cap, mouth, update }
}
