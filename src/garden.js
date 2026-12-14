import * as T from 'three'
import { texture, random, PI, TAU, sin, cos } from './mesh'
import { loft } from './tailor'

// Paint the overlapping calyx, two wings and a pale central petal. Several
// clusters share this map, but the stems have different lengths and phases.
function flowerMap() {
  return texture(256, 768, (g) => {
    const r = random(402)
    g.strokeStyle = '#43356b'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(128, 0)
    g.bezierCurveTo(98, 269, 152, 497, 125, 740)
    g.stroke()
    const petal = (col, pts) => {
      const d = new Path2D(pts)
      g.fillStyle = col
      g.fill(d)
      g.strokeStyle = '#342759ae'
      g.lineWidth = 1.55
      g.stroke(d)
    }
    for (let j = 32; j >= 0; j--) {
      const t = j / 32
      for (let i = -1; i <= 1; i += 2) {
        g.save()
        const size = (1.2 - 0.71 * t) * (0.72 + r() * 0.54)
        g.translate(126 + i * (1 - t) * r() * 64 + sin(t * 10) * 9, 18 + t * 691 + 32 * r())
        g.rotate(i * (0.13 + r() * 0.57))
        g.scale(i * size, size)
        const light = r() * 0.44 + 0.37 * t
        petal(light > 0.42 ? '#a983ff' : '#7553c4', 'M0 0Q20 -6 31 15 Q34 45 0 64Q-34 38 -27 9Z')
        petal(light > 0.35 ? '#cfa7ff' : '#936bda', 'M4 -4Q53 -14 52 20 Q40 51 0 37L-25 19Z')
        petal(light > 0.3 ? '#eed5ff' : '#ba91ef', 'M2 1 Q-36 -23 -39 20 Q-15 49 9 30 L22 11Z')
        g.fillStyle = '#fff0fd'
        g.beginPath()
        g.ellipse(-16, 6, 11, 4, 0.51, 0, TAU)
        g.fill()
        g.restore()
      }
    }
  })
}
function paperMap() {
  return texture(768, 384, (g, w, h) => {
    const glow = g.createLinearGradient(0, 0, 0, h)
    for (const [at, c] of [
      [0, '#72102b'],
      [0.2, '#e92231'],
      [0.49, '#ff9360'],
      [0.76, '#fc3233'],
      [1, '#680b28'],
    ])
      glow.addColorStop(at, c)
    g.fillStyle = glow
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 19) {
      g.fillStyle = '#520c275c'
      g.fillRect(0, y, w, 3)
      g.fillStyle = '#ffa87380'
      g.fillRect(0, y + 4, w, 1)
    }
    for (let k = 0; k < 3; k++) {
      g.save()
      g.translate((k + 0.5) * 256, 192)
      g.strokeStyle = '#581525'
      g.lineWidth = 6
      g.beginPath()
      g.arc(0, 0, 88, 0, TAU)
      g.stroke()
      for (let j = 0; j < 5; j++) {
        g.fillStyle = '#461329'
        g.fill(new Path2D('M0 -7Q-45 -47 -15 -73L0 -62L13 -74Q52 -41 0 -7Z'))
        g.rotate(TAU / 5)
      }
      g.restore()
    }
  })
}

