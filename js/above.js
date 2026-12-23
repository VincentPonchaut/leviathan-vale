// Over the valley's clouds lies another sea, white, that can be walked on. There are towns in it, and hills with one house.
// Over that the air gives out, and what is left up there is very large and very quiet.
import * as THREE from 'three';
import { G, SEA, mk, V, clamp, ss, rng, tick, HU } from './core.js';
import { addSolid, isle } from './world.js';
import { NEEDLE } from './heights.js';
import { COUNTRIES, TW, near } from './outer.js';

export const DECK = 5200, TAU = Math.PI * 2;
const hs = (x, y) => { x = Math.imul(x, 1664525) + 1013904223 | 0; y = Math.imul(y, 1664525) + 1013904223 | 0; x = x + Math.imul(y, 1664525) | 0; y = y + Math.imul(x, 1664525) | 0; x ^= x >>> 16; y ^= y >>> 16; x = x + Math.imul(y, 1664525) | 0; return ((x ^ x >>> 16) >>> 8) / 16777216; };
const vn = (x, z, s, o) => { x = x / s; z = z / s; const P = TW / s, i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = q => ((q % P) + P) % P, a = m(i) + o, b = m(i + 1) + o, c = m(j), d = m(j + 1); return (hs(a, c) * (1 - u) + hs(b, c) * u) * (1 - v) + (hs(a, d) * (1 - u) + hs(b, d) * u) * v; };
// heaps: round tops standing in one another, at one size
const heap = (x, z, s, o) => { x /= s; z /= s; const P = TW / s, i = Math.floor(x), j = Math.floor(z), m = q => ((q % P) + P) % P; let b = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const c = m(i + u), d = m(j + v), h = hs(c + o, d), k = hs(d + o + 911, c), dx = x - i - u - .5 - (h - .5) * .8, dz = z - j - v - .5 - (k - .5) * .8, r = .62 + .42 * hs(c + 77, d + o), q = 1 - (dx * dx + dz * dz) / (r * r); if (q > 0) b = Math.max(b, q ** .72 * r); } return b; };
const HEAPS = [[768, 40, 250], [256, 7, 140], [96, 3, 52], [32, 11, 13], [12, 1, 3.4], [4, 5, .8]];
// the height of the white sea, and whether there is any
export const deckH = (x, z) => { const t = ss(.52, .84, vn(x, z, 3072, 900)); let h = DECK - 170 + 200 * vn(x, z, 1536, 300) + 420 * t * t, k = .78 + 1.0 * t; for (let i = 0; i < 6; i++) { const [s, o, A] = HEAPS[i]; h += heap(x, z, s, o) * A * (i < 2 ? k : .6 + .4 * k); } return h; };
export const deckHole = (x, z) => ss(.735, .79, vn(x, z, 1536, 5000) * .8 + vn(x, z, 384, 5100) * .2);
const GL = /* glsl */`
uint hs(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;return v.x^(v.x>>16u);}
float hv(ivec2 i){return float(hs(uvec2(i))>>8u)/16777216.;}
float vni(vec2 p,float s,int o){p/=s;int P=int(${TW.toFixed(1)}/s+.5);vec2 f0=floor(p),f=p-f0;f=f*f*(3.-2.*f);ivec2 i=ivec2(f0),a=((i%P)+P)%P,b=((i+1)%P+P)%P;return mix(mix(hv(ivec2(a.x+o,a.y)),hv(ivec2(b.x+o,a.y)),f.x),mix(hv(ivec2(a.x+o,b.y)),hv(ivec2(b.x+o,b.y)),f.x),f.y);}
vec3 heap(vec2 p,float s,int o){p/=s;int P=int(${TW.toFixed(1)}/s+.5);vec2 f0=floor(p),f=p-f0;ivec2 i=ivec2(f0);vec3 b=vec3(0.);for(int v=-1;v<2;v++)for(int u=-1;u<2;u++){ivec2 c=((i+ivec2(u,v))%P+P)%P;vec2 d=f-vec2(float(u),float(v))-.5-(vec2(hv(c+ivec2(o,0)),hv(ivec2(c.y+o+911,c.x)))-.5)*.8;float r=.62+.42*hv(c+ivec2(77,o)),q=1.-dot(d,d)/(r*r);if(q>0.){float h=pow(q,.72)*r;if(h>b.x)b=vec3(h,-1.44*pow(max(q,.03),-.28)*d/r);}}return vec3(b.x,b.yz/s);}
// height and slope; cr: how deep in the folds
float cr;
vec3 deckG(vec2 p,float px){float t=smoothstep(.52,.84,vni(p,3072.,900)),k=.78+1.0*t,k2=.6+.4*k;vec3 H=vec3(${(DECK - 170).toFixed(1)}+200.*vni(p,1536.,300)+420.*t*t,0.,0.);vec3 a=heap(p,768.,40);H+=a*250.*k;cr=.30*smoothstep(.0,.65,a.x);if(px<150.){a=heap(p,256.,7);H+=a*140.*k;cr+=.30*smoothstep(.0,.65,a.x);}else{H.x+=80.*k;cr+=.24;}if(px<50.){a=heap(p,96.,3);H+=a*52.*k2;cr+=.25*smoothstep(.0,.65,a.x);}else{H.x+=30.*k2;cr+=.2;}if(px<16.){a=heap(p,32.,11);H+=a*13.*k2;cr+=.15*smoothstep(.0,.65,a.x);}else{H.x+=8.*k2;cr+=.12;}if(px<6.){a=heap(p,12.,1);H+=a*3.4*k2;}else H.x+=2.6*k2;if(px<2.){a=heap(p,4.,5);H+=a*.8*k2;}else H.x+=.6*k2;return H;}
float deckH(vec2 p,float px){return deckG(p,px).x;}
float deckHole(vec2 p){return smoothstep(.735,.79,vni(p,1536.,5000)*.8+vni(p,384.,5100)*.2);}
`;

