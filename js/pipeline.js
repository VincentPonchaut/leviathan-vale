// Sky bake, shadow cascades, water + air composite, bloom, final grade.
import * as THREE from 'three';
import { G, HS, LIB, V, R, SEA, clamp } from './core.js';
import { createSpectrum } from './sierra.js';
import { HEROFIN } from './hero.js';
import { VIEW, farther } from './cull.js';

const FSV = 'out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsScene = new THREE.Scene(), fsMesh = new THREE.Mesh(tri); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
export function pass(r, mat, target) { fsMesh.material = mat; r.setRenderTarget(target); r.render(fsScene, fsCam); }
export const fs = (frag, uniforms = {}, x = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...G, ...uniforms }, vertexShader: FSV, fragmentShader: LIB + 'layout(location=0) out vec4 o; in vec2 vU;\n' + frag, depthTest: false, depthWrite: false, ...x });

// ---- high thin cloud, combed by the wind: long hairs, a fan sweeping out of the great tower, a field of ripples
export const CIR = /* glsl */`float hair(vec2 u,float lod){return textureLod(uNoise,u,lod).r*.5+textureLod(uNoise,u*vec2(2.3,2.9)+.37,lod).b*.3+textureLod(uNoise,u*vec2(5.1,7.3)+.11,lod).r*.2;}
vec4 cirrus(vec3 d){float y=d.y;if(y<.012)return vec4(0.);vec2 q=d.xz/(y+.12);float t=uTime*.0009;vec2 w=vec2(textureLod(uNoise,q*.035+.3,1.).r,textureLod(uNoise,q*.031+.71,1.).b)-.5;float ls=smoothstep(.02,.16,y);
  // combed hair, thick at one end and thinning out along the wind
  vec2 u=rot(.62)*q+w*vec2(1.2,.9);u.x-=t*4.;float h1=hair(u*vec2(.022,.36),0.);float patch1=smoothstep(.44,.70,textureLod(uNoise,rot(.62)*q*vec2(.016,.050)+.13,1.).r*.75+textureLod(uNoise,q*.05+.4,1.).b*.25);float s1=smoothstep(.40,.74,h1)*patch1;
  // a fan sweeping out of the great tower
  vec2 f=q-vec2(-2.35,1.95);float r=length(f),an=atan(f.y,f.x)+.10*r+w.y*.35;float h2=hair(vec2(an*.75,r*.030-t),0.);float s2=smoothstep(.40,.72,h2)*smoothstep(.10,.9,r)*smoothstep(5.2,1.0,r)*smoothstep(-.1,.8,cos(an-2.75));
  // ripples, like sand under water
  vec2 c=rot(-.35)*q+w*.8;float m=smoothstep(.56,.80,textureLod(uNoise,q*.045+.57,1.).b),c1=textureLod(uNoise,c*vec2(1.15,3.4)+t,0.).b,c2=textureLod(uNoise,c*vec2(3.3,7.9),0.).r;float s3=smoothstep(.44,.74,c1*.6+c2*.42)*m*.26;
  float al=sat(1.-(1.-s1*.72)*(1.-s2*.80)*(1.-s3))*ls;return vec4(mix(vec3(1.00,1.36,1.90),vec3(2.30,2.30,2.24),smoothstep(.10,.75,al))*(1.+.35*pow(sat(dot(d,uSun)),12.)),al*.82);}`;
// ---- sky: the air itself, a planet and its ring, baked once into an upper-hemisphere map
const SKYF = /* glsl */`uniform vec3 uSkyC[8];uniform vec4 uSkyP;

float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=vec3(p.x*.8-p.y*.6,p.x*.6+p.y*.8,p.z)*2.07+vec3(3.1,1.7,5.3);p.yz=vec2(p.y*.8-p.z*.6,p.y*.6+p.z*.8);a*=.5;}return s;}
float bil(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*abs(2.*vn(p)-1.);p=vec3(p.x*.8-p.z*.6,p.y,p.x*.6+p.z*.8)*2.13+vec3(1.3,4.7,2.9);p.xy=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);a*=.52;}return s;}
float cov(vec2 p){vec4 a=textureLod(uNoise,p/52000.+vec2(.13,.42),0.),b=textureLod(uNoise,p/15000.,0.);return smoothstep(.550,.76,a.r*.62+b.r*.44+uSkyP.w);}
float dens(vec3 p){float h=(p.y-1500.)/6200.;if(h<0.||h>1.)return 0.;vec2 wp=p.xz+(vec2(vn(p/3300.),vn(p/2900.+17.))-.5)*5200.+(vec2(vn(p/1100.+5.),vn(p/1050.+31.))-.5)*1500.;float c=cov(wp)*smoothstep(8000.,20000.,length(p.xz));if(c<.01)return 0.;float top=c*.98+.03;
  float sh=smoothstep(0.,.02,h)*(1.-smoothstep(top*.45,top,h));vec3 q=vec3(p.x*.8+p.z*.6,p.y,-p.x*.6+p.z*.8);float n=fb(q/2300.)*.55+bil(q/1500.)*1.05;if(uSkyP.x<.5)n+=(vn(q/760.)-.5)*.13;return sat((sh*1.10-(1.-n)*.98-.02)*mix(2.6,7.,uSkyP.x));}
vec3 clear(vec3 d){float y=max(d.y,0.);float s=max(dot(d,uSun),0.);vec3 z=uSkyC[0],m=uSkyC[1],h=uSkyC[2];
  vec3 c=mix(h,m,1.-exp(-y*6.2));c=mix(c,z,1.-exp(-max(y-.10,0.)*2.3));c+=uSkyC[7]*(.30*pow(s,7.)+.30*pow(s,60.));return c;}
void planet(vec3 d,vec3 pd,float R,vec3 ca,vec3 cb,float ring,float seed,inout vec3 bg){vec3 u=normalize(cross(vec3(.18,1.,.1),pd)),w=cross(pd,u);float cd=dot(d,pd);if(cd<0.)return;vec2 q=vec2(dot(d,u),dot(d,w))/sin(R);float r=length(q);
  float hz=smoothstep(.0,.22,d.y);
  if(r<1.){vec3 n=normalize(u*q.x+w*q.y-pd*sqrt(1.-r*r));float l=smoothstep(-.25,.75,dot(n,uSun)+.12);vec2 e=rot(.5)*q;float zz=sqrt(1.-r*r);vec2 sp=e/(.55+zz);
    float b1=textureLod(uNoise,vec2(sp.x*.10,sp.y*.55+seed)+textureLod(uNoise,sp*.21+seed,1.).r*.07,1.).r,b2=textureLod(uNoise,sp*.33+seed*2.+b1*.2,1.).b;
    vec3 c=mix(ca,cb,smoothstep(.40,.44,b1)*.5+smoothstep(.53,.57,b1)*.5);c=mix(c,cb*1.12,smoothstep(.60,.63,b2)*.5);c=mix(c,ca*.82,smoothstep(.36,.33,b2)*.45);
    bg=mix(bg,c,(.10+.72*smoothstep(.18,.24,l)*.45+.72*smoothstep(.45,.52,l)*.42)*hz);bg+=cb*pow(r,7.)*smoothstep(.1,.7,l)*.34*hz;}
  else bg+=cb*.16*exp(-(r-1.)*9.)*hz;
  if(ring>0.){vec2 e=rot(.42)*q;float rr=length(vec2(e.x,e.y*7.5));bool back=e.y>0.;if(!(back&&r<1.)){float g=smoothstep(1.42,1.45,rr)*smoothstep(1.86,1.83,rr);float bd=.35+.65*smoothstep(.40,.46,textureLod(uNoise,vec2(rr*.9,.3),0.).r);bd*=smoothstep(.0,.02,abs(rr-1.70)-.02);bg=mix(bg,vec3(.95,1.05,1.15),g*bd*.55*hz*ring);}}}
void main(){float ph=(vU.x-.5)*2.*PI,el=pow(vU.y,1./.7)*PI*.5;vec3 d=vec3(cos(el)*cos(ph),sin(el),cos(el)*sin(ph));vec3 bg=clear(d);
  {vec3 b0=bg;planet(d,normalize(vec3(-.66,.40,-.64)),.45,vec3(.30,.62,1.05),vec3(.86,1.04,1.18),1.,.13,bg);planet(d,normalize(vec3(.20,.62,-.75)),.055,vec3(.75,.80,1.),vec3(1.05,1.02,1.1),0.,.61,bg);planet(d,normalize(vec3(.02,.36,-.93)),.030,vec3(.62,.50,.46),vec3(1.08,.92,.80),0.,.27,bg);planet(d,normalize(vec3(.80,.40,-.45)),.085,vec3(.52,.62,.92),vec3(1.0,1.05,1.15),0.,.83,bg);bg=mix(b0,b0+(bg-b0)*mix(vec3(1.),uSkyC[5]/vec3(1.12,1.38,1.80),.7),uSkyP.y);}
  o=vec4(bg,1.);}`;

export async function bakeSky(r, W, steps, prog) {
  const Hh = W / 4, rt = new THREE.WebGLRenderTarget(W, Hh, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.wrapS = THREE.RepeatWrapping;
  const m = fs(SKYF, {}, { defines: { STEPS: steps } }); const nx = 8, ny = 6; rt.scissorTest = true; rt.texture.generateMipmaps = false; const g = r.getContext();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x0 = Math.round(i * W / nx), y0 = Math.round(j * Hh / ny); rt.scissor.set(x0, y0, Math.round((i + 1) * W / nx) - x0, Math.round((j + 1) * Hh / ny) - y0); if (i === nx - 1 && j === ny - 1) rt.texture.generateMipmaps = true; const ac = r.autoClear; r.autoClear = false; pass(r, m, rt); r.autoClear = ac; g.flush(); prog((j * nx + i + 1) / (nx * ny)); await new Promise(q => setTimeout(q, 0)); }
  rt.scissorTest = false; r.setRenderTarget(null); m.dispose(); G.uSkyB.value = G.uSky.value = rt.texture;
}

// ---- shadows. The sun stands still, so what does not move is drawn once and kept: a map of the valley, two that follow
// the hero in steps, a small sharp one for the hero himself, and one just for the giants.
export class Shadows {
  constructor(r, scene, size = 2048) { this.r = r; this.scene = scene; this.half = [1.6, 56, 440, 3000, 1500]; this.depth = [240, 900, 2600, 7600, 5200]; this.step = [0, 9, 70, 1e9, 0]; this.cams = []; this.rts = []; this.at = []; this.size = size; this.giants = false;
    for (let i = 0; i < 5; i++) { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), w = i ? size : 2048; c.layers.enable(1); c.layers.enable(3); this.cams.push(c); const rt = new THREE.WebGLRenderTarget(w, w, { colorSpace: '', depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RedFormat }); const d = new THREE.DepthTexture(w, w, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; rt.depthTexture = d; this.rts.push(rt); G['uSh' + i].value = d; this.at.push(null); }
    this.list = []; this.later = []; this.f = 0; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere(); }
  // casters: drawn close to the hero, at middle range, across the whole valley; anything added while `giants` is set moves
  add(mesh, c0, c1, c2) { this.list.push({ m: mesh, c: this.giants ? [0, 0, 0, 0, 1] : [c0, c1, c1 && !mesh.userData.nearOnly, c2, 0], g: this.giants }); }
  dirty() { this.at = this.at.map(() => null); }
  render(center, terrain, forest, force) { const r = this.r, f = this.f++; this.half[0] = clamp(10 * HS, .36, 4); G.uShN.value.set(this.half[0] * .0030, this.half[0] * 4.2 / 2048 / 240); let heavy = 0, prep = false, vis, mats, geos, own; const lit = (x, y, z, r) => { this.sp.center.set(x, y, z); this.sp.radius = r; return this.fr.intersectsSphere(this.sp); };
    for (const i of [0, 4, 1, 2, 3]) { const c0 = i === 3 ? (this.mid ? V(Math.round(this.mid.x / 700) * 700, SEA + 300, Math.round(this.mid.z / 700) * 700) : V(0, 420, -150)) : center; if (!force) { if (i === 4 && f % (2 + (this.lazy || 0)) && this.at[4]) continue; if (i === 0 && this.lazy > 1 && f % 2 && this.at[0]) continue; if (i >= 1 && i <= 3) { if (this.at[i] && this.at[i].distanceTo(c0) < (i === 3 && this.mid ? 100 : this.step[i])) continue; if (heavy++ && this.at[i]) continue; } } this.at[i] = c0.clone();
      if (!prep) { prep = true; vis = this.scene.children.map(o => o.visible); mats = this.list.map(l => l.m.material); geos = this.list.map(l => l.m.geometry); own = this.list.map(l => l.m.visible); }
      const h = this.half[i], cam = this.cams[i], depth = this.depth[i], size = i ? this.size : 2048; cam.left = -h; cam.right = h; cam.top = h; cam.bottom = -h; cam.near = 1; cam.far = depth;
      const c = c0.clone(); cam.up.set(0, 1, 0); cam.position.copy(G.uSun.value).multiplyScalar(depth * .5); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const inv = cam.matrixWorld.clone().invert(), q = c.applyMatrix4(inv), tx = 2 * h / size; q.x = Math.round(q.x / tx) * tx; q.y = Math.round(q.y / tx) * tx; q.z += depth * .5; q.applyMatrix4(cam.matrixWorld); cam.position.set(Math.fround(q.x), Math.fround(q.y), Math.fround(q.z)); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const fr = this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), sp = this.sp;
      this.scene.children.forEach(o => o.visible = false); this.list.forEach(l => { const b = l.m.userData.bs; if (l.c[i] && (!this.only || this.only(l.m)) && !l.m.userData.cut && (!b || fr.intersectsSphere(sp.set(b[0], b[1]))) && (!l.m.userData.bq || l.m.userData.bq(lit, 1))) { l.m.visible = true; let p = l.m.parent; while (p && p !== this.scene) { p.visible = true; p = p.parent; } l.m.material = l.m.userData.sm || l.m.material.userData.shadow || l.m.material; const sg = i === 3 && l.m.userData.sg3 || l.m.userData.sg; if (sg) l.m.geometry = sg; } else if (l.m.parent !== this.scene) l.m.visible = false; });
      if (i === 2) forest?.cast(c0, h, lit); else forest?.cast(null);
      if (terrain && i <= 3) { terrain.updateShadow(c0, i < 3, fr); if (this.only) terrain.shadowMesh.visible = false; } r.setRenderTarget(this.rts[i]); r.clear(); VIEW.see = lit; r.render(this.scene, cam); VIEW.see = null;
      (i === 4 ? G.uShG.value : G.uShM.value[i]).set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      this.list.forEach((l, k) => { l.m.material = mats[k]; l.m.geometry = geos[k]; if (l.m.parent !== this.scene) l.m.visible = own[k]; }); }
    { const c = G.uCam.value; G.uShR.value.copy(G.uShM.value[0]).multiply(this.pm.makeTranslation(Math.fround(c.x), Math.fround(c.y), Math.fround(c.z))); }
    if (prep) { forest?.cast(null); this.scene.children.forEach((o, i) => o.visible = vis[i]); r.setRenderTarget(null); } }
}

