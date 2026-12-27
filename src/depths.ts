import * as T from 'three'
import {
  bake,
  ball,
  curve,
  flat,
  group,
  mesh,
  mix,
  random,
  rod,
  sin,
  cos,
  smooth,
  type Point,
} from './shape'
import { fade, shallows } from './atmosphere'
import { Game, diveTime } from './game'
import { lure, swimmer } from './swimmer'

const vertexShader = `
varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}`
const fragmentShader = `
varying vec2 coord;
uniform float time;
uniform float level;
float rays(float x){
  return .37*sin(x*26.+time)+.25*sin(x*41.-time*.6)+.18*cos(x*62.)+.17*sin(x*131.+time);
}
void main() {
  vec2 p=coord;
  float k=p.y;
  float a=atan(p.x-.4,1.58-k);
  float caustics=rays(a);
  float r=.35*caustics+.15*rays(a+.032)+.12*sin(a*22.-time*.25);
  vec3 c=mix(vec3(.002,.006,.026),vec3(.006,.28,.334),k*k);
  c+=vec3(.08,.38,.38)*pow(k,1.4)*max(0.,r+.12);
  float f=1./max(.014,1.-k);
  float ripples=sin(f*3.2+p.x*27.+time+sin(p.x*39.+time)*2.)+sin(f*5.2-p.x*47.+time*.8);
  c+=vec3(.12,.37,.295)*smoothstep(.76,1.,k)*max(.0,ripples+.4);
  float dark=smoothstep(.35,4.,level);
  float night=smoothstep(2.4,6.,level);
  float tint=c.g;
  vec3 bruise=vec3(.012,.002,.024)+vec3(.55,.14,.67)*tint;
  vec3 abyss=vec3(.011,.0006,.009)+vec3(.94,.054,.084)*tint;
  c=mix(c,mix(bruise,abyss,night),dark);
  c*=1.-.44*night*(1.-k);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

// The shadow climbs out of the silt as the struggling swimmer gets closer.
function watcher(scene: T.Scene) {
  const root = group(scene)
  const hide = flat('#011424'),
    voidColor = flat('#030a15')
  const enamel = flat('#739499'),
    iris = flat('#ff8c43')
  ball(root, hide, 0, -1.09, -1.95, 5.32, 3.98, 1.66)
  const pupils: T.Group[] = []
  for (const s of [-1, 1]) {
    const eye = group(root, s * 2.39, 1.13, -0.76)
    ball(eye, voidColor, 0, 0, 0, 0.91, 0.96, 0.4)
    ball(eye, iris, 0, 0, 0.129, 0.73, 0.756, 0.322)
    const pupil = group(eye, -s * 0.098, -0.056, 0.29)
    ball(pupil, voidColor, 0, 0, 0, 0.561, 0.631, 0.24)
    ball(pupil, iris, 0.065, 0.09, 0.241, 0.071)
    pupils.push(pupil)
    for (let i = 0; i < 3; i++) {
      const fin = ball(root, hide, s * (4.59 + 0.42 * i), -0.65 * i, -1.51, 1.64, 0.52, 0.48)
      fin.rotation.z = s * 0.74
    }
  }
  const gape = group(root, 0, -0.124, 0.029)
  const grin = (n: number) => -0.707 + n * n * 0.84
  const bottom = (n: number) => -2.37 + n * n * 2.5
  const lip: Point[] = [],
    jaw: Point[] = []
  for (let i = -11; i <= 11; i++) {
    const f = i / 11.73,
      x = f * 3.48
    const a = grin(f),
      b = bottom(f)
    lip.push([x, a, 0])
    jaw.push([x, b, 0])
    rod(gape, voidColor, [x, a, -0.08], [x, b, -0.08], 0.22, 0.19, 7)
    const length = (1.03 - f * f) * (0.81 + 0.27 * sin(i * 8))
    rod(gape, enamel, [x, a, 0.04], [x * 0.93, a - length, 0.085], 0.171, 0.005, 5)
    rod(gape, enamel, [x, b, 0.04], [x * 0.96, b + length * 0.68, 0.066], 0.158, 0.006, 5)
  }
  curve(gape, hide, lip, 0.096)
  curve(gape, hide, jaw, 0.112)
  const fire = new T.Color('#ff9f45'),
    teeth = new T.Color('#ffc18c')
  return (time: number, closeness: number, aspect: number, level: number) => {
    const darkness = fade(level, 1, 6)
    hide.color.set('#011424').lerp(voidColor.color, darkness)
    gape.scale.y = 1 + 0.22 * darkness * sin(time * 2.7)
    const size = Math.min(1, Math.max(0.58, aspect / 1.53))
    root.scale.setScalar(size * (0.88 + 0.12 * fade(level, 0, 3)))
    root.position.set(
      0.13 * sin(time * 1.27),
      mix(-6, 0.07, closeness) + 0.113 * sin(2 * time),
      mix(-15, -4.76 + darkness * 1.14, closeness),
    )
    root.rotation.z = 0.049 * sin(time)
    for (const eye of pupils) eye.position.y = -0.062 + 0.07 * cos(2 * time)
    iris.color.set('#244152').lerp(fire, smooth((closeness - 0.73) * 4 + darkness * 0.56))
    enamel.color.set('#021424').lerp(teeth, smooth((closeness - 0.69) * 3) * (0.29 + 0.71 * darkness))
  }
}

export function depths() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.04, 45)
  const light = new T.DirectionalLight('#ddfff9', 2.4)
  light.position.set(-2, 4, 3)
  const back = new T.DirectionalLight('#48eafa', 3.3)
  back.position.set(1, 2, -3)
  const lamp = new T.PointLight('#ff2233', 2, 3.8)
  scene.add(light, back, lamp, new T.HemisphereLight('#aafafe', '#1f3877', 1.31))
  const fog = new T.FogExp2('#00324a', 0.087)
  scene.fog = fog
  const rim = new T.Color('#ff1a16')
  const silt = new T.Color('#ff9859')
  const bg = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { time: { value: 0 }, level: { value: 0 } },
    depthWrite: false,
  })
  const quad = mesh(scene, new T.PlaneGeometry(2, 2), bg)
  quad.frustumCulled = false
  quad.renderOrder = -1
  const haunt = watcher(scene)
  const victim = swimmer(scene)
  const hook = lure(scene)
  const line = rod(scene, '#6d8793', [0, 0, 0], [0, 6, 0], 0.009)
  const rng = random(826)
  const weeds = group(scene)
  for (let i = 0; i < 78; i++) {
    const x = rng() * 20 - 10,
      z = -1 - rng() * 6
    const h = (0.61 + rng() * 2.9) * Math.min(1, 0.27 + Math.abs(x) * 0.21)
    const pts: Point[] = Array.from({ length: 7 }, (_, j) => [
      x + 0.13 * sin(i + j * 1.6),
      -3.48 + (h * j) / 6,
      z,
    ])
    curve(weeds, '#032029', pts, 0.026, 12)
    for (let j = 2; j < 7; j++) {
      const leaf = ball(weeds, '#062232', ...pts[j], 0.084, 0.28, 0.047)
      leaf.rotation.z = sin(i + j) * 0.82
      leaf.geometry = new T.SphereGeometry(1, 7, 5)
    }
  }
  bake(weeds, false)
  const flecks = new Float32Array(400 * 3)
  for (let i = 0; i < flecks.length; i++) flecks[i] = (rng() - 0.5) * (i % 3 === 0 ? 13 : 7)
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.BufferAttribute(flecks, 3))
  const bits = new T.Points(
    dust,
    new T.PointsMaterial({ color: '#83d5cc', size: 0.021, transparent: true, opacity: 0.61 }),
  )
  scene.add(bits)
  const bubble = new T.MeshPhongMaterial({
    color: '#80eed6',
    transparent: true,
    opacity: 0.22,
    shininess: 130,
  })
  const bubbles = Array.from({ length: 46 }, (_, i) => {
    const b = ball(scene, bubble, 0, 0, 0, 0.014 + rng() * 0.047)
    const x = i < 18 ? rng() * 0.45 - 0.3 : rng() * 10 - 5
    ball(b, flat('#c7ffeb'), -0.4, 0.58, 0.67, 0.156)
    return { b, x, speed: rng() * 0.7 + 0.7 }
  })
  const shadow = flat('#022134'),
    nightShadow = new T.Color('#150316')
  const deadEyes = flat('#ffbd86')
  const others = [-1, 1].map((s) => {
    const other = swimmer(scene)
    other.root.position.set(s * 3, 0, -4)
    other.root.traverse((m) => {
      if (m instanceof T.Mesh) m.material = shadow
    })
    const eyes = group(other.head)
    for (const side of [-1, 1]) ball(eyes, deadEyes, side * 0.091, 0.052, 0.28, 0.026)
    return { ...other, eyes }
  })
  function update(game: Game, aspect: number) {
    const t = game.clock,
      elapsed = game.elapsed
    const reeling = game.stage === 'reel'
    const progress = reeling ? game.progress : 0
    const dip = game.stage === 'sink' ? smooth(elapsed / diveTime) : 1
    const bite = game.stage === 'bite'
    const fear = reeling ? 0.86 + progress * 0.14 : bite ? 0.86 : dip * 0.86
    const level = game.dread
    const night = fade(level, 0, 6)
    const close = fade(level, 1, 7) * 0.78
    haunt(t, mix(fear * (0.82 + 0.18 * fade(level, 0, 2)), 1, close), aspect, level)
    bg.uniforms.level.value = level
    shallows(fog.color, level)
    fog.density = 0.087 - night * 0.042
    light.intensity = 2.4 - night * 0.91
    back.color.set('#48eafa').lerp(rim, night)
    bits.material.color.set('#83d5cc').lerp(silt, night)
    shadow.color.set('#022134').lerp(nightShadow, night)
    bubble.color.set('#80eed6').lerp(rim, night)
    camera.aspect = aspect
    const narrow = Math.min(1, aspect / 0.99)
    camera.position.set(
      sin(t * 1.41) * 0.036,
      cos(t * 1.24) * 0.04,
      4.54 / Math.max(0.63, narrow) - 0.66 * dip - 0.35 * progress,
    )
    camera.updateProjectionMatrix()
    bg.uniforms.time.value = t
    const x = (0.5 + (1 - dip) * 0.71) * narrow + 0.075 * sin(t * 2.9)
    const y = 2.76 - 1.955 * dip + (bite ? -0.31 + 0.095 * sin(elapsed * 13) : 0) + 0.34 * progress
    hook.position.set(x, y, 0)
    hook.rotation.y = t * 1.2
    hook.scale.setScalar(1 + night * 0.14)
    hook.rotation.z = 0.123 * sin(t * 3)
    line.position.set(x, y + 3, 0)
    lamp.position.set(x, y - 0.19, 0.28)
    lamp.intensity = (bite ? 2.54 : 0.79) + 0.39 * sin(t * 5)
    const panic = reeling || bite ? 1 : dip
    const reach = game.stage === 'sink' ? smooth((elapsed / diveTime - 0.65) / 0.35) : 1
    victim.root.position.set(
      mix(-1.28 * narrow, x - 0.48, reach),
      -0.19 + 0.084 * sin(t * 3) + progress * 0.32,
      0,
    )
    victim.root.rotation.z = 0.12 + 0.21 * sin(t * 3.38) + 0.31 * (1 - dip)
    victim.root.rotation.y = 0.4 + 0.2 * sin(t * 3)
    victim.pose(game.catch.id, t, panic, reeling)
    bits.position.y = sin(t * 0.72) * 0.44
    bits.position.z = -1.42
    bubbles.forEach(({ b, x, speed }, i) => {
      const near = i < 18
      b.position.set(
        x + sin(i + 2 * t) * 0.102 + (near ? victim.root.position.x : 0),
        ((t * speed + i * 0.64) % 4) + (near ? 0.28 : -2.1),
        -0.63 + 0.98 * sin(i),
      )
    })
    others.forEach((other, i) => {
      const still = fade(level, 1 + i, 3 + i)
      other.root.position.x = (i === 0 ? -1 : 1) * mix(3 + fear * 2.46, 3.4 * narrow, still)
      other.root.position.y = mix(
        sin(t + i) * 0.37 + i * 0.64 - fear * 0.83,
        -0.4 + 0.12 * cos(t + i),
        still,
      )
      other.root.rotation.z = (1.28 - 2.45 * i) * (1 - still)
      other.eyes.visible = still > 0.6
      other.pose(1, t, 0.7, false, still)
    })
  }
  return { scene, camera, update }
}
