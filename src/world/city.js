// The streets around Vijaya Enclave. Roads, highway, railway and water are mapped;
// houses, trees and fields between them are filled in to match the character of the area.
import * as THREE from 'three'
import { box, merged, instances, foliageGeometry, rng } from './kit.js'
import MAP from './mapdata.js'

// Distances are straight lines from the building, worked out from the map.
export const PLACES = [
  { id: 'road', name: 'Khabra Road', kind: 'travel', x: -34, z: -12, h: 6, m: 0, text: 'The road at the gate. It runs south to the highway and north towards the university.' },
  { id: 'highway', name: 'National highway', kind: 'travel', x: -131, z: 206, h: 6, m: 244, text: 'NH-22 and NH-122 share this stretch, once numbered NH-28.' },
  { id: 'school', name: 'Khabra Middle School', kind: 'learn', x: -289, z: 63, h: 9, m: 295, text: 'The nearest school marked on the map.' },
  { id: 'dps', name: 'Delhi Public School International City', kind: 'learn', x: 300, z: -86, h: 12, m: 310, text: 'East of the building, across the fields.' },
  { id: 'university', name: 'B.R. Ambedkar Bihar University', kind: 'learn', x: -20, z: -739, h: 14, m: 740, text: 'The university campus, north of the building.' },
  { id: 'station', name: 'Ram Dayalu Nagar station', kind: 'travel', x: 911, z: 437, h: 8, m: 1010, text: 'The nearest railway station, on the line into Muzaffarpur Junction.' },
  { id: 'college', name: 'Langat Singh College', kind: 'learn', x: 94, z: -1158, h: 12, m: 1160, text: 'A college founded in 1899, north of the university.' },
  { id: 'chowk', name: 'Kalambagh Chowk', kind: 'travel', x: 614, z: -1133, h: 10, m: 1290, text: 'A main junction north-east of the university.' },
]