// ---- the frame
const RAY = /* glsl */`uniform sampler2D tC,tD,tV,tN; uniform vec2 uRes; uniform float uNear,uFar,uRev; uniform vec3 uFwd,uRF,uRX,uRY;
vec3 rayDir(vec2 uv){return normalize(uRF+uRX*(uv.x*2.-1.)+uRY*(uv.y*2.-1.));}
float lin(float d){return uRev>.5?uNear*uFar/(uNear+d*(uFar-uNear)):uNear*uFar/(uFar-d*(uFar-uNear));}
bool sk(float d){return uRev>.5?d<=0.:d>=1.;}
float dn(){return fract(ign(gl_FragCoord.xy)+uJit*.61803399);}
float distAt(vec2 uv,vec3 rd){float d=textureLod(tD,uv,0.).r;return sk(d)?1e5:lin(d)/dot(rd,uFwd);}
void cyl(vec3 ro,vec3 rd,out float a,out float b){float A=max(dot(rd.xz,rd.xz),1e-7),B=dot(ro.xz,rd.xz),C=dot(ro.xz,ro.xz)-RS*RS,D=B*B-A*C;if(D<0.){a=1e6;b=1e6;return;}D=sqrt(D);a=(-B-D)/A;b=(-B+D)/A;if(b<0.){a=1e6;b=1e6;}}
`;
const VOL = RAY + /* glsl */`void main(){vec3 rd=rayDir(vU);float T=min(distAt(vU,rd),5200.);float j=dn();float a,b;cyl(uCam,rd,a,b);
  // x: how much sun reaches the air along the ray; y: shafts of light in the sea; both relative
  float lit=0.,w=0.;float TA=min(T,2600.);for(int i=0;i<NA;i++){float f=(float(i)+j)/float(NA);float t=TA*f*f+1.;vec3 p=uCam+rd*t;if(inSea(p))continue;float k=2.*f;lit+=farSh(p)*cloudSh(p)*k;w+=k;}
  float s0=1e6,s1=1e6;if(inSea(uCam)){s0=0.;s1=a>0.&&a<1e5?a:1e5;}else if(b<1e5&&uCam.y+rd.y*b<SEA&&a<=0.){s0=b;s1=1e5;}else if(uCam.y>SEA&&rd.y<0.){s0=(SEA-uCam.y)/rd.y;s1=a>s0?a:(b<1e5&&s0<b?b+1e5:1e5);if(s0>a&&s0<b)s0=b;}
  if(rd.y>0.)s1=min(s1,(SEA-uCam.y)/rd.y);s1=min(s1,min(T,s0+1500.));float sh=0.,sw=0.;
  if(s1>s0)for(int i=0;i<NA;i++){float f=(float(i)+j)/float(NA);float t=mix(s0,s1,f);vec3 p=uCam+rd*t;float dp=SEA-p.y;if(dp<0.)continue;vec2 q=p.xz+vec2(.36,-.28)*dp;
    vec2 q2=p.xz-uSun.xz/uSun.y*dp*.8;float n=smoothstep(.3,.9,textureLod(uCau,q2/430.,2.2).r)*smoothstep(.15,.8,textureLod(uCau,q2.yx/170.+.3,1.8).r)*1.5+.35*smoothstep(.44,.66,textureLod(uNoise,q/520.+uTime*.0017,0.).r);float k=exp(-KV.z*(t-s0)-KD.z*dp*.9);sh+=n*k*farSh(p+uSun*30.);sw+=k;}
  float ao=1.;if(T<5190.){vec3 P=rd*distAt(vU,rd),N=octD(textureLod(tN,vU,0.).xy);P+=N*T*.0015;float occ=0.;vec2 ts=vec2(textureSize(tD,0))*.5;float ph=j*6.283;
    for(int i=0;i<9;i++){float f=(float(i)+fract(j*5.7))/9.;float r=(2.5+62.*f*f)*ts.y/450.;float an=ph+float(i)*2.4;vec2 u=vU+vec2(cos(an),sin(an))*r/ts;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;vec3 r2=rayDir(u);vec3 q=r2*distAt(u,r2)-P;float d=length(q);float R0=T*(.012+.16*f);occ+=max(dot(q,N)/d-.10,0.)*smoothstep(2.2*R0,.5*R0,d);}
    ao=1.-sat(occ/9.*1.9);}
  o=vec4(w>0.?lit/w:1.,sw>0.?sh/sw:.35,ao,1.);}`;

