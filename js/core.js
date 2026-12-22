// Shared constants, uniforms, GLSL library and small maths helpers.
import * as THREE from 'three';

// World layout, in metres. The sea is everything OUTSIDE a cylinder of radius R, up to height SEA.
// Inside the cylinder is the valley: you look at the ocean from the side, through its own surface.
// One world unit is 2.5 metres. The hero (1.7 m) is HS units per metre of body.
export let HS = .18; export const HU = () => HS / .4; // units per metre of body, and the same against the first build
export const setHS = v => { HS = v; G.uHS.value = v; };
export const mpu = () => 1 / HS;
export const R = 1800, SEA = 760, LAKE = 24, DOM = 7600, N = 2048, CELL = DOM / N;

export const G = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.60, 0.62, -0.47).normalize() },
  uSunC: { value: new THREE.Vector3(4.3, 3.75, 2.95) },
  uCam: { value: new THREE.Vector3() }, uPlayer: { value: new THREE.Vector3() },
  uNoise: { value: null }, uWater: { value: null }, uVol: { value: null }, uSky: { value: null },
  uH: { value: null }, uNrm: { value: null }, uMask: { value: null }, uPool: { value: null }, uDet: { value: null }, uLeaf: { value: null }, uLeaf2: { value: null },
  uSh0: { value: null }, uSh1: { value: null }, uSh2: { value: null }, uSh3: { value: null },
  uShM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  // style controls: A cel, ambient, cool shadow, gloss | B flatness, detail, contact shade, rim | C drawn lines, saturation, translucency, haze
  uSA: { value: new THREE.Vector4(1, 1, 1, 0) }, uSB: { value: new THREE.Vector4(1, 0, 0, 1) }, uSC: { value: new THREE.Vector4(1, 1, 1, 1) },
  uHz: { value: new THREE.Vector4(.27, .60, 1.20, .62) }, uAmb: { value: new THREE.Vector3(1, 1, 1) }, uSeaL: { value: new THREE.Vector3(1, 1, 1) }, uPfL: { value: new THREE.Vector3(1.85, 1.84, 1.80) }, uPfS: { value: new THREE.Vector3(.80, 1.08, 1.62) },
  uSkyC: { value: [[.012,.085,.46],[.050,.300,.98],[.42,.86,1.30],[.42,.72,1.36],[.60,.92,1.52],[1.12,1.38,1.80],[2.35,2.28,2.15],[1,.86,.62]].map(a => new THREE.Vector3(...a)) }, uSkyP: { value: new THREE.Vector4(1, 1, 1, 0) }, uFoL: { value: new THREE.Vector3(1, 1, 1) },
  uHS: { value: .18 }, uShN: { value: new THREE.Vector2(.035, .0005) }, uSlow: { value: 0 }, uGaze: { value: new THREE.Vector4(0, 0, 0, 0) }, uGrass: { value: 1 }, uMist: { value: 1 }, uWave: { value: 1 },
  uPulse: { value: new THREE.Vector4(0, 0, 0, -1) }, uPulseA: { value: 0 }
};

export const LIB = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;
#define RS ${R.toFixed(1)}
#define SEA ${SEA.toFixed(1)}
#define LAKE ${LAKE.toFixed(1)}
#define DOM ${DOM.toFixed(1)}
#define CELL ${CELL}
#define PI 3.14159265
uniform vec2 uShN; uniform float uSlow; uniform vec4 uGaze; uniform float uTime, uPulseA, uHS, uGrass, uMist, uWave; uniform vec3 uSun, uSunC, uCam, uPlayer; uniform vec4 uPulse,uSA,uSB,uSC,uHz; uniform vec3 uAmb,uSeaL,uPfL,uPfS,uFoL;
uniform sampler2D uNoise, uWater, uSky, uH, uNrm, uLeaf, uLeaf2, uMask, uPool, uDet; uniform sampler3D uVol;
uniform sampler2DShadow uSh0, uSh1, uSh2, uSh3; uniform mat4 uShM[4];
float sat(float x){return clamp(x,0.,1.);} vec3 sat(vec3 x){return clamp(x,0.,1.);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uVol,(i+f+.5)/64.,0.).r;}
#define POOLC vec2(1075.,-850.)
float hAt(vec2 xz){vec2 t=clamp((xz+DOM*.5)/CELL,vec2(1.),vec2(2045.));ivec2 i=ivec2(t);vec2 f=t-vec2(i),g=1.-f;vec2 f2=f*f,f3=f2*f;
  vec4 X=vec4(g.x*g.x*g.x,4.-6.*f2.x+3.*f3.x,1.+3.*f.x+3.*f2.x-3.*f3.x,f3.x)/6.,Z=vec4(g.y*g.y*g.y,4.-6.*f2.y+3.*f3.y,1.+3.*f.y+3.*f2.y-3.*f3.y,f3.y)/6.;float h=0.;
  for(int j=0;j<4;j++){ivec2 q=i+ivec2(-1,j-1);h+=Z[j]*(X.x*texelFetch(uH,q,0).r+X.y*texelFetch(uH,q+ivec2(1,0),0).r+X.z*texelFetch(uH,q+ivec2(2,0),0).r+X.w*texelFetch(uH,q+ivec2(3,0),0).r);}
  float m=smoothstep(LAKE+.5,LAKE+6.,h)*smoothstep(300.,380.,distance(xz,POOLC))*smoothstep(26.,70.,distance(xz,vec2(1462.,-447.)));
  return h+m*((textureLod(uDet,xz/46.,0.).r-.5)*1.9+(textureLod(uDet,xz/17.3+.37,0.).r-.5)*.7);}
