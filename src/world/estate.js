// Vijaya Enclave: massing follows the project brochure, the plot follows the map,
// and the parking stilts follow the building as photographed from Khabra Road.
import * as THREE from 'three'
import { box, merged, instances, foliageGeometry, rng } from './kit.js'

export const FLOORS = 5, GROUND_H = 3.4, FLOOR_H = 3.15
export const floorY = f => (f === 0 ? 0 : GROUND_H + (f - 1) * FLOOR_H) // 0 parking, 1 to 5 homes, 6 roof
export const BLOCK = { w: 60, d: 23 }
const ROOM = { floor: 4, x0: 9.7, x1: 22.3, z0: -0.4, z1: 8.6 }

const OUTLINE = [[-28, -10], [28, -10], [28, 8.6], [9.6, 8.6], [4, 8.6], [-5, 4.6], [-8.4, 4.6], [-22.4, 8.6], [-28, 8.6]]
// Wall runs: from, to, number of windows. Balcony stacks and the stair screen sit between them.
const WALLS = [[-22.4, 8.6, -8.4, 4.6, 4], [-5, 4.6, 4, 8.6, 2], [9.6, 8.6, 22.4, 8.6, 3], [28, 8.6, 28, -10, 4], [28, -10, -28, -10, 13]]
const STACKS = [[-25.2, 8.6, 0, 5.6], [6.8, 8.6, 0, 5.6], [25.2, 8.6, 0, 5.6], [-28, 4.3, -Math.PI / 2, 6.6], [-28, -5.4, -Math.PI / 2, 6.6]]
const BACKS = [[-28, 8.6, -22.4, 8.6], [4, 8.6, 9.6, 8.6], [22.4, 8.6, 28, 8.6], [-28, -10, -28, 8.6]]

const plate = (pts, h, y) => {
  const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0)
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4)
  return g
}
const run = ([ax, az, bx, bz], h) => {
  const l = Math.hypot(bx - ax, bz - az)
  return box(l, h, 0.25, 0, h / 2, -0.125, FLOOR_H).rotateY(Math.atan2(-(bz - az), bx - ax)).translate((ax + bx) / 2, 0, (az + bz) / 2)
}
const along = ([ax, az, bx, bz], n) => {
  const r = Math.atan2(-(bz - az), bx - ax)
  return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, r } })
}
const at = (o, y, off) => [o.x + Math.sin(o.r) * off, y, o.z + Math.cos(o.r) * off]

