// Sculpting: signed distance shapes -> smooth meshes (surface nets), with optional bone weights.
import * as THREE from 'three';
import { tick } from './core.js';

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
// capsule with varying radius
export function cap(px, py, pz, a, b, ra, rb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ex = px - a[0], ey = py - a[1], ez = pz - a[2];
  let t = (ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ex - dx * t, y = ey - dy * t, z = ez - dz * t; return Math.sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * t);
}
export function ell(px, py, pz, c, r) { const x = (px - c[0]) / r[0], y = (py - c[1]) / r[1], z = (pz - c[2]) / r[2]; const k = Math.sqrt(x * x + y * y + z * z); return (k - 1) * Math.min(r[0], r[1], r[2]); }
// flat fin following a polyline; pts: [x,y,z, halfChord, halfThickness]; chord runs along dir c, thin along n
export function fin(px, py, pz, pts, c) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    // project along the fin axis with the chord component removed
    const dc = dx * c[0] + dy * c[1] + dz * c[2]; const ux = dx - c[0] * dc, uy = dy - c[1] * dc, uz = dz - c[2] * dc, L = ux * ux + uy * uy + uz * uz;
    const ex = px - a[0], ey = py - a[1], ez = pz - a[2]; const raw = (ex * ux + ey * uy + ez * uz) / L; const t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    const s = Math.sqrt(L), qx = ex - dx * t, qy = ey - dy * t, qz = ez - dz * t; const cc = qx * c[0] + qy * c[1] + qz * c[2];
    const rx = qx - c[0] * cc, ry = qy - c[1] * cc, rz = qz - c[2] * cc; const th = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const hc = a[3] + (b[3] - a[3]) * t, ht = a[4] + (b[4] - a[4]) * t; const k = Math.sqrt((cc / hc) ** 2 + (th / ht) ** 2);
    const d = k > 1 ? (k - 1) * ht + Math.max(0, Math.abs(cc) - hc) * .5 + Math.max(0, th - ht) * .3 : (k - 1) * ht; if (d < best) best = d;
  }
  return best;
}
// piecewise smooth profile: rows [z, v0, v1, ...] sorted by z
export function profile(rows) { const n = rows[0].length - 1, out = new Float64Array(n);
  return z => { let i = 0; const L = rows.length; if (z <= rows[0][0]) { for (let k = 0; k < n; k++) out[k] = rows[0][k + 1]; return out; } if (z >= rows[L - 1][0]) { for (let k = 0; k < n; k++) out[k] = rows[L - 1][k + 1]; return out; }
    while (rows[i + 1][0] < z) i++; const a = rows[i], b = rows[i + 1], p = rows[Math.max(0, i - 1)], q = rows[Math.min(L - 1, i + 2)], h = b[0] - a[0], t = (z - a[0]) / h, t2 = t * t, t3 = t2 * t;
    for (let k = 1; k <= n; k++) { const m0 = (b[k] - p[k]) / (b[0] - p[0]) * h, m1 = (q[k] - a[k]) / (q[0] - a[0]) * h; out[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1; } return out; }; }

// Surface nets. sd(x,y,z) must not overestimate distance by much; blocks far from the surface are skipped.
export async function sculpt(sd, min, max, cell, { bones = null, normalEps = 0 } = {}) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const F = new Float32Array(nx * ny * nz), B = 4, sk = B * cell * 1.15; let t0 = performance.now();
  for (let k = 0; k < nz; k += B) { for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = sd(min[0] + (i + 1.5) * cell, min[1] + (j + 1.5) * cell, min[2] + (k + 1.5) * cell), far = Math.abs(c) > sk;
    for (let kk = k; kk < k + B && kk < nz; kk++) for (let jj = j; jj < j + B && jj < ny; jj++) for (let ii = i; ii < i + B && ii < nx; ii++)
      F[(kk * ny + jj) * nx + ii] = far ? c : sd(min[0] + ii * cell, min[1] + jj * cell, min[2] + kk * cell); }
    if (performance.now() - t0 > 60) { await tick(); t0 = performance.now(); } }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = []; const at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k), a = F[o], b = F[o + 1], c = F[o + nx], d = F[o + nx + 1], L = nx * ny, e = F[o + L], f = F[o + L + 1], g = F[o + L + nx], h = F[o + L + nx + 1];
    const m = (a < 0) + (b < 0) + (c < 0) + (d < 0) + (e < 0) + (f < 0) + (g < 0) + (h < 0); if (m === 0 || m === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; const E = (u, v, x0, y0, z0, ax) => { if ((u < 0) !== (v < 0)) { const t = u / (u - v); x += x0 + (ax === 0 ? t : 0); y += y0 + (ax === 1 ? t : 0); z += z0 + (ax === 2 ? t : 0); n++; } };
    E(a, b, 0, 0, 0, 0); E(c, d, 0, 1, 0, 0); E(e, f, 0, 0, 1, 0); E(g, h, 0, 1, 1, 0); E(a, c, 0, 0, 0, 1); E(b, d, 1, 0, 0, 1); E(e, g, 0, 0, 1, 1); E(f, h, 1, 0, 1, 1); E(a, e, 0, 0, 0, 2); E(b, f, 1, 0, 0, 2); E(c, g, 0, 1, 0, 2); E(d, h, 1, 1, 0, 2);
    id[o] = pos.length / 3; pos.push(min[0] + (i + x / n) * cell, min[1] + (j + y / n) * cell, min[2] + (k + z / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const n = pos.length / 3, P = new Float32Array(pos), Nn = new Float32Array(n * 3), e = normalEps || cell * .7;
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; const gx = sd(x + e, y, z) - sd(x - e, y, z), gy = sd(x, y + e, z) - sd(x, y - e, z), gz = sd(x, y, z + e) - sd(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; Nn[i * 3] = gx / l; Nn[i * 3 + 1] = gy / l; Nn[i * 3 + 2] = gz / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setIndex(idx);
  if (bones) { const bi = new Float32Array(n * 4), bw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; const w = bones.map((b, k) => { const d = Math.max(cap(x, y, z, b.a, b.b, 0, 0) - (b.ra + b.rb) * .5 * (b.core ?? .6), .001) / ((b.ra + b.rb) * .5); return [1 / (d + .12) ** 5, k]; }).sort((p, q) => q[0] - p[0]); while (w.length < 4) w.push([0, 0]);
      const t = w[0][0] + w[1][0] + w[2][0] + w[3][0]; for (let k = 0; k < 4; k++) { bi[i * 4 + k] = w[k][1]; bw[i * 4 + k] = w[k][0] / t; } }
    g.setAttribute('aBi', new THREE.BufferAttribute(bi, 4)); g.setAttribute('aBw', new THREE.BufferAttribute(bw, 4)); }
  g.userData.cell = cell; g.userData.tris = idx.length / 3; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}

// A rig is a list of bones given by end points. Posing = moving end points; matrices follow.
export class Rig {
  constructor(bones) { this.b = bones.map(b => ({ ...b, A: new THREE.Vector3(...b.a), B: new THREE.Vector3(...b.b), dir: new THREE.Vector3(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]).normalize(), M: new THREE.Matrix4(), I: new THREE.Matrix4(), base: new THREE.Quaternion() })); this.m = this.b.map(b => b.M); this.by = {}; this.b.forEach(b => this.by[b.n] = b); }
  solve() { const q = this._q ||= new THREE.Quaternion(), d = this._d ||= new THREE.Vector3(), e = this._e ||= new THREE.Vector3(), one = this._1 ||= new THREE.Vector3(1, 1, 1), p = this._p ||= new THREE.Vector3();
    for (const b of this.b) { d.copy(b.dir).applyQuaternion(b.base); e.copy(b.B).sub(b.A).normalize(); q.setFromUnitVectors(d, e).multiply(b.base); p.set(-b.a[0], -b.a[1], -b.a[2]).applyQuaternion(q).add(b.A); b.M.compose(p, q, one); } }
}
// two-bone reach: returns the middle joint for root a, target c, lengths, bend direction
export function knee(a, c, l1, l2, bend, out) {
  const d = _t1.copy(c).sub(a); let L = d.length(); const mx = (l1 + l2) * .999; if (L > mx) { d.multiplyScalar(mx / L); L = mx; c.copy(a).add(d); } d.divideScalar(L);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); const n = _t2.copy(bend).addScaledVector(d, -bend.dot(d)).normalize();
  return out.copy(a).addScaledVector(d, x).addScaledVector(n, h);
}
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();

