// The round world. Past the mountains the sea goes on, with countries in it, and comes home on the other side: go far
// enough any way and you are back where you began. The ground is made on the graphics card from the table of countries
// below, once coarse for the whole round, and again, fine, in a window that travels with you.
import * as THREE from 'three';
import { G, N, SEA, V, clamp, ss, rng } from './core.js';
import { fs, pass } from './pipeline.js';
import { ext, H, landW, forestAt, KILN } from './world.js';

export const TW = 24576, WD = 7680, SN = 384, MW = 1024;
const ISL = 1024;
export const near = v => v - TW * Math.round(v / TW);
// what kinds there are, and how thickly wooded
export const KINDS = ['wood', 'meadow', 'alps', 'wall', 'dunes', 'ember', 'autumn', 'karst', 'crater', 'steps'];
const NC = 24;
// the table: placed by chance, but the same chance every time
export const COUNTRIES = (() => { const L = [], r = rng(90210), order = [7, 1, 3, 0, 8, 2, 9, 6, 4, 0, 7, 5, 2, 1, 3, 8, 6, 9, 0, 7, 4, 2, 1, 5], RAD = [2150, 1950, 2400, 2250, 1850, 1900, 2000, 2150, 1950, 1700];
  // the first ones stand where the valley looks
  const first = [[5900, -2500], [-1500, 6200], [-6300, 1200], [4300, 5400]];
  for (let i = 0; i < NC; i++) { const k = order[i]; let best = null, bs = -1e9; for (let t = 0; t < 400; t++) { const R0 = RAD[k] * (.86 + .3 * r()), a = first[i] && !t ? first[i] : [(r() - .5) * TW, (r() - .5) * TW]; const d0 = Math.hypot(a[0], a[1]) - 3750 - R0 * 1.02; if (d0 < 0 && !(first[i] && !t)) continue; let m = 1e9; for (const q of L) { const d = Math.hypot(near(q.x - a[0]), near(q.z - a[1])) - (q.R + R0) * 1.0; m = Math.min(m, d - (q.k === k ? 2600 : 0)); } const s = first[i] && !t ? 1e9 : -Math.abs(Math.min(m, 900) - 260) + (m < 0 ? m * 6 : 0); if (s > bs) { bs = s; best = { x: a[0], z: a[1], R: R0, k, a: r() * 6.283, s: r() * 90 + 3, i }; } if (bs > 1e8) break; } L.push(best); }
  return L; })();
export const NAMES = [['The Standing Crowd', 'they all stopped walking at once'], ['Long Grass Sound', 'wind, with nothing in its way'], ['The End of Ladders', 'somebody cut the world here'], ['The Patient Wood', 'it was old before the sea stood up'], ['The Held Breath', 'a ring of stone with the sea inside'], ['Winter’s Attic', 'where the snow is kept'], ['The Nine Hundred Stairs', 'built for somebody, and not for you'], ['Rustling Country', 'it is always about to be evening'], ['The Sleeping Herd', 'the dunes move when nobody looks'], ['Under-the-Boughs', 'light comes here by appointment'], ['The Choir of Stone', 'stand still, and it hums'], ['Kiln Country', 'the ground is still being made'], ['The Broken Comb', 'every tooth a mountain'], ['Halfway Home', 'whichever way you came'], ['The Other Side of the Page', 'a wall, and then the sky'], ['The Eye That Fills', 'it looks up, always'], ['The Last Week of October', 'and it has been for years'], ['The Listening Terraces', 'step after step after step'], ['Where Paths Lie Down', 'and go to sleep in the moss'], ['The Drowned Chess Set', 'nobody won'], ['Salt and Bells', 'a sea that dried, and one that did not'], ['The White Argument', 'two ranges that never agreed'], ['Honey Without Bees', 'yellow as far as it goes'], ['The Long Fuse', 'listen to it burn']];
export const countryAt = (x, z) => { let b = null, m = 1; for (const c of COUNTRIES) { const d = Math.hypot(near(x - c.x), near(z - c.z)) / c.R; if (d < m) { m = d; b = c; } } return b; };