function homesFloor(f, M, r) {
  const L = new THREE.Group(), fit = new THREE.Group(), H = FLOOR_H
  L.add(merged([plate(OUTLINE, 0.18, -0.09)], M.frame))
  const wall = f <= 2 ? M.wallLow : M.wallUp
  const own = f === ROOM.floor ? [WALLS[2]] : []
  const shell = (walls, target, targetFit) => {
    target.add(merged(walls.map(w => run(w, H)), wall))
    const spots = walls.flatMap(w => along(w, w[4]))
    const lit = [], dark = []
    spots.forEach(o => (r() < 0.45 ? lit : dark).push({ p: at(o, 1.55, 0.02), s: [1.25, 1.35, 0.1], r: o.r }))
    if (lit.length) target.add(instances(M.unit, M.glassLit, lit, false))
    if (dark.length) target.add(instances(M.unit, M.glass, dark, false))
    const trim = []
    for (const o of spots) {
      for (const s of [-1, 1]) trim.push({ p: [o.x + Math.cos(o.r) * s * 0.69 + Math.sin(o.r) * 0.06, 1.55, o.z - Math.sin(o.r) * s * 0.69 + Math.cos(o.r) * 0.06], s: [0.13, 1.6, 0.2], r: o.r })
      trim.push({ p: at(o, 1.55, 0.07), s: [0.06, 1.35, 0.12], r: o.r }, { p: at(o, 2.3, 0.07), s: [1.5, 0.13, 0.22], r: o.r })
    }
    targetFit.add(instances(M.unit, M.white, trim))
    targetFit.add(instances(M.unit, M.sill, spots.flatMap(o => [{ p: at(o, 0.76, 0.16), s: [1.75, 0.14, 0.4], r: o.r }, { p: at(o, 2.47, 0.2), s: [1.75, 0.1, 0.5], r: o.r }])))
  }
  shell(WALLS.filter(w => !own.includes(w)), L, fit)
  if (own.length) {
    const g = new THREE.Group(), gf = new THREE.Group(); shell(own, g, gf); g.add(gf); L.add(g); L.userData.cover = g; L.userData.coverFit = gf
  }
  // plain wall behind the balconies, with the doors that open onto them
  L.add(merged(BACKS.map(b => run(b, H)), M.frame))
  L.add(instances(M.unit, M.glass, STACKS.flatMap(([x, z, a, w]) => [[-w * 0.2, 1.7], [w * 0.25, 1.1]].map(([dx, dw]) => ({ p: [x + Math.cos(a) * dx + Math.sin(a) * 0.03, 1.15, z - Math.sin(a) * dx + Math.cos(a) * 0.03], s: [dw, 2.2, 0.1], r: a }))), false))
  // balcony: slab, low band, side fins
  const parts = [], rails = [], caps = []
  for (const [x, z, a, w] of STACKS) {
    const put = g => g.rotateY(a).translate(x, 0, z), road = a !== 0, deep = 2.1
    parts.push(put(box(w, 0.2, deep, 0, 0, deep / 2)))
    for (const s of [-1, 1]) if (!road || s === (z > 0 ? 1 : -1)) parts.push(put(box(0.55, H, road ? deep : deep + 0.3, s * (w / 2 - 0.27), H / 2, deep / 2)))
    if (road) parts.push(put(box(w, 0.95, 0.14, 0, 0.45, deep - 0.07)))
    else {
      caps.push(put(box(w - 1.1, 0.07, 0.09, 0, 1.08, deep - 0.08)), put(box(w - 1.1, 0.05, 0.06, 0, 0.2, deep - 0.08)))
      for (let i = 0; i < 26; i++) rails.push({ p: [x - w / 2 + 0.6 + i * (w - 1.2) / 25, 0.62, z + deep - 0.08], s: [0.03, 0.86, 0.03] })
    }
  }
  L.add(merged(parts, M.frame)); fit.add(merged(caps, M.rail), instances(M.unit, M.rail, rails))
  // stair hall behind its pierced screen
  L.add(merged([box(3.4, H, 0.1, -6.7, H / 2, 4.1)], M.shade))
  fit.add(merged([box(3.4, H, 0.14, -6.7, H / 2, 4.55, 1.7)], M.jaali))
  L.add(fit); L.userData.fit = fit
  if (f === ROOM.floor) { const room = showApartment(M); room.visible = false; L.add(room); L.userData.room = room }
  return L
}

function parkingLevel(M, r) {
  const L = new THREE.Group(), cols = []
  for (let x = -27; x <= 27.1; x += 5.4) for (const z of [-9.4, -3.6, 2.4]) cols.push({ p: [x, GROUND_H / 2, z], s: [0.45, GROUND_H, 0.6] })
  for (const x of [-27, -22.4, 4, 9.6, 16, 22.4, 27]) cols.push({ p: [x, GROUND_H / 2, 8.2], s: [0.5, GROUND_H, 0.5] })
  L.add(instances(M.unit, M.frame, cols))
  L.add(merged([box(5, GROUND_H, 5, -6.7, GROUND_H / 2, 1.4)], M.frame))
  const lines = [], cars = []
  const bay = (x, z, p) => { lines.push({ p: [x - 1.3, 0.13, z], s: [0.08, 0.02, 4.6] }, { p: [x + 1.3, 0.13, z], s: [0.08, 0.02, 4.6] }); if (r() < p) cars.push({ p: [x, 0.1, z], r: r() < 0.5 ? 0 : Math.PI, c: new THREE.Color(['#e8e6e1', '#c9cbcd', '#8f1f1f', '#2b2d31', '#e8e6e1', '#4b5a6b'][(r() * 6) | 0]) }) }
  for (let i = 0; i < 17; i++) bay(-24.3 + i * 2.7 + (i > 5 ? 2.6 : 0), i % 1 ? 0 : -6.6, 0.6) // 17 under the building
  for (let i = 0; i < 13; i++) bay(-14 + i * 3, -15.4, 0.4) // 13 in the open
  L.add(instances(M.unit, M.white, lines, false))
  const body = [box(1.7, 0.62, 3.9, 0, 0.62, 0), box(1.5, 0.5, 2.1, 0, 1.16, -0.1)]
  if (cars.length) {
    L.add(instances(body[0], M.paint, cars), instances(body[1], M.carGlass, cars.map(({ p, r }) => ({ p, r }))))
    L.add(instances(new THREE.CylinderGeometry(0.31, 0.31, 1.74, 14).rotateZ(Math.PI / 2), M.black, cars.flatMap(({ p }) => [-1.25, 1.25].map(z => ({ p: [p[0], 0.42, p[2] + z] })))))
  }
  return L
}