// The drawn triangles themselves, for standing on. Space is the mesh's rest pose; `fwd` may move vertices (a posed skin).
export class Skin {
  constructor(geo, cell) { const P = this.P = geo.attributes.position.array, I = this.I = geo.index.array, m = [1e9, 1e9, 1e9], M = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], P[i + k]); M[k] = Math.max(M[k], P[i + k]); }
    this.c = cell; this.m = m; const n = this.n = [0, 1, 2].map(k => Math.floor((M[k] - m[k]) / cell) + 1), N = n[0] * n[1] * n[2], T = I.length / 3, cnt = new Uint32Array(N + 1); const each = f => { for (let t = 0; t < T; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, lo = [], hi = []; for (let k = 0; k < 3; k++) { const x = P[a + k], y = P[b + k], z = P[c + k]; lo[k] = Math.floor((Math.min(x, y, z) - m[k]) / cell); hi[k] = Math.floor((Math.max(x, y, z) - m[k]) / cell); } for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) f((z * n[1] + y) * n[0] + x, t); } };
    each(q => cnt[q + 1]++); for (let i = 0; i < N; i++) cnt[i + 1] += cnt[i]; const at = cnt.slice(), L = this.L = new Uint32Array(cnt[N]); each((q, t) => { L[at[q]++] = t; }); this.S = cnt; this.seen = new Uint32Array(T); this.mark = 0; this.V = new Float32Array(9); this.r = { d: 0, x: 0, y: 0, z: 0, t: 0, a: 0, b: 0, c: 0 }; }
  // signed distance from q (working space) to the skin near rest point (rx,ry,rz); null when nothing is close
  near(qx, qy, qz, rx, ry, rz, rad, fwd) { const { c, m, n, S, L, I, P, seen, V, r } = this, mk = ++this.mark; let best = 1e18, side = -1; const lo = [rx, ry, rz].map((v, k) => Math.max(0, Math.floor((v - rad - m[k]) / c))), hi = [rx, ry, rz].map((v, k) => Math.min(n[k] - 1, Math.floor((v + rad - m[k]) / c)));
    for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) { const q = (z * n[1] + y) * n[0] + x; for (let i = S[q]; i < S[q + 1]; i++) { const t = L[i]; if (seen[t] === mk) continue; seen[t] = mk;
      for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; if (fwd) fwd(v, V, k * 3); else { V[k * 3] = P[v * 3]; V[k * 3 + 1] = P[v * 3 + 1]; V[k * 3 + 2] = P[v * 3 + 2]; } }
      const ax = V[0], ay = V[1], az = V[2], ux = V[3] - ax, uy = V[4] - ay, uz = V[5] - az, vx = V[6] - ax, vy = V[7] - ay, vz = V[8] - az, px = qx - ax, py = qy - ay, pz = qz - az;
      const d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz, uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz; let b, w; // closest point on the triangle
      if (d1 <= 0 && d2 <= 0) { b = w = 0; } else { const d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4; if (d3 >= 0 && d4 <= d3) { b = 1; w = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { b = d1 / (d1 - d3); w = 0; } else if (d6 >= 0 && d5 <= d6) { b = 0; w = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { b = 0; w = d2 / (d2 - d6); } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); b = 1 - w; } else { const e = 1 / (va + vb + vc); b = vb * e; w = vc * e; } }
      const ex = px - ux * b - vx * w, ey = py - uy * b - vy * w, ez = pz - uz * b - vz * w, dd = ex * ex + ey * ey + ez * ez; if (dd > best * 1.0001 + 1e-12) continue; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; const s = (ex * nx + ey * ny + ez * nz) / nl;
      if (dd < best * .9999 - 1e-12 || Math.abs(s) > side) { best = Math.min(best, dd); side = Math.abs(s); const D = Math.sqrt(dd), g = s < 0 ? -1 : 1; r.d = g * D; if (D > 1e-4) { r.x = g * ex / D; r.y = g * ey / D; r.z = g * ez / D; } else { r.x = nx / nl; r.y = ny / nl; r.z = nz / nl; } r.t = t; r.b = b; r.c = w; } } }
    return side < 0 ? null : r; }
}