bool inSea(vec3 p){return p.y<SEA&&dot(p.xz,p.xz)>RS*RS;}

// ---- water optics (Beer-Lambert): KV along the view ray, KD down from the surface
const vec3 KV=vec3(.0140,.0030,.00160); const vec3 KD=vec3(.0120,.00325,.00175);
const vec3 HOT=vec3(4.8,1.45,.17); // what still burns while time is held
const vec3 SEAC=vec3(.03,.74,1.00);
vec3 seaScatter(float d0,float dy,float L){vec3 k=max(KV-KD*dy,vec3(1e-5));return SEAC*uSeaL*KV*exp(-KD*max(d0,0.))*(1.-exp(-k*L))/k;}
vec3 seaSun(vec3 p){
  if(p.y<LAKE&&dot(p.xz,p.xz)<RS*RS){float d=LAKE-p.y;return exp(-vec3(.09,.025,.02)*d);}
  if(!inSea(p))return vec3(1.);
  float d=SEA-p.y;vec2 q=p.xz+uSun.xz/uSun.y*d*.6;
  float c=min(textureLod(uNoise,q/95.+uTime*.011,0.).g,textureLod(uNoise,q/71.-uTime*.013,0.).g);
  return exp(-KD*d*.8)*(vec3(.8)+vec3(1.6,2.,2.)*pow(c,2.5)*exp(-d/320.));}
// length of a view segment that lies in the standing sea (for sprites drawn after the water)
float seaPath(vec3 a,vec3 b){vec3 d=b-a;float L=length(d);d/=L;float A=dot(d.xz,d.xz),B=dot(a.xz,d.xz),C=dot(a.xz,a.xz)-RS*RS;
  float y0=0.,y1=L;if(abs(d.y)>1e-4){float t=(SEA-a.y)/d.y;if(d.y>0.)y1=min(y1,t);else y0=max(y0,t);}else if(a.y>SEA)return 0.;
  if(y1<=y0)return 0.;float D=B*B-A*C;if(D<0.||A<1e-6)return C>0.?y1-y0:0.;D=sqrt(D);float t0=(-B-D)/A,t1=(-B+D)/A;
  return max(0.,min(t0,y1)-y0)+max(0.,y1-max(t1,y0));}

// ---- sky lookup and air
vec2 skyUV(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,pow(asin(clamp(d.y,0.,1.))/(PI*.5),.7));}
vec3 sky(vec3 d,float lod){d.y=abs(d.y);return textureLod(uSky,skyUV(d),lod+1.).rgb;}
vec3 airCol(vec3 rd){vec3 d=normalize(vec3(rd.x,max(rd.y,.0)*.4+.05,rd.z));float s=pow(sat(dot(rd,uSun)*.5+.5),6.);
  return mix(textureLod(uSky,skyUV(d),7.).rgb,uHz.rgb,uHz.w)+uSunC*vec3(.19,.165,.135)*s*.5;}
float airTau(float y0,float dy,float L){ // integral of density along a segment
  const float a=.00034,H=380.,b=.000054;float k=dy/H;float e=exp(-max(y0,-60.)/H);
  return uSC.w*(a*e*(abs(k*L)<1e-3?L:(1.-exp(-clamp(k*L,-6.,60.)))/k)+b*L);}
