import * as T from 'three'
import { clouds as cloudTint, fade, horizon, overhead, skyFragment } from './atmosphere'
import { bake, ball, box, curve, group, mesh, PI, random, ring, rod, sin, cos, tau, tint } from './shape'

const rng = random(1295)
const pick = (a: string[]) => a[Math.floor(rng() * a.length)]
const log = ['#b96c37', '#d98946', '#d88541', '#e3994c', '#ca783c', '#e69d58']

export function dock(scene: T.Scene) {
  const d = group(scene, -1.61, 0.545, 1.14)
  d.rotation.y = -0.63
  const deck = group(d)
  const nail = '#533530'
  for (let i = 0; i < 16; i++) {
    const x = (i - 8) * 0.58
    box(deck, pick(log), x, 0, 1.56 + rng() * 0.053, 0.565, 0.197, 3.54, 0.035)
    for (const z of [0.013, 1.52, 3.1]) {
      for (const s of [-1, 1])
        rod(deck, nail, [x + 0.158 * s, 0.096, z], [x + 0.158 * s, 0.104, z], 0.027, 0.023, 7)
    }
    for (let j = 0; j < 12; j++) {
      const mark = ball(
        deck,
        j % 3 === 0 ? '#ffb964' : '#a95f35',
        x + rng() * 0.49 - 0.245,
        0.099,
        rng() * 2.9 + 0.08,
        0.003 + rng() * 0.009,
        0.001,
        0.1 + rng() * 0.243,
      )
      mark.rotation.y = rng() * 0.032 - 0.016
      mark.geometry = new T.SphereGeometry(1, 6, 4)
    }
    for (let j = 0; j < 2; j++) {
      const knot = ring(deck, '#975331', x + rng() * 0.23 - 0.13, 0.1, rng() * 2.9 + 0.08, 0.054, 0.008)
      knot.rotation.x = PI / 2
      knot.scale.y = 2.3
    }
  }
  for (const z of [0.02, 2.14]) box(deck, '#743921', -0.32, -0.22, z, 9.21, 0.26, 0.23, 0.02)
  for (const x of [-3.32, 1.66, 4.0]) {
    const z = -0.21
    rod(deck, '#945130', [x, -1.34, z], [x, 0.522, z], 0.179, 0.191)
    rod(deck, '#eeab60', [x, 0.52, z], [x, 0.535, z], 0.191)
    for (let i = 0; i < 4; i++) {
      ring(deck, '#ffdb93', x, 0.232 + 0.064 * i, z, 0.191, 0.037).rotation.x = PI / 2
      ring(deck, '#ba733b', x, 0.535, z, 0.043 * i + 0.033, 0.005).rotation.x = PI / 2
    }
  }
  bake(deck, true, true)
  const kit = group(d, -0.59, 0.125, 1.41)
  kit.rotation.y = 0.33
  box(kit, '#1a5462', 0, 0.245, 0, 0.98, 0.46, 0.59, 0.071)
  box(kit, '#fff0c8', 0, 0.455, 0, 1.01, 0.108, 0.612, 0.035)
  box(kit, '#ce3823', 0, 0.534, 0, 0.981, 0.156, 0.58, 0.055)
  for (const s of [-1, 1]) {
    box(kit, nail, 0.329 * s, 0.4, 0.32, 0.115, 0.194, 0.04, 0.019)
    box(kit, '#ffb537', 0.329 * s, 0.41, 0.35, 0.081, 0.11, 0.026, 0.008)
  }
  curve(
    kit,
    nail,
    [
      [-0.2, 0.584, 0],
      [-0.157, 0.726, 0],
      [0.157, 0.726, 0],
      [0.2, 0.584, 0],
    ],
    0.038,
  )
  // Soft contact at the seat.
  const shadow = new T.MeshBasicMaterial({
    color: '#502025',
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  })
  ball(d, shadow, -0.89, 0.111, 0.34, 0.88, 0.007, 0.52).castShadow = false
  for (let i = 0; i < 3; i++)
    ring(d, '#fbd08a', 1.53, 0.145 + 0.049 * i, 0.46, 0.33 - 0.044 * i, 0.032).rotation.x = PI / 2
}

