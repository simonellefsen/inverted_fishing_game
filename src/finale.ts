import { motion, sprayVelocity, sprayPositions } from './simulation'
import * as T from 'three'
import { fade } from './atmosphere'
import { finale as cue } from './game'
import { angler } from './angler'
import { rescuers } from './rescuers'
import { ball, curve, flat, group, mix, random, ring, rod, tau, v } from './shape'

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
    const p = motion.snag(time)
    hook.position.copy(anchor).lerp(actor.mouth(), p.u)
    hook.position.y += p.dy
    hook.position.x += p.dx
    hook.rotation.z = p.angle
    hook.scale.setScalar(fish.scale.x * p.scale)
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
    const p = motion.sever(age)
    const { recoil } = p
    hook.position.copy(hookStart).add(v(p.x, p.y, p.z))
    hook.rotation.z = hookAngle + p.spin
    const eye = hook.localToWorld(v(0.458, 0.355, 0))
    const shortEnd = cutPoint.clone().lerp(eye, recoil * 0.83)
    shortEnd.y += 0.36 * recoil
    stretch(thread, eye, shortEnd)
    loose.visible = age < 0.48
    stretch(loose, cutPoint.clone().lerp(anchor, recoil), anchor)
    burst.visible = age < 0.36
    burst.position.copy(cutPoint)
    burst.rotation.z = age * 0.96
    burst.scale.setScalar(p.flash)
    for (const ray of burst.children) ray.scale.x = 1 - fade(age, 0.1, 0.36)
    cord.color.set(age < 0.23 ? '#cfffff' : '#ffae78')
  }
  return { ...actor, attach, snare, sever, cutPoint, friends }
}

export type Quarry = ReturnType<typeof quarry>

// The creature sinks first. The angler resists for a beat, then flies off the
// dock in a ballistic arc, hitting the surface on the splash cue.
export function pullFromDock(time: number, actor: Quarry, beast: T.Group, camera: T.PerspectiveCamera) {
  const p = motion.pull(time)
  const { strike, zoom, track } = p
  const { fish } = actor
  beast.position.add(v(p.beast_x, p.beast_y, p.beast_z))
  fish.position.add(v(p.x, p.y, p.z))
  fish.rotation.set(p.pitch, fish.rotation.y + p.yaw, p.roll)
  camera.position.lerp(v(-1.61, 2.31, 4.61), zoom).lerp(v(0.35, 1.48, 2.12), track)
  camera.position.y += p.camera_y
  camera.rotation.x = mix(mix(camera.rotation.x, -0.115, zoom), -0.159, track)
  return strike
}

// Breach beside the drifting hat, drop back in, then tread water.
export function resurface(age: number, t: number, actor: Quarry, camera: T.PerspectiveCamera) {
  const p = motion.breach(age, t)
  actor.cap.visible = false
  actor.fish.scale.setScalar(0.94)
  actor.fish.position.set(0.31, p.y, -1.6)
  actor.fish.rotation.set(p.pitch, p.yaw, p.roll)
  camera.position.set(0.87, 1.24, p.camera_z)
  camera.rotation.x = p.camera_pitch
  camera.fov = (Math.atan(Math.max(0.386, 0.428 / camera.aspect)) * 360) / Math.PI
  return p.panic
}

export function spray(scene: T.Scene) {
  const root = group(scene)
  const rng = random(93)
  const foam = flat('#ffb198')
  const drops = Array.from({ length: sprayVelocity.length / 3 }, (_, i) => {
    const p = motion.spray(rng(), rng(), rng(), rng())
    const drop = ball(root, foam, 0, 0, 0, p.size, p.size * 2.1, p.size)
    drop.rotation.z = p.angle
    drop.castShadow = false
    sprayVelocity.set([p.vx, p.vy, p.vz], i * 3)
    return drop
  })
  return (time: number, x = 0.34, z = -3.97) => {
    root.position.set(x, 0, z)
    const t = time - cue.splash + 0.12
    root.visible = t > 0 && t < 0.7
    if (root.visible) {
      const points = sprayPositions(t)
      drops.forEach((drop, i) => drop.position.fromArray(points, 3 * i))
    }
  }
}
