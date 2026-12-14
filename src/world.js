import { garden } from './garden'
import { groundMaterial, materials, foliage, surface } from './surfaces'
import { tiledRoof, forest, mountain, crown, wildGrass } from './landscape'
import * as T from 'three'
import { bounds, chapters, shrines } from './data'
import { random, PI, TAU, sin, cos, abs, max, min, hypot, clamp, texture, group } from './mesh'
const [W, D] = bounds
const path = [{ x: 0, z: 137 }, ...chapters, { x: 0, z: -135 }]
function roadDistance(x, z) {
  let best = 999
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dx = b.x - a.x,
      dz = b.z - a.z
    const k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
    best = min(best, hypot(x - a.x - k * dx, z - a.z - k * dz))
  }
  return best
}
function sky(scene) {
  const mat = new T.ShaderMaterial({
    uniforms: { night: { value: surface('night') } },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 dir; uniform sampler2D night;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float fractal(vec2 p){return .5*noise(p)+.28*noise(p*2.3)+.14*noise(p*5.)+.08*noise(p*11.);}
    void main(){
      vec3 d=normalize(dir);
      float angle=atan(d.x,-d.z);
      vec2 uv=vec2(.5+(angle+.086)/3.14159,.076+asin(d.y)*1.24);
      vec3 col=texture2D(night,vec2(uv.x,clamp(uv.y,.003,.998))).rgb;
      col=mix(col,vec3(.012,.016,.096),smoothstep(.9,1.24,uv.y));
      float r=length(d-normalize(vec3(-.175,.37,-1.)));
      float light=smoothstep(.1,.14,col.b);
      col+=vec3(.095,.24,.49)*exp(-10.*r)+vec3(.34,.52,.72)*exp(-57.*abs(r-.076));
      vec2 rock=d.xy*44.;
      float mottling=fractal(rock)*.74+fractal(rock*3.9)*.26;
      vec3 moon=mix(vec3(.21,.48,.82),vec3(.89,.97,1.0),smoothstep(.26,.58,mottling));
      moon+=smoothstep(.059,.076,r)*vec3(.21,.21,.12);
      col=mix(col,moon,(1.-smoothstep(.074,.076,r))*(.56+.44*light));
      col=mix(col,vec3(.029,.051,.172),1.-smoothstep(-.12,.03,d.y));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  })
  mat.map = mat.uniforms.night.value
  const dome = new T.Mesh(new T.SphereGeometry(285, 48, 30), mat)
  dome.renderOrder = -10
  scene.add(dome)
  return dome
}
// Static geometry is batched by primitive and grid cell for frustum culling.
export function createWorld(scene, assets) {
  const R = random(101),
    dome = sky(scene),
    bins = new Map(),
    dummy = new T.Object3D()
  const obstacles = [],
    spots = [],
    lamps = [],
    props = [],
    altars = [],
    patches = []
  const block = (x, z, w, d = w) => obstacles.push({ x, z, w, d })
  const shade = (x, z, r) => spots.push([x, z, r, '#010918e8'])
  function add(name, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, basic = false) {
    const key = [name, basic, Math.floor(x / 44), Math.floor(z / 44)].join(',')
    if (!bins.has(key)) bins.set(key, { name, basic, items: [] })
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz)
    dummy.updateMatrix()
    bins.get(key).items.push([dummy.matrix.clone(), c])
  }
  const clock = { value: 0 }
  const mats = materials()
  const foliageMaple = foliage('maple', clock),
    needles = foliage('spray', clock)
  const roofMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide })
  const fallenMap = texture(64, 64, (g) => {
    g.fillStyle = '#fff'
    g.translate(32, 32)
    for (let i = -3; i <= 3; i++) {
      g.save()
      g.rotate(i * 0.79)
      g.beginPath()
      g.moveTo(-5, 1)
      g.lineTo(-6, -14)
      g.lineTo(0, -31 + 2 * i * i)
      g.lineTo(6, -12)
      g.lineTo(4, 0)
      g.fill()
      g.restore()
    }
  })
  const fallenMat = new T.MeshLambertMaterial({ map: fallenMap, alphaTest: 0.39, side: T.DoubleSide })
  const grassMat = new T.MeshLambertMaterial({ side: T.DoubleSide })
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.t = clock
    shader.vertexShader =
      'uniform float t;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=uv.y*uv.y*.13*sin(t*2.+instanceMatrix[3].x*3.);
      vColor.xyz*=.32+uv.y*.96;
    `,
      )
  }
  assets.geo.grass.dispose()
  assets.geo.grass = wildGrass()
  assets.geo.crest = new T.TorusGeometry(0.255, 0.023, 7, 30)
  assets.geo.postCap = new T.CylinderGeometry(0.65, 1, 1, 14)
  Object.assign(assets.geo, {
    roof: tiledRoof(),
    maple: crown(),
    spray: crown(),
    mountain: mountain(),
    fallen: new T.PlaneGeometry(1, 1),
  })
  const box = (...args) => add('box', ...args)
  const lit = (c, x, y, z, w, h, d) => add('box', c, x, y, z, w, h, d, 0, 0, 0, true)
  const pole = (c, x, z, y, r, h) => add('tube', c, x, y, z, r, h, r)
  const wood = 0x7a4032,
    dark = 0x1c2030,
    red = 0xd92838,
    gold = 0xf3b454
  function lantern(x, z, y = 2.1, stand = true) {
    if (stand) {
      box(dark, x, y * 0.5, z, 0.15, y, 0.15)
      box(0x45485a, x, 0.27, z, 0.52, 0.54, 0.52)
      box(0x61627a, x, 0.58, z, 0.63, 0.14, 0.63)
      block(x, z, 0.25)
    }
    const r = stand ? 0.4 : 0.31
    add('tube', 0xffc467, x, y, z, r, 0.86, r, 0, 0, 0, true)
    for (const s of [-1, 1]) {
      pole(wood, x, z, y + 0.42 * s, r * 1.12, 0.105)
      pole(0xbb4925, x, z, y + 0.29 * s, r * 1.01, 0.032)
    }
    if (stand) add('cone', dark, x, y + 0.63, z, 0.79, 0.42, 0.79, 0, PI / 8)
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8
      pole(wood, x + r * 0.969 * sin(a), z + r * 0.969 * cos(a), y, 0.018, 0.84)
    }
    lamps.push([x, y, z])
    spots.push([x, z, 5, '#ff802dbf'])
  }
  function torii(x, z, s = 1, angle = 0) {
    const X = (u) => x + u * cos(angle) * s,
      Z = (u) => z - u * sin(angle) * s
    for (const u of [-3.65, 3.65]) {
      const a = X(u),
        b = Z(u)
      pole(red, a, b, 3.55 * s, 0.355 * s, 7.1 * s)
      pole(dark, a, b, 0.55 * s, 0.438 * s, 1.1 * s)
      for (const v of [1.1, 5.45, 6.56]) pole(gold, a, b, v * s, 0.41 * s, 0.1 * s)
      block(a, b, 0.43 * s)
      shade(a, b, 1.9 * s)
      lantern(X(u * 0.79), Z(u * 0.79), 4.82 * s, false)
    }
    for (const [h, w, t, c] of [
      [5.57, 9.5, 0.32, red],
      [6.8, 10.9, 0.5, red],
      [7.2, 11.6, 0.35, dark],
    ])
      box(c, x, h * s, z, w * s, t * s, 0.84 * s, 0, angle)
    for (const side of [-1, 1])
      box(dark, X(5.9 * side), 7.38 * s, Z(5.9 * side), 1.82 * s, 0.34 * s, 0.88 * s, 0, angle, side * 0.21)
    box(gold, x, 6.1 * s, z, 1 * s, 1.58 * s, 0.58 * s, 0, angle)
    box(0x122536, x, 6.1 * s, z, 0.87 * s, 1.4 * s, 0.63 * s, 0, angle)
    for (const side of [-1, 1]) {
      const px = x + 0.355 * sin(angle) * s * side,
        pz = z + 0.355 * cos(angle) * s * side
      add('crest', 0xedbd60, px, 6.15 * s, pz, s, s, s, 0, angle, 0, true)
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5
        add(
          'ball',
          0xf6c768,
          px + 0.117 * cos(a) * s * cos(angle),
          (6.15 + 0.117 * sin(a)) * s,
          pz - 0.117 * cos(a) * s * sin(angle),
          s * 0.092,
          s * 0.055,
          s * 0.018,
          0,
          angle,
          a,
          true,
        )
      }
    }
    for (let j = -4; j <= 4; j++) {
      const t = j * 0.64
      box(
        0xdaab65,
        X(t),
        s * (4.57 + t * t * 0.092),
        Z(t),
        0.75 * s,
        0.078 * s,
        0.078 * s,
        0,
        angle,
        0.18 * t,
      )
      if (j % 2 === 0)
        box(0xfff0cc, X(t), s * (4.28 + t * t * 0.092), Z(t), 0.17 * s, 0.5 * s, 0.04 * s, 0, angle, 0.13)
    }
  }
  function house(x, z, width = 7, depth = 6, floors = 1) {
    block(x, z, width / 2 + 0.23, depth / 2 + 0.23)
    shade(x, z, width * 1.35)
    box(0x59556a, x, 0.29, z, width + 0.68, 0.58, depth + 0.68)
    for (let j = 0; j < floors; j++) {
      const w = width * (1 - j * 0.092),
        d = depth * (1 - j * 0.092),
        base = 0.5 + j * 3.55
      box(0x6a4140, x, base + 1.6, z, w, 3.2, d)
      for (const side of [-1, 1]) {
        for (const rot of [true, false]) {
          const len = rot ? w : d,
            dep = rot ? d : w
          function beam(t, y, extra, a, b, e, c, glow = false) {
            const pos = side * (dep * 0.5 + extra)
            const method = glow ? lit : box
            method(c, x + (rot ? t : pos), base + y, z + (rot ? pos : t), rot ? a : e, b, rot ? e : a)
          }
          const n = Math.floor(len / 1.85)
          for (let k = 0; k < n; k++) {
            const t = ((k + 0.5) * len) / n - len / 2
            beam(t, 1.79, 0.03, len / n - 0.18, 1.81, 0.08, R() > 0.22 ? 0xffc072 : 0x733d2f, true)
            for (let m = -1; m <= 1; m++) beam(t + m * 0.39, 1.79, 0.1, 0.045, 1.81, 0.07, wood)
          }
          for (let k = 0; k <= n; k++) beam((k * len) / n - len / 2, 1.54, 0.12, 0.18, 3.2, 0.2, wood)
          for (const y of [0.7, 1.4, 2.06, 2.71, 3.02])
            beam(0, y, 0.13, len + 0.32, y === 1.4 || y === 2.06 ? 0.065 : 0.16, 0.1, wood)
        }
        box(red, x, base + 3, z + side * (d * 0.5 + 0.24), w + 1, 0.27, 0.32)
      }
      const roofHeight = j === floors - 1 ? 2.66 : 1.73
      add('roof', 0x46607a, x, base + 3.2, z, w + 3.1, roofHeight, d + 3.1)
      for (const s of [-1, 1]) {
        box(dark, x, base + 3.01, z + s * (d / 2 + 0.96), w + 2, 0.22, 0.23)
        box(dark, x + s * (w / 2 + 0.96), base + 3.01, z, 0.23, 0.22, d + 2)
        for (let n = -3; n <= 3; n++) {
          box(wood, x + (n * w) / 7, base + 2.91, z + s * (d / 2 + 0.64), 0.17, 0.25, 1.46, s * -0.23)
          box(wood, x + s * (w / 2 + 0.64), base + 2.91, z + (n * d) / 7, 1.46, 0.25, 0.17, 0, 0, s * 0.23)
        }
      }
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          pole(
            gold,
            x + (w / 2 + 1.5) * a,
            z + (d / 2 + 1.5) * b,
            base + 3.3 + 0.28 * roofHeight,
            0.083,
            0.28,
          )
      for (const a of [-1, 1]) lantern(x + a * (w / 2 + 0.41), z + d / 2 + 0.43, base + 2.27, false)
    }
    if (floors >= 3) {
      pole(gold, x, z, floors * 3.55 + 2.3, 0.135, 5)
      for (let j = 0; j < 5; j++) pole(gold, x, z, floors * 3.55 + 2.6 + j * 0.38, 0.62 - 0.085 * j, 0.14)
    }
  }
  const { pine, maple } = forest(add, shade, block)
  function bamboo(x, z) {
    for (let i = 0; i < 8; i++) {
      const px = x + R() * 2,
        pz = z + R() * 2,
        h = 5 + R() * 7
      add('tube', 0x427456, px, h / 2, pz, 0.088, h, 0.088, 0, 0, R() * 0.12 - 0.06)
      for (let j = 0; j < 4; j++)
        add(
          'spray',
          0x6fa765,
          px + R() - 0.5,
          h * (0.52 + j * 0.13),
          pz,
          2.05,
          1.22,
          1,
          1.1,
          j,
          j % 2 ? 0.35 : -0.35,
        )
    }
    shade(x + 1, z + 1, 3)
    block(x + 1, z + 1, 1)
  }
  for (let i = 0; i < 92; i++) {
    const t = (i / 92) * TAU,
      x = sin(t) * 183,
      z = cos(t) * 199,
      h = 6 + R() * 13
    add('mountain', 0x1c314a, x, h * 0.135, z, 24 + R() * 23, h, 32, 0, t, R() * 0.3)
  }
  for (const s of [-1, 1])
    for (const flip of [true, false]) {
      const k = flip ? W : D
      for (let i = -k; i <= k; i += 3.5) {
        const x = flip ? i : s * (W + 4),
          z = flip ? s * (D + 4) : i
        add('rock', 0x354157, x, 0.5, z, 4 + R() * 3, 3 + R() * 5, 5 + R() * 2, 0, R() * 3)
        pine(x, z, 12 + R() * 11)
      }
    }
  torii(0, 90, 0.94)
  torii(0, 62, 1.2)
  for (const s of [-1, 1]) {
    for (const z of [113, 102, 92, 82, 71, 60]) {
      const hx = s === 1 && z === 60 ? 26 : s * (z === 71 || z === 82 ? 18 : 13)
      house(hx, z, 7 + R() * 2, 7, R() > 0.52 ? 2 : 1)
      lantern(s * (z === 71 || z === 82 ? 11 : 5.5), z - 1)
    }
    for (const z of [96, 87, 64]) maple(s * (z === 64 ? (s === 1 ? 20 : 11) : 7.7), z, 8 + R() * 3)
    for (let j = 0; j < 5; j++) house(s * (29 + j * 8), 101 - R() * 22, 6, 7, 1)
    house(s * 17, -116, 9, 9, 3)
    maple(s * 10.3, -121, 12, true)
    for (let i = 0; i < 9; i++) {
      const x = 42 + s * 14,
        z = 19 + i * 3.6
      if (roadDistance(x + 1, z + 1) > 3.8) bamboo(x, z)
    }
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 4; j++) {
        const x = -25 + s * (13 + j * 2),
          z = -23 + i * 3.5
        if (roadDistance(x, z) < 3) continue
        box(0x394456, x, 0.3, z, 1.3, 0.6, 1.3)
        box(0x667583, x, 1, z, 0.72, 1.6, 0.57)
        block(x, z, 0.45)
      }
    for (let i = 0; i < 5; i++)
      if (roadDistance(-45 + s * 11, -77 + i * 5) > 3) lantern(-45 + s * 11, -77 + i * 5)
  }
  house(-5, 47, 10, 9, 4)
  house(-23, -36, 8, 8, 4)
  house(0, -128, 13, 9, 5)
  torii(0, -95, 1.26)
  torii(-45, -75, 1.62)
  for (const [i, c] of chapters.entries()) {
    if (i === 0) continue
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8,
        x = c.x + 12.2 * cos(a),
        z = c.z + 12.2 * sin(a)
      if (roadDistance(x, z) > 3.6) lantern(x, z)
      if (i >= 2 && roadDistance(x, z) > 7) maple(x + cos(a) * 5, z + sin(a) * 5, 8 + R() * 3, i === 2)
    }
  }
  for (let i = 2; i <= 5; i++) {
    const { x, z } = path[i - 1],
      dx = path[i].x - x,
      dz = path[i].z - z,
      len = hypot(dx, dz)
    const a = Math.atan2(-dx, -dz)
    const firstGate = i === 2 ? 22 : 17
    for (let k = firstGate; k < len - 14; k += 9) {
      for (const s of [-1, 1]) {
        const px = x + (dx * k) / len + s * cos(a) * 4.5,
          pz = z + (dz * k) / len - s * sin(a) * 4.5
        lantern(px, pz)
        if (i === 2 || i === 3) bamboo(px + s * 3, pz + 3)
      }
      if (k === firstGate || i === 5) torii(x + (dx * k) / len, z + (dz * k) / len, 1, a)
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = (R() * 2 - 1) * W,
      z = (R() * 2 - 1) * D
    if (
      roadDistance(x, z) < 9 ||
      chapters.some((c) => hypot(c.x - x, c.z - z) < 18) ||
      shrines.some(([a, b]) => hypot(a - x, b - z) < 6) ||
      (abs(x) < 34 && z > 47)
    )
      continue
    if (R() < 0.12) maple(x, z, 5 + R() * 5, z < 0 && z > -53)
    else if (R() < 0.64) pine(x, z, 5 + R() * 12)
    else {
      const k = 0.4 + R() * 2.25
      add('rock', 0x344257, x, 0.2, z, k, k * 1.13, k * 0.85, 0, R() * 6)
      block(x, z, k * 0.75)
      shade(x, z, k * 1.7)
    }
  }
  for (let i = 0; i < 10800; i++) {
    const x = (R() * 2 - 1) * W,
      z = (R() * 2 - 1) * D
    if (roadDistance(x, z) < 3 || chapters.some((c) => hypot(c.x - x, c.z - z) < 12)) continue
    const h = R() * 0.45 + 0.09
    add('grass', i % 4 ? 0x547439 : 0x978e48, x, h * 0.5, z, 0.67, h, 0.67, 0, x)
    if (i % 9 === 0) add('grass', 0x8b9d41, x + 0.175, h * 0.45, z + 0.195, 0.57, h * 0.9, 0.61, 0, z)
  }
  for (const [x, z] of shrines) {
    torii(x, z - 2, 0.65)
    box(0x334359, x, 0.34, z, 2.1, 0.68, 2.1)
    box(0x546277, x, 0.79, z, 1.65, 0.25, 1.65)
    const orb = assets.shape(scene, 'leaf', 0x43ffb8, x, 2, z, 0.43, 0.78, 0.43, true)
    altars.push({ x, z, orb })
    spots.push([x, z, 5, '#1bf8b487'])
  }
  // Small triangles avoid unstable clipping when looking almost parallel
  // to the road from the close-up camera.
  const ground = new T.Mesh(new T.PlaneGeometry(W * 2, D * 2, 44, 54), groundMaterial(path, spots))
  scene.add(ground)
  ground.rotation.x = -PI / 2
  ground.receiveShadow = true
  const common = new T.MeshLambertMaterial()
  const shaders = {
    ...garden(assets, clock, add, lamps),
    grass: grassMat,
    box: mats.timber,
    stake: mats.timber,
    tube: mats.timber,
    rock: mats.rock,
    roof: roofMat,
    maple: foliageMaple,
    spray: needles,
    fallen: fallenMat,
  }
  const ranges = { wisteria: 38, chochin: 53, grass: 26, fallen: 22, maple: 52, spray: 67 }

  const color = new T.Color()
  for (const { name, basic, items } of bins.values()) {
    const material = basic ? mats.window : shaders[name] || common
    const inst = new T.InstancedMesh(assets.geo[name], material, items.length)
    inst.castShadow = !basic && ['roof', 'box', 'tube', 'stake', 'rock', 'maple'].includes(name)
    inst.receiveShadow = !basic && !['spray', 'grass', 'fallen', 'maple'].includes(name)
    items.forEach(([m, c], i) => {
      inst.setMatrixAt(i, m)
      inst.setColorAt(i, color.set(c))
    })
    scene.add(inst)
    inst.computeBoundingSphere()
    patches.push({ inst, r: inst.boundingSphere.radius + (ranges[name] ?? 95) })
  }
  const lightMat = new T.SpriteMaterial({
    map: assets.glow,
    color: 0xff7430,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  })
  const halos = lamps.map(([x, y, z]) => {
    const m = new T.Sprite(lightMat)
    m.position.set(x, y, z)
    m.scale.setScalar(4.25)
    scene.add(m)
    return m
  })
  const woodCache = new Map()
  function plank(c) {
    if (!woodCache.has(c))
      woodCache.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          map: mats.cedar,
          bumpMap: mats.cedar,
          bumpScale: 0.25,
          roughness: 0.59,
        }),
      )
    return woodCache.get(c)
  }
  function crate(x, z) {
    const g = group(scene, x, 0, z),
      add = (c, ...args) => assets.shape(g, 'box', plank(c), ...args)
    add(0x715040, 0, 0.58, 0, 1.14, 1.13, 1.14)
    for (const s of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        add(i % 2 ? 0xd89260 : 0xc68556, 0.23 * i, 0.58, s * 0.582, 0.221, 1.14, 0.039)
        add(i % 2 ? 0xd89260 : 0xc68556, s * 0.582, 0.58, 0.23 * i, 0.039, 1.14, 0.221)
      }
      add(0x784626, 0, 0.58 + s * 0.46, 0, 1.27, 0.115, 1.27)
      add(0x855741, s * 0.548, 0.58, 0, 0.085, 1.2, 1.244)
      add(0xd0915e, 0, 0.58, s * 0.622, 0.105, 1.36, 0.045).rotation.z = -s * 0.82
    }
    for (const sign of [-1, 1]) {
      for (const h of [0.12, 1.04])
        for (const k of [-1, 1])
          assets.shape(g, 'ball', 0x392b25, sign * 0.55, h, k * 0.638, 0.028, 0.028, 0.015)
    }
    g.rotation.y = 0.14 * sin(x * 7 + z * 3)
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    assets.shade(g, 1.55)
    props.push({ x, z, g })
  }
  for (const c of chapters)
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5,
        x = c.x + cos(a) * 9,
        z = c.z + sin(a) * 9
      if (roadDistance(x, z) > 3.1) crate(x, z)
    }
  for (const s of [-1, 1]) {
    crate(s * 2.8, 95)
    crate(s * 3.6, 86)
  }
  // Freestanding wood fences and posts which can be cut down along the lane.
  function fence(x, z, angle) {
    const g = group(scene, x, 0, z)
    g.rotation.y = angle
    for (const side of [-1, 1]) {
      assets.shape(g, 'tube', plank(0x935439), side * 1.12, 0.67, 0, 0.093, 1.34, 0.093)
      assets.shape(g, 'postCap', 0xbd8741, side * 1.12, 1.329, 0, 0.12, 0.116, 0.12)
      assets.shape(g, 'box', plank(0xa37251), 0, 0.71 + side * 0.26, 0, 2.67, 0.19, 0.124)
    }
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    const shadow = assets.shade(g, 2, 0.71)
    shadow.scale.y = 1.32
    props.push({ x, z, g, fence: true })
  }
  for (const c of chapters)
    for (const dir of [-1, 1]) {
      for (let k = -1; k < 2; k++) {
        const x = c.x + dir * 9.9,
          z = c.z + k * 2.76
        if (roadDistance(x, z) > 4.5) fence(x, z, PI / 2)
      }
    }
  for (const dir of [-1, 1]) for (let z = 87; z < 104; z += 2.8) fence(4.35 * dir, z, PI / 2)
  const points = new T.BufferGeometry(),
    pos = new Float32Array(3 * 650)
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (R() - 0.5) * 58
    pos[i + 1] = R() * 16
    pos[i + 2] = (R() - 0.5) * 58
  }
  points.setAttribute('position', new T.BufferAttribute(pos, 3))
  const petals = new T.Points(
    points,
    new T.PointsMaterial({
      color: 0xffc8ed,
      map: fallenMap,
      size: 0.107,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  )
  scene.add(petals)
  const mistMap = texture(256, 128, (g) => {
    const rand = random(772)
    for (let i = 0; i < 144; i++) {
      const x = 24 + rand() * 208,
        y = 48 + rand() * 32,
        r = 10 + rand() * 45
      const fade = g.createRadialGradient(x, y, 0, x, y, r)
      fade.addColorStop(0, '#deebff2c')
      fade.addColorStop(1, '#deebff00')
      g.fillStyle = fade
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  const mist = chapters.flatMap((c, j) =>
    [-1, 1].map((s) => {
      const cloud = new T.Sprite(
        new T.SpriteMaterial({
          map: mistMap,
          color: 0xaa9dec,
          opacity: 0.15,
          transparent: true,
          depthWrite: false,
        }),
      )
      cloud.position.set(c.x + 9 * s, 0.54, c.z + 5 * s)
      cloud.scale.set(25, 3.6, 1)
      scene.add(cloud)
      return { cloud, center: cloud.position.x, phase: j * 1.71 + s }
    }),
  )
  const warm = Array.from({ length: 4 }, () => {
    const l = new T.PointLight(0xff7837, 0, 11, 1.68)
    scene.add(l)
    return l
  })
  function update(p, t, camera, used, dt) {
    clock.value = t
    for (const { cloud, center, phase } of mist) {
      cloud.position.x = center + sin(t * 0.17 + phase) * 5
      const d = cloud.position.distanceTo(camera.position)
      cloud.visible = d < 48 && d > 5
      cloud.material.opacity = Math.min(0.19, Math.max(0, d - 5) * 0.023)
    }
    dome.position.copy(camera.position)
    const chosen = []
    for (const [x, y, z] of lamps) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2 + y * y
      if (d < 260) chosen.push({ d, x, y, z })
    }
    chosen.sort((a, b) => a.d - b.d)
    warm.forEach((l, i) => {
      const source = chosen[i]
      if (!source) {
        l.intensity = 0
        return
      }
      l.position.set(source.x, source.y, source.z)
      l.intensity = (23 + sin(t * 3.2 + i) * 1.7 + sin(t * 7 + i) * 0.49) * Math.max(0, 1 - source.d / 260)
    })
    for (const { inst, r } of patches)
      inst.visible = inst.boundingSphere.center.distanceToSquared(camera.position) < r * r
    for (const sprite of halos) sprite.visible = sprite.position.distanceToSquared(camera.position) < 1600
    for (const prop of props) prop.g.visible = !prop.broken && hypot(prop.x - p.x, prop.z - p.z) < 45
    altars.forEach(({ orb }, i) => {
      orb.visible = !used.has(i)
      orb.position.y = 2 + sin(t * 3) * 0.25
      orb.rotation.y = t * 2
    })
    const driftX = petals.position.x - p.x,
      driftZ = petals.position.z - p.z
    petals.position.set(p.x, 0, p.z)
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = ((pos[i] + 29 + 232 + driftX + dt * (0.71 + 0.48 * sin(i + t * 1.8))) % 58) - 29
      pos[i + 2] = ((pos[i + 2] + 29 + 348 + driftZ) % 58) - 29
      pos[i + 1] = (pos[i + 1] + 16 - (0.83 + 0.45 * sin(i + t * 2)) * dt) % 16
    }
    points.attributes.position.needsUpdate = true
  }
  return { update, obstacles, props, altars }
}
