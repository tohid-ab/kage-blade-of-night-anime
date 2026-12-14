import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One scene render. Differences in view-space depth form the linework, so
// brush width stays in screen pixels even on tiny moving parts of the rig.
export function composite(renderer) {
  const depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const frame = new T.WebGLRenderTarget(1, 1, {
    depthTexture,
    colorSpace: T.SRGBColorSpace,
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  })
  const px = new T.Vector2()
  const pass = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      image: { value: frame.texture },
      zBuffer: { value: depthTexture },
      pixel: { value: px },
      clip: { value: new T.Vector2() },
      focus: { value: 5 },
      power: { value: 0 },
      accent: { value: new T.Color() },
      beat: { value: 0 },
    },
    vertexShader: `varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    varying vec2 st;
    uniform vec2 pixel,clip;
    uniform sampler2D zBuffer,image;
    uniform float focus,power,beat;uniform vec3 accent;
    float zAt(vec2 p){return clip.x*clip.y/(clip.y-texture2D(zBuffer,p).r*(clip.y-clip.x));}
    float pair(float d,vec2 offset){
      float a=zAt(st+offset),b=zAt(st-offset);
      // Use the second difference so that steeply receding flat surfaces
      // such as the road do not turn black.
      return abs((d-a)/max(d,a)+(d-b)/max(d,b));
    }
    void main(){
      float depth=zAt(st);
      vec3 color=texture2D(image,st).rgb;
      float edge=max(pair(depth,vec2(pixel.x,0.)),pair(depth,vec2(0.,pixel.y)));
      float line=smoothstep(.024,.106,edge)*(1.-smoothstep(6.,22.,depth));
      vec3 halo=textureLod(image,st,3.35).rgb;
      vec3 wide=textureLod(image,st,5.0).rgb;
      vec3 fogBlur=textureLod(image,st,1.9).rgb;
      float dof=(1.-smoothstep(1.35,4.1,focus))*smoothstep(focus+1.,focus+6.,depth);
      color=mix(color,fogBlur,dof*.86);
      float val=dot(color,vec3(.23,.63,.14));
      color=mix(vec3(val),color,1.11);
      float sky=1.-smoothstep(65.,186.,depth);
      color*=mix(vec3(.74,.82,1.11),vec3(1.06,1.,1.04),smoothstep(.025,.56,val));
      color+=vec3(.003,.002,.012)*sky;
      float highlight=smoothstep(.27,.76,max(halo.r,max(halo.g,halo.b)));
      color=mix(color,vec3(.003,.002,.013),line*.96*(1.-.72*dof)*(1.-.16*highlight));
      vec3 heat=max(vec3(0.),halo-.29)*.24+max(vec3(0.),wide-.095)*.24;
      color+=heat*(1.+power*.5)*mix(.15,1.,smoothstep(1.7,7.,depth));
      vec2 radial=st-.5;
      color*=1.05-.46*dot(radial,radial);
      if(power>.002){
        // Narrow ink lines only at the frame margins around the release.
        float a=atan(radial.y,radial.x);
        float lane=fract(a*67.5);
        float seed=fract(sin(floor(a*67.5)+beat*17.)*364.836);
        float lengthMask=smoothstep(.37+.21*seed,.74,length(radial));
        float streak=1.-smoothstep(.015,.09+.19*lengthMask,abs(lane-.5));
        color=mix(color,accent+.15,power*lengthMask*streak*(.17+.45*seed));
      }
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
      #include <colorspace_fragment>
    }`,
  })
  const screen = new FullScreenQuad(pass)
  const size = new T.Vector2()
  return {
    resize(quality) {
      renderer.getDrawingBufferSize(size)
      const samples = [0, 2, 4][quality]
      if (frame.samples !== samples) {
        frame.dispose()
        frame.samples = samples
      }
      frame.setSize(size.x, size.y)
      const weight = Math.min(1.45, Math.max(0.91, size.y / 735))
      px.set(weight / size.x, weight / size.y)
    },
    render(scene, camera, distance, power, time, accent) {
      pass.uniforms.accent.value.set(accent)
      pass.uniforms.beat.value = Math.floor(time * 12)
      pass.uniforms.clip.value.set(camera.near, camera.far)
      pass.uniforms.focus.value = distance
      pass.uniforms.power.value = power
      renderer.setRenderTarget(frame)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      screen.render(renderer)
    },
    dispose() {
      screen.dispose()
      pass.dispose()
      frame.dispose()
    },
  }
}
