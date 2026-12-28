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
  tau,
  v,
  type Point,
} from './shape'
import { fade, shallows } from './atmosphere'
import { Game, diveTime, finale, rescueTime } from './game'
import type { Quarry } from './finale'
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

// A second set of teeth unfolds from the darkness behind the grin.
function throat(gape: T.Group) {
  const recess = group(gape, 0, -1.47, -0.05)
  for (let row = 0; row < 3; row++) {
    const rowGroup = group(recess, 0, 0, -0.04 * row)
    const radius = 1 - row * 0.23
    ball(
      rowGroup,
      ['#500b1a', '#2e0718', '#080210'][row],
      0,
      0,
      -0.12 + row * 0.08,
      radius,
      radius,
      0.07,
    )
    for (let i = 0; i < 34; i++) {
      const a = ((i + 0.5 * row) * tau) / 34
      const length = radius * (0.78 + 0.07 * sin(i * 3.47))
      rod(
        rowGroup,
        ['#ec6045', '#a52533', '#660e23'][row],
        [radius * cos(a), radius * sin(a), 0],
        [length * cos(a + 0.056), length * sin(a + 0.056), 0.065],
        0.087 * radius,
        0.002,
        5,
      )
    }
  }
  bake(recess, false)
  return recess
}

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
  const maw = throat(gape)
  const upper = group(gape),
    lower = group(gape)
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
    rod(gape, voidColor, [x, a, -0.29], [x, b, -0.29], 0.22, 0.19, 7)
    const length = (1.03 - f * f) * (0.81 + 0.27 * sin(i * 8))
    rod(upper, enamel, [x, a, 0.04], [x * 0.93, a - length, 0.085], 0.171, 0.005, 5)
    rod(lower, enamel, [x, b, 0.04], [x * 0.96, b + length * 0.68, 0.066], 0.158, 0.006, 5)
  }
  curve(upper, hide, lip, 0.096)
  curve(lower, hide, jaw, 0.112)
  const fire = new T.Color('#ff9f45'),
    teeth = new T.Color('#ffc18c')
  return (time: number, closeness: number, aspect: number, level: number) => {
    maw.visible = false
    upper.position.y = lower.position.y = 0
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
    return { root, gape, upper, lower, maw }
  }
}