vec3 air(vec3 c,vec3 p0,vec3 rd,float L,float lit){vec3 T=exp(-airTau(p0.y,rd.y,L)*vec3(.60,.88,1.22));return c*T+airCol(rd)*mix(.62,1.,lit)*(1.-T);}

// ---- sun shadows, three cascades + drifting cloud shade
float shTap(sampler2DShadow m,vec3 c,float r){float s=0.;
  s+=texture(m,c);s+=texture(m,c+vec3(r,r*.4,0.));s+=texture(m,c+vec3(-r*.4,r,0.));s+=texture(m,c+vec3(-r,-r*.4,0.));s+=texture(m,c+vec3(r*.4,-r,0.));return s*.2;}
float cloudSh(vec2 p){return mix(.52,1.,smoothstep(.36,.56,textureLod(uNoise,(p+uTime*vec2(9.,5.))/5200.,0.).r));}
float farSh(vec3 p){vec3 c=(uShM[3]*vec4(p,1.)).xyz;if(any(lessThan(c,vec3(.001)))||any(greaterThan(c,vec3(.999))))return 1.;c.z-=.0012;return texture(uSh3,c);}
float inC(vec3 c){vec3 a=abs(c-.5);return smoothstep(.49,.44,max(a.x,max(a.y,a.z)));}
float sunVis(vec3 p,vec3 n){vec3 c0=(uShM[0]*vec4(p+n*uShN.x,1.)).xyz,c1=(uShM[1]*vec4(p+n*.18,1.)).xyz,c2=(uShM[2]*vec4(p+n*1.1,1.)).xyz,c3=(uShM[3]*vec4(p+n*7.,1.)).xyz;
  float s3=1.;vec3 a=abs(c3-.5);if(max(a.x,max(a.y,a.z))<.495)s3=shTap(uSh3,c3-vec3(0,0,.0010),.0009);
  float w=inC(c2),s2=w>0.?mix(1.,shTap(uSh2,c2-vec3(0,0,.0009),.0007),w):1.;w=inC(c1);float s1=w>0.?mix(1.,shTap(uSh1,c1-vec3(0,0,.0007),.0007),w):1.;w=inC(c0);float s0=w>0.?mix(1.,shTap(uSh0,c0-vec3(0,0,uShN.y),.0007),w):1.;
  return cloudSh(p.xz)*min(min(s0,s1),min(s2,s3));}

vec3 pulseGlow(vec3 p){if(uPulse.w<0.)return vec3(0.);float d=distance(p,uPulse.xyz)-uPulse.w;
  float b=exp(-d*d/(20.+uPulse.w*uPulse.w*.0016))+.25*sat(1.+d/(uPulse.w*.35+1.))*step(d,0.);return vec3(.25,.95,1.)*b*uPulseA;}
vec3 ambient(vec3 n){return mix(vec3(.58,.70,.92),vec3(.78,1.16,1.74),n.y*.5+.5)*uAmb+vec3(.16,.12,.06)*sat(dot(n,normalize(vec3(uSun.x,0.,uSun.z)))*.5+.5);}
vec4 leafT(vec2 u){return uSB.y>.5?texture(uLeaf2,u):texture(uLeaf,u);}
vec3 grassCol(vec2 p){float a=textureLod(uNoise,p/520.,0.).r*.6+textureLod(uNoise,p/91.+.3,1.).b*.4,c=textureLod(uNoise,p/23.,1.).r;
  float t=a+(c-.5)*.10;vec3 g=mix(vec3(.070,.220,.050),vec3(.110,.300,.050),smoothstep(.42,.45,t));g=mix(g,vec3(.170,.370,.058),smoothstep(.52,.55,t));g=mix(g,vec3(.265,.430,.085),smoothstep(.63,.67,t));
  if(uSB.y>0.){float f1=textureLod(uNoise,p/11.3,0.).b,f2=textureLod(uNoise,p/3.1+.4,0.).r,m=a*.55+c*.25+f1*.2;vec3 q=mix(vec3(.024,.066,.012),vec3(.072,.165,.024),smoothstep(.30,.62,m));q=mix(q,vec3(.205,.265,.048),smoothstep(.50,.80,m+(f2-.5)*.25)*.75);q=mix(q,vec3(.135,.105,.050),smoothstep(.62,.76,f1*.6+c*.4)*.35);g=mix(g,q*(.72+.56*f2),uSB.y);}
  return mix(g,mix(mix(vec3(.62,.20,.30),vec3(.92,.42,.50),smoothstep(.45,.55,t)),vec3(.42,.13,.16)*(.6+.8*c),uSB.y),texture(uMask,(p+DOM*.5)/DOM).g);}
