import * as T from 'three'
import { PI, TAU, cos, sin, texture, random } from './mesh'

// Loft elliptical profiles along a joint's local Y axis. Each row sets the height,
// half width, depth, forward offset and the amplitude of gathered fabric folds.
export function loft(rows, count = 36, pleats = 0, opening = 0) {
  const vertices = [],
    uv = [],
    faces = [],
    n = count + 1
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, z = 0, f = 0] = rows[j]
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        a = (u - 0.5) * (TAU - opening)
      const k = 1 + f * (sin(pleats * a + 0.76 * y) + 0.3 * cos(pleats * 2 * a - y))
      const hem = opening && j === 0 ? 0.036 * cos(8 * a) + 0.058 * sin(a * 2.5) : 0
      vertices.push(w * sin(a) * k, y + hem, z + d * cos(a) * k)
      uv.push(u, (y - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]))
      if (j && i) {
        const v = j * n + i
        faces.push(v - n - 1, v - n, v, v - n - 1, v, v - 1)
      }
    }
  }
  const g = geometry(vertices, uv, faces)
  if (!opening) {
    const normal = g.attributes.normal
    for (let j = 0; j < rows.length; j++) {
      const l = j * n,
        r = l + count
      const avg = new T.Vector3()
        .fromBufferAttribute(normal, l)
        .add(new T.Vector3().fromBufferAttribute(normal, r))
        .normalize()
      normal.setXYZ(l, ...avg)
      normal.setXYZ(r, ...avg)
    }
  }
  return g
}
export function geometry(vertices, uv, faces) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
// Tapered, curved strands built from a local frame along a spine.
export function strand(points, radius, flat = 0.56, steps = 10) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const frames = curve.computeFrenetFrames(steps, false)
  const vertices = [],
    uv = [],
    faces = [],
    size = 7
  for (let t = 0; t <= steps; t++) {
    const u = t / steps,
      center = curve.getPointAt(u)
    const r = radius * (0.74 + 0.35 * sin(u * PI)) * (1 - 0.994 * u ** 1.6)
    for (let k = 0; k < size; k++) {
      const a = (k * TAU) / size
      const pt = center
        .clone()
        .addScaledVector(frames.normals[t], r * sin(a))
        .addScaledVector(frames.binormals[t], r * flat * cos(a))
      vertices.push(...pt)
      uv.push(k / size, u)
      if (t) {
        const i = t * size + k,
          j = t * size + ((k + 1) % size)
        faces.push(i - size, i, j, j, j - size, i - size)
      }
    }
  }
  return geometry(vertices, uv, faces)
}
export function cord(points, width, segments = 12) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))),
    segments,
    width,
    6,
    false,
  )
}
export function steel(top, bottom) {
  const v = [],
    uv = [],
    f = []
  for (let i = 0; i <= 32; i++) {
    const u = i / 32,
      y = 0.084 * u * u,
      taper = 1 - 0.13 * u - 0.87 * Math.max(0, (u - 0.91) / 0.09)
    v.push(0, y + top * taper, -0.255 - u * 1.34, 0, y + bottom * taper, -0.255 - u * 1.34)
    uv.push(u, 1, u, 0)
    const j = i * 2
    if (i) f.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  return geometry(v, uv, f)
}
export function silk(id, enemy) {
  const map = texture(768, 512, (g, w, h) => {
    const rand = random(93)
    const base = enemy
      ? ['#201525', '#37182a', '#361e49', '#441729', '#4a1024'][id]
      : ['#0b223b', '#9c1424', '#2d1949'][id]
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    const accent = enemy ? '#d9a470' : ['#81dcec', '#ffbd56', '#efbe79'][id]
    g.lineWidth = 2.2
    if (!enemy && id === 0) {
      for (let j = 0; j <= 8; j++)
        for (let i = -1; i < 9; i++) {
          const x = i * 96 + (j % 2) * 48,
            y = 279 + j * 26
          g.globalAlpha = Math.min(1, 0.17 + j * 0.11)
          g.fillStyle = base
          g.beginPath()
          g.arc(x, y, 48, PI, TAU)
          g.fill()
          for (let n = 0; n < 6; n++) {
            g.strokeStyle = n % 2 ? '#43a6bb' : '#c2e5dd'
            g.beginPath()
            g.arc(x, y, 48 - n * 7, PI, TAU)
            g.stroke()
          }
        }
      g.globalAlpha = 1
      for (let j = 0; j < 9; j++) {
        const x = j * 96 - 60,
          y = 359 + sin(j * 1.6) * 49
        for (let k = 0; k < 8; k++) {
          g.strokeStyle = k % 3 ? '#bfedef' : '#037897'
          g.lineWidth = k % 2 ? 2 : 3
          g.beginPath()
          g.moveTo(x - 49, y + k * 5)
          g.bezierCurveTo(x + 21, y + 18 + k * 4, x + 8, y - 72 + k * 4, x + 74, y - 56 + k * 5)
          g.stroke()
        }
      }
    } else {
      for (let j = 0; j < 26; j++) {
        g.save()
        g.translate(32 * j, 495)
        g.rotate(0.29 * sin(j))
        const y = -100 - rand() * 215
        g.beginPath()
        g.moveTo(0, 0)
        if (id === 1 && !enemy) g.bezierCurveTo(87, y * 0.47, -44, y * 0.55, 67, y)
        else {
          g.lineTo(48, y * 0.64)
          g.lineTo(19, y * 0.53)
          g.lineTo(59, y)
        }
        g.lineWidth = j % 3 ? 3 : 7
        g.strokeStyle = accent
        g.stroke()
        g.restore()
      }
    }
    g.globalAlpha = 1
    g.fillStyle = '#0c1528'
    g.fillRect(0, 470, w, 42)
    g.fillStyle = '#dcb26b'
    for (const i of [470, 477, 498]) g.fillRect(0, i, w, i === 498 ? 8 : 3)
    for (let j = 0; j < 24; j++) {
      g.beginPath()
      g.arc(j * 32, 489, 5, 0, TAU)
      g.fill()
    }
    for (let j = 0; j < 47000; j++) {
      g.fillStyle = rand() > 0.5 ? '#fcf2cb10' : '#0208172c'
      g.fillRect(rand() * w, rand() * h, rand() * 2, rand() * 7)
    }
  })
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map, roughness: 0.74, side: T.DoubleSide })
}

