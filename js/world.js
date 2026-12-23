// Terrain heights, terrain renderer (quadtree LOD), floating islands, arch, bones and the great tree.
import * as THREE from 'three';
import { R, SEA, LAKE, DOM, N, CELL, G, mk, V, clamp, lerp, ss, rng, gn, fbm, vn3, det, tick } from './core.js';
import { sculpt, smin, smax, cap, ell, exact } from './sdf.js';

export const HM = new Float32Array(N * N);
export const START = V(1432, 0, -434), CAVE = V(0, 0, 0), CAVE_YAW = -2.0;
export const LOOP = { x: 0, z: -330, a: 820, b: 760 };              // the walkers' road (ellipse)
export const TREE = V(-150, 0, -60);
export const POOLS = { x: 1075, z: -850, r: 330, step: 17 };          // terraced pools under the first ledge
export const CITY = { x: -1500, y: 640, z: 230, r: 318 }, HILL = { x: -470, y: 0, z: 930, yaw: 2.72, k: 1.32 }, WATCH = [[-152, 6.2], [-125, 7], [-107, 6.4], [-97.5, 7.4], [-82.5, 6.8], [-73, 7.6], [-57, 6.3], [-28, 6.6]], FALLS = []; // the empty city, the hill with eyes, the figures in the sea
export const THRONE = V(40, 0, 2380);                                  // the mountain with someone on it
// great leaning roofs of rock: x, z, facing, scale
export const EAVES = [[1015, 300, -2.45, 1], [-905, 470, 1.95, 1.18], [-1035, -235, 1.35, .74], [330, 905, -2.95, .92]];
const TIERS = [[985, 95], [1120, 125], [1265, 150], [1415, 165], [1560, 180], [1690, 115]];
// free-standing pillars: x, z, radius, height
const SPIRES = [[360, 40, 46, 300], [452, -46, 36, 360], [300, -90, 34, 230], [430, 122, 30, 210], [326, 168, 28, 170], [246, 72, 24, 150], [520, 40, 22, 190], [-470, -600, 34, 190], [-540, -520, 26, 130], [-410, -540, 22, 110],
  [330, -1475, 40, 190], [385, -1540, 24, 120], [-290, -1570, 32, 235], [-240, -1500, 20, 110], [80, -1660, 24, 130], [820, -1390, 34, 260], [1010, -1330, 26, 170], [-1010, -1340, 36, 280], [-1090, -1290, 24, 160], [40, 470, 38, 240], [-40, 520, 26, 160], [700, 420, 34, 250]];
// drowned mountains behind the wall
export const MOUNTS = [[-1590, -1215, 125, 700], [1590, -1215, 115, 660], [-640, -1850, 90, 165], [345, -1905, 85, 150], [880, -1760, 80, 190], [-160, -1980, 60, 120], [-1130, -1660, 80, 200], [0, -3260, 235, 800], [-1520, -3010, 230, 792], [1500, -3030, 240, 806], [2500, -2450, 190, 795], [-2560, -2380, 200, 803]];

export const loopDist = (x, z) => Math.abs(Math.hypot((x - LOOP.x) / LOOP.a, (z - LOOP.z) / LOOP.b) - 1) * 790;

const _p = [0, 0];
export function poolAt(x, z, n45) { const t = ((x - POOLS.x) * -.62 + (z - POOLS.z) * -.78) / 330; const B = 92 - 60 * t + 30 * fbm(x / 190 + 1.7, z / 190, 2) + 5 * n45, q = B / POOLS.step, k = Math.floor(q), f = q - k; const w = Math.abs(gn(x / 86 + 3.7, z / 86 - 1.2)), wall = 1 - ss(.035, .085, w), rim = Math.max(1 - ss(.10, .19, f), wall); const lip = ss(0, .06, f); _p[1] = (1 - rim) * ss(1, .93, f); _p[0] = k * POOLS.step + (lip - 1) * 2 + rim * 3.4 * lip - _p[1] * .35; return _p; }
const LH = new Float32Array(65536); { const r = rng(404); for (let i = 0; i < 65536; i++) LH[i] = r() * 2 - 1; }
const _d = [0, 0, 0];
function vnd(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), du = 30 * fx * fx * (fx * (fx - 2) + 1), dv = 30 * fy * fy * (fy * (fy - 2) + 1); const g = (i, j) => LH[(((yi + j) & 255) << 8) + ((xi + i) & 255)]; const a = g(0, 0), b = g(1, 0), c = g(0, 1), d = g(1, 1); const k1 = b - a, k2 = c - a, k4 = a - b - c + d; _d[0] = a + k1 * u + k2 * v + k4 * u * v; _d[1] = du * (k1 + k4 * v); _d[2] = dv * (k2 + k4 * u); return _d; }
// ridged noise whose detail fades on steep flanks, like weathered rock
export function ridges(x, z, oct) { let s = 0, a = .55, dx = 0, dz = 0; for (let i = 0; i < oct; i++) { const n = vnd(x, z), q = 1 - Math.abs(n[0]) * 1.25, sg = n[0] > 0 ? -1 : 1; dx += n[1] * sg * .55; dz += n[2] * sg * .55; s += a * q * Math.abs(q) / (1 + (dx * dx + dz * dz) * .42); a *= .5; const t = x * 1.6 - z * 1.2; z = x * 1.2 + z * 1.6 + 7.7; x = t + 3.1; } return s; }

// ---- three lands behind the mountains: ember, white, autumn. How much of each is at a place (the shaders ask the same question, landW)
const _w = [0, 0, 0];
export function landW(x, z) { const r = Math.hypot(x, z); _w[0] = _w[1] = _w[2] = 0; if (r < 2350 || z < -.42 * r) return _w; let a = Math.atan2(z, x); if (a < -1) a += 6.2831853; const k = ss(2480, 2780, r + 60 * Math.sin(a * 9) + 35 * Math.sin(a * 23)) * ss(-.40, -.32, z / r); a += .06 * Math.sin(r * .011) + .04 * Math.sin(r * .027 + 1); const e = 1 - ss(.86, 1, a), w = ss(2.16, 2.30, a); _w[0] = e * k; _w[1] = (1 - e) * (1 - w) * k; _w[2] = w * k; return _w; }
function outland(x, z, L, n45, n22) { let h = 0; const [e, w, a] = L;
  if (e > 0) { // columns of basalt, six-sided, in crowds; between the crowds, fire
    const S = 44, rh = S * .8660254; let bd = 1e9, cx = 0, cz = 0; const j0 = Math.round(z / rh); for (let j = j0 - 1; j <= j0 + 1; j++) { const o = (j & 1) * .5, i0 = Math.round(x / S - o); for (let i = i0 - 1; i <= i0 + 1; i++) { const px = (i + o) * S, pz = j * rh, d = (x - px) ** 2 + (z - pz) ** 2; if (d < bd) { bd = d; cx = px; cz = pz; } } }
    const g = fbm(cx / 430 + 3, cz / 430, 2), q = ss(.0, .18, g), hh = gn(cx / 31 + 40, cz / 29) * .5 + .5, base = 822 + 30 * fbm(cx / 480 + 5, cz / 480, 2), v = Math.abs(gn(x / 230 + 11, z / 230) + .4 * gn(x / 90, z / 90)), ch = (1 - ss(.075, .118, v)) * (1 - ss(.10, .42, q)); let t = base + q * (26 + 330 * ss(.06, .42, g) + 64 * hh) + (1 - q) * hh * 9 + .8 * n22; t = lerp(t, 786, ch); h += e * t; }
  if (w > 0) { const u = (x * .8 + z * .6) / 128 + 1.6 * gn(x / 420, z / 420), f = u - Math.floor(u), du = f < .74 ? Math.pow(f / .74, 1.35) : 1 - ss(0, 1, (f - .74) / .26), am = 15 + 24 * ss(-.2, .3, gn(x / 350 + 4, z / 350)), p = fbm(x / 330 + 9, z / 330 + 2, 2); let t = 812 + 30 * fbm(x / 600, z / 600, 2) + am * du; t = lerp(t, 785, ss(.13, .20, p)); h += w * t; }
  if (a > 0) { const t0 = 862 + 105 * fbm(x / 460 + 1, z / 460, 3), q = t0 / 21, k = Math.floor(q); h += a * (21 * (k + ss(.30, .66, q - k)) + 4 * n45); }
  return h / (e + w + a); }

