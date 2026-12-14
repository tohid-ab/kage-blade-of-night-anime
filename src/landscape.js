import * as T from 'three'
import { cos, sin, PI, TAU, random } from './mesh'

// A hip roof with four swept corners, a rolled ridge on each tile and a deep fascia.
export function tiledRoof() {
  const pos = [],
    uv = [],
    tri = [],
    colors = []
  const columns = 72,
    rows = 9
  for (let face = 0; face < 4; face++) {
    const a = face * PI * 0.5,
      offset = pos.length / 3
    for (let j = 0; j <= rows + 1; j++)
      for (let i = 0; i <= columns; i++) {
        const u = (i / columns) * 2 - 1,
          t = Math.max(0, j - 1) / rows
        const z = 0.5 * (1 - 0.95 * t),
          x = z * u
        const ridge = 0.03 * (1 + cos(i * PI * 0.667)) * (1 - t)
        const y = t ** 1.65 + Math.pow(u, 6) * 0.28 * (1 - t) ** 3 + ridge - (j ? 0 : 0.185)
        pos.push(x * cos(a) - z * sin(a), y, x * sin(a) + z * cos(a))
        uv.push((u + 1) * 2, t * 1.8)
        const b = j === 0 ? 0.45 : 0.76 + 0.2 * sin(i * 2.09) + 0.035 * j
        colors.push(b, b, b)
        if (i && j) {
          const n = offset + j * (columns + 1) + i
          tri.push(n - columns - 2, n - columns - 1, n, n - columns - 2, n, n - 1)
        }
      }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(tri)
  g.computeVertexNormals()
  return g
}
export function mountain() {
  const g = new T.ConeGeometry(1, 1, 32, 18),
    a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const ridges =
      sin(x * 15 + y * 7 + z * 13) * 0.076 + cos(z * 23 + y * 3) * 0.045 + sin(z * 7 + x * 8) * 0.135
    a.setXYZ(i, x + 0.29 * y, y + ridges, z + 0.14 * y)
  }
  g.computeVertexNormals()
  return g
}
export function crown() {
  const g = new T.PlaneGeometry(1, 1, 3, 2)
  const pos = g.attributes.position
  for (let j = 0; j < pos.count; j++) pos.setZ(j, 0.24 - pos.getX(j) ** 2 - 0.6 * pos.getY(j) ** 2)
  g.computeVertexNormals()
  return g
}
export function forest(add, shade, block) {
  const rand = random(8291)
  const vec = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const rotation = new T.Euler(),
    q = new T.Quaternion()
  function limb(x, y, z, xx, yy, zz, r, color) {
    vec.set(xx - x, yy - y, zz - z)
    const len = vec.length()
    rotation.setFromQuaternion(q.setFromUnitVectors(up, vec.normalize()))
    add(
      'stake',
      color,
      (x + xx) * 0.5,
      (y + yy) * 0.5,
      (z + zz) * 0.5,
      r,
      len * 1.06,
      r,
      rotation.x,
      rotation.y,
      rotation.z,
    )
  }
  function maple(x, z, h, pink = false) {
    const wood = 0x674030
    block(x, z, 0.058 * h)
    shade(x, z, h * 0.67)
    const lean = h * (rand() - 0.5) * 0.16
    limb(x, -0.27, z, x + lean, h * 0.36, z, 0.056 * h, wood)
    limb(x + lean, h * 0.34, z, x, h * 0.67, z, 0.037 * h, wood)
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6
      limb(x, 0.15, z, x + h * 0.13 * sin(a), -0.12, z + h * 0.13 * cos(a), h * 0.037, wood)
    }
    const colors = pink ? [0xdf6a9a, 0xf7b5d5, 0xffdeef] : [0xb9201e, 0xfd4223, 0xff8528]
    for (let j = 0; j < 10; j++) {
      const a = 2.4 * j,
        dist = h * (0.34 - j * 0.022),
        ht = h * (0.405 + 0.049 * j)
      const cx = x + dist * sin(a),
        cz = z + dist * cos(a)
      const startY = h * (0.26 + 0.037 * j)
      const mx = x + lean * 0.55 + (cx - x) * 0.49,
        mz = z + (cz - z) * 0.51
      limb(x + lean * (1 - j * 0.11), startY, z, mx, ht * 0.92, mz, 0.024 * h, wood)
      limb(mx, ht * 0.92, mz, cx, ht, cz, 0.015 * h, wood)
      for (let n = -1; n <= 1; n++) {
        const ang = a + n * 0.97
        const xx = cx + h * 0.14 * sin(ang),
          zz = cz + h * 0.14 * cos(ang),
          yy = ht + h * (0.045 + rand() * 0.087)
        limb(cx, ht, cz, xx, yy, zz, 0.008 * h, wood)
        const spread = h * (0.28 + rand() * 0.14)
        for (let k = 0; k < 3; k++) {
          add(
            'maple',
            colors[(j + k) % 3],
            xx,
            yy + k * 0.018 * h,
            zz,
            spread,
            spread * 0.68,
            spread * 0.74,
            -0.85 + rand() * 0.95,
            ang + k * 1.91,
            (rand() - 0.5) * 1.1,
          )
        }
      }
    }
    for (let j = 0; j < 100; j++) {
      const a = rand() * TAU,
        d = h * rand() * 0.85
      add(
        'fallen',
        colors[j % 3],
        x + sin(a) * d,
        0.024 + rand() * 0.014,
        z + cos(a) * d,
        0.19,
        0.19,
        1,
        -PI / 2,
        0,
        a,
      )
    }
  }
  function pine(x, z, h) {
    const trunk = 0x493330
    limb(x, -0.1, z, x, h * 0.96, z, 0.026 * h, trunk)
    for (let j = 0; j < 24; j++) {
      const a = j * 2.4,
        level = j / 24
      const w = (0.23 - 0.177 * level) * h
      const cx = x + w * 0.35 * sin(a),
        cz = z + w * 0.35 * cos(a)
      add(
        'spray',
        [0x234b42, 0x285652, 0x163834][j % 3],
        cx,
        h * (0.3 + level * 0.68),
        cz,
        w * 2.1,
        w * 1.72,
        w * 1.25,
        1.8 - 0.85 * level,
        a,
        0,
      )
    }
    shade(x, z, h * 0.31)
    block(x, z, 0.038 * h)
  }
  return { maple, pine }
}

export function wildGrass() {
  const v = [],
    uv = [],
    f = [],
    randomBlade = random(52)
  for (let i = 0; i < 16; i++) {
    const a = 2.4 * i,
      h = randomBlade() * 0.78 + 0.36,
      r = randomBlade() * 0.28
    const dx = sin(a),
      dz = cos(a),
      w = 0.028 + randomBlade() * 0.034
    for (let j = 0; j < 3; j++) {
      const u = j / 2,
        lean = r + 0.26 * u * u
      for (const s of [-1, 1]) {
        const spread = w * s * (1 - u * 0.993)
        v.push(dx * lean + dz * spread, u * h - 0.5, dz * lean - dx * spread)
        uv.push((s + 1) / 2, u)
      }
      if (j) {
        const k = v.length / 3 - 2
        f.push(k - 2, k - 1, k, k - 1, k + 1, k)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(f)
  g.computeVertexNormals()
  return g
}
