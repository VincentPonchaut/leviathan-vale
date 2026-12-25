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
  uKiln: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -1e6, 0, 1)) },
  uSh0: { value: null }, uSh1: { value: null }, uSh2: { value: null }, uSh3: { value: null },
  uShM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  // style controls: A cel, ambient, cool shadow, gloss | B flatness, detail, contact shade, rim | C drawn lines, saturation, translucency, haze
  uSA: { value: new THREE.Vector4(1, 1, 1, 0) }, uSB: { value: new THREE.Vector4(1, 0, 0, 1) }, uSC: { value: new THREE.Vector4(1, 1, 1, 1) },
  uHz: { value: new THREE.Vector4(.27, .60, 1.20, .62) }, uAmb: { value: new THREE.Vector3(1, 1, 1) }, uTex: { value: 1 }, uCau: { value: null }, uSkyT: { value: new THREE.Vector3(1, 1, 1) }, uSeaL: { value: new THREE.Vector3(1, 1, 1) }, uPfL: { value: new THREE.Vector3(1.85, 1.84, 1.80) }, uPfS: { value: new THREE.Vector3(.80, 1.08, 1.62) },
  uSkyC: { value: [[.012,.085,.46],[.050,.300,.98],[.42,.86,1.30],[.42,.72,1.36],[.60,.92,1.52],[1.12,1.38,1.80],[2.35,2.28,2.15],[1,.86,.62]].map(a => new THREE.Vector3(...a)) }, uSkyP: { value: new THREE.Vector4(1, 1, 1, 0) }, uFoL: { value: new THREE.Vector3(1, 1, 1) },
  uCl: { value: null }, uCn: { value: null }, uCloT: { value: null }, uCloM4: { value: new THREE.Matrix4() }, uCloL: { value: new THREE.Vector3(2.34, 2.44, 2.48) }, uCloM: { value: new THREE.Vector3(1.14, 1.36, 1.80) }, uCloS: { value: new THREE.Vector3(.60, .80, 1.32) }, uCloD: { value: new THREE.Vector3(.25, .42, .84) }, uSkyB: { value: null },
  uLamp: { value: [0, 1].map(() => new THREE.Vector4(0, -1e4, 0, 0)) }, uLampC: { value: [0, 1].map(() => new THREE.Vector3(1, 1, 1)) }, uHS: { value: .18 }, uDo: { value: new THREE.Vector4(0, 0, DOM, CELL) }, uOut: { value: 0 }, uSpc: { value: 0 }, uShR: { value: new THREE.Matrix4() }, uCa0: { value: new THREE.Vector3() }, uCa1: { value: new THREE.Vector3() }, uDk: { value: 0 }, uHC: { value: null }, uFar0: { value: new THREE.Vector2(6400, 9200) }, uShN: { value: new THREE.Vector2(.035, .0005) }, uFs: { value: new THREE.Vector3(2600, 3300, 0) }, uMatC: { value: null }, uMatD: { value: null }, uLeafC: { value: null }, uImpA: { value: null }, uImpB: { value: null }, uGH: { value: null }, uGHo: { value: new THREE.Vector4(0, 0, 64, 0) }, uSh4: { value: null }, uShG: { value: new THREE.Matrix4() }, uJit: { value: 0 }, uMip: { value: 1 }, uMv: { value: 0 }, uNight: { value: 0 }, uCity: { value: 0 }, uFld: { value: null }, uFldP: { value: new THREE.Vector4(14, 0, 0, 0) }, uScar: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9999, 0, 0)) }, uScarT: { value: new THREE.Vector4(99, 99, 99, 99) }, uMow: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uMowW: { value: new Float32Array(12) }, uCutA: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uCutT: { value: new THREE.Vector4(99, 99, 99, 99) }, uBlow: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uSlow: { value: 0 }, uGaze: { value: new THREE.Vector4(0, 0, 0, 0) }, uGrass: { value: 1 }, uMist: { value: 1 }, uWave: { value: 1 },
  uPulse: { value: new THREE.Vector4(0, 0, 0, -1) }, uPulseA: { value: 0 },
  uHe: { value: new THREE.Vector4(0, 0, 0, 0) }, kcn: { value: 0 }, ...Object.fromEntries(['kcO', 'kcD', 'kcX', 'kcN', 'kcP', 'kcQ'].map(n => [n, { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }])), kcE: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }
};

