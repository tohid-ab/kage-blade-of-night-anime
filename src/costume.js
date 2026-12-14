import * as T from 'three'
import { group, TAU, PI, cos, sin } from './mesh'
import { loft, cord, strand } from './tailor'

export function outfit({ id, torso, arms, legs, head, shape, band, ball, coat, trim, gold, black }) {
  const accent = [0x45a0aa, 0xe5471d, 0xa773ff][id]
  const piping = 0xf4cd7c
  const laces = [0x892a2c, 0x7c1322, 0x462071][id]
  const dark = 0x211d27
  // Black silk obi, double braided silk cords and tassels.
  shape(
    torso,
    loft(
      [
        [-0.028, 0.239, 0.17],
        [0, 0.24, 0.188],
        [0.063, 0.232, 0.185],
        [0.115, 0.234, 0.182],
        [0.14, 0.22, 0.17],
      ],
      64,
      7,
    ),
    dark,
  )
  for (let j = 0; j < 4; j++) {
    const line = []
    for (let i = 0; i <= 80; i++) {
      const a = (TAU * i) / 80,
        r = 0.006 * sin(a * 16 + j * PI)
      line.push([
        (0.24 + r) * sin(a),
        0.046 + 0.018 * j + 0.008 * cos(a * 16 + j * PI) + 0.012 * sin(2 * a),
        (0.192 + r) * cos(a),
      ])
    }
    shape(torso, cord(line, 0.009, 86), j % 2 ? gold : laces)
  }
  const clasp = group(torso, 0, 0.073, 0.214)
  shape(clasp, new T.TorusGeometry(0.05, 0.01, 8, 24), gold)
  ball(clasp, accent, 0, 0, 0, 0.036, 0.036, 0.016)
  for (const s of [-1, 1]) {
    const tie = group(torso, s * 0.044, 0.071, 0.21)
    tie.rotation.z = s * 0.47
    for (let j = 0; j < 3; j++) {
      shape(
        tie,
        cord(
          [
            [0.004 * j, 0, 0],
            [s * 0.035, -0.07, 0.032],
            [s * 0.065, -0.142, 0.064],
            [s * 0.06, -0.189, 0.075],
          ],
          0.007,
        ),
        j === 1 ? gold : laces,
      )
    }
    ball(tie, gold, s * 0.06, -0.18, 0.075, 0.022, 0.028, 0.022)
    for (let j = -3; j <= 3; j++)
      shape(
        tie,
        strand(
          [
            [s * 0.06, -0.19, 0.074],
            [s * 0.057 + j * 0.006, -0.24, 0.088],
            [s * 0.058 + j * 0.011, -0.299, 0.102],
          ],
          0.007,
        ),
        j % 2 ? laces : piping,
      )
    const line = [
      [s * 0.072, 0.688, 0.092],
      [s * 0.145, 0.595, 0.126],
      [s * 0.246, 0.527, 0.085],
      [s * 0.26, 0.427, 0.049],
      [s * 0.195, 0.19, 0.064],
      [s * 0.167, 0.122, 0.128],
    ]
    shape(torso, cord(line, 0.013), gold)
    shape(
      torso,
      cord(
        line.map(([x, y, z]) => [x - s * 0.017, y, z + 0.005]),
        0.008,
      ),
      black,
    )
    if (s === 1)
      for (let j = 0; j < 4; j++) {
        ball(torso, gold, 0.004, 0.179 + j * 0.054, -0.165 - j * 0.011, 0.011, 0.011, 0.009)
      }
  }
  for (const { arm, elbow, s } of arms) {
    // Curved pauldrons with gilded edging, cord lacing and studs.
    const count = id === 2 ? 4 : id === 0 ? 2 : 1
    const shoulder = group(arm, 0, 0, 0)
    for (let k = 0; k < count; k++) {
      const r = 0.146 + 0.009 * k,
        y = -0.082 - k * 0.055
      const plate = loft(
        [
          [y, r, 0.171],
          [y + 0.016, r + 0.008, 0.181],
          [y + 0.062, r - 0.014, 0.164],
          [y + 0.094, r - 0.043, 0.136],
        ],
        32,
        0,
        1.82,
      )
      const m = shape(shoulder, plate, k % 2 ? coat : dark)
      m.rotation.y = (s * PI) / 2
      const line = []
      for (let i = -14; i <= 14; i++) {
        const a = i * 0.154
        line.push([s * (r + 0.01) * cos(a), y + 0.009 + 0.008 * cos(a * 2), 0.187 * sin(a)])
        if (i % 3 === 0) {
          ball(shoulder, gold, s * (r + 0.005) * cos(a), y + 0.033, 0.184 * sin(a), 0.009, 0.009, 0.009)
          if (k > 0)
            shape(
              shoulder,
              cord(
                [
                  [s * r * cos(a), y + 0.028, 0.181 * sin(a)],
                  [s * (r + 0.01) * cos(a), y + 0.06, 0.183 * sin(a)],
                  [s * r * cos(a), y + 0.083, 0.178 * sin(a)],
                ],
                0.006,
              ),
              accent,
            )
        }
      }
      shape(shoulder, cord(line, 0.006, 28), piping)
    }
    shape(
      elbow,
      loft(
        [
          [-0.316, 0.066, 0.069],
          [-0.25, 0.08, 0.079],
          [-0.165, 0.091, 0.094],
          [-0.13, 0.094, 0.099],
        ],
        28,
      ),
      dark,
    )
    for (let k = 0; k < 3; k++) {
      const y = -0.184 - 0.054 * k,
        r = 0.096 - 0.007 * k
      band(elbow, gold, 0, y, 0, r, 0.009, r)
      for (const sign of [-1, 1])
        shape(
          elbow,
          cord(
            [
              [s * r, y + 0.037, sign * 0.034],
              [s * (r + 0.003), y + 0.013, 0],
              [s * r, y - 0.018, -sign * 0.032],
            ],
            0.006,
          ),
          laces,
        )
    }
  }
  for (const { knee, s, foot } of legs) {
    for (let k = 0; k < 5; k++) {
      const y = -0.138 - 0.052 * k,
        r = 0.106 - 0.006 * k
      for (const side of [-1, 1]) {
        shape(
          knee,
          cord(
            [
              [side * 0.036, y, -r],
              [0, y - 0.031, -r - 0.003],
              [-side * 0.036, y - 0.057, -r + 0.009],
            ],
            0.005,
          ),
          k % 2 ? gold : trim,
        )
      }
    }
    shape(
      foot,
      cord(
        [
          [s * 0.079, -0.033, -0.064],
          [0, 0.028, -0.122],
          [-s * 0.079, -0.033, -0.064],
        ],
        0.013,
      ),
      trim,
    )
  }
  if (id === 1) {
    // A gilded fan hairpin
    const pin = group(head, 0.157, 0.153, 0.081)
    for (let k = 0; k < 9; k++) {
      const a = k * 0.24 - 0.74
      shape(
        pin,
        strand(
          [
            [0, 0, 0],
            [0.074, 0.072 * cos(a), 0.09 * sin(a)],
            [0.1 + 0.083 * cos(a), 0.13 * cos(a), 0.18 * sin(a)],
          ],
          0.019,
        ),
        k % 2 ? gold : piping,
      )
    }
    ball(pin, 0xef4916, 0.077, 0.006, 0, 0.034, 0.033, 0.033)
  }
}
export function scabbard(body, id, shape, band, ball) {
  const socket = group(body)
  const gold = 0xf5c571,
    color = [0x173553, 0x801529, 0x3d255f][id]
  const sheath = group(socket)
  const curve = (t) => 0.084 * t * t
  const radius = 0.053
  const path = Array.from({ length: 17 }, (_, k) => [0, curve(k / 16), -0.255 - (1.34 * k) / 16])
  shape(sheath, cord(path, radius, 40), color)
  for (const u of [0, 0.034, 0.15, 0.17, 0.36, 0.39, 0.42, 0.89, 0.97, 1]) {
    const ring = band(
      sheath,
      gold,
      0,
      curve(u),
      -0.255 - 1.34 * u,
      radius + 0.004,
      u === 1 ? 0.086 : 0.02,
      radius + 0.004,
    )
    ring.rotation.x = PI / 2 - 0.123 * u
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    const braid = path.map(([x, y, z], k) => [
      x + 0.052 * sin(a + 0.41 * k),
      y + 0.052 * cos(a + 0.41 * k),
      z,
    ])
    shape(sheath, cord(braid, 0.0036, 38), gold)
  }
  ball(sheath, gold, 0, 0.086, -1.613, 0.052, 0.052, 0.041)
  const loop = group(sheath, 0, 0.02, -0.718)
  for (let s = -1; s <= 1; s += 2) {
    shape(
      loop,
      cord(
        [
          [0, 0, 0],
          [s * 0.068, -0.1, -0.043],
          [s * 0.041, -0.184, -0.065],
          [0, -0.274, -0.114],
        ],
        0.01,
      ),
      s === 1 ? gold : 0xd72228,
    )
  }
  return socket
}