float flowerMask(vec2 p){return smoothstep(.57,.66,textureLod(uNoise,p/110.+.17,0.).b);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;

const FRAG = /* glsl */`layout(location=0) out vec4 o; layout(location=1) out vec4 oN;
float eW=.7,rW=0.;vec3 eN=vec3(0.); // ink weight (1 = hero), painted rim light, normal the ink lines follow
float tone(float x,float e){float w=clamp(fwidth(x)*.8,mix(.085,.012,uSB.x),.3);return smoothstep(e-w,e+w,x);}
float ink(float x,float w){float f=fwidth(x);return (1.-smoothstep(f*w*.5,f*(w*.5+1.),abs(x)))*smoothstep(.22,.05,f)*uSC.x;} // a drawn line of constant width where x crosses 0
// broad noise must not shape relief at arm's length, where its texels show as steps
float fz(float per,float d){return smoothstep(per*.02,per*.13,d);}
// a last layer for any skin, bark or stone when you stand against it: three fine octaves from the side that faces you
vec3 grain(vec3 al,vec3 r,vec3 nr,float d,float k,inout float ht){if(d>40.)return al;vec3 w=abs(nr);vec2 q=w.y>.7?r.xz:w.x>w.z?r.zy:r.xy;vec4 a=texture(uNoise,q/1.13),b=texture(uNoise,q/.31+.3),c=texture(uNoise,q/.083+.6);float n1=exp(-d/14.),n2=exp(-d/4.),n3=exp(-d/1.2);
  al*=1.+k*((a.r-.5)*1.1*n1+(b.b-.5)*1.1*n2+(c.r-.5)*1.*n3-(smoothstep(.55,.85,b.g)*.35*n2));ht+=k*((a.r*.10-a.g*.05)*n1+(b.b*.028-b.g*.012)*n2+(c.r*.006)*n3);return max(al,0.);}
// moss and turf up close: blades, clumps, dry tips, at the scale of someone 1.8 m tall
vec3 turf(vec3 al,vec2 p,float d,float m,inout float ht){vec4 a=texture(uNoise,p/2.3),b=texture(uNoise,p/.61),c=texture(uNoise,p*vec2(1.,2.6)/.21);float n1=exp(-d/48.),n2=exp(-d/18.),n3=exp(-d/6.);float k=.5+(a.b-.5)*1.1*n1+(b.r-.5)*1.1*n2+(c.r-.5)*1.1*n3;vec3 g=al*mix(.42,1.58,sat(k));g=mix(g,g*vec3(1.45,1.22,.62),smoothstep(.50,.72,b.b*.45+a.r*.55)*.55);ht+=m*(a.b*.16*n1+b.r*.07*n2+c.r*.022*n3);return mix(al,g,m);}
vec3 turf3(vec3 al,vec3 r,vec3 nr,float d,float m,inout float ht){vec3 w=abs(nr);float s=smoothstep(.62,.80,w.y+(texture(uNoise,r.xz/7.).r-.5)*.3);float ha=ht,hb=ht;vec3 a=al,b=al;if(s>0.)a=turf(al,r.xz,d,m,ha);if(s<1.)b=turf(al,w.x>w.z?r.zy:r.xy,d,m,hb);ht=mix(hb,ha,s);return mix(b,a,s);}
vec3 pores(vec3 al,vec4 a,vec4 b,float d,float s,float m,inout float ht){float n1=exp(-d/(26.*s)),n2=exp(-d/(7.*s));al*=mix(1.,mix(1.,.74+.52*a.r,n1)*mix(1.,.76+.48*b.r,n2),m);ht+=m*s*((a.r-a.g*.6)*.035*n1+(b.r-b.g*.5)*.011*n2);return al;}
#ifdef REL
in vec3 vRel;
#define DPX dFdx(vRel)
#define DPY dFdy(vRel)
#else
#define DPX dFdx(p)
#define DPY dFdy(p)
#endif
vec3 bump(vec3 n,vec3 p,float h,float k){vec3 dx=DPX,dy=DPY;float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);
  vec3 g=sign(d)*(hx*r1+hy*r2)*k;g*=min(1.,abs(d)*.9/max(length(g),1e-9));vec3 r=normalize(max(abs(d),1e-7)*n-g);if(dot(eN,eN)<.1)eN=normalize(mix(n,r,.3));return r;}
// Light falls in three painted steps; shadows turn blue instead of grey.
float cel(float k0){float k=k0;float w=clamp(fwidth(k)*.7,.018,.14);return mix(k0*.98,.34*smoothstep(.10-w,.10+w,k)+.50*smoothstep(.40-w,.40+w,k)+.13*smoothstep(.80-w,.80+w,k),uSA.x);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// wrap: softness, tr: light through leaves/skin, sp/gl: highlight strength/size
vec3 shade(vec3 alb,vec3 n,vec3 p,float ao,float wrap,float tr,float sp,float gl){
  alb=max(mix(vec3(lum(alb)),alb,uSC.y),vec3(.002));
  vec3 v=normalize(uCam-p);float nl=dot(n,uSun);float vis=sunVis(p,n);vec3 ss=seaSun(p);vec3 S=uSunC*ss;float t=cel(max((nl+wrap)/(1.+wrap),0.)*vis);
  vec3 A=ambient(n)*uSA.y*mix(1.,mix(.55,1.,ao),mix(1.,1.35,uSB.z))*mix(vec3(1.),ss,.85);float sh=1.-t;
  vec3 c=mix(alb,alb.bgr*vec3(.6,.7,1.)*.5+alb*.62,.30*sh*uSA.z)*A*mix(vec3(1.),mix(vec3(.80,.92,1.22),vec3(1.),t),uSA.z)+alb*S*t;
  c+=alb*S*vec3(.10,.12,.07)*sat(.5-n.y*.5)*(1.-uSB.x); // light bounced up from the ground
  c+=alb*S*vis*tr*uSC.z*(smoothstep(.55,.95,dot(-v,uSun))*.55+.20*sat(.4-nl));
  vec3 hv=normalize(v+uSun);float nh=sat(dot(n,hv));c+=S*vis*sp*mix(pow(nh,gl)*.8,smoothstep(.42,.58,pow(nh,gl)),uSB.x)*step(0.,nl);
  float fr=1.-sat(dot(n,v));c+=uSA.w*(S*vis*pow(nh,22.)*.10*step(0.,nl)+A*pow(fr,4.)*.22);
  c+=S*rW*uSB.w*smoothstep(.60,.70,fr)*smoothstep(-.25,.25,nl)*mix(.35,1.,vis)*(.12+alb*.7);
  oN=vec4((dot(eN,eN)>.1?eN:n)*.5+.5,eW);
  return c+pulseGlow(p)*(.25+alb);}
`;

// Build a ShaderMaterial plus the matching shadow-pass material from one source.
export function mk({ vert, frag, uniforms = {}, side = THREE.FrontSide, shadow = false, alpha = '', transparent = false, blending, defines = {}, depthTest = true, depthWrite = true }) {
  const u = { ...G, ...uniforms };
  // the same point measured from the eye: keeps close-up relief smooth far from the origin
  if (/out vec3 vP\s*[;,]/.test(vert)) { vert = vert.replace(/void main\(\)\s*\{/, 'void body(){') + '\nout vec3 vRel; void main(){ body(); vRel=vP-uCam; }'; defines = { ...defines, REL: 1 }; }
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side, defines, transparent, depthTest, depthWrite: transparent ? false : depthWrite, ...(blending ? { blending } : {}),
    vertexShader: LIB + vert, fragmentShader: LIB + FRAG + frag });
  if (shadow) m.userData.shadow = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide, defines: { ...defines, SHADOW: 1 },
    vertexShader: LIB + vert, fragmentShader: alpha ? LIB + FRAG + alpha : 'precision mediump float;layout(location=0) out vec4 o;void main(){o=vec4(1.);}' });
  return m;
}