// the mountains of fire: one behind the valley, one in the middle of each burning country. x, z, the lake, the radius of the cup
const KR = .56, KH = 3350, KL = 2010;
export const KILNS = [KILN, ...COUNTRIES.filter(c => c.k === 5).map(c => ({ x: c.x, z: c.z, y: SEA + KL, r: c.R * KR / 6, h: SEA + 2420 }))];
KILNS.forEach((k, i) => G.uKiln.value[i]?.set(k.x, k.z, k.y, k.r));
const NOI = /* glsl */`
#define KR ${KR.toFixed(3)}
#define KH ${KH.toFixed(1)}
#define KL ${KL.toFixed(1)}
#define TW ${TW.toFixed(1)}
#define NC ${NC}
uniform vec4 uCa[NC]; uniform vec4 uCb[NC];
uint hs(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;return v.x^(v.x>>16u);}
float hf(ivec2 i){return float(hs(uvec2(i+ivec2(70000)))>>8u)/16777216.;}
vec2 hg(ivec2 i){float a=hf(i)*6.2831853;return vec2(cos(a),sin(a));}
float g2(vec2 p){vec2 f0=floor(p),f=p-f0;ivec2 i=ivec2(f0);vec2 u=f*f*f*(f*(f*6.-15.)+10.);return 1.45*mix(mix(dot(hg(i),f),dot(hg(i+ivec2(1,0)),f-vec2(1.,0.)),u.x),mix(dot(hg(i+ivec2(0,1)),f-vec2(0.,1.)),dot(hg(i+ivec2(1,1)),f-vec2(1.)),u.x),u.y);}
const mat2 M2=mat2(.8,.6,-.6,.8);
float fb(vec2 p,int o){float s=0.,a=.55;for(int i=0;i<o;i++){s+=g2(p)*a;a*=.48;p=M2*p*2.03+3.7;}return s;}
float rdg(vec2 p,int o){float s=0.,a=.55,w=1.;for(int i=0;i<o;i++){float n=1.-abs(g2(p));n*=n*w;w=clamp(n*1.9,0.,1.);s+=n*a;a*=.5;p=M2*p*2.07+5.1;}return s;}
float s5(float a,float b,float x){return smoothstep(a,b,x);}
// how far inside the coast: over zero is land; w: the place, pulled about
float inl(vec2 q,float R,float s,out vec2 w){w=q+R*.30*vec2(fb(q/(R*.72)+s,3),fb(q/(R*.72)+s+17.3,3));float c=cos(s*7.),n=sin(s*7.);vec2 v=vec2(w.x*c-w.y*n,w.x*n+w.y*c);v.x*=.80+.10*sin(s*3.);v.y*=1.14;return 1.-length(v)/R+.34*fb(q/(R*.40)+s*3.1,4)+.05*fb(q/(R*.07)+s,3);}
float terr(float y,float st,float k){float f=y/st,i=floor(f);return mix(y,(i+smoothstep(.62,.98,f-i))*st,k);}
// height above the sea of one country, at q from its middle
float land1(int K,vec2 q,float R,vec4 cb,out float e){float s=cb.y;vec2 w;e=inl(q,R,s,w);if(e<-.42)return -1090.;float u=clamp(e/.85,0.,1.),y,sl=.012,cc=s5(-.12,.16,fb(q/(R*.33)+s+9.,3));vec2 n=vec2(cos(cb.x),sin(cb.x));
  if(K==0){y=30.+640.*s5(.0,.75,u)*(.62+.8*fb(q/1080.+s,6));float v=abs(fb(q/1300.+s+5.,3));y-=330.*exp(-sq(v/.045))*s5(.08,.35,u);y=max(y,7.+12.*u);sl=mix(.16,.012,cc);}
  else if(K==1){y=22.+360.*u*(.55+.75*fb(q/980.+s,4))+15.*fb(q/210.+s,3);y=max(y,8.);sl=mix(.20,.014,cc*cc);}
  else if(K==2){float r=rdg(q/1560.+s,8);y=36.+pow(u,1.05)*(320.+3300.*r*r*(.6+.8*s5(-.3,.4,fb(q/1900.+s,2))));sl=mix(.14,.012,cc);}
  else if(K==3){float a=dot(q,n)+70.*fb(q/420.+s,3)+R*.12,tt=dot(q,vec2(-n.y,n.x)),fl=52.*fb(vec2(tt/210.,s),3)+26.*abs(g2(vec2(tt/88.,a/300.)))+5.*abs(g2(vec2(tt/29.,a/120.)));float hi=s5(-600.,34.,a+fl);{float t7=hi*8.;hi=mix(hi,(floor(t7)+s5(.42,.96,fract(t7)))/8.,.85);}y=mix(26.+380.*exp(min(a,0.)/420.)*(1.+.3*fb(q/290.,3)),2560.+560.*fb(q/820.+s,4)+190.*u,hi);sl=mix(mix(.05,.012,cc),.17,hi);}
  else if(K==4){float a=dot(q,n)+95.*fb(q/560.+s,3),f=fract(a/430.),d=f<.76?s5(0.,1.,f/.76):1.-s5(0.,1.,(f-.76)/.24);float f2=fract((a+40.*g2(q/90.))/61.),d2=f2<.7?f2/.7:(1.-f2)/.3;y=9.+110.*u+(185.*d*(.5+.7*s5(-.4,.5,fb(q/1100.+s,2)))+5.*d2*d)*s5(.03,.3,u);sl=.22;}
  else if(K==5){vec2 g=q/38.,b=vec2(0.);float m=9.;ivec2 bi;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=floor(g)+vec2(float(i),float(j));vec2 o=c+.5+(vec2(hf(ivec2(c)),hf(ivec2(c)+ivec2(311,17)))-.5)*.72-g;float d=dot(o,o);if(d<m){m=d;b=(g+o)*38.;bi=ivec2(c);}}
    vec2 w2;float e2=inl(b,R,s,w2),u2=clamp(e2/.85,0.,1.);y=24.+u2*(170.+430.*rdg(b/900.+s,4))+34.*hf(bi)+46.*pow(hf(bi+ivec2(5,91)),6.);y=floor(y/8.)*8.;float lv=abs(fb(q/520.+s,3));y=mix(y,12.+20.*u,1.-s5(.03,.075,lv));sl=.012;
    // the mountain in the middle of it: ribs, a rim gone at one side, and fire in the cup
    float Rk=R*KR,l=length(q),rc=Rk/6.;if(l<Rk*1.05){vec2 dq=q/max(l,1.);float rb=abs(g2(dq*5.3+s))*.62+abs(g2(dq*13.+s+l/900.))*.30+.10*abs(g2(dq*31.+l/210.)),u=1.-l/Rk,c=20.+KH*pow(max(u,0.),1.8)*(1.-.16*rb*s5(.0,.25,u)*s5(1.,.75,u))-190.*rb*s5(.0,.2,u)*s5(.86,.6,u)+14.*fb(q/120.,4);c+=70.*fb(dq*2.3+s,3)*s5(1.6,1.,l/rc);float lk=KL;if(l<rc*1.12)c=min(c,mix(lk-9.,lk+KH*.10,s5(.66,1.12,l/rc+.05*rb))+20.*fb(q/60.,3)*s5(.7,.8,l/rc));y=max(y*s5(Rk*.55,Rk*.95,l),c);e=max(e,.3);}}
  else if(K==6){y=30.+780.*s5(0.,.9,u)*(.62+.85*fb(q/940.+s,5));y=max(terr(y,71.,.86),6.);sl=mix(.12,.012,cc);}
  else if(K==7){float b=e>0.?11.+26.*fb(q/200.+s,3):-16.-1070.*s5(-.12,-.42,e);y=b;vec2 g=q/540.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 c=ivec2(floor(g))+ivec2(i,j);float h1=hf(c+ivec2(int(s)*7,3)),h2=hf(c+ivec2(9,int(s)*5+40)),h3=hf(c+ivec2(77,int(s)));if(h3<.16)continue;vec2 o=(vec2(c)+.5+(vec2(h1,h2)-.5)*.66)*540.;vec2 w3;float e3=inl(o,R*1.12,s,w3);if(e3<.02)continue;float r1=mix(72.,205.,h3*h3)*(.75+.5*s5(0.,.5,e3)),H1=(330.+1750.*h1*h2+520.*h1)*(.6+.6*s5(0.,.4,e3));vec2 dv=q-o;float d=length(dv)+r1*.24*fb(dv/(r1*.8)+h1*50.,4)+5.*abs(g2(vec2(atan(dv.y,dv.x)*5.,h1*9.)));y=max(y,mix(b,H1*(1.-.20*sq(d/r1))+9.*fb(q/34.,3),s5(r1*1.40,r1*.82,d)));}sl=.03;e=max(e,s5(12.,40.,y)*.3);}
  else if(K==8){float l=length(w)/R,an=atan(q.y,q.x)-cb.x;an-=6.2831853*round(an/6.2831853);float gap=exp(-sq(an/.13));y=-70.+(1980.*exp(-sq((l-.62)/.115))*(.72+.65*fb(q/760.+s,6))+110.*s5(.50,.60,l))*(1.-gap)+190.*s5(.72,.80,l)*(1.-gap)*(1.-s5(.8,1.05,l));y=max(y,-90.+1700.*exp(-sq(l/.058))*(1.+.5*fb(q/90.,4)));sl=.012;}
  else {y=26.+900.*pow(u,1.12)*(.86+.30*fb(q/1100.+s,3));y=terr(y,86.,.97);sl=.010;}
  y+=(3.2*fb(q/58.,3)+.8*g2(q/13.))*(K==4||K==9?.25:1.);
  if(e<0.)return -14.-1076.*s5(0.,-.36,e);float bch=e*R*.17;float t9=s5(0.,sl,e);if(K==3){float q9=(t9+.02*fb(q/150.,2))*9.;t9=mix(t9,(floor(q9)+s5(.40,.96,fract(q9)))/9.,.85*s5(.02,.12,t9)*s5(1.,.95,t9));}return mix(min(y,1.5+bch),y,t9);}
float outH(vec2 p,out int kd,out float em){p-=TW*round(p/TW);em=-9.;kd=-1;float sb=-1090.+60.*(sin(p.x*6.2831853*5./TW)*sin(p.y*6.2831853*7./TW)+1.),h=sb;
  for(int i=0;i<NC;i++){vec2 q=p-uCa[i].xy;q-=TW*round(q/TW);float R=uCa[i].z;if(dot(q,q)>sq(R*1.75))continue;float e,y=land1(int(uCa[i].w+.5),q,R,uCb[i],e);if(e>em){em=e;kd=i;}h=max(h,y);}
  // loose islands in between
  if(em<-.05){vec2 g=p/${ISL.toFixed(1)};for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 c=ivec2(floor(g))+ivec2(i,j),cw=ivec2(mod(vec2(c),${(TW / ISL).toFixed(1)}));float h1=hf(cw+ivec2(5,900)),h2=hf(cw+ivec2(901,3)),h3=hf(cw+ivec2(44,1400));if(h3<.42)continue;vec2 d=p-(vec2(c)+.5+(vec2(h1,h2)-.5)*.7)*${ISL.toFixed(1)};float r1=mix(80.,440.,h1*h2*1.4),l=length(d)+r1*.40*fb(d/(r1*.9)+h1*70.,4);if(l>r1*2.6)continue;float H1=mix(60.,760.,h2*h2)*(h3>.86?1.9:1.),pf=s5(r1*1.10,r1*(h3>.7?.93:.45),l),y=-1090.+1076.*s5(r1*2.5,r1*1.05,l)+pf*(14.+H1*(.62+.5*fb(d/(r1*.7)+h2*30.,4))*(1.-.3*sq(l/r1)));if(y>h)h=y;if(y>1.&&em<.01){em=.01;kd=-2;}}}
  return mix(-330.,SEA+h,smoothstep(3690.,4000.,length(p)));}
`;
const HP = NOI + 'void main(){vec2 p=uDo.xy+(floor(gl_FragCoord.xy)/2048.-.5)*uDo.z;int k;float e;o=vec4(outH(p,k,e),0.,0.,1.);}';
const PK = 'uniform highp sampler2D tH;void main(){ivec2 i=ivec2(gl_FragCoord.xy);i.x*=4;o=vec4(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,texelFetch(tH,i+ivec2(2,0),0).r,texelFetch(tH,i+ivec2(3,0),0).r);}';
const NP = /* glsl */`uniform highp sampler2D tH;float hh(ivec2 i){return texelFetch(tH,uOut>1.5?i&2047:clamp(i,ivec2(0),ivec2(2047)),0).r;}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float h=hh(i);vec3 n=normalize(vec3(hh(i-ivec2(1,0))-hh(i+ivec2(1,0)),2.*uDo.z/2048.,hh(i-ivec2(0,1))-hh(i+ivec2(0,1))));float a=0.,b=0.;float k=uOut>1.5?.32:1.;
  for(int j=0;j<8;j++){float q=float(j)*.7854;vec2 d=vec2(cos(q),sin(q));a+=hh(i+ivec2(round(d*2.6*k)));b+=hh(i+ivec2(round(d*(j%2==0?9.:15.)*k)));}a=(a+h)/9.;b/=8.;
  o=vec4(n.xz*.5+.5,clamp(1.-max(0.,a-h)*.035-max(0.,b-h)*.0042,.22,1.),clamp(.5+(h-a)*.04,0.,1.));}`;
