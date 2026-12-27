import { Color } from 'three'
import { smooth } from './shape'

// Daylight, late sun, sunset, violet dusk, eclipse, breach, full night, abyss.
// Convert once to linear RGB so lighting and shader uniforms agree.
export function palette(...swatches: string[]) {
  const keys = swatches.map((s) => new Color(s))
  return (target: Color, level: number) => {
    const t = Math.min(level > 6 ? 6 + (level - 6) / 2 : level, keys.length - 1)
    const i = Math.floor(t)
    return target.copy(keys[i]).lerp(keys[Math.ceil(t)], t - i)
  }
}
export const fade = (level: number, from: number, to: number) => smooth((level - from) / (to - from))

export const horizon = palette(
  '#ffefc7',
  '#ffcf80',
  '#ff9265',
  '#e38494',
  '#fc626b',
  '#ff773e',
  '#ff4c1d',
  '#b30024',
)
export const overhead = palette(
  '#2b8bf1',
  '#7485bd',
  '#704776',
  '#361e58',
  '#210f37',
  '#1e081e',
  '#160615',
  '#060211',
)
export const haze = palette(
  '#bfe9ef',
  '#ffc595',
  '#ed9089',
  '#82638e',
  '#b6455e',
  '#af2537',
  '#8e0b20',
  '#410921',
)
export const clouds = palette(
  '#ffffff',
  '#ffcf90',
  '#dc7580',
  '#6c5283',
  '#5b224a',
  '#4c142e',
  '#490b20',
  '#1c081e',
)
export const light = palette(
  '#fff3cc',
  '#ffcc82',
  '#f68668',
  '#9e9ee9',
  '#ba77c7',
  '#f25c67',
  '#fd4245',
  '#de1f2c',
)
export const ambient = palette(
  '#fff8e9',
  '#ffdbb3',
  '#e5b3cf',
  '#a49bcc',
  '#847cb9',
  '#94557f',
  '#884566',
  '#613f6b',
)
export const bounce = palette(
  '#ffe8cb',
  '#ffbf93',
  '#e28682',
  '#665597',
  '#4b3b71',
  '#442545',
  '#381635',
  '#220e32',
)
export const outline = palette(
  '#ffeacd',
  '#ffb957',
  '#ff8061',
  '#d487ff',
  '#ff737a',
  '#ff5231',
  '#ff2914',
  '#d71032',
)
export const waterColor = palette(
  '#4bbfcf',
  '#5b9bad',
  '#754a75',
  '#292450',
  '#301127',
  '#39071c',
  '#320210',
  '#130417',
)
export const shimmer = palette(
  '#fff6de',
  '#ffda7d',
  '#ffae72',
  '#ffa4c3',
  '#f56776',
  '#ff713e',
  '#ff3613',
  '#f00f2b',
)
export const shallows = palette(
  '#00324a',
  '#043048',
  '#15264b',
  '#32163f',
  '#411330',
  '#4b081e',
  '#380415',
  '#1d0312',
)

export const skyFragment = `
    varying vec3 dir;
    uniform vec3 zenith;
    uniform vec3 horizon;
    uniform float level;
    uniform float clock;
    float hash(vec2 p){
      vec3 i=fract(p.xyx*vec3(.1031,.1030,.0973));
      i+=dot(i,i.yzx+33.33);
      return fract((i.x+i.y)*i.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                 mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 d=normalize(dir);
      vec3 c=mix(vec3(1.,.861,.57),vec3(.176,.651,1.),smoothstep(-.044,.138,d.y));
      c=mix(c,vec3(.024,.26,.88),smoothstep(.082,.315,d.y));
      c+=vec3(.57,.278,.037)*pow(max(dot(d,normalize(vec3(.39,.21,-1.))),0.),14.);
      if(level>0.){
        float dusk=smoothstep(1.,4.,level);
        float night=smoothstep(3.,6.,level);
        vec3 sky=mix(horizon,zenith,smoothstep(.04,.31-night*.066,d.y));
        vec2 p=d.xy*vec2(5.,29.);
        p.x+=clock*.042;
        float storm=noise(p)+.53*noise(2.4*p+.18)+.21*noise(p*6.9);
        sky*=1.-(.25+.55*night)*smoothstep(.52,1.22,storm);
        float size=.028+.008*level;
        vec2 q=(d.xy-vec2(-.106,.198-.041*dusk+.012*night))/size;
        float radius=length(q);
        vec3 flame=mix(vec3(1.,.52,.083),vec3(1.,.054,.012),night);
        sky+=flame*exp(-radius*1.04)*1.6;
        float sun=1.-smoothstep(.975,1.015,radius);
        sky=mix(sky,mix(vec3(1.,.95,.58),vec3(1.,.398,.064),dusk),sun);
        float shadow=length(q-vec2(mix(2.06,0.,smoothstep(2.,5.,level)),.018));
        sky=mix(sky,vec3(.008,.002,.013),sun*(1.-smoothstep(.898,.936,shadow)));
        sky+=flame*night*exp(-abs(radius-1.)*7.)*(.46+.76*storm);
        c=mix(c,sky,smoothstep(0.,1.,level));
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
