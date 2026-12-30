// Renderer, light, sky and the scroll-driven camera.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeTextures, box } from './kit.js'
import { buildEstate, HOUSES, floorY, GROUND_H, FLOOR_H } from './estate.js'
import { buildCity, PLACES } from './city.js'

const C = h => new THREE.Color(h)
// sun: colour, strength, direction · env: ambient · glow: lit windows · fog: density
const LIGHT = {
  studio: { top: C('#141312'), hor: C('#575149'), sun: C('#fff0de'), power: 3, dir: [-0.62, 0.62, 0.75], env: 0.4, glow: 0.9, fog: 0.0034, cloud: 0, exp: 1 },
  gold: { top: C('#5f7d95'), hor: C('#e2cba6'), sun: C('#ffe2c0'), power: 4, dir: [-0.7, 0.42, 0.6], env: 0.6, glow: 0.35, fog: 0.0011, cloud: 0.55, exp: 0.95 },
  sunset: { top: C('#51577c'), hor: C('#e9b08a'), sun: C('#ffc79c'), power: 3.6, dir: [0.75, 0.3, 0.6], env: 0.5, glow: 0.7, fog: 0.0014, cloud: 0.8, exp: 1 },
  day: { top: C('#86a2b8'), hor: C('#e3e3dc'), sun: C('#fff0da'), power: 3.6, dir: [0.5, 0.75, -0.42], env: 0.75, glow: 0.1, fog: 0.0012, cloud: 0.6, exp: 0.95 },
  room: { top: C('#7d93a6'), hor: C('#f0dcc0'), sun: C('#ffe6c8'), power: 8, dir: [0.5, 0.42, 0.75], env: 0.55, glow: 0.3, fog: 0.0011, cloud: 0.5, exp: 1.1 },
  map: { top: C('#cfd3d2'), hor: C('#e6e2d9'), sun: C('#fff2df'), power: 3.3, dir: [-0.6, 0.72, 0.4], env: 0.95, glow: 0, fog: 0.0013, cloud: 0, exp: 1.12 },
  night: { top: C('#0c0d12'), hor: C('#35302d'), sun: C('#9fb0cf'), power: 0.9, dir: [-0.5, 0.7, 0.5], env: 0.22, glow: 1.9, fog: 0.0028, cloud: 0, exp: 1.1 },
}
const shot = (p, t, fov, light, ex = 0) => {
  const d = new THREE.Vector3(...t).sub(new THREE.Vector3(...p)).normalize()
  return { p: new THREE.Vector3(...p), yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), fov, light: LIGHT[light], ex }
}
export const SHOTS = {
  hero: shot([-24, 15, 92], [-24, 21, 0], 32, 'studio'),
  heroEnd: shot([-14, 15, 104], [-9, 27, 0], 32, 'studio'),
  front: shot([0, 13, 118], [0, 30, 0], 33, 'studio'),
  rake: shot([-2, 12, 27], [-34, 17, 5], 40, 'gold'),
  rakeEnd: shot([-24, 24, 24], [-46, 27, 6], 40, 'gold'),
  approach: shot([-14.5, 19.2, 27], [-14.5, 18.4, 0], 46, 'gold'),
  inside: shot([-17.2, 18.6, 0.6], [-8, 15.6, 60], 58, 'sunset'),
  insideEnd: shot([-15.8, 18.5, 3.6], [4, 15.4, 60], 58, 'sunset'),
  aerial: shot([-190, 190, 300], [-10, 40, 10], 38, 'map'),
  aerialEnd: shot([-60, 135, 225], [0, 42, -5], 38, 'map'),
  court: shot([-31, 3.4, -19.5], [6, 6.5, -31], 48, 'day'),
  courtEnd: shot([22, 2.6, -26.5], [-22, 9.5, -17], 48, 'day'),
  dining: shot([-9.0, 18.35, 7.0], [-17.5, 17.55, -0.8], 47, 'room'),
  diningEnd: shot([-12.4, 18.2, 6.6], [-16.4, 17.7, -1.6], 47, 'room'),
  exploded: shot([66, 34, 78], [0, 33, 0], 36, 'studio', 0),
  explodedEnd: shot([60, 46, 82], [-4, 42, 0], 40, 'studio', 1),
  night: shot([26, 5, 62], [2, 15, 0], 42, 'night'),
  nightEnd: shot([6, 7, 72], [0, 17, 0], 42, 'night'),
}
// Stills rendered from the model at start-up and used as the site's pictures.
const STILLS = {
  colonnade: [shot([-4, 2, 13.4], [-40, 3.6, 9.2], 46, 'gold'), 900, 1100],
  hearth: [shot([-13.6, 18.2, 6.2], [-18.6, 18, -2], 44, 'room'), 900, 1100],
  pool: [shot([-20, 2, -17.5], [4, 5.5, -34], 50, 'day'), 1200, 860],
  crown: [shot([-6, 47, 30], [12, 43, -2], 34, 'gold'), 900, 1100],
  evening: [shot([-20, 3, 40], [2, 13, 0], 46, 'night'), 1200, 860],
  table: [shot([-10.6, 18.0, 6.2], [-13.1, 17.75, 3.2], 40, 'room'), 900, 1100],
}