function heightFn(x, z) {
  const r = Math.hypot(x, z), s = z / (r + 1e-3); if (r > 3790) return -330;
  const n150 = gn(x / 150, z / 150), n45 = gn(x / 45, z / 45), n22 = gn(x / 22, z / 22), n9 = gn(x / 9 + 3, z / 9);
  const m = ss(-.50, -.345, s + .03 * gn(x / 260, z / 260));
  const warp = 190 * fbm(x / 640, z / 640, 2) + 46 * n150 + 15 * n45 + 5 * n22;
  // valley floor with stepped meadows
  const cd = loopDist(x, z), road = 1 - ss(62, 165, cd), basin = (1 - m) * ss(1120, 1400, r);
  let h = 50 + 36 * fbm(x / 430, z / 430, 3) + 5 * n45;
  const k = fbm(x / 390 + 9, z / 390 - 4, 2) + .02 * n45, open = (1 - road) * (1 - basin) * (1 - ss(900, 1000, r));
  if (open > 0) h += open * (58 * ss(.10, .135, k) + 66 * ss(.2, .235, k) + 40 * ss(.29, .32, k));
  const tx = x - TREE.x, tz = z - TREE.z, td = Math.hypot(tx, tz); h += 46 * Math.exp(-td * td / 52000);
  let sp = h; for (const [a, b, rad, hh] of SPIRES) { const dx = x - a, dz = z - b, d2 = dx * dx + dz * dz; if (d2 < rad * rad * 4) { const d = Math.sqrt(d2) + 7 * n45 + 2 * n22, t = 1 - ss(rad * .74, rad * 1.24, d); const skirt = 1 - ss(rad * .9, rad * 1.9, d); sp = Math.max(sp, h + skirt * 14 + t * (hh - 8 + 2 * n22 - Math.min(1, d2 / (rad * rad)) * 6)); } } h = sp;
  h = lerp(h, lerp(33 + 7 * n150, 7 + 3 * n150, ss(-620, -900, z)), road * (1 - ss(1150, 1300, r)));
  h = lerp(h, LAKE - 30 + 12 * n150 + 5 * n45, basin * (1 - road * .6));
  if (basin > 0) for (const [a, b, rad, hh] of SPIRES) if (b < -1250) { const dx = x - a, dz = z - b, d2 = dx * dx + dz * dz; if (d2 < rad * rad * 4) { const d = Math.sqrt(d2) + 9 * n45 + 4 * n22 + 2 * n9; h = Math.max(h, (1 - ss(rad * .82, rad * 1.3, d)) * hh + 4 * n22 - 14); } }
  // southern ring: tiers of cliffs and shelves, then peaks
  const rr = Math.min(r, 2000) + warp - (1 - m) * 1400; let up = 0;
  if (rr > 940) for (const [c, dh] of TIERS) { const t = ss(c - 17, c + 17, rr); up += dh * t; if (t > 0) up += t * .05 * Math.min(120, Math.max(0, rr - c)); }
  up += up > 5 ? 7 * fbm(x / 85, z / 85, 2) : 0;
  h += up * (1 - road * (1 - ss(900, 1050, r)) * .9);
  const pk = m * ss(1740, 2250, r) * (1 - ss(2600, 3350, r));
  if (pk > 0) h += pk * (120 + 640 * Math.max(0, ridges(x / 640 + 2.3, z / 640, 7)));
  { const dx = x - THRONE.x, dz = z - THRONE.z, d = Math.hypot(dx, dz) * (1 + .16 * n150 * .5) + 60 * gn(x / 260 + 4, z / 260); if (d < 1000 && z > 900) { const k = 1 - Math.max(0, d) / 1000, e = ridges(x / 420 - 1.7, z / 420 + 3.3, 7); h = Math.max(h, h * (1 - ss(0, .25, k)) + ss(0, .25, k) * (700 + 1330 * Math.pow(k, 1.45) + (420 * e - 60) * Math.sin(Math.min(1, k * 1.25) * Math.PI) * .9)); } }
  // seabed north of the wall, falling into the abyss
  const sea = (1 - m) * ss(1720, 1850, r); if (sea > 0) h = lerp(h, LAKE - 22 - (r - 1800) * .27 + 24 * n150 + 6 * n45 + 60 * fbm(x / 300, z / 300, 2), sea);
  { const L = landW(x, z), k = L[0] + L[1] + L[2]; if (k > 0) { const o = outland(x, z, L, n45, n22); h = lerp(h, Math.max(o, h - 760), k); } h = lerp(h, -330, lerp(ss(2700, 3500, r), ss(3540, 3625, r + 12 * n45), Math.min(1, k * 1.15))); }
  if (r > 1700) for (const [a, b, rad, hh] of MOUNTS) { const dx = x - a, dz = z - b, d2 = dx * dx + dz * dz; if (d2 < rad * rad * 6) { const d = Math.sqrt(d2) + rad * .3 * n150 + 11 * n45 + 5 * n22; const t = .52 * (1 - ss(rad * .75, rad * 1.02, d)) + .28 * (1 - ss(rad * 1.0, rad * 1.35, d)) + .2 * (1 - ss(rad * 1.3, rad * 2.2, d)); if (t > 0) h = Math.max(h, lerp(h, hh + 9 * n45, t)); } }
  // the shelf the city stands on, held up by its own cliff
  { const px = x - CITY.x, pz = z - CITY.z, d = Math.hypot(px, pz) + 20 * n150 + 7 * n45 + 3 * n22; if (d < 420) { const pm = 1 - ss(CITY.r + 4, CITY.r + 38, d); h = lerp(h, CITY.y + 1.2 * n45 + .6 * n22, pm); } }
  // terraced pools: the slope is cut into level basins with raised rims
  { const px = x - POOLS.x, pz = z - POOLS.z, d = Math.hypot(px, pz) + 34 * n150; if (d < 345) { const pm = 1 - ss(262, 338, d); const q = poolAt(x, z, n45); h = lerp(h, q[0], pm); } }
  // starting promontory
  { const ax = 1700, az = -486, bx = 1462, bz = -441, dx = bx - ax, dz = bz - az; const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); const d = Math.hypot(x - ax - dx * t, z - az - dz * t) + 5 * n45 + 2 * n22 + t * t * 40; const e = 1 - ss(44, 66, d); if (e > 0) h = lerp(h, Math.max(h * .0 + 837 + .5 * n45 - ss(24, 60, d) * 3, 0), e); }
  if (h > LAKE) h += (1.5 * n22 + .55 * n9) * ss(26, 70, Math.hypot(x - 1462, z + 447));
  return h;
}
export const H = (x, z) => { const u = clamp((x + DOM / 2) / CELL, 1, N - 3), v = clamp((z + DOM / 2) / CELL, 1, N - 3), i = u | 0, j = v | 0, f = u - i, g = v - j, f2 = f * f, f3 = f2 * f, g2 = g * g, g3 = g2 * g, k1 = 1 - f, m1 = 1 - g;
  const a = k1 * k1 * k1, b = 4 - 6 * f2 + 3 * f3, c = 1 + 3 * f + 3 * f2 - 3 * f3, d = f3; const row = o => a * HM[o - 1] + b * HM[o] + c * HM[o + 1] + d * HM[o + 2]; const o = j * N + i;
  const h = (m1 * m1 * m1 * row(o - N) + (4 - 6 * g2 + 3 * g3) * row(o) + (1 + 3 * g + 3 * g2 - 3 * g3) * row(o + N) + g3 * row(o + 2 * N)) / 36; if (h < LAKE + .5) return h;
  const m = ss(LAKE + .5, LAKE + 6, h) * ss(300, 380, Math.hypot(x - POOLS.x, z - POOLS.z)) * ss(26, 70, Math.hypot(x - 1462, z + 447)); return m > 0 ? h + m * ((det(x / 46, z / 46) - .5) * 1.9 + (det(x / 17.3 + .37, z / 17.3 + .37) - .5) * .7) : h; };
export const HN = (x, z, out, e = .8) => out.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize();
export const nrm = new Uint8Array(N * N * 4);

export async function buildHeights(prog) {
  let t = performance.now();
  for (let j = 0; j < N; j++) { const z = j * CELL - DOM / 2; for (let i = 0; i < N; i++) HM[j * N + i] = heightFn(i * CELL - DOM / 2, z); if (performance.now() - t > 80) { prog(j / N); await tick(); t = performance.now(); } }
  // the hero starts at the very tip of the promontory
  { let x = 1475, z = -443; const c = Math.sin(-2.0), s = Math.cos(-2.0); while (H(x + c * 4, z + s * 4) > 833 && x > 1330) { x += c; z += s; } CAVE.set(x - c * 19, 0, z - s * 19); START.x = x - c * 3.6; START.z = z - s * 3.6; }
  { let b = -1, bi = 0; for (let j = 0; j < N; j++) { const z = j * CELL - DOM / 2; if (Math.abs(z - THRONE.z) > 170) continue; for (let i = 0; i < N; i++) { const x = i * CELL - DOM / 2; if (Math.abs(x - THRONE.x) > 170) continue; if (HM[j * N + i] > b) { b = HM[j * N + i]; bi = j * N + i; } } } THRONE.x = (bi % N) * CELL - DOM / 2; THRONE.z = (bi / N | 0) * CELL - DOM / 2; THRONE.y = b - 16; const R0 = 95; for (let j = 0; j < N; j++) { const z = j * CELL - DOM / 2; if (Math.abs(z - THRONE.z) > R0) continue; for (let i = 0; i < N; i++) { const x = i * CELL - DOM / 2, d = Math.hypot(x - THRONE.x, z - THRONE.z); if (d < R0) HM[j * N + i] = lerp(THRONE.y + 3 * gn(x / 20, z / 20), HM[j * N + i], ss(30, R0, d)); } } }
  // cavity from two blurs
  const blur = (src, rad) => { const a = new Float32Array(N * N), b = new Float32Array(N * N), w = 1 / (2 * rad + 1);
    for (let j = 0; j < N; j++) { let s = 0; const o = j * N; for (let i = -rad; i <= rad; i++) s += src[o + clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { a[o + i] = s * w; s += src[o + Math.min(N - 1, i + rad + 1)] - src[o + Math.max(0, i - rad)]; } }
    const s = new Float32Array(N); for (let k = -rad; k <= rad; k++) { const o = clamp(k, 0, N - 1) * N; for (let i = 0; i < N; i++) s[i] += a[o + i]; }
    for (let j = 0; j < N; j++) { const o = j * N, p = Math.min(N - 1, j + rad + 1) * N, q = Math.max(0, j - rad) * N; for (let i = 0; i < N; i++) { b[o + i] = s[i] * w; s[i] += a[p + i] - a[q + i]; } } return b; };
  const b1 = blur(HM, 3); await tick(); const b2 = blur(HM, 16); await tick();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, hx = HM[k + (i < N - 1 ? 1 : 0)] - HM[k - (i > 0 ? 1 : 0)], hz = HM[k + (j < N - 1 ? N : 0)] - HM[k - (j > 0 ? N : 0)], l = 1 / Math.hypot(hx, 2 * CELL, hz);
    nrm[k * 4] = (-hx * l * .5 + .5) * 255; nrm[k * 4 + 1] = (-hz * l * .5 + .5) * 255; const h = HM[k];
    nrm[k * 4 + 2] = clamp(1 - Math.max(0, b1[k] - h) * .035 - Math.max(0, b2[k] - h) * .0042, .22, 1) * 255; nrm[k * 4 + 3] = clamp(.5 + (h - b1[k]) * .04, 0, 1) * 255; }
}
export const MK = 1024, mask = new Uint8Array(MK * MK * 4), PK = 512, poolTex = new Uint8Array(PK * PK);
export const forestAt = (x, z) => { const u = clamp((x + DOM / 2) / DOM * MK, 0, MK - 1) | 0, v = clamp((z + DOM / 2) / DOM * MK, 0, MK - 1) | 0; return mask[(v * MK + u) * 4] / 255; };
export async function buildMasks() { let t = performance.now(); const st = DOM / MK; for (let j = 0; j < MK; j++) { const z = (j + .5) * st - DOM / 2; for (let i = 0; i < MK; i++) { const x = (i + .5) * st - DOM / 2, r = Math.hypot(x, z), o = (j * MK + i) * 4; if (r > 3560) continue; const c = ((z + DOM / 2) / CELL | 0) * N + ((x + DOM / 2) / CELL | 0), h = HM[c]; if (h < LAKE + 2 || (r > R - 4 && h < SEA + 4)) continue;
      const dp = Math.hypot(x - POOLS.x, z - POOLS.z), pink = 1 - ss(250, 430, dp + 60 * gn(x / 120, z / 120)); mask[o + 1] = pink * 255; if (h > 1330) continue; const nx = nrm[c * 4] / 127.5 - 1, nz = nrm[c * 4 + 1] / 127.5 - 1, ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)); let d = ss(-.10, .16, fbm(x / 230 + 3, z / 230, 3) + (r > 1000 ? .13 : 0)); d *= ss(.66, .82, ny) * ss(1330, 1130, h) * (r < 1300 ? ss(66, 110, loopDist(x, z)) : 1) * ss(LAKE + 3, LAKE + 9, h) * ss(26, 70, Math.hypot(x - START.x - 14, z - START.z)); if (dp < 340) d *= .10; if (r > 2400) { const L = landW(x, z); d = (d * (1 - L[0] - L[1]) + L[2] * .22 * ss(.70, .84, ny)) * ss(3540, 3480, r); d = clamp(d, 0, 1); } mask[o] = d * 255; } if (performance.now() - t > 60) { await tick(); t = performance.now(); } }
  for (let j = 0; j < PK; j++) for (let i = 0; i < PK; i++) { const x = POOLS.x - 380 + (i + .5) * 760 / PK, z = POOLS.z - 380 + (j + .5) * 760 / PK, d = Math.hypot(x - POOLS.x, z - POOLS.z) + 34 * gn(x / 150, z / 150); if (d > 300) continue; poolTex[j * PK + i] = clamp(poolAt(x, z, gn(x / 45, z / 45))[1] * ss(292, 262, d), 0, 1) * 255; }
  // depth grows away from the rims
  { let a = Float32Array.from(poolTex), b = new Float32Array(PK * PK); const m = a.slice(), rr = 11; for (let p = 0; p < 4; p++) { for (let j = 0; j < PK; j++) for (let i = 0; i < PK; i++) { let s = 0; for (let k = -rr; k <= rr; k += 2) s += a[p & 1 ? clamp(j + k, 0, PK - 1) * PK + i : j * PK + clamp(i + k, 0, PK - 1)]; b[j * PK + i] = s / (rr + 1); } [a, b] = [b, a]; } for (let i = 0; i < PK * PK; i++) poolTex[i] = m[i] * (.44 + .56 * ss(120, 250, a[i])); } }
