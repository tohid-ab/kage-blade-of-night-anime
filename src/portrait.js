import * as T from 'three'
import { texture, TAU } from './mesh'

// Designed in flat ink on the front of the head. Units correspond to
// millimetres on the sculpt, with the eye line just below the origin.
function paint(id) {
  return texture(1024, 1024, (ctx, w, h) => {
    const skin = ['#ffddc7', '#ffe0d0', '#df9c78'][id],
      shadow = ['#c38285', '#da9088', '#a16061'][id],
      ink = ['#20142c', '#2a0f20', '#1e1129'][id],
      iris = [
        ['#132344', '#177db1', '#7afff1'],
        ['#66182c', '#ff6b1a', '#ffe570'],
        ['#2b1346', '#9253d6', '#ffbfff'],
      ][id]
    ctx.scale(w / 380, h / 380)
    ctx.translate(190, 170)
    const path = (color, d) => {
      ctx.fillStyle = color
      ctx.fill(new Path2D(d))
    }
    const line = (color, t, d) => {
      ctx.lineWidth = t
      ctx.strokeStyle = color
      ctx.stroke(new Path2D(d))
    }
    const ellipse = (color, x, y, r, b = r) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, r, b, 0, 0, TAU)
      ctx.fill()
    }
    ctx.fillStyle = skin
    ctx.fillRect(-190, -170, 380, 380)
    path(
      shadow,
      'M-190 -178H190V210H-190V-178 M-135 63 L-105 117 L-49 171 L1 196 L43 168 L116 92 L134 44 L141 -24 L124 -65 L87 -54 L81 -97 L31 -82 L9 -49 L13 -70 L-55 -81 L-90 -47 L-85 -84 L-134 -44Z',
    )
    // Fine cheek strokes, tapered eyebrows and layered cel-painted irises.
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.scale(s, 1)
      const flush = ctx.createRadialGradient(80, 59, 1, 80, 59, 40)
      flush.addColorStop(0, id === 1 ? '#ee59683a' : '#e7596029')
      flush.addColorStop(1, '#ef717100')
      ellipse(flush, 80, 58, 39, 22)
      for (let j = 0; j < 4; j++) line(shadow, 0.75, `M${79 + j * 6} 52l-4 6`)
      ctx.translate(67, 15)
      ctx.scale(id === 2 ? 0.94 : 1, id === 1 ? 1.1 : id === 2 ? 0.86 : 1)
      path(shadow, 'M-44 14L-51 -16 Q-36 -16 -11 -27 Q15 -40 50 -31 Q39 -15 32 -5 L34 6 L17 -11 L-16 -6Z')
      path(
        ink,
        id === 1
          ? 'M-53 -32 Q-35 -33 -2 -48 Q29 -60 51 -48 Q21 -53 -3 -41 Q-36 -24 -53 -32Z'
          : 'M-54 -29 L-47 -35 Q-39 -31 -9 -46 L13 -54 L6 -50 Q32 -57 52 -47 Q28 -52 6 -42 L-30 -27 L-21 -33 Q-41 -24 -54 -29',
      )
      line(ink, 1.1, 'M-43 -15 Q-7 -36 29 -30')
      const eye = new Path2D('M-44 13 Q-35 -11 2 -18 Q29 -23 41 -17 L36 2 Q28 26 5 27 Q-17 27 -44 13Z')
      ctx.fillStyle = '#fffcff'
      ctx.fill(eye)
      ctx.save()
      ctx.clip(eye)
      path('#cbc5db', 'M-48 -31L60 -34L50 -1 Q-3 -13 -45 14Z')
      ctx.translate(-3, 0)
      ellipse(ink, 0, 0, 24.5, 29.5)
      const g = ctx.createLinearGradient(0, -14, 0, 31)
      g.addColorStop(0, iris[0])
      g.addColorStop(0.39, iris[0])
      g.addColorStop(0.62, iris[1])
      g.addColorStop(0.93, iris[2])
      ellipse(g, 0, 0, 21.1, 26.7)
      path(iris[2], 'M-18 9Q-4 24 18 9Q13 23 -4 23L-9 19L-10 21Z')
      ellipse(ink, 0, -2, 9, 17)
      ellipse(iris[2], -7, 15, 2.8, 1.8)
      ellipse('#ffffff', -10 * s, -7, 6.6, 7.5)
      ellipse('#ffffff', 12 * s, 8, 2.7)
      ctx.restore()
      path(
        ink,
        'M-46 16 Q-31 -13 2 -16 L19 -17 L14 -15 Q29 -18 37 -14 L37 -4 L30 12 Q41 1 44 -14 L52 -23 L44 -21 L48 -27 L39 -23 Q1 -28 -23 -12 Q-42 -2 -46 16Z',
      )
      if (id === 1) path(ink, 'M32 -18L53 -28 L42 -14 L51 -15 L41 -9L37 1L43 1L35 6Z')
      line(ink, 1.65, 'M-33 19Q-14 28 8 26M19 23L28 17')
      line(shadow, 1.2, 'M-22 30Q-1 35 11 30')
      ctx.restore()
    }
    if (id === 2) {
      path('#742441', 'M-117 -29L-98 -8 L-111 -44L-105 -44L-72 -15L-87 -47Z')
      path('#8d3046', 'M-115 34 L-96 56 L-101 52 L-81 85 L-109 53 L-102 59Z')
    }
    if (id === 0) path('#a76371', 'M88 46L100 73L99 65L110 86L101 53L100 60Z')
    if (id === 1) ellipse(ink, -97, 48, 1.65)
    path(shadow, 'M-1 45L-8 72L-2 82L9 75L3 74Z')
    path(ink, 'M-8 72L-2 82L-10 76Z')
    line('#fff7ee', 2.3, 'M0 64L1 69')
    path(shadow, 'M-13 135Q0 138 14 135L0 141Z')
    path(
      ink,
      id === 1
        ? 'M-32 118 Q-10 121 0 119 Q11 120 31 114 Q15 123 0 122 Q-23 123 -32 118'
        : 'M-36 122 Q-21 116 3 117 Q22 117 34 121 Q-4 117 -36 122',
    )
  })
}

