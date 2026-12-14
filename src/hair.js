import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, random, sin, cos, PI } from './mesh'

// Taper solid locks along Catmull-Rom guides. Darken one ridge along each lock.
export function hairstyle(head, id, ball) {
  const rand = random(654 + id),
    shade = [0x98a2bf, 0x190f1d, 0x26152e][id],
    lady = id === 1
  const base = new T.Color([0xa9bfe8, 0x240f2a, 0x241638][id])
  const sheen = new T.Color([0xf6efe3, 0x8f3546, 0x865582][id])
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.userData.hair = true
  ball(head, shade, 0, 0.113, 0.034, 0.177, 0.149, 0.175)
  ball(head, shade, 0, 0.036, 0.081, 0.175, 0.176, 0.129)
  const bundles = []
  function tuft(path, w, accent = rand() * 0.49, loose = false) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    const count = loose ? 7 : 11,
      sides = loose ? 4 : 6
    const g = new T.TubeGeometry(curve, count, w, sides, false)
    const { position, uv } = g.attributes
    const colors = [],
      tone = base.clone().lerp(sheen, accent),
      v = new T.Vector3()
    for (let j = 0; j <= count; j++) {
      const u = j / count,
        pt = curve.getPointAt(u)
      const taper = (0.82 + 0.38 * sin(u * PI)) * (1 - 0.998 * u ** 1.63)
      for (let k = 0; k <= sides; k++) {
        const i = j * (sides + 1) + k
        v.fromBufferAttribute(position, i).sub(pt).multiplyScalar(taper).add(pt)
        position.setXYZ(i, ...v)
        uv.setY(i, (k / sides) * 0.32)
        const q = k === 0 || k === sides ? 0.41 : 1
        colors.push(tone.r * q, tone.g * q, tone.b * q)
      }
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    bundles.push(g)
  }
  function cluster(parent) {
    const m = new T.Mesh(mergeGeometries(bundles), mat)
    parent.add(m)
    for (const g of bundles) g.dispose()
    bundles.length = 0
  }
  // Layered crown and nape
  for (let k = 0; k < 25; k++) {
    const a = (k / 24 - 0.5) * 4.58,
      b = a - 0.55,
      c = a + 0.11 + 0.15 * rand()
    const x = sin(a),
      z = cos(a),
      length = 0.052 + rand() * (lady ? 0.133 : 0.104)
    const path = [
      [0.018 * sin(b), 0.224, 0.062],
      [0.134 * sin(b), 0.211 + rand() * 0.036, 0.035 + 0.147 * cos(b)],
      [0.176 * x, 0.095, 0.051 + 0.162 * z],
      [0.176 * sin(c), 0.006, 0.064 + 0.161 * cos(c)],
      [(lady ? 0.182 : 0.257) * sin(c + 0.1), -length + 0.023, 0.135 + 0.214 * cos(c + 0.1)],
    ]
    tuft(path, 0.036 + rand() * 0.018)
    if (k % 2 === 0)
      tuft(
        path.map(([x, y, z]) => [1.13 * x, 0.018 + y, 1.14 * z]),
        0.004 + rand() * 0.005,
        0.52,
        true,
      )
  }
  // Face-framing curls, with a different parting for each hero.
  for (const s of [-1, 1]) {
    const split = [0.035, -0.024, 0.001][id]
    for (let j = 0; j < 8; j++) {
      const k = j / 7,
        w = 0.65 + 0.42 * rand(),
        h = (1 - k) * 0.063
      const path = [
        [split + s * 0.026, 0.177, -0.084],
        [split + s * (0.027 + 0.058 * k), 0.219 + 0.038 * k + 0.034 * rand(), -0.145 + 0.105 * k],
        [s * (0.081 + 0.063 * k), 0.175 + h * 0.27 + 0.029 * rand(), -0.167 + 0.084 * k],
        [s * (0.142 + 0.039 * k), 0.124 + 0.031 * k, -0.112 + 0.077 * k],
        [s * (0.167 + 0.035 * k), 0.05 + 0.061 * k, -0.094 + 0.153 * k],
        [s * (0.153 + 0.073 * k), 0.012 - 0.091 * rand(), -0.097 + 0.28 * k],
      ]
      tuft(path, 0.048 * w)
      tuft(
        path.map(([x, y, z]) => [x * 1.065, y + 0.022, z - 0.024]),
        0.0025 + rand() * 0.005,
        0.63,
        true,
      )
    }
    for (let j = 0; j < 4; j++) {
      const k = rand(),
        x = s * (0.142 + 0.029 * rand())
      tuft(
        [
          [s * 0.056, 0.222, -0.145],
          [s * 0.112, 0.167, -0.156],
          [x, 0.069, -0.124],
          [x - 0.009 * s, -0.018, -0.12],
          [x + 0.009 * s, -0.085 - 0.109 * k, -0.077 - 0.04 * k],
          [x - 0.03 * s, -0.117 - k * (lady ? 0.204 : 0.101), -0.064],
        ],
        0.006 + 0.009 * rand(),
        rand() * 0.64,
      )
    }
    for (let k = 0; k < 4; k++) {
      const a = rand()
      tuft(
        [
          [split, 0.188, -0.125],
          [s * (0.06 + a * 0.042), 0.221 - 0.049 * a, -0.18],
          [s * (0.091 + 0.037 * a), 0.116, -0.184],
          [s * (0.074 + 0.062 * a), 0.03 - 0.075 * rand(), -0.18 + 0.052 * a],
        ],
        0.0027 + rand() * 0.006,
        0.29 + rand() * 0.5,
        true,
      )
    }
  }
  // A softer hairline and a few longer locks across the brow.
  for (let n = 0; n < 9; n++) {
    const dir = n < 5 ? -1 : 1
    const d = [-0.012, 0.007, -0.012][id],
      kx = rand(),
      len = 0.067 + rand() * 0.059
    const points = [
      [d * 0.6, 0.215, -0.109],
      [d + 0.018 * dir, 0.193, -0.164],
      [d + 0.065 * dir * kx, 0.128, -0.182],
      [d + 0.093 * dir * kx, 0.051 + 0.048 * kx, -0.191],
      [d + dir * (0.116 * kx - 0.024), 0.1 - len + 0.079 * kx, -0.197 + 0.031 * kx],
    ]
    tuft(points, 0.005 + rand() * 0.014, 0.09 + rand() * 0.53)
    if (n % 2 === 0)
      tuft(
        points.map(([x, y, z]) => [x + 0.014 * dir, y - 0.002, z - 0.018]),
        0.002,
        0.64,
        true,
      )
  }
  for (let n = 0; n < 8; n++) {
    const side = n % 2 ? 1 : -1,
      u = rand()
    const line = [
      [-0.02, 0.236, -0.04],
      [0.014 * side, 0.21, -0.142],
      [side * (0.069 * u + 0.033), 0.159, -0.166],
      [side * (0.062 + 0.059 * u), 0.091, -0.175 + 0.029 * u],
      [side * (0.112 - 0.04 * u), 0.019 + 0.04 * u, -0.168 + 0.01 * u],
    ]
    tuft(line, 0.019 + 0.019 * rand(), rand() * 0.5)
  }
  if (!lady)
    for (let j = 0; j < 13; j++) {
      const a = j * 0.37 - 2.2
      const x = sin(a),
        z = cos(a)
      tuft(
        [
          [0.02, 0.177, 0.028],
          [0.115 * x, 0.23, 0.032 + 0.125 * z],
          [0.185 * x, 0.2, 0.061 + 0.17 * z],
          [0.25 * x, 0.225 + 0.125 * rand(), 0.032 + 0.274 * z],
        ],
        0.039 + rand() * 0.023,
      )
    }
  cluster(head)
  const pony = group(head, 0.016, 0.18, 0.199)
  ball(pony, 0xb37c46, 0, 0.028, 0, 0.082, 0.057, 0.068)
  for (let j = 0; j < 22; j++) {
    const x = (rand() - 0.5) * 0.265,
      z = rand() * 0.134
    const length = lady ? 0.65 + rand() * 0.41 : id === 0 ? 0.27 + rand() * 0.31 : 0.164 + rand() * 0.25
    const path = [
      [0, 0, 0],
      [x * 0.41, 0.11 + z * 0.49, 0.121],
      [x * 0.87, 0.094 - length * 0.113, 0.217 + z],
      [x + 0.038, 0.096 - length * 0.52, 0.28 + z],
      [x * 1.34 + 0.118, 0.089 - length, 0.33 + z + 0.065 * sin(x * 54)],
    ]
    tuft(path, j < 16 ? 0.038 + rand() * 0.022 : 0.009 + rand() * 0.021)
    if (j % 2 === 0)
      tuft(
        path.map(([x, y, z]) => [x * 1.23, y + 0.012, z * 1.12]),
        0.004,
        0.65,
        true,
      )
  }
  cluster(pony)
  return pony
}