const skins = new WeakMap(); export const skinOf = geo => { let k = skins.get(geo); if (!k) { k = new Skin({ attributes: geo.attributes, index: { array: geo.index.array.subarray ? geo.index.array.subarray(0, geo.userData.tris * 3) : geo.index.array } }, geo.userData.cell * 1.7); skins.set(geo, k); } return k; };
// Give a solid the exact surface of its mesh. rest(p, out): world to rest pose; turn(out): rest direction to world.
export function exact(s, geo, scale, rest, turn) { const U = geo.userData; U.tris ??= geo.index.count / 3; if (!U.cell) { const P = geo.attributes.position, I = geo.index, a = new THREE.Vector3(), b = new THREE.Vector3(), n = Math.min(I.count / 3, 900), st = Math.max(1, Math.floor(I.count / 3 / n)); let L = 0; for (let i = 0; i < n; i++) { a.fromBufferAttribute(P, I.getX(i * st * 3)); b.fromBufferAttribute(P, I.getX(i * st * 3 + 1)); L += a.distanceTo(b); } U.cell = L / n; } const cell = geo.userData.cell, band = cell * 1.5 * scale, coarse = s.sd, q = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0); let hit = null, near = 0;
  const ask = p => { if (last.equals(p)) return; last.copy(p); near = coarse(p); hit = null; if (Math.abs(near) < band) { rest(p, q); hit = skinOf(geo).near(q.x, q.y, q.z, q.x, q.y, q.z, cell * 1.75); } };
  s.sdf = coarse; s.fresh = () => last.set(1e9, 0, 0); s.sd = p => { ask(p); return hit ? hit.d * scale : near; }; s.nrm = (p, o) => { ask(p); if (!hit) return false; turn(o.set(hit.x, hit.y, hit.z)).normalize(); return true; }; return s; }
