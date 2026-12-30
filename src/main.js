import { World, SHOTS, PLACES, webglAvailable } from './world/world.js'
import { RESIDENCES, FEATURES, FINISHES, BRAND, money, planSVG } from './data.js'

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20C5 15 3 12 3 8.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 1.6C21 12 19 15 12 20Z"/></svg>'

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
$('#cars').innerHTML = [0, 2, 3, 6].map(i => `<g transform="translate(${i * 75 + 17} 14)"><rect width="41" height="92" rx="13"/><path d="M5 30C14 24 27 24 36 30L33 40H8ZM8 70H33L35 79C27 83 14 83 6 79Z"/></g>`).join('')
$('#walks').innerHTML = '<h3>On foot from the front door</h3>' + [...PLACES].sort((a, b) => a.min - b.min).slice(0, 6).map(p => `<a href="#/map/${p.id}">${p.name}<span><b>${p.min}</b><small>min</small></span></a>`).join('')
$('#foot-contact').textContent = `${BRAND.phone}   ${BRAND.email}`

const TYPES = [['Two bedrooms', 2, { beds: 2 }], ['Three bedrooms', 3, { beds: 3 }], ['Four bedrooms', 4, { beds: 4 }], ['With a terrace', 3, { feat: 'Terrace' }], ['With a fireplace', 4, { feat: 'Fireplace' }], ['Penthouses on two levels', 5, { feat: 'Penthouse' }]]
const matches = (r, q) => q.beds ? r.beds === q.beds : r.features.includes(q.feat)
$('#types').innerHTML = TYPES.map(([n, , q], i) => { const a = RESIDENCES.filter(r => matches(r, q)); return `<a href="#/residences" data-type="${i}">${n}<span>${a.length} homes from ${money(Math.min(...a.map(r => r.price)))}</span></a>` }).join('')
const typePlan = i => { $('#type-plan').innerHTML = planSVG({ beds: TYPES[i][1], id: i }, true) }
typePlan(0)
$$('#types a').forEach((a, i) => {
  a.onpointerenter = a.onfocus = () => typePlan(i)
  a.onclick = () => { resetFilter(); const q = TYPES[i][2]; if (q.beds) F.beds.add(q.beds); else F.feat.add(q.feat); drawFilter(); drawCards() }
})

$('#n-min').textContent = Math.floor(Math.min(...RESIDENCES.map(r => r.area)))
$('#n-max').textContent = Math.floor(Math.max(...RESIDENCES.map(r => r.area)))

