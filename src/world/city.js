// A fictional old quarter: blocks, river, parks and a handful of landmarks.
import * as THREE from 'three'
import { box, merged, instances, foliageGeometry, rng } from './kit.js'

const R = 520
export const PLACES = [
  { id: 'gallery', name: 'City Art Gallery', kind: 'culture', x: -168, z: -48, h: 26, min: 6, text: 'Four centuries of painting behind a stone portico. The nearest neighbour worth a weekly visit.' },
  { id: 'opera', name: 'Old Opera House', kind: 'culture', x: 178, z: -30, h: 30, min: 9, text: 'Opera and ballet from September to June, with a summer season on the square.' },
  { id: 'dome', name: 'St Clement’s', kind: 'culture', x: -150, z: 104, h: 46, min: 7, text: 'The domed church that gives the quarter its skyline and, on Sundays, its bells.' },
  { id: 'works', name: 'The Boiler House', kind: 'culture', x: 96, z: 268, h: 56, min: 14, text: 'A former power station across the water, now an arts centre with a rooftop café.' },
  { id: 'garden', name: 'Lane Garden', kind: 'nature', x: 10, z: 92, h: 12, min: 1, text: 'The green square directly opposite the front doors. Lawns, limes and benches.' },
  { id: 'park', name: 'Riverside Park', kind: 'nature', x: -292, z: 84, h: 14, min: 15, text: 'Long gravel walks and old trees running down to the embankment.' },
  { id: 'botanic', name: 'Botanic Garden', kind: 'nature', x: 150, z: -196, h: 14, min: 12, text: 'Glasshouses, a rose terrace and the quietest benches in the district.' },
  { id: 'spire', name: 'Exchange Tower', kind: 'city', x: -250, z: -262, h: 128, min: 18, text: 'The business district begins at its foot, eighteen minutes away on foot.' },
]
const CLEAR = { gallery: 38, opera: 40, dome: 32, works: 46, park: 66, botanic: 62, spire: 38 }

const riverCurve = new THREE.CatmullRomCurve3([[-760, 40], [-520, 170], [-330, 196], [-130, 188], [40, 192], [190, 150], [290, 40], [330, -130], [390, -320], [560, -560]].map(([x, z]) => new THREE.Vector3(x, 0, z)))