export function garden(assets, clock, add, lamps) {
  const r = random(896)
  const cluster = new T.PlaneGeometry(1, 1, 2, 12)
  cluster.translate(0, -0.5, 0)
  const wisteria = new T.MeshBasicMaterial({ map: flowerMap(), side: T.DoubleSide, alphaTest: 0.43 })
  wisteria.onBeforeCompile = (s) => {
    s.uniforms.wind = clock
    s.vertexShader =
      'uniform float wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float phase=wind*1.88+instanceMatrix[3].x*2.1+instanceMatrix[3].z+.78*uv.y;
      transformed.x+=sin(phase)*.17*(1.-uv.y);
      transformed.z+=cos(phase*.69+5.*uv.y)*.046*(1.-uv.y);
      vColor.xyz*=1.44-.91*uv.y;
    `,
      )
  }
  const shade = new T.MeshBasicMaterial({ map: paperMap() })
  const lantern = loft(
    [
      [-0.59, 0.3, 0.3],
      [-0.54, 0.39, 0.39],
      [-0.41, 0.47, 0.47],
      [-0.29, 0.5, 0.5],
      [0.29, 0.5, 0.5],
      [0.41, 0.47, 0.47],
      [0.54, 0.39, 0.39],
      [0.59, 0.3, 0.3],
    ],
    28,
  )
  Object.assign(assets.geo, { wisteria: cluster, chochin: lantern })
  const pale = [0xefcdff, 0x9974e5, 0xd399ff, 0x99a5ff, 0xfecbff]
  function bunch(x, y, z, len) {
    const width = 0.15 + 0.14 * r() + len * 0.112
    const col = pale[Math.floor(r() * pale.length)]
    for (let i = 0; i < 2; i++)
      add(
        'wisteria',
        col,
        x,
        y,
        z,
        width,
        len,
        width,
        0,
        0.19 + r() * 0.8 + PI * 0.5 * i,
        (r() - 0.5) * 0.143,
      )
  }
  function branch(a, b, radius) {
    const v = b.clone().sub(a),
      c = a.clone().lerp(b, 0.5)
    const rot = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()),
    )
    add('stake', 0x3b203b, ...c, radius, v.length() * 1.09, radius, rot.x, rot.y, rot.z)
  }
  function bough(x, z, side, height, len) {
    const point = (u) =>
      new T.Vector3(
        x + u * side * len,
        height - 0.9 + 0.79 * u + sin(8 * u) * 0.24,
        z - 0.7 * sin(5 * u) - u * 0.96,
      )
    for (let k = 0; k < 11; k++) {
      const u = k / 11,
        a = point(u)
      branch(a, point(u + 1 / 11), 0.32 * (1 - u) + 0.072)
      add('maple', k % 2 ? 0x2a2960 : 0x4d306b, a.x, a.y + 0.31, a.z, 2.2, 1.4, 1.9, -0.57, k * 2.4, -0.32)
      const b = a.clone().add(new T.Vector3(side * 0.6, 0.21 + 0.48 * r(), (k % 2 ? 1 : -1) * 1.3))
      branch(a, b, 0.11)
      for (let j = 0; j < 5; j++) {
        const p = a.clone().lerp(b, r())
        bunch(p.x, p.y, p.z, (0.44 + r() * 1.57) * (1.06 - 0.4 * u))
      }
    }
  }
  function chochin(x, y, z, k, anchor) {
    const top = y + k * 1.38
    if (anchor !== undefined) {
      const [ax, az] = anchor
      branch(new T.Vector3(ax, top + 0.04, az), new T.Vector3(x, top, z), 0.046)
      if (Math.abs(ax - x) > 3.6) {
        add('tube', 0x25182e, ax, top * 0.5, az, 0.082, top, 0.082)
      }
    }
    add('chochin', 0xffffff, x, y, z, k, k, k, 0, 0.11, 0)
    for (const f of [-1, 1]) add('tube', 0x2b1830, x, y + f * k * 0.59, z, 0.37 * k, 0.086 * k, 0.37 * k)
    add('tube', 0xa02437, x, y - k * 0.843, z, 0.044 * k, 0.43 * k, 0.044 * k)
    add('tube', 0x201830, x, y + k * 0.997, z, 0.016 * k, 0.81 * k, 0.016 * k)
    lamps.push([x, y, z])
  }
  for (const s of [-1, 1]) {
    for (const [x, z, y, len] of [
      [7.7, 96, 6.16, 4.48],
      [7.7, 87, 6.08, 3.8],
      [13.3, 73, 7.2, 5.03],
      [13, 100, 5.88, 4.2],
    ]) {
      bough(x * s, z, -s, y, len)
    }
    for (const [x, z] of [
      [-25, -17],
      [-45, -66],
      [0, -114],
    ]) {
      for (const dz of [-8, 4]) {
        const px = x + 13 * s
        branch(new T.Vector3(px, -0.38, z + dz), new T.Vector3(px, 5.97, z + dz), 0.57)
        bough(px, z + dz, -s, 6.6, 6.8)
      }
    }
    branch(new T.Vector3(13.3 * s, 0, 73), new T.Vector3(13.3 * s, 6.5, 73), 0.48)
    branch(new T.Vector3(13 * s, 0, 100), new T.Vector3(13 * s, 5.1, 100), 0.39)
    for (const z of [87, 96, 102, 110]) {
      chochin(s * 6.65, 3.28, z, 0.81, [s * 11.21, z])
      chochin(s * 6.82, 3.16, z + 1.36, 0.56, [s * 11.21, z + 1.36])
    }
    for (const z of [70, 78, 82]) chochin(11.7 * s, 3.24, z, 0.95, [16 * s, z])
    for (const z of [-75, -70, -65, -60]) chochin(-45 + 10 * s, 3.22, z, 0.92, [-45 + 14 * s, z])
    for (let j = 0; j < 6; j++)
      chochin(s * (5.5 + j * 1.81), 4.5 + 0.68 * cos(j), -119, 0.92, [s * (5.5 + j * 1.81), -125])
  }
  return { wisteria, chochin: shade }
}
