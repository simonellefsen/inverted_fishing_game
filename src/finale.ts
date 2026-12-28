import * as T from 'three'
import { fade } from './atmosphere'
import { finale as cue } from './game'
import { angler } from './angler'
import { ball, clamp, cos, curve, flat, group, mix, random, ring, rod, sin, tau, v } from './shape'

// Keep one actor and hook across both cameras. The hook's origin is its sharp
// point, so the barb stays seated in the lip through every roll of the fish.
export function quarry(scene: T.Scene) {
  const actor = angler(scene)
  const { rig, fish, cap } = actor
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
  const thread = rod(trap, flat('#ffae78'), [0, 0, 0], [0, 1, 0], 0.015)
  function attach(world: T.Scene, size = 1) {
    if (rig.parent !== world) world.add(rig)
    rig.visible = true
    trap.visible = false
    fish.position.set(-2.36, 1.66, 0.61)
    fish.scale.setScalar(size)
    fish.rotation.set(0, -0.336, 0)
    cap.visible = true
  }
  function snare(time: number, anchor: T.Vector3) {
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
    thread.position.copy(eye).lerp(anchor, 0.5)
    thread.scale.y = eye.distanceTo(anchor)
    thread.quaternion.setFromUnitVectors(v(0, 1, 0), anchor.clone().sub(eye).normalize())
  }
  return { ...actor, attach, snare }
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

export function spray(scene: T.Scene) {
  const root = group(scene, 0.34, 0, -3.97)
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
  return (time: number) => {
    const t = time - cue.splash + 0.12
    root.visible = t > 0 && t < 0.7
    if (root.visible)
      for (const { drop, vx, vy, vz } of drops) drop.position.set(vx * t, (vy - 6 * t) * t, vz * t)
  }
}