export function buildCity(M) {
  const G = new THREE.Group(), r = rng(42)
  const samples = riverCurve.getSpacedPoints(160)
  const riverDist = (x, z) => { let m = 1e9; for (const p of samples) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(m) }
  const free = (x, z, pad = 0) => {
    if (x > -78 - pad && x < 76 + pad && z > -78 - pad && z < 140 + pad) return false
    for (const p of PLACES) if (CLEAR[p.id] && Math.hypot(p.x - x, p.z - z) < CLEAR[p.id] + pad) return false
    return riverDist(x, z) > 30 + pad
  }

  const base = new THREE.Mesh(new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2), M.street)
  base.receiveShadow = true; G.add(base)

  // blocks
  const lines = seed => { const q = rng(seed), out = []; let v = -R; while (v < R) { const s = 46 + q() * 34; out.push([v, v + s]); v += s + (q() < 0.2 ? 17 : 10) } return out }
  const wall = { p: [], n: [], u: [], c: [], i: [] }, roof = { p: [], n: [], u: [], c: [], i: [] }, lots = [], trees = []
  const quad = (o, a, b, c, d, u, v, col) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize(), k = o.p.length / 3
    for (const p of [a, b, c, d]) { o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.c.push(col.r, col.g, col.b) }
    o.u.push(0, 0, u, 0, u, v, 0, v); o.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  const wallTones = ['#ddd4c4', '#e6dfd2', '#d3c6b0', '#cdbfa9', '#e0d2bd', '#cfcac0'].map(c => new THREE.Color(c))
  const roofTones = ['#7b726a', '#8d7a6b', '#6d6a68', '#94806f', '#7c8179'].map(c => new THREE.Color(c))
  const building = (cx, cz, w, d, h) => {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, col = wallTones[(r() * 6) | 0], rc = roofTones[(r() * 5) | 0]
    const v = Math.max(1, Math.round(h / 3.6)) / 4, uw = Math.max(1, Math.round(w / 3.2)) / 4, ud = Math.max(1, Math.round(d / 3.2)) / 4
    quad(wall, V(x0, 0, z1), V(x1, 0, z1), V(x1, h, z1), V(x0, h, z1), uw, v, col)
    quad(wall, V(x1, 0, z0), V(x0, 0, z0), V(x0, h, z0), V(x1, h, z0), uw, v, col)
    quad(wall, V(x1, 0, z1), V(x1, 0, z0), V(x1, h, z0), V(x1, h, z1), ud, v, col)
    quad(wall, V(x0, 0, z0), V(x0, 0, z1), V(x0, h, z1), V(x0, h, z0), ud, v, col)
    const e = 0.4, rh = Math.min(w, d) * 0.24, a = V(x0 - e, h, z1 + e), b = V(x1 + e, h, z1 + e), c = V(x1 + e, h, z0 - e), f = V(x0 - e, h, z0 - e)
    if (r() < 0.2) { quad(roof, a, b, c, f, 1, 1, rc); return }
    let p, q
    if (w > d) { p = V(cx - (w - d * 0.7) / 2, h + rh, cz); q = V(cx + (w - d * 0.7) / 2, h + rh, cz); quad(roof, a, b, q, p, 1, 1, rc); quad(roof, c, f, p, q, 1, 1, rc); quad(roof, b, c, q, q, 1, 1, rc); quad(roof, f, a, p, p, 1, 1, rc) }
    else { p = V(cx, h + rh, cz + (d - w * 0.7) / 2); q = V(cx, h + rh, cz - (d - w * 0.7) / 2); quad(roof, b, c, q, p, 1, 1, rc); quad(roof, f, a, p, q, 1, 1, rc); quad(roof, a, b, p, p, 1, 1, rc); quad(roof, c, f, q, q, 1, 1, rc) }
  }
  const tree = (x, z, s) => trees.push({ p: [x, s * 1.35, z], s: [s, s * 1.1, s], r: r() * 6, c: new THREE.Color().setHSL(0.19 + r() * 0.05, 0.24, 0.42 + r() * 0.16) })
  for (const [x0, x1] of lines(3)) for (const [z0, z1] of lines(9)) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    if (Math.hypot(cx, cz) > R) continue
    const ok = free(cx, cz, 14)
    if (ok) lots.push(box(x1 - x0, 0.3, z1 - z0, cx, 0.1, cz, 12))
    const dep = 13, tall = () => 10 + r() * 9 + (r() < 0.05 ? 12 : 0)
    const run = (from, to, place) => { let v = from; while (v < to - 6) { let l = 13 + r() * 17; if (to - v - l < 9) l = to - v; if (r() > 0.09) place(v + l / 2, l); v += l } }
    const put = (x, z, w, d) => { if (free(x, z, Math.max(w, d) / 2)) building(x, z, w, d, tall()) }
    run(x0 + 1, x1 - 1, (v, l) => { put(v, z0 + 1 + dep / 2, l, dep); put(v, z1 - 1 - dep / 2, l, dep) })
    run(z0 + 1 + dep, z1 - 1 - dep, (v, l) => { put(x0 + 1 + dep / 2, v, dep, l); put(x1 - 1 - dep / 2, v, dep, l) })
    for (let i = 0; i < 3; i++) { const tx = cx + (r() - 0.5) * 16, tz = cz + (r() - 0.5) * 14; if (free(tx, tz, 2)) tree(tx, tz, 2.4 + r() * 1.6) }
  }
  const toMesh = (o, mat) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i)
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m
  }
  G.add(toMesh(wall, M.cityWall), toMesh(roof, M.cityRoof), merged(lots, M.pavement, false))

  // river and embankments
  const ribbon = (half, y, mat) => {
    const pts = riverCurve.getSpacedPoints(200), p = [], idx = [], n = []
    pts.forEach((a, i) => {
      const t = riverCurve.getTangentAt(i / 200)
      p.push(a.x - t.z * half, y, a.z + t.x * half, a.x + t.z * half, y, a.z - t.x * half); n.push(0, 1, 0, 0, 1, 0)
      if (i < 200) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx)
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; G.add(m)
  }
  mat2(M.riverBank); mat2(M.river)
  ribbon(26, 0.2, M.riverBank); ribbon(21, 0.4, M.river)
  function mat2(m) { m.side = THREE.DoubleSide }
  const bridge = (x, z, rot) => {
    const parts = [box(9, 1, 62, 0, 4, 0), box(0.4, 1, 62, -4.4, 5, 0), box(0.4, 1, 62, 4.4, 5, 0)]
    for (const k of [-16, 0, 16]) parts.push(box(8, 4, 2.4, 0, 2, k))
    const m = merged(parts, M.landmark); m.position.set(x, 0, z); m.rotation.y = rot; G.add(m)
  }
  bridge(-60, 189, 0); bridge(258, 88, 1.0); bridge(-400, 194, -0.1)

  // parks
  const lawn = (x, z, rad, sx = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 48).rotateX(-Math.PI / 2), M.parkLawn); m.scale.set(sx, 1, sz); m.position.set(x, 0.28, z); m.receiveShadow = true; G.add(m) }
  for (const id of ['park', 'botanic']) {
    const p = PLACES.find(q => q.id === id), rad = CLEAR[id] - 8
    lawn(p.x, p.z, rad)
    const path = new THREE.Mesh(new THREE.RingGeometry(rad * 0.5, rad * 0.56, 48).rotateX(-Math.PI / 2), M.pavement); path.position.set(p.x, 0.36, p.z); path.receiveShadow = true; G.add(path)
    for (let i = 0; i < 95; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * rad * 0.95; if (Math.abs(d - rad * 0.53) > 4 && d > 12) tree(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 2.4 + r() * 2.4) }
  }
  // garden square opposite the houses
  const beds = []
  for (const x of [-48, -16, 16, 48]) for (const z of [70, 112]) beds.push(box(28, 0.4, 34, x, 0.12, z))
  G.add(merged(beds, M.parkLawn, false))
  for (const x of [-60, -36, -28, -4, 4, 28, 36, 60]) for (const z of [98, 112, 126]) tree(x + (r() - 0.5) * 3, z + (r() - 0.5) * 3, 2.2 + r())
  G.add(instances(foliageGeometry(60, 6, 0.6), M.leaf, trees))
  G.add(instances(new THREE.CylinderGeometry(0.1, 0.14, 1, 5), M.bark, trees.map(t => ({ p: [t.p[0], t.p[1] * 0.4, t.p[2]], s: [t.s[0], t.p[1] * 0.9, t.s[0]] })), false))

  // landmarks
  const place = (id, parts, extra = []) => { const p = PLACES.find(q => q.id === id), g = new THREE.Group(); g.add(merged(parts, M.landmark)); extra.forEach(e => g.add(e)); g.position.set(p.x, 0, p.z); G.add(g); return g }
  const cyl = (a, b, h, x, y, z, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z)
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m }
  const portico = (w, h, z) => { const a = [box(w + 4, 1.4, 9, 0, 0.7, z), box(w + 2, 2, 7, 0, h + 2.2, z)]; for (let i = 0; i <= 8; i++) a.push(cyl(0.75, 0.85, h, -w / 2 + i * w / 8, h / 2 + 1.2, z + 2)); return a }
  const gable = (w, h, d, y, z) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, y, z) }
  place('gallery', [box(48, 14, 26, 0, 7, -4), box(20, 5, 14, 0, 16.5, -4), ...portico(26, 11, 11)], [mesh(gable(30, 5, 8, 14.4, 7), M.landmark), mesh(box(16, 0.6, 10, 0, 19.3, -4), M.copper)])
  place('opera', [box(36, 18, 48, 0, 9, -4), box(26, 9, 22, 0, 22, -12), ...portico(30, 13, 22)], [mesh(gable(34, 6, 8, 16.4, 18), M.landmark), mesh(gable(27, 5, 23, 26.5, -23.5), M.copper)])
  const dome = (rad, x, y, z) => mesh(new THREE.SphereGeometry(rad, 28, 14, 0, 6.3, 0, 1.6).scale(1, 1.15, 1).translate(x, y, z), M.copper)
  place('dome', [box(24, 14, 34, 0, 7, 0), box(36, 13, 14, 0, 6.5, 0), cyl(8, 8, 9, 0, 18, 0, 28), cyl(1.3, 1.3, 4, 0, 34, 0), box(7, 26, 7, -8, 13, 17), box(7, 26, 7, 8, 13, 17), cyl(0.12, 0.12, 5, 0, 39, 0)], [dome(8.4, 0, 22.4, 0), dome(3.4, -8, 26, 17), dome(3.4, 8, 26, 17)])
  place('works', [box(66, 20, 30, 0, 10, 0), box(46, 8, 20, 0, 24, 0), ...[-18, -6, 6, 18].map(x => cyl(1.5, 2.1, 34, x, 36, -4))])
  place('spire', [box(40, 34, 40, 0, 17, 0), box(26, 40, 26, 0, 52, 0), box(17, 26, 17, 0, 84, 0), box(9, 12, 9, 0, 102, 0), cyl(0.3, 2.6, 22, 0, 118, 0, 8)])
  place('botanic', [box(30, 3, 12, 0, 1.5, 0)], [mesh(new THREE.CylinderGeometry(6, 6, 30, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 0).translate(0, 3, 0), M.copper)])
  return G
}