function roofLevel(M, r, leaf) {
  const L = new THREE.Group(), fit = new THREE.Group()
  L.add(merged([plate(OUTLINE, 0.2, -0.1)], M.frame))
  const edge = [...WALLS, ...BACKS]
  L.add(merged(edge.map(w => run(w, 0.75)), M.wallUp))
  // glazed panels in the parapet and planting behind it, as drawn in the brochure
  const spots = WALLS.slice(0, 3).flatMap(w => along(w, w[4]))
  fit.add(instances(M.unit, M.railGlass, spots.map(o => ({ p: at(o, 0.98, -0.12), s: [1.9, 0.5, 0.06], r: o.r })), false))
  fit.add(instances(M.unit, M.white, edge.flatMap(w => along(w, Math.max(2, w[4] || 2)).map(o => ({ p: at(o, 0.79, -0.12), s: [Math.hypot(w[2] - w[0], w[3] - w[1]) / Math.max(2, w[4] || 2), 0.1, 0.34], r: o.r })))))
  fit.add(instances(leaf, M.leaf, spots.flatMap(o => [0, 1].map(k => { const p = at(o, 0.85, -0.9); const s = 0.5 + r() * 0.35; return { p: [p[0] + k * 1.1 - 0.5, p[1], p[2]], s: [s, s, s], r: r() * 6, c: new THREE.Color().setHSL(0.27, 0.35, 0.55 + r() * 0.12) } }))))
  // portal heads over the balcony stacks
  const heads = []
  for (const [x, z, a, w] of STACKS) {
    const put = g => g.rotateY(a).translate(x, 0, z), h = a ? 1 : 2.3
    if (a) { heads.push(put(box(w, 0.95, 0.14, 0, 0.45, 2.03))); continue }
    for (const s of [-1, 1]) heads.push(put(box(0.55, h, 2.4, s * (w / 2 - 0.27), h / 2, 1.05)))
    heads.push(put(box(w, 0.6, 2.4, 0, h, 1.05)), put(box(w, 0.2, 2.1, 0, 0, 1.05)))
  }
  heads.push(box(6.2, 2.6, 6, -6.7, 1.3, 0.8))
  L.add(merged(heads, M.frame))
  fit.add(merged([box(6.3, 1.5, 0.12, -6.7, 1.5, 3.86, 1.7)], M.jaali))
  fit.add(instances(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 20), M.black, [[14, -5], [16, -5], [-18, -5], [-16, -5]].map(([x, z]) => ({ p: [x, 0.95, z] }))))
  L.add(fit); L.userData.fit = fit
  return L
}

