// The free-standing pillars and the peaks are part of the ground, and the ground is one skin with a height at every place.
// To take the top off one of them the skin is pressed down to the plane of the cut, and what was above it becomes a thing.
import * as THREE from 'three';
import { G, V, HS, clamp, lerp, ss } from './core.js';
import { H0, isle, wounds, SPIRES, MOUNTS } from './world.js';

G.kctn = { value: 0 }; G.kcTa = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }; G.kcTb = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 0)) };
const RN = 26, AN = 56;
export class Pillar {
  constructor(x, z, rad, far) { this.x = x; this.z = z; this.rad = rad; const R = this.R = rad * (far ? 2.1 : 1.45); let top = -1e9, base = 1e9; for (let i = 0; i < 60; i++) { const a = i * 2.39996, d = Math.sqrt(i / 60) * rad * .8, h = H0(x + Math.cos(a) * d, z + Math.sin(a) * d); if (h > top) top = h; } for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; base = Math.min(base, H0(x + Math.cos(a) * R, z + Math.sin(a) * R)); } this.top = top; this.base = base; this.h = top - base; this.c = V(x, (top + base) / 2, z); this.r = Math.max(this.h * .52, rad); this.cut = 0; }
  // the whole skin of it, for lighting it up while he aims
  mesh() { return this.m0 ||= (() => { const m = new THREE.Mesh(this.skin(null), isle.rockM); return m; })(); }
  // the skin above a plane (n, d), closed from below; or all of it
  skin(pl) { const P = [], I = [], { x, z, R } = this, y0 = this.base; const f = (px, pz) => pl ? Math.max(y0 + this.h * .12, (pl.d - pl.n.x * px - pl.n.z * pz) / pl.n.y) : y0; const row = [], th = []; for (let side = 0; side < 2; side++) for (let j = 0; j <= RN; j++) for (let i = 0; i <= AN; i++) { const a = i / AN * 6.283185, d = R * (j / RN), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, b = f(px, pz), h = H0(px, pz); if (!side) th.push(h - b); P.push(px, side ? b : Math.max(h, b), pz); } const w = AN + 1, o2 = (RN + 1) * w; for (let j = 0; j < RN; j++) for (let i = 0; i < AN; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (Math.max(th[a], th[b], th[c], th[d]) <= .02) continue; I.push(a, b, c, b, d, c); if (pl) I.push(o2 + a, o2 + c, o2 + b, o2 + b, o2 + c, o2 + d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; } }
export const pillars = () => { const L = []; for (const [x, z, r] of SPIRES) L.push(new Pillar(x, z, r)); for (const [x, z, r] of MOUNTS) L.push(new Pillar(x, z, r, 1)); return L.filter(p => p.h > 60); };
// what the shaders and his feet are told: up to four tops are off at a time
export function lay(list) { list = list.filter(p => p.cut && p.cut.n); const T = wounds.T = list.map(p => ({ x: p.x, z: p.z, R: p.R, n: p.cut.n, d: p.cut.d + p.cut.lift, y: p.base + p.h * .12 })); G.kctn.value = Math.min(4, T.length); T.slice(0, 4).forEach((t, i) => { G.kcTa.value[i].set(t.x, t.z, t.R, t.y); G.kcTb.value[i].set(t.n.x, t.n.y, t.n.z, t.d); }); wounds.n = wounds.L.length + T.length; }
