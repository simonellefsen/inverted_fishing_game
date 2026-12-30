import * as T from 'three'
import { bake, ball, box, curve, ring, rod } from './shape'

// Clone baked pieces, sharing their geometry across the lake and the tank.
const wardrobe = new Map<string, T.Group[]>()
const ivory = '#fff7d8',
  ink = '#152038',
  gold = '#ffbc26',
  coral = '#ff5036',
  mint = '#49edd6'
function tailor(job: string, fin: string) {
  const hat = new T.Group(),
    chest = new T.Group(),
    foot = new T.Group()
  // Fan-shaped cheek fins, gill stripes and split caudal flippers.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const ray = ball(
        hat,
        i === 1 ? ivory : fin,
        s * 0.316,
        0.043 - i * 0.055,
        -0.02,
        0.113,
        0.038,
        0.045,
      )
      ray.rotation.z = s * (0.63 - i * 0.49)
      ball(
        hat,
        fin,
        s * (0.184 - i * 0.013),
        -0.045 - i * 0.032,
        0.166 + i * 0.004,
        0.032,
        0.009,
        0.012,
      ).rotation.z = s * 0.31
    }
    ball(foot, fin, s * 0.054, -0.41, 0.148, 0.063, 0.048, 0.155).rotation.y = s * 0.47
    ball(foot, ivory, s * 0.067, -0.37, 0.17, 0.012, 0.014, 0.086).rotation.y = s * 0.47
  }
  function spectacles(color: string) {
    for (const s of [-1, 1]) ring(hat, color, s * 0.104, 0.047, 0.259, 0.095, 0.013)
    box(hat, color, 0, 0.063, 0.266, 0.05, 0.021, 0.015)
  }
  switch (job) {
    case 'Businessman':
      spectacles(ink)
      ball(hat, ink, 0, 0.27, 0, 0.347, 0.032, 0.319)
      rod(hat, ink, [0, 0.27, 0], [0, 0.44, 0], 0.236, 0.202, 18)
      rod(hat, coral, [0, 0.3, 0], [0, 0.34, 0], 0.238, 0.23, 18)
      for (const s of [-1, 1])
        box(chest, ivory, s * 0.058, 0.187, 0.134, 0.074, 0.204, 0.023).rotation.z = -s * 0.48
      box(chest, coral, 0, 0.034, 0.165, 0.058, 0.239, 0.027).rotation.z = 0.08
      box(chest, coral, 0, 0.17, 0.166, 0.064, 0.064, 0.03).rotation.z = 0.78
      break
    case 'Nurse':
      box(hat, ivory, 0, 0.313, 0.031, 0.51, 0.189, 0.381, 0.043)
      ball(hat, ivory, 0, 0.26, 0, 0.288, 0.064, 0.283)
      // A heart on the cap and a stethoscope around the neck.
      for (const s of [-1, 1])
        ball(hat, coral, s * 0.032, 0.34, 0.23, 0.041, 0.067, 0.016).rotation.z = -s * 0.69
      curve(
        chest,
        ink,
        [
          [-0.14, 0.24, 0.1],
          [-0.098, 0.041, 0.156],
          [0, 0.012, 0.167],
          [0.088, 0.058, 0.157],
          [0.114, 0.237, 0.104],
        ],
        0.015,
      )
      ball(chest, ivory, 0, 0.003, 0.17, 0.052, 0.052, 0.015)
      ball(chest, ink, 0, 0.003, 0.185, 0.032, 0.032, 0.009)
      break
    case 'Firefighter':
    case 'Engineer': {
      const fire = job === 'Firefighter',
        color = fire ? coral : gold
      ball(hat, color, 0, 0.235, 0, 0.332, 0.044, 0.358)
      ball(hat, color, 0, 0.24, -0.02, 0.286, 0.232, 0.287)
      ball(hat, fire ? '#ab171e' : '#f18c05', 0, 0.273, -0.013, 0.051, 0.23, 0.29)
      box(hat, fire ? gold : ink, 0, 0.323, 0.269, 0.143, 0.132, 0.033, 0.026)
      if (fire) ball(hat, coral, 0, 0.32, 0.294, 0.033, 0.048, 0.019)
      else spectacles('#124456')
      for (const s of [-1, 1]) {
        box(chest, fire ? gold : ivory, s * 0.133, 0.094, 0.12, 0.034, 0.33, 0.019).rotation.z =
          -s * 0.11
        if (!fire) box(chest, ink, s * 0.075, 0.086, 0.146, 0.039, 0.096, 0.018).rotation.z = -s * 0.63
      }
      ball(chest, fire ? gold : ivory, 0, -0.071, 0, 0.239, 0.035, 0.157)
      break
    }
    case 'Athlete':
      ball(hat, '#aa41fc', 0, 0.197, -0.03, 0.295, 0.192, 0.294)
      ball(hat, mint, 0, 0.186, 0, 0.313, 0.051, 0.31)
      spectacles('#29c8f1')
      for (const s of [-1, 1])
        box(chest, ivory, s * 0.069, 0.17, 0.14, 0.037, 0.27, 0.026).rotation.z = -s * 0.54
      ball(chest, gold, 0, 0.008, 0.179, 0.088, 0.088, 0.021)
      ring(chest, '#ffec70', 0, 0.008, 0.199, 0.063, 0.009)
      break
    case 'Professor':
      spectacles(ink)
      box(hat, ink, 0, 0.386, 0, 0.564, 0.059, 0.564).rotation.y = 0.55
      ball(hat, ink, 0, 0.292, 0, 0.269, 0.106, 0.251)
      rod(hat, gold, [0.324, 0.399, 0.06], [0.35, 0.17, 0.08], 0.012)
      ball(hat, gold, 0.35, 0.17, 0.08, 0.032, 0.062, 0.032)
      for (const s of [-1, 1])
        ball(chest, mint, s * 0.067, 0.177, 0.149, 0.081, 0.055, 0.03).rotation.z = 0.24 * s
      ball(chest, gold, 0, 0.177, 0.175, 0.038)
      break
  }
  for (const part of [hat, chest, foot]) bake(part)
  return [hat, chest, foot, foot]
}

export function outfits(head: T.Group, body: T.Group, feet: T.Group[]) {
  const anchors = [head, body, ...feet]
  let current = '',
    pieces: T.Group[] = []
  return (job: string, fin?: string) => {
    if (current === job) return
    current = job
    for (const mesh of pieces) mesh.removeFromParent()
    if (!fin) {
      pieces = []
      return
    }
    if (!wardrobe.has(job)) wardrobe.set(job, tailor(job, fin))
    pieces = wardrobe.get(job)!.map((template, i) => {
      const part = template.clone()
      anchors[i].add(part)
      return part
    })
  }
}
