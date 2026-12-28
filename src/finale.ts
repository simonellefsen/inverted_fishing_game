import * as T from 'three'
import { fade } from './atmosphere'
import { finale as cue } from './game'
import { angler } from './angler'
import { rescuers } from './rescuers'
import { ball, clamp, cos, curve, flat, group, mix, random, ring, rod, sin, tau, v } from './shape'

// Keep one actor and hook across both cameras. The hook's origin is its sharp
// point, so the barb stays seated in the lip through every roll of the fish.
export function quarry(scene: T.Scene) {
  const actor = angler(scene)
  const { rig, fish, cap } = actor
  const friends = rescuers(rig, fish)
  const trap = group(rig)
  const hook = group(trap)
  const silver = new T.MeshStandardMaterial({
    color: '#fff4ce',
    emissive: '#c98466',
    roughness: 0.23,
    metalness: 0.36,
  })
  const point = flat('#fff1ce')
  curve(
    hook,
    silver,
    [
      [0.036, -0.13, 0],
      [0.091, -0.258, 0],
      [0.245, -0.313, 0],
      [0.412, -0.218, 0],
      [0.458, 0.008, 0],
      [0.458, 0.29, 0],
    ],
    0.039,
  )
  rod(hook, point, [0.05, -0.168, 0], [0, 0, 0], 0.057, 0.002)
  rod(hook, point, [0.03, -0.068, 0], [0.117, -0.118, 0], 0.028, 0.002)
  ring(hook, silver, 0.458, 0.355, 0, 0.069, 0.02)
  ball(hook, flat('#ff2616'), 0.458, 0.154, 0, 0.121, 0.148, 0.12)
  ball(hook, point, 0.432, 0.19, 0.102, 0.028, 0.041, 0.02)
  const cord = flat('#ffae78')
  const thread = rod(trap, cord, [0, 0, 0], [0, 1, 0], 0.015)
  const loose = rod(trap, cord, [0, 0, 0], [0, 1, 0], 0.015)
  const cutPoint = v(),
    hookStart = v()
  let hookAngle = 0
  const burst = group(trap)
  const cyan = flat('#78fffa')
  for (let i = 0; i < 14; i++) {
    const ray = group(burst)
    ray.rotation.z = (i * tau) / 14
    ball(ray, i % 2 ? point : cyan, 0, 0.27 + (i % 3) * 0.051, 0, 0.013, 0.112, 0.019)
  }
  function stretch(part: T.Mesh, a: T.Vector3, b: T.Vector3) {
    part.position.copy(a).lerp(b, 0.5)
    part.scale.y = a.distanceTo(b)
    part.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())
  }
  function attach(world: T.Scene, size = 1) {
    if (rig.parent !== world) world.add(rig)
    rig.visible = true
    friends.root.visible = false
    trap.visible = false
    fish.position.set(-2.36, 1.66, 0.61)
    fish.scale.setScalar(size)
    fish.rotation.set(0, -0.336, 0)
    cap.visible = true
  }
  function snare(time: number, anchor: T.Vector3, glint = false) {
    trap.visible = time >= cue.cast
    if (!trap.visible) return
    const u = clamp((time - cue.cast) / (cue.hook - cue.cast))
    const arc = 4 * u * (1 - u)
    hook.position.copy(anchor).lerp(actor.mouth(), u)
    hook.position.y += arc * 1.02
    hook.position.x += arc * 1.84
    hook.rotation.z =
      1.4 * arc - 0.65 * fade(time, cue.hook, cue.pull) - 0.56 * fade(time, cue.pull, cue.splash)
    hook.scale.setScalar(fish.scale.x * (1 + 0.9 * arc))
    const eye = hook.localToWorld(v(0.458, 0.355, 0))
    loose.visible = burst.visible = false
    hook.visible = thread.visible = true
    cord.color.set(glint ? '#9bffff' : '#ffae78')
    stretch(thread, eye, anchor)
    cutPoint.copy(eye).lerp(anchor, 0.43)
    hookStart.copy(hook.position)
    hookAngle = hook.rotation.z
  }
  // Start at the last displayed hook pose. Each half recoils in a different
  // direction, and the freed barb tumbles out of frame under its own weight.
  function sever(age: number, anchor: T.Vector3) {
    trap.visible = age < 1.46
    if (!trap.visible) return
    const recoil = fade(age, 0, 0.48)
    hook.position.copy(hookStart).add(v(0.82 * age, 0.54 * age - 2.85 * age * age, 0.51 * age))
    hook.rotation.z = hookAngle + 5.9 * age
    const eye = hook.localToWorld(v(0.458, 0.355, 0))
    const shortEnd = cutPoint.clone().lerp(eye, recoil * 0.83)
    shortEnd.y += 0.36 * recoil
    stretch(thread, eye, shortEnd)
    loose.visible = age < 0.48
    stretch(loose, cutPoint.clone().lerp(anchor, recoil), anchor)
    burst.visible = age < 0.36
    burst.position.copy(cutPoint)
    burst.rotation.z = age * 0.96
    burst.scale.setScalar(0.74 + 1.36 * sin(Math.PI * clamp(age / 0.36)))
    for (const ray of burst.children) ray.scale.x = 1 - fade(age, 0.1, 0.36)
    cord.color.set(age < 0.23 ? '#cfffff' : '#ffae78')
  }
  return { ...actor, attach, snare, sever, cutPoint, friends }
}

