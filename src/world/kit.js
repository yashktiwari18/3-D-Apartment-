// Shared helpers: seeded random, procedural textures, geometry with world-scaled UVs.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const canvasTex = (w, h, draw, { srgb = true, repeat = true } = {}) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function speckle(g, w, h, n, r, tones, max = 2.2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = tones[(r() * tones.length) | 0]
    g.beginPath()
    g.ellipse(r() * w, r() * h, 0.4 + r() * max, 0.3 + r() * max * 0.6, r() * 3, 0, 7)
    g.fill()
  }
}

export function makeTextures() {
  const r = rng(11)
  const stone = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d6d2ca'; g.fillRect(0, 0, w, h)
    speckle(g, w, h, 5200, r, ['#c3beb5', '#e6e3dd', '#b2ada5', '#cac5bc', '#9e998f55'])
  })
  const dark = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3a3632'; g.fillRect(0, 0, w, h)
    speckle(g, w, h, 1500, r, ['#45403b', '#2d2a27', '#57504a55'])
    g.strokeStyle = '#8b817455'
    for (let i = 0; i < 9; i++) {
      g.lineWidth = 0.5 + r() * 1.6; g.beginPath()
      let x = r() * w, y = 0; g.moveTo(x, y)
      while (y < h) { x += (r() - 0.45) * 60; y += 20 + r() * 40; g.lineTo(x, y) }
      g.stroke()
    }
  })
  const paving = canvasTex(512, 512, (g, w, h) => {
    for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
      const v = 142 + r() * 22
      g.fillStyle = `rgb(${v},${v - 5},${v - 14})`
      g.fillRect(x * 256 + (y % 2) * 128, y * 128, 254, 126)
    }
    speckle(g, w, h, 1800, r, ['#ffffff18', '#00000016'])
  })
  const wood = (base, seams) => canvasTex(1024, 512, (g, w, h) => {
    const rows = 6
    for (let y = 0; y < rows; y++) {
      let x = -r() * 300
      while (x < w) {
        const l = 300 + r() * 300, k = 0.86 + r() * 0.24
        g.fillStyle = `rgb(${base.map(c => c * k).join()})`
        g.fillRect(x, y * h / rows, l, h / rows)
        for (let i = 0; i < 16; i++) {
          g.fillStyle = `rgba(40,20,8,${0.03 + r() * 0.08})`
          g.fillRect(x, y * h / rows + r() * h / rows, l, 0.6 + r() * 2)
        }
        g.fillStyle = seams
        g.fillRect(x, y * h / rows, 2, h / rows)
        x += l
      }
      g.fillStyle = seams; g.fillRect(0, y * h / rows, w, 2)
    }
  })
  // Eight rows of rooms seen through glass: curtains, dark reveals, lamps.
  const ROWS = 8
  const drawRooms = lit => (g, w, h) => {
    const q = rng(77)
    g.fillStyle = lit ? '#000' : '#2b2926'; g.fillRect(0, 0, w, h)
    const rh = h / ROWS
    for (let y = 0; y < ROWS; y++) {
      let x = 0
      while (x < w) {
        const l = 40 + q() * 90, on = q() < 0.42, k = q(), curtain = q() < 0.55
        if (lit) {
          if (on) {
            const gr = g.createLinearGradient(0, y * rh, 0, y * rh + rh)
            gr.addColorStop(0, `rgba(255,${190 + k * 30 | 0},${120 + k * 40 | 0},${0.55 + k * 0.4})`)
            gr.addColorStop(1, `rgba(190,110,55,${0.35 + k * 0.3})`)
            g.fillStyle = gr; g.fillRect(x, y * rh, l, rh)
            g.fillStyle = '#1a0d05aa'; g.fillRect(x + l * k * 0.6, y * rh + rh * (0.55 + k * 0.2), l * 0.35, rh)
          }
        } else {
          const v = 34 + k * 34
          g.fillStyle = `rgb(${v + 6},${v + 3},${v})`; g.fillRect(x, y * rh, l, rh)
        }
        if (curtain) for (let i = 0; i < l * 0.45; i += 3) {
          const v = 120 + 70 * Math.abs(Math.sin(i * 0.9)) + q() * 20
          g.fillStyle = lit ? `rgba(${on ? '255,205,150' : '0,0,0'},${on ? 0.16 : 1})` : `rgb(${v},${v - 6},${v - 16})`
          g.fillRect(x + i, y * rh, 3, rh)
        }
        x += l
      }
    }
  }
  const rooms = canvasTex(1024, 1024, drawRooms(false))
  const roomsLit = canvasTex(1024, 1024, drawRooms(true))
  // Old-town facades
  const facade = lit => canvasTex(256, 256, (g, w) => {
    const q = rng(5)
    g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, w, w)
    if (!lit) { g.fillStyle = '#d9d5cc'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 64 + 58, w, 5) }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const on = q() < 0.3
      if (!lit) { g.fillStyle = '#ece8df'; g.fillRect(x * 64 + 17, y * 64 + 9, 30, 46) }
      g.fillStyle = lit ? (on ? '#ffbe78' : '#000') : '#55565a'
      g.fillRect(x * 64 + 21, y * 64 + 13, 10, 38); g.fillRect(x * 64 + 33, y * 64 + 13, 10, 38)
    }
  })
  const leaves = canvasTex(256, 256, (g, w) => {
    for (let i = 0; i < 150; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 104, v = r()
      g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(r() * 6.28)
      g.fillStyle = `rgb(${105 + v * 70 | 0},${125 + v * 65 | 0},${62 + v * 40 | 0})`
      g.beginPath(); g.ellipse(0, 0, 11 + r() * 8, 3.6 + r() * 3, 0, 0, 7); g.fill(); g.restore()
    }
  }, { repeat: false })
  return {
    stone, dark, paving, rooms, roomsLit, leaves, ROWS,
    oak: wood([172, 150, 124], '#5a4a3a'), walnut: wood([92, 72, 57], '#241a13'),
    facade: facade(false), facadeLit: facade(true),
  }
}

