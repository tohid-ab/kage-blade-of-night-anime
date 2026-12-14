import * as T from 'three'

export class Fragments {
  constructor(scene, assets) {
    this.pieces = []
    this.mesh = new T.InstancedMesh(assets.geo.box, assets.mat(0xfafafa), 180)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    scene.add(this.mesh)
    this.o = new T.Object3D()
  }
  split(prop, origin) {
    const R = Math.random,
      angle = Math.atan2(prop.x - origin.x, prop.z - origin.z)
    for (let i = 0; i < (prop.fence ? 8 : 13); i++) {
      const len = (prop.fence ? 1.3 : 0.85) * (0.38 + R())
      const h = 0.09 + R() * 0.08
      const a = angle + (R() - 0.5) * 2.75,
        v = 1 + R() * 5.3
      this.pieces.push({
        x: prop.x + R() - 0.5,
        z: prop.z + R() - 0.5,
        y: 0.32 + R() * 0.96,
        vx: Math.sin(a) * v,
        vy: 2 + R() * 4.4,
        vz: Math.cos(a) * v,
        age: 0,
        pitch: R() * 3,
        yaw: R() * 6,
        spin: R() * 20 - 10,
        w: 0.08 + R() * 0.2,
        h,
        len,
        c: new T.Color([0x864324, 0x9a4b24, 0xe29954, 0x703918][i % 4]),
      })
    }
    if (this.pieces.length > 180) this.pieces.splice(0, this.pieces.length - 180)
  }
  update(dt) {
    const o = this.o,
      m = this.mesh
    let count = 0
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i]
      p.age += dt
      if (p.age > 6) {
        this.pieces.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.z += p.vz * dt
      p.vy -= 15.8 * dt
      p.y += p.vy * dt
      if (p.y < p.h * 0.5) {
        p.y = p.h * 0.5
        p.vy = Math.abs(p.vy) * 0.32
        p.vx *= 0.64
        p.vz *= 0.64
        p.spin *= 0.5
        p.pitch *= 0.6
      }
      p.pitch += p.spin * dt
      p.yaw += p.spin * 0.4 * dt
      o.position.set(p.x, p.y, p.z)
      o.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
      o.scale.set(p.w, p.h, p.len).multiplyScalar(Math.min(1, 6 - p.age))
      o.updateMatrix()
      m.setMatrixAt(count, o.matrix)
      m.setColorAt(count, p.c)
      count++
    }
    m.count = count
    m.instanceMatrix.needsUpdate = true
    if (count) m.instanceColor.needsUpdate = true
  }
}