function showApartment(M) {
  const G = new THREE.Group()
  G.position.set((ROOM.x0 + ROOM.x1) / 2, 0, (ROOM.z0 + ROOM.z1) / 2)
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, H = 2.95
  const add = (list, mat, cast = true) => { const m = merged(list, mat, cast); G.add(m); return m }
  add([box(W, 0.06, D, 0, 0.03, 0, 2.4)], M.granite)
  add([box(W, 0.05, D, 0, H - 0.02, 0)], M.plaster)
  // back and side walls, with a teak panel behind the television
  add([box(W, H, 0.2, 0, H / 2, -D / 2 + 0.1)], M.plaster)
  add([box(0.12, H, D, -W / 2 + 0.06, H / 2, 0), box(0.12, H, D, W / 2 - 0.06, H / 2, 0)], M.plaster)
  add([box(3.6, H - 0.5, 0.08, -2.6, H / 2, -D / 2 + 0.25, 3)], M.walnut)
  add([box(1.7, 0.96, 0.05, -2.6, 1.45, -D / 2 + 0.33)], M.black)
    add([box(3, 0.34, 0.45, -2.6, 0.4, -D / 2 + 0.45, 3)], M.walnut)
  // shelving with books and vessels
  const sh = [], books = [], r = rng(8)
  for (let y = 0; y < 4; y++) {
    sh.push(box(3.4, 0.05, 0.34, 2.6, 0.5 + y * 0.6, -D / 2 + 0.36))
    let bx = 1.05
    while (bx < 4.1 && y < 3) {
      if (r() < 0.3) { bx += 0.35 + r() * 0.5; continue }
      const bw = 0.03 + r() * 0.05, bh = 0.24 + r() * 0.18
      books.push({ p: [bx, 0.525 + y * 0.6 + bh / 2, -D / 2 + 0.38], s: [bw, bh, 0.22], c: new THREE.Color().setHSL(0.07 + r() * 0.04, 0.12 + r() * 0.25, 0.2 + r() * 0.5) })
      bx += bw + 0.004
    }
  }
  add(sh, M.walnut); G.add(instances(M.unit, M.tint, books))
  // dining table
  const tx = 2.7, tz = 0.9
  add([box(3.4, 0.07, 1.25, tx, 0.76, tz, 3), box(0.5, 0.72, 0.8, tx - 1, 0.38, tz, 3), box(0.5, 0.72, 0.8, tx + 1, 0.38, tz, 3)], M.table)
  const back = new THREE.CylinderGeometry(0.33, 0.29, 0.36, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76 * 1)
  for (const [cx, rot] of [[-1.15, 0], [0, 0], [1.15, 0], [-1.15, Math.PI], [0, Math.PI], [1.15, Math.PI]]) {
    const c = new THREE.Group(); c.position.set(tx + cx, 0, tz + (rot ? 1.02 : -1.02)); c.rotation.y = rot
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.11, 24), M.leather); seat.position.y = 0.48
    const b = new THREE.Mesh(back, M.leather); b.position.y = 0.72
    c.add(seat, b)
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
      const l = new THREE.Mesh(M.leg, M.black); l.position.set(lx, 0.22, lz); c.add(l)
    }
    c.traverse(o => { o.castShadow = o.receiveShadow = true }); G.add(c)
  }
  const lathe = (pts, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), mat)
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; G.add(m); return m
  }
  lathe([[0, 0], [0.09, 0], [0.115, 0.03], [0.12, 0.3], [0.1, 0.36], [0.04, 0.39], [0.038, 0.46], [0.05, 0.47]], M.ceramic, tx + 0.35, 0.795, tz)
  for (const [px, pz] of [[-1.05, -0.33], [-1.05, 0.33], [1.15, -0.33], [1.15, 0.33]]) {
    lathe([[0, 0], [0.12, 0], [0.16, 0.018], [0.155, 0.022], [0, 0.012]], M.ceramic, tx + px, 0.795, tz + pz)
    lathe([[0, 0.012], [0.04, 0.012], [0.085, 0.07], [0.08, 0.07], [0.036, 0.024], [0, 0.022]], M.ceramic, tx + px, 0.8, tz + pz)
  }
  // branch in the vase
  const blossoms = [], q = rng(19)
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + 0.4, len = 0.55 + q() * 0.45, lean = 0.2 + q() * 0.4
    const pts = [0, 0.35, 0.7, 1].map(t => new THREE.Vector3(Math.cos(a) * lean * t * t, 0.4 + len * t, Math.sin(a) * lean * t * t))
    const curve = new THREE.CatmullRomCurve3(pts)
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.005, 5), M.stem); stem.position.set(tx + 0.35, 0.8, tz); stem.castShadow = true; G.add(stem)
    for (let k = 0; k < 16; k++) {
      const p = curve.getPoint(0.35 + q() * 0.65)
      const s = 0.012 + q() * 0.02
      blossoms.push({ p: [tx + 0.35 + p.x + (q() - 0.5) * 0.13, 0.8 + p.y + (q() - 0.5) * 0.1, tz + p.z + (q() - 0.5) * 0.13], s: [s, s * 0.7, s] })
    }
  }
  G.add(instances(new THREE.SphereGeometry(1, 8, 6), M.blossom, blossoms))
  // lounge
  add([box(4.6, 0.025, 3.6, -3.1, 0.07, 0.5)], M.rug)
  const soft = (w, h, d, x, y, z) => { const b = box(w, h, d, x, y, z); return b }
  add([soft(3.2, 0.34, 1, -3.1, 0.32, 2.1), soft(3.2, 0.42, 0.24, -3.1, 0.66, 2.5), soft(0.24, 0.52, 1, -4.72, 0.42, 2.1), soft(0.24, 0.52, 1, -1.48, 0.42, 2.1),
    soft(0.95, 0.16, 0.74, -4.05, 0.56, 1.98), soft(0.95, 0.16, 0.74, -3.08, 0.56, 1.98), soft(0.95, 0.16, 0.74, -2.11, 0.56, 1.98)], M.linen)
  const disc = (r, h, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; G.add(m) }
  disc(0.62, 0.07, -3.2, 0.42, 0.5, M.dark); disc(0.3, 0.36, -3.2, 0.24, 0.5, M.dark); disc(0.36, 0.05, -2.3, 0.33, 0.85, M.walnut); disc(0.05, 0.3, -2.3, 0.2, 0.85, M.black)
  // ceiling fans
  for (const fx of [tx, -3.1]) {
    add([box(0.03, 0.4, 0.03, fx, H - 0.22, 0.7)], M.black, false)
    disc(0.12, 0.09, fx, H - 0.46, 0.7, M.black)
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(box(0.62, 0.012, 0.13, 0.42, 0, 0), M.walnut); b.position.set(fx, H - 0.46, 0.7); b.rotation.y = k * 2.094 + fx; G.add(b) }
  }
  // garden wall of the room: two openings onto the light
  const fz = D / 2 - 0.12
  add([box(1.2, H, 0.24, -W / 2 + 0.6, H / 2, fz), box(1.2, H, 0.24, 0, H / 2, fz), box(1.2, H, 0.24, W / 2 - 0.6, H / 2, fz), box(W, 0.45, 0.24, 0, H - 0.22, fz)], M.plaster)
  const rails = []
  for (let i = 0; i < 88; i++) rails.push({ p: [-W / 2 + i * W / 87, 0.55, D / 2 + 0.1], s: [0.02, 1, 0.02] })
  G.add(instances(M.unit, M.rail, rails)); add([box(W, 0.06, 0.08, 0, 1.06, D / 2 + 0.1)], M.rail)
  // linen curtains, gathered at the corners
  for (const [cx, cz, rot] of [[-W / 2 + 0.75, D / 2 - 0.4, 0], [W / 2 - 0.75, D / 2 - 0.4, 0], [0, D / 2 - 0.4, 0]]) {
    const cg = new THREE.PlaneGeometry(1.3, H - 0.1, 60, 1), a = cg.attributes.position
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 34) * 0.07)
    cg.computeVertexNormals()
    const c = new THREE.Mesh(cg, M.curtain); c.position.set(cx, H / 2, cz); c.rotation.y = rot; c.castShadow = c.receiveShadow = true; G.add(c)
  }
  const lamp = new THREE.PointLight('#ffdfbd', 3.2, 13, 1.8); lamp.position.set(0.4, 2.2, 0.4); G.add(lamp)
  return G
}


