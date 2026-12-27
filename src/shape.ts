import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const { sin, cos, PI } = Math
export const tau = PI * 2
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export type Point = [number, number, number]
export type Paint = string | T.Material
import { clamp } from './math'
export { clamp, mix } from './math'
export function smooth(x: number) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
export function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

const paints = new Map<string, T.Material>()
export function paint(p: Paint) {
  if (typeof p !== 'string') return p
  let m = paints.get(p)
  if (!m) {
    m = new T.MeshStandardMaterial({ color: p, roughness: 0.82 })
    paints.set(p, m)
  }
  return m
}
export const flat = (color: string) => new T.MeshBasicMaterial({ color })
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function mesh(parent: T.Object3D, geometry: T.BufferGeometry, p: Paint, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, paint(p))
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}
const sphere = new T.SphereGeometry(1, 32, 20)
const cube = new T.BoxGeometry()
export function ball(p: T.Object3D, c: Paint, x: number, y: number, z: number, a: number, b = a, d = a) {
  const m = mesh(p, sphere, c, x, y, z)
  m.scale.set(a, b, d)
  return m
}
export function box(
  p: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
  r = 0,
) {
  const m = mesh(p, r ? new RoundedBoxGeometry(a, b, d, 2, r) : cube, c, x, y, z)
  if (!r) m.scale.set(a, b, d)
  return m
}
const up = v(0, 1, 0)
export function rod(p: T.Object3D, c: Paint, from: Point, to: Point, r: number, tip = r, sides = 12) {
  const a = v(...from),
    b = v(...to),
    mid = a.clone().lerp(b, 0.5)
  const m = mesh(p, new T.CylinderGeometry(tip, r, a.distanceTo(b), sides), c, mid.x, mid.y, mid.z)
  m.quaternion.setFromUnitVectors(up, b.sub(a).normalize())
  return m
}
export function curve(p: T.Object3D, c: Paint, pts: Point[], r: number, segments = 24) {
  const path = new T.CatmullRomCurve3(pts.map((pt) => v(...pt)))
  return mesh(p, new T.TubeGeometry(path, segments, r, 8), c)
}
export function ring(p: T.Object3D, c: Paint, x: number, y: number, z: number, r: number, t: number) {
  return mesh(p, new T.TorusGeometry(r, t, 8, 48), c, x, y, z)
}
export function tint(g: T.BufferGeometry, fn: (x: number, y: number, z: number) => T.Color) {
  const pos = g.getAttribute('position'),
    colors = []
  for (let i = 0; i < pos.count; i++) colors.push(...fn(pos.getX(i), pos.getY(i), pos.getZ(i)).toArray())
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return g
}
// Static scenery shares a single vertex-colored draw call per batch.
export function bake(root: T.Group, lit = true, shadow = false) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const pieces: T.BufferGeometry[] = []
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const g: T.BufferGeometry = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, obj.matrixWorld))
    g.deleteAttribute('uv')
    if (!g.getAttribute('color')) tint(g, () => obj.material.color)
    pieces.push(g)
  })
  root.clear()
  const mat = lit
    ? new T.MeshLambertMaterial({ vertexColors: true })
    : new T.MeshBasicMaterial({ vertexColors: true })
  const m = mesh(root, mergeGeometries(pieces), mat)
  m.castShadow = m.receiveShadow = shadow
  return m
}