const MP = NOI + /* glsl */`uniform highp sampler2D tH;uniform sampler2D tN;void main(){vec2 u=gl_FragCoord.xy/${MW}.;vec2 p=uDo.xy+(u-.5)*uDo.z;float h=texelFetch(tH,ivec2(gl_FragCoord.xy*2.),0).r,y=h-SEA;if(y<1.){o=vec4(0.);return;}vec2 nx=textureLod(tN,u,0.).xy*2.-1.;float ny=sqrt(max(0.,1.-dot(nx,nx)));int k;float e;outH(p,k,e);if(k==-1){o=vec4(0.);return;}int K=k<0?7:int(uCa[k].w+.5);
  const float D[10]=float[10](1.,.10,.62,.16,0.,0.,.34,.95,.62,.16);float f=smoothstep(-.10,.16,fb(p/230.+3.,4)+(K==0?.30:K==7?.4:.06))*smoothstep(.60,.80,ny)*smoothstep(2.,8.,y)*smoothstep(1750.,1350.,h)*D[K];
  float em=K==5?1.:0.,wh=K==4?1.:0.,au=K==6?1.:K==3?.85*smoothstep(900.,300.,y):0.;wh=max(wh,(K==7||K==8||K==1)?.9*smoothstep(7.,2.,y+3.*g2(p/40.)):0.);o=vec4(f,wh,em,au);}`;

