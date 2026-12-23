// Clouds. Six shapes, each sculpted from thousands of puffs and lit in advance (the sun here never moves; tools in the
// repository). Drawn by tracing straight to the skin of the cloud, then walking softly into it, so they stay sharp from
// afar and turn to fog when you fly through them.
import * as THREE from 'three';
import { G, LIB, V, R, SEA, LAKE, HS, clamp, lerp, ss, rng } from './core.js';
import { url } from './materials.js';
import { THRONE, CITY } from './world.js';
import { fs, pass, SOFT, CIR } from './pipeline.js';

const NX = 128, NY = 128, NZ = 96, NS = 6, SUN = new THREE.Vector2(.64, -.50).normalize(), MMx = -SUN.y, MMz = SUN.x;
const pic = p => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + p)); i.src = url(p); });
export async function loadClouds() { const data = new Uint8Array(NX * NY * NZ * NS * 4), W = 32 * NX, Hh = 18 * NY;
  await Promise.all(['d', 'l', 'a'].map(async (n, ch) => { const im = await pic('tex/cloud_' + n + '.webp'), c = document.createElement('canvas'); c.width = W; c.height = NY; const g = c.getContext('2d', { willReadFrequently: true });
    for (let row = 0; row < 18; row++) { g.drawImage(im, 0, row * NY, W, NY, 0, 0, W, NY); const px = g.getImageData(0, 0, W, NY).data; for (let q = 0; q < 32; q++) { const z = row * 32 + q; for (let y = 0; y < NY; y++) { let s = (y * W + q * NX) * 4, o = ((z * NY + y) * NX) * 4 + ch; for (let x = 0; x < NX; x++, s += 4, o += 4) data[o] = px[s]; } } } }));
  { const S = Clouds.sd = new Uint8Array(64 * 64 * 48 * NS); let o = 0; for (let z = 0; z < 48 * NS; z++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) S[o++] = data[((z * 2 * NY + y * 2) * NX + x * 2) * 4]; }
  const t = new THREE.Data3DTexture(data, NX, NY, NZ * NS); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; G.uCl.value = t;
  // finer puffs: inverted cells at three sizes, tiling
  const n = 48, d = new Uint8Array(n * n * n * 2), cells = (K, seed) => { const r = rng(seed), P = new Float32Array(K * K * K * 3); for (let i = 0; i < P.length; i++) P[i] = r(); return (x, y, z) => { x *= K; y *= K; z *= K; const X = x | 0, Y = y | 0, Z = z | 0; let b = 9; for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = (X + i + K) % K, c = (Y + j + K) % K, e = (Z + k + K) % K, q = ((e * K + c) * K + a) * 3, u = X + i + P[q] - x, v = Y + j + P[q + 1] - y, w = Z + k + P[q + 2] - z, l = u * u + v * v + w * w; if (l < b) b = l; } return 1 - Math.min(1, Math.sqrt(b)); }; };
  const a = cells(4, 11), b = cells(8, 23), c = cells(16, 37); for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + .5) / n, v = (y + .5) / n, w = (z + .5) / n, f = a(u, v, w), g = b(u, v, w), h = c(u, v, w); d[o++] = clamp(f * .62 + g * .27 + h * .11, 0, 1) * 255; d[o++] = clamp(g * .6 + h * .4, 0, 1) * 255; }
  const q = new THREE.Data3DTexture(d, n, n, n); q.format = THREE.RGFormat; q.type = THREE.UnsignedByteType; q.minFilter = THREE.LinearMipmapLinearFilter; q.magFilter = THREE.LinearFilter; q.generateMipmaps = true; q.wrapS = q.wrapT = q.wrapR = THREE.RepeatWrapping; q.unpackAlignment = 1; q.needsUpdate = true; G.uCn.value = q; }