export function faceGeometry(id, enemy) {
  // Independently contoured brows, orbital sockets, cheekbones and nose bridge.
  const face = loft(
    [
      [-0.199, 0.008, 0.015, -0.11],
      [-0.185, 0.043, 0.053, -0.089],
      [-0.157, 0.083, 0.092, -0.062],
      [-0.14, 0.104, 0.118, -0.035],
      [-0.125, 0.114, 0.131, -0.024],
      [-0.117, 0.12, 0.137, -0.022],
      [-0.103, 0.127, 0.141, -0.02],
      [-0.091, 0.135, 0.146, -0.017],
      [-0.082, 0.139, 0.15, -0.014],
      [-0.072, 0.142, 0.155, -0.014],
      [-0.06, 0.149, 0.159, -0.011],
      [-0.033, 0.155, 0.16, -0.009],
      [-0.018, 0.156, 0.165, -0.008],
      [-0.008, 0.156, 0.166, -0.006],
      [0.019, 0.16, 0.173, -0.003],
      [0.048, 0.164, 0.178, 0],
      [0.086, 0.168, 0.171],
      [0.147, 0.157, 0.154],
      [0.192, 0.118, 0.118],
      [0.228, 0.064, 0.061],
      [0.236, 0.001, 0.001],
    ],
    72,
  )
  const pos = face.attributes.position,
    colors = []
  const base = new T.Color(enemy ? 0x91859c : [0xe4b094, 0xe6b29b, 0xc18a66][id])
  const gauss = (n, w) => Math.exp(-((n / w) ** 2))
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j),
      y = pos.getY(j),
      z = pos.getZ(j)
    const front = T.MathUtils.smoothstep(-z, 0.06, 0.14)
    const eye = gauss(Math.abs(x) - 0.072, 0.051) * gauss(y + 0.016, 0.027)
    const cheek = gauss(Math.abs(x) - 0.103, 0.049) * gauss(y + 0.058, 0.033)
    const nose = gauss(x, 0.022) * (0.024 * gauss(y + 0.018, 0.068) + 0.026 * gauss(y + 0.072, 0.014))
    const lips = gauss(x, 0.047) * gauss(y + 0.121, 0.014)
    pos.setZ(
      j,
      z +
        front *
          (enemy
            ? 0.006 * eye - 0.014 * cheek - nose - 0.012 * lips
            : -0.023 * eye - 0.013 * cheek - 0.56 * nose - 0.004 * lips),
    )
    const warmth = (0.24 * cheek + 0.25 * eye + 0.3 * lips) * front
    colors.push(base.r * (1 - warmth * 0.15), base.g * (1 - warmth), base.b * (1 - warmth * 0.56))
  }
  face.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  face.computeVertexNormals()
  return face
}