function cabin(root: T.Group, x: number, z: number, panes: T.Group) {
  const c = group(root, x, 0.39, z)
  c.scale.setScalar(0.594)
  c.rotation.y = 0.16
  panes.position.copy(c.position)
  panes.rotation.copy(c.rotation)
  panes.scale.copy(c.scale)
  const timber = '#ab4d27',
    trim = '#fee1a0'
  box(c, timber, 0, 1.32, 0, 4.56, 2.64, 3.6)
  for (let i = 0; i < 12; i++)
    box(c, i % 2 ? '#ce6632' : '#c8612d', 0, 0.23 * i + 0.067, 0, 4.65, 0.2, 3.68)
  for (const s of [-1, 1]) {
    const roof = box(c, '#aa271c', 1.31 * s, 3.215, 0, 3.29, 0.23, 4.6)
    roof.rotation.z = -s * 0.58
    for (const end of [-1, 1])
      box(c, trim, 1.31 * s, 3.178, end * 2.293, 3.35, 0.174, 0.102).rotation.z = roof.rotation.z
    box(c, trim, 2.28 * s, 1.16, 1.824, 0.14, 2.32, 0.14)
  }
  for (let i = 0; i < 11; i++) box(c, timber, 0, 2.52 + 0.147 * i, 0, 4.57 - 0.4 * i, 0.15, 3.67)
  box(c, '#703933', 0.1, 1, 1.87, 1.11, 2.03, 0.102)
  for (const x of [-1.4, 1.4]) {
    box(c, trim, x, 1.46, 1.866, 1.03, 1.14, 0.176)
    box(c, '#523838', x, 1.46, 1.966, 0.88, 1, 0.082)
    for (const y of [1.24, 1.68])
      for (const dx of [-0.173, 0.173]) box(panes, '#ffffff', x + dx, y, 2.014, 0.297, 0.36, 0.055)
  }
  box(c, '#805750', -1.42, 3.76, -0.38, 0.54, 1.7, 0.67)
  box(c, '#5b3730', -1.42, 4.59, -0.38, 0.67, 0.26, 0.77)
  box(c, '#965833', 0, -0.067, 3.65, 2.3, 0.28, 4.93)
  for (const x of [-1, 1])
    for (const z of [3.7, 5.86]) rod(c, '#613a26', [x, -0.7, z], [x, 0.39, z], 0.096)
}