// ---- JS maths
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// gradient noise 2D, range about -1..1
const PT = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(7331); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PT[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = i / 256 * Math.PI * 2; GX[i] = Math.cos(a) * 1.5; GY[i] = Math.sin(a) * 1.5; } }
export function gn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = PT[PT[X] + Y], b = PT[PT[X + 1] + Y], c = PT[PT[X] + Y + 1], d = PT[PT[X + 1] + Y + 1];
  const n00 = GX[a] * fx + GY[a] * fy, n10 = GX[b] * (fx - 1) + GY[b] * fy, n01 = GX[c] * fx + GY[c] * (fy - 1), n11 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  const p = n00 + (n10 - n00) * u, q = n01 + (n11 - n01) * u; return p + (q - p) * v;
}
export function fbm(x, y, o) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * gn(x, y); const t = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6 + 17.3; x = t + 5.1; a *= .5; } return s; }
// 3D value noise -1..1
export function vn3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => PT[PT[PT[(xi + i) & 255] + ((yi + j) & 255)] + ((zi + k) & 255)] / 127.5 - 1;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy), l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
}
export const tick = () => new Promise(r => setTimeout(r, 0));

const DET = new Uint8Array(256 * 256);
export function det(u, v) { let x = u * 256 - .5, y = v * 256 - .5; const xi = Math.floor(x), yi = Math.floor(y); x -= xi; y -= yi; const a = xi & 255, b = (xi + 1) & 255, c = (yi & 255) << 8, d = ((yi + 1) & 255) << 8; return ((DET[c + a] * (1 - x) + DET[c + b] * x) * (1 - y) + (DET[d + a] * (1 - x) + DET[d + b] * x) * y) / 255; }