function plot(M, r, leaf) {
  const G = new THREE.Group()
  const yard = [[-39, 16], [-34, -5], [-26.5, -19.5], [37, -19.5], [37, 16]]
  G.add(merged([plate(yard, 0.1, 0)], M.paving, false))
  const walls = yard.map((a, i) => [...a, ...yard[(i + 1) % yard.length]])
  const gate = walls[0], mid = t => [gate[0] + (gate[2] - gate[0]) * t, gate[1] + (gate[3] - gate[1]) * t]
  const solid = [[gate[0], gate[1], ...mid(0.35)], [...mid(0.65), gate[2], gate[3]], ...walls.slice(1)]
  G.add(merged(solid.map(w => run(w, 1.9)), M.boundary), merged(solid.map(w => run(w, 0.14).translate(0, 1.9, 0)), M.sill))
  G.add(instances(M.unit, M.white, [mid(0.33), mid(0.67)].map(([x, z]) => ({ p: [x, 1.7, z], s: [0.7, 3.4, 0.7], r: 0.24 }))))
  const g0 = mid(0.36), g1 = mid(0.64), bars = []
  for (let i = 0; i <= 26; i++) bars.push({ p: [g0[0] + (g1[0] - g0[0]) * i / 26, 1.05, g0[1] + (g1[1] - g0[1]) * i / 26], s: [0.05, 1.9, 0.05] })
  G.add(instances(M.unit, M.rail, bars))
  const shrubs = []
  const bush = (x, z, s) => shrubs.push({ p: [x, s * 0.7, z], s: [s, s * 0.95, s], r: r() * 6, c: new THREE.Color().setHSL(0.25 + r() * 0.03, 0.32, 0.46 + r() * 0.14) })
  for (const x of [-24, -20.5, -12, -9, 2, 11, 14, 20, 29, 33]) { bush(x + r(), 13.4 + r(), 1.1 + r() * 0.8); bush(x + 1.4, 14, 0.8 + r() * 0.4) }
  for (let x = -37; x < 38; x += 1.3) bush(x, 17.4 + r() * 0.8, 0.45 + r() * 0.35)
  G.add(instances(leaf, M.leaf, shrubs))
  return G
}

export function buildEstate(M) {
  const root = new THREE.Group(), r = rng(12), leaf = foliageGeometry(80, 4, 0.55), levels = []
  for (let f = 0; f <= FLOORS + 1; f++) {
    const L = f === 0 ? parkingLevel(M, r) : f <= FLOORS ? homesFloor(f, M, r) : roofLevel(M, r, leaf)
    L.position.y = L.userData.home = floorY(f); root.add(L); levels.push(L)
  }
  root.add(plot(M, r, leaf))
  const show = levels[ROOM.floor].userData
  return { root, levels, setInside(v) { show.room.visible = v; show.cover.visible = !v } }
}