export const LIB = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
#define RS ${R.toFixed(1)}
#define SEA ${SEA.toFixed(1)}
#define LAKE ${LAKE.toFixed(1)}
#define DOM ${DOM.toFixed(1)}
#define CELL ${CELL}
#define PI 3.14159265
uniform vec4 uKiln[3]; uniform vec4 uDo; uniform float uOut,uSpc,uDk; uniform vec2 uFar0; uniform vec2 uShN; uniform vec3 uFs; uniform float uSlow, uTex; uniform sampler2D uCau; uniform vec3 uSkyT; uniform vec4 uGaze; uniform float uTime, uPulseA, uHS, uGrass, uMist, uWave; uniform vec3 uSun, uSunC, uCam, uPlayer; uniform vec4 uPulse,uSA,uSB,uSC,uHz; uniform vec3 uAmb,uSeaL,uPfL,uPfS,uFoL;
uniform sampler2D uNoise, uWater, uSky, uH, uNrm, uLeaf, uLeaf2, uMask, uPool, uDet; uniform sampler3D uVol;
uniform sampler2DShadow uSh0, uSh1, uSh2, uSh3, uSh4; uniform mat4 uShM[4], uShG, uShR; vec3 gR=vec3(0.); float gRo=0.; // gR: the point being lit, measured from the eye, when that is known exactly
 uniform sampler2DArray uMatC, uMatD; uniform sampler2D uLeafC, uGH; uniform vec4 uGHo; uniform float uJit,uMip,uMv; uniform float uNight,uCity; uniform vec4 uLamp[2]; uniform vec3 uLampC[2]; uniform sampler2D uFld; uniform vec4 uFldP,uScar[4],uScarT,uBlow[2],uCutA[4],uCutT;
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return e*.5+.5;}
vec3 octD(vec2 e){e=e*2.-1.;vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y);float t=max(-n.y,0.);n.x+=n.x>=0.?-t:t;n.z+=n.z>=0.?-t:t;return normalize(n);}
float sat(float x){return clamp(x,0.,1.);} vec3 sat(vec3 x){return clamp(x,0.,1.);}
// a number no picture should hold. Tested by its bits, because graphics drivers may assume it never happens
bool bad(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;} bool bad(vec4 v){return bad(v.x)||bad(v.y)||bad(v.z)||bad(v.w);}
float sq(float x){return x*x;}
// tracks and ripples near the hero
vec4 fld(vec2 p){vec2 d=abs(p-uFldP.yz)/uFldP.x;float k=smoothstep(.48,.40,max(d.x,d.y));return k>0.?textureLod(uFld,p/uFldP.x,0.)*k:vec4(0.);}
vec2 rip(vec2 p){vec2 d=abs(p-uFldP.yz);if(max(d.x,d.y)>uFldP.x*.48)return vec2(0.);float e=uFldP.x/640.;return vec2(fld(p-vec2(e,0.)).x-fld(p+vec2(e,0.)).x,fld(p-vec2(0.,e)).x-fld(p+vec2(0.,e)).x);}
// a front of air running outward from a blow
vec2 blow(vec2 p){vec2 o=vec2(0.);for(int i=0;i<2;i++){if(uBlow[i].w<.001)continue;vec2 d=p-uBlow[i].xy;float l=length(d);o+=d/max(l,1e-3)*exp(-sq((l-uBlow[i].z)/(.16*uBlow[i].z+.15)))*uBlow[i].w;}return o;}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uVol,(i+f+.5)/64.,0.).r;}
#define POOLC vec2(1075.,-850.)
vec2 uvH(vec2 xz){return (xz-uDo.xy)/uDo.z+.5;}
// ---- cuts through the world. A cut is a plane: O where he stood (w: how far it reaches), D the way it went (w: half its width
// there), X across (w: half its width at the end), N its normal (w: how wide the wound gapes), P depth, front of the opening,
// front of the cut, how far healed, Q speed of the opening, speed of the cut, width of the mark (below 0: chaos), a random number
#define NKC 6
uniform int kctn; uniform vec4 kcTa[4],kcTb[4]; uniform int kcn; uniform vec4 kcO[NKC],kcD[NKC],kcX[NKC],kcN[NKC],kcP[NKC],kcQ[NKC]; uniform vec4 kcE[NKC]; float gHl=-1.; // gHl: while a cut heals, which of the two states a pixel shows
float kcJag(float s,float W,float e){return 1.+.26*sin(s*1.7/W+e)+.13*sin(s*4.3/W+e*2.7);}
float kcHalf(int i,float s){return kcD[i].w+(kcX[i].w-kcD[i].w)*s/kcO[i].w;}
float kcOpen(int i,float s){return smoothstep(0.,1.,(kcP[i].y-s)/(30.+kcN[i].w*9.))*(1.-kcP[i].w);}
float kcGap(int i,float s){float L=kcO[i].w,W=kcN[i].w;if(s<0.||s>=L||W<=0.)return 0.;float o=kcOpen(i,s);return o<=0.?0.:W*o*clamp((s-.4)/(.5+W*17.),0.,1.)*sqrt(1.-s/L)*kcJag(s,W,kcQ[i].w);}
int kcKind(int i){return int(kcQ[i].w*.1);} // 0: only strength, 1: in tune, 2: chaos
float gDep=0.; // how deep the ground has been cut here
float gash(vec2 xz,float h){gDep=0.;for(int i=0;i<kcn;i++){float A=kcP[i].x;vec3 N=kcN[i].xyz;float nh=length(N.xz);if(A<=0.||nh<.3)continue;vec3 q=vec3(xz.x,h,xz.y)-kcO[i].xyz;float s=dot(q,kcD[i].xyz),x=dot(q,kcX[i].xyz)/kcHalf(i,s);if(abs(x)>=1.)continue;float g=kcGap(i,s);if(g<.01)continue;float d=abs(dot(q,N))/nh/g;if(d<1.)gDep=max(gDep,A*g/kcN[i].w*min(1.,(1.-d)*1.6)*(1.-x*x*x*x));}h-=gDep;for(int i=0;i<kctn;i++){vec2 e=xz-kcTa[i].xy;if(dot(e,e)>kcTa[i].z*kcTa[i].z)continue;float p=max(kcTa[i].w,(kcTb[i].w-dot(kcTb[i].xz,xz))/kcTb[i].y);if(p<h){gDep=max(gDep,min(3.,h-p));h=p;}}return h;}
// what is left of a cloud at r (seen from the eye): 0 where the cut went through and the air stands open. rim: beside it
float kcAir(vec3 r,out float rim){float a=1.;rim=0.;for(int i=0;i<kcn;i++){if(kcN[i].w<=0.)continue;bool k0=kcQ[i].w<10.;float fo=kcE[i].w;vec3 q=r-kcE[i].xyz;float s=dot(q,kcD[i].xyz);if(s<0.||s>fo)continue;float x=abs(dot(q,kcX[i].xyz))/(k0?1.6*kcHalf(i,s)+1.:s*3.+kcD[i].w*3.);if(x>=1.)continue;float W=kcN[i].w,g=(k0?W*3.+s*.010:W*2.+s*.042*min(1.,W*.2))*(1.-x*x)*smoothstep(0.,1.,(fo-s)/((k0?30.:400.)+s))*kcJag(s*.003+x*5.,1.,kcQ[i].w);if(g<.05)continue;float d=abs(dot(q,kcN[i].xyz))/g;a=min(a,mix(smoothstep(.72,1.12,d),1.,kcP[i].w));rim=max(rim,smoothstep(.70,1.05,d)*smoothstep(2.1,1.1,d)*(1.-kcP[i].w));}return a;}
// a heap of cloud that stands up through the plane of a cut loses what is above it
float kcTop(vec2 p,float h){for(int i=0;i<kcn;i++){if(kcN[i].w<=0.||abs(kcN[i].y)<.28||kcO[i].y<h-460.)continue;bool k0=kcQ[i].w<10.;vec2 e=p-kcO[i].xz;float y=kcO[i].y-dot(kcN[i].xz,e)/kcN[i].y;if(h<y)continue;vec3 q=vec3(e.x,y-kcO[i].y,e.y);float s=dot(q,kcD[i].xyz),fo=kcE[i].w;if(s<2.||s>fo||(gHl<0.?kcP[i].w>0.:kcP[i].w>gHl))continue;float x=abs(dot(q,kcX[i].xyz))/(k0?1.6*kcHalf(i,s)+1.:s*3.+kcD[i].w*3.);if(x>=1.)continue;float o=smoothstep(0.,1.,(fo-s)/((k0?20.:160.)+s*.3))*smoothstep(1.,.88,x)*smoothstep(2.,12.,s);h=mix(h,min(h,y-min(kcN[i].w*.6,5.)),o);}return h;}
float hAt(vec2 xz){vec2 t=uvH(xz)*2048.;if(uOut<1.5)t=clamp(t,vec2(1.),vec2(2045.));else t=mod(t,2048.);ivec2 i=ivec2(t);vec2 f=t-vec2(i),g=1.-f;vec2 f2=f*f,f3=f2*f;
  vec4 X=vec4(g.x*g.x*g.x,4.-6.*f2.x+3.*f3.x,1.+3.*f.x+3.*f2.x-3.*f3.x,f3.x)/6.,Z=vec4(g.y*g.y*g.y,4.-6.*f2.y+3.*f3.y,1.+3.*f.y+3.*f2.y-3.*f3.y,f3.y)/6.;float h=0.;
  for(int j=0;j<4;j++){ivec2 q=i+ivec2(-1,j-1);h+=Z[j]*(X.x*texelFetch(uH,q&2047,0).r+X.y*texelFetch(uH,(q+ivec2(1,0))&2047,0).r+X.z*texelFetch(uH,(q+ivec2(2,0))&2047,0).r+X.w*texelFetch(uH,(q+ivec2(3,0))&2047,0).r);}
  float m=smoothstep(LAKE+.5,LAKE+6.,h)*smoothstep(300.,380.,distance(xz,POOLC))*smoothstep(26.,70.,distance(xz,vec2(1462.,-447.)));
  return gash(xz,h+m*((textureLod(uDet,xz/46.,0.).r-.5)*1.9+(textureLod(uDet,xz/17.3+.37,0.).r-.5)*.7));}