export function buildCity(M) {
  const G = new THREE.Group(), r = rng(42), pairs = q => { const o = []; for (let i = 0; i < q.length; i += 2) o.push([q[i], q[i + 1]]); return o }
  const roads = MAP.roads.map(([w, q]) => ({ w, p: pairs(q) })), rails = MAP.rail.map(pairs), waters = MAP.water.map(pairs)

  // quick "how close is the nearest road" lookup
  const cell = 24, grid = new Map(), key = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell)
  const mark = (p, w) => { for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4) || 1; for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, c = key(x, z); if (!grid.has(c)) grid.set(c, []); grid.get(c).push([x, z, w / 2]) } } }
  roads.forEach(o => mark(o.p, o.w)); rails.forEach(p => mark(p, 14))
  const around = (g, x, z, f) => { const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of g.get((cx + i) + ',' + (cz + j)) || []) if (f(o)) return true; return false }
  const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
  const taken = new Map()
  const clear = (x, z, rad) => !around(grid, x, z, o => Math.hypot(o[0] - x, o[1] - z) < o[2] + rad) && !around(taken, x, z, o => Math.hypot(o[0] - x, o[1] - z) < o[2] + rad) && !waters.some(p => inPoly(x, z, p))
  const take = (x, z, rad) => { const c = key(x, z); if (!taken.has(c)) taken.set(c, []); taken.get(c).push([x, z, rad]) }
  const plotFree = (x, z, pad = 0) => !(x > -42 - pad && x < 44 + pad && z > -24 - pad && z < 74 + pad)

  const base = new THREE.Mesh(new THREE.CircleGeometry(2200, 64).rotateX(-Math.PI / 2), M.earth); base.receiveShadow = true; G.add(base)

  // ribbons for roads, tracks and their edges
  const ribbon = (lines, y, mat, extra = 0) => {
    const pos = [], nor = [], idx = []
    for (const { p, w } of lines) {
      const h = w / 2 + extra, k0 = pos.length / 3
      p.forEach(([x, z], i) => {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * h, nz = (b[0] - a[0]) / l * h
        pos.push(x + nx, y, z + nz, x - nx, y, z - nz); nor.push(0, 1, 0, 0, 1, 0)
        if (i) { const k = k0 + i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k) }
      })
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
    mat.side = THREE.DoubleSide
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; G.add(m)
  }
  const major = roads.filter(o => o.w >= 6), minor = roads.filter(o => o.w < 6)
  ribbon(roads, 0.1, M.verge, 1.2); ribbon(minor, 0.2, M.lane); ribbon(major, 0.28, M.asphalt); ribbon(roads.filter(o => o.w === 9).map(o => ({ p: o.p, w: 0.3 })), 0.36, M.white)
  ribbon(rails.map(p => ({ p, w: 5 })), 0.3, M.ballast); for (const s of [0.8]) ribbon(rails.map(p => ({ p, w: s * 2 })), 0.42, M.rail)
  for (const w of waters) { const s = new THREE.Shape(); w.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), M.river); m.position.y = 0.3; m.receiveShadow = true; G.add(m) }

  // flat-roofed houses with parapets, stair rooms and water tanks
  const wall = { p: [], n: [], u: [], c: [], i: [] }, roof = { p: [], n: [], u: [], c: [], i: [] }, tanks = [], trees = []
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  const quad = (o, a, b, c, d, u, v, col) => {
    const n = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize(), k = o.p.length / 3
    for (const p of [a, b, c, d]) { o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.c.push(col.r, col.g, col.b) }
    o.u.push(0, 0, u, 0, u, v, 0, v); o.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const tones = ['#e4dccb', '#d9d2c4', '#e8d3b4', '#d8c9b8', '#cfd6cf', '#e6cfc4', '#b98f78', '#c7c4bd', '#d5dbe0'].map(c => new THREE.Color(c)), slab = ['#a8a196', '#98928a', '#b5ada1', '#8d857b'].map(c => new THREE.Color(c))
  const block = (cx, cz, w, d, h, ang, col, top, y0 = 0, win = true) => {
    const c = Math.cos(ang), s = Math.sin(ang), P = (x, y, z) => V(cx + x * c + z * s, y, cz - x * s + z * c)
    const v = win ? Math.max(1, Math.round((h - y0) / 3.2)) / 4 : 0.02, uw = win ? Math.max(1, Math.round(w / 3.4)) / 4 : 0.02, ud = win ? Math.max(1, Math.round(d / 3.4)) / 4 : 0.02, a = w / 2, b = d / 2
    quad(wall, P(-a, y0, b), P(a, y0, b), P(a, h, b), P(-a, h, b), uw, v, col); quad(wall, P(a, y0, -b), P(-a, y0, -b), P(-a, h, -b), P(a, h, -b), uw, v, col)
    quad(wall, P(a, y0, b), P(a, y0, -b), P(a, h, -b), P(a, h, b), ud, v, col); quad(wall, P(-a, y0, -b), P(-a, y0, b), P(-a, h, b), P(-a, h, -b), ud, v, col)
    quad(roof, P(-a, h - 0.02, b), P(a, h - 0.02, b), P(a, h - 0.02, -b), P(-a, h - 0.02, -b), 1, 1, top)
    return P
  }
  const house = (x, z, w, d, ang) => {
    const n = r() < 0.32 ? 1 : r() < 0.72 ? 2 : r() < 0.93 ? 3 : 4, h = n * 3.2 + 0.5, col = tones[(r() * tones.length) | 0], top = slab[(r() * 4) | 0]
    const P = block(x, z, w, d, h, ang, col, top)
    if (r() < 0.62) block(...(p => [p.x, p.z])(P(w * 0.22, 0, d * 0.2)), 3, 3.4, h + 2.3, ang, col, top, h - 0.02, false)
    if (r() < 0.55) { const p = P(-w * 0.25, h + 0.65, -d * 0.2); tanks.push({ p: [p.x, p.y, p.z] }) }
  }
  for (const b of MAP.buildings.map(pairs)) { const e = b[0], f = b[1], g = b[2]; if (b.length > 7) continue; const w = Math.hypot(f[0] - e[0], f[1] - e[1]), d = Math.hypot(g[0] - f[0], g[1] - f[1]), x = (e[0] + g[0]) / 2, z = (e[1] + g[1]) / 2; house(x, z, w, d, -Math.atan2(f[1] - e[1], f[0] - e[0])); take(x, z, Math.max(w, d) / 2) }
  for (const { p, w } of roads) for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], l = Math.hypot(bx - ax, bz - az), ang = -Math.atan2(bz - az, bx - ax), dx = (bx - ax) / l, dz = (bz - az) / l
    for (let t = 6; t < l + 4; t += 12 + r() * 6) for (const side of [-1, 1]) {
      const rows = w >= 6 ? 1 : 2
      for (let k = 0; k < rows; k++) {
        const hw = 8 + r() * 6, hd = 8 + r() * 7, off = w / 2 + 3 + hd / 2 + k * 17 + r() * 3, x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side, R = Math.hypot(x, z)
        if (R > 1150 || r() > (R < 420 ? 0.8 : 0.62) || !plotFree(x, z, 9)) continue
        const rad = Math.max(hw, hd) / 2
        if (clear(x, z, rad + 0.6)) { house(x, z, hw, hd, ang + (side > 0 ? 0 : Math.PI)); take(x, z, rad) }
      }
    }
  }
  const toMesh = (o, mat) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i)
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m
  }
  G.add(toMesh(wall, M.cityWall), toMesh(roof, M.cityRoof), instances(new THREE.CylinderGeometry(0.62, 0.62, 1.3, 10), M.black, tanks, false))

  // open land: small fields to the south-east, grass elsewhere
  const fields = [], shades = ['#8f7a5c', '#a08a66', '#7c8453', '#6f7d49', '#93855f', '#86804f'].map(c => new THREE.Color(c))
  for (let x = 62; x < 330; x += 34) for (let z = 8; z < 230; z += 28) { const cx = x + r() * 8, cz = z + r() * 8; if (clear(cx, cz, 9)) fields.push({ p: [cx, 0.05, cz], s: [29 + r() * 5, 0.12, 23 + r() * 5], r: -0.06 + r() * 0.12, c: shades[(r() * 6) | 0] }) }
  G.add(instances(M.unit, M.field, fields, false))
  G.add(merged([box(84, 0.12, 54, 1, 0.02, 46)], M.meadow, false))

  // trees: dense orchards by the plot, looser further out
  const tree = (x, z, s, dark) => trees.push({ p: [x, s * 1.25, z], s: [s, s * 0.95, s], r: r() * 6, c: new THREE.Color().setHSL(0.24 + r() * 0.05, 0.3, (dark ? 0.36 : 0.44) + r() * 0.14) })
  const grove = (cx, cz, rx, rz, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()), x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz; if (clear(x, z, 1.5) && plotFree(x, z, 1)) tree(x, z, 3 + r() * 1.6, true) } }
  grove(62, 14, 20, 34, 60); grove(52, -34, 22, 14, 24); grove(-10, 96, 60, 18, 46); grove(-110, 60, 34, 30, 40)
  for (let i = 0; i < 2600; i++) { const a = r() * 6.28, d = 60 + Math.sqrt(r()) * 1050, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.sin(x * 0.013) + Math.cos(z * 0.017 + 1) + r() * 1.6 > 0.9 && !(x > 60 && x < 330 && z > 0 && z < 235) && clear(x, z, 1.6) && plotFree(x, z, 2)) tree(x, z, 2.2 + r() * 2.2) }
  const near = trees.filter(t => Math.hypot(t.p[0], t.p[2]) < 330), far = trees.filter(t => Math.hypot(t.p[0], t.p[2]) >= 330)
  G.add(instances(foliageGeometry(70, 6, 0.6), M.leaf, near), instances(foliageGeometry(26, 7, 0.9), M.leaf, far, false))
  G.add(instances(new THREE.CylinderGeometry(0.12, 0.2, 1, 5), M.bark, near.map(t => ({ p: [t.p[0], t.p[1] * 0.4, t.p[2]], s: [1, t.p[1] * 0.9, 1] })), false))

  // poles and wires along Khabra Road
  const kr = roads.filter(o => o.p.some(([x, z]) => Math.hypot(x, z) < 45)).sort((a, b) => b.p.length - a.p.length)[0]
  if (kr) {
    const poles = [], pts = []; let carry = 0
    for (let i = 0; i < kr.p.length - 1; i++) { const [ax, az] = kr.p[i], [bx, bz] = kr.p[i + 1], l = Math.hypot(bx - ax, bz - az); for (let t = carry; t < l; t += 28) poles.push([ax + (bx - ax) * t / l - (bz - az) / l * -3.6, az + (bz - az) * t / l + (bx - ax) / l * -3.6]); carry = (28 - (l - carry) % 28) % 28 }
    G.add(instances(new THREE.CylinderGeometry(0.09, 0.14, 8, 7), M.frameFar, poles.map(([x, z]) => ({ p: [x, 4, z] }))), instances(M.unit, M.frameFar, poles.map(([x, z]) => ({ p: [x, 7.5, z], s: [1.6, 0.1, 0.1] }))))
    for (let i = 0; i < poles.length - 1; i++) for (const o of [-0.7, 0, 0.7]) for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) pts.push(poles[i][0] + (poles[i + 1][0] - poles[i][0]) * t + o, 7.6 - Math.sin(t * Math.PI) * 0.7, poles[i][1] + (poles[i + 1][1] - poles[i][1]) * t)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); G.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2c2a28' })))
  }
  return G
}
