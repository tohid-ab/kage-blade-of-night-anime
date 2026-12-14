import { waveInk } from './wave'
import * as T from 'three'
import { TAU, PI, cos, sin, clamp } from './mesh'
const rand = Math.random
const plane = new T.PlaneGeometry(1, 1, 96, 18)
function vfx(vertexShader, fragmentShader, data = {}) {
  const uniforms = { age: { value: 0 } }
  for (const key in data) uniforms[key] = { value: data[key] }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  mat.forceSinglePass = true
  return mat
}

// Each ribbon curls around a moving radial front. Water folds back over a
// crest. Fire has a rising plume and a wider glowing base.
const vortexVert = `
varying vec2 st;
varying float fizz;
uniform float age,seed,fire,reach,base,bearing;
void main(){
 st=uv;
 float x=uv.x,y=uv.y,t=age;
 float q=seed*23.87+x*5.-t*4.;
 float curl=sin(q*3.55)*.28+sin(q*6.2+t*6.)*.14+cos(q*10.)*.056;
 float bend=pow(max(0.,sin(x*3.14159)),.48);
 float theta=bearing + 3.75*x + t*(3.8-1.63*t) + y*(.29+.13*sin(q));
 float extent=1.-pow(1.-t,3.);
 float wake=.29+.71*extent;
 float front=(.64+.34*x)*base;
 float r=front*reach*wake;
 r+=(fire*.21+.43)*sin(y*3.52-.63)+y*y*curl;
 r+=.28*sin(q*.72)+.26*cos(q*1.48+y*2.);
 float force=pow(max(.001,sin(pow(t,.73)*3.14159)),.74);
 float crest=(2.07+curl+.73*sin(q*1.13)+.35*cos(q*.8))*bend;
 float rise=mix(.925*sin(1.94*y),2.35*y,fire);
 float lift=force*(rise*crest*(.62+reach*.051)+.22*sin(q+y*2.2));
 float height=.09+lift+fire*t*t*(.25+2.7*y);
 float jitter=sin(31.*x-8.*t+seed)*.027+cos(43.*x+11.*t)*.018;
 vec3 pos=vec3(sin(theta)*r,height+jitter*y,-cos(theta)*r);
 vec4 mv=modelViewMatrix*vec4(pos,1.);
 // Fade the near wall as it crosses the camera, keeping the player legible.
 fizz=smoothstep(1.27,4.7,-mv.z)*smoothstep(.0,.13,x)*(1.-smoothstep(.86,1.,x));
 gl_Position=projectionMatrix*mv;
}`
const vortexFrag = `
varying vec2 st;
varying float fizz;
uniform float age,seed,fire;
uniform sampler2D printMap;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p);
 vec2 f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(.0,1.)),hash(i+vec2(1.)),f.x),f.y);
}
float cloud(vec2 p){
 return noise(p)*.56+noise(p*2.07)*.27+noise(p*4.35)*.115+noise(p*9.3)*.055;
}
void main(){
 if(fizz<.004)discard;
 float x=st.x,y=st.y;
 float t=age;
 vec2 coord=vec2(x*18.-t*6.+seed*24.,y*4.-t*6.);
 float twist=cloud(coord*.72);
 float wisps=cloud(vec2(coord.x*1.83+2.6*twist,coord.y+2.3*twist));
 float fine=cloud(coord*vec2(4.6,3.3)+4.*vec2(wisps,twist));
 float density=smoothstep(.0,.081,t)*(1.-smoothstep(.53,.94,t))*fizz;
 vec3 col;
 float alpha;
 if(fire>.5){
   float vein=sin(92.*x+twist*6.-t*5.+y*2.)*.14;
   float heat=.82*wisps+.57*twist+.14*fine-.84*y-.239-.136*t+vein;
   col=vec3(.355,.005,.029);
   col=mix(col,vec3(.97,.021,.002),smoothstep(.014,.042,heat));
   col=mix(col,vec3(1.31,.185,.004),smoothstep(.18,.204,heat));
   col=mix(col,vec3(1.26,.73,.032),smoothstep(.299,.326,heat));
   col=mix(col,vec3(1.35,1.,.57),smoothstep(.41,.451,heat));
   alpha=(1.-smoothstep(.8,1.,y))*smoothstep(-.079,-.034,heat);
 }else{
   vec2 printUV=vec2(x*3.65-t*.68+seed, y*1.056+.046*sin(x*46.+t*8.)+.043*(twist-.5));
   vec4 design=texture2D(printMap,printUV);
   col=design.rgb+vec3(.01,.065,.082)*smoothstep(.48,.518,wisps);
   alpha=design.a*(.81+.19*y);
 }
 alpha*=density*smoothstep(.0,.07,y);
 if(alpha<.007)discard;
 gl_FragColor=vec4(col,alpha);
 #include <colorspace_fragment>
}`
function vortex(fx, p, fire, r, ultimate, phase) {
  const n = ultimate ? 5 : 4
  fx.wavePattern ??= waveInk()
  for (let j = 0; j < n; j++) {
    const span = (fire ? 1.26 : 1.09) + j * 0.073
    const m = vfx(vortexVert, vortexFrag, {
      printMap: fx.wavePattern,
      seed: rand() * 11,
      fire: +fire,
      reach: r,
      base: [0.52, 0.69, 0.94, 0.42, 0.82][j],
      bearing: j * 2.41 + phase,
    })
    const body = fx.spawn(plane, m, p.x, 0, p.z, span, (o, u) => {
      m.uniforms.age.value = clamp((u - j * 0.048) / (1 - j * 0.048), 0, 1)
    })
    body.frustumCulled = false
    body.renderOrder = 2
  }
}