bool inSea(vec3 p){return p.y<SEA&&dot(p.xz,p.xz)>RS*RS;}

// ---- water optics (Beer-Lambert): KV along the view ray, KD down from the surface
const vec3 KV=vec3(.0118,.0031,.00195); const vec3 KD=vec3(.0098,.0031,.00190);
const vec3 HOT=vec3(9.6,2.9,.34); // what still burns while time is held
const vec3 SEAC=vec3(.03,.50,.90);
vec3 seaScatter(float d0,float dy,float L){if(d0>300.&&inSea(uCam))d0=300.+(d0-300.)*.42;vec3 k=max(KV-KD*dy,vec3(1e-5));vec3 s=SEAC*uSeaL*KV*exp(-KD*max(d0,0.))*(1.-exp(-k*L))/k;float l=dot(s,vec3(.2,.5,.3));return mix(s,l*vec3(.22,1.22,1.42),.22+.42*smoothstep(150.,650.,d0-dy*L*.3));}
// the net of light on whatever lies under the water: fine and quick near the surface, broad and slow below, and always of a
// size that can be seen from where you are
vec3 net(vec2 q,float T,float d,float D){float l=clamp(log2(max(D,.05)/T*.36),0.,6.),sh=clamp(d*.010,0.,3.);vec2 o=vec2(.0052,.0036)*smoothstep(90.,700.,D);float m=textureLod(uCau,q/T,l+sh).r;vec3 f=vec3(textureLod(uCau,q/T+o,l+sh).r,m,textureLod(uCau,q/T-o,l+sh).r);float b=textureLod(uCau,q.yx/(T*4.1)+.37,max(l-2.,0.)).g;return mix(pow(f,vec3(1.35)),vec3(b*1.15),smoothstep(20.,240.,d))*(.55+.45*b);}
vec3 seaSun(vec3 p){
  bool lk=p.y<LAKE&&dot(p.xz,p.xz)<RS*RS;if(!lk&&!inSea(p))return vec3(1.);
  float d=(lk?LAKE:SEA)-p.y,D=distance(p,uCam);vec2 q=p.xz-uSun.xz/uSun.y*d*.8;float l=log2(clamp(D*.20,.35,64.)),k=floor(l);
  vec3 P=mix(net(q,exp2(k),d,D),net(q,exp2(k+1.),d,D),smoothstep(.25,.75,l-k));
  if(lk)return exp(-vec3(.09,.025,.02)*d)*mix(vec3(1.),vec3(.70)+.80*min(P,vec3(4.)),smoothstep(0.,1.2,d));
  vec3 e=max(exp(-KD*(d<260.?d:260.+(d-260.)*(inSea(uCam)?.45:1.))*.8),vec3(.036,.075,.098));e=mix(e,dot(e,vec3(.2,.5,.3))*vec3(.62,1.42,1.12),.86*smoothstep(100.,480.,d))*(1.+.7*smoothstep(300.,700.,d));
  return e*(vec3(.72)+.95*min(P,vec3(5.))*smoothstep(520.,60.,d)+.28*smoothstep(60.,520.,d));}