export function landscape(scene: T.Scene) {
  const uniforms = {
    level: { value: 0 },
    clock: { value: 0 },
    horizon: { value: new T.Color() },
    zenith: { value: new T.Color() },
  }
  const sky = mesh(
    scene,
    new T.SphereGeometry(190, 40, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: skyFragment,
      uniforms,
    }),
  )
  sky.castShadow = false
  const distant = group(scene)
  for (let k = 0; k < 2; k++) {
    const z = k === 0 ? -104 : -73
    const base = k === 0 ? '#466ec5' : '#3c6b8e'
    for (let i = -6; i <= 6; i++) {
      const x = i * (k === 0 ? 16 : 12)
      const height = (0.102 + rng() * 0.117 + (0.05 * Math.abs(i)) / 6) * -z
      const peak = group(distant, x, 0, z)
      peak.rotation.y = rng() * tau
      const g = new T.ConeGeometry(24, height + 4, 7, 5)
      const p = g.getAttribute('position')
      for (let j = 0; j < p.count; j++) {
        const y = p.getY(j) + (height + 4) * 0.5
        p.setXYZ(j, p.getX(j) + sin(y * 1.72) * 2 + 0.2 * y, y - 4, p.getZ(j))
      }
      tint(g, (x, y, z) =>
        new T.Color(base).lerp(
          new T.Color('#d5e6e9'),
          Math.min(1, Math.max(0, (y / height - 0.66) * 5 + k * -0.65 + sin(x + z) * 0.12)),
        ),
      )
      g.computeVertexNormals()
      mesh(peak, g, base)
    }
  }
  bake(distant)
  const clouds = group(scene)
  for (const [x, y, z, size] of [
    [-36, 10, -55, 1],
    [-16, 9, -52, 0.76],
    [25, 10, -56, 1.08],
    [38, 6, -52, 0.83],
    [2, 11, -58, 0.36],
    [-2, 17, -60, 0.5],
    [-40, 15, -58, 0.68],
  ]) {
    const cloud = group(clouds, x, y, z)
    cloud.scale.setScalar(size)
    for (let i = -5; i <= 5; i++) {
      const r = 1 + rng() * 1.8 + (5 - Math.abs(i)) * 0.44
      const g = new T.SphereGeometry(1, 14, 9)
      tint(g, (_, y) => new T.Color('#fffbdb').lerp(new T.Color('#afcde2'), Math.max(0, -y * 0.9)))
      mesh(cloud, g, 'white', i * 2, r * 0.46, rng()).scale.set(r * 1.4, r * 0.89, r)
    }
    for (let j = 0; j < 5; j++)
      mesh(
        cloud,
        new T.SphereGeometry(1, 12, 5),
        '#fff4cf',
        rng() * 24 - 12,
        -1 - rng() * 1.9,
        0,
      ).scale.set(3 + rng() * 6, 0.23, 0.46)
  }
  const cloudMaterial = bake(clouds, false).material as T.MeshBasicMaterial
  const land = group(scene)
  function tree(x: number, y: number, z: number, h: number) {
    const c = pick(['#114d4d', '#287459', '#16573f', '#2b6655', '#397841', '#367c60'])
    rod(land, '#593e29', [x, y - 1.11, z], [x, y + h * 0.59, z], h * 0.024, h * 0.02, 6)
    for (let j = 0; j < 4; j++) {
      const geo = new T.ConeGeometry(h * (0.177 - j * 0.028), h * 0.409, 8, 1)
      tint(geo, (_, dy) => new T.Color(c).multiplyScalar((0.72 + j * 0.25) * (dy > 0 ? 1.57 : 1)))
      mesh(land, geo, c, x, y + h * (0.31 + j * 0.158), z).rotation.y = rng()
    }
  }
  const rock = new T.DodecahedronGeometry(1, 0)
  function shore(x: number, z: number, len: number, depth: number, n: number, h: number) {
    mesh(land, new T.SphereGeometry(1, 32, 8), '#95b534', x, -0.63, z).scale.set(len, 1.82, depth)
    mesh(land, new T.SphereGeometry(1, 32, 8), '#bf9c64', x, -0.84, z).scale.set(
      len * 1.04,
      1.61,
      depth * 1.085,
    )
    for (let i = 0; i < n; i++) {
      const u = rng() * 2 - 1,
        w = Math.sqrt(1 - u * u),
        f = rng() * 1.45 - 1
      const sizeTree = (0.21 + rng() * 0.77) * h * (0.36 + 0.72 * w)
      if (i % 7 === 0) {
        const color = pick(['#98b524', '#86ba30', '#4e972c', '#e7b730', '#76af27'])
        for (let j = 0; j < 4; j++)
          mesh(
            land,
            rock,
            color,
            x + u * len + sin(i + j),
            0.39 + sizeTree * (0.19 + j * 0.069),
            z + f * w * depth + cos(i + j),
          ).scale.setScalar(0.32 + sizeTree * 0.139)
      } else tree(x + u * len, 0.55 * w, z + f * w * depth, sizeTree)
      const size = 0.145 + rng() * 0.403
      mesh(
        land,
        rock,
        pick(['#657674', '#817163', '#576366', '#828376']),
        x + len * u,
        0.18,
        z + depth * w + 0.23,
      ).scale.set(size * 1.54, size, size * 1.09)
      if (i % 2 === 0)
        mesh(
          land,
          rock,
          pick(['#699e31', '#a2c533', '#578f32', '#e7ac21']),
          x + len * u,
          0.46,
          z + depth * w * 0.81,
        ).scale.set(size * 2, size * 1.6, size * 1.85)
    }
  }
  shore(0, -55, 53, 8, 420, 4.7)
  shore(-22, -24, 17, 6, 130, 5.3)
  shore(29, -28, 20, 9, 140, 6.4)
  shore(-17, -11, 10, 5, 80, 4.5)
  shore(22, -10, 10, 7, 92, 5.6)
  const panes = group(scene)
  cabin(land, 12.4, -20.89, panes)
  const glass = bake(panes, false).material as T.MeshBasicMaterial
  const fire = new T.Color('#ff290d')
  bake(land)
  const flock = group(scene)
  const birds = Array.from({ length: 6 }, (_, i) => {
    const bird = group(flock, 1.77 * i, Math.abs(i - 2) * 0.49 + sin(i) * 0.83, -26 - i)
    const wings = [-1, 1].map((s) =>
      curve(
        bird,
        '#254758',
        [
          [0, 0, 0],
          [s * 0.27, 0.18, 0],
          [s * 0.65, 0.22, 0.07],
        ],
        0.032,
        8,
      ),
    )
    return { wings }
  })
  const smoke = new T.MeshBasicMaterial({
    color: '#fff8eb',
    transparent: true,
    opacity: 0.43,
    depthWrite: false,
  })
  const puffs = Array.from({ length: 7 }, () => ball(scene, smoke, 0, 0, 0, 0.4))
  return (time: number, level: number) => {
    uniforms.level.value = level
    uniforms.clock.value = time
    horizon(uniforms.horizon.value, level)
    overhead(uniforms.zenith.value, level)
    cloudTint(cloudMaterial.color, level)
    clouds.position.x = -3 * level
    clouds.position.y = 2.7 * fade(level, 0, 2) + 9 * fade(level, 2, 6)
    glass.color.set('#ffda69').multiplyScalar(1 - fade(level, 1, 2))
    glass.color.lerp(fire, fade(level, 2.7, 3.8) * (0.82 + 0.18 * sin(time * 4)))
    smoke.opacity = 0.43 * (1 - fade(level, 1, 2))
    flock.visible = level < 2
    flock.position.set(
      1 + 8 * sin(time * 0.089 - 0.6),
      6.65 + 0.28 * cos(time) + fade(level, 0, 2) * 5.5,
      0,
    )
    birds.forEach(({ wings }, i) =>
      wings.forEach((w, j) => (w.rotation.z = (j ? 1 : -1) * 0.52 * sin(time * 4 + i))),
    )
    puffs.forEach((m, i) => {
      const t = (time * 0.145 + i / 7) % 1
      m.position.set(11.49 + t * 1.52 + 0.32 * sin(t * 9), 3.07 + t * 2.56, -21.5)
      m.scale.setScalar(0.1 + 0.28 * sin(t * PI))
    })
  }
}