export function webglAvailable() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

export class World {
  constructor(canvas) {
    this.canvas = canvas
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false
    this.maxRatio = Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 1.75); this.ratio = this.maxRatio
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.12, 2200); this.camera.rotation.order = 'YXZ'
    this.keys = []; this.pos = 0; this.mode = 'home'; this.visible = true; this.pointer = { x: 0, y: 0, sx: 0, sy: 0 }
    this.state = { light: this.blankLight(), ex: 0 }
    this.time = 0; this.sunKey = ''
  }
  blankLight() { return { top: C('#000'), hor: C('#000'), sun: C('#000'), power: 1, dir: new THREE.Vector3(), env: 1, glow: 0, fog: 0, cloud: 0, exp: 1 } }

  /** Build in steps so the loader can show real progress. */
  async build(onProgress) {
    const step = async p => { onProgress(p); await new Promise(r => setTimeout(r, 16)) }
    await step(0.06)
    const T = makeTextures(); this.T = T
    await step(0.24)
    this.makeSky()
    const S = o => new THREE.MeshStandardMaterial(o)
    const M = this.M = {
      stone: S({ map: T.stone, roughness: 0.86 }), stoneDim: S({ map: T.stone, color: '#a39b8d', roughness: 0.95 }),
      timber: S({ color: '#6b4f3a', roughness: 0.55 }),
      glass: S({ map: T.rooms, emissiveMap: T.roomsLit, emissive: '#ffffff', roughness: 0.1, metalness: 0.55 }),
      paving: S({ map: T.paving, roughness: 0.7 }), lawn: S({ color: '#4d5636', roughness: 1 }), bark: S({ color: '#4c4036', roughness: 1 }),
      leaf: S({ map: T.leaves, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 }),
      water: S({ color: '#1c2422', roughness: 0.06, metalness: 0.7 }),
      oak: S({ map: T.oak, roughness: 0.5 }), walnut: S({ map: T.walnut, roughness: 0.5 }), table: S({ map: T.walnut, color: '#a29488', roughness: 0.34 }),
      plaster: S({ color: '#d8ccba', roughness: 0.95 }), dark: S({ map: T.dark, roughness: 0.32 }), black: S({ color: '#171412', roughness: 0.5 }),
      ember: S({ color: '#000', emissive: '#ff7a2a', emissiveIntensity: 3 }), lamp: S({ color: '#000', emissive: '#ffd9a8', emissiveIntensity: 4 }),
      leather: S({ color: '#7b5a43', roughness: 0.5 }), ceramic: S({ color: '#221f1d', roughness: 0.38 }), stem: S({ color: '#4b4a28' }), blossom: S({ color: '#e0ad35', roughness: 0.7 }),
      linen: S({ color: '#cfc3b0', roughness: 1 }), rug: S({ color: '#a89a86', roughness: 1 }), curtain: S({ color: '#e6dccb', roughness: 1, side: THREE.DoubleSide }), tint: S({ color: '#fff', roughness: 0.8 }),
      street: S({ color: '#8f8c86', roughness: 0.95 }), pavement: S({ color: '#c9c4b9', roughness: 0.95 }), parkLawn: S({ color: '#7d855c', roughness: 1 }),
      cityWall: S({ map: T.facade, emissiveMap: T.facadeLit, emissive: '#fff', vertexColors: true, roughness: 0.9 }), cityRoof: S({ vertexColors: true, roughness: 0.9 }),
      river: S({ color: '#5d7480', roughness: 0.14, metalness: 0.45 }), riverBank: S({ color: '#b5afa3', roughness: 0.9 }), landmark: S({ map: T.stone, color: '#f3ead9', roughness: 0.85 }), copper: S({ color: '#6d8a7d', roughness: 0.6, metalness: 0.2 }),
      unit: new THREE.BoxGeometry(1, 1, 1), leg: new THREE.CylinderGeometry(0.014, 0.01, 0.44, 8),
    }
    await step(0.34)
    this.estate = buildEstate(M, T); this.scene.add(this.estate.root)
    await step(0.58)
    this.scene.add(buildCity(M))
    await step(0.74)

    const sun = this.sun = new THREE.DirectionalLight('#fff', 1)
    const size = innerWidth < 800 ? 2048 : 4096
    sun.shadow.mapSize.set(size, size); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0002
    Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 85, bottom: -85, near: 10, far: 520 })
    sun.target.position.set(0, 10, 0); this.scene.add(sun, sun.target)
    this.scene.fog = new THREE.FogExp2('#fff', 0.001)

    // one neutral environment, lit like a pale evening sky
    this.applyLight(LIGHT.gold, LIGHT.gold, 0)
    const envScene = new THREE.Scene(); envScene.add(this.sky.clone())
    const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6b645a' })); floor.position.y = -6; envScene.add(floor)
    const pm = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pm.fromScene(envScene, 0.02, 1, 2000).texture
    for (const k of ['oak', 'walnut', 'table', 'plaster', 'dark', 'black', 'leather', 'ceramic', 'blossom', 'linen', 'rug', 'curtain', 'tint']) { M[k].envMap = this.scene.environment; M[k].envMapIntensity = 0.42 }

    // residence highlight
    this.halo = new THREE.Mesh(box(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffb667', transparent: true, opacity: 0.42, depthWrite: false })); this.halo.visible = false; this.scene.add(this.halo)

    this.controls = new OrbitControls(this.camera, this.canvas)
    Object.assign(this.controls, { enabled: false, enableDamping: true, dampingFactor: 0.06, minDistance: 70, maxDistance: 460, maxPolarAngle: 1.38, zoomSpeed: 0.7, autoRotateSpeed: 0.35 })
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; this.fly = null })
    await step(0.84)
    this.stills = {}
    let i = 0
    for (const k in STILLS) { this.stills[k] = this.still(...STILLS[k]); await step(0.84 + (++i) * 0.026) }
    this.resize()
    onProgress(1)
  }

  makeSky() {
    this.skyU = { top: { value: C('#000') }, hor: { value: C('#000') }, sun: { value: C('#000') }, dir: { value: new THREE.Vector3(0, 1, 0) }, cloud: { value: 0 }, exposureFix: { value: 1 } }
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,dir;uniform float cloud;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}
        void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.72));
        float s=max(dot(v,normalize(dir)),0.);
        float k=smoothstep(.42,.85,fbm(v.xz/(y+.16)*vec2(.55,1.5)))*smoothstep(.02,.16,y)*cloud;
        c=mix(c,mix(hor,sun,.35)*1.06,k*.6);c+=sun*(pow(s,10.)*.13+pow(s,220.)*.6)*step(.01,cloud);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`,
    }))
    this.sky.frustumCulled = false; this.scene.add(this.sky)
  }

  applyLight(a, b, t) {
    const L = this.state.light, mix = (x, y) => x + (y - x) * t
    for (const k of ['top', 'hor', 'sun']) L[k].lerpColors(a[k], b[k], t)
    for (const k of ['power', 'env', 'glow', 'fog', 'cloud', 'exp']) L[k] = mix(a[k], b[k])
    L.dir.set(...a.dir).lerp(new THREE.Vector3(...b.dir), t).normalize()
    const u = this.skyU
    u.top.value.copy(L.top); u.hor.value.copy(L.hor); u.sun.value.copy(L.sun); u.dir.value.copy(L.dir); u.cloud.value = L.cloud
    if (!this.sun) return
    this.sun.color.copy(L.sun); this.sun.intensity = L.power
    this.sun.position.copy(L.dir).multiplyScalar(240).add(this.sun.target.position)
    this.scene.fog.color.copy(L.hor); this.scene.fog.density = L.fog
    this.scene.environmentIntensity = L.env; this.renderer.toneMappingExposure = L.exp
    this.M.glass.emissiveIntensity = L.glow; this.M.cityWall.emissiveIntensity = L.glow * 0.6
    const key = L.dir.toArray().map(v => v.toFixed(2)).join() + this.state.ex.toFixed(2)
    if (key !== this.sunKey) { this.sunKey = key; this.renderer.shadowMap.needsUpdate = true }
  }

  explode(v) {
    if (v === this.state.ex) return
    this.state.ex = v
    this.estate.houses[2].userData.levels.forEach((l, i) => { l.position.y = l.userData.home + v * i * 2.5 })
  }

  still(s, w, h) {
    const r = this.renderer
    r.setPixelRatio(1); r.setSize(w, h, false)
    this.camera.aspect = w / h; this.applyShot(s, s, 0, false)
    this.camera.fov = s.fov; this.camera.updateProjectionMatrix()
    this.poolMode(s.p); r.render(this.scene, this.camera)
    return this.canvas.toDataURL('image/jpeg', 0.86)
  }

  applyShot(a, b, t, drift = true) {
    const cam = this.camera
    cam.position.lerpVectors(a.p, b.p, t)
    let dy = b.yaw - a.yaw; dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2
    const px = drift ? this.pointer.sx : 0, py = drift ? this.pointer.sy : 0
    cam.rotation.set(a.pitch + (b.pitch - a.pitch) * t - py * 0.012, a.yaw + dy * t - px * 0.022, 0)
    this.setFov(a.fov + (b.fov - a.fov) * t)
    this.explode(a.ex + (b.ex - a.ex) * t)
    this.applyLight(a.light, b.light, t)
  }
  setFov(f) {
    const as = this.camera.aspect
    if (as < 1.25) f = Math.atan(Math.tan(f * Math.PI / 360) * Math.min(1.65, Math.pow(1.25 / as, 0.75))) * 360 / Math.PI
    if (Math.abs(f - this.camera.fov) > 0.001) { this.camera.fov = f; this.camera.updateProjectionMatrix() }
  }
  poolMode(p) {
    const near = p.z < -9 && p.z > -42 && p.y < 16
    this.estate.pool.visible = near; this.estate.still.visible = !near
  }

  resize() {
    const w = innerWidth, h = innerHeight
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true
  }
  /** keys: [{ y, shot }], sorted by scroll position */
  setKeys(keys) { this.keys = keys }

  frame(dt, scrollY, calm) {
    this.time += dt
    const P = this.pointer, e = 1 - Math.exp(-dt * 4)
    P.sx += ((calm ? 0 : P.x) - P.sx) * e; P.sy += ((calm ? 0 : P.y) - P.sy) * e
    if (Math.abs(scrollY - this.pos) > innerHeight * 2.5) this.pos = scrollY // long jumps cut instead of flying
    this.pos += (scrollY - this.pos) * (calm ? 1 : 1 - Math.exp(-dt * 7))
    if (this.mode === 'map') this.mapFrame(dt)
    else {
      if (!this.visible || !this.keys.length) return false
      const K = this.keys; let i = 0
      while (i < K.length - 2 && K[i + 1].y <= this.pos) i++
      const a = K[i], b = K[i + 1] || a
      let t = b.y > a.y ? Math.min(1, Math.max(0, (this.pos - a.y) / (b.y - a.y))) : 0
      t = t * t * (3 - 2 * t) * 0.6 + t * 0.4
      this.applyShot(a.shot, b.shot, t)
    }
    this.poolMode(this.camera.position)
    this.estate.pool.material.uniforms.time.value = calm ? 0 : this.time
    this.sky.position.copy(this.camera.position)
    this.renderer.render(this.scene, this.camera)
    this.govern(dt)
    return true
  }
  // Lower the resolution when the machine cannot keep up.
  govern(dt) {
    if (document.hidden) return
    this.avg = (this.avg ?? 0.016) * 0.95 + Math.min(dt, 0.1) * 0.05
    this.held = (this.held || 0) + dt
    if (this.held > 1.5 && this.avg > 0.034 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.82); this.held = 0; this.avg = 0.016; this.resize() }
  }

  enterMap(focus) {
    this.mode = 'map'; this.controls.enabled = true; this.explode(0); this.evening = false; this.mapMix = 0
    this.halo.visible = false
    this.camera.position.set(-190, 230, 330); this.controls.target.set(0, 0, 0)
    this.controls.minDistance = 70
    if (focus) { if (focus.house === 4) this.camera.position.set(-150, 190, -330); this.focusHome(focus) }
    else { this.flyTo([-190, 185, 300], [0, 10, 10]); this.controls.autoRotate = true }
  }
  leaveMap() { this.mode = 'home'; this.controls.enabled = false; this.controls.autoRotate = false; this.fly = null; this.halo.visible = false }
  flyTo(p, t, secs = 2.2) { this.fly = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), k: 0, secs } }
  focusPlace(pl) {
    const t = new THREE.Vector3(pl.x, pl.h * 0.4, pl.z), d = t.clone().setY(0).normalize().multiplyScalar(pl.id === 'garden' ? 120 : -30)
    this.controls.autoRotate = false
    this.flyTo([pl.x + d.x - 40, Math.max(75, pl.h * 1.1), pl.z + d.z + 125], t.toArray())
  }
  focusHome(r) {
    const h = HOUSES[r.house], y = floorY(r.floor - 1), hh = r.floor === 1 ? GROUND_H : FLOOR_H
    this.halo.scale.set(h.w + 2.2, hh, h.d + 2.2); this.halo.position.set(h.x, y + hh / 2, h.z); this.halo.visible = true
    this.controls.minDistance = 40; this.controls.autoRotate = false
    this.flyTo([h.x - 34, Math.max(48, y + 22), h.z + (r.house === 4 ? -82 : 82)], [h.x, y, h.z])
  }
  mapFrame(dt) {
    this.mapMix += ((this.evening ? 1 : 0) - this.mapMix) * (1 - Math.exp(-dt * 2.4))
    this.applyLight(LIGHT.map, LIGHT.night, this.mapMix); this.setFov(38)
    if (this.fly) {
      const f = this.fly; f.k = Math.min(1, f.k + dt / f.secs); const t = f.k < 0.5 ? 4 * f.k ** 3 : 1 - (-2 * f.k + 2) ** 3 / 2
      this.camera.position.lerpVectors(f.p0, f.p1, t); this.camera.position.y += Math.sin(t * Math.PI) * Math.min(90, f.p0.distanceTo(f.p1) * 0.3); this.controls.target.lerpVectors(f.t0, f.t1, t)
      if (f.k === 1) this.fly = null
    }
    const c = this.controls.target; c.x = Math.min(330, Math.max(-330, c.x)); c.z = Math.min(330, Math.max(-330, c.z)); c.y = Math.min(60, Math.max(0, c.y))
    this.controls.update(dt)
  }
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera)
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }
  }
}
export { PLACES }