// ---- where something broke through: trains of waves of three lengths, each at its own speed; white water that spreads,
// thins and tears into lace (after the splashes of Atoll: Outer reef, MIT)
const SPLASH = /* glsl */`uniform vec4 uSpl[10]; uniform vec2 uSplR[10];
float lace(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=i+g;vec2 r=g+vec2(h21(c),h21(c+37.7))*.85+.075-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
// p: the point on the water, q: its place on that face; back: the tilt; returns the foam
float spl(vec3 p,vec2 q,out vec3 tl){tl=vec3(0.);float F=0.;for(int i=0;i<10;i++){float s=uSplR[i].x;if(s<=0.)continue;float T=clamp(1.5*sqrt(s),.7,7.),ag=uTime-uSpl[i].w;if(ag<0.||ag>9.*T)continue;vec3 v=p-uSpl[i].xyz;vec2 qq=q;if(uSpl[i].y<SEA-2.&&uSpl[i].y>LAKE+2.){float sl0=s*.16*ag;v.y+=sl0;v.y*=mix(1.,.62,step(0.,v.y)*sat(ag/T));qq.y+=sl0;qq.y*=.6;}float d=length(v),far=s*3.+2.6*sqrt(s)*ag*1.3;if(d>far)continue;
  float sl=0.;for(int k=0;k<3;k++){float la=s*(k==0?.85:k==1?.46:.25),cg=1.75*sqrt(la),rh=s*.55+cg*ag;sl+=cos(6.2831853*(d-2.*cg*ag)/la)*exp(-sq((d-rh)/(la*(1.+.5*ag/T))))/sqrt(1.+rh/s)*(k==0?1.:.8);}tl+=v/max(d,1e-3)*sl*.55*exp(-ag/(2.6*T));
  float Rm=s*(.8+1.9*(1.-exp(-ag/T)))*(1.+.35*ag/(9.*T)),nz=textureLod(uNoise,qq/(s*5.)+uSplR[i].y,0.).r,n2=textureLod(uNoise,qq/(s*1.7)+uSplR[i].y*3.1,0.).b,n3=textureLod(uNoise,qq/(s*.55),0.).r;float e=smoothstep(Rm,Rm*.30,d+((nz-.5)*.9+(n2-.5)*.7+(n3-.5)*.35)*Rm);if(e>0.){float wh=exp(-ag/(.62*T))*(.55+.9*n2),la=smoothstep(9.*T,2.*T,ag);vec2 w=qq/(s*.22)+vec2(nz,textureLod(uNoise,qq/(s*3.)+.4,0.).b)*1.6;float c1=lace(w),c2=lace(w*2.7+9.);float th=.05+.75*wh*e;float f=max(smoothstep(th+.10,th-.04,c1),.7*smoothstep(th*.8+.08,th*.8-.04,c2));F=max(F,e*max(sat(wh)*.92*smoothstep(.16,.52,wh*e+(n3-.5)*.55+(c1-.3)*-.35),f*la*(.35+.65*e)));}}return sat(F);}
`;
const COMP = RAY + CIR + SPLASH + /* glsl */`uniform sampler2D uSkyB; vec3 skyB(vec3 d){d.y=abs(d.y);vec3 c=textureLod(uSkyB,skyUV(d),0.).rgb*uSkyT;vec4 h=cirrus(d);c=mix(c,h.rgb,h.a);return uNight>0.?mix(c,nightSky(d),uNight):c;}
uniform float uUnder,uInk,uAO,uLn;uniform vec4 uInkC;uniform vec3 uSkyC7;
float aoAt(vec2 uv){vec2 e=1./vec2(textureSize(tV,0));float z=lin(textureLod(tD,uv,0.).r),s=0.,w=0.;float an=dn()*6.283;for(int i=0;i<6;i++){float r=.5+.36*float(i),q=an+float(i)*2.4;vec2 u=uv+vec2(cos(q),sin(q))*r*e;float k=exp(-abs(lin(textureLod(tD,u,0.).r)-z)/(z*.02));s+=textureLod(tV,u,0.).z*k;w+=k;}return s/max(w,1e-3);}
// ink: lines where depth breaks or a surface folds, owned by whatever is in front
float zAt(vec2 u){float d=textureLod(tD,u,0.).r;return sk(d)?1e5:lin(d);}
float edge(vec2 uv){vec2 e=uInk/vec2(textureSize(tD,0));vec4 n0=textureLod(tN,uv,0.);float z0=zAt(uv);if(z0>9e4)return 0.;float hs=n0.a>.95?smoothstep(4.,1.5,z0):1.;float w=n0.a,zm=z0,ez=0.,en=0.,hero=0.;vec3 a0=octD(n0.xy);
  for(int i=0;i<4;i++){vec2 d=(i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(.72,.72):vec2(.72,-.72))*e;float za=zAt(uv+d),zb=zAt(uv-d);vec4 na=textureLod(tN,uv+d,0.),nb=textureLod(tN,uv-d,0.);
    ez=max(ez,abs(za+zb-2.*z0)/z0);if(za<zm){zm=za;w=na.a;}if(zb<zm){zm=zb;w=nb.a;}
    float near=step(abs(za-z0)+abs(zb-z0),z0*.06);float am=min(n0.a,min(na.a,nb.a));en=max(en,near*am*am*1.35*max(1.-dot(a0,octD(na.xy)),1.-dot(a0,octD(nb.xy))));hero=max(hero,step(.95,max(na.a,nb.a))-step(.95,n0.a));}
  return sat(max(smoothstep(.035,.075,ez),smoothstep(.22,.5,en)*.9*hs)*w*1.25)*mix(1.,mix(.06,.62,smoothstep(.40,.60,uInkC.a)),smoothstep(450.,4200.,z0))+hero*.8;}
vec3 scn(vec2 uv){vec3 c=textureLod(tC,uv,0.).rgb;if(uAO>0.){float a=mix(1.,aoAt(uv),uAO);c*=pow(vec3(a),vec3(1.05,1.,.9));}if(uInkC.a<=0.)return c;float e=sat(edge(uv));return mix(c,c*vec3(.13,.13,.24)+uInkC.rgb,e*uInkC.a);}
float st(float x,float a,float b){return smoothstep(a,b,x);}
// ---- waves, reflection, sun glitter and light on the bed: after Sierra Water by Rehan (MIT, licenses/sierra-water.txt)
uniform sampler2D tSa,tSb,tFr; uniform float uWv; uniform mat4 uVP; const float BIG=22.;
vec2 bands(sampler2D S,vec2 q,float pm,out float left){float a=log2(max(pm*4.85,1e-3)),b=log2(max(pm*22.,1e-3));vec2 s=(textureLod(S,q/26.4,max(a,0.)).rg-.5)+(textureLod(S,mat2(.94,.34,-.34,.94)*q/5.82,max(b,0.)).ba-.5)*.8;left=.0066*sat(a*.22)+.0026*sat(b*.2);return s*.9;}
// slope of the standing waves at p, for a pixel that covers px units; what is too fine to see goes to roughness
vec2 swell(vec2 p,float px,float near,float far,out float rough){rough=0.;if(uWv<.5)return vec2(0.);float m=1./uHS,a,b;vec2 s=bands(tSa,p*m,px*m,a)*near+bands(tSb,p.yx*m/BIG,px*m/BIG,b).yx*far;rough=(a*near*near+b*far*far)*uWave*uWave;return s*uWave;}
float fres(float v){v=sat(v);float t=sqrt(.43722+.56278*v*v),rs=(v-1.333*t)/(v+1.333*t),rp=(t-1.333*v)/(t+1.333*v);return .5*(rs*rs+rp*rp);}
float glitter(vec3 V0,vec3 n,float rough){float nv=sat(dot(n,V0));vec3 r=reflect(-V0,n);float l=sat(dot(r,uSun));vec3 e=r-uSun*l;vec3 c=normalize(uSun+e*min(1.,.00465*inversesqrt(max(1e-6,dot(e,e))))),h=normalize(V0+c);float nh=sat(dot(n,h)),f=.0204+.9796*pow(1.-sat(dot(h,V0)),5.);vec3 sx=dFdx(n),sy=dFdy(n);float aa=.00016+min(.0034,.04*(dot(sx,sx)+dot(sy,sy)))+rough*.8;float dn=max(0.,1.-nh*nh)+nh*nh*aa;return min(25.,aa/(3.14159*dn*dn)*f*.20/max(.19,nv))*smoothstep(.0,.05,nv);}
float focus(sampler2D S,vec2 p,float h,float px){vec3 L=uSun;float ic=.7502*inversesqrt(.43720+.56280*L.y*L.y);vec2 r=L.xz*ic;const float iv=1./5.82;float lod=max(0.,log2(max(px*22.,1e-3)));float vis=smoothstep(.023,.309,h)*(1.-smoothstep(1.92,4.78,h))*(1.-smoothstep(.4,2.86,lod));if(vis<.002)return 1.;
  vec2 st=p+r*h;float tr=.412*min(h,1.63)*(1.-L.y*ic);vec2 m=textureLod(S,st/26.4,max(0.,lod-1.98)).rg-.5;vec2 q=st+tr*(m+r*dot(m,r))+.16*m;vec2 n0=textureLod(S,q*iv,lod).ba-.5;vec2 sh=tr*(n0+r*dot(n0,r));q=(q+.545*sh*inversesqrt(1.+164.*dot(sh,sh)))*iv;float sp=.058+.011*min(2.,h);vec2 e=vec2(sp*iv,0.);
  vec2 x=textureLod(S,q+e,lod).ba-textureLod(S,q-e,lod).ba,z=textureLod(S,q+e.yx,lod).ba-textureLod(S,q-e.yx,lod).ba;float pw=.5*tr/sp;vec2 a=pw*(x+r*dot(x,r)),b=pw*(z+r*dot(z,r)),N=.175*(m+n0);a-=r*N.x;b-=r*N.y;float t=a.x+b.y,J=1.-t+a.x*b.y-a.y*b.x,fl=1.+clamp(dot(N,L.xz)/max(.25,L.y),-.4,.47),sr=2.-2.*t+dot(a,a)+dot(b,b),v=.176+.052*lod;v*=v;float fo=v/(v*(sr+v+.42)+J*J)-v/(v*(2.42+v)+1.);return mix(1.,fl*(1.+.515*t*inversesqrt(1.+t*t)+2.22*fo),vis);}
// light gathered on whatever lies under the water at p
float bedLight(vec3 p,float top,float px){float h=top-p.y;if(h<=0.||uWv<.5)return 1.;float m=1./uHS;float a=focus(tSa,p.xz*m,h*m,px*m),b=focus(tSb,p.xz*m/BIG,h*m/BIG,px*m/BIG);return max(.35,1.+((a-1.)*1.3+(b-1.)*1.25)*uWave);}
// what the underside of the sea mirrors: the drowned world, looked up in the picture, sunk in the water between
vec4 under(vec3 p,vec3 r){float t=.03*distance(p,uCam)+.4,pt=0.;for(int i=0;i<18;i++){vec3 q=p+r*t;vec4 c=uVP*vec4(q,1.);if(c.w<=.01)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<.0||u.x>1.||u.y<.0||u.y>1.)break;float z=dot(q-uCam,uFwd),zs=zAt(u);if(zs<9e4&&z>zs&&z-zs<(t-pt)*1.7+2.){float a=pt,b=t;for(int k=0;k<4;k++){float h=.5*(a+b);vec3 e=p+r*h;vec4 g=uVP*vec4(e,1.);vec2 w=g.xy/g.w*.5+.5;if(dot(e-uCam,uFwd)>zAt(w)){b=h;u=w;}else a=h;}vec2 ed=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(1.),vec2(.92),u);return vec4(min(textureLod(tC,u,0.).rgb,vec3(8.))*exp(-KV*b),ed.x*ed.y*smoothstep(1400.,500.,b));}pt=t;t*=1.40+.12*dn();}return vec4(0.);}
// what the lake mirrors: search the picture first
vec4 mirror(vec3 p,vec3 r,float lit){if(r.y<.0)r.y=-r.y;float t=.02*distance(p,uCam)+.15,pt=0.;for(int i=0;i<22;i++){vec3 q=p+r*t;vec4 c=uVP*vec4(q,1.);if(c.w<=.01)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<.0||u.x>1.||u.y<.0||u.y>1.)break;float z=dot(q-uCam,uFwd),zs=zAt(u);if(zs<9e4&&z>zs&&z-zs<(t-pt)*1.6+.4){float a=pt,b=t;for(int k=0;k<5;k++){float h=.5*(a+b);vec3 e=p+r*h;vec4 g=uVP*vec4(e,1.);vec2 w=g.xy/g.w*.5+.5;if(dot(e-uCam,uFwd)>zAt(w)){b=h;u=w;}else a=h;}vec3 e=p+r*b;vec3 col=min(textureLod(tC,u,0.).rgb,vec3(8.));vec2 ed=smoothstep(vec2(0.),vec2(.07),u)*smoothstep(vec2(1.),vec2(.93),u);float d=distance(e,uCam);return vec4(air(col,uCam,(e-uCam)/d,d,lit),ed.x*ed.y*step(LAKE,e.y+.3));}pt=t;t*=1.42+.12*dn();}return vec4(0.);}
vec4 wtex(vec2 p,float s,vec2 v,float px){return textureLod(uWater,(p+v*uTime)/s,max(0.,log2(px*512./s)));}
float gRough=0.;vec3 seaN(vec2 p,float t,float gz,out float cr){float px=t*uRes.x/max(gz,.06);vec4 a=wtex(p,190.,vec2(4.,2.),px),b=wtex(p.yx,47.,vec2(-2.2,1.6),px),c=wtex(p,9.,vec2(.8,-.6),px);
  vec2 g=((a.xy-.5)*1.1+(b.yx-.5)*.9*exp(-t/2600.)+(c.xy-.5)*.7*exp(-t/500.))*2.;cr=a.a*.5+b.a*.5*exp(-t/2600.);if(uWv<.5)return normalize(vec3(g.x,1.9+t*.0008,g.y));vec2 s=swell(p,px,.85,1.05,gRough);if(t<16.)s+=rip(p)*1.6;return normalize(vec3(g.x*.17+s.x,1.,g.y*.17+s.y));}
vec3 lakeN(vec2 p,float t,float gz,out float cr){if(uWv<.5){vec3 n=seaN(p*1.7,t,gz,cr);return normalize(n+vec3(0.,1.6,0.));}float px=t*uRes.x/max(gz,.06);float gust=smoothstep(.32,.68,textureLod(uNoise,p/310.+uTime*.0021,0.).r);vec4 a=wtex(p,90.,vec2(2.,1.),px);vec2 s=swell(p,px,mix(.30,.95,gust),mix(.10,.34,gust),gRough);cr=a.a*.3*gust;if(t<16.)s+=rip(p)*1.6;return normalize(vec3(s.x+(a.x-.5)*.05,1.,s.y+(a.y-.5)*.05));}
vec3 wallN(vec3 p,float t,out float fall){vec3 n=-normalize(vec3(p.x,0.,p.z));vec3 u=vec3(-n.z,0.,n.x);float s=atan(p.z,p.x)*RS;vec2 q=vec2(s,p.y);float px=t*uRes.x;
  vec4 a=wtex(q,210.,vec2(2.,6.),px),b=wtex(q.yx,53.,vec2(5.,1.),px),c=wtex(q,11.,vec2(.6,2.4),px);vec2 g=((a.xy-.5)*.9+(b.yx-.5)*.8+(c.xy-.5)*.55*exp(-t/500.))*2.;
  float k=SEA-p.y;float big=textureLod(uNoise,vec2(s/470.,.31),0.).r,mid=textureLod(uNoise,vec2(s/121.,.77),0.).b;float sw=s+(textureLod(uNoise,vec2(s/52.,p.y/120.+uTime*.03),1.).r-.5)*15.;
  float f1=textureLod(uNoise,vec2(sw/83.,(p.y+uTime*17.)/900.),max(0.,log2(px*6.2))).b,f2=textureLod(uNoise,vec2(sw/23.,(p.y+uTime*23.)/310.),max(0.,log2(px*22.))).r,f3=textureLod(uNoise,vec2(sw/7.,(p.y+uTime*28.)/110.),max(0.,log2(px*74.))).b;
  float len=mix(26.,230.,smoothstep(.42,.68,big*.6+mid*.4));float fz=f1*.35+f2*.35+f3*.32+.17*exp(-k/len)-.10*sat(k/len),fw=clamp(px*2.2,.012,.12);fall=(smoothstep(.555-fw,.555+fw,fz)*.55+smoothstep(.62-fw,.62+fw,fz)*.45)*exp(-k/len)+smoothstep(4.,2.5,k+mid*3.);
  float rg;vec2 wv=swell(vec2(s,p.y+uTime*2.2),px,1.,1.1,rg);gRough=rg;return normalize(n*2.4+u*(g.x+wv.x*1.9)+vec3(0.,g.y+wv.y*1.9,0.));}
float shaftsAt(vec2 uv){vec2 e=.75/vec2(textureSize(tV,0));return (textureLod(tV,uv+e,0.).y+textureLod(tV,uv-e,0.).y+textureLod(tV,uv+vec2(e.x,-e.y),0.).y+textureLod(tV,uv+vec2(-e.x,e.y),0.).y)*.25;}
float litAt(vec2 uv){vec2 e=1.*vec2(1.)/vec2(textureSize(tV,0));return (textureLod(tV,uv+e,0.).x+textureLod(tV,uv-e,0.).x+textureLod(tV,uv+vec2(e.x,-e.y),0.).x+textureLod(tV,uv+vec2(-e.x,e.y),0.).x)*.25;}
vec3 inSeaCol(vec3 c,vec3 p0,vec3 rd,float L,float sh){L=min(L,6000.);vec3 s=seaScatter(SEA-p0.y,rd.y,L*L/(L+85.));if(inSea(uCam))s*=mix(.50,1.30,smoothstep(-.75,.80,rd.y));return c*exp(-KV*L)+s*mix(.55,1.75,sh);}
vec3 reflSky(vec3 r,vec3 p){ // sky, or the sea wall when a lake looks back at it
  vec3 c=sky(r,2.);if(dot(p.xz,p.xz)<RS*RS&&r.y<.75){float a,b;cyl(p,r,a,b);float y=p.y+r.y*b;vec2 h=p.xz+r.xz*b;float m=smoothstep(SEA+12.,SEA-12.,y)*smoothstep(-.33*RS,-.47*RS,h.y);if(m>0.){vec3 w=seaScatter(SEA-y,r.y,900.)*1.15+sky(reflect(r,-normalize(vec3(h.x,0.,h.y))),3.)*.12;c=mix(c,air(w,p,r,b,1.),m);}
    float g=smoothstep(.36,.16,r.y)*smoothstep(-.42*RS,-.22*RS,h.y);c=mix(c,air(vec3(.20,.27,.13)*uFoL,p,r,900.,1.),g*.85);}return c;}
// what comes out when the sun is covered: stars, curtains of light, a black disc with a burning rim
vec3 darkSky(vec3 d,vec3 c){if(d.y<-.02)return c;float px=uRes.x*1.3;for(int k=0;k<2;k++){float N=k==0?170.:74.;vec3 q=d*N,i=floor(q),f=fract(q)-.5;vec3 h=h31(dot(i,vec3(1.,157.,113.))+float(k)*77.);float w=max(px*N*.9,k==0?.05:.045);float s=smoothstep(w,w*.2,length(f-(h-.5)*.6))*step(k==0?.93:.975,h.x)*(.35+2.2*h.y*h.y*h.y);float tw=.7+.3*sin(uGaze.w*(1.+3.*h.z)+h.x*90.);c+=mix(vec3(.6,.8,1.4),vec3(1.4,1.05,.7),h.z)*s*tw*(k==0?.55:1.8)*smoothstep(-.02,.12,d.y);}
  if(d.y>.02){vec2 p=d.xz/(d.y+.32);float t=uGaze.w*.012;for(int k=0;k<4;k++){float fk=float(k);vec2 u=p*(1.-.045*fk);float n=textureLod(uNoise,vec2(u.x*.30+t,u.y*.11-t*.6)+vec2(textureLod(uNoise,u*.21+t*.4,1.).b*.16),0.).r;float r=pow(sat(1.-abs(n*2.-1.)*2.6),5.)*smoothstep(.35,.75,textureLod(uNoise,u*.055+.3+t*.3,0.).b+.12);c+=mix(vec3(.05,.85,.42),vec3(.42,.16,.85),fk/3.)*r*.34*smoothstep(.02,.22,d.y)*smoothstep(1.1,.35,d.y);}}
  float a=acos(clamp(dot(d,uSun),-1.,1.)),e=a-.040;vec3 x=normalize(cross(uSun,vec3(0.,1.,0.))),y=cross(x,uSun);float an=atan(dot(d,y),dot(d,x)),st=textureLod(uNoise,vec2(an*.9,.2+uGaze.w*.002),0.).r*.7+textureLod(uNoise,vec2(an*3.1,.6),0.).b*.5;c=mix(c,vec3(.002,.003,.008),smoothstep(.0012,-.0012,e));c+=step(0.,e)*(vec3(9.,7.6,6.)*exp(-e*190.)+vec3(1.1,1.0,1.15)*exp(-e*26.)*(.35+st)+vec3(.20,.24,.36)*exp(-e*6.));return c;}
// ---- what the great cuts do to the picture
uniform int uWn;uniform vec4 uWl[4],uWm[4];
// inside the gap between two walls of water: how far to the wall ahead, and which way it faces
bool cleft(vec3 o,vec3 d,float t0,float lev,out float t1,out vec3 n,out vec3 uv){n=vec3(0.,1.,0.);uv=vec3(0.);t1=1e6;vec3 p=o+d*t0;for(int i=0;i<uWn;i++){vec4 l=uWl[i],m=uWm[i];if(abs(m.w-lev)>1.)continue;vec2 q=p.xz-l.xy,nh=vec2(-l.w,l.z);float s=dot(q,l.zw),a=dot(q,nh),dp=(lev-p.y)*m.z,ds=dot(d.xz,l.zw),da=dot(d.xz,nh),dd=-d.y*m.z;if(s<0.||s>m.y)continue;bool in_=true;t1=1e6;
  for(int j=0;j<4;j++){float sg=(j&1)==0?1.:-1.,f,fd,k=j<2?m.x/m.y:-.07;f=sg*a+k*s+dp-(j<2?m.x:0.);fd=sg*da+k*ds+dd;if(f>0.){in_=false;break;}if(fd>1e-6){float t=t0-f/fd;if(t<t1){t1=t;vec2 g=sg*nh+k*l.zw;n=-normalize(vec3(g.x,-m.z,g.y));}}}
  if(in_){vec3 e=o+d*t1;uv=vec3(dot(e.xz-l.xy,l.zw),e.y,m.x);return true;}}return false;}
// from inside the water: where the open air begins again
bool cleftIn(vec3 o,vec3 d,float lev,float mx,out float t0,out vec3 n){t0=1e6;n=vec3(0.,1.,0.);bool r=false;for(int i=0;i<uWn;i++){vec4 l=uWl[i],m=uWm[i];if(abs(m.w-lev)>1.)continue;vec2 q=o.xz-l.xy,nh=vec2(-l.w,l.z);float s=dot(q,l.zw),a=dot(q,nh),dp=(lev-o.y)*m.z,ds=dot(d.xz,l.zw),da=dot(d.xz,nh),dd=-d.y*m.z,ta=0.,tb=mx;vec3 g0=vec3(0.);
  for(int j=0;j<4;j++){float sg=(j&1)==0?1.:-1.,k=j<2?m.x/m.y:-.07,f=sg*a+k*s+dp-(j<2?m.x:0.),fd=sg*da+k*ds+dd;if(abs(fd)<1e-6){if(f>0.)ta=1e7;continue;}float t=-f/fd;if(fd<0.){if(t>ta){ta=t;vec2 g=sg*nh+k*l.zw;g0=vec3(g.x,-m.z,g.y);}}else tb=min(tb,t);}
  if(ta>0.&&ta<tb&&ta<t0){vec3 e=o+d*ta;float s1=dot(e.xz-l.xy,l.zw);if(s1>0.&&s1<m.y&&e.y<lev){t0=ta;n=normalize(g0);r=true;}}}return r;}
vec3 cleftN(vec3 n,vec3 uv,float lev,float t,float gz,out float fall){ // a wall that was water a moment ago and has not understood yet: threads of it run down, close together, and melt into one sheet with distance
  float px=t*uRes.x,pu=px/max(gz,.035),k=lev-uv.y;vec3 u=normalize(cross(vec3(0.,1.,0.),n));float sw=uv.x+(textureLod(uNoise,vec2(uv.x/17.,uv.y/60.+uTime*.04),max(1.,log2(pu*30.))).r-.5)*3.;
  float f1=textureLod(uNoise,vec2(sw/8.,(uv.y+uTime*11.)/240.),max(0.,log2(pu*64.))).b,f2=textureLod(uNoise,vec2(sw/2.3,(uv.y+uTime*15.)/88.),max(0.,log2(pu*222.))).r,nr=exp(-pu*.55);float fz=f1*.6+f2*.4+.17*exp(-k/7.);
  fall=smoothstep(.55,.74,fz)*(.20+.55*exp(-k/30.))*mix(.30,1.,nr)+smoothstep(1.3,.1,k+f2*1.6-.3)*.9+.16*exp(-k/11.);{float lft=uWm[0].x-uWm[0].z*k;fall=max(fall,smoothstep(7.,0.,lft*.25+f1*9.-1.)*.9);}
  float rg;vec2 wv=swell(vec2(uv.x*.8,(uv.y+uTime*2.2)*.45),pu*.8,1.,.55,rg);gRough=rg;return normalize(n*2.6+u*wv.x*1.7+vec3(0.,wv.y*1.0,0.));}
vec3 kcCol(int i){int k=kcKind(i);return k==2?vec3(3.4,.34,.10):k==1?vec3(3.1,2.05,.70):vec3(1.25,.85,3.1);}
// the mark of the blade on whatever stands in its plane, giants excepted
vec3 wound(vec3 col,vec3 r,float t,vec2 u){vec4 nn=texelFetch(tN,ivec2(u*vec2(textureSize(tN,0))),0);if(nn.b*255.>.5)return col;vec3 n=octD(nn.xy);
  for(int i=0;i<kcn;i++){vec3 q=r-kcE[i].xyz;float s=dot(q,kcD[i].xyz);if(s<.02||s>min(kcO[i].w,kcP[i].z))continue;float x=dot(q,kcX[i].xyz)/kcHalf(i,s);if(abs(x)>=1.)continue;vec3 N=kcN[i].xyz;float d=abs(dot(q,N)),fl=sqrt(max(.02,1.-sq(dot(n,N)))),px=t*uRes.x*1.3*fl,tp=sqrt(1.-x*x)*smoothstep(0.,kcD[i].w,s),lw=abs(kcQ[i].z)*(1.+s*.004)*tp*fl;
    { int kk=kcKind(i); if(kk>0&&kcN[i].w>0.){ float g=kcGap(i,s)*length(N.xz)+.5+s*.004,k=smoothstep(2.6,.7,d/g+(textureLod(uNoise,(r.xz+uCam.xz)*.019,1.).r-.5)*1.3)*(1.-kcP[i].w)*smoothstep(0.,1.4,(kcP[i].y-s)/400.); if(kk==2){ float l=dot(col,vec3(.3,.6,.1)); vec4 z=textureLod(uNoise,(r.xz+uCam.xz)*.11+r.y*.05,0.); col=mix(col,l*vec3(.30,.26,.28)+vec3(1.6,.12,.03)*smoothstep(.030,.0,abs(z.r-.5))*.35,k*.88); } else { float l=dot(col,vec3(.3,.6,.1)); col=mix(col,col+max(col-l,-.02)*1.1+vec3(.10,.075,.025)*l*3.,k*.75); float lo=log2(max(t,.4)*.030),fo=fract(lo); for(int j=0;j<2;j++){ float cs=exp2(floor(lo)+float(j)); vec2 g=(r.xz+uCam.xz)/cs,ig=floor(g); float h=h21(ig+cs*3.1); vec2 e=fract(g)-.5-.6*(vec2(h21(ig+7.3),h21(ig+1.9))-.5); col+=mix(vec3(3.4,2.3,.7),vec3(2.6,2.4,2.0),step(.7,fract(h*7.)))*exp(-dot(e,e)*190.)*step(.62,h)*k*(.35+.65*sq(sin(uTime*1.6+h*50.)))*(j==0?1.-fo:fo); } } } }
    // from afar the ground is drawn too coarsely to show the gorge: paint it
    if(kcP[i].x>0.&&t>240.){float nh=length(N.xz),g=kcGap(i,s)*nh*(1.-x*x*x*x),k=smoothstep(240.,560.,t);if(d<g){float e0=d/g,sg=sign(dot(q,N)),li=sat(-sg*dot(N.xz,uSun.xz)*1.6+.15);vec4 z=textureLod(uNoise,vec2(s*.021,e0*.23+r.y*.006),1.);vec3 rk=mix(vec3(.16,.13,.125),vec3(.42,.33,.26),z.b*.6+z.r*.4);float wl=smoothstep(.30,.45,e0);vec3 c=rk*(uSunC*.27*mix(.04,li,wl)+vec3(.10,.14,.22)*mix(.35,.9,e0));c+=kcCol(i)*smoothstep(.34,.0,e0)*exp(-(kcP[i].z-s)/kcQ[i].y*.16)*.7;col=mix(col,c,k*smoothstep(1.,1.-min(.5,px/g*1.5),e0));}}
    if(d>lw*9.+px*3.)continue;
    float a=(kcP[i].z-s)/kcQ[i].y,j=(textureLod(uNoise,vec2(s,x*7.)/(lw*26.+.1),0.).r-.5)*lw*1.1;d=abs(d+j);float e=1.-smoothstep(max(lw*.75,px*.45),max(lw,px*1.35),d);float cl=1.-kcP[i].w,hot=exp(-a*.42)+.10*exp(-a*.05);vec3 hc=kcCol(i);
    float r1=d/max(lw,px*1.1),in_=smoothstep(.62,.30,r1)*smoothstep(.15,1.1,a)*sat(lw/px*.8);col=mix(col,col*.08,e*.9*cl);col+=(hc*e*(1.-in_*.96)*(.35+.9*smoothstep(.2,.8,r1))+hc*exp(-max(d-lw,0.)/max(lw*1.6,px))*(1.-e)*.22)*hot*cl+vec3(2.8,2.6,3.2)*e*exp(-a*5.);}return col;}
void main(){
  vec3 rd=rayDir(vU);float ts=distAt(vU,rd);vec3 ro=uCam;vec3 col=scn(vU);bool cs=inSea(ro);float a,b;cyl(ro,rd,a,b);float ct;vec3 cn,cu,cuL;bool cin=false;if(uWn>0&&cs&&cleft(ro,rd,0.,SEA,ct,cn,cu)){cs=false;cin=true;}
  float sh=shaftsAt(vU),lit=litAt(vU);
  float px=1.;
  // where does the ray first meet the standing sea?
  float e=1e6;int kind=0; // 1 top, 2 wall
  if(!cs){float tt=ro.y>SEA&&rd.y<-1e-5?(SEA-ro.y)/rd.y:1e6;bool insideC=dot(ro.xz,ro.xz)<RS*RS;
    if(insideC){if(b<1e5){float y=ro.y+rd.y*b;if(y<SEA){e=b;kind=2;}else if(tt<1e5){e=tt;kind=1;}}}
    else{if(tt<1e5&&(tt<a||tt>b||a>1e5)){e=tt;kind=1;}else if(tt<1e5&&b<1e5){e=b;kind=2;}}}
  // lake surface inside the valley
  float lk=1e6;if(!cs&&ro.y>LAKE&&rd.y<-1e-5){float t=(LAKE-ro.y)/rd.y;vec2 h=ro.xz+rd.xz*t;if(dot(h,h)<RS*RS)lk=t;}
  if(cs&&rd.y<-1e-5&&a>0.&&a<1e5){float t=(LAKE-ro.y)/rd.y;if(t>a&&t<b)lk=t;}
  int kl=1;vec3 cnL;
  if(uWn>0&&!cs){float t0=cin?0.:e;if(t0<1e5&&t0<ts&&cleft(ro,rd,t0+1e-3*(1.+t0),SEA,ct,cn,cu)){vec3 q=ro+rd*ct;if(ct<1e5&&q.y<SEA&&dot(q.xz,q.xz)>RS*RS){e=ct;kind=3;}else{e=1e6;kind=0;}}else if(cin){e=0.;}
    bool lb=ro.y<LAKE&&dot(ro.xz,ro.xz)<RS*RS;float tl=lb?0.:lk;if(tl<1e5&&tl<ts&&cleft(ro,rd,tl+1e-3*(1.+tl),LAKE,ct,cnL,cuL)){vec3 q=ro+rd*ct;if(ct<1e5&&q.y<LAKE){lk=ct;kl=3;}else lk=1e6;if(lb)cin=true;}}
  vec3 N=vec3(0.,1.,0.);float cr=0.,fall=0.,F=0.,sf=0.;vec3 surf=vec3(0.),hp=vec3(0.);if(kcn>0&&ts<9e4)col=wound(col,rd*ts,ts,vU);
  bool hitS=e<ts,hitL=lk<ts&&lk<e;
  if(hitS&&!hitL){hp=ro+rd*e;N=kind==1?seaN(hp.xz,e,-rd.y,cr):kind==3?cleftN(cn,cu,SEA,e,abs(dot(rd,cn)),fall):wallN(hp,e,fall);if(kind!=3){vec3 tl;sf=spl(hp,kind==1?hp.xz:vec2(atan(hp.z,hp.x)*RS,hp.y),tl);N=normalize(N+tl);}
    vec3 off=N-(kind==1?vec3(0,1,0):kind==3?cn:-normalize(vec3(hp.x,0.,hp.z)));vec2 du=vec2(dot(off,normalize(cross(uFwd,vec3(0,1,0)))),off.y*.6)*(.018+.55/(e+14.));
    vec2 u2=clamp(vU+du,vec2(.001),vec2(.999));float t2=distAt(u2,rd);if(t2>e){col=scn(u2);ts=t2;if(kcn>0&&ts<9e4)col=wound(col,rd*ts,ts,u2);}}
  else if(hitL){hp=ro+rd*lk;N=kl==3?cleftN(cnL,cuL,LAKE,lk,abs(dot(rd,cnL)),fall):lakeN(hp.xz,lk,-rd.y,cr);if(kl==1){vec3 tl;sf=spl(hp,hp.xz,tl);N=normalize(N+tl);}vec2 u2=clamp(vU+N.xz*(.02+.4/(lk+10.)),vec2(.001),vec2(.999));float t2=distAt(u2,rd);if(t2>lk){col=scn(u2);ts=t2;if(kcn>0&&ts<9e4)col=wound(col,rd*ts,ts,u2);}}
  bool isSky=ts>9e4;
  if(isSky){col=skyB(rd);{float w=exp(-max(rd.y,0.)*10.5)*smoothstep(5600.,4200.,uCam.y);col=mix(col,airCol(rd),w);}if(kcn>0){float rm,k=kcAir(rd*1.2e4,rm);vec3 cl=mix(airCol(vec3(rd.x,abs(rd.y)+.12,rd.z)),vec3(.035,.13,.46),smoothstep(-.05,.5,rd.y)*.72);col=mix(cl,col,k)+uSunC*vec3(.30,.28,.26)*rm*.55;
    // and the sky itself: a seam, with what is behind it
    float cr=0.,gl=0.;for(int i=0;i<kcn;i++){float W=kcN[i].w,f=dot(rd,kcD[i].xyz);if(W<=0.||f<.05||kcQ[i].w<20.)continue;float x=abs(dot(rd,kcX[i].xyz))/f/3.;if(x>=1.)continue;float d=abs(dot(rd,kcN[i].xyz)),o1=smoothstep(0.,.8,(kcE[i].w-9000.*x)/12000.)*(1.-kcP[i].w),g=(.003+.00026*W)*(1.-x*x)*o1*(1.+.35*sin(x*31.+kcQ[i].w)+.2*sin(x*83.+kcQ[i].w*3.));cr=max(cr,smoothstep(g,g*.82,d)*step(1e-4,g));gl=max(gl,(exp(-max(d-g,0.)*260.)*.8+exp(-max(d-g,0.)*38.)*.22)*o1*(1.-x*x));}
    if(gl>.002){vec3 st=darkSky(vec3(rd.x,abs(rd.y)+.02,rd.z),vec3(.004,.004,.016))*1.6;col=mix(col,st,cr)+mix(vec3(.9,.75,1.7),uSunC*.5,.35)*gl*(1.-cr);}}float s=dot(rd,uSun);col+=(1.-uNight)*(uSkyC7*vec3(11.,11.,11.)*smoothstep(.99925,.99955,s)+uSkyC7*vec3(1.2,1.15,1.1)*(.45*pow(sat(s),420.)+.22*pow(sat(s),60.)));if(uNight>0.)col=mix(col,darkSky(rd,nightSky(rd)),uNight);if(rd.y<0.)col=airCol(rd);if(uSpc>0.){vec3 r2=normalize(vec3(rd.x,abs(rd.y)+.03,rd.z)),st=darkSky(r2,nightSky(r2))*1.25,lb=mix(airCol(rd)*1.05,vec3(.020,.075,.20),smoothstep(-.01,.13,rd.y));float s2=dot(rd,uSun);vec3 sp=mix(lb,st,smoothstep(.02,.30,rd.y))+vec3(26.,23.,18.)*smoothstep(.99905,.99955,s2)+vec3(1.6,1.35,1.)*pow(sat(s2),900.)+vec3(.30,.24,.20)*pow(sat(s2),40.);col=mix(col,sp,uSpc);}}
  if(cs){ // camera inside the sea: water first, then maybe out through the wall or the surface
    float top=rd.y>1e-5?(SEA-ro.y)/rd.y:1e6;float wl=a>0.&&a<1e5?a:1e6;float x=min(top,wl);float tc=1e6;vec3 nc;
    if(uWn>0&&cleftIn(ro,rd,SEA,min(x,ts),tc,nc)){vec3 q=ro+rd*tc,n=normalize(nc+.05*vec3(textureLod(uCau,q.xy/9.+q.z/7.,1.).ba-.5,0.));float cs1=abs(dot(rd,n)),k=1.-1.77*(1.-cs1*cs1),f=1.-smoothstep(0.,.13,k)*(1.-pow(1.-sqrt(max(k,0.)),5.));vec3 rr=k<0.?rd:refract(rd,n,1.33),thru=sky(normalize(vec3(rr.x,abs(rr.y)*.6+.22,rr.z)),2.)*(1.9+1.6*textureLod(uCau,vec2(dot(q.xz,normalize(vec2(-n.z,n.x))),q.y)/23.+uTime*.01,1.).b);vec3 rc=reflect(rd,n);col=mix(thru,seaScatter(SEA-q.y,rc.y,900.)*1.1,f);ts=tc;}
    else if(x<ts){vec3 q=ro+rd*x;float c2;bool isTop=top<wl;vec3 n=isTop?seaN(q.xz,x,abs(rd.y),c2):-wallN(q,x,fall);if(!isTop){n=-n;}
      // close by, the small ripples break the window's edge into flickering pieces
      vec2 wv=vec2(0.);{float nr=smoothstep(34.,2.,x);vec2 fq=isTop?mat2(.8,.6,-.6,.8)*q.xz:vec2(atan(q.z,q.x)*RS,q.y);float S=exp2(floor(log2(clamp(x*.22,.12,24.))));vec2 s1=(textureLod(uCau,fq/(S*17.)+.31,.5).ba+textureLod(uCau,rot(.9)*fq.yx/(S*7.3)+.77,1.).ba*.8+textureLod(uCau,rot(2.1)*fq/(S*47.)+.1,0.).ba)*.75;wv=s1;vec3 tl;float ff=spl(q,isTop?q.xz:fq,tl);fall=max(fall,ff);if(isTop)n=normalize(n+vec3(s1.x,0.,s1.y)*mix(.16,.34,nr)+tl);else{vec3 m0=-normalize(vec3(q.x,0.,q.z)),u0=vec3(-m0.z,0.,m0.x);n=normalize(n+(u0*s1.x+vec3(0.,s1.y,0.))*mix(.12,.30,nr)*sign(dot(n,m0))+tl);}}
      float cosi=abs(dot(rd,n));float k=1.-1.77*(1.-cosi*cosi);float f=1.-smoothstep(0.,.13,k)*(1.-pow(1.-sqrt(max(k,0.)),5.));
      vec3 thru;if(isTop){vec3 rr=refract(rd,-n,1.33);thru=k<0.?vec3(0.):(sky(rr,0.)*2.9+vec3(40.,34.,25.)*pow(sat(dot(rr,uSun)),900.)+vec3(3.,2.5,1.8)*pow(sat(dot(rr,uSun)),40.))*clamp(1.+1.3*(wv.x*.6-wv.y*.8),.55,1.9);}
      else{vec3 c3=col;if(hitL){float d=ts-lk;c3=c3*exp(-vec3(.09,.025,.02)*d)+vec3(.02,.22,.26)*uSeaL*(1.-exp(-.03*d));c3=mix(c3,reflSky(reflect(rd,N),hp),.04+.5*pow(1.-sat(-dot(rd,N)),5.));}
        float L=(hitL?lk:min(ts,b<1e5?b:ts))-x;thru=air(c3,q,rd,min(L,9000.),lit)*1.25;f=min(f,.8);}
      vec3 rc=reflect(rd,n);if(isTop)rc.y=-abs(rc.y);vec3 inn=seaScatter(SEA-q.y,rc.y,900.)*(isTop?.72:1.1)*(.45+1.5*sat(.35+wv.x*.9-wv.y*1.1));{vec4 mr=under(q-(isTop?vec3(0.,.2,0.):vec3(0.)),rc);inn=mix(inn,mr.rgb+inn*.38,mr.a*.9);}col=mix(thru,inn,f)+ (isTop?vec3(.10,.22,.24)*sq(c2)*2.+vec3(1.1,1.35,1.4)*uFoL*fall*.8:vec3(.3,.4,.4)*fall*.4);ts=x;}
    col=inSeaCol(col,ro,rd,ts,sh);
  }else{
    float first=min(e,min(lk,ts));vec3 S=uSunC;
    if(hitL){float d=max(ts-lk,0.);vec3 q=hp;if(ts<9e4&&d<60.){vec3 B=ro+rd*ts;float sl=farSh(B+vec3(0.,2.,0.));col*=mix(1.,bedLight(B,LAKE,ts*uRes.x*1.4),.35+.65*sl);}col=col*exp(-vec3(.118,.0235,.0180)*d)+vec3(.015,.24,.28)*uSeaL*(1.-exp(-vec3(.05,.03,.03)*d))*mix(.6,1.1,cloudSh(q));
      if(ts>e){float D=e-lk;col=vec3(.015,.24,.28)*uSeaL;}
      float ff=fres(-dot(rd,N));vec3 r=reflect(rd,N);r.y=abs(r.y);vec3 rf=reflSky(r,q);if(lk<2600.){vec4 mr=mirror(q,normalize(vec3(r.x,max(r.y,.012),r.z)),lit);rf=mix(rf,mr.rgb,mr.a);}col=mix(col,rf,ff);
      float vis=farSh(q+vec3(0,3,0));col+=S*vis*(glitter(-rd,N,gRough)+pow(sat(dot(r,uSun)),24.)*.05);
      float sd=d*abs(rd.y)+textureLod(uNoise,q.xz/7.+uTime*.03,0.).r*1.2-.6;vec3 fr=textureLod(tFr,q.xz/5.1+uTime*.006,max(0.,log2(lk*uRes.x*100.))).rgb;float shore=(smoothstep(.75,.50,sd)*.55+.45*smoothstep(.30,.10,abs(sd-1.35-.25*sin(uTime*.6))))*smoothstep(.36,.62,fr.g*.7+fr.b*.3+.18*smoothstep(.5,.0,sd));col=mix(col,vec3(1.25,1.45,1.5)*uFoL*mix(.5,1.,vis),sat(shore)*.8*exp(-lk/1500.));
      if(lk<16.)col=mix(col,vec3(1.2,1.4,1.5)*uFoL*mix(.5,1.,vis),smoothstep(.22,.75,abs(fld(q.xz).x))*.55*smoothstep(.35,.6,fr.g*.6+fr.r*.5));
      if(uNight>0.&&lk<40.)col+=vec3(.05,.75,.95)*uNight*smoothstep(.02,.35,abs(fld(q.xz).x))*1.6;
      // white water where the wall seeps down into the lake
      float rr=RS-length(q.xz);float fo=exp(-rr/60.)*smoothstep(.40,.66,textureLod(uNoise,q.xz/29.+vec2(uTime*.012),0.).b*.45+fr.r*.55+.25*exp(-rr/14.)-.06);col=mix(col,vec3(1.3,1.5,1.55)*uFoL,fo*.85);col=mix(col,vec3(1.45,1.62,1.68)*uFoL*mix(.6,1.,vis),max(sf*.92,kl==3?sat(fall)*.7:0.));}
    else if(hitS){
      float w1=ts;vec3 q=hp;
      if(kind==1&&dot(ro.xz,ro.xz)>0.&&a>e&&a<1e5&&a<ts){ // over the lip: through the water, out into the valley
        vec3 q2=ro+rd*a;float L2=min(ts,b)-a;if(ts>b){float yb=ro.y+rd.y*b;col=inSeaCol(col,ro+rd*b,rd,ts-b,.4);}col=air(col,q2,rd,min(L2,9000.),lit);w1=a;}
      col=inSeaCol(col,q,rd,w1-e,sh);
      float vis=farSh(q+N*4.)*cloudSh(q);
      if(kind>=2){vec2 cq=vec2(kind==3?cu.x*1.3:atan(q.z,q.x)*RS,q.y*.75);float c1=textureLod(uNoise,cq/210.+vec2(uTime*.004,uTime*.006),max(0.,log2(e*uRes.x*2.6))).g,c2=textureLod(uNoise,cq/167.-vec2(uTime*.005,-uTime*.003),max(0.,log2(e*uRes.x*3.2))).g;float ca=smoothstep(.50,.62,min(c1,c2)+.0)*exp(-(SEA-q.y)/210.);col+=vec3(.25,.95,1.)*ca*.34*vis;}
      vec3 r=reflect(rd,N);if(kind==1)r.y=abs(r.y);float ff=fres(-dot(rd,N));
      vec3 rc=reflSky(r,q+N*2.);if(kind==2){ff=min(ff,.55);rc=mix(rc,vec3(.26,.36,.20),smoothstep(.12,-.05,r.y)*.7);}else if(kind==3){ff=min(ff,.50);rc=mix(vec3(.02,.20,.33)*uSeaL*2.2,rc,smoothstep(.05,.75,r.y));float kd=SEA-q.y;col+=vec3(.10,.85,.95)*exp(-kd/14.)*.30*vis+vec3(.02,.24,.34)*exp(-kd/120.)*.22;}
      col=mix(col,rc,ff);
      col+=S*vis*(glitter(-rd,N,gRough)*(kind==1?1.:.6)+pow(sat(dot(r,uSun)),18.)*.05);
      if(kind==1){float edge=length(q.xz)-RS;float lip=exp(-max(edge,0.)/26.)*(.35+.65*textureLod(uNoise,vec2(atan(q.z,q.x)*RS/48.,edge/60.+uTime*.09),0.).r*1.4);vec3 fr=textureLod(tFr,q.xz/31.,max(0.,log2(e*uRes.x*17.))).rgb*.6+textureLod(tFr,q.zx/8.3+uTime*.004,max(0.,log2(e*uRes.x*62.))).rgb*.4;float f2=max(smoothstep(.62,.72,cr+(fr.r-.5)*.5)*.55*exp(-e/1500.),smoothstep(.26,.52,sat(lip)*(.45+1.1*fr.g)));col=mix(col,vec3(1.45,1.62,1.68)*uFoL*mix(.65,1.12,vis),sat(f2)*.8);
        col+=vec3(.02,.20,.20)*cr*.5*vis;}
      else col=mix(col,vec3(1.35,1.62,1.72)*uFoL*mix(.72,1.1,vis),sat(fall)*.66);col=mix(col,vec3(1.45,1.64,1.70)*uFoL*mix(.65,1.1,vis),sf*.92);
    }
    if(ro.y<LAKE&&dot(ro.xz,ro.xz)<RS*RS&&!cin){ // looking out from under the lake
      float up=rd.y>1e-5?(LAKE-ro.y)/rd.y:1e6;float L=min(min(up,ts),b);vec3 sc=uSeaL*vec3(.02,.34,.42)*mix(.75,1.3,sat(rd.y+.5));
      if(up<=L+1e-3&&up<1e5){vec3 q=ro+rd*up;float c2;vec3 n=seaN(q.xz*1.7,up,abs(rd.y),c2);float ci=dot(rd,n);float k2=1.-1.77*(1.-ci*ci);float f=k2<0.?1.:mix(.03,1.,pow(sat(1.-sqrt(k2)),4.));vec3 thru=isSky&&!hitS?(k2<0.?sc:sky(refract(rd,-n,1.33),1.)):air(col,q,rd,min(first,14000.),lit);col=mix(thru,sc*1.3,f);}
      col=col*exp(-vec3(.085,.022,.018)*L)+sc*(1.-exp(-vec3(.05,.03,.03)*L));}
    else if(!isSky||hitS||hitL)col=air(col,ro,rd,min(first,14000.),lit);
    else col=mix(col,air(col,ro,rd,2400.,lit),.75*smoothstep(.5,.0,abs(rd.y)));
  }
  // the farthest lands go over into the sky, evenly: how far along, each point has written beside its normal (64 and up). The clouds behind them do the same
  if(!isSky&&!hitS&&!hitL&&!cs){float k=(texelFetch(tN,ivec2(gl_FragCoord.xy),0).b*255.-64.)/190.;if(k>0.){vec3 s=skyB(rd);s=mix(s,airCol(rd),exp(-max(rd.y,0.)*10.5)*smoothstep(5600.,4200.,uCam.y));if(rd.y<0.)s=airCol(rd);if(uNight>0.)s=mix(s,darkSky(rd,nightSky(rd)),uNight);col=mix(col,s,min(k,1.));}}
  float zd=min(ts,6e4);if(cs)zd=-min(zd,6e4);else if(hitL)zd=-lk;else if(hitS)zd=-min(e,6e4);
  if(bad(vec4(col,zd))){col=vec3(.3,.4,.5);zd=bad(zd)?6e4:zd;}o=vec4(clamp(col,vec3(0.),vec3(400.)),zd);}`;

