// Sample content. Replace this file (or load it from an API) when real data exists.
import { rng } from './world/kit.js'

export const BRAND = { name: 'Peristyle', currency: '$', phone: '+1 (555) 010-0142', email: 'hello@peristyle.example' }

const HOUSE_FLOORS = { 1: 8, 2: 11, 3: 8, 4: 7 }
const AREA = { 2: 92, 3: 146, 4: 204, 5: 318 }
export const FEATURES = ['Terrace', 'Fireplace', 'Corner', 'Two levels', 'Penthouse']
export const FINISHES = ['Shell and core', 'Fully finished']

export const RESIDENCES = (() => {
  const r = rng(2024), out = []
  for (const house of [1, 2, 3, 4]) for (let floor = 2; floor <= HOUSE_FLOORS[house]; floor++) {
    if (r() < 0.2) continue
    const top = floor === HOUSE_FLOORS[house]
    const beds = top ? 5 : 2 + ((r() * 3) | 0)
    const area = Math.round((AREA[beds] * (0.93 + r() * 0.2) + (top ? r() * 80 : 0)) * 10) / 10
    const finish = FINISHES[r() < 0.45 ? 0 : 1]
    const features = [r() < 0.5 && 'Terrace', (top || r() < 0.3) && 'Fireplace', r() < 0.4 && 'Corner', top && 'Two levels', top && 'Penthouse'].filter(Boolean)
    const rate = 11800 + floor * 420 + (finish === FINISHES[1] ? 1500 : 0) + (top ? 3200 : 0) + house * 130
    out.push({ id: `${house}${String(floor).padStart(2, '0')}`, house, floor, floors: HOUSE_FLOORS[house], beds, area, finish, features, price: Math.round(area * rate / 1000) * 1000, ceiling: top ? 4.6 : 3.3 })
  }
  return out
})()

export const money = v => BRAND.currency + v.toLocaleString('en-US')

/** Schematic plan drawn as SVG: living side, bedrooms on the facade, services along the core. */
export function planSVG({ beds, id }, labels = false) {
  const flip = +id % 2 === 0, W = 62 + beds * 17, H = 62, L = 36
  const walls = [], doors = [], items = [], text = []
  const wall = (a, b, c, d) => walls.push(`M${a} ${b}L${c} ${d}`)
  const gap = (x, y, len, v) => doors.push(v ? `M${x} ${y}v${len}` : `M${x} ${y}h${len}`)
  const name = (x, y, t) => text.push([x, y, t])
  wall(L, 0, L, 28); wall(L, 28, W, 28); wall(L, 36, W, 36); wall(L, 36, L, H); wall(0, 40, 11, 40)
  name(L / 2, 24, 'Living'); name(L / 2, 57.5, 'Kitchen')
  items.push('<rect x="5" y="6" width="5" height="15" rx="1"/><rect x="13" y="10" width="7" height="7" rx="3.5"/><rect x="13" y="29" width="16" height="6"/>')
  for (let i = 0; i < 4; i++) items.push(`<circle cx="${15 + i * 4}" cy="27.4" r="1"/><circle cx="${15 + i * 4}" cy="36.6" r="1"/>`)
  items.push('<rect x="1.5" y="42" width="3.6" height="18"/><rect x="11" y="46" width="14" height="4"/>')
  const bw = (W - L) / beds
  for (let i = 0; i < beds; i++) {
    const x = L + i * bw
    if (i) wall(x, 0, x, 28)
    gap(x + bw / 2 - 2.5, 28, 5)
    items.push(`<rect x="${x + bw / 2 - 5}" y="4" width="10" height="12"/><path d="M${x + bw / 2 - 5} 8h10M${x + 2} 25h${bw - 4}"/>`)
    name(x + bw / 2, 22.4, i ? 'Bedroom' : 'Main bed')
  }
  const n = beds + 1, sw = (W - L) / n, names = ['Hall', 'Bath', 'Dressing', 'Bath', 'Laundry', 'Bath']
  for (let i = 0; i < n; i++) {
    const x = L + i * sw
    if (i) wall(x, 36, x, H)
    gap(x + sw / 2 - 2, 36, 4)
    if (names[i] === 'Bath') items.push(`<rect x="${x + 2}" y="55" width="${sw - 4}" height="5" rx="2.4"/><circle cx="${x + 4}" cy="42" r="1.5"/>`)
    name(x + sw / 2, 50, names[i])
  }
  gap(L, 29.5, 5, true); gap(L + sw / 2 - 2.5, H, 5)
  const dots = []
  for (let x = 0, i = 0; x <= W; x += [3.2, 6.4][i++ % 2]) dots.push(`<circle cx="${x}" cy="-4.5" r="1.15"/>`)
  for (let y = 2, i = 0; y <= H; y += [3.2, 6.4][i++ % 2]) dots.push(`<circle cx="-4.5" cy="${y}" r="1.15"/>`)
  const tx = flip ? ` transform="translate(${W} 0) scale(-1 1)"` : ''
  return `<svg viewBox="-8 -8 ${W + 16} ${H + 12}" role="img" aria-label="Schematic plan, ${beds} bedrooms">
    <g${tx}><g class="pl-item">${items.join('')}</g><path class="pl-wall" d="M0 0H${W}V${H}H0Z${walls.join('')}"/><path class="pl-win" d="M3 0H${W - 3}M0 3V${H - 3}"/><path class="pl-gap" d="${doors.join('')}"/><g class="pl-dot">${dots.join('')}</g></g>
    ${labels ? `<g class="pl-text">${text.map(([x, y, t]) => `<text x="${flip ? W - x : x}" y="${y}">${t}</text>`).join('')}</g>` : ''}</svg>`
}
