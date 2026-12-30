// The four houses, the courtyard and one fully furnished apartment.
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { box, merged, instances, foliageGeometry, rng } from './kit.js'

export const GROUND_H = 5.4, FLOOR_H = 3.8, CROWN_H = 3.4
export const floorY = f => (f === 0 ? 0 : GROUND_H + (f - 1) * FLOOR_H)

export const HOUSES = {
  1: { x: -30, z: 0, w: 44, d: 16, floors: 8, rhythm: [1.15, 2.2, 1.15, 1.7], round: true },
  2: { x: 10, z: -2, w: 17, d: 17, floors: 11, rhythm: [0.95, 0.95, 1.9], round: true },
  3: { x: 37, z: 1, w: 23, d: 18, floors: 8, rhythm: [0.8, 0.8, 0.8, 2.9], round: false },
  4: { x: -2, z: -49, w: 46, d: 14, floors: 7, rhythm: [2.9, 1.0], round: true },
}

// The show apartment sits in the front corner of House 1.
const ROOM = { floor: 4, x0: -21.6, x1: -8, z0: -2, z1: 8 }
const OPEN_BAY = -14.5

function glassQuads(list, row, rows) {
  // list: [ax, az, bx, bz, y0, y1], wound so that the outside is lit
  const pos = [], nor = [], uv = [], idx = []
  list.forEach(([ax, az, bx, bz, y0, y1], i) => {
    const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l
    pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az)
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz)
    const u0 = i * 0.37 + row * 0.21, v0 = row / rows + 0.004, v1 = (row + 1) / rows - 0.004
    uv.push(u0, v0, u0 + l / 34, v0, u0 + l / 34, v1, u0, v1)
    const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

function spread(len, rhythm) {
  const out = []; let x = 0, i = 0
  while (x < len) { out.push(x); x += rhythm[i++ % rhythm.length] }
  const k = len / out[out.length - 1]
  return out.map(v => v * k - len / 2)
}

function perimeter(w, d, off, rhythm) {
  const pts = []
  for (const v of spread(w + off * 2, rhythm)) { pts.push([v, d / 2 + off]); pts.push([v, -d / 2 - off]) }
  for (const v of spread(d + off * 2, rhythm).slice(1, -1)) { pts.push([w / 2 + off, v]); pts.push([-w / 2 - off, v]) }
  return pts
}

function house(id, spec, M, T) {
  const { x, z, w, d, floors, rhythm, round } = spec
  const g = new THREE.Group(); g.position.set(x, 0, z)
  const colGeo = round ? new THREE.CylinderGeometry(0.29, 0.29, 1, 14, 1, true) : box(0.42, 1, 0.75)
  const posts = perimeter(w, d, 0.42, rhythm)
  const levels = []
  for (let f = 0; f < floors; f++) {
    const L = new THREE.Group(); L.position.y = floorY(f); L.userData.home = floorY(f)
    const h = f === 0 ? GROUND_H : FLOOR_H, clear = h - 0.5
    const isRoom = id === '1' && f === ROOM.floor
    L.add(merged([box(w + 1.7, 0.5, d + 1.7, 0, h - 0.25, 0)], M.stone))

    const cols = posts
      .filter(([px, pz], i) => !(f === 0 && round && i % 4 > 1) && !(isRoom && pz > 0 && Math.abs(px + x - OPEN_BAY) < 0.95))
      .map(([px, pz]) => ({ p: [px, clear / 2, pz], s: [f ? 1 : 1.35, clear, f ? 1 : 1.35], r: !round && Math.abs(px) > w / 2 ? Math.PI / 2 : 0 }))
    L.add(instances(colGeo, M.stone, cols))

    const s = f === 0 ? 1.5 : 0, hw = w / 2 - s, hd = d / 2 - s
    let quads
    if (isRoom) {
      const rx = ROOM.x0 - x, bz = ROOM.z0 - z
      quads = [[-hw, hd, rx, hd], [hw, bz, hw, -hd], [hw, -hd, -hw, -hd], [-hw, -hd, -hw, hd]]
    } else quads = [[-hw, hd, hw, hd], [hw, hd, hw, -hd], [hw, -hd, -hw, -hd], [-hw, -hd, -hw, hd]]
    const glass = new THREE.Mesh(glassQuads(quads.map(q => [...q, 0, clear]), (f * 3 + +id) % T.ROWS, T.ROWS), M.glass)
    glass.castShadow = true; glass.receiveShadow = true; L.add(glass)

    const mull = []
    const n = Math.round(w / 1.45), m = Math.round(d / 1.45)
    for (let i = 0; i <= n; i++) for (const sgn of [1, -1]) {
      const px = -hw + i * 2 * hw / n
      if (isRoom && sgn > 0 && Math.abs(px + x - OPEN_BAY) < 1) continue
      mull.push({ p: [px, clear / 2, sgn * (hd + 0.03)], s: [0.09, clear, 0.16] })
    }
    for (let i = 1; i < m; i++) for (const sgn of [1, -1]) mull.push({ p: [sgn * (hw + 0.03), clear / 2, -hd + i * 2 * hd / m], s: [0.16, clear, 0.09] })
    L.add(instances(M.unit, M.timber, mull, false))
    if (isRoom) L.add(showApartment(spec, M))
    g.add(L); levels.push(L)
  }
  const top = new THREE.Group(); top.position.y = floorY(floors); top.userData.home = top.position.y
  const dense = perimeter(w, d, 0.42, [0.78])
  top.add(instances(round ? colGeo : box(0.3, 1, 0.6), M.stone, dense.map(([px, pz]) => ({ p: [px, CROWN_H / 2, pz], s: [0.85, CROWN_H, 0.85], r: !round && Math.abs(px) > w / 2 ? Math.PI / 2 : 0 }))))
  const roof = [box(w - 1.5, 0.3, d - 1.5, 0, 0.15, 0), box(w * 0.4, 2.2, d * 0.4, -w * 0.1, 1.2, 0)]
  if (id === '4') roof.push(box(w + 2.6, 0.45, d + 2.6, 0, CROWN_H + 0.2, 0))
  top.add(merged(roof, M.stoneDim))
  g.add(top); levels.push(top)
  g.userData.levels = levels
  return g
}

function showApartment(spec, M) {
  const G = new THREE.Group()
  G.position.set((ROOM.x0 + ROOM.x1) / 2 - spec.x, 0, (ROOM.z0 + ROOM.z1) / 2 - spec.z)
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, H = 3.3
  const add = (list, mat, cast = true) => { const m = merged(list, mat, cast); G.add(m); return m }
  add([box(W, 0.06, D, 0, 0.03, 0, 3)], M.oak)
  add([box(W, 0.05, D, 0, H - 0.02, 0)], M.plaster)
  // back wall with a stone hearth, timber wall on the left
  add([box(W, H, 0.2, 0, H / 2, -D / 2 + 0.1)], M.plaster)
  add([box(0.12, H, D, -W / 2 + 0.06, H / 2, 0, 3)], M.walnut)
  add([box(3.6, H - 0.1, 0.5, -2.6, H / 2, -D / 2 + 0.4, 3)], M.dark)
  add([box(2.2, 0.62, 0.1, -2.6, 0.85, -D / 2 + 0.62)], M.black)
  add([box(1.8, 0.05, 0.06, -2.6, 0.62, -D / 2 + 0.7)], M.ember)
  add([box(4.6, 0.3, 0.7, -2.6, 0.25, -D / 2 + 0.6, 3)], M.dark)
  // shelving with books and vessels
  const sh = [], books = [], r = rng(8)
  for (let y = 0; y < 5; y++) {
    sh.push(box(3.4, 0.05, 0.34, 2.6, 0.5 + y * 0.6, -D / 2 + 0.36))
    let bx = 1.05
    while (bx < 4.1 && y < 4) {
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
  // pendant over the table
  add([box(2.2, 0.05, 0.05, tx, 2.05, tz)], M.black)
  add([box(2.1, 0.02, 0.04, tx, 2.02, tz)], M.lamp, false)
  add([box(0.01, 1.2, 0.01, tx - 0.9, 2.65, tz), box(0.01, 1.2, 0.01, tx + 0.9, 2.65, tz)], M.black, false)
  // linen curtains, gathered at the corners
  for (const [cx, cz, rot] of [[-6.1, D / 2 - 0.3, 0], [W / 2 - 1.1, D / 2 - 0.3, 0], [W / 2 - 0.3, -D / 2 + 1.1, Math.PI / 2]]) {
    const cg = new THREE.PlaneGeometry(1.3, H - 0.1, 60, 1), a = cg.attributes.position
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 34) * 0.07)
    cg.computeVertexNormals()
    const c = new THREE.Mesh(cg, M.curtain); c.position.set(cx, H / 2, cz); c.rotation.y = rot; c.castShadow = c.receiveShadow = true; G.add(c)
  }
  const lamp = new THREE.PointLight('#ffdfbd', 3.2, 13, 1.8); lamp.position.set(1.2, 2.1, 0.4); G.add(lamp)
  return G
}

function courtyard(M, scene) {
  const G = new THREE.Group(), r = rng(31)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(136, 100).rotateX(-Math.PI / 2), M.paving)
  const uv = ground.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 34, uv.getY(i) * 25)
  ground.position.set(-1, 0.06, -20); ground.receiveShadow = true; G.add(ground)

  // mirror pool
  const px = -4, pz = -25, pw = 38, pd = 7
  G.add(merged([
    box(pw + 1.2, 0.34, 0.6, px, 0.17, pz - pd / 2 - 0.3), box(pw + 1.2, 0.34, 0.6, px, 0.17, pz + pd / 2 + 0.3),
    box(0.6, 0.34, pd, px - pw / 2 - 0.3, 0.17, pz), box(0.6, 0.34, pd, px + pw / 2 + 0.3, 0.17, pz)], M.stone))
  const pool = new Reflector(new THREE.PlaneGeometry(pw, pd), {
    textureWidth: 1024, textureHeight: 640, clipBias: 0.01,
    shader: {
      name: 'Pool', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 w;void main(){vUv=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float time;varying vec4 vUv;varying vec3 w;
        void main(){vec2 n=vec2(sin(w.x*2.3+time*.7+sin(w.z*1.7+time*.5)*1.3),cos(w.z*3.1-time*.6+sin(w.x*1.1)*1.6))*.0018;
        vec4 u=vUv;u.xy+=n*u.w;vec3 c=texture2DProj(tDiffuse,u).rgb;
        float f=pow(1.-max(dot(normalize(cameraPosition-w),vec3(0,1,0)),0.),2.);
        gl_FragColor=vec4(mix(vec3(.02,.026,.024),c,.3+.6*f),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    },
  })
  pool.rotation.x = -Math.PI / 2; pool.position.set(px, 0.27, pz); G.add(pool)
  const still = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd).rotateX(-Math.PI / 2), M.water); still.position.copy(pool.position); G.add(still)

  // stepping stones, benches, cylindrical planters
  const slabs = []
  for (let i = 0; i < 5; i++) slabs.push(box(1.5, 0.16, 1.1, px + 6 + (i % 2) * 0.25, 0.32, pz - 2.7 + i * 1.35))
  for (const bx of [-18, -6, 14]) slabs.push(box(4.6, 0.42, 0.8, bx, 0.33, pz + 6.2), box(4.6, 0.42, 0.8, bx + 3, 0.33, pz - 6.2))
  G.add(merged(slabs, M.stone))
  const lawns = [[-34, -27, 14, 20], [30, -28, 20, 18], [-30, 19, 40, 5], [34, 19, 34, 5], [2, 20, 14, 3.6]]
  G.add(merged(lawns.map(([x, z, w, d]) => box(w, 0.35, d, x, 0.2, z)), M.lawn))

  const green = (h, s, l) => new THREE.Color().setHSL(h + r() * 0.03, s, l + r() * 0.12)
  const shrubs = [], blobs = []
  for (const [x, z, w, d] of lawns) for (let i = 0; i < w * d * 0.32; i++) {
    const s = 0.5 + r() * 0.75
    shrubs.push({ p: [x + (r() - 0.5) * w * 0.94, 0.3 + s * 0.35, z + (r() - 0.5) * d * 0.9], s: [s, s * 0.8, s], r: r() * 6, c: green(0.2, 0.22, 0.5) })
  }
  const trunks = [], pines = [[-36, -29, 8.6], [-31, -22, 7], [27, -31, 8.4], [33, -24, 9], [2, 19.6, 7.4], [-22, -34.5, 7], [16, -16.5, 6.6]]
  for (const [x, z, h] of pines) {
    const lean = (r() - 0.5) * 1.2, top = h - 1
    for (let b = 0; b < 7; b++) {
      const a = b * 0.9 + r(), R = b ? 1.2 + r() * 1.7 : 0
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lean * 0.4, h * 0.45, z), new THREE.Vector3(x + lean + Math.cos(a) * R * 0.5, h * 0.72, z + Math.sin(a) * R * 0.5), new THREE.Vector3(x + lean + Math.cos(a) * R, top, z + Math.sin(a) * R)])
      trunks.push(new THREE.TubeGeometry(c, 14, b ? 0.09 : 0.17, 7))
      blobs.push({ p: [x + lean + Math.cos(a) * R, top + 0.35 + r() * 0.4, z + Math.sin(a) * R], s: [1.9, 0.95, 1.9], r: r() * 6, c: green(0.21, 0.26, 0.42) })
    }
  }
  G.add(merged(trunks, M.bark))
  G.add(instances(foliageGeometry(170, 3, 0.4), M.leaf, blobs), instances(foliageGeometry(46, 4), M.leaf, shrubs))
  return { group: G, pool, still }
}

export function buildEstate(M, T) {
  const root = new THREE.Group(), houses = {}
  for (const id in HOUSES) root.add(houses[id] = house(id, HOUSES[id], M, T))
  const court = courtyard(M)
  root.add(court.group)
  return { root, houses, pool: court.pool, still: court.still }
}
