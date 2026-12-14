import { haori, inkCharacter } from './ink'
import { portrait, demonMask } from './portrait'
import { hairstyle } from './hair'
import { outfit, scabbard, faceGeometry } from './costume'
import { motion } from './motion'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { heroes, ranks } from './data'
import { PI, TAU, sin, cos, group, texture, clamp } from './mesh'

// Bake the small rigid details on each animated bone into vertex colours.
function combine(node, assets) {
  for (const c of node.children) if (c.isGroup) combine(c, assets)
  for (const flat of [true, false]) {
    const list = node.children.filter(
      (m) =>
        m.isMesh &&
        !m.material.isMeshStandardMaterial &&
        !m.material.map &&
        !m.material.transparent &&
        !!m.material.isMeshBasicMaterial === flat,
    )
    if (list.length <= 1) continue
    const parts = list.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      m.updateMatrix()
      g.applyMatrix4(m.matrix)
      const color = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < color.length; i += 3) m.material.color.toArray(color, i)
      g.setAttribute('color', new T.BufferAttribute(color, 3))
      node.remove(m)
      return g
    })
    const mat = assets.mat(0xffffff, flat).clone()
    mat.vertexColors = true
    const g = mergeGeometries(parts)
    node.add(new T.Mesh(g, mat))
    parts.forEach((p) => p.dispose())
  }
}

import { loft, strand, steel, silk, streamer, cord } from './tailor'
import { random } from './mesh'

