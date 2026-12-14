import * as T from 'three'
import { texture, random, TAU, cos, sin } from './mesh'
import { bounds, chapters, shrines } from './data'

const images = {}
export async function prepareMaterials() {
  await Promise.all(
    ['stone', 'moss', 'cedar', 'night'].map(async (key) => {
      if (images[key]) return
      const img = new Image()
      img.src = window.kageArt?.[key] ?? '/art/' + key + '.webp'
      await img.decode()
      images[key] = img
    }),
  )
}
export function surface(key, u = 1, v = 1) {
  const map = new T.Texture(images[key])
  map.needsUpdate = true
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping
  map.repeat.set(u, v)
  map.anisotropy = 8
  return map
}

// Red maps the cobbled paths, green is baked contact shadow, blue is lantern spill.
function groundMask(path, spots) {
  const [w, d] = bounds
  return texture(1536, 1536, (g, W, H) => {
    g.scale(W / (2 * w), H / (2 * d))
    g.translate(w, d)
    g.fillStyle = '#00eb00'
    g.fillRect(-w, -d, 2 * w, 2 * d)
    g.lineJoin = g.lineCap = 'round'
    function road(points, width, color) {
      g.beginPath()
      for (const { x, z } of points) g.lineTo(x, z)
      g.lineWidth = width
      g.strokeStyle = color
      g.stroke()
    }
    for (let i = 0; i <= 9; i++) {
      const k = i / 9,
        c = `rgb(${Math.round(k * 255)},235,0)`
      road(path, 9 - 4 * k, c)
      for (const [x, z] of shrines) {
        const nearby = chapters.reduce((a, b) =>
          Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b,
        )
        road([{ x, z }, nearby], 3.5 - 1.95 * k, c)
      }
      for (const { x, z } of chapters) {
        g.beginPath()
        g.arc(x, z, 13 - 2 * k, 0, TAU)
        g.fillStyle = c
        g.fill()
      }
    }
    for (const [x, z, r, c] of spots) {
      const grad = g.createRadialGradient(x, z, 0, x, z, r)
      const ambient = c.startsWith('#010')
      g.globalCompositeOperation = ambient ? 'multiply' : 'lighter'
      grad.addColorStop(0, ambient ? '#ff1eff' : '#0000de')
      grad.addColorStop(0.36, ambient ? '#ff78ff' : '#000065')
      grad.addColorStop(1, ambient ? '#ffffff' : '#000000')
      g.fillStyle = grad
      g.fillRect(x - r, z - r, r * 2, r * 2)
    }
  })
}
export function groundMaterial(path, spots) {
  const [w, d] = bounds
  const stone = surface('stone', (w * 2) / 5.8, (d * 2) / 5.8),
    moss = surface('moss'),
    mask = groundMask(path, spots)
  mask.colorSpace = T.NoColorSpace
  const mat = new T.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 1.65, roughness: 0.38 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.cover = { value: moss }
    shader.uniforms.paths = { value: mask }
    shader.fragmentShader = 'uniform sampler2D cover, paths;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec3 pavement=texture2D(map,vMapUv).rgb;
      vec3 soil=texture2D(cover,vMapUv*1.17).rgb;
      vec3 layers=texture2D(paths,vMapUv/vec2(${(w * 2) / 5.8},${(d * 2) / 5.8})).rgb;
      float rockPath=smoothstep(.125,.91,layers.r+(soil.r-.2)*1.23);
      vec3 surfaceColor=mix(soil*vec3(.61,.89,.96),pavement*vec3(.68,.78,.94),rockPath);
      diffuseColor.rgb=surfaceColor*mix(.23,1.,layers.g);
      float wet=rockPath*smoothstep(.025,.153,pavement.r);
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      float roughnessFactor=mix(.91,.285,wet);
    `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `
      totalEmissiveRadiance+=layers.b*layers.b*vec3(1.,.31,.05)*surfaceColor*2.5;
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      vec3 eye=normalize(vViewPosition);
      float grazing=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      outgoingLight+=grazing*wet*vec3(.09,.23,.4);
      #include <opaque_fragment>
    `,
      )
  }
  mat.addEventListener('dispose', () => {
    mask.dispose()
    moss.dispose()
  })
  return mat
}

function lanternMap() {
  return texture(256, 256, (g, w, h) => {
    const r = random(53)
    const grad = g.createRadialGradient(128, 128, 7, 128, 120, 177)
    grad.addColorStop(0, '#fffefa')
    grad.addColorStop(0.41, '#ffddae')
    grad.addColorStop(1, '#813322')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    for (let j = 0; j < 4800; j++) {
      g.fillStyle = r() > 0.53 ? '#ffda9c17' : '#60270712'
      g.fillRect(r() * w, r() * h, 0.8 + r() * 2, 1 + r() * 4)
    }
    for (let j = 1; j < 7; j++) {
      g.fillStyle = '#82351450'
      g.fillRect(0, (j * h) / 7, w, 0.9)
    }
  })
}

export function materials() {
  const cedar = surface('cedar')
  const timber = new T.MeshStandardMaterial({ map: cedar, roughness: 0.64, bumpMap: cedar, bumpScale: 0.34 })
  timber.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 scale=vec2(abs(normal.x)>.7?dim.z:dim.x,abs(normal.y)>.7?dim.z:dim.y);
        vMapUv=uv*max(vec2(.16),scale/vec2(1.6,3.));
        if(scale.x>scale.y*1.8)vMapUv=vMapUv.yx;
        vMapUv+=instanceMatrix[3].xz*.13;
        vBumpMapUv=vMapUv;
      #endif
    `,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 plank=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=.13+plank.rrr*1.78;
    `,
    )
  }
  const window = new T.MeshBasicMaterial({ map: lanternMap() })
  const stone = surface('stone')
  const rock = new T.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 0.68, roughness: 0.87 })
  return { timber, window, rock, cedar }
}

// A group of small divided leaves on a branched stem. Several curved cards
// cross at each twig in 3D. A cutout material keeps individual silhouettes.
export function leaves(kind) {
  const r = random(65)
  return texture(512, 512, (g, w, h) => {
    function leaf(x, y, size, angle, tint) {
      g.save()
      g.translate(x, y)
      g.rotate(angle)
      g.scale(size, size)
      g.fillStyle = `rgb(${tint},${tint},${tint})`
      g.beginPath()
      if (kind === 'maple') {
        g.moveTo(0, 0.12)
        for (let i = -3; i <= 3; i++) {
          const a = i * 0.59,
            b = 1 - 0.056 * i * i
          g.lineTo(sin(a - 0.24) * 0.26, -cos(a - 0.24) * 0.26)
          g.lineTo(sin(a - 0.24) * b * 0.57, -cos(a - 0.24) * b * 0.57)
          g.lineTo(sin(a) * b, -cos(a) * b)
          g.lineTo(sin(a + 0.22) * b * 0.55, -cos(a + 0.22) * b * 0.55)
        }
      } else {
        g.moveTo(-0.03, 0)
        g.quadraticCurveTo(-0.18, -0.34, 0, -1)
        g.quadraticCurveTo(0.16, -0.38, 0.03, 0)
      }
      g.closePath()
      g.fill()
      g.strokeStyle = '#ffffff75'
      g.lineWidth = 0.021
      g.beginPath()
      g.moveTo(0, 0.09)
      g.lineTo(0, -0.88)
      g.stroke()
      g.restore()
    }
    if (kind === 'maple') {
      for (let j = 0; j < 34; j++) {
        const a = r() * TAU,
          d = Math.sqrt(r()) * 186
        const x = 256 + cos(a) * d,
          y = 245 + sin(a) * d
        g.beginPath()
        g.moveTo(256, 382)
        g.quadraticCurveTo(258, y + 29, x, y)
        g.strokeStyle = '#704b3e'
        g.lineWidth = 2.6
        g.stroke()
        for (let i = 0; i < 28; i++) {
          const dir = r() * TAU
          leaf(
            x + sin(dir) * r() * 45,
            y + cos(dir) * r() * 46,
            13 + r() * 26,
            dir,
            Math.floor(105 + r() * 149),
          )
        }
      }
    } else {
      // Dense dark core behind the needles, visible against a bright sky.
      for (let j = 0; j < 21; j++) {
        const x = 33 + r() * 446,
          y = 35 + Math.abs(x - 255) * 0.76 + r() * 168
        g.beginPath()
        g.moveTo(256, 505)
        g.lineTo(x, y)
        g.strokeStyle = '#515151'
        g.lineWidth = 9
        g.stroke()
        for (let n = 0; n < 14; n++) {
          const t = n / 15
          g.fillStyle = '#646464'
          g.beginPath()
          g.ellipse(256 + (x - 256) * t, 505 + (y - 505) * t, (1 - 0.63 * t) * 43, 54, 0, 0, TAU)
          g.fill()
        }
        for (let n = 0; n < 68; n++) {
          const t = r()
          leaf(
            256 + (x - 256) * t,
            505 + (y - 505) * t,
            24 + r() * 66,
            Math.atan2(x - 256, 505 - y) + (r() - 0.5) * 1.96,
            Math.floor(70 + t * 74 + r() * 107),
          )
        }
      }
    }
  })
}
export function foliage(kind, clock) {
  const mat = new T.MeshLambertMaterial({
    map: leaves(kind),
    side: T.DoubleSide,
    alphaTest: 0.38,
    alphaToCoverage: true,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = clock
    shader.vertexShader =
      'uniform float windTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float sway=windTime*1.85+instanceMatrix[3].x*1.3+instanceMatrix[3].z*.73;
      transformed.x+=uv.y*.037*sin(sway);
      transformed.y+=uv.y*.026*cos(2.*sway+position.x*2.);
    `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance+=diffuseColor.rgb*.18;',
    )
  }
  return mat
}
