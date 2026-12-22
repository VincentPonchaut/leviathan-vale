// Photo-scanned materials, leaf sprigs and grown trees. Sources and licences: licenses/materials.txt
import * as THREE from 'three';
import { G } from './core.js';
import { META, DATA } from './treedata.js';
export const url = p => globalThis.__LV_FILES?.[p] || p;
const pic = p => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + p)); i.src = url(p); });
const pixels = (img, W, H = W) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
export const LAYERS = ['rock', 'ground', 'hide', 'bark_oak', 'bark_pine'], TREES = {};
export async function loadMaterials(an, size = 1024) { const n = LAYERS.length, W = size, C = new Uint8Array(W * W * 4 * n), D = new Uint8Array(W * W * 4 * n);
  await Promise.all(LAYERS.flatMap((l, i) => [['_c', C], ['_d', D]].map(async ([s, out]) => out.set(pixels(await pic('tex/' + l + s + '.webp'), W), i * W * W * 4))));
  const arr = (d, cs) => { const t = new THREE.DataArrayTexture(d, W, W, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = cs; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.needsUpdate = true; return t; };
  G.uMatC.value = arr(C, THREE.SRGBColorSpace); G.uMatD.value = arr(D, THREE.NoColorSpace);
  const [lc, la] = await Promise.all([pic('tex/leaf_c.webp'), pic('tex/leaf_a.webp')]), c = new Uint8Array(pixels(lc, 1024)), a = pixels(la, 1024); for (let i = 0; i < a.length; i += 4) c[i + 3] = a[i];
  const tex = (d, w) => { const t = new THREE.DataTexture(d, w, w, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, an); t.needsUpdate = true; return t; }; G.uLeafC.value = tex(c, 1024);
  // a dense clump made of the same sprigs, for hedges, canopies and gardens on backs: grey, tinted where it is used
  { const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d', { willReadFrequently: true }), s = document.createElement('canvas'); s.width = s.height = 1024; const sg = s.getContext('2d'), im = sg.createImageData(1024, 1024); im.data.set(c); sg.putImageData(im, 0, 0); let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const one = document.createElement('canvas'); one.width = one.height = 256; const og = one.getContext('2d'); // (Safari has no canvas filters, so each sprig is darkened by hand)
    for (let i = 0; i < 150; i++) { const f = i / 150, a = i * 2.39996 + rnd(), d = 350 * Math.sqrt(1 - f) * (.75 + .4 * rnd()), z = 190 + 110 * rnd(), k = rnd() < .62 ? 0 : 1; og.globalCompositeOperation = 'copy'; og.drawImage(s, k * 512, 0, 512, 512, 0, 0, 256, 256); og.globalCompositeOperation = 'source-atop'; og.fillStyle = `rgba(0,0,0,${(.62 * (1 - f)).toFixed(2)})`; og.fillRect(0, 0, 256, 256); g.save(); g.translate(512 + Math.cos(a) * d * .66, 512 + Math.sin(a) * d * .66); g.rotate(a + Math.PI / 2 + (rnd() - .5) * .8); g.drawImage(one, -z / 2, -z * .82, z, z); g.restore(); }
    const o = g.getImageData(0, 0, 1024, 1024).data, u = new Uint8Array(1024 * 1024 * 4); for (let i = 0; i < u.length; i += 4) { const l = Math.min(255, (o[i] * .3 + o[i + 1] * .59 + o[i + 2] * .11) * 1.55); u[i] = u[i + 1] = u[i + 2] = l; u[i + 3] = o[i + 3]; } const t = tex(u, 1024); t.colorSpace = THREE.NoColorSpace; G.uLeaf2.value = t; }
  const raw = atob(DATA), b8 = new Uint8Array(raw.length); for (let i = 0; i < b8.length; i++) b8[i] = raw.charCodeAt(i); const bin = b8.buffer;
  for (const k in META) { const m = META[k]; TREES[k] = { ...m, lods: m.lods.map(l => ({ ...l, p: new Int16Array(bin, l.p, l.n * 3), nn: new Int8Array(bin, l.nn, l.n * 3), u: new Int16Array(bin, l.u, l.n * 2), e: new Int8Array(bin, l.e, l.n * 2), x: new Uint16Array(bin, l.x, l.i) })) }; } }
