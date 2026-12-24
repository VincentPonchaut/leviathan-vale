// Over the valley's clouds lies another sea, white, that can be walked on. There are towns in it, and hills with one house.
// Over that the air gives out, and what is left up there is very large and very quiet.
import * as THREE from 'three';
import { G, SEA, mk, V, clamp, ss, rng, tick, HU } from './core.js';
import { heaps, topAt, WN, WS } from './whitesea.js';
import { addSolid, isle, wounds } from './world.js';
import { NEEDLE } from './heights.js';
import { COUNTRIES, TW, near } from './outer.js';

export const DECK = 5200, TAU = Math.PI * 2;
const hs = (x, y) => { x = Math.imul(x, 1664525) + 1013904223 | 0; y = Math.imul(y, 1664525) + 1013904223 | 0; x = x + Math.imul(y, 1664525) | 0; y = y + Math.imul(x, 1664525) | 0; x ^= x >>> 16; y ^= y >>> 16; x = x + Math.imul(y, 1664525) | 0; return ((x ^ x >>> 16) >>> 8) / 16777216; };
const vn = (x, z, s, o) => { x = x / s; z = z / s; const P = TW / s, i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = q => ((q % P) + P) % P, a = m(i) + o, b = m(i + 1) + o, c = m(j), d = m(j + 1); return (hs(a, c) * (1 - u) + hs(b, c) * u) * (1 - v) + (hs(a, d) * (1 - u) + hs(b, d) * u) * v; };
// low swells, the tower's bowl, and two sheets of heaps of different size standing in one another
const TB = 1.4e6, ready = () => heaps(rng, G.uSun.value);
export const deckH = (x, z) => { ready(); const t = ss(.52, .84, vn(x, z, 3072, 900)), a = (vn(x, z, 4096, 700) - .5) * 340, u = x - NEEDLE.x, v = z - NEEDLE.z, d = u * u + v * v, w = 1 - .74 * Math.exp(-d / TB); return DECK - 250 + 170 * vn(x, z, 1536, 300) + 420 * t * t - 170 * Math.exp(-d / 84000) + w * Math.max(topAt(x, z) + a, topAt(x * 1.5 + 1111, z * 1.5 + 2222) / 1.5 - a); };
export const deckHole = (x, z) => Math.max(ss(.735, .79, vn(x, z, 1536, 5000) * .8 + vn(x, z, 384, 5100) * .2), wounds.n ? parted(x, z) : 0);
const parted = (x, z) => { let m = 0; for (const c of wounds.L) { if (c.W <= 0 || c.e < 10) continue; const a = near(x - c.O.x), b = DECK - c.O.y, d = near(z - c.O.z), s = a * c.D.x + b * c.D.y + d * c.D.z; if (s < 0 || s > c.fo * 9) continue; const u = Math.abs(a * c.X.x + b * c.X.y + d * c.X.z) / (s * 3 + c.w0 * 3); if (u >= 1) continue; const g = (c.W * 2 + s * .042 * Math.min(1, c.W * .2)) * (1 - c.cl) * (1 - u * u) * ss(0, 1, (c.fo * 9 - s) / (400 + s)); if (g < .05) continue; m = Math.max(m, ss(1.12, .72, Math.abs(a * c.N.x + b * c.N.y + d * c.N.z) / g)); } return m; };
const GL = /* glsl */`
uint hs(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;return v.x^(v.x>>16u);}
float hv(ivec2 i){return float(hs(uvec2(i))>>8u)/16777216.;}
float vni(vec2 p,float s,int o){p/=s;int P=int(${TW.toFixed(1)}/s+.5);vec2 f0=floor(p),f=p-f0;f=f*f*(3.-2.*f);ivec2 i=ivec2(f0),a=((i%P)+P)%P,b=((i+1)%P+P)%P;return mix(mix(hv(ivec2(a.x+o,a.y)),hv(ivec2(b.x+o,a.y)),f.x),mix(hv(ivec2(a.x+o,b.y)),hv(ivec2(b.x+o,b.y)),f.x),f.y);}
uniform sampler2D tWh,tWl;
// swells (x), the difference between the two sheets (y), how high the heaps stand here (z)
vec3 swell(vec2 p){float t=smoothstep(.52,.84,vni(p,3072.,900));vec2 q=p-vec2(${NEEDLE.x.toFixed(1)},${NEEDLE.z.toFixed(1)});float d=dot(q,q);return vec3(${(DECK - 250).toFixed(1)}+170.*vni(p,1536.,300)+420.*t*t-170.*exp(-d/84000.),(vni(p,4096.,700)-.5)*340.,1.-.74*exp(-d/${TB.toFixed(1)}));}
#define WQ ${(1 / WS).toFixed(9)}
vec2 two(vec2 p,float l,float a){return vec2(textureLod(tWh,p*WQ,l).r+a,textureLod(tWh,(p*1.5+vec2(1111.,2222.))*WQ,l+.585).r*.66667-a);}
// near by: through every point of the sheet, without a crease
float cr(vec4 v,float t){return v.y+.5*t*(v.z-v.x+t*(2.*v.x-5.*v.y+4.*v.z-v.w+t*(3.*(v.y-v.z)+v.w-v.x)));}
float fine(vec2 p){vec2 u=p*WQ*2048.-.5,i=floor(u),f=u-i;ivec2 k=ivec2(i);vec4 r;for(int j=0;j<4;j++){int z=(k.y+j-1)&2047;r[j]=cr(vec4(texelFetch(tWh,ivec2((k.x-1)&2047,z),0).r,texelFetch(tWh,ivec2(k.x&2047,z),0).r,texelFetch(tWh,ivec2((k.x+1)&2047,z),0).r,texelFetch(tWh,ivec2((k.x+2)&2047,z),0).r),f.x);}return cr(r,f.y);}
float whole(vec2 p){vec3 s=swell(p);return s.x+s.z*max(fine(p)+s.y,fine(p*1.5+vec2(1111.,2222.))/1.5-s.y);}
#define DECKY ${DECK.toFixed(1)}
float deckHole(vec2 p){float h=smoothstep(.735,.79,vni(p,1536.,5000)*.8+vni(p,384.,5100)*.2);if(kcn>0){float r;h=max(h,1.-kcAir(vec3(p.x,DECKY,p.y)-uCam,r));}return h;}
`;