// length of a view segment that lies in the standing sea (for sprites drawn after the water)
float seaPath(vec3 a,vec3 b){vec3 d=b-a;float L=length(d);d/=L;float A=dot(d.xz,d.xz),B=dot(a.xz,d.xz),C=dot(a.xz,a.xz)-RS*RS;
  float y0=0.,y1=L;if(abs(d.y)>1e-4){float t=(SEA-a.y)/d.y;if(d.y>0.)y1=min(y1,t);else y0=max(y0,t);}else if(a.y>SEA)return 0.;
  if(y1<=y0)return 0.;float D=B*B-A*C;if(D<0.||A<1e-6)return C>0.?y1-y0:0.;D=sqrt(D);float t0=(-B-D)/A,t1=(-B+D)/A;
  return max(0.,min(t0,y1)-y0)+max(0.,y1-max(t1,y0));}

// ---- sky lookup and air
vec2 skyUV(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,pow(asin(clamp(d.y,0.,1.))/(PI*.5),.7));}
vec3 nightSky(vec3 d){float y=max(d.y,0.);vec3 c=mix(vec3(.045,.105,.200),vec3(.005,.011,.045),pow(y,.45));c+=vec3(.16,.07,.03)*exp(-y*11.)*.30;float b=exp(-sq(dot(d,vec3(.500,.350,.792))*3.4));vec2 u=skyUV(d);float m=textureLod(uNoise,u*vec2(3.,1.2)+.2,1.).r*.6+textureLod(uNoise,u*vec2(9.,4.),1.).b*.4;c+=mix(vec3(.05,.08,.17),vec3(.15,.09,.14),m)*b*smoothstep(.34,.72,m);return c;}
vec3 sky(vec3 d,float lod){d.y=abs(d.y);vec3 c=textureLod(uSky,skyUV(d),lod+1.).rgb*uSkyT;return uNight>0.?mix(c,nightSky(d),uNight):c;}
vec3 airCol(vec3 rd){vec3 d=normalize(vec3(rd.x,max(rd.y,.0)*.4+.05,rd.z));float s=pow(sat(dot(rd,uSun)*.5+.5),6.);
  return mix(mix(textureLod(uSky,skyUV(d),7.).rgb,vec3(.030,.066,.135),uNight),uHz.rgb,uHz.w)+uSunC*vec3(.19,.165,.135)*s*.5;}
float airTau(float y0,float dy,float L){ // integral of density along a segment
  const float a=.00034,H=380.,b=.000054;float k=dy/H;float e=exp(-max(y0,-60.)/H);
  return uSC.w*(a*e*(abs(k*L)<1e-3?L:(1.-exp(-clamp(k*L,-6.,60.)))/k)+b*L);}
vec3 air(vec3 c,vec3 p0,vec3 rd,float L,float lit){vec3 T=exp(-(airTau(p0.y,rd.y,L)+uSC.w*.000054*L*min(L*L/2.5e7,6.)*smoothstep(7000.,4500.,p0.y))*vec3(.60,.88,1.22))*smoothstep(uFar0.y,uFar0.x,L*smoothstep(5600.,2600.,p0.y+rd.y*L));return c*T+airCol(rd)*mix(.62,1.,lit)*(1.-T);}