export function depths(angler: Quarry) {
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
  const helper = swimmer(scene)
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
    const escaping = game.stage === 'escape'
    const age = escaping ? game.elapsed : 0
    // Keep the original pose at the cut. The fish and jaws then move independently.
    const t = game.clock,
      elapsed = escaping ? game.cutAt : game.elapsed
    const ending = game.stage === 'ending' || escaping
    const saved = game.stage === 'rescued'
    const reeling = game.stage === 'reel'
    const progress = reeling || saved ? game.progress : 0
    const help = smooth(game.help)
    const away = saved ? smooth(elapsed / rescueTime) : 0
    const grip = fade(help, 0.44, 1)
    helper.root.visible = help > 0
    const dip = game.stage === 'sink' ? smooth(elapsed / diveTime) : 1
    const bite = game.stage === 'bite'
    const fear = reeling ? 0.86 + progress * 0.14 : bite ? 0.86 : dip * 0.86
    const together = game.restoring
    const level = together
      ? mix(game.dread, 0, fade(age, finale.defeat - 0.18, finale.battle + 0.58))
      : mix(game.dread, 0.45, fade(age, 0.44, finale.surface))
    const night = fade(level, 0, 6)
    const close = fade(level, 1, 7) * 0.78
    const monster = haunt(
      t,
      ending ? 1 : mix(fear * (0.82 + 0.18 * fade(level, 0, 2)), 1, close),
      aspect,
      level,
    )
    bg.uniforms.level.value = level
    shallows(fog.color, level)
    fog.density = 0.087 - night * 0.042
    light.intensity = 2.4 - night * 0.91
    back.color.set('#48eafa').lerp(rim, night)
    bits.material.color.set('#83d5cc').lerp(silt, night)
    shadow.color.set('#022134').lerp(nightShadow, night)
    bubble.emissive.set(ending && night > 0.4 ? '#ff8768' : '#000000')
    bubble.color.set('#80eed6').lerp(rim, night)
    camera.aspect = aspect
    const narrow = Math.min(1, aspect / 0.99)
    camera.position.set(
      sin(t * 1.41) * 0.036,
      cos(t * 1.24) * 0.04,
      4.54 / Math.max(0.63, narrow) - 0.66 * dip - 0.35 * progress,
    )
    // Fit both outstretched swimmers on a portrait screen and follow the tow.
    camera.position.x -= (0.36 * (1 - narrow) + 0.12) * help + 1.12 * away
    camera.position.z += 0.41 * help + 0.65 * away
    camera.position.z += Math.max(0, 5.08 / aspect - camera.position.z) * help
    // More camera distance on narrow screens should not bury the hands in fog.
    fog.density *= Math.min(1, 5.6 / camera.position.z)
    camera.updateProjectionMatrix()
    bg.uniforms.time.value = t
    victim.root.visible = hook.visible = line.visible = !ending
    for (const other of others) other.root.visible = !ending
    if (ending) {
      const { root, gape, upper, lower, maw } = monster
      const entry = fade(elapsed, finale.underwater - 0.24, finale.underwater + 0.86)
      const assisted = game.crew.length > 0
      const drag = fade(elapsed, finale.underwater + 0.69, finale.lunge + 0.15) * (assisted ? 0.55 : 1)
      const rush = fade(elapsed, finale.lunge, finale.snap)
      const recoil = fade(age, 0, 0.43)
      const formation = together ? fade(age, 0.12, 1.58) : 0
      const defeat = together ? fade(age, 2.1, finale.defeat) : 0
      const flee = fade(age, together ? finale.battle : 0.44, game.surfaceTime)
      const miss = fade(age, 0.57, 1.04) * (1 - fade(age, 1.06, 1.86))
      const clampDown = fade(elapsed, finale.snap - 0.16, finale.snap) + 0.8 * (together ? defeat : miss)
      const open = fade(elapsed, finale.underwater + 1.6, finale.lunge) + 0.67 * recoil
      const scale = root.scale.x
      // The teeth start on either side of the line, then close around it.
      gape.scale.y = 1
      upper.position.y = open * 0.68 - clampDown * 0.98
      lower.position.y = -open * 0.54 + clampDown * 0.98
      maw.visible = open > 0
      maw.scale.set(2.36 * open, open * (1.04 + 0.06 * sin(t * 7)) * (1 - clampDown), 1)
      const jaws = gape.localToWorld(v(0, -1.47, 0))
      const size = mix(0.64, 0.44, drag) * Math.max(0.76, narrow)
      angler.attach(scene, size)
      const { fish, cap } = angler
      cap.visible = false
      fish.position.set(
        -0.62 * narrow + 0.14 * sin(t * 4),
        mix(2.42, 0.05, entry) + 0.084 * sin(t * 6),
        0.34,
      )
      fish.position.lerp(jaws.clone().add(v(-0.48 * size, 0.22, 0.72)), drag)
      fish.rotation.set(
        0.28 * sin(t * 8),
        -0.66 + 0.23 * sin(t * 6),
        -0.84 + 0.6 * entry + 0.19 * sin(t * 12) - 0.58 * drag,
      )
      if (escaping) {
        fish.position.x -= 0.5 * narrow * recoil * (1 - flee)
        fish.position.z += flee * 1.35
        fish.position.y += 0.31 * recoil + 1.92 * flee + 3.46 * flee ** 6
        fish.rotation.z += 0.57 * recoil + 0.87 * flee + 0.11 * sin(t * 16) * flee
        fish.rotation.y -= 0.31 * recoil
        fish.scale.multiplyScalar(1 + 0.25 * flee)
        if (together) {
          // A clear view of all seven swimmers as they draw the net tight.
          fish.position.lerp(v(0.08, 2.15 + 0.065 * sin(t * 4) + 4.8 * flee, -0.75), formation)
          fish.rotation.z *= 1 - 0.8 * formation
          root.position.lerp(v(0.13 * sin(t * 27) * (1 - defeat), -0.18, -3.6), formation)
          root.scale.lerp(v(0.38, 0.38, 0.38), formation).multiplyScalar(1 - defeat)
        } else {
          root.position.z += miss * 1.85 - 4.8 * flee
          root.position.y -= 3.9 * flee
        }
        camera.position.y += 1.92 * flee
      }
      angler.update(t, 0, 0, false, level, 1, 1)
      angler.rig.visible = rush < 0.54
      root.position.z = mix(root.position.z, camera.position.z - 1.42 * scale, rush)
      root.position.y += 1.55 * scale * rush
      const anchor = gape.localToWorld(v(1.35 * (1 - drag), -1.47, 0))
      if (escaping) angler.sever(age, anchor)
      else angler.snare(elapsed, anchor, game.canCut)
      if (assisted) {
        angler.friends.dive(game.crew, t, elapsed, age, angler.cutPoint)
        const arrival = fade(elapsed, finale.underwater, finale.rescueCut - 0.26)
        camera.position.z += Math.max(0.58, 4.95 / aspect - camera.position.z) * arrival
        camera.position.x -= 0.28 * arrival + 0.28 * recoil * narrow
        light.intensity += 1.74 * arrival
      }
      camera.position.y -= 1.09 * scale * drag * (1 - rush)
      camera.position.z -= 0.74 * drag * (1 - rush)
      if (together) {
        camera.position.lerp(v(0, 0.13 + 1.92 * flee, Math.max(7.85, 9.85 / aspect - 1.42)), formation)
        fog.density *= Math.min(1, 7 / camera.position.z)
      }
      lamp.position.copy(angler.mouth()).add(v(0.26, 0.13, 0.53))
      lamp.intensity = 0.56 * (1 - flee)
      bits.position.set(0, 0.31 * sin(t), -0.21)
      bubbles.forEach(({ b, x, speed }, i) => {
        const plume = i < 18
        const rise = ((elapsed + age - finale.underwater) * speed * 1.6 + i * 0.54) % 4
        b.position.set(
          plume ? fish.position.x + x + 0.32 * sin(i + t * 2) : x,
          rise + (plume ? fish.position.y : -2),
          plume ? fish.position.z + 0.48 * sin(i) : sin(i),
        )
      })
      return
    }
    const x = (0.5 + (1 - dip) * 0.71) * narrow + 0.075 * sin(t * 2.9) + 0.64 * help - 0.22 * game.rescue
    const y = 2.76 - 1.955 * dip + (bite ? -0.31 + 0.095 * sin(elapsed * 13) : 0) + 0.34 * progress
    const freed = saved ? fade(elapsed, 0, 0.78) : 0
    hook.position.set(x, y + 3.8 * freed, 0)
    hook.rotation.y = t * 1.2
    hook.scale.setScalar(1 + night * 0.14)
    hook.rotation.z = 0.123 * sin(t * 3)
    line.position.set(x, hook.position.y + 3, 0)
    lamp.position.set(x, hook.position.y - 0.19, 0.28)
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
    victim.root.position.x -= away * 2.35
    victim.root.position.y -= away * 1.23
    victim.root.position.z = -away * 3.1
    victim.root.rotation.z += 0.19 * grip + 0.66 * away
    victim.pose(game.catch.id, t, panic, reeling)
    if (reeling) victim.gripHook(v(x, y - 0.56 * hook.scale.y, 0.055))
    if (helper.root.visible) {
      // A second swimmer dives in from the left, takes the free hand
      // and tows both swimmers out together if the line goes slack.
      helper.pose(game.helperId, t + 0.78, 1)
      helper.root.rotation.set(
        0,
        0.26,
        -0.98 * (1 - help) - 0.25 * help + 0.17 * sin(t * 5) + 1.19 * away,
      )
      helper.root.position.set(0, 0, 0)
      const join = victim.reach(-1, grip).sub(helper.reach(1, grip))
      helper.root.position.set(-4.4, -0.78, -1.16).lerp(join, help)
    }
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
      other.root.visible = i !== 0 || help === 0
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