// A split windblown scarf. Motion is rooted at the collar and progresses along
// the free edge with delayed bends and a moving twist across its width.
export function streamer(side) {
  const g = new T.PlaneGeometry(1, 1, 4, 20)
  const p = g.attributes.position
  g.boundingSphere = new T.Sphere(new T.Vector3(), 2.4)
  function wave(t, run, turn, swing) {
    for (let j = 0; j <= 20; j++) {
      const u = j / 20,
        phase = t * 5.6 - u * 6.1 + side * 0.48
      const curl = cos(phase * 0.87) * 0.43 + swing * 0.57 + side * 0.15
      for (let k = 0; k <= 4; k++) {
        const a = (k / 4 - 0.5) * (0.137 + 0.025 * sin(u * PI))
        const f = u * (side === 1 ? 1.31 : 0.97)
        const x = f * (0.34 + side * 0.23 + 0.26 * sin(phase * 0.61) - turn * 0.36 + swing * 0.55)
        const y = f * (-0.57 + 0.44 * run + 0.13 * side + 0.137 * sin(phase)) + 0.048 * sin(u * PI)
        const z = f * (0.71 + 0.31 * run + 0.064 * cos(phase * 1.3))
        p.setXYZ(j * 5 + k, x + a * cos(curl), y + a * sin(curl), z - a * 0.24 * sin(phase))
      }
    }
    p.needsUpdate = true
    g.computeVertexNormals()
  }
  wave(0, 0, 0, 0)
  return { g, wave }
}