class Layer { constructor(o, dom, out) { this.o = o; this.dom = dom; this.cell = dom / N; this.cx = this.cz = 0; const mk = (w, h, f, t, x) => new THREE.WebGLRenderTarget(w, h, { format: f, type: t, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, ...x }), rep = out === 2 ? { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping } : {}, lin = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, ...rep };
    this.h = mk(N, N, THREE.RedFormat, THREE.FloatType); this.n = mk(N, N, THREE.RGBAFormat, THREE.UnsignedByteType, { ...lin, anisotropy: o.an }); this.m = mk(MW, MW, THREE.RGBAFormat, THREE.UnsignedByteType, lin); this.HM = new Float32Array(N * N); this.mask = new Uint8Array(MW * MW * 4); this.out = out; this.ready = false;
    this.do = new THREE.Vector4(0, 0, dom, dom / N); }
  // drawn in strips, so that no single frame pays for all of it
  *make(cx, cz, strips) { const { o } = this, r = o.r, g = o.u; this.ready = false; this.cx = cx; this.cz = cz; this.do.set(cx, cz, this.dom, this.cell); const run = (m, rt, k, tH, tN) => { g.uDo.value = this.do; g.uOut.value = this.out; g.tH.value = tH?.texture || null; g.tN.value = tN?.texture || null; const y0 = Math.floor(rt.height * k / strips), y1 = Math.floor(rt.height * (k + 1) / strips), ac = r.autoClear; r.autoClear = false; rt.scissorTest = true; rt.scissor.set(0, y0, rt.width, y1 - y0); pass(r, m, rt); r.setRenderTarget(null); rt.scissorTest = false; r.autoClear = ac; };
    for (let k = 0; k < strips; k++) { run(o.mh, this.h, k); yield; } for (let k = 0; k < strips; k++) { this.n.texture.generateMipmaps = k === strips - 1; run(o.mn, this.n, k, this.h); if (k % 2) yield; } yield; const s2 = Math.max(1, strips >> 1); for (let k = 0; k < strips; k++) { if (k === strips - 1) this.m.texture.generateMipmaps = true; else this.m.texture.generateMipmaps = false; run(o.mm, this.m, k, this.h, this.n); if (k % 2) yield; }
    { const st = strips; strips = 1; run(o.mp, o.pk, 0, this.h); strips = st; } let done = 0, bad = null; const Q = 8; for (let k = 0; k < Q; k++) { const y0 = N * k / Q, h = N / Q; r.readRenderTargetPixelsAsync(o.pk, 0, y0, N / 4, h, this.HM.subarray(y0 * N, (y0 + h) * N)).then(() => done++, e => { bad = e; }); if (strips > 8) yield 'wait'; } r.readRenderTargetPixelsAsync(this.m, 0, 0, MW, MW, this.mask).then(() => done++, e => { bad = e; }); while (done < 9) { if (bad) throw bad; yield 'wait'; } this.ready = true; } }
