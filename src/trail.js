import * as T from 'three'

// Maintain a short time window of blade positions. Both edges are transformed
// from local space, so the trail stays attached during turns and lunges.
export class Trail {
  constructor(scene) {
    this.history = []
    const count = 24
    const geom = new T.BufferGeometry()
    this.points = new T.BufferAttribute(new Float32Array(count * 6), 3)
    this.colors = new T.BufferAttribute(new Float32Array(count * 6), 3)
    const faces = []
    for (let i = 2; i < count * 2; i += 2) faces.push(i - 2, i - 1, i, i, i - 1, i + 1)
    geom.setAttribute('position', this.points)
    geom.setAttribute('color', this.colors)
    geom.setIndex(faces)
    this.mesh = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
  }
  update(t, actor, active, color) {
    if (actor !== this.actor) {
      this.actor = actor
      this.history.length = 0
    }
    const h = this.history
    while (h.length && (h.length >= 24 || t - h.at(-1).t > 0.135)) h.pop()
    if (active) {
      actor.blade.updateWorldMatrix(true, false)
      const m = actor.blade.matrixWorld
      h.unshift({
        t,
        start: new T.Vector3(0, 0, -0.67).applyMatrix4(m),
        end: new T.Vector3(0, 0.084, -1.595).applyMatrix4(m),
      })
    }
    this.mesh.visible = h.length > 1
    if (!this.mesh.visible) return
    const c = new T.Color(color)
    for (const [i, item] of h.entries()) {
      const power = (1 - (t - item.t) / 0.135) ** 2
      this.points.setXYZ(2 * i, ...item.start)
      this.points.setXYZ(2 * i + 1, ...item.end)
      this.colors.setXYZ(2 * i, 0, 0, 0)
      this.colors.setXYZ(2 * i + 1, power * c.r, power * c.g, power * c.b)
    }
    this.mesh.geometry.setDrawRange(0, (h.length - 1) * 6)
    this.points.needsUpdate = this.colors.needsUpdate = true
  }
}
