import { lightning, spell } from './magic'
import { Fragments } from './particles'
import * as T from 'three'
import { random, PI, TAU, sin, cos, clamp, texture, group } from './mesh'
const R = Math.random

function arcGeometry() {
  const g = new T.BufferGeometry(),
    v = [],
    uv = [],
    indices = []
  for (let i = 0; i <= 80; i++) {
    const k = i / 80,
      a = (k - 0.5) * 4.83
    for (let j = 0; j <= 1; j++) {
      const r = 1 - (1 - j) * (0.012 + 0.137 * sin(k * PI) ** 0.74)
      v.push(sin(a) * r, 0.028 * sin(12 * a) * j, -cos(a) * r)
      uv.push(k, j)
    }
    if (i > 0) {
      const m = i * 2
      indices.push(m - 2, m - 1, m, m, m - 1, m + 1)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}
function streakTexture() {
  return texture(512, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    for (const [y, a] of [
      [0, 0.05],
      [0.075, 1],
      [0.16, 0.97],
      [0.23, 0.51],
      [0.47, 0.32],
      [1, 0],
    ])
      grad.addColorStop(y, 'rgba(255,255,255,' + a + ')')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 92; i++) {
      g.fillStyle = 'rgba(255,255,255,' + R() * 0.9 + ')'
      g.fillRect(R() * w, R() * h, 8 + R() * 149, R() * 4)
    }
  })
}
function splatterTexture() {
  return texture(128, 128, (g) => {
    const rand = random(23)
    g.fillStyle = '#fff'
    for (let i = 0; i < 80; i++) {
      const a = TAU * rand(),
        r = rand() ** 1.5 * 57
      g.beginPath()
      g.ellipse(64 + r * cos(a), 64 + r * sin(a), 1.7 + rand() * (54 - r) * 0.34, rand() * 5 + 0.4, a, 0, TAU)
      g.fill()
    }
  })
}
export class Effects {
  constructor(scene, assets, settings) {
    this.a = assets
    this.scene = scene
    this.settings = settings
    this.live = []
    this.arcGeo = arcGeometry()
    this.streak = streakTexture()
    this.blood = splatterTexture()
    this.frags = new Fragments(scene, assets)
    this.decals = []
    this.drops = []
    this.instances = new T.InstancedMesh(assets.geo.leaf, assets.mat(0xfefefe, true), 700)
    this.instances.frustumCulled = false
    this.instances.count = 0
    scene.add(this.instances)
    this.dummy = new T.Object3D()
    this.splatMat = new T.MeshBasicMaterial({
      map: this.blood,
      color: 0x760616,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  }
  spawn(geo, mat, x, y, z, duration, frame, disposeGeo = false) {
    const o = new T.Mesh(this.a.geo[geo] || geo, mat)
    o.position.set(x, y, z)
    this.scene.add(o)
    this.live.push({ o, duration, frame, t: 0, disposeGeo })
    frame(o, 0)
    return o
  }
  shine(color, map = null, plus = true) {
    return new T.MeshBasicMaterial({
      color,
      map,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: plus ? T.AdditiveBlending : T.NormalBlending,
    })
  }
  slash(p, color, yaw, combo, r = 2.95, height = 1.1, life = 0.32, tilt = 0.29) {
    const dir = combo % 2 ? -1 : 1
    for (const j of [0, 1, 2]) {
      const radius = r * (1 + j * 0.056)
      this.spawn(
        this.arcGeo,
        this.shine(j === 1 ? 0xffffff : color, this.streak),
        p.x,
        height,
        p.z,
        life,
        (m, u) => {
          m.rotation.set(0.055, yaw + dir * (u - 0.29) * 2.75, tilt * dir, 'YXZ')
          const k = radius * (0.674 + 0.37 * Math.sqrt(u))
          m.scale.set(k, 0.5, k)
          if (j === 1) m.scale.y = 0.1
          m.material.opacity = (1 - u) ** 1.2 * [0.73, 0.23, 0.37][j]
          m.position.y = height + j * 0.04 + 0.07 * sin(u * PI)
        },
      )
    }
  }
  ring(p, color, r, life = 0.46, y = 0.065) {
    this.spawn('ring', this.shine(color), p.x, y, p.z, life, (m, u) => {
      m.rotation.x = -PI / 2
      m.scale.setScalar(0.18 + r * (1 - (1 - u) ** 2))
      m.material.opacity = 1 - u
    })
    this.spawn('ground', this.shine(color, this.a.glow), p.x, y - 0.015, p.z, life, (m, u) => {
      m.rotation.x = -PI / 2
      m.scale.setScalar(r * (1.1 + u))
      m.material.opacity = 0.46 * (1 - u)
    })
  }
  burst(p, color, count = 23, power = 5, height = 1, kind = 'spark', direction = null) {
    for (let i = 0; i < count; i++) {
      const a = direction == null ? R() * TAU : direction + (R() - 0.5) * 2.3,
        v = (0.22 + R()) * power,
        heavy = kind !== 'spark'
      const scale = (0.5 + R()) * (kind === 'wood' ? 0.16 : kind === 'blood' ? 0.055 : 0.032)
      this.drops.push({
        x: p.x,
        y: height,
        z: p.z,
        dx: sin(a) * v,
        dy: power * (R() - 0.08),
        dz: cos(a) * v,
        c: new T.Color(color),
        age: 0,
        duration: heavy ? 1.3 : 0.25 + R() * 0.55,
        scale,
        kind,
      })
    }
  }
  stain(x, z, size) {
    if (!this.settings.blood) return
    const m = this.decals.length < 85 ? new T.Mesh(this.a.geo.ground, this.splatMat) : this.decals.shift()
    m.position.set(x, 0.017 + R() * 0.008, z)
    m.rotation.set(-PI / 2, 0, R() * TAU)
    m.scale.set(size, size * (0.35 + R()), 1)
    this.decals.push(m)
    this.scene.add(m)
  }
  wound(p, fatal, dir) {
    if (!this.settings.blood) return
    this.burst(p, 0xb50f21, fatal ? 43 : 17, fatal ? 5.3 : 4.1, 1.17, 'blood', dir)
    this.burst(p, 0x6f0518, 13, 2.6, 1.05, 'blood')
    this.stain(p.x, p.z, fatal ? 2.65 : 1.2)
  }
  lightning(p, color) {
    lightning(this, p, color)
  }
  spell(p, id, r, ultimate, phase) {
    spell(this, p, id, r, ultimate, phase)
  }
  update(dt) {
    this.frags.update(dt)
    for (let j = this.live.length - 1; j >= 0; j--) {
      const f = this.live[j]
      f.t += dt
      if (f.t >= f.duration) {
        this.scene.remove(f.o)
        if (f.disposeGeo) f.o.geometry.dispose()
        f.o.material.dispose()
        this.live.splice(j, 1)
      } else f.frame(f.o, f.t / f.duration)
    }
    let count = 0
    for (let j = this.drops.length - 1; j >= 0; j--) {
      const b = this.drops[j]
      b.age += dt
      b.x += b.dx * dt
      b.y += b.dy * dt
      b.z += b.dz * dt
      b.dy -= (b.kind === 'spark' ? 9 : 16) * dt
      if (b.age > b.duration || b.y <= 0 || count >= 700 || (b.kind === 'blood' && !this.settings.blood)) {
        if (b.kind === 'blood' && b.y <= 0 && R() < 0.2) this.stain(b.x, b.z, 0.21 + R() * 0.47)
        this.drops.splice(j, 1)
        continue
      }
      const m = this.dummy,
        q = b.scale * (1 - b.age / b.duration)
      m.position.set(b.x, b.y, b.z)
      m.rotation.set(Math.atan2(b.dy, Math.hypot(b.dx, b.dz)), Math.atan2(b.dx, b.dz), b.age * 5)
      m.scale.set(q, q, b.kind === 'wood' ? q * 2.6 : q * 4.6)
      m.updateMatrix()
      this.instances.setMatrixAt(count, m.matrix)
      this.instances.setColorAt(count++, b.c)
    }
    this.splatMat.visible = this.settings.blood
    this.instances.count = count
    this.instances.instanceMatrix.needsUpdate = true
    if (count) this.instances.instanceColor.needsUpdate = true
  }
  dispose() {
    this.wavePattern?.dispose()
    this.arcGeo.dispose()
    this.streak.dispose()
    this.blood.dispose()
    this.splatMat.dispose()
  }
}