export function makeActor(assets, scene, id, enemy = false) {
  const root = group(scene),
    body = group(root),
    torso = group(body, 0, 1.077, 0),
    head = group(torso, 0, 0.897, -0.041)
  assets.shade(root, 1.24, 0.85)
  const shape = (p, g, c, flat = false) => assets.shape(p, g, c, 0, 0, 0, 1, 1, 1, flat)
  const ball = (p, ...args) => assets.shape(p, 'ball', ...args)
  const band = (p, c, x, y, z, w, h, d) => assets.shape(p, 'tube', c, x, y, z, w, h, d)
  const gold = 0xe4ae58,
    black = 0x0a1021
  const skin = enemy ? 0x93818f : id === 2 ? 0xaa704e : 0xeab49a
  const hair = enemy ? 0x1e1222 : [0xdce7fc, 0x241323, 0x241634][id]
  const hair2 = enemy ? 0x392936 : [0xa4b9da, 0x55152b, 0x543061][id]
  const trim = enemy ? ranks[id].color : [0x0799aa, 0xde3222, 0x7547be][id]
  const coat = enemy
    ? [0x301329, 0x4a1228, 0x341758, 0x5b1a26, 0x521321][id]
    : [0x102338, 0x971d28, 0x352156][id]
  const glow = enemy ? trim : heroes[id].color
  const pattern = enemy ? silk(id, enemy) : haori(id)
  const arms = [],
    legs = [],
    tails = [],
    flags = [],
    rand = random(48 + id)
  const giant = enemy && id >= 3,
    lady = !enemy && id === 1
  if (enemy) root.scale.setScalar(ranks[id].size)
  if (giant) torso.scale.x = 1.33
  if (lady) torso.scale.x = 0.89
  const suit = loft(
    [
      [-0.055, 0.167, 0.116],
      [0.025, 0.206, 0.136],
      [0.19, 0.196, 0.14, 0, 0.035],
      [0.31, 0.228, 0.15, -0.013, 0.045],
      [0.49, 0.286, 0.182, -0.021, 0.032],
      [0.585, 0.293, 0.165, -0.022],
      [0.633, 0.255, 0.14],
      [0.686, 0.107, 0.117],
      [0.725, 0.094, 0.1],
    ],
    48,
    13,
  )
  shape(torso, suit, enemy ? coat : pattern)
  shape(
    torso,
    loft([
      [0.578, 0.166, 0.14],
      [0.694, 0.152, 0.136],
      [0.747, 0.125, 0.108],
    ]),
    black,
  )
  band(torso, skin, 0, 0.72, 0, 0.092, 0.16, 0.083)
  for (const s of [-1, 1]) {
    const lapel = [
      [s * 0.096, 0.687, -0.114],
      [s * 0.062, 0.563, -0.195],
      [-s * 0.069, 0.351, -0.179],
      [-s * 0.179, 0.181, -0.096],
    ]
    shape(torso, cord(lapel, 0.034), black)
    shape(
      torso,
      cord(
        lapel.map(([x, y, z]) => [x + s * 0.021, y, z - 0.031]),
        0.005,
      ),
      gold,
    )
  }
  band(torso, black, 0, 0.048, 0, 0.228, 0.16, 0.172)
  for (const y of [-0.022, 0.11]) band(torso, gold, 0, y, 0, 0.234, 0.013, 0.175)
  for (const y of [0.03, 0.065]) band(torso, 0xe8d9bd, 0, y, 0, 0.237, 0.03, 0.183)
  for (const s of [-1, 1]) {
    ball(torso, black, s * 0.056, 0.048, 0.177, 0.078, 0.058, 0.052).rotation.z = s * 0.25
    const tail = group(torso, s * 0.008, 0.012, 0.028)
    tails.push(tail)
    const hem = enemy ? 0.56 : lady ? 0.71 : 0.79
    const panel = loft(
      [
        [-hem, 0.404, 0.32, 0.107, 0.066],
        [-hem * 0.86, 0.381, 0.29, 0.095, 0.056],
        [-hem * 0.6, 0.335, 0.25, 0.06, 0.054],
        [-hem * 0.3, 0.283, 0.227, 0.035, 0.045],
        [-0.053, 0.24, 0.179, 0.006, 0.031],
        [0, 0.221, 0.149, 0, 0.024],
      ],
      29,
      13,
      PI * 1.24,
    )
    const m = shape(tail, panel, pattern)
    m.rotation.y = s * 1.2
  }
  // Head and profile. The forehead remains open beneath the swept fringe.
  head.scale.setScalar(giant ? 1.08 : enemy ? 1 : lady ? 1.115 : 1.075)
  const sculpt = faceGeometry(id, enemy)
  const profile = enemy ? null : portrait(id, sculpt)
  shape(head, sculpt, profile?.mat ?? demonMask(id, sculpt))
  const eyes = group(head)
  for (const s of [-1, 1]) {
    ball(head, skin, s * 0.158, -0.04, 0.003, 0.033, 0.054, 0.03)
    shape(
      head,
      cord(
        [
          [s * 0.173, -0.084, 0.009],
          [s * 0.178, -0.144, 0.023],
          [s * 0.178, -0.2, 0.028],
        ],
        0.005,
      ),
      gold,
    )
    ball(head, gold, s * 0.177, -0.204, 0.028, 0.014, 0.033, 0.014)
  }
  if (enemy) {
    ball(head, hair, 0, 0.104, 0.038, 0.185, 0.162, 0.184)
    ball(head, hair, 0, 0.03, 0.083, 0.179, 0.189, 0.134)
    // Locks follow the skull before curving outward. Alternate the strand tint.
    for (let k = 0; k < 38; k++) {
      const a = (k / 38 - 0.5) * 4.47,
        dx = sin(a),
        dz = cos(a),
        len = 0.08 + rand() * 0.135
      const b = a - 0.23
      shape(
        head,
        strand(
          [
            [0.09 * sin(b), 0.206, 0.044 + 0.095 * cos(b)],
            [dx * 0.169, 0.128, 0.047 + dz * 0.165],
            [dx * 0.184, 0.016, 0.049 + dz * 0.161],
            [0.204 * sin(a + 0.19), -len, 0.087 + dz * 0.198],
          ],
          0.035 + rand() * 0.021,
          0.78,
          8,
        ),
        k % 4 ? hair : hair2,
      )
    }
    for (let j = -6; j <= 6; j++) {
      const x = j * 0.026
      shape(
        head,
        strand(
          [
            [x * 0.5, 0.229, 0.064],
            [x * 0.82, 0.223, -0.066],
            [x + 0.031, 0.15, -0.142 + Math.abs(x) * 0.27],
            [x - 0.042, 0.095 - rand() * 0.091, -0.212 + Math.abs(x) * 0.37],
          ],
          0.043,
          0.61,
        ),
        j % 4 ? hair : hair2,
      )
    }
  }
  let pony
  if (!enemy) {
    pony = hairstyle(head, id, ball)
    if (id === 2) {
      ball(head, gold, 0.177, 0.105, 0.068, 0.053, 0.124, 0.088)
      for (const s of [-1, 1])
        shape(
          head,
          strand(
            [
              [0.18, 0.16, 0.081 + s * 0.05],
              [0.206, 0.23, 0.08 + s * 0.063],
              [0.19, 0.292, 0.084 + s * 0.082],
            ],
            0.029,
          ),
          gold,
        )
      ball(head, black, 0.222, 0.129, 0.04, 0.008, 0.019, 0.033)
    }
  }
  if (!enemy && id === 0) {
    const crimson = 0xcb0d22
    for (let i = 0; i < 3; i++) {
      const fold = ball(
        torso,
        i === 1 ? 0xa00b1b : crimson,
        0,
        0.677 + i * 0.047,
        0,
        0.206 - i * 0.013,
        0.073,
        0.187,
      )
      fold.rotation.z = 0.16 - i * 0.135
      fold.rotation.x = -0.14
    }
    ball(torso, crimson, 0.07, 0.712, 0.176, 0.102, 0.081, 0.072)
    for (const s of [-1, 1]) {
      const flag = streamer(s)
      flags.push(flag)
      const mat = new T.MeshStandardMaterial({
        color: s === 1 ? 0xea1439 : 0xb80427,
        map: texture(128, 512, (g) => {
          g.fillStyle = '#fff'
          g.fillRect(0, 0, 128, 512)
          g.fillStyle = '#801947'
          g.fillRect(0, 0, 4, 512)
          g.fillRect(124, 0, 4, 512)
          for (let i = -1; i < 6; i++) {
            const x = 32 * i
            g.fill(new Path2D(`M${x} 482 l16 -16 16 16 -16 16Z`))
          }
        }),
        side: T.DoubleSide,
        roughness: 0.58,
      })
      const m = shape(torso, flag.g, mat)
      m.position.set(0.077, 0.709, 0.189)
    }
  }
  if (enemy) {
    for (const s of [-1, 1]) {
      const k = giant ? 1.43 : id === 2 ? 1.1 : 0.87
      shape(
        head,
        strand(
          [
            [s * 0.105, 0.113, -0.126],
            [s * 0.176, 0.225, -0.111],
            [s * 0.211, 0.322 * k, -0.083],
            [s * 0.177, 0.453 * k, -0.137],
          ],
          0.056,
          1,
        ),
        id === 4 ? gold : 0xe6c9aa,
      )
    }
    if (id === 4) {
      ball(head, 0xff0e39, 0, 0.1, -0.193, 0.034, 0.054, 0.021, true)
      for (const s of [-1, 1])
        for (let k = 0; k < 7; k++) {
          const y = 0.56 - 0.092 * k
          shape(
            torso,
            strand(
              [
                [s * 0.21, y, 0.117],
                [s * 0.409, y + 0.131, 0.185],
                [s * 0.6, y + 0.31, 0.5],
              ],
              0.099,
              0.7,
            ),
            k % 3 ? coat : trim,
          )
        }
    }
  }
  for (const s of [-1, 1]) {
    const hip = group(body, s * 0.126, 1.055, 0),
      knee = group(hip, 0, -0.492, 0),
      foot = group(knee, 0, -0.474, 0)
    legs.push({ hip, knee, foot, s })
    shape(
      hip,
      loft(
        [
          [-0.556, 0.085, 0.095],
          [-0.474, 0.115, 0.133, 0, 0.081],
          [-0.4, 0.133, 0.149, 0.013, 0.08],
          [-0.24, 0.144, 0.157, 0.015, 0.063],
          [-0.05, 0.131, 0.148],
          [0.051, 0.091, 0.093],
        ],
        32,
        9,
      ),
      black,
    )
    shape(
      knee,
      loft([
        [-0.499, 0.063, 0.074],
        [-0.421, 0.071, 0.068],
        [-0.319, 0.074, 0.081, 0.014],
        [-0.169, 0.097, 0.102, 0.02],
        [-0.08, 0.092, 0.091],
        [0.01, 0.088, 0.089],
      ]),
      0x161b28,
    )
    for (let j = 0; j < 7; j++) {
      const r = 0.102 - j * 0.0051
      band(knee, j === 0 ? trim : 0x545369, 0, -0.122 - j * 0.048, 0.013, r, 0.018, r + 0.004).rotation.z =
        0.14 * (j % 2 ? 1 : -1)
    }
    ball(foot, black, 0, -0.018, -0.059, 0.084, 0.073, 0.159)
    ball(foot, 0x554333, 0, -0.064, -0.06, 0.087, 0.029, 0.164)
    const arm = group(torso, s * 0.27, 0.57, 0),
      elbow = group(arm, 0, -0.352, 0)
    const wrist = group(elbow, 0, -0.337, 0)
    arms.push({ arm, elbow, wrist, s })
    shape(
      arm,
      loft(
        [
          [-0.452, 0.149, 0.165, 0.022, 0.088],
          [-0.396, 0.164, 0.178, 0.019, 0.054],
          [-0.255, 0.15, 0.149, 0.01, 0.062],
          [-0.131, 0.132, 0.144, 0, 0.034],
          [-0.017, 0.114, 0.138],
          [0.057, 0.093, 0.107],
          [0.087, 0.033, 0.045, 0.009],
          [0.089, 0.008, 0.008],
        ],
        36,
        8,
      ),
      pattern,
    )
    if (enemy) {
      for (let k = 0; k < (giant ? 4 : 2); k++) {
        const a = -k * 0.072,
          r = 0.157 + 0.009 * k
        shape(
          arm,
          loft([
            [a - 0.058, r, 0.195],
            [a - 0.029, r + 0.007, 0.204],
            [a + 0.067, r - 0.04, 0.155],
            [a + 0.106, 0.058, 0.063],
          ]),
          k % 2 ? coat : black,
        )
        band(arm, giant ? gold : trim, 0, a - 0.048, 0, r + 0.005, 0.012, 0.204)
      }
    }
    shape(
      elbow,
      loft([
        [-0.364, 0.056, 0.057],
        [-0.29, 0.063, 0.065],
        [-0.146, 0.086, 0.088],
        [-0.03, 0.09, 0.087],
      ]),
      0x131522,
    )
    for (let j = 0; j < 6; j++)
      band(
        elbow,
        j === 5 ? gold : 0x414156,
        0,
        -0.14 - j * 0.036,
        0,
        0.088 - j * 0.004,
        0.012,
        0.09 - j * 0.004,
      ).rotation.z = 0.08 * s
    ball(wrist, enemy ? skin : black, 0, -0.046, 0, 0.063, 0.084, 0.069)
    if (!enemy) {
      ball(wrist, skin, -s * 0.038, -0.064, -0.042, 0.036, 0.035, 0.053).rotation.x = -0.46
      ball(wrist, coat, s * 0.051, -0.038, 0, 0.021, 0.059, 0.062)
      ball(wrist, gold, s * 0.07, -0.036, 0, 0.008, 0.024, 0.022)
      band(wrist, gold, 0, -0.004, 0, 0.068, 0.012, 0.071)
    }
    for (let j = -1; j <= 2; j++) {
      ball(wrist, skin, s * 0.012, -0.09, j * 0.032 - 0.016, 0.051, 0.039, 0.018)
      if (enemy)
        shape(
          wrist,
          strand(
            [
              [s * 0.035, -0.079, j * 0.033],
              [s * 0.04, -0.172, j * 0.048],
              [-s * 0.035, -0.269, j * 0.06 - 0.081],
            ],
            0.024,
          ),
          trim,
          true,
        )
    }
  }
  const blade = group(body),
    bare = group(blade)
  let socket
  if (!enemy) {
    outfit({ id, torso, arms, legs, head, shape, band, ball, coat, trim, gold, black })
    socket = scabbard(body, id, shape, band, ball)
  }
  if (!enemy) {
    band(blade, black, 0, 0, -0.014, 0.038, 0.49, 0.038).rotation.x = PI / 2
    for (let j = 0; j < 10; j++)
      band(blade, j % 3 ? gold : 0x9fa5ad, 0, 0, j * 0.05 - 0.225, 0.039, 0.011, 0.039).rotation.x =
        PI / 2 + 0.23
    band(blade, gold, 0, 0, -0.25, 0.114, 0.026, 0.114).rotation.x = PI / 2
    band(blade, black, 0, 0, -0.266, 0.095, 0.012, 0.095).rotation.x = PI / 2
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map: assets.glow,
        color: glow,
        depthWrite: false,
        blending: T.AdditiveBlending,
        transparent: true,
      }),
    )
    flare.position.set(0, 0.08, -1.538)
    bare.add(flare)
    bare.userData.flare = flare
    const edge = new T.MeshBasicMaterial({ color: glow, side: T.DoubleSide })
    shape(
      bare,
      steel(0.043, -0.017),
      new T.MeshStandardMaterial({
        color: 0xc1d8ee,
        roughness: 0.18,
        metalness: 0.46,
        emissive: glow,
        emissiveIntensity: 0.23,
        side: T.DoubleSide,
      }),
    )
    shape(bare, steel(-0.017, -0.036), edge)
    const emblem = group(torso, 0, 0.397, 0.177)
    shape(emblem, new T.TorusGeometry(0.097, 0.008, 6, 32), gold)
    for (let j = 0; j < 3; j++) {
      const curve = shape(
        emblem,
        cord(
          [
            [-0.015, 0.008, 0],
            [0.006, 0.046, 0],
            [0.037, 0.048, 0],
            [0.057, 0.019, 0],
          ],
          0.01,
        ),
        glow,
        true,
      )
      curve.rotation.z = (j * TAU) / 3
    }
  }
  combine(root, assets)
  inkCharacter(root, enemy)
  root.traverse((o) => {
    if (o.isMesh && !o.material.transparent) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  const animate = motion({
    root,
    body,
    head,
    eyes,
    torso,
    legs,
    arms,
    tails,
    flags,
    pony,
    blade,
    bare,
    socket,
    profile,
    enemy,
    id,
  })
  animate(0, 0)
  return { root, animate, blade, bare, socket, hand: arms[1].wrist }
}