/* ---------- favourites ---------- */
const store = { get() { try { return JSON.parse(localStorage.getItem('peristyle-favourites')) || [] } catch { return [] } }, set(v) { try { localStorage.setItem('peristyle-favourites', JSON.stringify(v)) } catch { /* private mode: keep in memory */ } } }
const favs = new Set(store.get().filter(id => RESIDENCES.some(r => r.id === id)))
const heart = id => `<button class="heart" data-fav="${id}" aria-pressed="${favs.has(id)}" aria-label="Favourite residence ${id}">${HEART}</button>`
function syncFavs() {
  $('#fav-n').textContent = favs.size || ''
  $$('[data-fav]').forEach(b => b.setAttribute('aria-pressed', favs.has(b.dataset.fav)))
}
function drawFavs() {
  const list = RESIDENCES.filter(r => favs.has(r.id))
  $('#favs').innerHTML = `<button class="x" data-close aria-label="Close">×</button><h2>Favourites</h2>` + (list.length
    ? list.map(r => `<div class="fav-row">${planSVG(r)}<a href="#/residences/${r.id}">${r.beds} bedrooms, ${r.area} m²<small>House ${r.house}, floor ${r.floor}. ${money(r.price)}</small></a>${heart(r.id)}</div>`).join('')
    : '<p>Nothing saved yet. Tap the heart on a residence to keep it here.</p><div class="acts"><a class="btn" href="#/residences">Browse residences</a></div>')
}
$('#fav-btn').onclick = () => { drawFavs(); $('#favs').showModal() }
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]')
  if (f) { const id = f.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); store.set([...favs]); syncFavs(); if (f.closest('#favs')) drawFavs() }
  if (e.target.closest('[data-close]') || e.target.matches('dialog')) e.target.closest('dialog')?.close()
  if (e.target.closest('dialog a')) e.target.closest('dialog').close()
  const g = e.target.closest('[data-goto]')
  if (g) {
    e.preventDefault(); closeMenu(); $$('dialog[open]').forEach(d => d.close())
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

/* ---------- catalogue ---------- */
const MAXA = Math.ceil(Math.max(...RESIDENCES.map(r => r.area))), MINA = Math.floor(Math.min(...RESIDENCES.map(r => r.area)))
const MAXP = Math.ceil(Math.max(...RESIDENCES.map(r => r.price)) / 1e5) / 10, MINP = Math.ceil(Math.min(...RESIDENCES.map(r => r.price)) / 1e5) / 10
const F = { house: new Set(), beds: new Set(), fin: new Set(), feat: new Set(), area: MAXA, price: MAXP, sort: 'price', n: 9 }
function resetFilter() { for (const k of ['house', 'beds', 'fin', 'feat']) F[k].clear(); F.area = MAXA; F.price = MAXP; F.n = 9 }
const press = (set, v, label) => `<button type="button" data-set="${set}" data-v="${v}" aria-pressed="${F[set].has(v)}">${label}</button>`
Object.assign($('#f-area'), { min: MINA, max: MAXA, step: 1 }); Object.assign($('#f-price'), { min: MINP, max: MAXP, step: 0.1 })
$('#siteplan').innerHTML = (() => {
  const P = [[1, 14, 118, 96, 36], [2, 128, 112, 40, 40], [3, 190, 116, 56, 42], [4, 62, 22, 112, 34]]
  return `<svg viewBox="0 0 270 190" role="group" aria-label="Choose a house"><path class="ln" d="M4 14H262V176H4ZM50 82H190V94H50Z"/>${P.map(([n, x, y, w, h]) => `<g tabindex="0" role="button" data-set="house" data-v="${n}" aria-pressed="false" aria-label="House ${n}"><path d="M${x} ${y}h${w}v${h}h${-w}ZM${x} ${y}l6 -9h${w}l-6 9M${x + w} ${y + h}l6 -9v${-h}"/><text x="${x + w / 2}" y="${y + h / 2 + 7}">${n}</text></g>`).join('')}</svg>`
})()
function drawFilter() {
  $('#beds').innerHTML = [2, 3, 4, 5].map(b => press('beds', b, b === 5 ? '5' : b)).join('')
  $('#fin').innerHTML = FINISHES.map(f => press('fin', f, f)).join(''); $('#feat').innerHTML = FEATURES.map(f => press('feat', f, f)).join('')
  $$('#siteplan g').forEach(g => g.setAttribute('aria-pressed', F.house.has(+g.dataset.v)))
  $('#f-area').value = F.area; $('#f-price').value = F.price; $('#o-area').textContent = F.area; $('#o-price').textContent = BRAND.currency + (+F.price).toFixed(1)
}
const card = r => `<article class="unit"><h2><a href="#/residences/${r.id}">${r.beds} bed, ${r.area} <small>m²</small></a></h2>${heart(r.id)}
  <div class="row"><span>House ${r.house}<br>Floor ${r.floor} of ${r.floors}</span><b>${money(r.price)}</b></div><p>${[r.finish, ...r.features].join(', ')}</p>${planSVG(r)}</article>`
function drawCards() {
  const list = RESIDENCES.filter(r => (!F.house.size || F.house.has(r.house)) && (!F.beds.size || F.beds.has(r.beds)) && (!F.fin.size || F.fin.has(r.finish)) && [...F.feat].every(f => r.features.includes(f)) && r.area <= F.area && r.price <= F.price * 1e6)
  const k = F.sort.replace('-', ''), d = F.sort[0] === '-' ? -1 : 1
  list.sort((a, b) => (a[k] - b[k]) * d || a.price - b.price)
  $('#count').textContent = `${list.length} ${list.length === 1 ? 'residence' : 'residences'}`
  $('#cards').innerHTML = list.slice(0, F.n).map(card).join('') || '<p class="none">No residence fits all of that. Widen the price or area, or reset the filter.</p>'
  $('#more').hidden = list.length <= F.n
}
const toggle = b => { const s = F[b.dataset.set], v = isNaN(b.dataset.v) ? b.dataset.v : +b.dataset.v; s.has(v) ? s.delete(v) : s.add(v); F.n = 9
  const again = b.tagName === 'BUTTON' && `[data-set="${b.dataset.set}"][data-v="${b.dataset.v}"]`; drawFilter(); drawCards(); if (again) $(again)?.focus({ preventScroll: true }) }
$('#filter').onclick = e => { const b = e.target.closest('[data-set]'); if (b) toggle(b) }
$('#siteplan').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(e.target) } }
$('#filter').onsubmit = e => e.preventDefault()
$('#filter').onreset = e => { e.preventDefault(); resetFilter(); drawFilter(); drawCards() }
$('#f-area').oninput = e => { F.area = +e.target.value; F.n = 9; drawFilter(); drawCards() }
$('#f-price').oninput = e => { F.price = +e.target.value; F.n = 9; drawFilter(); drawCards() }
$('#sort').onchange = e => { F.sort = e.target.value; drawCards() }
$('#more').onclick = () => { F.n += 9; drawCards() }
function openDetail(r) {
  const rows = [['Price', money(r.price)], ['Per m²', money(Math.round(r.price / r.area))], ['House', r.house], ['Floor', `${r.floor} of ${r.floors}`], ['Ceilings', `${r.ceiling} m`], ['Finish', r.finish], ['Features', r.features.join(', ') || 'None'], ['Number', r.id]]
  $('#detail').innerHTML = `<button class="x" data-close aria-label="Close">×</button><h2>${r.beds} bedrooms, ${r.area} m²</h2>${planSVG(r, true)}<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    <div class="acts"><a class="btn solidbtn" href="#/map/home-${r.id}">See it in the building</a><a class="btn" href="#/" data-goto="contact" data-about="${r.id}">Enquire</a>${heart(r.id).replace('class="heart"', 'class="heart" style="position:static"')}</div>`
  if (!$('#detail').open) $('#detail').showModal()
}
$('#detail').addEventListener('click', e => { const a = e.target.closest('[data-about]'); if (a) $('#f-msg').value = `I would like to see residence ${a.dataset.about}` })
$('#detail').addEventListener('close', () => { if (/^#\/residences\/\d/.test(location.hash)) history.replaceState(null, '', '#/residences') })

/* ---------- enquiry form (front end only) ---------- */
$('#form').onsubmit = e => {
  e.preventDefault()
  const bad = [$('#f-name'), $('#f-contact')].filter(i => { const b = !i.value.trim(); i.setAttribute('aria-invalid', b); return b })
  if (bad.length) { $('#form-note').textContent = 'Please add your name and a way to reach you.'; bad[0].focus(); return }
  $('#form-note').textContent = 'This is a preview without a server, so your enquiry was not sent. The form is ready to connect.'
}

/* ---------- 3D map ---------- */
let kind = 'all', picked = null
const PINS = [{ id: 'us', name: BRAND.name, x: 10, z: -2, h: 54, us: true }, ...PLACES]
$('#pins').innerHTML = PINS.map(p => `<button data-pin="${p.id}" class="${p.us ? 'us' : ''}"><span>${p.name}</span></button>`).join('')
$('#kinds').innerHTML = [['all', 'All'], ['culture', 'Culture'], ['nature', 'Green'], ['city', 'City']].map(([k, n]) => `<button data-kind="${k}" aria-pressed="${k === 'all'}">${n}</button>`).join('')
function drawPlaces() { $('#place-list').innerHTML = PLACES.filter(p => kind === 'all' || p.kind === kind).map(p => `<button data-pin="${p.id}" class="${picked === p.id ? 'on' : ''}"><span>${p.name}</span><span>${p.min} min</span></button>`).join(''); $$('#pins button').forEach(b => b.classList.toggle('on', b.dataset.pin === picked)) }
function mapCard(html) { $('#map-card').hidden = !html; if (html) $('#map-card').innerHTML = `<button class="x" id="map-x" aria-label="Close">×</button>${html}` }
function pick(id) {
  if (id === 'us') { picked = null; mapCard(''); drawPlaces(); world.halo.visible = false; world.flyTo([-190, 185, 300], [0, 10, 10]); return }
  const p = PLACES.find(q => q.id === id); if (!p) return
  picked = id; world.halo.visible = false; world.focusPlace(p); mapCard(`<h2>${p.name}</h2><p>${p.text}</p><p>${p.min} ${p.min === 1 ? 'minute' : 'minutes'} on foot</p>`); drawPlaces()
}
$('#mapview').onclick = e => {
  const p = e.target.closest('[data-pin]'), k = e.target.closest('[data-kind]')
  if (p) pick(p.dataset.pin)
  if (k) { kind = k.dataset.kind; $$('#kinds button').forEach(b => b.setAttribute('aria-pressed', b === k)); drawPlaces() }
  if (e.target.closest('#map-x')) { picked = null; mapCard(''); world.halo.visible = false; drawPlaces() }
}
$('#recentre').onclick = () => pick('us')
$('#evening').onclick = e => { world.evening = !world.evening; e.target.setAttribute('aria-pressed', world.evening) }
function movePins() {
  $$('#pins button').forEach((b, i) => {
    const p = PINS[i], s = world.project(p.x, p.h + 6, p.z), show = s.on && (p.us || kind === 'all' || p.kind === kind)
    b.style.visibility = show ? '' : 'hidden'; if (show) b.style.transform = `translate(${s.x}px,${s.y - 14}px)`
  })
}

/* ---------- routing ---------- */
let view = 'home', homeScroll = 0, pendingGoto = null, world = null
function goTo(id) {
  if (id === 'top0') return scrollTo({ top: 0, behavior: calmQuery.matches ? 'auto' : 'smooth' })
  const el = document.getElementById(id); if (!el) return
  const y = el.offsetTop + (id === 'contact' ? el.offsetHeight - innerHeight : id === 'facade' ? innerHeight * 0.1 : 0)
  scrollTo({ top: y, behavior: calmQuery.matches || Math.abs(y - scrollY) > innerHeight * 8 ? 'auto' : 'smooth' })
}
function route() {
  const [, name = '', arg] = location.hash.split('/')
  const next = name === 'residences' ? 'catalogue' : name === 'map' && world ? 'map' : 'home'
  if (view === 'home' && next !== 'home') homeScroll = scrollY
  const changed = next !== view, prev = view; view = next
  document.body.dataset.view = next
  $('#home').hidden = next !== 'home'; $('#catalogue').hidden = next !== 'catalogue'; $('#mapview').hidden = next !== 'map'
  document.title = { home: 'Peristyle residences', catalogue: 'Select a residence, Peristyle', map: '3D area map, Peristyle' }[next]
  if (world) {
    if (next === 'map') {
      const home = arg?.startsWith('home-') && RESIDENCES.find(r => r.id === arg.slice(5))
      $('#evening').setAttribute('aria-pressed', false); picked = null; mapCard('')
      world.enterMap(home); if (calmQuery.matches) world.controls.autoRotate = false
      if (home) mapCard(`<h2>House ${home.house}, floor ${home.floor}</h2><p>${home.beds} bedrooms, ${home.area} m². The lit band marks the floor.</p><a class="btn" href="#/residences/${home.id}">Back to the plan</a>`)
      else if (arg) pick(arg)
      drawPlaces()
    } else if (prev === 'map') world.leaveMap()
  }
  if (changed) {
    if (next === 'home') { measure(); scrollTo(0, homeScroll); if (world) world.pos = homeScroll } else if (next === 'catalogue') scrollTo(0, 0)
  }
  if (pendingGoto && next === 'home') { goTo(pendingGoto); pendingGoto = null }
  if (next === 'catalogue' && arg) { const r = RESIDENCES.find(q => q.id === arg); if (r) openDetail(r) }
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
drawFilter(); drawCards(); syncFavs(); measure(); heroFrame()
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
  $$('figure').forEach(f => { f.hidden = true }); $$('a[href^="#/map"]').forEach(a => { a.hidden = true })
}).finally(async () => {
  await document.fonts.ready
  document.body.classList.remove('loading'); route(); measure(); onScroll()
  new ResizeObserver(() => measure()).observe($('#home'))
  if (!world) return
  let last = performance.now()
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now
    const covered = view === 'catalogue' || (view === 'home' && solids.some(s => scrollY >= s.a && scrollY + innerHeight <= s.b))
    world.visible = !covered
    if (covered && view === 'home') world.pos = scrollY
    world.frame(dt, scrollY, calmQuery.matches)
    if (view === 'map') movePins()
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
  if (import.meta.env.DEV) window.__world = world
})