const VERT = /* glsl */`in vec4 iA,iB; out vec3 vP; flat out vec4 vA,vB; const vec2 MM=vec2(${(-SUN.y).toFixed(5)},${SUN.x.toFixed(5)});
void main(){ bool fl=mod(iB.z,2.)>.5; vec3 q=position*vec3(fl?-1.:1.,iB.x,.75)*iA.w; if(fl)q.xz-=2.*dot(q.xz,MM)*MM; vP=iA.xyz+q; vA=iA; vB=iB; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const BODY = /* glsl */`precision highp sampler3D; uniform sampler3D uCl,uCn; uniform vec3 uCloL,uCloM,uCloS,uCloD; uniform vec4 uCloK; flat in vec4 vA,vB; const vec2 MM=vec2(${(-SUN.y).toFixed(5)},${SUN.x.toFixed(5)});
// local frame: x,z centred, y up from the base, one unit wide
vec3 loc(vec3 p){vec3 q=p-vA.xyz;if(mod(vB.z,2.)>.5)q.xz-=2.*dot(q.xz,MM)*MM;return q/vA.w;} vec3 dirL(vec3 d){if(mod(vB.z,2.)>.5)d.xz-=2.*dot(d.xz,MM)*MM;return d;}
vec4 vox(vec3 q){vec3 u=vec3(q.x+.5,q.y/vB.x,q.z/.75+.5);u=clamp(u,vec3(.004),vec3(.996));return textureLod(uCl,vec3(u.xy,(vB.y+u.z)/6.),0.);}
float base(vec3 q){return (vox(q).r-.5)*24./128.;}
// the skin with its finer puffs, slowly boiling upwards
float skin(vec3 q,float s,float lod){vec3 w=q*vB.w+vec3(0.,-uTime*uCloK.x,vB.y*.37);vec2 a=textureLod(uCn,w*2.1,lod).rg;float b=textureLod(uCn,w*6.7+a.r*.10,lod+1.7).r;return s-(a.r*.030+b*.0125*uCloK.y-.0160)*mix(1.,.45,smoothstep(.0,.12,q.y)*0.);}
bool box(vec3 o,vec3 d,out float a,out float b){vec3 lo=vec3(-.5,0.,-.375),hi=vec3(.5,vB.x,.375),i=1./d,x=(lo-o)*i,y=(hi-o)*i,m=min(x,y),M=max(x,y);a=max(max(m.x,m.y),m.z);b=min(min(M.x,M.y),M.z);return b>max(a,0.);}
`;
const FRAG = SOFT.replace('uniform sampler2D tD;', 'uniform sampler2D tD;') + BODY + /* glsl */`in vec3 vP; layout(location=1) out vec4 oD; uniform float uCloA,uCloI;
void cyl(vec3 ro,vec3 rd,out float a,out float b){float A=max(dot(rd.xz,rd.xz),1e-7),B=dot(ro.xz,rd.xz),C=dot(ro.xz,ro.xz)-RS*RS,D=B*B-A*C;if(D<0.){a=1e6;b=1e6;return;}D=sqrt(D);a=(-B-D)/A;b=(-B+D)/A;if(b<0.){a=1e6;b=1e6;}}
// where the water begins along this ray: what lies beyond it belongs to the sea
float shore(vec3 ro,vec3 rd){if(inSea(ro)||uCloA>.5)return uCloA>.5?1e6:0.;float a,b,e=1e6;cyl(ro,rd,a,b);float tt=ro.y>SEA&&rd.y<-1e-5?(SEA-ro.y)/rd.y:1e6;if(dot(ro.xz,ro.xz)<RS*RS){if(b<1e5){if(ro.y+rd.y*b<SEA)e=b;else e=tt;}if(ro.y>LAKE&&rd.y<-1e-5){float t=(LAKE-ro.y)/rd.y;vec2 h=ro.xz+rd.xz*t;if(dot(h,h)<RS*RS)e=min(e,t);}}else{if(tt<1e5&&(tt<a||tt>b||a>1e5))e=tt;else if(tt<1e5&&b<1e5)e=b;}return e;}
void main(){ vec3 rd=normalize(vP-uCam),o0=loc(uCam),d=dirL(rd);float W=vA.w,ta,tb;if(!box(o0,d,ta,tb))discard;
  float zs=1e6;if(uCloA<.5){float dz=textureLod(tD,gl_FragCoord.xy/uCloK.zw,0.).r;if(!sk(dz))zs=lin(dz)/max(.05,dot(rd,uFwd));}zs=min(zs,shore(uCam,rd))/W;ta=max(ta,0.);tb=min(tb,zs);if(tb<=ta)discard;
  vec3 C=vec3(0.);float D=0.,A=0.;
  if(vB.z>1.5){ // the ones that cross the valley are smoke all the way through: walked, not traced, and thin enough at the rim to see the sky behind
    float t=ta,T=1.,gl=pow(sat(dot(rd,uSun)*.5+.5),9.),back=sat(dot(rd,uSun)),jt=ign(gl_FragCoord.xy),far=smoothstep(.25,1.6,ta);vec3 Ls=dirL(uSun);
    for(int i=0;i<26;i++){float s=base(o0+d*t)-.034;if(s<.003)break;t+=max(s*.92,.003);if(t>tb)discard;}
    float lodA=max(0.,log2(max(uRw*t*vB.w*1.6*48.,1e-3))),dt0=max(.0042,(tb-t)/64.);t+=dt0*jt*.8*step(.002,t);
    for(int i=0;i<44;i++){vec3 u=o0+d*t;vec4 v=vox(u);float s=(v.r-.5)*24./128.,wz=t*W,dt;
      if(s>.042){dt=max(s-.034,.004);}
      else{dt=min(dt0*(1.+.7*far),.9/W+t*.15);vec3 w=u*vB.w+vec3(0.,-uTime*.0036,vB.y*.37);vec2 a=textureLod(uCn,w*1.6,lodA).rg;w+=(a.rgr-.5)*vec3(.12,.07,.12);float b=textureLod(uCn,w*4.7+vec3(uTime*.004,0.,0.),lodA+1.55).r;
        float e=(1.-a.r)*.058+(1.-b)*.030;float f=.5,nk=0.;if(wz<480.){vec3 wf=w*17.+vec3(0.,uTime*.012,0.);float lf=max(0.,log2(max(uRw*t*vB.w*17.*48.,1e-3)));f=textureLod(uCn,wf,lf).g;if(wz<130.)f=mix(f,textureLod(uCn,wf*4.3+f*.2,lf+2.1).r,.45*smoothstep(130.,20.,wz));nk=smoothstep(480.,70.,wz);e+=(1.-f)*.022*nk;}
        float dn=smoothstep(.0,-.050,s+e-.034);if(nk>0.)dn*=mix(1.,.015+1.25*smoothstep(.44,.70,a.r*.60+b*.20+f*.20),nk)*(1.-.52*nk*uCloI);
        if(dn>.004){float q=base(u+Ls*.035)+e-.034,dl=smoothstep(.0,-.055,q);float tau=dn*dt*175.,al=1.-exp(-tau);
          float sun=smoothstep(.10,.92,v.g)*(1.22-.95*dl)*mix(.62,1.12,v.b)*(1.-.30*dn*(1.-back))+.07*(1.-dl);float amb=v.b*(1.-.42*dl)*mix(.40,1.50,smoothstep(.25,.80,a.r*.62+b*.38));
          vec3 c=mix(mix(uCloD,uCloS,smoothstep(.05,.80,amb*.85+.12)),uCloM,smoothstep(.05,.38,sun));c=mix(c,uCloL,smoothstep(.36,.98,sun));c+=uCloL*gl*(.25+1.1*v.g)*(1.-dn*.75)*.85;if(uCloI>0.){float br=smoothstep(.40,.86,a.r*.50+b*.25+f*.25+.10*v.g)*(1.-.45*dl);vec3 wh=mix(mix(uCloD,uCloS,.80),uCloL*1.06,sat(.06+.95*br+.55*gl));c=mix(c,wh,uCloI*smoothstep(900.,160.,wz)*.86);}
          C+=c*al*T;D+=t*al*T;T*=1.-al;if(T<.015)break;}}
      t+=dt;if(t>tb)break;}
    A=1.-T;
  } else {
  float px=uRw*max(ta,1e-4)*.7,lod=max(0.,log2(max(px*vB.w*2.1*48.,1e-3))),t=ta+px*ign(gl_FragCoord.xy);const float AM=.024;float near=1e9,s=0.,k=0.;bool hit=false;
  // straight to the skin
  for(int i=0;i<44;i++){vec3 q=o0+d*t;s=base(q);if(s<AM){float e=skin(q,s,lod);if(e<px*.5+.0006){hit=true;break;}s=max(e*.75,.0018);}else s-=AM*.72;t+=max(s,px*.6);if(t>tb)break;}
  if(!hit)discard;
  // which way it faces, puff by puff
  float h=max(px,.0035);vec3 q=o0+d*t;vec2 e=vec2(1.,-1.);float s1=skin(q+e.xyy*h,base(q+e.xyy*h),lod),s2=skin(q+e.yyx*h,base(q+e.yyx*h),lod),s3=skin(q+e.yxy*h,base(q+e.yxy*h),lod),s4=skin(q+e.xxx*h,base(q+e.xxx*h),lod);vec3 n=normalize(e.xyy*s1+e.yyx*s2+e.yxy*s3+e.xxx*s4+1e-7);
  float far=smoothstep(.02,.6,ta),nl;{ // a painter turns the light a little to one side, so that every puff has a bright cheek and a blue one
    vec3 rt=normalize(cross(rd,vec3(0.,1.,0.))+vec3(1e-5));float kk=dot(rt,uSun);vec3 La=normalize(uSun*.60+rt*(kk+(1.-abs(kk))*.75)*.95+vec3(0.,.40,0.));
    // first the large form, then the puffs on it
    const float H=.085;vec3 N1=normalize(e.xyy*base(q+e.xyy*H)+e.yyx*base(q+e.yyx*H)+e.yxy*base(q+e.yxy*H)+e.xxx*base(q+e.xxx*H)+1e-6);const float H2=.020;vec3 N2=normalize(e.xyy*base(q+e.xyy*H2)+e.yyx*base(q+e.yyx*H2)+e.yxy*base(q+e.yxy*H2)+e.xxx*base(q+e.xxx*H2)+1e-6);nl=dot(N1,La)*.50+dot(N2,La)*.30+dot(n,La)*mix(.36,.24,far);}float st=mix(.0065,.0042,far),sg=mix(300.,900.,far);float in0=smoothstep(.0,-.03,skin(q,base(q),lod))*step(t,.004);st*=1.+3.*in0;
  // and softly in
  for(int i=0;i<9;i++){vec3 u=o0+d*t;vec4 v=vox(u);float x=skin(u,(v.r-.5)*24./128.,lod);float a=1.-exp(-sat(-x*130.+.55)*st*sg*(t+st>tb?sat((tb-t)/st):1.));
    float amb=v.b,sun=v.g*mix(.06,1.16,smoothstep(-.30,1.02,nl))*mix(.62,1.08,smoothstep(.18,.62,amb));
    vec3 sh=mix(uCloD,uCloS,smoothstep(.05,.85,amb*.8+.20*n.y+.15*nl+.10));vec3 c=mix(sh,uCloM,smoothstep(.06,.36,sun));c=mix(c,uCloL,smoothstep(.36,1.02,sun));c*=mix(vec3(.46,.60,.82),vec3(1.),smoothstep(.12,.88,amb+.20*nl));{float bk=smoothstep(.05,.85,dot(rd,uSun));c*=mix(vec3(1.),vec3(.56,.66,.80),bk*(1.-.7*v.g*(1.-A)));c+=uCloL*(.85*pow(sat(dot(rd,uSun)),5.)*(.10+v.g)*pow(1.-A,2.)*smoothstep(.75,.1,abs(dot(n,rd))));}
    C+=c*a*(1.-A);D+=t*a*(1.-A);A+=a*(1.-A);if(A>.985)break;t+=st*(1.+.35*float(i)*.3);if(t>tb)break;}
  }
  if(A<.003)discard;D=D/A*W;C/=A;
  // air between here and there: far clouds keep their weight but sink into the blue
  {float tau=airTau(uCam.y,rd.y,D)*uCloF;vec3 T=exp(-tau*vec3(.60,.86,1.10));C=C*T+airCol(vec3(rd.x,max(rd.y,.0),rd.z))*(1.-T);}
  A=smoothstep(0.,.92,A)*vA.w/vA.w;A*=smoothstep(0.,1.,vB.x>0.?1.:0.);o=vec4(min(C,vec3(12.))*A,A);oD=vec4(D*A,0.,0.,A); }`;
const SHAD = BODY + /* glsl */`in vec3 vP; void main(){ vec3 d=dirL(-uSun),o0=loc(vP)-d*3.;float ta,tb;if(!box(o0,d,ta,tb))discard;float s=0.,st=(tb-ta)/14.,t=ta+st*ign(gl_FragCoord.xy);for(int i=0;i<14;i++){s+=smoothstep(.004,-.012,base(o0+d*t));t+=st;}float a=1.-exp(-s*st*7.);o=vec4(vec3(1.-a*.52),1.); }`;
const MIXF = /* glsl */`uniform sampler2D tCl,tCd;uniform float uM;void main(){vec4 c=textureLod(tCl,vU,0.);if(uM>.5){if(c.a<.5)discard;o=vec4(0.,0.,0.,textureLod(tCd,vU,0.).r/max(c.a,1e-3));return;}if(c.a<=.002)discard;o=c;}`;
const ENVF = CIR + /* glsl */`uniform samplerCube tCube;uniform sampler2D tBg;void main(){float ph=(vU.x-.5)*2.*PI,el=pow(vU.y,1./.7)*PI*.5;vec3 d=vec3(cos(el)*cos(ph),sin(el),cos(el)*sin(ph));vec4 c=textureLod(tCube,vec3(-d.x,d.yz),0.);vec4 h=cirrus(d);o=vec4(mix(textureLod(tBg,vU,0.).rgb,h.rgb,h.a)*(1.-c.a)+c.rgb,1.);}`;

export class Clouds {
  constructor(r) { this.r = r; this.t = 0; const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1); b.translate(0, .5, 0); g.index = b.index; g.setAttribute('position', b.attributes.position); this.list = []; this.place(); const n = this.n = this.list.length; this.iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.iB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.iA); g.setAttribute('iB', this.iB); g.instanceCount = n;
    this.u = { tD: { value: null }, uNear: { value: .2 }, uFar: { value: 6e4 }, uRev: { value: 0 }, uFwd: { value: V(0, 0, 1) }, uCloA: { value: 0 }, uRw: { value: .001 }, uCloF: { value: .55 }, uCloI: { value: 0 }, uCloL: G.uCloL, uCloM: G.uCloM, uCloS: G.uCloS, uCloD: G.uCloD, uCloK: { value: new THREE.Vector4(.0035, 1, 1, 1) } };
    const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, glslVersion: THREE.GLSL3 };
    const head = 'layout(location=0) out vec4 o; uniform float uRw,uCloF;\n'; this.make = f => new THREE.ShaderMaterial({ ...add, uniforms: { ...G, ...this.u }, vertexShader: LIB + VERT, fragmentShader: f }); this.mat = this.make(LIB + head + FRAG);
    this.smat = new THREE.ShaderMaterial({ ...add, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor, uniforms: { ...G, ...this.u }, vertexShader: LIB + VERT, fragmentShader: LIB + 'layout(location=0) out vec4 o;\n' + SHAD });
    this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    this.mix = fs(MIXF, { tCl: { value: null }, tCd: { value: null }, uM: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true }); this.mixD = fs(MIXF, { ...this.mix.uniforms, uM: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor, transparent: true });
    // the shade they throw on the valley
    this.sh = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); G.uCloT.value = this.sh.texture; this.sc = new THREE.OrthographicCamera(-3800, 3800, 3800, -3800, 1, 22000); this.f = 0; }
  // the great ones stand still on the horizon; small ones cross the valley on the wind
  place() { const r = rng(4177), L = this.list, put = (id, a, d, y, s, sy = 1, near = 0) => L.push({ id, x: Math.cos(a) * d, z: Math.sin(a) * d, y, s, sy, f: L.length % 2, k: near ? 5.2 : lerp(3.4, 4.6, clamp(s / 9000, 0, 1)), near, d: 0, x0: 0 }), rr = (a, b) => a + (b - a) * r();
    // bearing a: x=cos, z=sin. The first view from the ledge looks along about 2.4
    put(0, 2.52, 19000, 760, 24500, 1.12); put(1, 1.86, 19000, 780, 11500, 1); put(1, 3.62, 17500, 800, 12500, 1.08); put(0, 4.75, 21000, 760, 22000, 1.08); put(0, .55, 18500, 800, 12500, 1.05); put(1, 5.75, 23000, 780, 13500, 1.1); put(0, 1.12, 26000, 760, 15000, 1);
    for (let i = 0; i < 11; i++) put(i % 3 === 2 ? 3 : 2, i * 2.39996 + .5, rr(12500, 20000), rr(760, 940), rr(3200, 5400), rr(.65, 1.0)); for (let i = 0; i < 30; i++) put(i % 2 ? 3 : 2, i / 30 * 6.283 + rr(-.08, .08), rr(25000, 40000), rr(700, 900), rr(5200, 9500), rr(.5, .95));
    for (let i = 0; i < 12; i++) put(3, i / 12 * 6.283 + rr(-.2, .2), rr(6500, 10500), rr(800, 1150), rr(1500, 2900), rr(.45, .8)); for (let i = 0; i < 9; i++) put(5, i * 2.39996 + 1.1, rr(11000, 19000), rr(2200, 7800), rr(1700, 3600), rr(.45, .8));
    for (let i = 0; i < 11; i++) { const id = [0, 2, 1, 3, 0, 1, 2][i % 7], a = i * 2.39996 + 1.9, d = 3700 * Math.sqrt((i + .5) / 11); put(id, a, d, rr(1250, 1560) + (i % 3 === 0 ? 520 : 0), id < 2 ? rr(1250, 2050) : rr(950, 1450), rr(.55, .82), 1); } for (let i = 0; i < 9; i++) { const a = i * 2.39996, d = 3600 * Math.sqrt((i + .5) / 9); put([4, 5, 2][i % 3], a, d, rr(1080, 1420), rr(420, 760), rr(.6, .95), 1); }
    // and some that lean on the mountains
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .4; L.push({ id: [2, 3, 4][i % 3], x: THRONE.x + Math.cos(a) * rr(360, 520), z: THRONE.z + Math.sin(a) * rr(360, 520), y: rr(1180, 1420), s: rr(420, 700), sy: rr(.55, .8), f: i % 2, k: 5.2, near: 0, vol: 1, d: 0 }); } for (let i = 0; i < 5; i++) L.push({ id: 3, x: CITY.x - 300 - i * 70, z: CITY.z - 700 + i * 360, y: rr(980, 1100), s: rr(420, 640), sy: rr(.4, .6), f: i % 2, k: 5.2, near: 0, vol: 1, d: 0 }); }
  update(dt, cam) { this.t += dt; const L = this.list, W = 4700, cr = Math.hypot(cam.x, cam.z), fk = Math.max(0, 1 - 3600 / (cr + 1e-3)), ox = cam.x * fk, oz = cam.z * fk, up = ss(3200, 4000, cam.y), lift = up > .5 ? 4150 : 0, big = Math.abs(1 - 2 * up) * (1 - ss(8200, 10500, cam.y)); this.ox = Math.round(ox / 59.4) * 59.4; this.oz = Math.round(oz / 59.4) * 59.4; for (const c of L) { if (c.near) { const w = W * 2, px = ((c.x + this.t * 13 - ox + W) % w + w) % w - W, pz = ((c.z + this.t * 7.3 - oz + W) % w + w) % w - W; c.px = px + ox; c.pz = pz + oz; c.ps = c.s * ss(W, W - 900, Math.abs(px)) * ss(W, W - 900, Math.abs(pz)) * big; c.py = c.y + lift; } else { c.px = c.vol ? c.x : c.x + ox; c.pz = c.vol ? c.z : c.z + oz; c.ps = c.s; c.py = c.y; } c.d = (c.px - cam.x) ** 2 + (c.py + c.s * c.sy * .4 - cam.y) ** 2 + (c.pz - cam.z) ** 2 - (c.s * .3) ** 2; }
    this.o ||= L.slice(); this.o.sort((a, b) => b.d - a.d); this.fill(this.o); }
  fill(o) { let n = 0; for (const c of o) { if (c.ps < 2) continue; this.iA.array.set([c.px, c.py ?? c.y, c.pz, c.ps], n * 4); this.iB.array.set([c.sy, c.id, c.f + (c.near || c.vol ? 2 : 0), c.k], n * 4); n++; } this.mesh.geometry.instanceCount = n; this.iA.needsUpdate = this.iB.needsUpdate = true; }
  depth(p) { let b = 1e9; const S = Clouds.sd; if (!S) return b; for (const c of this.list) { if (!(c.near || c.vol) || !(c.ps > 2)) continue; let x = p.x - c.px, z = p.z - c.pz; const y = p.y - (c.py ?? c.y); if (Math.abs(x) > c.ps * .75 || Math.abs(z) > c.ps * .75 || y < 0 || y > c.ps * c.sy) continue; if (c.f) { const k = 2 * (x * MMx + z * MMz); x -= k * MMx; z -= k * MMz; } const u = x / c.ps + .5, v = y / c.ps / c.sy, w = z / c.ps / .75 + .5; if (u < 0 || u >= 1 || v < 0 || v >= 1 || w < 0 || w >= 1) continue; const i = ((c.id * 48 + (w * 48 | 0)) * 64 + (v * 64 | 0)) * 64 + (u * 64 | 0), d = ((S[i] / 255 - .5) * .1875 + .012) * c.ps; if (d < b) b = d; } return b; }
  shade() { const r = this.r, c = this.sc, s = G.uSun.value; const ox = this.ox || 0, oz = this.oz || 0; c.position.copy(s).multiplyScalar(9000).add(V(ox, 400, oz)); c.up.set(0, 0, 1); c.lookAt(ox, 400, oz); c.updateMatrixWorld(); c.updateProjectionMatrix(); G.uCloM4.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const keep = this.o; this.fill(keep.filter(q => q.near)); this.mesh.material = this.smat; const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setRenderTarget(this.sh); r.setClearColor(0xffffff, 1); r.clear(); r.render(this.scene, c); r.setClearColor(cc, ca); r.setRenderTarget(null); this.mesh.material = this.mat; this.fill(keep); }
  // the same clouds as the water sees them
  env(bg, W = 2048) { const r = this.r, cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }), at = V(0, 620, 0), cam = new THREE.CubeCamera(1, 6e4, cube), u = this.u, keep = G.uCam.value.clone(); this.update(0, at); G.uCam.value.copy(at); u.uCloA.value = 1; u.uRw.value = 2 / 1024; const m1 = this.mat; const env = this.make(m1.fragmentShader.replace('layout(location=1) out vec4 oD;', 'vec4 oD;')); this.mesh.material = env; cam.position.copy(at); cam.updateMatrixWorld(); const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setClearColor(0, 0); const ac = r.autoClear; r.autoClear = true; cam.update(r, this.scene); r.autoClear = ac; r.setClearColor(cc, ca); this.mesh.material = m1; u.uCloA.value = 0; G.uCam.value.copy(keep);
    const rt = new THREE.WebGLRenderTarget(W, W / 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.wrapS = THREE.RepeatWrapping; const m = fs(ENVF, { tCube: { value: cube.texture }, tBg: { value: bg } }); pass(r, m, rt); r.setRenderTarget(null); m.dispose(); env.dispose(); this.cube = cube; G.uSky.value = rt.texture; }
  resize(w, h) { for (const t of [this.rt]) t?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, count: 2 }); this.u.uCloK.value.z = w; this.u.uCloK.value.w = h; this.mix.uniforms.tCl.value = this.rt.textures[0]; this.mix.uniforms.tCd.value = this.rt.textures[1]; }
  // over the finished picture in target b, which keeps in its alpha how far away each point is
  render(p, cam) { const r = this.r, u = this.u; this.under = p.u.uUnder.value > .5; if (this.under) return; if (this.f++ % 6 === 0) this.shade(); u.tD.value = p.u.tD.value; u.uNear.value = cam.near; u.uFar.value = cam.far; u.uRev.value = p.u.uRev.value; u.uFwd.value.copy(p.u.uFwd.value); u.uRw.value = p.u.uRes.value.x * p.h / this.rt.height; const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam); r.setClearColor(cc, ca); const ac = r.autoClear; r.autoClear = false; pass(r, this.mix, p.b); pass(r, this.mixD, p.b); r.autoClear = ac; }
}