/** Box whose UVs follow its real size, so textures keep one scale everywhere. */
export function box(w, h, d, x = 0, y = 0, z = 0, scale = 4) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i
    uv.setXY(k, uv.getX(k) * dims[f][0] / scale + x * 0.13, uv.getY(k) * dims[f][1] / scale + y * 0.17)
  }
  return g.translate(x, y, z)
}

export function merged(list, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g : g)), mat)
  m.castShadow = cast; m.receiveShadow = receive
  return m
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler()
export function instances(geo, mat, items, cast = true) {
  const m = new THREE.InstancedMesh(geo, mat, items.length)
  items.forEach((o, i) => {
    _p.set(...o.p); _s.set(...(o.s || [1, 1, 1])); _q.setFromEuler(_e.set(0, o.r || 0, 0))
    m.setMatrixAt(i, _m.compose(_p, _q, _s))
    if (o.c) m.setColorAt(i, o.c)
  })
  m.castShadow = cast; m.receiveShadow = true
  return m
}

/** A rounded mass of leaf cards; normals point outwards so it shades as one soft volume. */
export function foliageGeometry(cards, seed, size = 0.62) {
  const r = rng(seed), pos = [], nor = [], uv = [], idx = []
  const a = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < cards; i++) {
    n.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize()
    a.copy(n).multiplyScalar(0.55 + r() * 0.35)
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize()
    v.crossVectors(n, u).normalize(); u.crossVectors(v, n)
    u.addScaledVector(n, (r() - 0.5) * 0.9).multiplyScalar(size * (0.6 + r() * 0.5)); v.multiplyScalar(size * 0.7)
    const b = i * 4
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(a.x + u.x * sx + v.x * sy, a.y + u.y * sx + v.y * sy, a.z + u.z * sx + v.z * sy)
      nor.push(n.x, n.y * 0.8 + 0.35, n.z); uv.push((sx + 1) / 2, (sy + 1) / 2)
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