const half = A => { const B = new Uint16Array(A.length); for (let i = 0; i < A.length; i++) B[i] = THREE.DataUtils.toHalfFloat(A[i]); return B; };
export class Above {
  constructor(scene, S, r3) { this.S = S; const LV = 16, C = 36, p = [], ix = [], id = new Map(); // squares in squares, each twice as coarse
    for (let l = 0; l < LV; l++) { const at = (i, j) => { const k = l + '/' + i + '/' + j; if (!id.has(k)) { id.set(k, p.length / 3); p.push(i, j, l); } return id.get(k); }; for (let j = -C; j < C; j++) for (let i = -C; i < C; i++) { if (l && i >= -C / 2 + 1 && i < C / 2 - 1 && j >= -C / 2 + 1 && j < C / 2 - 1) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); if (i + j & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); 
    { const M = heaps(rng, G.uSun.value), fl = r3?.getContext().getExtension('OES_texture_float_linear'), mips = []; let A = M.H, n = WN; for (;;) { mips.push({ data: fl ? A : half(A), width: n, height: n }); if (n === 1) break; const m = n >> 1, B = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const o = j * 2 * n + i * 2; B[j * m + i] = (A[o] + A[o + 1] + A[o + n] + A[o + n + 1]) * .25; } A = B; n = m; }
      const t = this.th = new THREE.DataTexture(mips[0].data, WN, WN, THREE.RedFormat, fl ? THREE.FloatType : THREE.HalfFloatType); t.mipmaps = mips; t.generateMipmaps = false; const l = this.tl = new THREE.DataTexture(M.li, M.n, M.n); l.generateMipmaps = true; for (const q of [t, l]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.needsUpdate = true; } }
    this.uB = { value: 0 }; this.m = new THREE.Mesh(g, mk({ side: THREE.DoubleSide, uniforms: { tWh: { value: this.th }, tWl: { value: this.tl }, uBel: this.uB }, vert: GL + /* glsl */`uniform float uBel; out vec3 vP; out float vE,vHo; out vec3 vS; out vec2 vG; out vec3 vN0; flat out vec2 vPz; void main(){ vPz=vec2(-projectionMatrix[2][2],projectionMatrix[3][2]); float q=.032*exp2(position.z); vec2 g0=position.xy; vec2 o=floor(uCam.xz/(q*2.))*q*2.; vec2 xz=o+g0*q; float r=max(abs(xz.x-uCam.x),abs(xz.y-uCam.z)),k=smoothstep(26.,34.,r/q); // the outer cells of a square take the shape of the next one
        vec2 od=mod(g0,2.); float l=log2(max(q/3.,.5)); vS=swell(xz); vec2 e=vec2(max(q,8.),0.); vG=(vec2(swell(xz+e.xy).x,swell(xz+e.yx).x)-vS.x)/e.x; vec2 T=two(xz,l,vS.y); float h=vS.x+vS.z*max(T.x,T.y);
        if(k>0.){ vec2 a=xz-od*q,b=xz+od*q; vec3 A=swell(a),B=swell(b); vec2 u=two(a,l+1.,A.y),v=two(b,l+1.,B.y); h=mix(h,.5*(A.x+A.z*max(u.x,u.y)+B.x+B.z*max(v.x,v.y)),k); }
        float up=min(q*mix(1.05,1.9,k),150.); vN0=vec3(0.); if(q<1.5){ float h9=h; h=whole(xz); if(q>.6)h=mix(h,h9,k); else if(k>0.&&od.x+od.y>.5)h=mix(h,.5*(whole(xz-od*q)+whole(xz+od*q)),k); up=q>.6?up*k:0.; float w=max(q,.35); vN0=vec3(h,(whole(xz+vec2(w,0.))-whole(xz-vec2(w,0.)))/(2.*w),(whole(xz+vec2(0.,w))-whole(xz-vec2(0.,w)))/(2.*w)); }
        vHo=deckHole(xz); h+=uBel>.5?-40.*min(1.,q):up; vP=vec3(xz.x,h,xz.y); vE=q; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      frag: GL + /* glsl */`precision highp sampler3D; uniform sampler3D uCn; uniform vec3 uCloL,uCloM,uCloS,uCloD; uniform float uBel; in vec3 vP; in float vE,vHo; in vec3 vS; in vec2 vG; in vec3 vN0; flat in vec2 vPz;
        // puffs finer than the sheets hold, cut in from the outside: at any distance the three sizes of them that can be told apart
        vec3 Pk,Wk,Lk; float SA; const mat3 M1=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
        void sizes(float d,float px){ float l=log(clamp(d,.02,150.)*1.5)/1.335,k=floor(l),f=l-k; Pk=exp(1.335*(k-vec3(0.,1.,2.))); Wk=vec3(.62*smoothstep(1.,0.,f),1.,.9)*Pk*.25*vec3(.42,.40,.36)*smoothstep(3600.,900.,d); Lk=max(log2(px*52./Pk),0.); SA=Wk.x+Wk.y+Wk.z; }
        vec3 pf; float carve(vec3 x,float bias){ if(SA<1e-4){ pf=vec3(.6); return 0.; } vec3 u=x+vec3(0.,-uTime*.05,0.)*min(Pk.y,12.); pf.x=textureLod(uCn,u/Pk.x,Lk.x+bias).r; pf.y=textureLod(uCn,M1*u/Pk.y+pf.x*.08,Lk.y+bias).r; pf.z=textureLod(uCn,u*M1/Pk.z+pf.y*.10,Lk.z+bias).r; return dot(1.-sat((pf-.20)*1.45),Wk); }
        float dT; float ht(vec2 p,float l){ if(vE<1.5)return vN0.x+dot(vN0.yz,p-vP.xz); vec2 T=two(p,l,vS.y); dT=T.x-T.y; return vS.x+dot(vG,p-vP.xz)+vS.z*max(T.x,T.y); }
        void main(){ float d=length(vRel),r=fract(ign(gl_FragCoord.xy)+uJit*.61803399); vec3 rd=vRel/d; if(max(smoothstep(9200.,14000.,d),1.-uDk)>r)discard; if(smoothstep(1.,.3,d/max(uHS*2.,1e-3))>r)discard;
          float px=max(d*.0022,.0015),l=max(log2(px*.8/3.),0.); sizes(d,px); vec3 x=vP; float t=0.,F=0.,mn=px*.5; bool hit=uBel>.5;
          if(!hit){ float a=0.; F=x.y-ht(x.xz,l); if(F<=SA+mn)hit=true; else if(vE<1.5){ float k=rd.y-dot(vN0.yz,rd.xz); if(k>-1e-4)discard; t=min((F-SA)/-k,vE*60.); hit=true; } else { for(int i=0;i<26;i++){ a=t; t+=max(F*.5,mn); x=vP+rd*t; F=x.y-ht(x.xz,l); if(F<SA*.9+mn){hit=true;break;} if(F>vE*6.+60.)break; } if(!hit)discard; float b=t; for(int i=0;i<4;i++){ float m=(a+b)*.5; x=vP+rd*m; if(x.y-ht(x.xz,l)<SA*.9+mn)b=m; else a=m; } t=b; }
            if(SA>1e-3){ hit=false; for(int i=0;i<14;i++){ x=vP+rd*t; F=x.y-ht(x.xz,l)+carve(x,0.)-SA*.25; if(F<mn){hit=true;break;} t+=max(F*.6,mn); } if(!hit&&F>SA)discard; } }
          x=vP+rd*t; float hd=d+t,cv=carve(x,0.); { float ed=smoothstep(.10,.40,vHo+(textureLod(tWl,x.xz*WQ*3.,0.).g-.5)*.5*smoothstep(.0,.15,vHo)); if(ed>r)discard; }
          if(vE<1.5){ vec2 T=two(x.xz,0.,vS.y); dT=T.x-T.y; } float nf=mix(.38,1.,smoothstep(2.,70.,d)),e0=max(px,uBel>.5?20.:1.4); vec2 e=vec2(e0,0.); float h0=ht(x.xz,l),w1=smoothstep(-7.,7.,dT); vec3 n0=normalize(vec3(h0-ht(x.xz+e.xy,l),e0,h0-ht(x.xz+e.yx,l)));
          vec3 gr=vec3(0.); if(SA>1e-3){ float h=max(px,Pk.z*.02); vec2 k=vec2(1.,-1.); gr=(k.xyy*carve(x+k.xyy*h,.4)+k.yyx*carve(x+k.yyx*h,.4)+k.yxy*carve(x+k.yxy*h,.4)+k.xxx*carve(x+k.xxx*h,.4))/(4.*h); } vec3 n=normalize(n0+gr*1.1*nf);
          float lb=max(log2(px/6.),0.); vec4 a=textureLod(tWl,x.xz*WQ,lb),b=textureLod(tWl,(x.xz*1.5+vec2(1111.,2222.))*WQ,lb+.585); vec2 li=mix(b.rg,a.rg,w1); float dp=(SA>1e-3?sat(cv/SA*1.2):.3)*nf,amb=li.y*(1.12-.42*dp);
          vec3 rt=normalize(cross(rd,vec3(0.,1.,0.))+vec3(1e-5)); float kk=dot(rt,uSun); vec3 La=normalize(uSun*.60+rt*(kk+(1.-abs(kk))*.45)*.7+vec3(0.,.42,0.)); float nl=dot(n0,La)*.55+dot(n,La)*.45,v=farSh(x+vec3(0.,24.,0.)+n0*20.);
          float sun=smoothstep(-.12,.95,nl)*li.x*mix(.62,1.08,smoothstep(.15,.75,amb))*mix(.35,1.,v)*(1.-.35*dp),am=amb*.80+.16*n.y; if(uBel>.5){ sun=0.; am=.25+.55*(1.-li.y); }
          vec3 w=mix(mix(uCloD,uCloS,smoothstep(.08,.80,am)),uCloM,smoothstep(.06,.36,sun)); w=mix(w,uCloL,smoothstep(.36,.98,sun)); float bk=pow(sat(dot(rd,uSun)),5.); w+=uCloL*bk*(uBel>.5?.45:.22)*smoothstep(.65,.1,abs(dot(rd,n0)))*(.3+amb);
          o=vec4(w,1.); eN=n; eW=0.; NOUT(n,0.); float z=-(viewMatrix*vec4(rd*hd,0.)).z,z0=-(viewMatrix*vec4(vRel,0.)).z,q0=vPz.x+vPz.y/z0,q=vPz.x+vPz.y/z; gl_FragDepth=abs(gl_FragCoord.z-q0)<abs(gl_FragCoord.z-(q0*.5+.5))+1e-7?q:q*.5+.5; }` })); this.m.frustumCulled = false; this.m.visible = false; this.m.userData.far = true; scene.add(this.m);
    this.through = false; this.over = false; this.at = V(0, 0, 0); this.solid = addSolid({ cloud: 1, c: V(0, DECK + 200, 0), rad: 1500, sd: p => { if (this.through || deckHole(p.x, p.z) > .35) return 1e3; if (!this.over && p.distanceToSquared(this.at) < 1e4) return 1e3; const e = p.y - deckH(p.x, p.z); return e < -7 ? 1e3 : e > 60 ? e * .55 : e * .8; }, top: (x, z) => deckH(x, z) });
    if (this.solid.nrm) delete this.solid.nrm; }
  // towns and ruins of the white sea, and the road of rings to the sun
  furnish(si) { const r = rng(777), put = si.put.bind(si), N = NEEDLE, at = (x, z) => deckH(near(x), near(z)), ok = (x, z) => deckHole(near(x), near(z)) < .05; this.places = [];
    const hill = (x, z, k) => { const y = at(x, z) + k * .34; put('isle' + (r() * 3 | 0), x, y, z, k, r() * TAU); return y; };
    const town = (cx, cz, R0, R, n, name) => { const L = []; let c = 0; for (let i = 0; i < n * 14 && c < n; i++) { const a = r() * TAU, d = R0 + (R - R0) * r() ** 1.35, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, f = 1 - (d - R0) / (R - R0), u = r(), id = c < 6 ? 'h3' : u < .36 ? 'h0' : u < .66 ? 'h1' : u < .88 ? 'h2' : 'h4', k = id === 'h3' ? 78 + 70 * r() : (id === 'h4' ? 52 : 34) * (.7 + .7 * r()) * (.8 + .7 * f), w = id === 'h3' ? k * 1.25 : id === 'h4' ? k * .9 : k * .62; if (!ok(x, z) || L.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + w)) continue; L.push([x, z, w]); c++; put(id, x, at(x, z) + k * (.10 + .3 * f), z, k, Math.atan2(cx - x, cz - z) + (id === 'h4' ? Math.PI : 0)); } };
    town(N.x, N.z, 300, 1150, 330); // round the head of the tower
    // elsewhere: hills with a house, towns, slabs that broke through, gates
    const C = []; for (let i = 0; i < 900 && C.length < 62; i++) { const x = (r() - .5) * TW, z = (r() - .5) * TW; if (!ok(x, z) || Math.hypot(near(x - N.x), near(z - N.z)) < 2100 || C.some(q => Math.hypot(near(q[0] - x), near(q[1] - z)) < 1700)) continue; C.push([x, z]); const u = C.length % 6;
      if (u === 0) town(x, z, 60, 620, 90); else if (u === 1 || u === 4) { const k = 120 + 170 * r(), y = hill(x, z, k); if (r() < .8) put('h5', x + k * .08, y - 1.5, z, 15 + 9 * r(), r() * TAU); for (let j = 0; j < 9; j++) { const a = r() * TAU, d = k * (.25 + .5 * r()); this.seed(si, x + Math.cos(a) * d, y - 3, z + Math.sin(a) * d, .22 + .34 * r(), r() * TAU); } for (let j = 0; j < 4; j++) { const a = r() * TAU, d = k * (1.5 + 1.6 * r()); hill(x + Math.cos(a) * d, z + Math.sin(a) * d, 26 + 60 * r()); } }
      else if (u === 2) for (let j = 0; j < 5; j++) { const a = j * 1.3 + r(), d = 120 + 460 * r(), k = 110 + 170 * r(), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; put('slab' + (j & 1), X, at(X, Z) - k * .5, Z, k, r() * TAU, (r() - .5) * .5, (r() - .5) * .6); }
      else if (u === 3) for (let j = 0; j < 3; j++) { const X = x + (r() - .5) * 900, Z = z + (r() - .5) * 900; put('arch', X, at(X, Z) - 60, Z, .5 + .7 * r(), r() * TAU); }
      else { put('bones', x, at(x, z) - 40, z, 1.3 + 1.2 * r(), r() * TAU, (r() - .5) * .3, (r() - .5) * .3); } }
    this.C = C;
    // rings, up from the tower's garden, round and round, to the sun
    { const M = 58, L = []; for (let i = 0; i < M; i++) { const t = i / (M - 1), a = .4 + t * 15.5, d = 250 + 560 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) - 640 * ss(.72, 1, t), y = N.top + 90 + 8700 * t ** 1.12, k = 44 + 120 * t; L.push([N.x + Math.cos(a) * d, y, N.z + Math.sin(a) * d, k]); } const rings = L.map(([x, y, z, k], i) => { const q = L[Math.min(M - 1, i + 1)], b = L[Math.max(0, i - 1)], dx = q[0] - b[0], dy = q[1] - b[1], dz = q[2] - b[2]; return put('halo', x, y - k, z, k, Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)) * .9, 0, { nth: i }); }); this.road = { rings }; COUNTRIES.sky = this.road; }
    // stones that stopped falling, and one ring round everything
    for (let i = 0; i < 230; i++) { const a = r() * TAU, d = 500 + 7000 * r() ** .8, y = 9800 + 5200 * r(), k = 14 + 150 * r() ** 3.2; put('moon' + (i % 3), N.x + Math.cos(a) * d, y, N.z + Math.sin(a) * d, k, r() * TAU, r() * 6, r() * 6); }
    put('orbit', N.x, 12600 - 3300, N.z, 3300, .6, 1.32, .12); put('sun', N.x, N.top + 90 + 8700 + 420, N.z, 300, 0); }
  seed(si, x, y, z, k, yaw) { si.put('red', x, y, z, k, yaw); si.put('crown', x, y, z, k, yaw); }
  update(dt, cam, hero, rdt) { const y = cam.y, S = this.S, h = hero, P = h.pos; G.uDk.value = ss(2700, 4100, y); this.uB.value = y < deckH(cam.x, cam.z) - .02 ? 1 : 0; this.m.visible = y > 2700; this.solid.c.set(P.x, DECK + 200, P.z); const vy = h.vel.y * h.vk, was = this.through; this.through = h.mode === 'comet' || h.mode === 'star' && h.starM === 'comet' || vy < -150 && h.mode !== 'ground' || !!h.dropping;
    // bursting through it, either way
    const e = P.y - deckH(P.x, P.z); this.at.copy(P); if (e > .02) this.over = true; else if (e < -.9) this.over = false; const in0 = Math.abs(P.y - DECK - 200) < 1500 && deckHole(P.x, P.z) < .3; if (in0 && this.e0 !== undefined && this.e0 * e < 0 && Math.abs(vy) > 12) { const k = ss(12, 190, Math.abs(vy)); S.fx.burstMist(P, V(0, 0, 0).copy(h.vel).multiplyScalar(h.vk), Math.max(.4, k)); S.snd.cloud?.(e > 0 ? 0 : 1, k); S.lens.cling(k); S.camera.shake = Math.max(S.camera.shake, .15 + .3 * k); } this.e0 = in0 ? e : undefined;
    if (in0 && h.on?.s === this.solid && h.mode === 'ground') { this.pf = (this.pf || 0) + dt * (1.5 + h.vel.length() * h.vk * 3); while (this.pf > 1) { this.pf--; const q = HU(), a = Math.random() * 6.283; S.fx.emit({ p: V(P.x + Math.cos(a) * .3 * q, P.y + .05 * q, P.z + Math.sin(a) * .3 * q), v: V(Math.cos(a) * .5 * q, .35 * q * Math.random(), Math.sin(a) * .5 * q).addScaledVector(h.vel, h.vk * .15), life: 1.1 + Math.random(), s: .22 * q, s1: (.7 + .6 * Math.random()) * q, a: .34, dr: 1.4, in: .12, c: [1.02, 1.05, 1.1] }); } }
    // wisps that lie on it, where you are
    if (in0 && Math.abs(e) < 40 && y > 4300) { this.wf = (this.wf || 0) + dt * 9; while (this.wf > 1) { this.wf--; const q = HU(), a = Math.random() * 6.283, r = (1.5 + 15 * Math.random()) * q, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (deckHole(x, z) > .2) continue; S.fx.emit({ p: V(x, deckH(x, z) + .10 * q, z), v: V((.6 + Math.random()) * .5 * q, .10 * q, .4 * q * Math.random()), life: 4 + 3 * Math.random(), s: (.5 + .6 * Math.random()) * q, s1: (1.5 + 1.8 * Math.random()) * q, a: .20, dr: .1, in: .35, c: [1.03, 1.05, 1.09], w: (Math.random() - .5) * .2 }); } }
    // where the air ends
    const sp = ss(6800, 11500, y); G.uSpc.value = sp; h.thin = ss(8200, 11800, P.y); }
}