// ---- sun shadows, three cascades + drifting cloud shade
uniform sampler2D uCloT; uniform mat4 uCloM4; float cloudSh(vec3 p){vec2 u=(uCloM4*vec4(p,1.)).xy;return mix(textureLod(uCloT,clamp(u,vec2(.0015),vec2(.9985))*vec2(.2,.25),0.).r,1.,smoothstep(5600.,6800.,p.y));}
float inC(vec3 c){vec3 a=abs(c-.5);return smoothstep(.49,.44,max(a.x,max(a.y,a.z)));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// the valley's own shadow never changes; the giants have a map to themselves
float farSh(vec3 p){if(p.y>15200.)return 1.;vec3 c=(uShM[3]*vec4(p,1.)).xyz;float s=1.,w=0.;if(all(greaterThan(c,vec3(.001)))&&all(lessThan(c,vec3(.999)))){c.z-=.0009;s=texture(uSh3,c);vec2 a=abs(c.xy-.5);w=uFs.z>.5?smoothstep(.498,.455,max(a.x,a.y))*smoothstep(uFs.y,uFs.x,distance(p.xz,uPlayer.xz)):1.;}
  if(w<1.&&uFs.z>.5){float t=textureLod(uCloT,vec2(.2+.8*clamp(fract(p.xz/24576.+.5),vec2(.0003),vec2(.9997)).x,clamp(fract(p.z/24576.+.5),.0003,.9997)),0.).r;s=mix(smoothstep(t-24.,t+12.,p.y),s,w);}vec3 g=(uShG*vec4(p,1.)).xyz;if(all(greaterThan(g,vec3(.001)))&&all(lessThan(g,vec3(.999)))){g.z-=.0012;s=min(s,texture(uSh4,g));}return s;}
float taps(sampler2DShadow m,vec3 c,float r,float an){vec2 a=vec2(cos(an),sin(an))*r,b=vec2(-a.y,a.x);return .25*(texture(m,vec3(c.xy+a,c.z))+texture(m,vec3(c.xy-a*.55,c.z))+texture(m,vec3(c.xy+b*.8,c.z))+texture(m,vec3(c.xy-b*.35,c.z)));}
float sunAt(vec3 p,vec3 n,float an){float s=farSh(p+n*3.);vec3 c1=(uShM[1]*vec4(p+n*.16,1.)).xyz,c2=(uShM[2]*vec4(p+n*.9,1.)).xyz;float w1=inC(c1),w2=inC(c2);
  if(w2>0.&&w1<1.)s=min(s,mix(1.,taps(uSh2,c2-vec3(0.,0.,.0007),.0008,an),w2));else if(w2>0.)s=min(s,texture(uSh2,c2-vec3(0.,0.,.0016)));
  if(w1>0.)s=min(s,mix(1.,taps(uSh1,c1-vec3(0.,0.,.0005),.0009,an),w1));
  vec3 c0=(uShR*vec4((gRo>.5?gR:p-uCam)+n*uShN.x,1.)).xyz;float w0=inC(c0);if(w0>0.)s=min(s,mix(1.,taps(uSh0,c0-vec3(0.,0.,uShN.y),.0012,an),w0));return cloudSh(p)*s;}
// for whole plants: one steady value at each corner, so leaves never flicker
float sunV(vec3 p){float s=farSh(p);vec3 c2=(uShM[2]*vec4(p,1.)).xyz;float w2=inC(c2);if(w2>0.)s=min(s,mix(1.,texture(uSh2,c2-vec3(0.,0.,.0022)),w2));return cloudSh(p)*s;}

vec3 pulseGlow(vec3 p){if(uPulse.w<0.)return vec3(0.);float d=distance(p,uPulse.xyz)-uPulse.w;
  float b=exp(-d*d/(20.+uPulse.w*uPulse.w*.0016))+.25*sat(1.+d/(uPulse.w*.35+1.))*step(d,0.);return vec3(.25,.95,1.)*b*uPulseA;}
vec3 ambient(vec3 n){return mix(vec3(.58,.70,.92),vec3(.78,1.16,1.74),n.y*.5+.5)*uAmb+vec3(.16,.12,.06)*sat(dot(n,normalize(vec3(uSun.x,0.,uSun.z)))*.5+.5);}
vec4 leafT(vec2 u){return uSB.y>.5?texture(uLeaf2,u):texture(uLeaf,u);}
// ember, white, autumn: the lands behind the mountains (world.js asks the same question)
vec3 landW(vec2 p){if(uOut>.5)return textureLod(uMask,uvH(p),0.).bga;float r=length(p);if(r<2350.||p.y<-.42*r)return vec3(0.);float a=atan(p.y,p.x);if(a<-1.)a+=6.2831853;float k=smoothstep(2480.,2780.,r+60.*sin(a*9.)+35.*sin(a*23.))*smoothstep(-.40,-.32,p.y/r);a+=.06*sin(r*.011)+.04*sin(r*.027+1.);float e=1.-smoothstep(.86,1.,a),w=smoothstep(2.16,2.30,a);return vec3(e,(1.-e)*(1.-w),w)*k;}
vec3 grassC0(vec2 p);
vec3 grassColL(vec2 p,vec3 l){vec3 g=grassC0(p);if(l.z<=0.)return g;float a=textureLod(uNoise,p/137.,0.).r,b=textureLod(uNoise,p/19.+.2,0.).b,c=textureLod(uNoise,p/5.,0.).r;vec3 q=mix(vec3(.17,.050,.008),vec3(.40,.155,.020),smoothstep(.34,.60,a*.65+b*.35));q=mix(q,vec3(.60,.34,.055),smoothstep(.54,.74,a*.4+b*.6));return mix(g,q*(.75+.5*c),l.z);}
vec3 grassCol(vec2 p){return grassColL(p,landW(p));}
vec3 grassC0(vec2 p){float a=textureLod(uNoise,p/520.,0.).r*.6+textureLod(uNoise,p/91.+.3,1.).b*.4,c=textureLod(uNoise,p/23.,1.).r;
  float t=a+(c-.5)*.10;vec3 g=mix(vec3(.070,.220,.050),vec3(.110,.300,.050),smoothstep(.42,.45,t));g=mix(g,vec3(.170,.370,.058),smoothstep(.52,.55,t));g=mix(g,vec3(.265,.430,.085),smoothstep(.63,.67,t));
  if(uSB.y>0.){float f1=textureLod(uNoise,p/11.3,0.).b,f2=textureLod(uNoise,p/3.1+.4,0.).r,m=a*.55+c*.25+f1*.2;vec3 q=mix(vec3(.024,.066,.012),vec3(.072,.165,.024),smoothstep(.30,.62,m));q=mix(q,vec3(.205,.265,.048),smoothstep(.50,.80,m+(f2-.5)*.25)*.75);q=mix(q,vec3(.135,.105,.050),smoothstep(.62,.76,f1*.6+c*.4)*.35);g=mix(g,q*(.72+.56*f2),uSB.y);}
  return mix(g,mix(mix(vec3(.62,.20,.30),vec3(.92,.42,.50),smoothstep(.45,.55,t)),vec3(.42,.13,.16)*(.6+.8*c),uSB.y),(uOut<.5?texture(uMask,uvH(p)).g:0.));}
float flowerMask(vec2 p){return smoothstep(.57,.66,textureLod(uNoise,p/110.+.17,0.).b);}
// height of the ground near the eye, from a small map redrawn as you move (four reads instead of thirty)
float hG(vec2 xz){vec2 u=(xz-uGHo.xy)/uGHo.z*1024.-.5;vec2 f=fract(u);ivec2 i=ivec2(floor(u));if(any(lessThan(i,ivec2(0)))||any(greaterThan(i,ivec2(1022))))return hAt(xz);vec2 h=mix(mix(texelFetch(uGH,i,0).rg,texelFetch(uGH,i+ivec2(1,0),0).rg,f.x),mix(texelFetch(uGH,i+ivec2(0,1),0).rg,texelFetch(uGH,i+ivec2(1,1),0).rg,f.x),f.y);gDep=h.y;return h.x;}
`;

const FRAG = /* glsl */`float mvId=0.; // which moving giant this belongs to, so the picture can be carried along with it
#define NOUT(n,w) oN=vec4(octE(n),(uMv+mvId)/255.,w)
float dn(){return fract(ign(gl_FragCoord.xy)+uJit*.61803399);} // a fresh random number per pixel and frame, for choices that average out over time
float sunVis(vec3 p,vec3 n){return sunAt(p,n,dn()*6.2831853);}
layout(location=0) out vec4 o; layout(location=1) out vec4 oN;
float landTr=0.; // how leafy the ground is here
float gVis=-1.; // sunlight already known (plants carry it at their corners)
float eW=.7,rW=0.;vec3 eN=vec3(0.); // ink weight (1 = hero), painted rim light, normal the ink lines follow
float tone(float x,float e){float w=clamp(fwidth(x)*.8,mix(.085,.012,uSB.x),.3);return smoothstep(e-w,e+w,x);}
float ink(float x,float w){float f=fwidth(x);return (1.-smoothstep(f*w*.5,f*(w*.5+1.),abs(x)))*smoothstep(.22,.05,f)*uSC.x;} // a drawn line of constant width where x crosses 0
#ifdef REL
in vec3 vRel;
#define DPX dFdx(vRel)
#define DPY dFdy(vRel)
#else
#define DPX dFdx(p)
#define DPY dFdy(p)
#endif
// ---- photo scans. A tile always covers about half the view, near or far, so there is detail at every distance and no visible grid:
// size steps by two with distance, each step turned and shifted, neighbours patched at random; seams are dissolved over time
vec3 gN=vec3(0.); // relief of the last scan, to be added to the surface normal
vec4 nz(vec2 u,float per,float fw){return textureLod(uNoise,u/per,max(0.,log2(fw/per*512.)));}
vec4 scan(int l,vec2 q,vec2 dx,vec2 dy,float d,float r,out vec2 rl){float o=log2(max(d,.02)*.34),k=floor(o)+step(1.-smoothstep(.78,1.,fract(o)),r);float P=exp2(k)*1.6,c=h11(k*7.13+3.),a=c*6.2832,fw=max(length(dx),length(dy));mat2 M=l==0||l>2?mat2(c>.5?-1.:1.,0.,0.,1.):mat2(cos(a),sin(a),-sin(a),cos(a));
  float i=floor(nz(q+c*P,P*7.3,fw).r*9.+fract(r*3.7)*.24-.12);vec2 u=M*q/P+fract(sin(vec2(127.1,311.7)*(i+k*3.))*43.17)*vec2(1.,l==0?.0:1.);if(l==0)u.y+=(nz(q,P*6.3,fw).r-.5)*.16+i*.37;dx=M*dx/P*uMip;dy=M*dy/P*uMip;vec4 t=textureGrad(uMatD,vec3(u,float(l)),dx,dy);rl=(t.xy*2.-1.)*M;return vec4(textureGrad(uMatC,vec3(u,float(l)),dx,dy).rgb,t.z);}
vec4 scanSide(int l,vec3 p,vec3 n,float d,float r){vec3 dx=dFdx(p),dy=dFdy(p);vec3 w=pow(abs(n),vec3(14.));w/=w.x+w.y+w.z;float r2=fract(r*7.31+.37);vec2 rl;vec4 c;if(r2<w.y){c=scan(l,p.xz,dx.xz,dy.xz,d,r,rl);gN=vec3(rl.x,0.,rl.y);}else if(r2<w.y+w.x){c=scan(l,p.zy,dx.zy,dy.zy,d,r,rl);gN=vec3(0.,rl.y,rl.x);}else{c=scan(l,p.xy,dx.xy,dy.xy,d,r,rl);gN=vec3(rl.x,rl.y,0.);}return c;}
// broad noise must not shape relief at arm's length, where its texels show as steps
float fz(float per,float d){return smoothstep(per*.02,per*.13,d);}
// a scan laid over any skin, bark or stone, at whatever distance you see it from
vec3 grainL(int l,vec3 al,vec3 r,vec3 nr,float d,float k,inout float ht){vec4 t=scanSide(l,r,nr,d,dn());vec3 m=l==0?vec3(.279,.274,.264):l==2?vec3(.110,.105,.098):l==3?vec3(.124,.101,.056):vec3(.249,.195,.151);float q=dot(t.rgb/m,vec3(.333));k*=uTex;gN*=k;return max(al*mix(vec3(1.),mix(vec3(q),t.rgb/m,.4)*mix(.62,1.25,t.a),k),0.);}
vec3 grain(vec3 al,vec3 r,vec3 nr,float d,float k,inout float ht){return grainL(0,al,r,nr,d,k*.8,ht);}
// moss and turf up close: blades, clumps, dry tips, at the scale of someone 1.8 m tall
vec3 turfG(vec3 al,vec2 p,vec2 dx,vec2 dy,float d,float m){vec2 rl;vec4 t=scan(1,p,dx,dy,d,dn(),rl);float l=dot(t.rgb,vec3(.3,.59,.11))/.234;vec3 g=al*mix(.38,1.60,sat(l*.36+t.a*.36-.12))*mix(vec3(1.),t.rgb/dot(t.rgb,vec3(.3333))*vec3(.723,.803,2.69),.38);float gu=textureLod(uNoise,(p-uTime*vec2(9.,5.))/61.,0.).r;g*=1.+.55*smoothstep(4.,30.,d)*(smoothstep(.40,.62,gu)-.35); // gusts running over the far meadows
  gN=mix(gN,vec3(rl.x,0.,rl.y)*.9,m);return mix(al,g,m);}
vec3 turf(vec3 al,vec2 p,float d,float m,inout float ht){return turfG(al,p,dFdx(p),dFdy(p),d,m);}
vec3 turf3(vec3 al,vec3 r,vec3 nr,float d,float m,inout float ht){vec3 w=abs(nr);float s=smoothstep(.62,.80,w.y+(texture(uNoise,r.xz/7.).r-.5)*.3);float ha=ht,hb=ht;vec3 a=al,b=al;if(s>0.)a=turf(al,r.xz,d,m,ha);if(s<1.)b=turf(al,w.x>w.z?r.zy:r.xy,d,m,hb);ht=mix(hb,ha,s);return mix(b,a,s);}
vec3 pores(vec3 al,vec4 a,vec4 b,float d,float s,float m,inout float ht){float n1=exp(-d/(26.*s)),n2=exp(-d/(7.*s));al*=mix(1.,mix(1.,.74+.52*a.r,n1)*mix(1.,.76+.48*b.r,n2),m);ht+=m*s*((a.r-a.g*.6)*.035*n1+(b.r-b.g*.5)*.011*n2);return al;}
vec3 bump(vec3 n,vec3 p,float h,float k){vec3 dx=DPX,dy=DPY;float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);
  vec3 g=sign(d)*(hx*r1+hy*r2)*k;g*=min(1.,abs(d)*.9/max(length(g),1e-9));vec3 r=normalize(max(abs(d),1e-7)*n-g);if(dot(eN,eN)<.1)eN=normalize(mix(n,r,.3));return r;}