// Emit an annulus of droplets or cinders in one draw call. The paths are
// ballistic for water, with buoyancy and crosswind for embers.
const sprayVert = `
uniform float age,fire,reach;
attribute vec4 particle;
varying vec2 st;
varying float opacity,shade;
void main(){
 st=uv*2.-1.;
 float t=(age-particle.w*.37)*(1.25+.39*particle.z);
 opacity=smoothstep(0.,.09,t)*(1.-smoothstep(.48,1.,t));
 t=clamp(t,0.,1.);
 float a=particle.x+t*(.67+.55*particle.z);
 float r=reach*(.094+particle.w*.26+t*(.31+particle.y*.63));
 float h=.1+particle.w*.57+(2.5+particle.z*8.7)*t;
 h-=mix(10.89,1.96,fire)*t*t;
 h+=fire*sin(a*7.+t*8.2)*.28;
 vec3 pos=vec3(sin(a)*r,h,-cos(a)*r);
 vec4 pt=modelViewMatrix*vec4(pos,1.);
 float d=(.009+.047*particle.y*particle.y)*(1.-.5*fire)*(.88-.62*t);
 float slant=sin(a+particle.z*5.4+t);
 pt.xy+=d*vec2(st.x+slant*st.y*1.3,st.y*(1.75+fire));
 shade=particle.z;
 opacity*=smoothstep(.15,1.7,-pt.z);
 gl_Position=projectionMatrix*pt;
}`
const sprayFrag = `
uniform float fire;
varying vec2 st;
varying float opacity,shade;
void main(){
 float disc=dot(st,st);
 if(disc>1.||opacity<.015)discard;
 vec3 color=mix(mix(vec3(.06,.44,1.),vec3(.79,1.17,1.5),shade),vec3(1.6,.21+shade*.64,.044),fire);
 gl_FragColor=vec4(color,opacity*(1.-smoothstep(.13,1.,disc)));
 #include <colorspace_fragment>
}`
function spray(fx, p, fire, r) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  const data = []
  for (let j = 0; j < (fx.settings.quality ? 1050 : 450); j++) data.push(rand() * TAU, rand(), rand(), rand())
  g.setAttribute('particle', new T.InstancedBufferAttribute(new Float32Array(data), 4))
  g.instanceCount = data.length / 4
  const mat = vfx(sprayVert, sprayFrag, { fire: +fire, reach: r })
  mat.blending = T.AdditiveBlending
  const m = fx.spawn(
    g,
    mat,
    p.x,
    0,
    p.z,
    fire ? 1.82 : 1.33,
    (o, u) => {
      mat.uniforms.age.value = u
    },
    true,
  )
  m.renderOrder = 3
  m.frustumCulled = false
}

