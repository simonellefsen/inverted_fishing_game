import * as T from 'three'
import { type Catch } from './game'
import { bake, ball, box, cos, curve, flat, group, mesh, random, rod, sin } from './shape'
import { swimmer } from './swimmer'

// Cache each swimmer as five movable pieces to keep a full tank inexpensive.
function miniatures() {
  const templates = new Map<number, T.Group>()
  const sphere = new T.SphereGeometry(1, 12, 9)
  return (id: number) => {
    let template = templates.get(id)
    if (!template) {
      template = new T.Group()
      const model = swimmer(template)
      model.pose(id, 0.12 * id, 0.6, false, 0.35)
      model.root.traverse((m) => {
        if (m instanceof T.Mesh && m.geometry.type === 'SphereGeometry') m.geometry = sphere
      })
      for (const limb of [...model.arms.map((a) => a.arm), ...model.legs.map((l) => l.thigh)]) {
        template.attach(limb)
        bake(limb)
      }
      bake(model.root)
      templates.set(id, template)
    }
    return template.clone()
  }
}

export function holdingTank(dock: T.Scene) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(27, 2, 0.05, 40)
  const light = new T.DirectionalLight('#fff1cd', 2.45)
  light.position.set(-2, 4, 5)
  scene.add(light, new T.HemisphereLight('#d0faff', '#71babb', 1.72))
  scene.background = new T.Color('#0d2b40')
  const root = group(dock)
  const frame = group(root)
  const rng = random(129)
  const brass = '#edaf45',
    trim = '#1c4859'
  for (const s of [-1, 1]) {
    for (const z of [-0.82, 0.82]) {
      box(frame, trim, s * 2.96, 1.56, z, 0.108, 2.95, 0.105, 0.027)
      for (const y of [0.26, 2.89]) {
        box(frame, brass, s * 2.9, y, z, 0.293, 0.29, 0.16, 0.033)
        ball(frame, '#95522b', s * 2.9, y, z * 1.1, 0.061)
      }
    }
    box(frame, trim, s * 2.98, 3, 0, 0.117, 0.162, 1.7)
    box(frame, trim, 0, 3, s * 0.825, 6.12, 0.163, 0.143, 0.04)
    box(frame, brass, 0, 3.073, s * 0.825, 6.12, 0.038, 0.155)
  }
  box(frame, trim, 0, 0.117, 0, 6.18, 0.234, 1.89, 0.079)
  box(frame, brass, 0, 0.202, 0, 6.21, 0.049, 1.9, 0.02)
  box(frame, '#b98959', 0, 0.249, 0, 5.91, 0.12, 1.53)
  for (let i = 0; i < 88; i++) {
    const r = 0.034 + rng() * 0.114
    const pebble = ball(
      frame,
      ['#eed286', '#ffc783', '#98675b', '#426b78'][i % 4],
      rng() * 5.6 - 2.8,
      0.312,
      rng() * 1.39 - 0.7,
      r * 1.46,
      r * 0.74,
      r,
    )
    pebble.geometry = new T.IcosahedronGeometry(1, 0)
  }
  for (const x of [-2.64, -2.36, 2.43, 2.68, -0.83, 1.56]) {
    const h = (Math.abs(x) > 2 ? 1.12 : 0.36) + rng() * 0.48
    for (let i = -1; i <= 1; i++) {
      const leaf = ball(
        frame,
        i === 1 ? '#87c65a' : '#299875',
        x + 0.12 * i,
        0.29 + h * 0.36,
        -0.51,
        0.082,
        h * (i === 0 ? 0.59 : 0.39),
        0.065,
      )
      leaf.rotation.z = -0.26 * i
      leaf.geometry = new T.SphereGeometry(1, 9, 7)
    }
  }
  curve(
    frame,
    '#4e8995',
    [
      [2.71, 0.42, -0.45],
      [2.71, 2.87, -0.45],
      [2.71, 3.22, -0.68],
      [2.71, 3.19, -1.02],
      [2.71, 2.41, -1.12],
    ],
    0.04,
  )
  bake(frame, true, true)
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform float time;
      void main(){
        float x=coord.x-.15*coord.y;
        float rays=sin(x*42.+time*.91)+cos(23.*x+time*.51)+.38*sin(93.*x-time);
        vec3 c=mix(vec3(.002,.047,.092),vec3(.028,.55,.63),coord.y);
        c+=vec3(.04,.165,.132)*max(0.,rays)*coord.y*coord.y;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  mesh(root, new T.PlaneGeometry(5.93, 2.55), water, 0, 1.49, -0.812).castShadow = false
  const glass = new T.MeshBasicMaterial({
    color: '#70e8f9',
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  })
  box(root, glass, 0, 1.59, 0, 5.94, 2.7, 1.61).castShadow = false
  const glimmer = flat('#b7fff8')
  const surface = group(root, 0, 2.77, 0)
  box(
    surface,
    new T.MeshBasicMaterial({ color: '#67ffeb', transparent: true, opacity: 0.56 }),
    0,
    0,
    0,
    5.86,
    0.02,
    1.58,
  ).castShadow = false
  box(surface, glimmer, 0, 0, 0.789, 5.86, 0.026, 0.015).castShadow = false
  const shine = group(root)
  for (const s of [-1, 1]) {
    rod(shine, '#7cfaff', [s * 2.86, 0.34, 0.833], [s * 2.86, 2.83, 0.833], 0.014)
    for (const n of [0, 1]) {
      const x = s * 2.53 + n * 0.126
      const y = s === -1 ? 2.36 : 0.93
      rod(shine, '#cbfff8', [x - 0.11, y - 0.32, 0.828], [x + 0.11, y + 0.32, 0.828], n ? 0.016 : 0.035)
    }
  }
  bake(shine, false)
  const bubbles = Array.from({ length: 22 }, (_, i) => {
    const x = i < 10 ? 2.57 : rng() * 5.2 - 2.6
    const bubble = mesh(root, new T.TorusGeometry(0.026 + rng() * 0.039, 0.007, 4, 10, 5.37), glimmer)
    bubble.castShadow = false
    return { x, bubble, speed: 0.29 + 0.45 * rng() }
  })
  const make = miniatures()
  const occupants = group(root)
  // Keep the released swimmer's spot until they clear the rim, even when
  // several swimmers in identical shirts leave in quick succession.
  const leaving = new Map<Catch, number>()
  const swimTime = 0.62
  let ids = ''
  function animate(records: Catch[], t: number) {
    for (const [c, start] of leaving) if (t - start >= swimTime) leaving.delete(c)
    const catches = records.filter((c) => c.releasedOn === undefined || leaving.has(c))
    const next = catches.map((c) => c.id).join(',')
    if (next !== ids) {
      occupants.clear()
      for (const c of catches) occupants.add(make(c.id))
      ids = next
    }
    water.uniforms.time.value = t
    surface.position.y = 2.74 + 0.034 * sin(2 * t)
    surface.rotation.z = 0.009 * sin(t * 1.56)
    bubbles.forEach(({ x, bubble, speed }, i) => {
      bubble.position.set(
        x + 0.12 * sin(i + t * 2.4),
        0.37 + ((t * speed + i * 0.218) % 2.34),
        0.51 * sin(i),
      )
    })
    const count = occupants.children.length
    occupants.children.forEach((person, i) => {
      const rows = count > 4
      const split = Math.ceil(count / 2)
      const high = rows && i >= split
      const col = high ? i - split : i
      const n = rows ? (high ? count - split : split) : count
      const start = leaving.get(catches[i])
      const rise = start === undefined ? 0 : (t - start) / swimTime
      const phase = t + i * 1.85 + rise * 1.65
      const spacing = Math.min(2.15, 5.49 / n)
      person.position.set(
        (col - (n - 1) / 2) * spacing + 0.1 * sin(phase),
        (rows ? (high ? 2.16 : 1.04) : 1.57) + 0.079 * sin(phase * 1.7),
        0.16 * cos(phase),
      )
      person.position.y += rise * rise * 4.4
      person.scale.setScalar(rows ? 0.57 : count > 3 ? 0.85 : 0.98)
      person.rotation.set(-0.09, 0.31 * sin(phase * 1.16), 0.28 * cos(phase * 1.34))
      for (const s of [0, 1]) {
        const side = s ? 1 : -1
        person.children[s + 1].rotation.z = side * (1.73 + 0.65 * sin(phase * 4 + side) + rise * 1.44)
        person.children[s + 3].rotation.x = side * 0.59 * sin(phase * 5.2)
      }
    })
  }
  function onDock(catches: Catch[], t: number) {
    if (root.parent !== dock) {
      leaving.clear()
      dock.add(root)
    }
    root.position.set(-2.67, 0.654, 1.89)
    root.rotation.set(0, -0.24, 0)
    root.scale.setScalar(0.235)
    animate(catches, t)
  }
  function inspect(catches: Catch[], t: number, aspect: number) {
    if (root.parent !== scene) scene.add(root)
    root.visible = true
    root.position.set(0, 0, 0)
    root.scale.setScalar(1)
    root.rotation.y = -0.09 + 0.065 * sin(t * 0.5)
    camera.aspect = aspect
    camera.position.set(0, 2.51, Math.max(8.32, 14.6 / aspect))
    camera.lookAt(0, 1.57, 0)
    camera.updateProjectionMatrix()
    animate(catches, t)
  }
  return { scene, camera, root, onDock, inspect, leaving }
}
