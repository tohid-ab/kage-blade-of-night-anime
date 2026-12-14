import * as T from 'three'
export const { PI, sin, cos, abs, sqrt, max, min, atan2, hypot } = Math,
  TAU = PI * 2
export const clamp = (x, a, b) => max(a, min(x, b))
export const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
export function random(seed = 235) {
  let state = seed
  return () => ((state = (Math.imul(1664525, state) + 1013904223) | 0) >>> 0) / 4294967296
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function texture(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export function radial() {
  return texture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [k, a] of [
      [0, 1],
      [0.12, 0.82],
      [0.36, 0.38],
      [0.68, 0.098],
      [1, 0],
    ])
      grad.addColorStop(k, 'rgba(255,255,255,' + a + ')')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
}
export class Assets {
  constructor() {
    this.geo = {
      grass: new T.ConeGeometry(1, 1, 3, 1, true),
      box: new T.BoxGeometry(),
      rock: new T.DodecahedronGeometry(1),
      leaf: new T.IcosahedronGeometry(1, 0),
      bush: new T.IcosahedronGeometry(1, 1),
      cone: new T.ConeGeometry(1, 1, 8),
      tube: new T.CylinderGeometry(1, 1, 1, 10),
      stake: new T.CylinderGeometry(0.55, 1, 1, 7),
      ball: new T.SphereGeometry(1, 14, 9),
      ground: new T.PlaneGeometry(),
      ring: new T.RingGeometry(0.965, 1, 72),
      spot: new T.CircleGeometry(1, 48),
    }
    this.mats = new Map()
    this.glow = radial()
  }
  mat(c, flat = false) {
    if (c?.isMaterial) return c
    const key = c + ':' + flat
    if (!this.mats.has(key))
      this.mats.set(
        key,
        flat ? new T.MeshBasicMaterial({ color: c }) : new T.MeshLambertMaterial({ color: c }),
      )
    return this.mats.get(key)
  }
  shape(parent, name, c, x, y, z, w, h, d, flat = false) {
    const mesh = new T.Mesh(this.geo[name] || name, this.mat(c, flat))
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  shade(parent, r, opacity = 0.8, c = 0x010512) {
    const mat = new T.MeshBasicMaterial({
      map: this.glow,
      color: c,
      transparent: true,
      depthWrite: false,
      opacity,
    })
    const m = this.shape(parent, 'ground', mat, 0, 0.029, 0, r * 2, r * 1.55, 1)
    m.rotation.x = -PI / 2
    return m
  }
  dispose(scene) {
    const used = new Set()
    const clear = (r) => {
      if (!used.has(r)) {
        r.dispose()
        used.add(r)
      }
    }
    scene.traverse((o) => {
      if (o.isInstancedMesh) clear(o)
      if (o.geometry) clear(o.geometry)
      if (o.material) {
        if (o.material.map) clear(o.material.map)
        clear(o.material)
      }
    })
    Object.values(this.geo).forEach(clear)
    this.mats.forEach(clear)
    clear(this.glow)
  }
}