// ---- small picture in, sharp picture out. In the manner of FSR 2: every frame looks through a slightly shifted grid, the last
// pictures are carried to where things are now, checked against the new samples, and averaged at full size.
const NM = 32;
const TAA = RAY + /* glsl */`uniform sampler2D tCur,tHi;uniform vec2 uJ;uniform mat4 uPV;uniform mat4 uMo[${NM}];uniform float uReset,uUp;
vec3 enc(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25)));}
vec3 dec(vec3 y){float t=y.x-y.z;vec3 c=max(vec3(t+y.y,y.x+y.z,t-y.y),0.);return c/max(1.-max(c.r,max(c.g,c.b)),.0026);}
vec4 hist(vec2 u){vec2 S=vec2(textureSize(tHi,0)),p=u*S,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w;vec2 a=(c-1.)/S,b=(c+o)/S,d=(c+2.)/S;
  vec4 r=textureLod(tHi,vec2(b.x,a.y),0.)*(w.x*w0.y)+textureLod(tHi,vec2(a.x,b.y),0.)*(w0.x*w.y)+textureLod(tHi,b,0.)*(w.x*w.y)+textureLod(tHi,vec2(d.x,b.y),0.)*(w3.x*w.y)+textureLod(tHi,vec2(b.x,d.y),0.)*(w.x*w3.y);return r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y);}
void main(){ivec2 S=textureSize(tCur,0);vec2 R0=vec2(S),p=vU*R0+uJ;ivec2 c=ivec2(floor(p));vec3 m=vec3(0.),q=vec3(0.),sum=vec3(0.),soft=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float ws=0.,wt=0.,best=0.,zd=1e9,wet=0.;ivec2 zc=c;float K=2.2*mix(1.,uUp*uUp,.55);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 t=clamp(c+ivec2(i,j),ivec2(0),S-1);vec4 s=texelFetch(tCur,t,0);if(bad(s))s=vec4(.3,.4,.5,6e4);vec3 y=enc(max(s.rgb,0.));vec2 d=vec2(c+ivec2(i,j))+.5-p;float dd=dot(d,d),w=exp(-dd*K),w2=exp(-dd*1.25);sum+=y*w;ws+=w;soft+=y*w2;wt+=w2;best=max(best,w);m+=y;q+=y*y;lo=min(lo,y);hi=max(hi,y);if(abs(s.a)<zd){zd=abs(s.a);zc=t;wet=step(s.a,0.);}}
  vec3 cur=sum/ws;m/=9.;vec3 sg=sqrt(max(q/9.-m*m,0.));
  vec2 uz=(vec2(zc)+.5)/R0;vec3 P=rayDir(uz)*zd;int id=int(texelFetch(tN,zc,0).b*255.+.5);if(wet>.5||id>=${NM})id=0;vec4 h=uPV*(uMo[id]*vec4(P,1.));vec2 mv=h.xy/h.w*.5+.5-(uz-uJ/R0);vec2 u=vU+mv;
  float n=0.;vec3 H=cur;if(uReset<.5&&h.w>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){vec4 hh=hist(u);if(bad(hh)){hh=vec4(cur,0.);}else n=min(textureLod(tHi,u,0.).a,24.);float px=length(mv*vec2(textureSize(tHi,0)));float still=1.-sat(px*1.5),fa=smoothstep(700.,3200.,zd)*(1.-wet);
    vec3 y=hh.rgb,ex=sg*mix(mix(1.15,1.75,fa),1.9,still)+.0015;vec3 a=max(m-ex,mix(lo,m-ex,still)),b=min(m+ex,mix(hi,m+ex,still));vec3 ce=.5*(a+b),he=.5*(b-a)+1e-4,v=y-ce;vec3 r=abs(v/he);float k=max(r.x,max(r.y,r.z));if(k>1.){y=ce+v/k;n*=mix(1.,.30,sat((k-1.)*.6));}
    H=y;n=min(n,mix(mix(mix(9.,15.,fa),mix(16.,22.,fa),still),4.,wet*.8));}
  cur=mix(soft/wt,cur,sat(n*.22)); // little to go on yet: prefer smooth to blocky
  float conf=max(best,.06);float al=conf/(n+conf);o=vec4(mix(H,cur,al),min(n+conf,24.));if(bad(o))o=vec4(bad(vec4(cur,0.))?vec3(.3,0.,0.):cur,.1);}`;