export class Above {
  constructor(scene, S) { this.S = S; const LV = 16, C = 36, p = [], ix = [], id = new Map(); // squares in squares, each twice as coarse
    for (let l = 0; l < LV; l++) { const at = (i, j) => { const k = l + '/' + i + '/' + j; if (!id.has(k)) { id.set(k, p.length / 3); p.push(i, j, l); } return id.get(k); }; for (let j = -C; j < C; j++) for (let i = -C; i < C; i++) { if (l && i >= -C / 2 + 1 && i < C / 2 - 1 && j >= -C / 2 + 1 && j < C / 2 - 1) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); if (i + j & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); 
    this.m = new THREE.Mesh(g, mk({ side: THREE.DoubleSide, vert: GL + /* glsl */`out vec3 vP; out float vE; void main(){ float q=.032*exp2(position.z); vec2 g0=position.xy; vec2 o=floor(uCam.xz/(q*2.))*q*2.; vec2 xz=o+g0*q; float r=max(abs(xz.x-uCam.x),abs(xz.y-uCam.z)),k=smoothstep(26.,34.,r/q); // the outer cells of a square take the shape of the next one
        vec2 od=mod(g0,2.); float px=q*1.6; float h=deckH(xz,px); if(k>0.){ float h2; if(od.x+od.y<.5)h2=deckH(xz,px*2.); else { vec2 a=xz-od*q,b=xz+od*q; h2=.5*(deckH(a,px*2.)+deckH(b,px*2.)); } h=mix(h,h2,k); } h-=170.*deckHole(xz); vP=vec3(xz.x,h+uHS*.30,xz.y); vE=q; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      frag: GL + /* glsl */`in vec3 vP; in float vE; void main(){ float d=distance(vP,uCam),r=fract(ign(gl_FragCoord.xy)+uJit*.61803399); vec2 p=vP.xz; float hole=deckHole(p); float fd=max(smoothstep(8200.,13000.,d),max(1.-uDk,smoothstep(.12,.42,hole+(texture(uNoise,p/210.).b-.5)*.8*smoothstep(.0,.2,hole)))); fd=max(fd,smoothstep(1.,.3,d/max(uHS*2.,1e-3))); if(fd>r)discard;
        float px=max(d*.0022,.01); vec3 g=deckG(p,px); float fold=cr; vec3 n=normalize(vec3(-g.y,1.,-g.z)); vec4 a=texture(uNoise,p/61.+uTime*.0013),b=texture(uNoise,p/17.-uTime*.003),c=texture(uNoise,p/3.1+uTime*.006); float nr=exp(-d/1900.),n2=exp(-d/260.),n3=exp(-d/22.); n=normalize(n+vec3(a.r-.5,0.,a.b-.5)*.9*nr+vec3(b.b-.5,0.,b.r-.5)*.8*n2+vec3(c.r-.5,0.,c.b-.5)*.7*n3+(vec3(texture(uNoise,p/.83+uTime*.01).rb-.5,0.).xzy*.7+vec3(texture(uNoise,p/.19-uTime*.02).br-.5,0.).xzy*.6*exp(-d/1.2))*exp(-d/5.)); bool under=dot(normalize(vP-uCam),n)>0.&&uCam.y<vP.y; eN=n; eW=0.;
        float ndl=dot(n,normalize(uSun*vec3(1.,.42,1.))),v=farSh(vP+vec3(0.,24.,0.)+n*20.),lt=smoothstep(.16,.58,ndl+(fold-.62)*.50+(b.r-.5)*.20*n2)*(.30+.70*v); vec3 w=mix(uPfS*mix(vec3(.58,.74,1.02),vec3(.90,.97,1.06),smoothstep(.25,.85,fold)),uPfL*1.04,lt); w+=uSunC*.06*pow(sat(1.-abs(dot(normalize(uCam-vP),n))),3.)*(.3+lt); if(under)w=uPfS*vec3(.74,.84,.98)*(.8+.3*a.b); o=vec4(w,1.); NOUT(n,0.); }` })); this.m.frustumCulled = false; this.m.visible = false; this.m.userData.far = true; scene.add(this.m);
    this.through = false; this.solid = addSolid({ cloud: 1, c: V(0, DECK + 200, 0), rad: 1500, sd: p => { if (this.through || deckHole(p.x, p.z) > .35) return 1e3; const e = p.y - deckH(p.x, p.z); return e < -7 ? 1e3 : e > 60 ? e * .55 : e * .8; } });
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
  update(dt, cam, hero, rdt) { const y = cam.y, S = this.S, h = hero, P = h.pos; G.uDk.value = ss(2700, 4100, y); this.m.visible = y > 2700; this.solid.c.set(P.x, DECK + 200, P.z); const vy = h.vel.y * h.vk, was = this.through; this.through = h.mode === 'comet' || h.mode === 'star' && h.starM === 'comet' || vy < -150 && h.mode !== 'ground' || !!h.dropping;
    // bursting through it, either way
    const e = P.y - deckH(P.x, P.z), in0 = Math.abs(P.y - DECK - 200) < 1500 && deckHole(P.x, P.z) < .3; if (in0 && this.e0 !== undefined && this.e0 * e < 0 && Math.abs(vy) > 12) { const k = ss(12, 190, Math.abs(vy)); S.fx.burstMist(P, V(0, 0, 0).copy(h.vel).multiplyScalar(h.vk), Math.max(.4, k)); S.snd.cloud?.(e > 0 ? 0 : 1, k); S.lens.cling(k); S.camera.shake = Math.max(S.camera.shake, .15 + .3 * k); } this.e0 = in0 ? e : undefined;
    if (in0 && h.on?.s === this.solid && h.mode === 'ground') { this.pf = (this.pf || 0) + dt * (1.5 + h.vel.length() * h.vk * 3); while (this.pf > 1) { this.pf--; const q = HU(), a = Math.random() * 6.283; S.fx.emit({ p: V(P.x + Math.cos(a) * .3 * q, P.y + .05 * q, P.z + Math.sin(a) * .3 * q), v: V(Math.cos(a) * .5 * q, .35 * q * Math.random(), Math.sin(a) * .5 * q).addScaledVector(h.vel, h.vk * .15), life: 1.1 + Math.random(), s: .22 * q, s1: (.7 + .6 * Math.random()) * q, a: .34, dr: 1.4, in: .12, c: [1.02, 1.05, 1.1] }); } }
    // wisps that lie on it, where you are
    if (in0 && Math.abs(e) < 40 && y > 4300) { this.wf = (this.wf || 0) + dt * 9; while (this.wf > 1) { this.wf--; const q = HU(), a = Math.random() * 6.283, r = (1.5 + 15 * Math.random()) * q, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (deckHole(x, z) > .2) continue; S.fx.emit({ p: V(x, deckH(x, z) + .10 * q, z), v: V((.6 + Math.random()) * .5 * q, .10 * q, .4 * q * Math.random()), life: 4 + 3 * Math.random(), s: (.5 + .6 * Math.random()) * q, s1: (1.5 + 1.8 * Math.random()) * q, a: .20, dr: .1, in: .35, c: [1.03, 1.05, 1.09], w: (Math.random() - .5) * .2 }); } }
    // where the air ends
    const sp = ss(6800, 11500, y); G.uSpc.value = sp; h.thin = ss(8200, 11800, P.y); }
}