// A tube drawn as flat facets, K round and rows at v(j): signed height of p over the facet that lies under (v, a).
// pt(v, a, out): the drawn corner. Without this he hangs in the air wherever a big round body is made of flat pieces
const FA = new THREE.Vector3(), FB = new THREE.Vector3(), FC = new THREE.Vector3(), FD = new THREE.Vector3(), FN = new THREE.Vector3();
export function facet(p, v, a, K, j, vj, vk, pt, mid) { const x = (a / 6.283185307179586 % 1 + 1) % 1 * K, i = Math.min(K - 1, Math.floor(x)), s = x - i, t = (v - vj) / Math.max(1e-9, vk - vj), A0 = i / K * 6.283185307179586, A1 = (i + 1) / K * 6.283185307179586; pt(vj, A1, FB); pt(vk, A0, FC); if (s + t < 1) { pt(vj, A0, FA); FN.subVectors(FC, FA).cross(FD.subVectors(FB, FA)); } else { pt(vk, A1, FA); FN.subVectors(FB, FA).cross(FD.subVectors(FC, FA)); } FN.normalize(); if (FD.subVectors(FB, mid).dot(FN) < 0) FN.negate(); return FD.subVectors(p, FB).dot(FN); }
const _bw = []; export function boneWeights(bones, x, y, z) { for (let k = 0; k < bones.length; k++) { const b = bones[k], h = (b.ra + b.rb) * .5, d = Math.max(cap(x, y, z, b.a, b.b, 0, 0) - h * (b.core ?? .6), .001) / h; (_bw[k] ||= [0, 0])[0] = 1 / (d + .12) ** 5; _bw[k][1] = k; } _bw.length = bones.length; const o = _bw.slice().sort((p, q) => q[0] - p[0]).slice(0, 4), t = o[0][0] + o[1][0] + o[2][0] + o[3][0]; return o.map(e => [e[1], e[0] / t]); }
// The same for a posed rig: triangles are skinned on demand, each vertex once per pose.
export class PosedSkin {
  constructor(geo, bones, mats) { this.g = geo; this.b = bones; this.m = mats; const n = geo.attributes.position.count; this.st = new Uint32Array(n); this.W = new Float32Array(n * 3); this.id = 1; this.S = new THREE.Matrix4(); this.r = new THREE.Vector3(); this.f = (v, o, k) => this.vert(v, o, k); }
  posed() { this.id++; }
  vert(v, o, k) { const W = this.W, j = v * 3; if (this.st[v] !== this.id) { this.st[v] = this.id; const P = this.g.attributes.position.array, I = this.g.attributes.aBi.array, B = this.g.attributes.aBw.array, x = P[j], y = P[j + 1], z = P[j + 2]; let a = 0, b = 0, c = 0; for (let i = 0; i < 4; i++) { const w = B[v * 4 + i]; if (w < 1e-5) continue; const e = this.m[I[v * 4 + i]].elements; a += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); b += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); c += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); } W[j] = a; W[j + 1] = b; W[j + 2] = c; } o[k] = W[j]; o[k + 1] = W[j + 1]; o[k + 2] = W[j + 2]; }
  near(x, y, z, bi) { const r = this.r.set(x, y, z).applyMatrix4(this.b[bi].I); for (let i = 0; i < 3; i++) { const w = boneWeights(this.b, r.x, r.y, r.z), S = this.S.elements.fill(0); for (const [k, v] of w) { const e = this.m[k].elements; for (let q = 0; q < 16; q++) S[q] += e[q] * v; } r.set(x, y, z).applyMatrix4(this.S.invert()); } return skinOf(this.g).near(x, y, z, r.x, r.y, r.z, this.g.userData.cell * 1.9, this.f); }
  at(t, b, c, d, o) { const I = this.g.index.array, V = this._v ||= new Float32Array(9); for (let k = 0; k < 3; k++) this.vert(I[t * 3 + k], V, k * 3); const ux = V[3] - V[0], uy = V[4] - V[1], uz = V[5] - V[2], vx = V[6] - V[0], vy = V[7] - V[1], vz = V[8] - V[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; return o.set(V[0] + ux * b + vx * c + nx / l * d, V[1] + uy * b + vy * c + ny / l * d, V[2] + uz * b + vz * c + nz / l * d); }
}
