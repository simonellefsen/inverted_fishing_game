import * as T from 'three'
import { ambient, bounce, fade, haze, light, outline } from './atmosphere'
import { hauntLake } from './haunting'
import { landscape, dock } from './scenery'
import { lake } from './lake'
import { hat } from './angler'
import { holdingTank } from './tank'
import { pullFromDock, quarry, spray, resurface } from './finale'
import { lure, swimmer } from './swimmer'
import { Game, flightTime, landingTime, finale } from './game'
import {
  bake,
  ball,
  flat,
  group,
  mesh,
  rod,
  v,
  PI,
  ring,
  sin,
  cos,
  clamp,
  mix,
  smooth,
  tau,
  random,
} from './shape'

function lilies(scene: T.Scene) {
  const rng = random(726)
  const patch = group(scene)
  for (const [x, z, r] of [
    [3.46, 0.39, 0.39],
    [4.18, -0.21, 0.47],
    [3.32, -0.35, 0.27],
    [2.99, 0.74, 0.23],
    [2.7, 0.58, 0.13],
    [4.05, 0.72, 0.26],
    [5.1, -0.38, 0.54],
    [4.81, -0.32, 0.42],
    [4.6, -1.47, 0.34],
    [5.46, -1.8, 0.29],
    [5.7, -1.03, 0.49],
    [1.41, 2.52, 0.3],
    [1.93, 2.34, 0.23],
    [1.99, 2.76, 0.18],
  ]) {
    const lily = group(patch, x, 0.016 + rng() * 0.024, z)
    lily.rotation.y = rng() * tau
    const a = mesh(lily, new T.CircleGeometry(r, 20, 0, tau - 0.47), r > 0.3 ? '#57a33d' : '#9bbe33')
    a.rotation.x = -PI / 2
    for (let i = 1; i <= 5; i++) {
      const angle = i * 0.939
      rod(
        lily,
        '#aad041',
        [0, 0.006, 0],
        [r * 0.89 * cos(angle), 0.006, -r * 0.89 * sin(angle)],
        r * 0.02,
        0.002,
        5,
      )
    }
    if (x === 3.46 || x === 1.41 || x === 5.46) {
      for (let j = 0; j < 12; j++) {
        const petal = group(lily)
        petal.rotation.y = j * 0.524
        const m = ball(
          petal,
          j % 2 ? '#ff8d9f' : '#fff4d8',
          r * 0.31,
          0.078,
          0,
          r * 0.311,
          r * 0.121,
          r * 0.156,
        )
        m.geometry = new T.SphereGeometry(1, 10, 7)
        m.rotation.z = j % 2 ? 0.51 : 0.94
      }
      ball(lily, '#ffb317', 0, 0.142, 0, 0.082)
    }
  }
  bake(patch)
  return patch
}