// Each fork inherits the exact point and time of its parent. A view-facing
// strip carries a fine white core and a wider, softer halo.
const boltVert = `
uniform float age;
varying float proximity;
attribute vec3 tangent;
attribute float width;
varying vec2 st;
void main(){
 st=uv;
 vec4 q=modelViewMatrix*vec4(position,1.);
 vec2 axis=(modelViewMatrix*vec4(tangent,0.)).xy;
 vec2 side=normalize(vec2(-axis.y,axis.x)+.00001);
 proximity=smoothstep(.62,3.85,-q.z);
 q.xy+=side*uv.x*width*min(1.,max(.1,-q.z*.31));
 gl_Position=projectionMatrix*q;
}`
const boltFrag = `
varying float proximity;
varying vec2 st;
uniform float age,seed;
void main(){
 float d=abs(st.x);
 float u=age-st.y*.12;
 if(u<0.)discard;
 float burst=exp(-6.*u)+.72*exp(-24.*abs(.28-u))+.52*exp(-33.*abs(.47-u));
 float power=(.76+.24*sin(39.*u+seed))*(.22+burst)*(1.-smoothstep(.35,.86,u));
 float core=1.-smoothstep(.062,.113+.042*burst,d);
 float aura=exp(-d*3.68);
 vec3 c=mix(vec3(.28,.014,1.0),vec3(.74,.41,1.36),aura);
 c=mix(c,vec3(1.34,1.12,1.5),core);
 gl_FragColor=vec4(c,proximity*power*(.77*aura+.82*core));
 #include <colorspace_fragment>
}`
export function lightning(fx, p, color, storm = false) {
  const vertices = [],
    uv = [],
    tan = [],
    width = [],
    indices = []
  function path(start, end, scale, count, spread, branches, delay = 0) {
    const curve = [start]
    const dir = new T.Vector3().subVectors(end, start)
    for (let j = 1; j < count; j++) {
      const u = j / count
      const pos = start.clone().addScaledVector(dir, u)
      pos.x += spread * (rand() - 0.5 + 0.5 * sin(u * 13))
      pos.z += spread * (rand() - 0.5 + 0.45 * cos(u * 15))
      pos.y += spread * (rand() - 0.5) * 0.64
      curve.push(pos)
    }
    curve.push(end)
    const first = width.length
    for (let j = 0; j <= count; j++) {
      const pos = curve[j],
        u = j / count
      const vec = new T.Vector3().subVectors(curve[Math.min(count, j + 1)], curve[Math.max(0, j - 1)])
      const w = scale * (1 - 0.59 * u) * (0.74 + 0.45 * rand())
      for (const s of [-1, 1]) {
        vertices.push(...pos)
        tan.push(...vec)
        width.push(w)
        uv.push(s, delay + u)
      }
      const n = first + j * 2
      if (j) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
    for (let j = 0; j < branches; j++) {
      const k = 1 + Math.floor(rand() * (count - 2)),
        base = curve[k],
        dest = base.clone().addScaledVector(dir, 0.18 + rand() * 0.18)
      dest.x += (rand() - 0.5) * 3.7
      dest.z += (rand() - 0.5) * 3.7
      dest.y = Math.max(0.068, dest.y - rand() * 1.35)
      path(base, dest, scale * 0.38, 7, spread * 0.48, 0, k / count + delay)
    }
  }
  const origin = new T.Vector3(0, 0.085, 0)
  path(new T.Vector3(rand() * 3 - 1.5, 13.5, rand() * 4 - 2), origin, 0.596, 31, 1.03, 9)
  for (let i = 0; i < (storm ? 9 : 4); i++) {
    const a = TAU * rand(),
      r = (0.48 + 0.49 * rand()) * (storm ? 6.54 : 2.89)
    path(new T.Vector3(0, 0.32, 0), new T.Vector3(r * sin(a), 0.093, r * cos(a)), 0.248, 15, 0.62, 3, 0.66)
  }
  const g = new T.BufferGeometry()
  for (const [k, v, n] of [
    ['position', vertices, 3],
    ['tangent', tan, 3],
    ['uv', uv, 2],
    ['width', width, 1],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(v, n))
  g.setIndex(indices)
  const mat = vfx(boltVert, boltFrag, { seed: rand() * 3.6 })
  mat.blending = T.AdditiveBlending
  const delay = storm ? 0 : rand() * 0.16
  const m = fx.spawn(
    g,
    mat,
    p.x,
    0,
    p.z,
    delay + 0.76,
    (o, u) => {
      mat.uniforms.age.value = u * (1 + delay) - delay
    },
    true,
  )
  m.renderOrder = 3
  fx.burst(p, color, storm ? 38 : 14, 6, 0.24)
  fx.spawn('ground', fx.shine(color, fx.a.glow), p.x, 0.057, p.z, 0.63, (m, t) => {
    m.rotation.x = -PI / 2
    m.scale.setScalar((storm ? 12 : 7) * Math.sqrt(t))
    m.material.opacity = (1 - t) * (0.67 + 0.23 * sin(39 * t))
  })
}

export function spell(fx, p, id, r, ultimate, phase = 0) {
  const c = [0x32deff, 0xff4d09, 0xa442ff][id]
  if (id === 2) {
    lightning(fx, p, c, true)
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5 + phase + 0.28 * rand(),
        len = r * (0.39 + rand() * 0.36)
      lightning(fx, { x: p.x + sin(a) * len, z: p.z + cos(a) * len }, c)
    }
  } else {
    vortex(fx, p, id === 1, r, ultimate, phase)
    spray(fx, p, id === 1, r)
    fx.spawn('ground', fx.shine(c, fx.a.glow), p.x, 0.07, p.z, 1.18, (o, u) => {
      o.rotation.x = -PI / 2
      o.scale.setScalar(r * (0.42 + 2.34 * Math.sqrt(u)))
      o.material.opacity = (1 - u) * (0.63 + 0.17 * sin(31 * u))
    })
    if (id === 0)
      for (let j = 0; j < 3; j++)
        fx.ring(p, 0x45c8ff, r * (0.46 + 0.24 * j), 0.82 + 0.23 * j, 0.052 + j * 0.013)
  }
}