const run2 = (rt, f) => { f(); };

export class Outer { constructor(r, an) { this.r = r; this.an = an; const u = this.u = { uDo: { value: null }, uOut: { value: 0 }, tH: { value: null }, tN: { value: null }, uCa: { value: COUNTRIES.map(c => new THREE.Vector4(c.x, c.z, c.R, c.k)) }, uCb: { value: COUNTRIES.map(c => new THREE.Vector4(c.a, c.s, 0, 0)) } }; this.mh = fs(HP, u); this.mn = fs(NP, u); this.mm = fs(MP, u); this.mp = fs(PK, u); this.pk = new THREE.WebGLRenderTarget(N / 4, N, { format: THREE.RGBAFormat, type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.C = new Layer(this, TW, 2); this.A = [new Layer(this, WD, 1), new Layer(this, WD, 1)]; this.W = null; this.job = null; this.on = false; }
  async boot(tick, T) { if (T?.coarse) { const L = this.C, get = async (n, A) => new A(await (await fetch(T.coarse + n)).arrayBuffer()); L.HM = await get('h', Float32Array); L.mask = await get('m', Uint8Array); const tx = (d, w, f, t, k) => { const q = new THREE.DataTexture(d, w, w, f, t); q.wrapS = q.wrapT = THREE.RepeatWrapping; if (k) { q.minFilter = THREE.LinearMipmapLinearFilter; q.magFilter = THREE.LinearFilter; q.generateMipmaps = true; } q.needsUpdate = true; return { texture: q }; }; L.h = tx(L.HM, N, THREE.RedFormat, THREE.FloatType); L.n = tx(await get('n', Uint8Array), N, THREE.RGBAFormat, THREE.UnsignedByteType, 1); L.m = tx(L.mask, MW, THREE.RGBAFormat, THREE.UnsignedByteType, 1); ext.C = L; G.uHC.value = L.h.texture; return; }
    const g = this.C.make(0, 0, 8); for (let s = g.next(); !s.done; s = g.next()) await tick(); ext.C = this.C; G.uHC.value = this.C.h.texture; }
  // the window goes where you go, a little ahead when you are fast
  follow(p, v, now) { const W = this.W; if (this.job) { const t0 = performance.now(); do { const s = this.job.next(); if (s.done) { this.job = null; return true; } if (s.value === 'wait') break; } while (now || performance.now() - t0 < 1.5); return false; }
    if (Math.hypot(p.x, p.z) < 1100) return false; if (W && Math.max(Math.abs(near(p.x - W.cx)), Math.abs(near(p.z - W.cz))) < 1350) return false; const sn = (a, b) => Math.round((a + clamp(b * 1.1, -1500, 1500)) / SN) * SN, L = this.A[W === this.A[0] ? 1 : 0]; this.job = this.open(L, sn(p.x, v?.x || 0), sn(p.z, v?.z || 0)); return false; }
  *open(L, x, z) { yield* L.make(x, z, 40); this.next = L; if (this.plant) yield* this.plant(L); if (this.quad0) { const g = this.quad0(L); for (let s = g.next(); !s.done; s = g.next()) yield; } this.W = L; ext.W = L; this.fresh = true; }
}

export function chart(cv, C, seen, P, yaw) { const S = 768, g = cv.getContext('2d'); if (cv.width !== S) { cv.width = cv.height = S; } const I = g.createImageData(S, S), D = I.data, M = C.mask, own = new Int8Array(S * S / 16); const q = S / 4; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const c = countryAt(((i + .5) / q - .5) * TW, ((j + .5) / q - .5) * TW); own[j * q + i] = c ? c.i : -1; }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4, u = i * N / S | 0, v = j * N / S | 0, h = C.HM[v * N + u], X = i / S * TW - TW / 2, Z = j / S * TW - TW / 2, home = Math.hypot(X, Z); let r = 9, a = 74, b = 104; const c = own[(j >> 2) * q + (i >> 2)], ok = c >= 0 && seen.has('c' + c); if (home < 3640) { const y = H(X, Z), dx = H(X + 24, Z) - y, l = clamp(1 - dx * .012, .5, 1.35), L = landW(X, Z); if (home > 1800 ? y < SEA : y < 24) { r = home < 1800 ? 44 : 24; a = home < 1800 ? 186 : 132; b = home < 1800 ? 190 : 170; } else { const s = clamp((y - 900) / 900, 0, 1); r = 104 + 130 * s; a = 172 + 64 * s; b = 84 + 156 * s; const mx = (R, G2, B, k) => { r += (R - r) * k; a += (G2 - a) * k; b += (B - b) * k; }; mx(50, 124, 58, forestAt(X, Z) * .8); mx(84, 58, 60, L[0]); mx(238, 228, 196, L[1]); mx(212, 116, 52, L[2]); r *= l; a *= l; b *= l; } } else if (h > SEA) { if (!ok) { r = 30; a = 96; b = 122; } else { const m = ((v >> 1) * MW + (u >> 1)) * 4, f = M[m] / 255, w = M[m + 1] / 255, e = M[m + 2] / 255, t = M[m + 3] / 255, hx = C.HM[v * N + (u + 3 & N - 1)] - h, l = clamp(1 - hx * .008, .5, 1.35), s = clamp((h - SEA) / 1500, 0, 1); r = 124 + 110 * s; a = 176 + 60 * s; b = 92 + 150 * s; const mx = (R, G2, B, k) => { r += (R - r) * k; a += (G2 - a) * k; b += (B - b) * k; }; mx(44, 112, 58, f * .9); mx(238, 228, 196, w); mx(84, 58, 60, e); mx(212, 116, 52, t); r *= l; a *= l; b *= l; } } else { const k = clamp((h + 330) / 1090, 0, 1) ** 3; r += 20 * k; a += 74 * k; b += 62 * k; } D[o] = r; D[o + 1] = a; D[o + 2] = b; D[o + 3] = 255; }
  g.putImageData(I, 0, 0); const at = (x, z) => [(near(x) / TW + .5) * S, (near(z) / TW + .5) * S]; g.textAlign = 'center'; g.font = '600 15px Georgia, serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,34,52,.75)'; g.fillStyle = '#fff'; const tx = (s, x, y) => { x = clamp(x, 76, S - 76); y = clamp(y, 18, S - 10); g.strokeText(s, x, y); g.fillText(s, x, y); }; tx('The Vale', S / 2, S / 2 + 6); for (const c of COUNTRIES) if (seen.has('c' + c.i)) tx(NAMES[c.i][0], ...at(c.x, c.z));
  const [x, y] = at(P.x, P.z); g.save(); g.translate(x, y); g.rotate(Math.PI - yaw); g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fillStyle = '#ff5a36'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.fill(); g.restore(); }