// darken the ground under a plant so distant woods sit on the land
export function stampShade(x, z, rad, k) { const ci = (x + DOM / 2) / CELL, cj = (z + DOM / 2) / CELL, r = rad / CELL; for (let j = Math.ceil(cj - r); j <= cj + r; j++) for (let i = Math.ceil(ci - r); i <= ci + r; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const d = Math.hypot(i - ci, j - cj) / r; if (d < 1) { const o = (j * N + i) * 4 + 2; nrm[o] *= 1 - k * (1 - d * d); } } }
export function uploadHeights(aniso) {
  const t = new THREE.DataTexture(HM, N, N, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; G.uH.value = t;
  const n = new THREE.DataTexture(nrm, N, N, THREE.RGBAFormat); n.minFilter = THREE.LinearMipmapLinearFilter; n.magFilter = THREE.LinearFilter; n.generateMipmaps = true; n.anisotropy = aniso; n.needsUpdate = true; G.uNrm.value = n;
  const lin = (d, w, f) => { const q = new THREE.DataTexture(d, w, w, f); q.minFilter = THREE.LinearMipmapLinearFilter; q.magFilter = THREE.LinearFilter; q.generateMipmaps = true; q.unpackAlignment = 1; q.needsUpdate = true; return q; }; G.uMask.value = lin(mask, MK, THREE.RGBAFormat); G.uPool.value = lin(poolTex, PK, THREE.RedFormat);
}

// Painted ground: flat patches of colour, brush strokes down the cliffs, ink in the cracks.
export const LAND = /* glsl */`
vec4 side(vec3 p,vec2 w,vec2 s,vec2 o){return texture(uNoise,p.zy/s+o)*w.x+texture(uNoise,p.xy/s+o)*w.y;}
vec3 rockCol(vec3 p,vec3 n,float dist,out float hx,out float moss){
  vec2 w=pow(abs(n.xz)+1e-3,vec2(4.));w/=w.x+w.y;float near=exp(-dist/45.),mid=exp(-dist/420.);
  vec4 a=side(p,w,vec2(420.,640.),vec2(.1,.3)),b=side(p,w,vec2(97.,260.),vec2(.7,.2)),c=side(p,w,vec2(26.,71.),vec2(.4,.9)),d=side(p,w,vec2(5.3,9.),vec2(.2,.6));
  float str=texture(uNoise,vec2(p.y/76.+a.r*.5+b.r*.12,.37)).r,str2=texture(uNoise,vec2(p.y/17.+a.b*.7+c.r*.10,.71)).b;
  float f=a.r*.32+b.r*.34+mix(.5,c.b,mid)*.16+str*.24+(d.r-.5)*.16*near;
  vec3 k0=vec3(.100,.108,.180),k1=vec3(.180,.176,.215),k2=vec3(.285,.262,.260),k3=vec3(.390,.352,.315);
  vec3 r=mix(k1,k2,tone(f,.475));r=mix(r,k3,tone(f,.575));r=mix(r,k0,1.-tone(f,.395));r=mix(r,r*vec3(1.25,.93,.72),tone(a.b,.55)*.7);
  float cr=ink(b.b-.5+(c.r-.5)*.3,1.6)*tone(a.g+c.g*.4,.62)+ink(str2-.5+(b.r-.5)*.35,1.3)*tone(c.b,.50)*.8*mid;cr+=ink(c.r-.5+(d.b-.5)*.2,1.2)*tone(b.g,.5)*near;
  r=mix(r,vec3(.030,.032,.085),sat(cr)*.72);
  float m=b.b*.36+c.r*.28+a.g*.10+n.y*.62;moss=tone(m,.60)*smoothstep(1560.,1180.,p.y);r=mix(r,mix(vec3(.030,.110,.055),mix(vec3(.080,.215,.050),vec3(.200,.360,.070),tone(c.r,.56)),tone(b.r+c.b*.3,.62)),moss*.92);
  hx=(b.r*7.+a.r*16.+str*5.)*.55*(.25+.75*mid)+(c.r*2.2+c.b)*.5*mid+d.r*.26*near;return r;}
// the same cliffs with real surface: ledges, cracks, stains and lichen at every distance
vec3 rockRich(vec3 p,vec3 n,float dist,out float hx,out float moss){
  vec2 w=pow(abs(n.xz)+1e-3,vec2(4.));w/=w.x+w.y;float n2=exp(-dist/90.),n3=exp(-dist/600.);vec4 a=side(p,w,vec2(420.,640.),vec2(.1,.3)),b=side(p,w,vec2(97.,190.),vec2(.7,.2));
  float yy=p.y+a.r*34.+b.r*13.;float s1=texture(uNoise,vec2(yy/83.,.37)).r,s2=texture(uNoise,vec2(yy/19.+b.b*.4,.71)).b;
  vec4 t=scanSide(0,p,n,dist,dn());float tl=dot(t.rgb,vec3(.3,.59,.11))/.2745;
  hx=a.r*16.*fz(420.,dist)+b.r*8.*fz(97.,dist)+s2*3.0*n3*fz(19.,dist);
  float f=a.b*.30+b.b*.30+s1*.40;vec3 r=mix(vec3(.150,.128,.112),vec3(.345,.302,.250),smoothstep(.32,.62,f));r=mix(r,vec3(.385,.268,.165),smoothstep(.50,.70,s1)*.60);r=mix(r,vec3(.235,.250,.265),smoothstep(.50,.72,b.g*.5+a.g*.5)*.60);
  r*=mix(vec3(1.),t.rgb/.2745,.85)*mix(.52,1.30,smoothstep(.10,.85,t.a))*mix(.80,1.12,s2);
  float up=smoothstep(.45,.75,n.y),hz=p.x*.7+p.z*.7;float stain=smoothstep(.55,.78,texture(uNoise,vec2(hz/23.,p.y/250.)).b)*(1.-up);r=mix(r,r*vec3(.42,.44,.46),stain*.6);
  float m=b.b*.30+b.r*.20+t.a*.16+n.y*.70-tl*.06;moss=smoothstep(.62,.72,m)*smoothstep(1560.,1180.,p.y);vec3 mc=mix(vec3(.036,.066,.014),vec3(.150,.190,.036),sat(t.a*.6+b.r*.6-.1))*(.55+.55*tl);r=mix(r,mc,moss*.94);return r;}
float snowK=0.; vec3 landEm=vec3(0.);
float snowOff=0.;
vec3 snowLine(vec3 al,vec3 p,vec3 n,float br){float sn=p.y+(br-.5)*260.+n.y*150.;float s=smoothstep(1290.,1470.,sn)*smoothstep(.40,.58,n.y+(br-.5)*.45)*(1.-snowOff);float g=texture(uNoise,p.xz/3.1).b;snowK=s;return mix(al,mix(vec3(.24,.33,.51),vec3(.355,.40,.485),smoothstep(.50,.92,n.y))*(.84+.30*g),s);}
// little round crowns: how a forest looks from far away
vec3 crowns(vec2 q,out vec3 cn,out float ht){vec2 u=q/118.;float g=texture(uNoise,u).g,gx=texture(uNoise,u+vec2(.0035,0.)).g-g,gz=texture(uNoise,u+vec2(0.,.0035)).g-g;ht=1.-g*g;cn=normalize(vec3(gx*20.,.55,gz*20.));float k=texture(uNoise,q/71.+.3).b*.6+texture(uNoise,q/410.).r*.5;
  vec3 c=mix(vec3(.020,.105,.055),vec3(.055,.190,.050),tone(k,.50));c=mix(c,vec3(.130,.285,.055),tone(k,.60));return c*mix(.45,1.,smoothstep(.05,.4,ht));}
vec3 land(vec3 p,inout vec3 n,float ao,float edge,float dist,float fr){
  float hx=0.,moss=0.;vec3 al=vec3(.2),n0=n;bool sea=inSea(p);vec4 b=texture(uNoise,p.xz/37.+.21);float gk=sea?0.:tone(n0.y+(b.r-.5)*.24+(texture(uNoise,p.xz/6.3).r-.5)*.22,.715);{vec3 lq=landW(p.xz);gk*=1.-lq.x-lq.y;}vec2 gp=p.xz,gx=dFdx(gp),gy=dFdy(gp);
  al=rockRich(p,n,dist,hx,moss);n=normalize(bump(n,p,hx,1.15)+gN*(1.-moss*.5)*1.15);
  if(!sea){vec3 g=grassCol(p.xz);float lit=sat(edge*1.3-.15);g=mix(g*.82,g*1.12,lit);if(gk>0.){g=turfG(g,gp,gx,gy,dist,1.);al=mix(al,g,gk);n=normalize(mix(n,normalize(n0+gN*.7),gk));landTr=.34*gk;}landTr=max(landTr,.3*moss);
    float fk=fr*smoothstep(150.,620.,dist)*.55;al=mix(al,mix(vec3(.030,.120,.048),mix(vec3(.30,.070,.012),vec3(.46,.20,.025),b.r),landW(p.xz).z)*(.6+.8*b.b),fk);eW=mix(eW,mix(.42,.10,gk*smoothstep(70.,15.,dist)),max(fk,gk));float cv=smoothstep(17.,10.,distance(p,vec3(CVX,CVY,CVZ)));al=mix(al,mix(vec3(.20,.17,.17),vec3(.36,.30,.26),tone(b.b*.6+texture(uNoise,p.xz/3.1).r*.4,.5)),cv*gk);
    float sh=smoothstep(LAKE+3.6+b.r*2.,LAKE+2.4+b.r*2.,p.y);vec4 s1=texture(uNoise,p.xz/2.3),s2=texture(uNoise,p.xz/.47);float rp=.5+.5*sin((p.x*.8+p.z*.6+s1.r*1.3+b.r*4.)*7.),nr1=exp(-dist/22.);al=mix(al,mix(vec3(.50,.42,.29),vec3(.76,.67,.48),smoothstep(.36,.64,b.b*.40+texture(uNoise,mat2(.8,.6,-.6,.8)*p.xz/13.7).r*.32+s1.r*.28))*(.86+.28*s1.b)*mix(1.,.72+.30*rp+.26*s2.r,nr1),sh*smoothstep(.75,.85,n0.y));al*=mix(1.,.62,smoothstep(LAKE+1.1,LAKE+.8,p.y));
    vec3 lw=landW(p.xz);if(lw.x+lw.y+lw.z>.001){float fl=smoothstep(.58,.80,n0.y);vec4 e1=texture(uNoise,p.xz/61.),e2=texture(uNoise,p.xz/7.3);
      if(lw.x>.001){vec3 bs=mix(vec3(.028,.027,.036),vec3(.112,.098,.106),e2.r*.55+b.b*.45);bs*=.75+.5*lum(al)/.25;float mo=smoothstep(.49,.64,e1.r*.6+e2.b*.4);bs=mix(bs,mix(vec3(.085,.010,.016),vec3(.34,.055,.022),e1.b*.7+e2.r*.3),fl*mo*.90);{vec2 cq=p.xz/38.;float c0=abs(texture(uNoise,cq).r-.5),c3=abs(texture(uNoise,p.xz/9.1+.3).b-.5);float ck=smoothstep(.022,.004,c0+c3*.05)*fl*(1.-mo)*smoothstep(.40,.60,texture(uNoise,p.xz/310.).g);landEm+=HOT*lw.x*ck*(.30+.12*sin(uTime*1.3+p.x*.05));}al=mix(al,bs,lw.x);landTr*=1.-lw.x;float lv=smoothstep(792.5,789.,p.y)*lw.x;if(lv>0.){float c1=texture(uNoise,p.xz/47.+vec2(uTime*.0050,uTime*.0026)).r,c2=texture(uNoise,p.xz/12.-uTime*.0065).b;float ho=smoothstep(.45,.60,c1*.62+c2*.38);al=mix(al,vec3(.018,.014,.016),lv);landEm+=HOT*lv*(.05+1.25*ho*ho+.5*smoothstep(790.6,791.8,p.y));n=normalize(mix(n,n0,lv*.7));}else landEm+=HOT*lw.x*.10*exp(-max(p.y-791.,0.)/9.);}
      if(lw.y>.001){float rp=.5+.5*sin((p.x*.8+p.z*.6+e1.r*7.+b.r*9.)*1.9),nr2=exp(-dist/60.);vec3 ws=mix(vec3(.56,.50,.42),vec3(.77,.73,.66),smoothstep(.30,.68,b.b*.5+e1.r*.5))*mix(1.,.86+.20*rp,nr2)*(.93+.14*e2.b);al=mix(al,mix(mix(ws*vec3(.86,.80,.78),al*vec3(1.35,1.30,1.25),smoothstep(.42,.20,n0.y)),ws,fl),lw.y);landTr*=1.-lw.y;float lv=smoothstep(791.5,789.4,p.y)*lw.y;if(lv>0.){vec3 vv=normalize(p-uCam);vec4 wv=texture(uWater,p.xz/7.+uTime*vec2(.02,.013));vec3 wn=normalize(vec3((wv.x-.5)*.10,1.,(wv.y-.5)*.10));vec3 rr=reflect(vv,wn);float F=.10+.88*pow(1.-sat(-dot(vv,wn)),3.);al=mix(al,vec3(.05,.22,.24)*(.4+.6*smoothstep(786.,791.,p.y)),lv);landEm+=lv*F*sky(rr,1.5)*.92;n=normalize(mix(n,vec3(0.,1.,0.),lv));}}}
    al=snowLine(al,p,normalize(mix(n0,n,.25)),b.r);float ps=max(snowK,sh);if(snowK>0.&&dist<60.){float sp=step(.985,texture(uNoise,p.xz/.19).r*.6+texture(uNoise,p.xz/.043).b*.55);al+=vec3(.5)*sp*snowK*smoothstep(12.,1.,dist)*step(.6,fract(dot(normalize(p-uCam),vec3(37.,71.,53.))));}
    if(ps>.02&&dist<8.){vec2 f=fld(p.xz).zw;float am=min(1.,length(f));al*=1.-.30*am*ps;n=normalize(bump(n,p,-am*.016*ps,1.));}
    for(int i=0;i<4;i++){float sr=uScar[i].w,T=uScarT[i];if(sr<=0.||T>50.)continue;vec3 d=p-uScar[i].xyz;float l=length(d)/sr;if(l>1.7)continue;float fd=smoothstep(50.,32.,T);float c=textureLod(uNoise,p.xz/(sr*1.7),0.).r,c2=textureLod(uNoise,p.xz/(sr*.55)+.3,0.).r,c3=textureLod(uNoise,p.xz/(sr*.21),0.).r;float an=atan(d.z,d.x),ry=textureLod(uNoise,vec2(an*1.9,.4+l*.05),0.).r;float burn=smoothstep(1.35,.15,l+(c-.5)*.9-(ry-.5)*1.1);al=mix(al,al*vec3(.15,.13,.12)+vec3(.012,.010,.010),burn*fd);float cr=smoothstep(.030,.004,abs(c2-.5))*smoothstep(1.05,.2,l)+smoothstep(.024,.004,abs(c3-.5))*smoothstep(.6,.05,l)*.7;if(l<.5&&dist<3.){float c4=textureLod(uNoise,p.xz/.62+.17,0.).r;cr+=smoothstep(.034,.006,abs(c4-.5))*smoothstep(.5,.0,l)*.6*smoothstep(3.,1.,dist);}landEm+=HOT*sat(cr)*(exp(-T*.55)*1.5);n=normalize(bump(n,p,-(smoothstep(.95,.0,l)*sr*.10+cr*sr*.01)*fd,1.));}}
  else{vec3 sand=mix(vec3(.42,.44,.38),vec3(.66,.64,.52),tone(b.b,.5));vec4 q=texture(uNoise,p.xz/61.);vec3 cor=q.g>.6?vec3(.80,.16,.28):q.r>.55?vec3(.86,.42,.12):b.g>.5?vec3(.52,.20,.66):vec3(.10,.50,.46);
    al=mix(mix(al*.9,sand,tone(n.y,.72)),cor,tone(b.g*.5+q.b*.6,.56)*.8);}
  return al;}
`;

const FINE = 6; // levels finer than the height grid, filled in by the spline
class Quad { constructor() { // min/max per node for culling
    this.lv = []; const L = 64, c = N / L; let mn = new Float32Array(L * L).fill(1e9), mx = new Float32Array(L * L).fill(-1e9);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { let a = 1e9, b = -1e9; for (let y = j * c; y <= Math.min(N - 1, (j + 1) * c); y += 2) for (let x = i * c; x <= Math.min(N - 1, (i + 1) * c); x += 2) { const h = HM[y * N + x]; if (h < a) a = h; if (h > b) b = h; } mn[j * L + i] = a - 8; mx[j * L + i] = b + 8; }
    this.lv.push([L, mn, mx]); for (let l = L / 2; l >= 1; l /= 2) { const [pl, pn, px] = this.lv[this.lv.length - 1], n = new Float32Array(l * l), x = new Float32Array(l * l); for (let j = 0; j < l; j++) for (let i = 0; i < l; i++) { const q = [j * 2 * pl + i * 2, j * 2 * pl + i * 2 + 1, (j * 2 + 1) * pl + i * 2, (j * 2 + 1) * pl + i * 2 + 1]; n[j * l + i] = Math.min(...q.map(k => pn[k])); x[j * l + i] = Math.max(...q.map(k => px[k])); } this.lv.push([l, n, x]); } }
  select(cam, fr, out, rg) { const box = this.box ||= new THREE.Box3(); let n = 0; const F = FINE; const go = (l0, i, j) => { const lv = l0, sub = lv < F ? F - lv : 0, q = this.lv[Math.max(0, lv - F)], L = q[0] << sub, mn = q[1], mx = q[2], s = DOM / L, x = i * s - DOM / 2, z = j * s - DOM / 2, k = (j >> sub) * q[0] + (i >> sub); box.min.set(x, mn[k], z); box.max.set(x + s, mx[k], z + s); if (fr && !fr.intersectsBox(box)) return;
      if (lv > 0 && box.distanceToPoint(cam) < rg[lv - 1]) { go(lv - 1, i * 2, j * 2); go(lv - 1, i * 2 + 1, j * 2); go(lv - 1, i * 2, j * 2 + 1); go(lv - 1, i * 2 + 1, j * 2 + 1); } else if (n < 1900) { out[n * 4] = x; out[n * 4 + 1] = z; out[n * 4 + 2] = s; out[n * 4 + 3] = rg[lv]; n++; } }; go(this.lv.length - 1 + F, 0, 0); return n; } }

export class Terrain {
  constructor() { this.q = new Quad(); this.setDetail(1); const S = 32, p = [], ix = []; for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) p.push(i / S, 0, j / S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + 1, c = a + S + 1, d = c + 1; if ((i + j) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
    const vert = /* glsl */`in vec4 aI; out vec3 vP;
      uniform vec3 uLodCam;
      void main(){ vec2 g=position.xz; vec2 xz=aI.xy+g*aI.z; float c=aI.z/32.; float d=distance(uLodCam,vec3(xz.x,texelFetch(uH,ivec2(clamp((xz+DOM*.5)/CELL,vec2(0.),vec2(2047.))),0).r,xz.y)); float k=smoothstep(.72,.98,d/aI.w);
        xz-=fract(g*16.)*2.*c*k; vP=vec3(xz.x,hG(xz),xz.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    const CV = `\n#define CVX ${CAVE.x.toFixed(1)}\n#define CVY ${H(CAVE.x, CAVE.z).toFixed(1)}\n#define CVZ ${CAVE.z.toFixed(1)}\n`;
    const frag = CV + LAND + /* glsl */`in vec3 vP; void main(){ vec2 uv=(vP.xz+DOM*.5)/DOM; vec4 b=texture(uNrm,uv+.5/2048.); vec3 n; n.xz=b.xy*2.-1.; n.y=sqrt(max(1.-dot(n.xz,n.xz),.004)); n=normalize(n); eN=n; eW=.75;
        float d=distance(vP,uCam); float ao=b.z; vec2 pu=(vP.xz-POOLC+380.)/760.; float pw=0.; if(max(abs(pu.x-.5),abs(pu.y-.5))<.5)pw=textureLod(uPool,pu,0.).r;
        vec3 al=land(vP,n,ao,b.w,d,texture(uMask,uv).r);
        float pz=smoothstep(350.,270.,distance(vP.xz,POOLC));
        if(pz>0.){ vec4 q=texture(uNoise,vP.xz/29.); vec3 tr=mix(vec3(.36,.285,.235),vec3(.50,.415,.335),tone(q.b,.5)); // cream rims, veils between the terraces
          float flat1=tone(b.y*0.+eN.y,.86); al=mix(al,mix(tr*vec3(.80,.72,.76),tr,flat1),pz*mix(.85,.80*tone(q.r+(1.-pw)*.12,.50),flat1)); vec2 sd=vec2(vP.x+vP.z,vP.y+uTime*7.); float fl=tone(texture(uNoise,sd/vec2(17.,90.)).r*.6+texture(uNoise,sd/vec2(5.,37.)).b*.4,.53)*(1.-flat1)*step(LAKE,vP.y); al=mix(al,vec3(.86,1.,1.04),fl*pz*.85); }
        float w=tone(pw*smoothstep(.955,.985,eN.y),.35);
        if(w>.01){ vec2 p=vP.xz; float dp=smoothstep(.42,1.,pw); vec3 c=mix(vec3(.38,.92,.76),vec3(.10,.68,.64),tone(dp+(texture(uNoise,p/57.).b-.5)*.2,.22)); c=mix(c,vec3(.025,.46,.56),tone(dp+(texture(uNoise,p/43.).r-.5)*.35,.56));c=mix(c,vec3(.012,.30,.46),tone(dp+(texture(uNoise,p/71.).b-.5)*.4,.88));
          float c1=min(texture(uNoise,p/31.+uTime*.006).g,texture(uNoise,p/23.-uTime*.008).g); c=mix(c,vec3(.55,.98,.90),tone(c1,.50)*.30*smoothstep(260.,40.,d)); vec4 wv=texture(uWater,p/9.+uTime*vec2(.03,.02)); vec3 wn=normalize(vec3((wv.x-.5)*.5,1.,(wv.y-.5)*.5)); vec3 v=normalize(vP-uCam); vec3 r=reflect(v,wn); float F=.04+.75*pow(1.-sat(-dot(v,wn)),4.);
          float vis=sunVis(vP,vec3(0,1,0)); vec3 col=c*(uSunC*.27*(.35+.65*cel(vis))+vec3(.12,.18,.26)); col=mix(col,sky(r,2.),F); col+=uSunC*vis*tone(pow(sat(dot(r,uSun)),90.),.4)*.9; float fo=smoothstep(.10,.0,abs(pw-.42-.03*sin(uTime*.7+p.x*.2)))+tone(.47-pw,.0); col=mix(col,vec3(1.35,1.5,1.5)*(.45+.55*vis),sat(fo)*.8);
          vec3 base=shade(al,n,vP,ao,.12,0.,0.,20.); o=vec4(mix(base,col+pulseGlow(vP)*.4,w),1.); NOUT(vec3(0.,1.,0.),mix(oN.a,.12,w)); return; }
        o=vec4(shade(al,n,vP,ao,.12,landTr,0.,20.)+landEm,1.); }`;
    const make = lc => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const a = new THREE.InstancedBufferAttribute(new Float32Array(1900 * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); const m = new THREE.Mesh(g, mk({ vert, frag, shadow: true, uniforms: { uLodCam: lc } })); m.frustumCulled = false; return m; };
    this.uL = { value: V(0, 0, 0) }; this.uS = { value: V(0, 0, 0) }; this.mesh = make(this.uL); this.shadowMesh = make(this.uS); this.shadowMesh.material = this.shadowMesh.material.userData.shadow; this.shadowMesh.visible = false; }
  setDetail(k) { this.rg = [1.4 * k, 3.4 * k, 9 * k, 22 * k, 48 * k, 105 * k, 240 * k, 540 * k, 1200 * k, 2600 * k, 5400 * k, 1e5, 1e6]; }
  update(cam, fr) { this.uL.value.copy(cam); const a = this.mesh.geometry.attributes.aI; const n = this.q.select(cam, fr, a.array, this.rg); this.mesh.geometry.instanceCount = n; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  updateShadow(cam, near, fr) { this.uS.value.copy(cam); const a = this.shadowMesh.geometry.attributes.aI; const n = this.q.select(cam, fr, a.array, near ? this.rg.map(x => x * .7) : [0, 0, 0, 0, 0, 0, 60, 220, 1900, 5000, 9000, 1e5, 1e6]); this.shadowMesh.geometry.instanceCount = n; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
}

// ---- things you can stand on that are not terrain
export const solids = [];
const same = (p, o) => o.copy(p);
export const fixed = (s, o, geo, k) => { o.updateMatrixWorld(); const M = o.matrixWorld.clone(), I = M.clone().invert(); return exact(s, geo, k, (p, q) => q.copy(p).applyMatrix4(I), n => n.transformDirection(M)); };
export function addSolid(s) { const o = Object.assign({ toL: same, toW: same }, s); solids.push(o); return o; }

const islandSd = seed => (x, y, z) => { const r = Math.hypot(x, z), n = vn3(x * 1.7 + seed, y * 1.3, z * 1.7), n2 = vn3(x * 4.3, y * 3.1 + seed, z * 4.3), n3 = vn3(x * 9, y * 7, z * 9 + seed); const t = clamp(1 + y / 1.35, 0.02, 1); const rad = .92 * t ** .62 + .10 * n * (1.4 - t) + .05 * n2;
  return smax((r - rad) * .62 + .02 * n3, y - .055 * vn3(x * 2 + seed, 0, z * 2) - .03 * n2 * .5, .07); };
export const ISLANDS = [[690, 470, -770, 120], [240, 395, -1230, 78], [-560, 610, -540, 128], [-1040, 690, -330, 92], [330, 640, 330, 128], [880, 735, 130, 74], [-330, 845, -1470, 96], [1250, 640, -610, 62], [-820, 700, 420, 104], [560, 850, -1190, 58]];

const rockV = /* glsl */`out vec3 vP; out vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const isle = {}, UPPER = V(0, 0, 0); // a room above the sky
export async function buildSolids(scene, prog) {
  const CV = `\n#define CVX ${CAVE.x.toFixed(1)}\n#define CVY ${H(CAVE.x, CAVE.z).toFixed(1)}\n#define CVZ ${CAVE.z.toFixed(1)}\n`, rockF = (fr, pre = '') => CV + LAND + /* glsl */`in vec3 vP; in vec3 vN; void main(){ ${pre} vec3 n=normalize(vN); eN=n; eW=.85; float d=distance(vP,uCam); vec3 al=land(vP,n,1.,.6,d,${fr}*smoothstep(.55,.75,normalize(vN).y)); o=vec4(shade(al,n,vP,.55+.45*sat(n.y*.5+.6),.12,landTr,0.,20.)+landEm,1.); }`;
  const rockM = mk({ vert: rockV, frag: rockF('0.'), shadow: true }), eaveM = mk({ vert: rockV, frag: rockF('.95'), shadow: true });
  const boneM = mk({ vert: rockV, frag: CV + LAND + /* glsl */`in vec3 vP; in vec3 vN; void main(){ vec3 n=normalize(vN); eN=n; eW=.9; float d=distance(vP,uCam); vec4 a=texture(uNoise,vP.xy/31.),b=texture(uNoise,vP.zy/9.); float f=a.r*.6+b.b*.45; vec3 al=mix(vec3(.46,.45,.48),vec3(.80,.76,.66),tone(f,.46)); al=mix(al,vec3(.97,.94,.84),tone(f,.58)); al=mix(al,vec3(.10,.08,.12),ink(b.r-.5,1.3)*.6*exp(-d/300.)); float m=tone(n.y*.6+a.b*.6,.62); al=mix(al,mix(vec3(.05,.16,.06),vec3(.16,.33,.07),tone(b.b,.5)),m*.92); al*=mix(1.,.6,smoothstep(LAKE+5.,LAKE,vP.y)); float hg=0.;al=grain(al,vP,n,d,1.,hg);n=bump(n,vP,(a.r*1.4*fz(31.,d)+b.r*.5*fz(9.,d))*exp(-d/500.)+hg,1.); o=vec4(shade(al,n,vP,.6+.4*n.y,.2,0.,0.,24.),1.); }`, shadow: true });
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o; }, bs = (o, c, r) => { o.userData.bs = [c, r]; };
  isle.rockF = rockF; isle.CV = CV; isle.LAND = LAND; isle.rockV = rockV; isle.rockM = rockM; isle.boneM = boneM;
  // islands
  const sds = isle.sds = [islandSd(1.3), islandSd(7.7), islandSd(23.1)], gs = [];
  for (const s of sds) { gs.push(await sculpt(s, [-1.25, -1.5, -1.25], [1.25, .2, 1.25], .034)); prog(.1 + gs.length * .05); await tick(); }
  ISLANDS.forEach(([x, y, z, r], i) => { const o = add(gs[i % 3], rockM); o.position.set(x, y, z); o.scale.setScalar(r); o.rotation.y = i * 1.7; o.updateMatrixWorld(); const inv = o.matrixWorld.clone().invert(), q = V(0, 0, 0), sd = sds[i % 3]; bs(o, V(x, y - r * .5, z), r * 1.35); addSolid({ isle: 1, c: V(x, y - r * .5, z), rad: r * 1.7, sd: p => { q.copy(p).applyMatrix4(inv); return sd(q.x, q.y, q.z) * r; } }); fixed(solids[solids.length - 1], o, gs[i % 3], r); });
  isle.add = (x, y, z, r, yaw = 0) => { const k = 1, o = add(gs[k], rockM); o.position.set(x, y, z); o.scale.setScalar(r); o.rotation.y = yaw; o.updateMatrixWorld(); const inv = o.matrixWorld.clone().invert(), q = V(0, 0, 0), sd = sds[k]; bs(o, V(x, y - r * .5, z), r * 1.35); addSolid({ isle: 1, c: V(x, y - r * .5, z), rad: r * 1.7, sd: p => { q.copy(p).applyMatrix4(inv); return sd(q.x, q.y, q.z) * r; } }); fixed(solids[solids.length - 1], o, gs[k], r); return o; }; UPPER.set(-260, 3180, -420); isle.add(UPPER.x, UPPER.y, UPPER.z, 46, .8);
  // the arch over the walkers' road
  { const th = -.92, cx = LOOP.x + LOOP.a * Math.cos(th), cz = LOOP.z + LOOP.b * Math.sin(th), out = new THREE.Vector2(Math.cos(th) / LOOP.a, Math.sin(th) / LOOP.b).normalize(); const pts = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12, w = Math.cos(a) * 205, h = Math.sin(a) ** .75 * 352; pts.push([out.x * w, h - 12, out.y * w, 34 + 26 * Math.abs(Math.cos(a)) ** 2 + (i % 3) * 3]); }
    const sd = (x, y, z) => { let d = 1e9; for (let i = 0; i < 12; i++) d = smin(d, cap(x, y, z, pts[i], pts[i + 1], pts[i][3], pts[i + 1][3]), 14); return (d + 9 * vn3(x / 34, y / 26, z / 34) + 4 * vn3(x / 13, y / 9, z / 13)) * .8; };
    const g = await sculpt(sd, [-250, -40, -250], [250, 415, 250], 5); isle.arch = { g, sd, r: 380 }; const o = add(g, rockM); o.position.set(cx, 26, cz); bs(o, V(cx, 180, cz), 360); addSolid({ c: V(cx, 180, cz), rad: 380, sd: p => sd(p.x - cx, p.y - 26, p.z - cz) }); fixed(solids[solids.length - 1], o, g, 1); ARCH.set(cx, 26, cz); prog(.4); await tick(); }
  // bones of an older giant, lying in the shallows at the foot of the wall
  { const cx = -800, cz = -1290, y0 = LAKE - 18, ya = .55, c = Math.cos(ya), s = Math.sin(ya); const ribs = []; for (let i = 0; i < 10; i++) { const z = -190 + i * 40, k = Math.sin((i + 1.2) / 11.5 * Math.PI) ** .7, w = 78 * k, h = 142 * k, lean = 16; for (const sx of [-1, 1]) { const P = []; for (let j = 0; j <= 6; j++) { const a = j / 6; P.push([sx * w * Math.sin(a * 2.5) * (1 + .18 * a), h * (1 - a) * (1.02) + Math.sin(a * 3) * 12, z + lean * a * a, 6.4 - 3.4 * a]); } if (!(i === 6 && sx > 0)) ribs.push(P); } }
    const sd0 = (x, y, z) => { let d = 1e9; for (const P of ribs) { if (Math.abs(z - P[0][2]) > 46) continue; for (let j = 0; j < 6; j++) d = Math.min(d, cap(x, y, z, P[j], P[j + 1], P[j][3], P[j + 1][3])); }
      const t = clamp((z + 215) / 460, 0, 1), ht = 142 * Math.sin(clamp((t * 10.6 + .8) / 11.5, .05, .97) * Math.PI) ** .7; const v = Math.abs(((z + 215) / 20) % 1 - .5) * 2; if (z > -225 && z < 250) { d = smin(d, Math.hypot(x, y - ht) - (5 + 6 * (1 - v * v)), 5); d = Math.min(d, Math.hypot(x, Math.max(0, Math.abs(y - ht - 13) - 8), (v) * 9) - 2.6); } else d = Math.min(d, Math.max(Math.abs(z) - 215, 5)); return d + .5 * vn3(x / 6, y / 6, z / 6); };
    const g = await sculpt(sd0, [-105, -8, -240], [105, 172, 262], 2.3); isle.bones = { g, sd: sd0, r: 290 }; const o = add(g, boneM); o.position.set(cx, y0, cz); o.rotation.y = ya; BONES.set(cx, y0, cz); const q = V(0, 0, 0); bs(o, V(cx, 60, cz), 300); addSolid({ c: V(cx, 60, cz), rad: 300, sd: p => { const x = p.x - cx, z = p.z - cz; return sd0(x * c - z * s, p.y - y0, x * s + z * c); } }); fixed(solids[solids.length - 1], o, g, 1); prog(.55); await tick(); }
  // ---- the eaves: forested roofs of rock on columns, tall enough to walk a giant under
  { const r = rng(909), ch = [[-400, -70, 120], [-300, 20, 118], [-180, 140, 112], [-50, 250, 98], [80, 326, 80], [195, 352, 60], [268, 334, 34]], cols = [], st = [];
    for (const [x, z] of [[-335, 165], [-205, 40], [-70, 195], [70, 85], [215, 190], [355, 70]]) { const j = () => (r() - .5) * 40, b = [x + j(), z + j()]; cols.push([[x, 330, z, 52], [x + (b[0] - x) * .3, 215, z + (b[1] - z) * .3, 22], [x + (b[0] - x) * .7, 90, z + (b[1] - z) * .7, 20], [b[0], 6, b[1], 33], [b[0], -160, b[1], 60]]); for (let i = 0; i < 2; i++) { const a = r() * 6.28; cols.push([[x + (b[0] - x) * .6, 100, z + (b[1] - z) * .6, 12], [b[0] + Math.cos(a) * 34, 34, b[1] + Math.sin(a) * 34, 9], [b[0] + Math.cos(a) * 62, -70, b[1] + Math.sin(a) * 62, 13]]); } }
    for (let i = 0; i < 44; i++) { const x = (r() - .5) * 800, z = 20 + r() * 245, yu = z < 80 ? lerp(262, 256, z / 80) : z < 195 ? lerp(256, 296, (z - 80) / 115) : lerp(296, 304, (z - 195) / 70), L = 26 + r() * r() * 120; st.push([[x, yu + 34, z], [x + (r() - .5) * 8, yu - L, z + (r() - .5) * 8], 9 + r() * 8]); }
    const sd = (x, y, z) => { const dz = z + 22 * vn3(x / 130, 1.5, 0), yy = y + 20 * Math.sin(x / 105) * ss(-200, 200, z); let d = 1e9; for (let i = 0; i < ch.length - 1; i++) { const A = ch[i], B = ch[i + 1], ex = dz - A[0], ey = yy - A[1], ux = B[0] - A[0], uy = B[1] - A[1], t = clamp((ex * ux + ey * uy) / (ux * ux + uy * uy), 0, 1); d = smin(d, Math.hypot(ex - ux * t, ey - uy * t) - lerp(A[2], B[2], t), 26); }
      d = smax(d, Math.abs(x) - 425 - 46 * vn3(z / 90, y / 160, 3.3), 80); if (y < 345) { for (const c of cols) { if (Math.abs(x - c[0][0]) > 130 || Math.abs(z - c[0][2]) > 130) continue; for (let i = 0; i < c.length - 1; i++) d = smin(d, cap(x, y, z, c[i], c[i + 1], c[i][3], c[i + 1][3]), 20); } if (y > 110) for (const q of st) { if (Math.abs(x - q[0][0]) > 40 || Math.abs(z - q[0][2]) > 40) continue; d = smin(d, cap(x, y, z, q[0], q[1], q[2], 1), 9); } }
      return (d + 10 * vn3(x / 58, y / 74, z / 58) + 5 * vn3(x / 22, y / 31, z / 22)) * .78; };
    const g = await sculpt(sd, [-520, -170, -420], [520, 440, 330], 8.6); prog(.5); await tick();
    EAVES.forEach(([x, z, yaw, k], i) => { const y = Math.min(H(x, z), H(x + Math.sin(yaw) * 150 * k, z + Math.cos(yaw) * 150 * k)) + 4, o = add(g, eaveM); o.position.set(x, y, z); o.rotation.y = yaw; o.scale.set(i === 2 ? -k : k, k, k); o.updateMatrixWorld(); const inv = o.matrixWorld.clone().invert(), q = V(0, 0, 0); bs(o, V(x, y + 170 * k, z), 620 * k); addSolid({ eave: o.matrixWorld, c: V(x, y + 180 * k, z), rad: 560 * k, sd: p => { q.copy(p).applyMatrix4(inv); return sd(q.x, q.y, q.z) * k; } }); fixed(solids[solids.length - 1], o, g, k); }); }
  // ---- the cave you wake up in
  { const y0 = H(CAVE.x, CAVE.z), r = rng(12), tk = []; for (let i = 0; i < 13; i++) { const a = (r() - .5) * 1.9, z = 8 + r() * 13; tk.push([[Math.sin(a) * 8.6, 3.4 + Math.cos(a) * 6.4, z], [Math.sin(a) * 8.4, 3.4 + Math.cos(a) * 5.6 - .8 - r() * 2.2, z], .5 + r() * .5]); }
    const sd = (x, y, z) => { const m = ell(x, y, z, [0, 4, -5], [25, 17.5, 29]) + 2.6 * vn3(x / 9, y / 9, z / 9) + 1.1 * vn3(x / 3.7, y / 4, z / 3.7); const k = ss(-31, -16, z), t = (Math.hypot(x / 9.2, (y - 3.6) / 8.4) - k) * 8 + 1.1 * vn3(x / 5 + 9, y / 5, z / 6) + .5 * vn3(x / 2.1, y / 2.1, z / 2.1); let d = smax(m, -t, 2.4); for (const q of tk) d = smin(d, cap(x, y, z, q[0], q[1], q[2], .08), .8); return d * .75; };
    const g = await sculpt(sd, [-31, -9, -42], [31, 26, 29], .72); const o = add(g, rockM); o.position.set(CAVE.x, y0, CAVE.z); o.rotation.y = CAVE_YAW; o.updateMatrixWorld(); const inv = o.matrixWorld.clone().invert(), q = V(0, 0, 0); bs(o, V(CAVE.x, y0 + 5, CAVE.z), 44); addSolid({ cave: 1, c: V(CAVE.x, y0 + 5, CAVE.z), rad: 48, sd: p => { q.copy(p).applyMatrix4(inv); return sd(q.x, q.y, q.z); } }); fixed(solids[solids.length - 1], o, g, 1); CAVE.y = y0; prog(.53); await tick(); }
  // ---- ruins at your own scale: an aqueduct and arcades cut into the cliffs
  { const sh = new THREE.Shape(); sh.moveTo(-4, 0); sh.lineTo(-4, 11); sh.lineTo(4, 11); sh.lineTo(4, 0); sh.lineTo(2.9, 0); sh.lineTo(2.9, 5.6); sh.absarc(0, 5.6, 2.9, 0, Math.PI, false); sh.lineTo(-2.9, 0); sh.closePath(); const arch = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false, curveSegments: 9 }); arch.translate(0, 0, -1.3); const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0); const back = new THREE.BoxGeometry(8, 11, .6); back.translate(0, 5.5, -1.6);
    const A = [], B = [], P = [], rr = rng(33); const p0 = [560, -120], p1 = [-440, -400], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, ya = Math.atan2(-uz, ux), top = 212, bend = s => 46 * Math.sin(s / L * Math.PI * 1.3); const at = s => [p0[0] + ux * s - uz * bend(s), p0[1] + uz * s + ux * bend(s)]; let gap = 0;
    for (let s = 0; s < L; s += 8) { const [x, z] = at(s), g = H(x, z); if (gap > 0) gap--; else if (rr() < .035) gap = 3 + rr() * 9 | 0; const yaw = ya - Math.atan(46 * Math.PI * 1.3 / L * Math.cos(s / L * Math.PI * 1.3)) * -1; if (!gap) { if (g < top) A.push(x, top, z, yaw, 1, 1); if (s % 16 < 8 && g < top - 12) for (let y = top - 11; y > top - 24; y -= 11) A.push(x, y, z, yaw, 1, 1); } if (Math.round(s / 8) % 4 === 0 && g < top) B.push(x, g - 6, z, yaw, 3.4 + (gap ? .6 : 0), (gap ? (top - g) * (.35 + .4 * rr()) : top - g + 6)); }
    const seg = V(p1[0] - p0[0], 0, p1[1] - p0[1]); const gapAt = p => false; addSolid({ aqua: 1, c: V((p0[0] + p1[0]) / 2, top, (p0[1] + p1[1]) / 2), rad: L * .55, sd: p => { const t = clamp(((p.x - p0[0]) * ux + (p.z - p0[1]) * uz), 0, L), [x, z] = at(t); const w = Math.hypot(p.x - x, p.z - z) - 1.3, h = Math.abs(p.y - (top + 5.5)) - 5.5; return Math.max(w, h); } });
    for (const [h0, a0, a1] of [[58, 1.55, 2.75], [74, 1.6, 2.7], [90, 1.68, 2.62], [196, .55, 1.25], [212, .6, 1.2]]) for (let a = a0; a < a1; a += .0082) { let r0 = 880; while (r0 < 1500 && H(Math.cos(a) * r0, Math.sin(a) * r0) < h0 + 7) r0 += 3; if (r0 >= 1500 || r0 < 890) continue; const x = Math.cos(a) * (r0 - 2.5), z = Math.sin(a) * (r0 - 2.5); if (rr() < .06) continue; A.push(x, h0, z, Math.atan2(-Math.cos(a), -Math.sin(a)), 1, 1); P.push(x, h0, z, Math.atan2(-Math.cos(a), -Math.sin(a)), 1, 1); }
    const vert = /* glsl */`in vec3 iA; in vec3 iB; out vec3 vP; out vec3 vN; void main(){ float c=cos(iB.x),s=sin(iB.x); mat3 M=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 q=position*vec3(iB.y,iB.z,iB.y); vP=iA+M*q; vN=M*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, frag = CV + LAND + /* glsl */`in vec3 vP; in vec3 vN; void main(){ vec3 n=normalize(vN); eN=n; eW=.8; float d=distance(vP,uCam); eW*=smoothstep(900.,300.,d); vec2 q=vec2(abs(n.x)>abs(n.z)?vP.z:vP.x,vP.y); float f=texture(uNoise,q/13.).r*.5+texture(uNoise,vP.xz/47.).b*.5; vec3 al=mix(vec3(.42,.38,.38),vec3(.74,.67,.56),tone(f,.48)); al=mix(al,vec3(.10,.22,.07),tone(texture(uNoise,q/vec2(9.,31.)).b*.7+n.y*.4,.62)*.85); float ln=max(ink(fract(vP.y/1.1)-.5,1.),ink(fract(q.x/2.1+floor(vP.y/1.1)*.5)-.5,1.))*smoothstep(80.,25.,d); { // dressed blocks: each its own tone, worn edges, stains, moss in the joints
        vec2 c1=vec2(q.x/2.1+floor(vP.y/1.1)*.5,vP.y/1.1),id=floor(c1),fb=abs(fract(c1)-.5);float near=exp(-d/260.),h,ms;vec3 rk=rockRich(vP*1.7,n,d*.6,h,ms);float e=smoothstep(.5,.455,fb.x)*smoothstep(.5,.42,fb.y);al=mix(vec3(.30,.265,.225),vec3(.50,.45,.375),h21(id)*.6+f*.6-.1)*(.45+1.7*lum(rk)/.32);al=mix(al,rk*1.25,.35);float st=smoothstep(.50,.74,texture(uNoise,vec2(q.x/3.7,vP.y/41.)).b);al*=1.-.42*st;float mo=smoothstep(.58,.72,texture(uNoise,q/vec2(5.,13.)).b*.6+texture(uNoise,q/1.6).r*.3+(1.-e)*.12*near+n.y*.35);al=mix(al,vec3(.075,.125,.028)*(.6+.9*texture(uNoise,q/.7).r),mo*.9);al*=mix(1.,.42+.58*e,near);n=bump(n,vP,h*.35*exp(-d/160.)+e*.07*near,1.); }
      o=vec4(shade(al,n,vP,.85,.1,0.,.08,20.),1.); }`;
    const m = mk({ vert, frag, shadow: true, side: THREE.DoubleSide }); for (const [g, D] of [[arch, A], [box, B], [back, P]]) { const n = D.length / 6, ig = new THREE.InstancedBufferGeometry(); ig.setIndex(g.index); for (const k of ['position', 'normal']) ig.setAttribute(k, g.attributes[k]); const a = new Float32Array(n * 3), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set(D.slice(i * 6, i * 6 + 3), i * 3); b.set(D.slice(i * 6 + 3, i * 6 + 6), i * 3); } ig.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 3)); ig.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 3)); ig.instanceCount = n; add(ig, m); } }
  // ---- far ranges, tens of kilometres away
  { const A0 = -.62, A1 = Math.PI + .62, NA = 520, NR = 46, p = [], nn = [], ix = [], hs = []; const f = (a, k) => { const r = 5600 + k * 9800, x = Math.cos(a) * r, z = Math.sin(a) * r; const e = ridges(x / 2600 + 5, z / 2600, 8), w = Math.sin(clamp(k, 0, 1) * Math.PI) ** .8, sd2 = ss(A0, A0 + .35, a) * ss(A1, A1 - .35, a); const m1 = Math.exp(-(((a - 1.02) / .17) ** 2)) * 2600 + Math.exp(-(((a - 2.55) / .2) ** 2)) * 1900; return [x, (-900 + w * (900 + 2500 * Math.max(0, e) + m1 * (.35 + .75 * Math.max(0, e)))) * sd2 - 900 * (1 - sd2), z]; };
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) p.push(...f(A0 + (A1 - A0) * i / NA, j / NR)); for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; ix.push(a, a + 1, a + NA + 1, a + 1, a + NA + 2, a + NA + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = add(g, mk({ side: THREE.DoubleSide, vert: rockV, frag: CV + LAND + /* glsl */`in vec3 vP; in vec3 vN; void main(){ vec3 n=normalize(vN); if(n.y<0.)n=-n; vec3 n0=n; float d=distance(vP,uCam); vec4 b=texture(uNoise,vec2(vP.x+vP.z,vP.y*.55)/4200.),b2=texture(uNoise,vP.xz/930.); float hx,ms; vec3 al=rockRich(vP*.31,n,d*.31,hx,ms); vec3 rn=gN; n=normalize(bump(n,vP,b.r*420.+b2.r*70.+hx*2.4,1.)+rn*1.1);
      float gr=smoothstep(.45,.62,n0.y+(b2.r-.5)*.5)*smoothstep(1500.,900.,vP.y+b.b*500.); vec2 rl; vec4 tf=scan(1,vP.xz*.22,dFdx(vP.xz)*.22,dFdy(vP.xz)*.22,d*.22,dn(),rl); vec3 wd=mix(vec3(.022,.070,.034),vec3(.075,.135,.040),b2.b)*(.35+1.3*tf.a); al=mix(al*vec3(.80,.92,1.05),wd,gr*(1.-ms*.3)); if(gr>.5)n=normalize(n0+vec3(rl.x,0.,rl.y)*.9);
      float sn=smoothstep(1250.,1700.,vP.y+(b.r-.5)*900.+(b2.r-.5)*420.+n.y*500.)*smoothstep(.20,.42,n.y+(b2.b-.5)*.35); al=mix(al,mix(vec3(.27,.36,.54),vec3(.50,.55,.63),smoothstep(.4,.85,n.y)),sn); eW=.3; gVis=cloudSh(vP); o=vec4(shade(al,n,vP,.8,.12,0.,0.,20.),1.); }` })); m.userData.far = 1; }
  // the great tree
  const bark = mk({ vert: rockV, frag: /* glsl */`in vec3 vP; in vec3 vN; void main(){ vec3 n=normalize(vN),n0=n; eN=n; eW=.9; float d=distance(vP,uCam); vec3 q=vP-vec3(${TREE.x.toFixed(1)},0.,${TREE.z.toFixed(1)}); float an=atan(q.z,q.x); vec2 u=vec2(an*3.2+.16*sin(vP.y/60.),vP.y/330.); vec4 a=textureLod(uNoise,u,max(0.,log2(d*.006))),a2=textureLod(uNoise,u*vec2(2.7,2.2)+.3,max(0.,log2(d*.014))); float lm=max(0.,log2(d*uRef*24.)); vec4 rg=textureLod(uNoise,vec2(an*21.,vP.y/61.),max(0.,lm-3.)); float rr=1.-abs(rg.r*2.-1.);
    vec4 t=scanSide(3,vP,vec3(n.x,n.y*.3,n.z),d,dn()); float f=a.r*.55+a2.b*.45; vec3 al=mix(vec3(.165,.122,.102),vec3(.350,.258,.185),smoothstep(.36,.62,f))*t.rgb/vec3(.124,.101,.056)*mix(.45,1.30,t.a)*mix(.60,1.12,rr);
    float m=smoothstep(.60,.74,n.y*.8+a.r*.5+.16*exp(-vP.y/160.)+rg.b*.12-t.a*.10+.05); vec3 g1=vec2(0.).xxx; vec2 gp=vec2(vP.x+vP.y*.55,vP.z-vP.y*.65); g1=turfG(mix(vec3(.050,.125,.026),vec3(.150,.270,.050),rg.b),gp,dFdx(gp),dFdy(gp),d,m); al=mix(al,g1,m);
    n=normalize(bump(n,vP,(a.r*9.+a2.b*3.)*exp(-d/1500.)*fz(60.,d)+rr*.8*exp(-d/220.)*fz(6.,d),1.)+gN*1.2); o=vec4(shade(al,n,vP,.55+.45*sat(n0.y+.7),.16,0.,0.,20.),1.); }`.replace('uRef', '.0011'), shadow: true });
  { const y0 = H(TREE.x, TREE.z) - 6; TREE.y = y0; const r = rng(77), segs = [], blobs = []; const trunk = [[0, -30, 0, 64], [6, 60, 3, 45], [-8, 180, 9, 34], [9, 310, -5, 28], [0, 420, 4, 21], [-6, 520, 0, 13]]; for (let i = 0; i < 5; i++) segs.push([trunk[i], trunk[i + 1]]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + r() * .4, l = 130 + r() * 90, m = .45 + r() * .1; const g = rr => { const x = Math.cos(a + rr * .3) * l * rr, z = Math.sin(a + rr * .3) * l * rr; return [x, H(TREE.x + x, TREE.z + z) - y0, z]; }; const p1 = [Math.cos(a) * 26, 62, Math.sin(a) * 26, 22], q = g(m), e = g(1); segs.push([p1, [q[0], q[1] + 16, q[2], 14]], [[q[0], q[1] + 16, q[2], 14], [e[0], e[1] - 6, e[2], 5]]); }
    for (let i = 0; i < 13; i++) { const a = i * 2.399 + .4, h = 210 + i * 24, l = (i < 9 ? 235 : 150) - r() * 40; const s = [Math.cos(a) * 12, h, Math.sin(a) * 12, 13], m1 = [Math.cos(a + .12) * l * .42, h + 26 + r() * 20, Math.sin(a + .12) * l * .42, 9.5], m2 = [Math.cos(a - .1) * l * .75, h + 74, Math.sin(a - .1) * l * .75, 6.5], e = [Math.cos(a) * l, h + 128, Math.sin(a) * l, 3.5]; segs.push([s, m1], [m1, m2], [m2, e]); blobs.push({ c: [e[0] * .94, e[1] + 14, e[2] * .94], r: [92 + r() * 26, 40 + r() * 12, 92 + r() * 26] }); if (i % 2 === 0) blobs.push({ c: [m2[0] * .9, m2[1] + 34, m2[2] * .9], r: [70, 30, 70] }); }
    blobs.push({ c: [0, 588, 0], r: [150, 62, 150] }, { c: [40, 640, 20], r: [96, 44, 96] });
    const bnd = segs.map(([a, b]) => { const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; return [...c, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(a[3], b[3])]; });
    const sd = (x, y, z) => { let d = 1e9; for (let i = 0; i < segs.length; i++) { const q = bnd[i]; if (i > 4 && Math.hypot(x - q[0], y - q[1], z - q[2]) - q[3] > d + 14) continue; d = smin(d, cap(x, y, z, segs[i][0], segs[i][1], segs[i][0][3], segs[i][1][3]), 13); } const a = Math.atan2(z, x); return (d + 1.7 * Math.sin(a * 11 + y * .016 + 2 * vn3(x / 40, y / 60, z / 40)) * ss(12, 40, 60 - d) + 1.6 * vn3(x / 15, y / 24, z / 15)) * .85; };
    const g = await sculpt(sd, [-262, -40, -262], [262, 575, 262], 4.6); prog(.85); const o = add(g, bark); o.position.set(TREE.x, y0, TREE.z); GREAT.blobs = blobs;
    bs(o, V(TREE.x, y0 + 270, TREE.z), 400); addSolid({ c: V(TREE.x, y0 + 280, TREE.z), rad: 480, sd: p => { const x = p.x - TREE.x, y = p.y - y0, z = p.z - TREE.z; let d = sd(x, y, z); if (y > 250) for (const b of blobs) if (y > b.c[1]) d = Math.min(d, ell(x, y, z, b.c, [b.r[0] * .97, b.r[1] * 1.1, b.r[2] * .97])); return d; } }); fixed(solids[solids.length - 1], o, g, 1); }
  return { rockM, boneM };
}
export const GREAT = { blobs: [] }, ARCH = V(0, 0, 0), BONES = V(0, 0, 0);

// river-falls that run down the southern tiers: a ribbon path from the rim to the valley
export function cascadePath(th, r0 = 1840, r1 = 930) { const P = []; const c = Math.cos(th), s = Math.sin(th); let y = 1e9; for (let r = r0; r > r1; r -= 5) { const x = c * r + 14 * Math.sin(r / 60 + th * 9), z = s * r, h = Math.max(H(x, z), LAKE); y = Math.min(y, h + 1.2); y = Math.max(y, h + .8); P.push([x, y, z]); } return P; }