// what a plant shows: photographed sprigs, four to the sheet
vec4 sprig(float k,vec2 u,out float lod){vec2 a=(vec2(mod(k,2.),floor(k*.5+.01))+vec2(u.x,1.-u.y))*.5;vec2 dx=dFdx(u),dy=dFdy(u);lod=clamp(.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-12))+9.+log2(uMip),0.,4.6);return textureLod(uLeafC,a,lod);}
// Light falls in three painted steps; shadows turn blue instead of grey.
float cel(float k0){float k=k0;float w=clamp(fwidth(k)*.7,.018,.14);return mix(k0*.98,.34*smoothstep(.10-w,.10+w,k)+.50*smoothstep(.40-w,.40+w,k)+.13*smoothstep(.80-w,.80+w,k),uSA.x);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 lamps(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<2;i++){float r=uLamp[i].w;if(r<=0.)continue;vec3 l=uLamp[i].xyz-p;float d2=dot(l,l),q=d2/(r*r);if(q>30.)continue;c+=uLampC[i]*(.25+.75*sat(dot(n,l)*inversesqrt(d2+1e-6)+.15))*sq(sat(1.-q/30.))/(1.+q*4.);}return c;}
// wrap: softness, tr: light through leaves/skin, sp/gl: highlight strength/size
vec3 shade(vec3 alb,vec3 n,vec3 p,float ao,float wrap,float tr,float sp,float gl){
#ifdef REL
{vec3 d=p-uCam-vRel;if(dot(d,d)<2e-4){gR=vRel;gRo=1.;}}
#endif

  alb=max(mix(vec3(lum(alb)),alb,uSC.y),vec3(.002));
  vec3 v=normalize(uCam-p);float nl=dot(n,uSun);float vis=gVis>=0.?gVis:sunVis(p,n);vec3 ss=seaSun(p);vec3 S=uSunC*ss;float t=cel(max((nl+wrap)/(1.+wrap),0.)*vis);
  vec3 A=ambient(n)*mix(vec3(1.),vec3(1.10,1.06,.66),tr*.75)*uSA.y*mix(1.,mix(.55,1.,ao),mix(1.,1.35,uSB.z))*mix(vec3(1.),ss,.85);float uw=sat(1.15-ss.r*1.2);A=mix(A,dot(A,vec3(.25,.5,.25))*vec3(.80,1.18,.98),uw*.8);{vec3 fp=(p-uPlayer)/uHS-vec3(0.,.25,0.);float fd=dot(fp,fp);if(fd<5.)A*=mix(.42,1.,smoothstep(.0,2.1,sqrt(fd)));}float sh=1.-t;
  vec3 c=mix(alb,alb.bgr*vec3(.6,.7,1.)*.5+alb*.62,.30*sh*uSA.z*(1.-uw))*A*mix(vec3(1.),mix(vec3(.80,.92,1.22),vec3(1.),t),uSA.z*(1.-uw))+alb*S*t;
  c+=alb*S*vec3(.10,.12,.07)*sat(.5-n.y*.5)*(1.-uSB.x); // light bounced up from the ground
  c+=alb*S*vis*tr*uSC.z*(smoothstep(.55,.95,dot(-v,uSun))*.55+.20*sat(.4-nl));
  vec3 hv=normalize(v+uSun);float nh=sat(dot(n,hv));c+=S*vis*sp*mix(pow(nh,gl)*.8,smoothstep(.42,.58,pow(nh,gl)),uSB.x)*step(0.,nl);
  float fr=1.-sat(dot(n,v));c+=uSA.w*(S*vis*pow(nh,22.)*.10*step(0.,nl)+A*pow(fr,4.)*.22);
  c+=S*rW*uSB.w*smoothstep(.60,.70,fr)*smoothstep(-.25,.25,nl)*mix(.35,1.,vis)*(.12+alb*.7);
  NOUT(dot(eN,eN)>.1?eN:n,eW);
  return c+pulseGlow(p)*(.25+alb)+(alb+.015)*lamps(p,n);}