export type Quarry = ReturnType<typeof quarry>

// The creature sinks first. The angler resists for a beat, then flies off the
// dock in a ballistic arc, hitting the surface on the splash cue.
export function pullFromDock(time: number, actor: Quarry, beast: T.Group, camera: T.PerspectiveCamera) {
  const strike = fade(time, cue.hook - 0.03, cue.hook + 0.09)
  const zoom = fade(time, 0, 2.38)
  const dive = fade(time, 2.63, 4.24)
  const track = fade(time, cue.pull - 0.1, cue.splash + 0.24)
  const tug = Math.max(0, time - cue.pull)
  const stretch = fade(time, cue.hook, cue.pull)
  const { fish } = actor
  beast.position.x += 1.7 * fade(time, 0, 1.53)
  beast.position.y += 0.37 * zoom - 6.63 * dive
  beast.position.z += 1.5 * zoom
  fish.position.x += 0.26 * stretch + 1.91 * tug
  fish.position.z -= 0.28 * stretch + 3.36 * tug
  fish.position.y += tug * (3.45 - 3.71 * tug) + strike * 0.056 * sin(19 * time)
  fish.rotation.y += 0.48 * track
  fish.rotation.z = strike * (0.092 * sin(25 * time) - 0.25 * stretch) - 0.86 * track
  fish.rotation.x = strike * 0.15 * sin(11 * time)
  camera.position.lerp(v(-1.61, 2.31, 4.61), zoom).lerp(v(0.35, 1.48, 2.12), track)
  camera.position.y += 0.96 * sin(Math.PI * clamp((time - cue.pull) / (cue.splash - cue.pull)))
  camera.rotation.x = mix(mix(camera.rotation.x, -0.115, zoom), -0.159, track)
  return strike
}

// Breach beside the drifting hat, drop back in, then tread water.
export function resurface(age: number, t: number, actor: Quarry, camera: T.PerspectiveCamera) {
  const leap = clamp(age / 1.26)
  const settle = fade(age, 1.2, 2.88)
  const { fish, cap } = actor
  cap.visible = false
  fish.scale.setScalar(0.94)
  fish.position.set(
    0.31,
    -0.02 - 0.58 * (1 - leap) + 6.72 * leap * (1 - leap) + 0.39 * settle + 0.065 * sin(3.26 * t),
    -1.6,
  )
  fish.rotation.set(
    0.055 * sin(t * 4),
    -0.82 - 0.3 * settle + 0.12 * sin(t * 1.52),
    1.08 * (1 - fade(age, 0, 1.05)) - 0.11 + 0.17 * settle + 0.061 * sin(t * 3),
  )
  camera.position.set(0.87, 1.24, 4.35 - 0.67 * settle)
  camera.rotation.x = -0.104 * fade(age, 0.65, 2.76)
  camera.fov = (Math.atan(Math.max(0.386, 0.428 / camera.aspect)) * 360) / Math.PI
  return 1 - 0.55 * settle
}

export function spray(scene: T.Scene) {
  const root = group(scene)
  const rng = random(93)
  const foam = flat('#ffb198')
  const drops = Array.from({ length: 64 }, () => {
    const a = rng() * tau
    const speed = rng() * 3.6 + 1
    const size = rng() * 0.06 + 0.017
    const drop = ball(root, foam, 0, 0, 0, size, size * 2.1, size)
    drop.rotation.z = -cos(a) * 0.46
    drop.castShadow = false
    return { drop, vx: speed * cos(a), vz: speed * sin(a), vy: 2.1 + rng() * 5.4 }
  })
  return (time: number, x = 0.34, z = -3.97) => {
    root.position.set(x, 0, z)
    const t = time - cue.splash + 0.12
    root.visible = t > 0 && t < 0.7
    if (root.visible)
      for (const { drop, vx, vy, vz } of drops) drop.position.set(vx * t, (vy - 6 * t) * t, vz * t)
  }
}