function ripples(scene: T.Scene) {
  const red = new T.Color('#ff6347')
  const root = group(scene)
  const rings = Array.from({ length: 3 }, (_, i) => {
    const mat = new T.MeshBasicMaterial({
      color: '#e4ffff',
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const circle = mesh(root, new T.RingGeometry(0.963, 1, 55, 1, 0.1, tau - 0.27 - i * 0.47), mat)
    circle.rotation.x = -PI / 2
    circle.castShadow = false
    return { circle, mat }
  })
  return (time: number, x: number, z: number, r: number, level = 0) => {
    root.visible = r > 0
    if (!root.visible) return
    root.position.set(x, 0.026, z)
    rings.forEach(({ mat, circle }, i) => {
      const f = (time * 0.48 + i / 3) % 1
      circle.scale.setScalar(r * (f + 0.18))
      circle.rotation.z = i * 2 + time * 0.14
      mat.opacity = (1 - f) * 0.87
      mat.color.set('#e4ffff').lerp(red, fade(level, 1, 4))
    })
  }
}

export function surface(renderer: T.WebGLRenderer) {
  const scene = new T.Scene(),
    land = new T.Scene()
  const fog = new T.FogExp2('#bfe9ef', 0.012)
  land.fog = fog
  const camera = new T.PerspectiveCamera(43, 1, 0.04, 270)
  scene.add(land)
  const hemi = new T.HemisphereLight('#fff8e9', '#ffe8cb', 1.81)
  const sun = new T.DirectionalLight('#fff3cc', 2.37)
  sun.position.set(7, 8, 2)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { top: 5, bottom: -5, left: -6, right: 6, near: 0.1, far: 23 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.00022
  sun.shadow.normalBias = 0.018
  const rim = new T.DirectionalLight('#ffeacd', 1.7)
  rim.position.set(-4, 5, -4)
  land.add(hemi, sun, rim)
  const fire = new T.PointLight('#ff4928', 0, 5)
  fire.position.set(-1.6, 1.14, 2.52)
  const catchLight = new T.PointLight('#ffd4ad', 0, 2.4)
  scene.add(fire, catchLight)
  const view = landscape(land)
  const haunt = hauntLake(land)
  scene.fog = land.fog
  dock(scene)
  const tank = holdingTank(scene)
  const pads = lilies(scene)
  const fish = quarry(scene)
  const lostHat = hat(scene)
  const impact = spray(scene)
  const water = lake(scene, renderer, camera, land)
  const float = group(scene)
  const floatWhite = new T.MeshStandardMaterial({ color: '#fff7dd', emissive: '#ffdbc4' })
  const floatRed = new T.MeshStandardMaterial({ color: '#ff3121', emissive: '#ff3013' })
  const thread = flat('#45403b')
  const reflectedThread = new T.Color('#ffe3a3')
  ball(float, floatWhite, 0, 0, 0, 0.109, 0.16, 0.109)
  mesh(float, new T.SphereGeometry(0.112, 24, 16, 0, tau, 0, 1.63), floatRed).scale.y = 1.48
  rod(float, '#292032', [0, 0.127, 0], [0, 0.24, 0], 0.021)
  ring(float, '#4e2631', 0, 0, 0, 0.111, 0.008).rotation.x = PI / 2
  const hook = lure(float)
  hook.scale.setScalar(0.258)
  hook.position.y = -0.212
  rod(float, '#293342', [0, -0.093, 0], [0, -0.228, 0], 0.011)
  const line = rod(scene, thread, [0, 0, 0], [0, 1, 0], 0.007)
  const waving = swimmer(scene),
    far = swimmer(scene),
    catchModel = swimmer(scene)
  waving.root.scale.setScalar(0.69)
  far.root.scale.setScalar(0.55)
  catchModel.root.scale.setScalar(0.76)
  const wakes = fish.friends.people.map(() => ripples(scene))
  const waves = ripples(scene),
    distant = ripples(scene),
    splash = ripples(scene)
  const sparkle = flat('#fffde5')
  const stars = Array.from({ length: 22 }, (_, i) => {
    const star = group(scene, cos(i * 13.4) * 7, 0.074, sin(i * 11.1) * 5 - 4.1)
    ball(star, sparkle, 0, 0, 0, 0.015, 0.089, 0.009)
    ball(star, sparkle, 0, 0, 0, 0.078, 0.015, 0.009)
    return star
  })
  let lastAspect = 0
  function update(game: Game, aspect: number) {
    const t = game.clock,
      elapsed = game.elapsed
    const { stage } = game
    const ending = stage === 'ending'
    const ended = stage === 'ended'
    const free = stage === 'escape' || stage === 'escaped'
    const together = free && game.restoring
    const aboveWater = (stage === 'escaped' ? game.safeTime : elapsed) - game.surfaceTime
    const sequence = ending ? elapsed : -1
    const deposit = stage === 'caught' && !game.finalCatch ? fade(elapsed, 0.57, 1.65) : 0
    const catches = game.tank()
    if ((stage === 'caught' && deposit < 1) || ending) catches.pop()
    tank.onDock(catches, t)
    tank.root.visible = !free && !ended
    const drop = free ? 1 : fade(sequence, finale.cast, finale.hook + 0.12)
    const win = stage === 'land' || stage === 'caught' || ending
    const flight = stage === 'flight'
    const lift = stage === 'land' ? smooth(elapsed / landingTime) : Number(win)
    const portrait = clamp((1.78 - aspect) / 0.75)
    camera.aspect = aspect
    camera.fov = (Math.atan(Math.max(0.393, 0.587 / aspect)) * 360) / PI
    camera.position.set(-0.79 * portrait - 0.51 * lift * (1 - portrait), 3, 6.9 - 0.38 * lift)
    camera.rotation.x = -0.135 - 0.165 * clamp((1.46 - aspect) / 0.97) + 0.021 * lift
    const level = free ? mix(3.46, together ? 0 : 1.17, fade(aboveWater, 0, 3.47)) : game.dread
    const night = fade(level, 1, 5)
    pads.position.y = -0.44 * fade(level, 3, 5)
    pads.visible = level < 5
    ambient(hemi.color, level)
    bounce(hemi.groundColor, level)
    light(sun.color, level)
    outline(rim.color, level)
    haze(fog.color, level)
    fog.density = 0.012 + 0.012 * night
    hemi.intensity = 1.81 - night * 1.12
    sun.intensity = 2.37 - night * 1.82
    rim.intensity = 1.7 + night * 1.98
    fire.intensity = night * (1.68 + 0.21 * sin(t * 3.1) + 0.14 * sin(t * 7))
    sun.position.y = 8 - night * 5
    view(t, level)
    const beast = haunt(t, level, ended || free)
    fish.attach(scene)
    let panic = ending
      ? pullFromDock(elapsed, fish, beast, camera)
      : free
        ? resurface(aboveWater, t, fish, camera)
        : 0
    const rescued = free && game.crew.length > 0
    if (rescued) {
      fish.friends.surface(game.crew, t, aboveWater)
      const settle = fade(aboveWater, 1, 2.75)
      camera.position.z += 0.4 * settle
      fish.fish.position.y += 0.08 * settle
      panic *= 1 - settle
      if (together) {
        const daylight = fade(aboveWater, 0.2, 3.8)
        fish.fish.position.z -= 2.93 * daylight
        fish.fish.position.y += 0.13 * daylight
        camera.position.x -= 0.56 * daylight
        camera.position.y += 0.94 * daylight
        camera.position.z -= 0.36 * daylight
        camera.rotation.x -= 0.048 * daylight
      }
    }
    wakes.forEach((wake, i) => {
      const { x, y, z } = fish.friends.people[i].root.position
      wake(t + i, x, z, rescued && i < game.crew.length ? 0.52 * fade(y, -0.32, -0.13) : 0)
    })
    if (free) impact(finale.splash + (aboveWater < 0.92 ? aboveWater : aboveWater - 1.24), 0.31, -1.6)
    else impact(sequence)
    lostHat.visible = ended || (free && !together)
    fish.rig.visible = !ended
    if (free) {
      lostHat.position.set(2.14 + 0.06 * cos(t * 1.73), 0.038 + 0.036 * sin(t * 2.7), -1.48)
      lostHat.rotation.set(0.081, -0.28 + 0.21 * sin(t), 0.17 * sin(t * 1.8))
    }
    if (ended) {
      // The water is still again. Leave only the hat and the watching eyes.
      camera.position.set(0.82, 1.14, 2.1)
      camera.rotation.x = -0.139
      camera.fov = (Math.atan(Math.max(0.39, 0.34 / aspect)) * 360) / PI
      beast.position.set(0.82, -0.45 + 0.064 * sin(t * 1.6), -10.61)
      lostHat.position.set(0.82, 0.046 + 0.028 * sin(t * 2.7), -2.31)
      lostHat.rotation.set(0.05, -0.21 + 0.23 * sin(t * 0.65), 0.105 * sin(t * 1.8))
    }
    camera.updateProjectionMatrix()
    const windup = 0.737 + game.power * 0.29
    const swing = mix(windup, 0.206, smooth(elapsed / 0.52))
    const angle = flight ? swing : win ? mix(0.24, 1.036, lift) : stage === 'power' ? windup : 0.737
    const end = fish.update(t, angle, lift * (1 - drop), win && !ending, level, panic, drop)
    fish.snare(sequence, beast.localToWorld(v(0, -0.87, 1.67)))
    line.visible = float.visible = !ended && drop < 1
    thread.color.set('#45403b').lerp(reflectedThread, night)
    floatWhite.emissiveIntensity = night * 0.8
    floatRed.emissiveIntensity = night * 0.85
    float.position.copy(end).add(v(0.14 * sin(t * 1.52), -2.36, 0.017))
    const target = v(1.24 + game.power * 1.9, 0.03, -game.distance)
    if (flight) {
      const frac = clamp(elapsed / flightTime)
      float.position.lerp(target, smooth(frac))
      float.position.y += sin(PI * frac) * 2
    }
    if (win) {
      float.position
        .copy(target)
        .lerp(v(-0.042 + 0.063 * sin(t * 3), 2.56 + 0.07 * cos(t * 5), 0.44), lift)
      float.position.y += sin(PI * lift) * 1.71
      float.position.add(v(1.37 * drop, -3.12 * drop * drop, -1.62 * drop))
    }
    const b = float.position.clone().sub(end)
    line.position.copy(end).lerp(float.position, 0.5)
    line.scale.y = b.length()
    line.quaternion.setFromUnitVectors(v(0, 1, 0), b.normalize())
    hook.rotation.y = t * 1.18
    catchLight.intensity = win ? night * 2.15 : 0
    catchLight.position.copy(float.position).add(v(0.47, 0.1, 1.04))
    if (ending) {
      catchLight.intensity = 3.08
      catchLight.position.lerp(fish.mouth().add(v(0.45, 0.58, 0.91)), drop)
    }
    if (ended) {
      catchLight.intensity = 2.1
      catchLight.position.copy(lostHat.position).add(v(0.4, 0.78, 0.69))
    }
    catchModel.root.visible = win && drop < 1 && deposit < 1 && game.catch.releasedOn === undefined
    if (win) {
      catchModel.pose(game.catch.id, t, 1, true)
      catchModel.root.position.copy(float.position).add(v(0.034, -0.694, 0.031))
      catchModel.root.position.lerp(tank.root.position.clone().add(v(0, 0.39, 0)), deposit)
      catchModel.root.position.y += 1.48 * sin(PI * deposit)
      catchModel.root.scale.setScalar(mix(0.76, 0.19, deposit))
      catchModel.root.rotation.z = 0.16 * sin(t * 4.3) + 0.91 * sin(PI * deposit)
      catchModel.root.rotation.y = -0.27 + 0.42 * cos(t * 2.7)
    }
    const wx = 4.2 + portrait * 0.14 + 0.28 * sin(t * 0.71)
    const wz = -3.43 + cos(t * 0.73) * 0.42
    const first = fade(level, 1, 2),
      second = fade(level, 2.4, 3.45)
    waving.root.visible = !free && second < 1
    far.root.visible = !free && first < 1
    waving.root.position.set(wx, -0.247 + sin(t * 3) * 0.06 - second * 0.54, wz)
    waving.root.rotation.y = -0.72 + sin(t * 2) * 0.24
    waving.root.rotation.z = sin(t * 3.1) * 0.18
    waving.pose(0, t * 0.73, 0.7, false, first)
    if (together) waves(t, 0.31, fish.fish.position.z, 1.35)
    else if (free) waves(t, lostHat.position.x, lostHat.position.z, 1.25)
    else waves(t, wx, wz, 1.19 * (1 - second), level)
    const fx = 0.44 + 0.44 * cos(t * 0.64)
    far.root.position.set(fx, -0.214 + sin(t * 2) * 0.04 - first * 0.38, -8.25)
    far.root.rotation.y = 0.35
    far.pose(1, t * 0.64, 0.7, false, fade(level, 0, 1))
    distant(t, fx, -8.25, free ? 0 : 1.1 * (1 - first), level)
    if (free) splash(t, 0.31, fish.fish.position.z, 1.75 + 0.75 * (1 - fade(aboveWater, 1.18, 2.6)))
    else if (ended) splash(t, lostHat.position.x, lostHat.position.z, 1.68, level)
    else if (ending)
      splash(t, 0.34, -3.97, 3.8 * fade(sequence, finale.splash - 0.18, finale.splash + 0.34), level)
    else splash(t, target.x, target.z, flight || stage === 'power' ? 1.42 : 0)
    stars.forEach((star, i) =>
      star.scale.setScalar(Math.max(0, cos(i * 1.3 + t * 2.71)) ** 9 * (1 - fade(level, 0, 2))),
    )
    water(t, aspect !== lastAspect, level)
    lastAspect = aspect
  }
  return { scene, camera, update, fish, tank }
}