`;

// the same light for the corners of things so small that every pixel of them would come out alike: shadeV(albedo, normal, place, ao, wrap, through, sunlight)
export const SHADEV = (() => { let s = FRAG.slice(FRAG.indexOf('float cel('), FRAG.indexOf('  return c+pulseGlow')); s = s.replace(/#ifdef REL[\s\S]*?#endif/, '').replace('fwidth(k)', '.06').replace('vec3 shade(', 'vec3 shadeV(').replace('float ao,float wrap,float tr,float sp,float gl)', 'float ao,float wrap,float tr,float vis)').replace('float vis=gVis>=0.?gVis:sunVis(p,n);', 'const float sp=0.,gl=18.,rW=0.;').replace('NOUT(dot(eN,eN)>.1?eN:n,eW);', ''); return s + '  return c+pulseGlow(p)*(.25+alb)+(alb+.015)*lamps(p,n);}\n'; })();

// Build a ShaderMaterial plus the matching shadow-pass material from one source.
const VVG = 'uniform vec3 uCa0,uCa1; vec4 VV(vec3 p,float w){vec3 d=abs(cameraPosition-uCam);return vec4(mat3(viewMatrix)*(d.x+d.y+d.z<.01?(p-uCa0)-uCa1:p-cameraPosition),w);} vec4 VV(float x,float y,float z,float w){return VV(vec3(x,y,z),w);}\n';
export function mk(src) { let { vert, frag, uniforms = {}, side = THREE.FrontSide, shadow = false, alpha = '', transparent = false, blending, defines = {}, depthTest = true, depthWrite = true } = src;
  const u = { ...G, ...uniforms };
  // the same point measured from the eye: keeps close-up relief smooth far from the origin
  if (/out vec3 vP\s*[;,]/.test(vert)) { vert = vert.replace(/void main\(\)\s*\{/, 'void body(){') + '\nout vec3 vRel; void main(){ body(); vRel=vP-uCam; }'; defines = { ...defines, REL: 1 }; }
  // far from the middle of the world a number has no digits left for a hair's breadth: measure from the eye instead
  vert = VVG + vert.replace(/viewMatrix\s*\*\s*vec4\(/g, 'VV(').replace(/projectionMatrix\s*\*\s*viewMatrix\s*\*\s*([wW])\b/g, 'projectionMatrix*VV($1.xyz,1.)');
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side, defines, transparent, depthTest, depthWrite: transparent ? false : depthWrite, ...(blending ? { blending } : {}),
    vertexShader: LIB + vert, fragmentShader: LIB + FRAG + frag }); m.userData.src = src;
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

// past his limit nothing eases: it overshoots, and is pulled back
export const elastic = (e, s, od) => od < .05 ? e : lerp(e, 1 - Math.pow(2, -8.5 * s) * Math.cos(s * 7.6) * (1 - s), Math.min(1, od));