// ---- generated textures
export function makeTextures(aniso) {
  const S = 512, r = rng(42);
  // tileable gradient noise
  const grid = (n, seed) => { const q = rng(seed), g = new Float32Array(n * n * 2); for (let i = 0; i < n * n; i++) { const a = q() * 6.2832; g[i * 2] = Math.cos(a) * 1.5; g[i * 2 + 1] = Math.sin(a) * 1.5; } return g; };
  const layer = (out, n, seed, amp) => { const g = grid(n, seed), k = n / S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = x * k, py = y * k, xi = px | 0, yi = py | 0, fx = px - xi, fy = py - yi, x1 = (xi + 1) % n, y1 = (yi + 1) % n, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const d = (i, j, a, b) => { const q = (j * n + i) * 2; return g[q] * a + g[q + 1] * b; };
    const a = d(xi, yi, fx, fy), b = d(x1, yi, fx - 1, fy), c = d(xi, y1, fx, fy - 1), e = d(x1, y1, fx - 1, fy - 1);
    out[y * S + x] += amp * (a + (b - a) * u + (c + (e - c) * u - a - (b - a) * u) * v); } };
  const f1 = new Float32Array(S * S), f2 = new Float32Array(S * S);
  [4, 8, 16, 32, 64, 128].forEach((n, i) => { layer(f1, n, 10 + i, .5 / 2 ** i); layer(f2, n * 2, 50 + i, .5 / 2 ** (i * .8)); });
  const pts = []; const WN = 18; for (let i = 0; i < WN * WN; i++) pts.push(r(), r());
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = x / S * WN, py = y / S * WN, xi = px | 0, yi = py | 0; let m = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = (((yi + j + WN) % WN) * WN + (xi + i + WN) % WN) * 2, dx = xi + i + pts[q] - px, dy = yi + j + pts[q + 1] - py, d = dx * dx + dy * dy; if (d < m) m = d; }
    const k = (y * S + x) * 4; data[k] = clamp(f1[y * S + x] * 1.15 + .5, 0, 1) * 255; data[k + 1] = clamp(Math.sqrt(m) * 1.05, 0, 1) * 255; data[k + 2] = clamp(f2[y * S + x] * .95 + .5, 0, 1) * 255; data[k + 3] = r() * 255;
  }
  const tex = (d, w, h, f = THREE.RGBAFormat) => { const t = new THREE.DataTexture(d, w, h, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  G.uNoise.value = tex(data, S, S);
  // water: tileable sum of directional waves -> normal.xz, height, crest
  const H = new Float32Array(S * S), waves = []; const wr = rng(9);
  for (let i = 0; i < 26; i++) { const f = 2 + Math.floor(wr() ** 1.5 * 22), a = wr() * 6.2832, kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f); if (kx || ky) waves.push([kx, ky, wr() * 6.28, .9 / Math.hypot(kx, ky)]); }
  const sn = new Float32Array(4096); for (let i = 0; i < 4096; i++) { const s = Math.sin(i / 4096 * 6.2832) * .5 + .5; sn[i] = s * s * 1.6; }
  for (const [kx, ky, ph, a] of waves) { const p0 = ph / 6.2832 * 4096 | 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] += a * sn[(p0 + (x * kx + y * ky) * 8 + 409600) & 4095]; }
  let lo = 1e9, hi = -1e9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const wd = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, h = (H[i] - lo) / (hi - lo); const dx = (H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S]), dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]);
    wd[i * 4] = clamp(.5 - dx * 3.2, 0, 1) * 255; wd[i * 4 + 1] = clamp(.5 - dy * 3.2, 0, 1) * 255; wd[i * 4 + 2] = h * 255; wd[i * 4 + 3] = ss(.55, .9, h) * 255; }
  G.uWater.value = tex(wd, S, S);
  { const Q = 256, f = new Float32Array(Q * Q); for (const [n, sd, am] of [[8, 91, .5], [16, 92, .26], [32, 93, .13]]) { const g = grid(n, sd), k = n / Q; for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) { const px = x * k, py = y * k, xi = px | 0, yi = py | 0, fx = px - xi, fy = py - yi, x1 = (xi + 1) % n, y1 = (yi + 1) % n, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), d = (i, j, a, b) => { const q = (j * n + i) * 2; return g[q] * a + g[q + 1] * b; }; const a = d(xi, yi, fx, fy), b = d(x1, yi, fx - 1, fy), c = d(xi, y1, fx, fy - 1), e = d(x1, y1, fx - 1, fy - 1); f[y * Q + x] += am * (a + (b - a) * u + (c + (e - c) * u - a - (b - a) * u) * v); } }
    for (let i = 0; i < DET.length; i++) DET[i] = clamp(f[i] * 1.1 + .5, 0, 1) * 255; const t = new THREE.DataTexture(DET, Q, Q, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; G.uDet.value = t; }
  const vd = new Uint8Array(64 ** 3); for (let i = 0; i < vd.length; i++) vd[i] = r() * 255;
  const v = new THREE.Data3DTexture(vd, 64, 64, 64); v.format = THREE.RedFormat; v.type = THREE.UnsignedByteType; v.wrapS = v.wrapT = v.wrapR = THREE.RepeatWrapping; v.minFilter = v.magFilter = THREE.LinearFilter; v.unpackAlignment = 1; v.needsUpdate = true; G.uVol.value = v;
  // leaf clump: a mass of small leaves in three flat tones
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const lr = rng(5); g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 620; i++) { const a = lr() * 6.283, d = Math.sqrt(lr()) * 214, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, l = 17 + lr() * 15, q = i / 620, b = q < .42 ? 105 : q < .78 ? 170 : 240; g.save(); g.translate(x, y); g.rotate(a + (lr() - .5) * 2.4); g.fillStyle = `rgb(${b},${b},${b})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * .15, -l * .66, l, 0); g.quadraticCurveTo(-l * .15, l * .66, -l, 0); g.fill(); g.restore(); }
  const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.NoColorSpace; lt.premultiplyAlpha = false; lt.generateMipmaps = true; lt.minFilter = THREE.LinearMipmapLinearFilter; lt.anisotropy = Math.min(4, aniso); G.uLeaf.value = lt;
  // the finer spray: small ribbed leaves, darker inside, lit at the tips
  { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), lr = rng(17); g.lineCap = 'round';
    for (let i = 0; i < 2300; i++) { const q = i / 2300, a = lr() * 6.283, d = Math.pow(lr(), .56) * 492 * (.80 + .20 * Math.sin(a * 7 + 1) * Math.sin(a * 3)), x = 512 + Math.cos(a) * d, y = 512 + Math.sin(a) * d, l = 15 + lr() * 15, b = 36 + 150 * q ** 1.2 + lr() * 60; g.save(); g.translate(x, y); g.rotate(a + (lr() - .5) * 2.2);
      const gr = g.createLinearGradient(-l, 0, l, 0), t = v => `rgb(${v | 0},${v | 0},${v | 0})`; gr.addColorStop(0, t(b * .55)); gr.addColorStop(1, t(Math.min(255, b * 1.25))); g.fillStyle = gr; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * .15, -l * .62, l, 0); g.quadraticCurveTo(-l * .15, l * .62, -l, 0); g.fill(); g.fillStyle = 'rgba(0,0,0,.20)'; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * .15, l * .62, l, 0); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(4, aniso); G.uLeaf2.value = t; }
}