export function portrait(id, geometry) {
  const map = paint(id)
  const { uv, position: p } = geometry.attributes
  const fade = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    uv.setXY(i, 0.5 - x / 0.38, (y + 0.21) / 0.38)
    fade.push(T.MathUtils.smoothstep(-z, 0.038, 0.09))
  }
  geometry.setAttribute('projection', new T.Float32BufferAttribute(fade, 1))
  const lid = { value: 0 }
  const mat = new T.MeshBasicMaterial({ map })
  mat.onBeforeCompile = (s) => {
    s.uniforms.lid = lid
    s.uniforms.skinShade = { value: new T.Color([0xc38285, 0xda9088, 0xa16061][id]) }
    s.vertexShader =
      'attribute float projection;varying float face;varying vec3 faceNormal;\n' +
      s.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nface=projection;faceNormal=normalMatrix*normal;',
      )
    s.fragmentShader =
      'varying float face;varying vec3 faceNormal;uniform float lid;uniform vec3 skinShade;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 p=vMapUv;
      vec2 d=vec2(abs((p.x-.5)*380.)-67.,(p.y-.51316)*380.);
      float close=clamp((lid-.03)*1.25,0.,1.)*(1.-smoothstep(38.,49.,abs(d.x)));
      float y=d.y-.146*d.x+4.;
      float fold=(1.-smoothstep(18.,33.,abs(d.y)));
      p.y+=tanh(.41*y)*close*fold*.076;
      vec3 tone=texture2D(map,p).rgb;
      vec3 cut=texture2D(map,vec2(p.x,.427)).rgb;
      tone=mix(tone,cut,close*fold*smoothstep(.37,.93,close));
      tone=mix(tone,vec3(.018,.008,.029),close*(1.-smoothstep(1.,2.7,abs(y))));
      vec3 n=normalize(faceNormal);
      float sh=1.-smoothstep(-.53,-.46,dot(n,vec3(-.84,.48,.34)));
      diffuseColor.rgb=mix(skinShade,tone,face)*mix(vec3(.9,.83,.92),vec3(.72,.57,.71),sh);
    `,
      )
  }
  return { mat, lid }
}

// Angular lacquered masks for the five enemy ranks. The same UVs on both
// sides of the skull hide the painted seams under the hair.
export function demonMask(id, geometry) {
  const gold = '#ffca67',
    ink = '#160f27',
    accent = ['#ff213d', '#ff7208', '#ca66ff', '#ff2b46', '#ff013b'][id]
  const map = texture(512, 512, (g, w, h) => {
    g.scale(w / 380, h / 380)
    g.translate(190, 170)
    const bone = ['#dbcdd4', '#bc3352', '#b39ed6', '#7b253e', '#f1ded3'][id]
    const fill = (c, d) => {
      g.fillStyle = c
      g.fill(new Path2D(d))
    }
    g.fillStyle = ink
    g.fillRect(-190, -170, 380, 380)
    for (const sign of [-1, 1]) {
      g.save()
      g.scale(sign, 1)
      fill(bone, 'M-3 -119L152 -102L160 12L131 78L88 107L63 157L21 190H-4Z')
      fill('#412243', 'M48 196L108 100L147 70L130 88L95 194ZM20 66L88 93L121 80L91 99Z')
      fill(ink, 'M-2 14 Q24 15 51 -11 L122 -41 L92 -14 L142 -19 L100 15 Q77 77 5 46Z')
      fill(ink, 'M13 3 L55 -41 L111 -69 L70 -34L59 -38L37 -6Z')
      fill(accent, 'M16 26Q61 16 103 -7Q74 41 55 44Q25 50 16 26Z')
      fill('#ffdc8d', 'M24 29L78 12L58 35L40 39Z')
      fill(ink, 'M47 6L56 19L50 42L44 24Z')
      fill(id === 4 ? gold : '#812040', 'M56 57Q100 34 120 17 L100 47 L126 35 L94 65 L76 74 L91 55Z')
      fill('#331935', 'M0 84L18 72L31 78L22 88L8 89Z')
      fill(ink, 'M-2 109 L29 107L86 88Q70 137 39 147L-2 154Z')
      for (let i = 0; i < 4; i++) {
        const x = i * 16,
          y = 113 - i * 3
        fill('#fff3ce', `M${x} ${y}l13 -3 -6 ${i === 3 ? 42 : 18}Z`)
      }
      fill('#4b2846', 'M0 -94L13 -69L0 -6Z')
      if (id === 2 || id === 4) fill(gold, 'M7 -34 L46 -87L23 -36L14 -26Z')
      g.restore()
    }
  })
  const { uv, position: p } = geometry.attributes
  for (let i = 0; i < p.count; i++) {
    const front = p.getZ(i) < -0.048
    uv.setXY(i, front ? 0.5 - p.getX(i) / 0.38 : 0, (p.getY(i) + 0.21) / 0.38)
  }
  return new T.MeshBasicMaterial({ map })
}
