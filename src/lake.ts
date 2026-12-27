import * as T from 'three'
import { waterColor, shimmer } from './atmosphere'
import { mesh, PI, v } from './shape'

const waterVS = `
varying vec3 world;
varying vec4 screen;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  screen=projectionMatrix*viewMatrix*vec4(world,1.);
  gl_Position=screen;
}`
const waterFS = `
uniform float clock;
uniform float level;
uniform vec3 deepWater;
uniform vec3 reflectedLight;
uniform sampler2D reflection;
varying vec3 world;
varying vec4 screen;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
  vec2 q=world.xz;
  float t=clock*.49;
  float d=distance(world,cameraPosition);
  vec2 uv=screen.xy/screen.w*vec2(.5,-.5)+.5;
  float n=noise(q*vec2(1.48,10.)+vec2(t,-t));
  float w=noise(q*vec2(.64,4.7)+vec2(-t,.7*t));
  float r=noise(q*vec2(.29,1.56)+vec2(.18*t,t*.24));
  vec2 offset=vec2(n-.5,w-.5)*vec2(.012,.057)+(r-.5)*.021;
  vec3 mirror=texture2D(reflection,uv+offset).rgb;
  float far=smoothstep(5.,34.,d);
  vec3 base=mix(vec3(.001,.244,.296),vec3(.007,.301,.501),smoothstep(3.,16.,d));
  base=mix(base,vec3(.014,.383,.489),far);
  base+=vec3(.014,.061,.055)*step(.504,r*.63+w*.37);
  base+=vec3(.003,.031,.023)*step(.42,w*.78+n*.22);
  vec3 c=mix(base,mirror*vec3(.78,1.,1.),.09+far*.46);
  c*=mix(1.,.51,1.-smoothstep(-2.,.4,q.x*.82-q.y*.61+.6+.29*w));
  float bright=n*.38+w*.37+.25*r;
  c+=vec3(.25,.36,.33)*smoothstep(.72,.76,bright);
  float reflectionPath=(1.-smoothstep(.03,.35,abs((uv.x-.794)+.087*(r-.5))));
  float spark=noise(q*vec2(3.2,17.)+vec2(-t,t*.93))*.6+.4*n;
  c+=vec3(1.,.9,.68)*(smoothstep(.89-.102*reflectionPath,.921-.102*reflectionPath,spark));
  c+=vec3(1.,.83,.56)*reflectionPath*(.04+far*.22)*w;
  if(level>0.){
    float twilight=smoothstep(0.,3.,level);
    float night=smoothstep(3.,6.,level);
    float channel=1.-smoothstep(.002,.17,abs(uv.x-.426+.079*(r-.5)+.039*(n-.5)));
    vec3 surface=deepWater*(.31+.8*r+.38*w);
    vec3 red=reflectedLight*(.5+.25*sin(clock*1.6+q.y*.5)+.45*n);
    surface+=mirror*(.22+.58*far+.16*night);
    surface+=red*(.07+.86*channel)*smoothstep(.47,.86,bright);
    surface+=reflectedLight*(.11+.42*channel)*smoothstep(.73,.81,spark);
    surface+=red*channel*(.08+.43*far)*w;
    surface+=reflectedLight*pow(w*r,4.)*night*.31;
    c=mix(c,surface,smoothstep(0.,2.55,level));
    c+=reflectedLight*.31*twilight*channel*step(.81,spark);
  }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

export function lake(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  land: T.Scene,
) {
  const target = new T.WebGLRenderTarget(900, 480)
  const mirror = camera.clone()
  const material = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      level: { value: 0 },
      deepWater: { value: new T.Color() },
      reflectedLight: { value: new T.Color() },
      reflection: { value: target.texture },
    },
    vertexShader: waterVS,
    fragmentShader: waterFS,
  })
  const surface = mesh(scene, new T.PlaneGeometry(230, 175), material, 0, 0, -59)
  surface.rotation.x = -PI / 2
  surface.castShadow = false
  const last = v(999, 999, 999)
  let lastAngle = 0
  let lastLevel = -1,
    lastTime = -1
  return (time: number, resize: boolean, level: number) => {
    material.uniforms.level.value = level
    waterColor(material.uniforms.deepWater.value, level)
    shimmer(material.uniforms.reflectedLight.value, level)
    material.uniforms.clock.value = time
    if (
      !resize &&
      Math.abs(lastLevel - level) < 0.04 &&
      (level < 2 || time - lastTime < 0.14) &&
      camera.position.distanceTo(last) < 0.11 &&
      Math.abs(lastAngle - camera.rotation.x) < 0.01
    )
      return
    last.copy(camera.position)
    lastLevel = level
    lastTime = time
    lastAngle = camera.rotation.x
    mirror.copy(camera)
    mirror.position.y *= -1
    mirror.rotation.x *= -1
    renderer.setRenderTarget(target)
    renderer.render(land, mirror)
    renderer.setRenderTarget(null)
  }
}