// how far the random number of every pixel moves on from one frame to the next. The eye of the picture wanders in a round of N places; if the
// numbers came round again in step with it (golden ratio: every 8, 13 or 21), the same pixel would always see the same number from the same
// place, and what is thinned out by it would stand there as a chessboard for ever. So: even over a few frames, and golden from round to round
const STR = []; const stride = N => STR[N] ||= (() => { let best = 9, a = .618; for (let m = 0; m < N; m++) { const s = (m + .61803399) / N; let c = 0; for (const L of [3, 5, 8, 13, 21]) { const q = Array.from({ length: L }, (_, i) => i * s % 1).sort((x, y) => x - y); let g = q[0] + 1 - q[L - 1]; for (let i = 1; i < L; i++) g = Math.max(g, q[i] - q[i - 1]); c = Math.max(c, g * L); } if (c < best) { best = c; a = s; } } return a; })();

export class Pipeline {
  constructor(r, scene, over, cam) { this.r = r; this.rev = !!r.extensions.get('EXT_clip_control'); this.scene = scene; this.over = over; this.back = new THREE.Scene(); this.top = new THREE.Scene(); this.topS = new THREE.Vector2(1, 1); /* drawn last, sharp, on the finished picture */ this.cam = cam; this.u = { tC: { value: null }, tD: { value: null }, tV: { value: null }, tN: { value: null }, uInk: { value: 1.2 }, uAO: { value: 0 }, uLn: { value: 0 }, tSa: { value: null }, tSb: { value: null }, tFr: { value: null }, uWv: { value: 0 }, uVP: { value: new THREE.Matrix4() }, uInkC: { value: new THREE.Vector4(.004, .008, .028, .9) }, uSkyC7: { value: G.uSkyC.value[7] }, tV0: { value: null }, tS0: { value: null }, uRev: { value: +this.rev }, uRF: { value: V(0, 0, 1) }, uRX: { value: V(1, 0, 0) }, uRY: { value: V(0, 1, 0) }, uRes: { value: new THREE.Vector2() }, uNear: { value: .2 }, uFar: { value: 60000 }, uFwd: { value: V(0, 0, 1) }, uUnder: { value: 0 }, tCur: { value: null }, tHi: { value: null }, uJ: { value: new THREE.Vector2() }, uPV: { value: new THREE.Matrix4() }, uMo: { value: Array.from({ length: NM }, () => new THREE.Matrix4()) }, uReset: { value: 1 }, uUp: { value: 1 }, uSpl: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, -1e4)) }, uSplR: { value: Array.from({ length: 10 }, () => new THREE.Vector2()) } }; this.movers = []; this.fi = 0; this.pcam = V(0, 0, 0); this.pview = new THREE.Matrix4(); this.pproj = new THREE.Matrix4(); this.sharp = .8; this.taaOn = true; this.taa = fs(TAA, this.u);
    { const f = new THREE.DataTexture(new Uint8Array([120, 110, 120, 255]), 1, 1); f.needsUpdate = true; this.u.tFr.value = f; new THREE.TextureLoader().load('tex/froth.webp', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; this.u.tFr.value = t; }, undefined, () => { }); }
    if (r.extensions.has('EXT_color_buffer_float')) { this.wa = createSpectrum(r, 128); this.wb = createSpectrum(r, 128, 77031); this.u.tSa.value = this.wa.texture; this.u.tSb.value = this.wb.texture; this.u.uWv.value = 1; } else this.u.tSa.value = this.u.tSb.value = this.u.tFr.value;
    this.vol = fs(VOL, this.u, { defines: { NA: 8 } }); this.comp = fs(COMP, this.u);
    this.bu = { tS: { value: null }, uT: { value: new THREE.Vector2() }, uK: { value: 0 } };
    this.down = fs(`uniform sampler2D tS;uniform vec2 uT;uniform float uK;vec4 g(vec2 u){vec4 y=textureLod(tS,u,0.);if(bad(y))return vec4(0.);if(uK<=0.)return y;float t=y.x-y.z;vec3 c=clamp(vec3(t+y.y,y.x+y.z,t-y.y),0.,.9974);c/=1.-max(c.r,max(c.g,c.b));return vec4(c,log2(max(dot(c,vec3(.3,.59,.11)),.004)));}
      void main(){vec4 c=g(vU)*.5+(g(vU+uT)+g(vU-uT)+g(vU+vec2(uT.x,-uT.y))+g(vU+vec2(-uT.x,uT.y)))*.125;if(uK>0.){c.rgb=min(c.rgb,vec3(30.));float l=max(c.r,max(c.g,c.b));c.rgb*=smoothstep(uK,uK*2.4,l);}o=c;}`, this.bu);
    this.up = fs(`uniform sampler2D tS;uniform vec2 uT;uniform float uK;void main(){vec3 c=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)c+=textureLod(tS,vU+vec2(i,j)*uT,0.).rgb*float((2-abs(i))*(2-abs(j)));o=vec4(c/16.,1.);}`, this.bu, { blending: THREE.AdditiveBlending, transparent: true });
    this.fu = { uFlash: { value: 0 }, tP: { value: null }, tT: { value: null }, uPt: { value: new THREE.Vector4(0, 0, 0, 0) }, uPs: { value: new THREE.Vector4(0, 0, 0, 0) }, uGs: { value: new THREE.Vector4(1, 1, 1, 0) }, uGh: { value: new THREE.Vector4(1, 1, 1, 0) }, uDim: { value: 0 }, uImp: { value: new THREE.Vector4(.5, .5, 0, 0) }, uLin: { value: new THREE.Vector4(.5, .5, 0, 0) }, uFold: { value: new THREE.Vector4(.5, .5, 0, 0) }, uShk: { value: new THREE.Vector4(.5, .5, 0, 0) }, uTear: { value: new THREE.Vector4(.5, .5, 0, 0) }, uSli: { value: new THREE.Vector4(.5, .5, 0, 0) }, uSlb: { value: 0 }, uSlp: { value: new THREE.Vector4(0, 60, 0, 0) }, uShp: { value: .8 }, tE: { value: null }, uLoc: { value: 1 }, tS: { value: null }, tB: { value: null }, uE: { value: .43 }, uLA: { value: 0 }, uBars: { value: 0 }, uUn: this.u.uUnder, uSpd: { value: 0 }, uGrey: { value: 0 }, uFade: { value: 1 }, uAsp: { value: 1.7 }, uGr: { value: new THREE.Vector4(1.08, .25, .24, 0) }, uLo: { value: new THREE.Vector3(.010, .018, .045) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uBl: { value: .15 } };
    this.fin = fs(`uniform vec4 uSli,uSlp;uniform float uSlb;vec2 vC;vec2 vU0(){return vU;}
#define vU vC
uniform sampler2D tS,tB;uniform float uLA,uE,uBars,uUn,uSpd,uGrey,uFade,uAsp,uBl;uniform vec4 uGr;uniform vec3 uLo,uHi;
      vec3 dec(vec3 y){float t=y.x-y.z;return clamp(vec3(t+y.y,y.x+y.z,t-y.y),0.,.9974);} vec3 lin(vec3 c){return c/(1.-max(c.r,max(c.g,c.b)));}
      uniform sampler2D tP,tT;uniform vec4 uPt,uPs,uGs,uGh; // uPt: paint, bristle relief, paper, wash; uPs: tone steps, step weight, paper white, ink pooling
      float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);} float paper(vec2 p){return vn(p/1.9)*.34+vn(p.yx/4.3+31.)*.33+vn(p/9.7+vec2(p.y,p.x)*.03+7.)*.33;}
      vec3 S(vec2 u){return lin(dec(uPt.x>0.?mix(textureLod(tS,u,0.).rgb,textureLod(tP,u,0.).rgb,uPt.x):textureLod(tS,u,0.).rgb));} vec3 F(ivec2 p){return dec(texelFetch(tS,clamp(p,ivec2(0),textureSize(tS,0)-1),0).rgb);}
      ${HEROFIN}
      uniform vec4 uShk,uImp,uLin,uFold,uTear; uniform float uShp,uLoc,uFlash,uDim;uniform sampler2D tE;
      // eyes adapt by region: bright snow is held back, dark woods are opened up
      float eye(vec2 u){vec2 e=.75/vec2(textureSize(tE,0));float a=textureLod(tE,u,0.).a*.4+.15*(textureLod(tE,u+e,0.).a+textureLod(tE,u-e,0.).a+textureLod(tE,u+vec2(e.x,-e.y),0.).a+textureLod(tE,u+vec2(-e.x,e.y),0.).a);return clamp(exp2((-1.1-a)*.30*uLoc),.52,1.42);}
      // edge-aware sharpening after AMD FidelityFX RCAS (MIT)
      vec3 crisp(ivec2 p){vec3 e=F(p),b=F(p+ivec2(0,-1)),d=F(p+ivec2(-1,0)),f=F(p+ivec2(1,0)),h=F(p+ivec2(0,1));vec3 mn=min(min(b,d),min(f,h)),mx=max(max(b,d),max(f,h));vec3 a=mn/max(4.*mx,1e-4),z=(1.-mx)/min(4.*mn-4.,-1e-4);vec3 l=max(-a,z);float k=max(-.1875,min(max(l.r,max(l.g,l.b)),0.))*uShp;return lin(clamp((k*(b+d+f+h)+e)/(4.*k+1.),0.,.9974));}
      vec3 tone(vec3 x){x*=uE;float l0=dot(x,vec3(.25,.65,.1));x=mix(vec3(l0),x,mix(uGr.x,.86,smoothstep(.35,2.4,l0)));x=max(x,.5*(x+sqrt(x*x+l0*l0*.10)));vec3 a=x*(2.51*x+.03),b=x*(2.43*x+.59)+.14;return sat(a/b);}
      void main(){vC=vU0();float slD=1e3,slS=0.;if(uSli.w!=0.){vec2 as=vec2(uAsp,1.),d=vec2(cos(uSli.z),sin(uSli.z)),q=(vC-uSli.xy)*as;slD=dot(q,vec2(-d.y,d.x));slS=slD<0.?-1.:1.;if(uSli.w>0.){vC=(vC-.5)*(1.-.052*min(uSli.w,1.3))+.5;vC-=(d*slS*.040+vec2(-d.y,d.x)*slS*.006)*uSli.w/as;vC=clamp(vC,vec2(.001),vec2(.999));}}vec2 px=1./vec2(textureSize(tS,0));vec2 c2=vU-.5;
        vec2 u=vU;if(uUn>0.)u+=vec2(sin(vU.y*17.+uTime*1.3),cos(vU.x*15.+uTime*1.1))*.0012*uUn;
        vec3 c=uUn>0.?S(u):crisp(ivec2(gl_FragCoord.xy));if(uPt.x>0.&&uUn<=0.){vec2 S0=vec2(textureSize(tP,0)),p=vU*S0-.5,f=fract(p);f=f*f*(3.-2.*f);c=mix(c,lin(dec(textureLod(tP,(floor(p)+.5+f)/S0,0.).rgb)),uPt.x);}
        if(uShk.w>0.){vec2 d=(vU-uShk.xy)*vec2(uAsp,1.);float l=length(d),k=exp(-sq((l-uShk.z)/(.035+.20*uShk.z)))*uShk.w;if(k>.004)c=S(u-d/max(l,1e-4)/vec2(uAsp,1.)*k*.055);}
        if(uFold.z>.004){vec2 as=vec2(uAsp,1.),d=(vU-uFold.xy)*as;float l=length(d),z=uFold.z,t=uFold.w,an=atan(d.y,d.x);vec2 dr=d/max(l,1e-3)/as;float q=l*.34*exp(-l*l*10.)+.05*smoothstep(.2,.9,l)*sin(l*7.-t*5.);q+=sin(l*44.-t*21.)*.0042*smoothstep(.05,.3,l)+sin(an*5.+l*11.-t*4.)*.006*smoothstep(.12,.6,l);float ce=floor(an*2.2+l*2.),h=h11(ce+floor(t*7.)*3.)-.5;q+=h*.030*smoothstep(.30,.95,l);vec2 w=vU-dr*q*z,s=dr*.010*z*smoothstep(.05,.7,l);vec3 f=vec3(S(w+s).r,S(w).g,S(w-s).b);c=mix(c,f,smoothstep(.0,.25,z));c+=vec3(.30,.16,.62)*z*smoothstep(.45,1.05,l)*(.35+.65*pow(.5+.5*sin(l*22.-t*16.),6.))*.35;}
        // more than he should: the picture is a sheet, and it tears. Shards slip, strips jump, and through some holes there is nothing, with stars in it
        if(uTear.z>.004){float k=min(uTear.z,1.),kk=max(uTear.z-1.,0.),t=uTear.w;vec2 as=vec2(uAsp,1.),d=(vU-uTear.xy)*as;float l=length(d),s0=floor(t*(2.5+5.*k+6.*kk)),s1=floor(t*19.);
          float tw=k*(.055*sin(t*3.1)+.04*sin(t*7.7))*exp(-l*l*2.2)+kk*.16*sin(t*11.+l*9.)*exp(-l*1.6);vec2 dd=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*d*(1.+.05*k*sin(t*5.3)*exp(-l*3.));
          vec2 q=d*(2.7+1.6*h11(floor(t*1.3)))+(vec2(texture(uNoise,d*.55+t*.008).r,texture(uNoise,d*.55+.5-t*.006).b)-.5)*(1.6+1.2*kk);vec2 ip=floor(q),fp=q-ip,id=ip;float f1=9.,f2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),r=g+vec2(h21(ip+g),h21(ip+g+31.7))-fp;float e=dot(r,r);if(e<f1){f2=f1;f1=e;id=ip+g;}else if(e<f2)f2=e;}
          float bd=sqrt(f2)-sqrt(f1),gate=smoothstep(.07,.34,l),h=h21(id+floor(s0*.4)*1.3),g=h21(id*1.7+s0*.77),on=step(1.-(.03+.27*k*k+.26*kk)*gate*smoothstep(.12,.45,k),h);vec2 off=(vec2(h21(id+3.1+s0),h21(id+9.2+s0))-.5)*(.03+.09*k+.14*kk)*on;
          float yb=floor((vU.y+.012*(texture(uNoise,vec2(vU.x*1.7,t)).r-.5))*mix(12.,44.,h11(s1*.31))),rp=step(1.-.10*k*k-.18*kk,h11(yb*3.17+s1))*gate;off.x+=(h11(yb*1.9+s1)-.5)*.20*k*rp;
          vec2 u=uTear.xy+dd/as+off;float ca=(.0015+.010*k*k+.016*kk)*(.4+l)*(1.+2.*on);vec2 cd=d/max(l,1e-3)/as*ca;c=vec3(S(u+cd).r,S(u).g,S(u-cd).b);
          float lu=dot(c,vec3(.3,.6,.1));vec3 red=mix(vec3(.012,.0,.02),mix(vec3(.85,.03,.09),vec3(1.5,1.05,1.1),smoothstep(.75,.95,lu)),smoothstep(.30,.36,lu+(texture(uNoise,u*3.).b-.5)*.25));c=mix(c,red,on*step(.66-.2*kk,g));c=mix(c,max(vec3(.9,.95,1.)-c,0.),rp*step(.7,h11(yb+s1*.7))*.8*k);
          float hole=on*step(g,.12+.16*k+.10*kk);if(hole>0.){vec2 w=(vU-.5)*as*1.7+vec2(t*.012,-t*.007)+d*.25;vec3 v=vec3(.008,.002,.018)+vec3(.55,.03,.20)*pow(texture(uNoise,w*.35).r,3.)*1.3+vec3(.10,.05,.60)*pow(texture(uNoise,w*.6+.3).b,3.);vec2 sc=floor(w*70.);float st=h21(sc);v+=vec3(1.4,1.2,1.7)*step(.985,st)*smoothstep(.45,.1,length(fract(w*70.)-.5));c=v;}
          float ed=smoothstep(.055+.05*kk,.0,bd)*smoothstep(.15,.5,k)*gate*max(on,step(.62,h)*.7);c=mix(c,vec3(.0,.0,.008),smoothstep(.35,.7,ed));c+=vec3(1.7,.10,.22)*smoothstep(.0,.4,ed)*smoothstep(.75,.35,ed)*(.7+kk);}
        if(uSpd>0.){float r=dot(c2,c2);vec3 s=c;for(int i=1;i<6;i++)s+=S(u-c2*float(i)*.012*uSpd*r*4.);c=s/6.;}
        vec3 gl=textureLod(tB,vU,0.).rgb;c+=gl*uBl;{vec2 k_=vC;vC=vU0();c=setHero(c);vC=k_;}c+=uFlash;
        // held time: colour drains outward from the middle; only what burns keeps its own
        float gy=0.;if(uGrey>0.){float mx1=max(c.r,max(c.g,c.b)),mn1=min(c.r,min(c.g,c.b)),r1=length(c2*vec2(uAsp,1.));gy=smoothstep(0.,.35,uGrey*1.6-r1)*(1.-smoothstep(2.4,5.,mx1)*smoothstep(.35,.7,(mx1-mn1)/max(mx1,1e-3)));float rim=smoothstep(.0,.12,uGrey*1.6-r1)*smoothstep(.34,.12,uGrey*1.6-r1)*step(uGrey,.96);gy*=1.-.85*gHA;float g1=dot(c,vec3(.32,.55,.13));c=mix(c,g1*vec3(.90,.97,1.06)*.86,gy*.88)+vec3(.55,.75,.9)*rim*.35;}
        // a breath before something strong: the day itself stands back
        if(uDim>0.){float r2=length(c2*vec2(uAsp,1.));c*=mix(vec3(1.),vec3(.20,.27,.46)*mix(1.5,.55,smoothstep(.1,.9,r2)),uDim*(1.-.75*smoothstep(3.,8.,max(c.r,c.g)))*(1.-.8*gHA));}
        if(uSli.w>0.){float w=abs(slD),g=.0045*uSli.w;c=mix(c,vec3(.004,.002,.012),smoothstep(g*1.35,g*.8,w)*(1.-gHA));c+=(mix(vec3(3.4,3.1,4.4),uSlp.w>1.5?vec3(6.,1.1,.4):vec3(4.8,3.5,1.6),min(uSlp.w,1.))*exp(-sq((w-g*1.5)/(g*.5+.0006)))*(.16+.84*uSlb)+mix(vec3(.75,.32,1.9),uSlp.w>1.5?vec3(2.,.12,.05):vec3(1.7,1.0,.25),min(uSlp.w,1.))*exp(-w*46.)*.6*uSlb)*uSli.w*(1.-gHA)*(slS>0.?1.:.55);c*=1.+.10*slS*uSli.w*exp(-w*3.);}
        else if(uSli.w<0.){vec2 q=(vC-uSli.xy)*vec2(uAsp,1.);float w=abs(slD),al=abs(dot(q,vec2(cos(uSli.z),sin(uSli.z)))),k=-uSli.w,z=zl(texelFetch(tD,ivec2(vC*vec2(textureSize(tD,0))),0).r),in_=smoothstep(uSlp.y*1.08,uSlp.y*.92,z);
          vec3 lc=mix(vec3(1.05,.75,2.4),vec3(3.2,2.2,.7),uSlp.z);float ln=(exp(-w*1300.)*1.1+exp(-w*170.)*.12)*(1.-.97*gHA)*smoothstep(1.1*k+.10,.85*k,al);c+=lc*ln*mix(.16,1.,max(in_,uSlp.z*.8));
          // two lights run in along it and meet when the thing hums
          float ph=uSlp.x,x0=(1.-ph)*.62,dl=length(vec2(al-x0,w*1.6));c+=lc*(exp(-dl*dl*52000.)*2.4+exp(-dl*90.)*.28+exp(-w*900.)*smoothstep(.16,.0,al-x0)*step(x0,al)*.8)*smoothstep(.05,.35,ph)*k;
          float hb=uSlp.w,rr=length(q);c+=lc*hb*(exp(-abs(rr-.05-.10*(1.-hb))*130.)*.55+exp(-rr*26.)*.5);c+=lc*exp(-abs(rr-.052)*520.)*.10*k;}
        c=tone(c*eye(vU));c=mix(c,c*c*(3.-2.*c),uGr.y*(1.-.45*gy));c*=1.-gy*.35*smoothstep(.12,.55,dot(c2,c2));
        // speed, drawn: thin strokes that run out from where he is going
        if(uLin.z>0.){vec2 d=(vU-uLin.xy)*vec2(uAsp,1.);float l=length(d),an=atan(d.y,d.x)*30.,cell=floor(an);for(int i=0;i<2;i++){float id=cell+float(i)*61.,fr=abs(fract(an)-.5+.25*float(i))*2.,t=uLin.w*(3.2+2.*h11(id))+h11(id+7.)*9.,sg=fract(t),on=step(.62,h11(id+floor(t)*13.));float a=on*smoothstep(1.,.2,fr*1.3)*smoothstep(sg*1.5,sg*1.5+.10,l)*smoothstep(sg*1.5+.62,sg*1.5+.15,l)*smoothstep(.22,.62,l)*(1.-sg);c+=vec3(.80,.92,1.)*a*uLin.z*.42;}}
        // the instant of impact: for two or three frames only ink and paper
        if(uImp.z>0.){float lu=dot(c,vec3(.3,.6,.1));vec2 d=(vU-uImp.xy)*vec2(uAsp,1.);float l=length(d),an=atan(d.y,d.x);float ry=h11(floor(an*46.))*.65+h11(floor(an*17.)+3.)*.35;float ink=smoothstep(-.03,.03,lu*.62-.46+(ry-.52)*1.25*smoothstep(.14,.80,l)-.5*smoothstep(.22,.05,l));c=mix(c,mix(vec3(.010,.016,.045),uImp.w>.5?vec3(.95,.70,.34):vec3(.70,.80,.84),max(ink,gHA*.9)),uImp.z*.90);}
        c=max(c,vec3(0.))*uHi;c=max(c,uLo*(1.-c));c*=1.-uGr.z*pow(dot(c2,c2)*1.7,1.4);
        // the hand that paints it: limited steps of tone, cool darks and warm lights, bristles, paper
        {float l=dot(c,vec3(.25,.65,.1));if(uPs.y>0.){float g=sqrt(max(l,1e-5))*uPs.x,q=(floor(g)+smoothstep(.5-mix(.40,.07,uPs.y),.5+mix(.40,.07,uPs.y),fract(g)))/uPs.x;c*=mix(1.,q*q/max(l,1e-4),uPs.y*(1.-.8*gHA));}
        if(uPs.z>0.){float gr=sat((c.g-max(c.r,c.b))/max(c.g,1e-3))*uPs.z;c.r+=gr*c.g*.20;c=mix(c,vec3(dot(c,vec3(.25,.65,.1)))*vec3(1.02,1.,.92),gr*.55);}
        float hl=smoothstep(.0,.75,sqrt(l));c*=mix(uGs.rgb,uGh.rgb,hl);c=mix(c,uGs.rgb*.10,uGs.w*(1.-hl)*(1.-hl)*(1.-.6*gHA));c=mix(c,vec3(.95,.93,.88),uGh.w*smoothstep(.55,1.,l));
        if(uPt.y+uPt.z+uPt.w>0.){vec2 px2=gl_FragCoord.xy*900./vec2(textureSize(tS,0)).y;float pg=paper(px2);if(uPt.y>0.){vec2 e2=1./vec2(textureSize(tP,0));float b0=textureLod(tP,vU,0.).a,b1=textureLod(tP,vU+e2*vec2(1.,-1.),0.).a;c*=1.+((b0-.5)*.9+(b0-b1)*3.2)*uPt.y*(1.-.85*gHA);}
          if(uPt.w>0.){vec3 T=textureLod(tT,vU,0.).rgb;float ed=smoothstep(.0,.05,sqrt(T.x+T.y));c*=1.-uPt.w*ed*.42*(1.-l)*(1.-.7*gHA);c=mix(c,c*(.80+.45*pg),uPt.w*.8);}
          c*=1.+(pg-.5)*uPt.z;}}
        c=pow(max(c,vec3(0.)),vec3(1./2.2));
        c+=(ign(gl_FragCoord.xy)-.5)/255.+(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*uGr.w;
        float bar=step(abs(c2.y),.5-uBars*.105);c*=bar;o=vec4(c*uFade,1.);}`, this.fu);
  }
  // ow x oh: what the screen gets; k: how much of it is really drawn each frame
  resize(ow, oh, k) { const mkRT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
    if (this.ow !== ow || this.oh !== oh) { this.ow = ow; this.oh = oh; this.w = 0; for (const t of [...(this.hi || []), ...(this.bl || [])]) t.dispose(); this.hi = [mkRT(ow, oh), mkRT(ow, oh)]; this.bl = []; let x = ow / 2, y = oh / 2; for (let i = 0; i < 6; i++) { this.bl.push(mkRT(x, y)); x /= 2; y /= 2; } this.u.uReset.value = 1; this.fu.tB.value = this.bl[0].texture; this.fu.tE.value = this.bl[5].texture; this.fu.uAsp.value = ow / oh; }
    const w = Math.max(2, Math.round(ow * k)), h = Math.max(2, Math.round(oh * k)); if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const t of [this.a, this.b, this.v]) t?.dispose(); this.a?.depthTexture?.dispose();
    this.a = mkRT(w, h, { depthBuffer: true, count: 2 }); for (const t of this.a.textures) t.minFilter = t.magFilter = THREE.NearestFilter; this.a.textures[0].minFilter = this.a.textures[0].magFilter = THREE.LinearFilter; this.a.textures[1].type = THREE.UnsignedByteType; this.a.depthTexture = new THREE.DepthTexture(w, h, this.rev ? THREE.FloatType : THREE.UnsignedIntType); this.b = mkRT(w, h); this.clouds?.resize(w, h); this.v = mkRT(w / 2, h / 2);
    const u = this.u; u.tN.value = this.a.textures[1]; u.tC.value = this.a.textures[0]; u.uInk.value = Math.max(.9, h / 820) * (this.inkW || 1); u.tD.value = this.a.depthTexture; u.tV.value = this.v.texture; u.tCur.value = this.b.texture; u.uUp.value = ow / w; G.uMip.value = .75 * w / ow; }
  // carry the giants' pixels along: a slot per mover, each with a function that returns its matrix now
  mover(get, mats) { const k = this.movers.length + 2; this.movers.push({ get, prev: new THREE.Matrix4().makeScale(0, 0, 0) }); for (const m of mats) m.uniforms.uMv = { value: k }; return k; }
  motion(hero) { const { u, cam } = this, C = cam.position, P = this.pcam, M = u.uMo.value, D = this.mt ||= new THREE.Matrix4(), I = this.mi ||= new THREE.Matrix4(); const rel = m => { const e = m.elements, x = e[0] * C.x + e[4] * C.y + e[8] * C.z + e[12] - P.x, y = e[1] * C.x + e[5] * C.y + e[9] * C.z + e[13] - P.y, z = e[2] * C.x + e[6] * C.y + e[10] * C.z + e[14] - P.z; e[12] = x; e[13] = y; e[14] = z; return m; };
    rel(M[0].identity()); M[1].identity(); if (hero) { this.ph ||= hero.clone(); M[1].setPosition(this.ph.x - hero.x, this.ph.y - hero.y, this.ph.z - hero.z); this.ph.copy(hero); } rel(M[1]);
    this.movers.forEach((q, i) => { const m = q.get(), T = M[i + 2]; if (!T) return; const ok = q.prev.elements[0] || q.prev.elements[1] || q.prev.elements[2]; if (ok) T.multiplyMatrices(q.prev, I.copy(m).invert()); else T.identity(); rel(T); q.prev.copy(m); });
    this.pview.setPosition(0, 0, 0); u.uPV.value.multiplyMatrices(this.pproj, this.pview); if (C.distanceTo(P) > 60) u.uReset.value = 1; }
  // what stands outside the picture is not sent to be drawn at all
  unseen(cam) { this.hid ||= []; if (this.only) for (const o of this.scene.children) if (o.visible && !this.only(o)) { o.visible = false; this.hid.push(o); } if (this.off?.cull) { this.forest?.view(() => true, cam.position.x, cam.position.z); return; } const m = cam.matrixWorld.elements, ex = m[12], ey = m[13], ez = m[14], fx = -m[8], fy = -m[9], fz = -m[10], t = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), th = Math.atan(t * Math.hypot(1, cam.aspect)) + .03, cs = Math.cos(th), sn = Math.sin(th); this.see = (x, y, z, r) => { const dx = x - ex, dy = y - ey, dz = z - ez, s = dx * fx + dy * fy + dz * fz, q2 = dx * dx + dy * dy + dz * dz - s * s; if (s < -r) return false; return Math.sqrt(Math.max(0, q2)) * cs - s * sn < r; };
    for (const o of this.scene.children) { const b = o.userData.bs; if (!b || !o.visible) continue; if (!this.see(b[0].x, b[0].y, b[0].z, b[1] * 1.12 + 12)) { o.visible = false; this.hid.push(o); } } if (!this.asked) { this.asked = []; this.scene.traverse(o => { if (o.userData.bq) this.asked.push(o); }); this.lods = []; this.scene.traverse(o => { if (o.userData.lod) this.lods.push(o); }); } for (const o of this.lods) farther(o, ex, ey, ez); for (const o of this.asked) if (o.visible && !o.userData.bq(this.see, 0)) { o.visible = false; this.hid.push(o); } this.forest?.view(this.see, ex, ez); }
  render(hero) { const { r, cam, u } = this; cam.updateMatrixWorld(); const off = this.off || {}; if (this.wa && !off.waves) { const t = G.uTime.value; this.wa.update(t); this.wb.update(t / 4.69 + 40); }
    this.motion(hero); this.hero?.(cam); this.pview.copy(cam.matrixWorldInverse); this.pproj.copy(cam.projectionMatrix); this.pcam.copy(cam.position);
    const e = cam.projectionMatrix.elements, e8 = e[8], e9 = e[9]; if (this.taaOn) { const N = Math.min(48, Math.ceil(8 * u.uUp.value ** 2)); const i = this.fi = (this.fi + 1) % N, hal = (k, b) => { let f = 1, q = 0; while (k > 0) { f /= b; q += f * (k % b); k = k / b | 0; } return q; }; u.uJ.value.set(hal(i + 1, 2) - .5, hal(i + 1, 3) - .5); this.jk = ((this.jk || 0) + 1) % 75025; G.uJit.value = this.jk * stride(N) % 1 / .61803399; } else { u.uJ.value.set(0, 0); G.uJit.value = 0; } e[8] = e8 - 2 * u.uJ.value.x / this.w; e[9] = e9 - 2 * u.uJ.value.y / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    u.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uNear.value = cam.near; u.uFar.value = cam.far; cam.getWorldDirection(u.uFwd.value); { const m = cam.matrixWorld.elements; u.uRX.value.set(m[0], m[1], m[2]).divideScalar(e[0]); u.uRY.value.set(m[4], m[5], m[6]).divideScalar(e[5]); u.uRF.value.copy(u.uFwd.value).addScaledVector(u.uRX.value, e[8]).addScaledVector(u.uRY.value, e[9]); } u.uRes.value.set(2 * Math.tan(cam.fov * Math.PI / 360) / this.h, this.h); u.uUnder.value = +(cam.position.y < SEA && Math.hypot(cam.position.x, cam.position.z) > R && !(this.cuts?.n0 && this.cuts.dry(cam.position, SEA)));
    const zb = r.state.buffers.depth; r.setRenderTarget(this.a); if (this.rev) { zb.setReversed(true); zb.setClear(1); } r.clear(); this.unseen(cam); VIEW.see = off.cull ? null : this.see; r.render(this.scene, cam); VIEW.see = null; for (const o of this.hid) o.visible = true; this.hid.length = 0; if (this.rev) { zb.setReversed(false); zb.setClear(1); } if (!off.vol) pass(r, this.vol, this.v); pass(r, this.comp, this.b); if (!off.over) { const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.b); r.render(this.back, cam); r.autoClear = ac; } if (this.clouds && !off.clouds) this.clouds.render(this, cam);
    r.setRenderTarget(this.b); const ac = r.autoClear; r.autoClear = false; if (!off.over) r.render(this.over, cam); e[8] = e8; e[9] = e9; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const [h0, h1] = this.hi; u.tHi.value = h0.texture; pass(r, this.taa, h1); this.hi = [h1, h0]; u.uReset.value = this.taaOn ? 0 : 1; this.fu.tS.value = h1.texture; this.fu.uShp.value = this.sharp; if (this.brush && this.fu.uPt.value.x > 0 && !off.paint) { this.fu.tP.value = this.brush.render(pass, h1.texture, this.ow, this.oh, this.stroke); this.fu.tT.value = this.brush.tensor; }
    if (!off.bloom) { let src = h1; this.bl.forEach((t, i) => { this.bu.tS.value = src.texture; this.bu.uT.value.set(1 / t.width, 1 / t.height).multiplyScalar(.75); this.bu.uK.value = i === 0 ? 6.2 : 0; pass(r, this.down, t); src = t; });
    for (let i = this.bl.length - 1; i > 0; i--) { this.bu.tS.value = this.bl[i].texture; this.bu.uT.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); pass(r, this.up, this.bl[i - 1]); } }
    pass(r, this.fin, null); if (this.top.children.some(m => m.visible)) { r.setRenderTarget(null); r.getDrawingBufferSize(this.topS); r.render(this.top, cam); } r.autoClear = ac; }
}
export const overU = p => ({ tD: p.u.tD, uNear: p.u.uNear, uFar: p.u.uFar, uFwd: p.u.uFwd, uRev: p.u.uRev });
export const SOFT = /* glsl */`uniform sampler2D tD; uniform float uNear,uFar,uRev; uniform vec3 uFwd;
float lin(float d){return uRev>.5?uNear*uFar/(uNear+d*(uFar-uNear)):uNear*uFar/(uFar-d*(uFar-uNear));}
bool sk(float d){return uRev>.5?d<=0.:d>=1.;}
float softD(vec3 p,float k){float d=textureLod(tD,gl_FragCoord.xy/vec2(textureSize(tD,0)),0.).r;float z=dot(p-uCam,uFwd);return sk(d)?1.:sat((lin(d)-z)/k);}
`;
