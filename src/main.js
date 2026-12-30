import { World, SHOTS, PLACES, webglAvailable } from './world/world.js'
import { PROJECT, LISTINGS, LEVELS } from './data.js'

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const away = m => m < 60 ? 'at the gate' : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`

/* ---------- static decoration ---------- */
$$('.spread').forEach(h => {
  const t = h.textContent.trim(); h.setAttribute('aria-label', t)
  h.innerHTML = [...t].map((c, i) => `<span aria-hidden="true" style="--k:${(0.5 + ((i * 7) % 5) * 0.35).toFixed(2)}">${c}</span>`).join('')
})
const branch = (() => {
  let s = ''
  for (let i = 0; i < 9; i++) {
    const t = i / 9, x = 60 + t * 640, y = 560 - t * 380 - Math.sin(t * 3) * 40, side = i % 2 ? 1 : -1, L = 200 - t * 70
    s += `<g transform="translate(${x} ${y}) rotate(${-30 + side * (58 - t * 16)})"><path d="M0 0C${L * 0.25} ${-L * 0.3} ${L * 0.7} ${-L * 0.26} ${L} 0C${L * 0.7} ${L * 0.2} ${L * 0.25} ${L * 0.2} 0 0"/></g>`
  }
  return `<svg viewBox="0 0 900 640" aria-hidden="true"><defs><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="13"/></filter></defs><g filter="url(#b)" fill="#0b0a09"><path d="M0 610C200 520 420 400 760 140" stroke="#0b0a09" stroke-width="7" fill="none"/>${s}</g></svg>`
})()
$$('.leaf').forEach(l => { l.innerHTML = branch })
$('#walks').innerHTML = '<h3>Distance from the building</h3>' + PLACES.filter(p => p.m > 60).slice(0, 6).map(p => `<a href="#/map/${p.id}">${p.name}<span><b>${away(p.m).split(' ')[0]}</b><small>${away(p.m).split(' ')[1]}</small></span></a>`).join('')
$('#rera').textContent = PROJECT.rera
$('#addr').innerHTML = `${PROJECT.full}<br>${PROJECT.address}<br>Plus code ${PROJECT.plusCode}`
$$('[data-map]').forEach(a => { a.href = PROJECT.map })
$('#listings').innerHTML = LISTINGS.map(l => `<article><div><h3>${l.title}</h3><p class="price">${l.price}</p><p>${l.note}</p><a class="btn" href="${l.url}" target="_blank" rel="noopener">View on 99acres</a><p class="fine">Source: ${l.source}. Availability and price may have changed.</p></div><dl>${l.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></article>`).join('')
const digits = PROJECT.phone.replace(/\D/g, '')
$('#visit-acts').innerHTML = `<a class="btn solidbtn" href="${PROJECT.map}" target="_blank" rel="noopener">Directions in Google Maps</a>` + (digits ? `<a class="btn" href="tel:+${digits}">Call</a><a class="btn" href="https://wa.me/${digits}" target="_blank" rel="noopener">WhatsApp</a>` : '')

/* ---------- brochure finish / May 2026 structure ---------- */
function setStage(s) {
  world?.setStage(s)
  $$('[data-stage]').forEach(b => b.setAttribute('aria-pressed', b.dataset.stage === s))
  $('#stage').setAttribute('aria-pressed', s === 'site')
}
$$('[data-stage]').forEach(b => { b.onclick = () => setStage(b.dataset.stage) })

document.addEventListener('click', e => {
  const g = e.target.closest('[data-goto]')
  if (g) {
    e.preventDefault(); closeMenu()
    if (view !== 'home') { pendingGoto = g.dataset.goto; location.hash = '#/' } else goTo(g.dataset.goto)
  } else if (e.target.closest('#menu a')) closeMenu()
})

/* ---------- menu ---------- */
const menu = $('#menu'), burger = $('#burger')
function closeMenu() { menu.classList.remove('open'); menu.inert = true; burger.setAttribute('aria-expanded', false); burger.setAttribute('aria-label', 'Open menu'); document.body.classList.remove('locked'); tone() }
burger.onclick = () => {
  if (menu.classList.contains('open')) return closeMenu()
  menu.classList.add('open'); menu.inert = false; burger.setAttribute('aria-expanded', true); burger.setAttribute('aria-label', 'Close menu'); document.body.classList.add('locked'); $('#top').dataset.tone = 'dark'
}
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { closeMenu(); burger.focus() } })

/* ---------- 3D map ---------- */
let kind = 'all', picked = null
const PINS = [{ id: 'us', name: PROJECT.name, x: 0, z: 0, h: 23, us: true }, ...PLACES]
const KINDS = [['all', 'All'], ['learn', 'Schools'], ['travel', 'Travel'], ['floors', 'Floors']]
$('#pins').innerHTML = PINS.map(p => `<button data-pin="${p.id}" class="${p.us ? 'us' : ''}"><span>${p.name}</span></button>`).join('')
$('#kinds').innerHTML = KINDS.map(([k, n]) => `<button data-kind="${k}">${n}</button>`).join('')
function drawPlaces() {
  $$('#kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind))
  $('#mapview').classList.toggle('floors', kind === 'floors')
  $('#place-list').innerHTML = kind === 'floors'
    ? LEVELS.map(l => `<button data-floor="${l.f}" class="${picked === 'f' + l.f ? 'on' : ''}"><span>${l.name}</span></button>`).join('')
    : PLACES.filter(p => kind === 'all' || p.kind === kind).map(p => `<button data-pin="${p.id}" class="${picked === p.id ? 'on' : ''}"><span>${p.name}</span><span>${away(p.m)}</span></button>`).join('')
  $$('#pins button').forEach(b => b.classList.toggle('on', b.dataset.pin === picked))
}
function mapCard(html) { $('#map-card').hidden = !html; if (html) $('#map-card').innerHTML = `<button class="x" id="map-x" aria-label="Close">×</button>${html}` }
function pick(id) {
  if (id === 'us') { picked = null; mapCard(''); drawPlaces(); world.home(); return }
  const p = PLACES.find(q => q.id === id); if (!p) return
  picked = id; world.focusPlace(p); mapCard(`<h2>${p.name}</h2><p>${p.text}</p>${p.m > 60 ? `<p>${away(p.m)} in a straight line</p>` : ''}`); drawPlaces()
}
function pickFloor(f) {
  const l = LEVELS.find(q => q.f === f); if (!l) return
  kind = 'floors'; picked = 'f' + f; world.focusFloor(f); mapCard(`<h2>${l.name}</h2><p>${l.text}</p>`); drawPlaces()
}
$('#mapview').onclick = e => {
  const p = e.target.closest('[data-pin]'), k = e.target.closest('[data-kind]'), f = e.target.closest('[data-floor]')
  if (p) pick(p.dataset.pin)
  if (f) pickFloor(+f.dataset.floor)
  if (k) { const v = k.dataset.kind; if (v === 'floors') pickFloor(3); else { if (kind === 'floors') { picked = null; mapCard(''); world.home() } kind = v; drawPlaces() } }
  if (e.target.closest('#map-x')) { picked = null; mapCard(''); world.halo.visible = false; drawPlaces() }
}
$('#recentre').onclick = () => { if (kind === 'floors') kind = 'all'; pick('us') }
$('#evening').onclick = e => { world.evening = !world.evening; e.target.setAttribute('aria-pressed', world.evening) }
$('#stage').onclick = () => setStage(world.stage === 'site' ? 'design' : 'site')
function movePins() {
  $$('#pins button').forEach((b, i) => {
    const p = PINS[i], s = world.project(p.x, p.h + 6, p.z), show = s.on && (p.us ? kind !== 'floors' : kind === 'all' || p.kind === kind)
    b.style.visibility = show ? '' : 'hidden'; if (show) b.style.transform = `translate(${s.x}px,${s.y - 14}px)`
  })
}

/* ---------- routing ---------- */
let view = 'home', homeScroll = 0, pendingGoto = null, world = null
function goTo(id) {
  const el = document.getElementById(id); if (!el) return
  const y = el.offsetTop + (id === 'visit' ? el.offsetHeight - innerHeight : id === 'building' ? innerHeight * 0.1 : 0)
  scrollTo({ top: y, behavior: calmQuery.matches || Math.abs(y - scrollY) > innerHeight * 8 ? 'auto' : 'smooth' })
}
function route() {
  const [, name = '', arg] = location.hash.split('/')
  const next = (name === 'map' || name === 'floors') && world ? 'map' : 'home'
  if (view === 'home' && next !== 'home') homeScroll = scrollY
  const changed = next !== view, prev = view; view = next
  document.body.dataset.view = next
  $('#home').hidden = next !== 'home'; $('#mapview').hidden = next !== 'map'
  document.title = next === 'home' ? 'Vijaya Enclave, Muzaffarpur' : name === 'floors' ? 'Floors, Vijaya Enclave' : '3D area map, Vijaya Enclave'
  if (world) {
    if (next === 'map') {
      const floors = name === 'floors'
      $('#evening').setAttribute('aria-pressed', false); $('#map-title').textContent = floors ? 'Explore the floors' : '3D area map'
      picked = null; mapCard(''); kind = floors ? 'floors' : 'all'
      world.enterMap(floors ? 3 : undefined); if (calmQuery.matches) world.controls.autoRotate = false
      if (floors) pickFloor(arg === undefined ? 3 : +arg); else if (arg) pick(arg)
      drawPlaces()
    } else if (prev === 'map') world.leaveMap()
  }
  if (changed) {
    if (next === 'home') { measure(); scrollTo(0, homeScroll); if (world) world.pos = homeScroll }
  }
  if (pendingGoto && next === 'home') { goTo(pendingGoto); pendingGoto = null }
  tone()
}
addEventListener('hashchange', route)

/* ---------- scroll choreography ---------- */
let sections = [], solids = []
function measure() {
  if (view !== 'home') return
  const vh = innerHeight; sections = $$('#home > section').map(el => ({ el, top: el.offsetTop, h: el.offsetHeight, tone: el.dataset.tone, shots: el.dataset.shots?.split(',').map(s => { const [n, f] = s.split('@'); return { shot: SHOTS[n], f: +f } }) }))
  const keys = []; solids = []
  sections.forEach((s, i) => {
    if (s.shots) s.shots.forEach(k => keys.push({ y: s.top + k.f * Math.max(1, s.h - vh), shot: k.shot }))
    else {
      const last = solids[solids.length - 1]
      if (last && Math.abs(last.b - s.top) < 2) last.b = s.top + s.h; else solids.push({ a: s.top, b: s.top + s.h })
      const nextFilm = sections[i + 1]?.shots
      if (keys.length && sections[i - 1]?.shots) keys.push({ y: s.top, shot: keys[keys.length - 1].shot })
      if (nextFilm) keys.push({ y: Math.max(s.top + 1, s.top + s.h - vh), shot: nextFilm[0].shot })
    }
  })
  world?.setKeys(keys)
}
function tone() {
  if (menu.classList.contains('open')) return
  const top = $('#top')
  top.classList.toggle('athero', view === 'home' && scrollY < innerHeight * 0.75)
  if (view !== 'home') { top.dataset.tone = view === 'map' && !world?.evening ? 'light' : 'dark'; return }
  const s = sections.find(s => scrollY + 30 >= s.top && scrollY + 30 < s.top + s.h); if (s) top.dataset.tone = s.tone
}
const veil = $('.veil'), hero = $('.hero'), titles = $$('.spread')
function heroFrame() {
  const W = innerWidth, H = innerHeight, p = clamp(scrollY / (H * 1.05)), e = p * p * (3 - 2 * p), wide = W > 820
  if (scrollY > hero.offsetHeight) return
  const pw = wide ? W * 0.6667 : W, aw = Math.min(pw * 0.34, 330), ah = aw * 1.24, cy = H * 0.43
  const mixv = (a, b) => a + (b - a) * e
  const l = mixv(pw / 2 - aw / 2, -2), r = mixv(pw / 2 + aw / 2, pw + 2), t = mixv(cy - ah / 2, -2), b = mixv(cy + ah / 2, H + 2)
  veil.style.clipPath = `path(evenodd,"M0 0H${pw}V${H}H0ZM${l} ${t}H${r}V${b}H${l}Z")`
  veil.style.visibility = p >= 1 ? 'hidden' : ''
  veil.style.setProperty('--vw', pw + 'px'); veil.style.setProperty('--vwpx', pw + 'px'); veil.style.setProperty('--ay', (cy - ah / 2 - e * H * 0.45) + 'px'); veil.style.setProperty('--ab', (cy + ah / 2 + e * H * 0.5) + 'px')
  $('.pin .round').style.opacity = 1 - p * 2; $('.pin .round').style.pointerEvents = p > 0.3 ? 'none' : ''
}
function titleFrame() {
  const H = innerHeight, calm = calmQuery.matches
  for (const t of titles) { const r = t.getBoundingClientRect(); if (r.bottom > -H * 0.5 && r.top < H * 1.6) t.style.setProperty('--p', calm ? 1 : clamp((H * 1.05 - r.top) / (H * 0.5)).toFixed(3)) }
}
function onScroll() { if (view === 'home') { heroFrame(); titleFrame() } tone() }
addEventListener('scroll', onScroll, { passive: true })
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { measure(); world?.resize(); onScroll() }, 80) })
addEventListener('pointermove', e => { if (world && e.pointerType === 'mouse') { world.pointer.x = e.clientX / innerWidth * 2 - 1; world.pointer.y = e.clientY / innerHeight * 2 - 1 } }, { passive: true })

/* ---------- start ---------- */
measure(); heroFrame()
async function start() {
  if (!webglAvailable()) throw new Error('WebGL 2 is not available')
  const w = new World($('#gl'))
  await w.build(p => { $('#pct').textContent = Math.round(p * 100) + '%'; $('#loader').style.setProperty('--p', p) })
  world = w
  $$('[data-still]').forEach(i => { i.src = w.stills[i.dataset.still] })
  w.pos = scrollY
}
start().catch(err => {
  console.error(err); document.body.classList.add('nogl')
  $$('figure').forEach(f => { f.hidden = true }); $$('a[href^="#/map"],a[href^="#/floors"]').forEach(a => { a.hidden = true })
}).finally(async () => {
  await document.fonts.ready
  document.body.classList.remove('loading'); route(); measure(); onScroll()
  new ResizeObserver(() => measure()).observe($('#home'))
  if (!world) return
  let last = performance.now()
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now
    const covered = view === 'home' && solids.some(s => scrollY >= s.a && scrollY + innerHeight <= s.b)
    world.visible = !covered
    if (covered && view === 'home') world.pos = scrollY
    world.frame(dt, scrollY, calmQuery.matches)
    if (view === 'map') movePins()
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
  if (import.meta.env.DEV) window.__world = world
})
