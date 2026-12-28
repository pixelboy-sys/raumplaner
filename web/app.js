// Raumplaner: Plan (Daten), 3D-Ansicht, Bedienung und Umwandlung des Raumscans.
// Alle Längen sind in Metern gespeichert, die Bedienung zeigt Zentimeter.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const RoomScan = registerPlugin('RoomScan')
const NATIV = Capacitor.isNativePlatform()
const $ = id => document.getElementById(id)
const id = () => Math.random().toString(36).slice(2, 9)
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
const cm = m => Math.round(m * 100)
const klemm = (v, a, b) => Math.max(a, Math.min(b, v))
const WAND = 0.08, FLACH = 0.08

// ---------- Vorlagen für Möbel: Name, Breite, Tiefe, Höhe, Farbe, Platz ----------
const T = {
  bett: ['Bett', 1.6, 2.05, 0.55, '#7d95a8', 'boden'], sofa: ['Sofa', 2.1, 0.9, 0.8, '#b0573c', 'boden'],
  sessel: ['Sessel', 0.8, 0.8, 0.85, '#c98a3b', 'boden'], stuhl: ['Stuhl', 0.45, 0.5, 0.88, '#a9794b', 'boden'],
  tisch: ['Tisch', 1.4, 0.8, 0.75, '#c39a6b', 'boden'], schreibtisch: ['Schreibtisch', 1.4, 0.7, 0.74, '#d8c3a0', 'boden'],
  schrank: ['Kleiderschrank', 1.5, 0.6, 2.0, '#e8e2d6', 'boden'], regal: ['Regal', 0.8, 0.3, 1.8, '#c39a6b', 'boden'],
  kommode: ['Kommode', 0.8, 0.45, 0.85, '#e8e2d6', 'boden'], nachttisch: ['Nachttisch', 0.45, 0.4, 0.5, '#c39a6b', 'boden'],
  hantelbank: ['Hantelbank', 0.6, 1.3, 0.5, '#3a3f45', 'boden'], kasten: ['Kiste / Sonstiges', 0.6, 0.4, 0.4, '#b9a27f', 'boden'],
  teppich: ['Teppich', 2.0, 1.4, 0.01, '#a34a4a', 'boden'], lampe: ['Stehlampe', 0.35, 0.35, 1.6, '#e9c46a', 'boden'],
  pflanze: ['Pflanze', 0.4, 0.4, 1.0, '#5c8a4a', 'boden'], kuehlschrank: ['Kühlschrank', 0.6, 0.65, 1.8, '#e4e8ea', 'boden'],
  herd: ['Herd', 0.6, 0.6, 0.85, '#d5dadd', 'boden'], waschmaschine: ['Waschmaschine', 0.6, 0.6, 0.85, '#f1f3f4', 'boden'],
  spuele: ['Spüle / Waschbecken', 0.6, 0.5, 0.85, '#eef1f2', 'boden'], toilette: ['Toilette', 0.38, 0.65, 0.8, '#f4f6f6', 'boden'],
  wanne: ['Badewanne', 1.7, 0.75, 0.58, '#f4f6f6', 'boden'],
  wandregal: ['Wandregal', 0.8, 0.25, 0.04, '#c39a6b', 'wand'], haengeschrank: ['Hängeschrank', 0.8, 0.35, 0.6, '#e8e2d6', 'wand'],
  bild: ['Bild', 0.7, 0.03, 0.5, '#4a6fa5', 'wand'], spiegel: ['Spiegel', 0.5, 0.03, 1.2, '#cfe3ea', 'wand'],
  fernseherwand: ['Fernseher an der Wand', 1.23, 0.06, 0.71, '#1f2326', 'wand'],
  fernseher: ['Fernseher', 1.23, 0.25, 0.76, '#1f2326', 'oben'], monitor: ['Monitor', 0.61, 0.2, 0.48, '#1f2326', 'oben'],
}
const PLATZ = { boden: 'Boden', wand: 'Wand', oben: 'Auf Möbel' }
const FARBEN = ['#f1f3f4', '#e8e2d6', '#c39a6b', '#7a5236', '#3a3f45', '#7d95a8', '#4a6fa5', '#5c8a4a', '#e9c46a', '#b0573c', '#a34a4a', '#9a7fb0']
const BODEN = ['#d9b98c', '#b88a5a', '#8a6242', '#cfd3d2', '#9aa3a3', '#c9c2b4']
const OEFFNUNG = { tuer: ['Tür', 0.86, 2.0, 0], fenster: ['Fenster', 1.2, 1.3, 0.85], durchgang: ['Durchgang', 1.0, 2.1, 0] }

// ---------- Plan ----------
const moebel = (typ, extra = {}) => { const [name, w, d, h, farbe, platz] = T[typ]; return { id: id(), typ, name, w, d, h, farbe, platz, ...extra } }
const leererPlan = () => ({ v: 1, raeume: [], moebel: [], varianten: [{ id: id(), name: 'Jetzt', steht: {} }], akt: 0 })

function beispielPlan() {
  const p = leererPlan(), jetzt = p.varianten[0].steht
  p.beispiel = true
  const o = (art, wand, bei, w = OEFFNUNG[art][1]) => ({ id: id(), art, wand, bei, w, h: OEFFNUNG[art][2], y: OEFFNUNG[art][3] })
  p.raeume = [
    { id: id(), name: 'Wohnzimmer', h: 2.55, boden: BODEN[0], ecken: [[0, 0], [5.2, 0], [5.2, 3.4], [3.9, 4.4], [0, 4]], luecken: [o('fenster', 0, 2.2, 1.6), o('tuer', 3, 2.7)] },
    { id: id(), name: 'Schlafzimmer', h: 2.55, boden: BODEN[1], ecken: [[5.4, 0], [9.2, 0], [8.9, 3.4], [5.4, 3.4]], luecken: [o('fenster', 0, 1.9, 1.4), o('tuer', 2, 2.6)] },
    { id: id(), name: 'Flur', h: 2.55, boden: BODEN[3], ecken: [[0, 4.2], [3.95, 4.6], [5.3, 3.6], [8.9, 3.6], [8.9, 5], [0, 5.7]], luecken: [o('tuer', 0, 1.25), o('tuer', 2, 1), o('tuer', 3, 0.7)] },
  ]
  const s = (typ, x, z, grad, y = 0) => { const m = moebel(typ); p.moebel.push(m); jetzt[m.id] = { x, z, r: grad * Math.PI / 180, y } }
  s('sofa', 0.45, 2, 90); s('teppich', 1.9, 2, 90); s('tisch', 1.85, 2, 90); s('kommode', 4.975, 1.6, -90); s('pflanze', 4.9, 0.32, 0)
  s('regal', 0.5, 0.15, 0); s('bild', 0.015, 2, 90, 1.35); s('bett', 7.3, 1.03, 0); s('nachttisch', 6.2, 0.2, 0); s('schrank', 5.7, 1.75, 90)
  s('monitor', 4.95, 1.6, -90, 0.85); s('wandregal', 8.55, 0.125, 0, 1.5); s('regal', 0.15, 4.9, 90)
  p.moebel.push(moebel('schreibtisch'), moebel('stuhl'))
  return p
}

let plan, wahl = null, wandModus = null, waendeHoch = true
const zurueck = [], vor = []
let stand = ''
const steht = () => plan.varianten[plan.akt].steht
const finde = mid => plan.moebel.find(m => m.id === mid)
const raumVon = rid => plan.raeume.find(r => r.id === rid)

async function speichern() {
  try {
    if (NATIV) await Filesystem.writeFile({ path: 'plan.json', data: stand, directory: Directory.Data, encoding: Encoding.UTF8 })
    else localStorage.setItem('raumplaner', stand)
  } catch (e) { if (NATIV) melde('Speichern hat nicht geklappt: ' + e.message) }
}
async function laden() {
  let text = null
  try { text = NATIV ? (await Filesystem.readFile({ path: 'plan.json', directory: Directory.Data, encoding: Encoding.UTF8 })).data : localStorage.getItem('raumplaner') } catch { /* erster Start: noch kein Plan gespeichert */ }
  return text ? pruefe(JSON.parse(text)) : beispielPlan()
}
function pruefe(p) {
  if (p?.v !== 1 || !Array.isArray(p.raeume) || !Array.isArray(p.moebel) || !p.varianten?.length) throw new Error('Das ist kein Raumplaner-Plan.')
  return p
}
// Nach jeder Änderung aufrufen: merkt sich den alten Stand für „Rückgängig“, speichert und zeichnet neu.
function geaendert(neuBauen = true) {
  const neu = JSON.stringify(plan)
  if (neu !== stand) { zurueck.push(stand); if (zurueck.length > 80) zurueck.shift(); vor.length = 0; stand = neu; speichern() }
  if (neuBauen) baue()
  knoepfe()
}
function springe(von, nach) {
  if (!von.length) return
  nach.push(stand); stand = von.pop(); plan = JSON.parse(stand); speichern()
  if (wahl && !(wahl.art === 'moebel' ? finde(wahl.id) : raumVon(wahl.id))) { wahl = null; zeigeTafel(null) }
  if (wandModus && !raumVon(wandModus.raum)) wandModusAus()
  baue(); knoepfe(); if (tafel) zeigeTafel(tafel)
}
function setzePlan(p) { plan = p; wahl = null; wandModusAus(); zeigeTafel(null); geaendert(); kameraAufAlles() }

// ---------- Geometrie (Grundriss in x und z) ----------
const flaeche = e => e.reduce((s, [x, z], i) => { const [a, b] = e[(i + 1) % e.length]; return s + x * b - a * z }, 0) / 2
const kanten = raum => raum.ecken.map(([x, z], i) => {
  const [a, b] = raum.ecken[(i + 1) % raum.ecken.length], l = Math.hypot(a - x, b - z) || 1e-6, dx = (a - x) / l, dz = (b - z) / l
  return { i, raum, x, z, l, dx, dz, nx: -dz, nz: dx }
})
function drin(ecken, x, z) {
  let innen = false
  for (let i = 0, j = ecken.length - 1; i < ecken.length; j = i++) {
    const [xi, zi] = ecken[i], [xj, zj] = ecken[j]
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) innen = !innen
  }
  return innen
}
const raumBei = (x, z) => plan.raeume.find(r => drin(r.ecken, x, z))
const mitte = raum => { // Punkt im Raum, der am weitesten von den Wänden weg ist
  const xs = raum.ecken.map(e => e[0]), zs = raum.ecken.map(e => e[1]), k = kanten(raum); let best = [xs[0], zs[0]], weit = -1
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 16, z = Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * j / 16
    if (!drin(raum.ecken, x, z)) continue
    const d = Math.min(...k.map(w => { const t = klemm((x - w.x) * w.dx + (z - w.z) * w.dz, 0, w.l); return Math.hypot(x - w.x - t * w.dx, z - w.z - t * w.dz) }))
    if (d > weit) { weit = d; best = [x, z] }
  }
  return best
}
const achsen = r => ({ xx: Math.cos(r), xz: -Math.sin(r), zx: Math.sin(r), zz: Math.cos(r) })
const reich = (m, r, nx, nz) => { const a = achsen(r); return Math.abs(a.xx * nx + a.xz * nz) * m.w / 2 + Math.abs(a.zx * nx + a.zz * nz) * m.d / 2 }
const umriss = (m, s) => { const a = achsen(s.r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [s.x + a.xx * u * m.w / 2 + a.zx * v * m.d / 2, s.z + a.xz * u * m.w / 2 + a.zz * v * m.d / 2]) }
// Wie tief stecken zwei Möbel ineinander? Liefert Tiefe und Richtung zum Herausschieben, sonst null.
function ueberlappt(m1, s1, m2, s2) {
  const a = achsen(s1.r), b = achsen(s2.r); let tief = Infinity, rx, rz
  for (const [nx, nz] of [[a.xx, a.xz], [a.zx, a.zz], [b.xx, b.xz], [b.zx, b.zz]]) {
    const ab = (s1.x - s2.x) * nx + (s1.z - s2.z) * nz, t = reich(m1, s1.r, nx, nz) + reich(m2, s2.r, nx, nz) - Math.abs(ab)
    if (t <= 0) return null
    if (t < tief) { tief = t; rx = ab < 0 ? -nx : nx; rz = ab < 0 ? -nz : nz }
  }
  return { tief, rx, rz }
}
const hoehenTreffen = (m1, s1, m2, s2) => Math.min(s1.y + m1.h, s2.y + m2.h) - Math.max(s1.y, s2.y) > 0.015

function warnungen(m, s) {
  const w = [], raum = raumBei(s.x, s.z)
  if (!raum) return ['Steht außerhalb der Räume']
  const rand = umriss({ w: m.w - 0.04, d: Math.max(0.01, m.d - 0.04) }, s)
  if (!rand.every((p, i) => { const q = rand[(i + 1) % 4]; return drin(raum.ecken, ...p) && drin(raum.ecken, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2) })) w.push('Ragt in die Wand')
  if (s.y + m.h > raum.h + 0.005) w.push('Ist höher als der Raum')
  for (const n of plan.moebel) { const t = steht()[n.id]; if (n !== m && t && hoehenTreffen(m, s, n, t) && (ueberlappt(m, s, n, t)?.tief ?? 0) > 0.01) w.push('Überschneidet sich mit ' + n.name) }
  if (s.y < 1.9 && m.h > 0.03) for (const k of kanten(raum)) for (const o of raum.luecken) if (o.wand === k.i && o.art !== 'fenster') {
    const t = Math.min(o.w, 0.8), zone = { w: o.w - 0.04, d: t }, ort = { x: k.x + k.dx * o.bei + k.nx * t / 2, z: k.z + k.dz * o.bei + k.nz * t / 2, r: Math.atan2(k.nx, k.nz) }
    if ((ueberlappt(m, s, zone, ort)?.tief ?? 0) > 0.02) w.push(o.art === 'tuer' ? 'Steht vor einer Tür' : 'Steht im Durchgang')
  }
  return [...new Set(w)]
}

// Schiebt ein Möbel bündig an nahe Wände und Nachbarn. Beim Anlegen dreht es sich parallel zur Wand.
function einrasten(m, s, ohne = []) {
  const raum = raumBei(s.x, s.z)
  if (!raum) return
  const nah = grenze => kanten(raum).map(k => {
    const t = (s.x - k.x) * k.dx + (s.z - k.z) * k.dz, ab = (s.x - k.x) * k.nx + (s.z - k.z) * k.nz, laengs = reich(m, s.r, k.dx, k.dz) - 0.02
    return { k, ab, luft: ab - reich(m, s.r, k.nx, k.nz), dran: ab > 0 && t > -laengs && t < k.l + laengs }
  }).filter(n => n.dran && n.luft < grenze).sort((a, b) => a.luft - b.luft)
  const erste = nah(0.15)[0]
  if (erste) { const w = Math.atan2(erste.k.nx, erste.k.nz); s.r = w + Math.round((s.r - w) / (Math.PI / 2)) * Math.PI / 2 }
  const anWaende = () => { for (let i = 0; i < 2; i++) for (const { k } of nah(0.1)) { const luft = (s.x - k.x) * k.nx + (s.z - k.z) * k.nz - reich(m, s.r, k.nx, k.nz); if (luft < 0.1) { s.x -= luft * k.nx; s.z -= luft * k.nz } } }
  anWaende()
  for (const n of plan.moebel) { const t = steht()[n.id]; if (n === m || !t || ohne.includes(n.id) || !hoehenTreffen(m, s, n, t)) continue; const u = ueberlappt(m, s, n, t); if (u && u.tief < 0.12) { s.x += u.rx * u.tief; s.z += u.rz * u.tief } }
  anWaende()
}
const ablageHoehe = (m, s) => Math.max(0, ...plan.moebel.filter(n => n !== m && n.platz === 'boden' && steht()[n.id] && n.h > 0.03 && drin(umriss(n, steht()[n.id]), s.x, s.z)).map(n => n.h))
function anWand(m, s, k, t, y) {
  t = klemm(t, Math.min(m.w, k.l) / 2, k.l - Math.min(m.w, k.l) / 2)
  Object.assign(s, { x: k.x + k.dx * t + k.nx * m.d / 2, z: k.z + k.dz * t + k.nz * m.d / 2, r: Math.atan2(k.nx, k.nz), y: klemm(y, 0, Math.max(0, k.raum.h - m.h)) })
}
const naechsteWand = (x, z, waende) => waende.map(k => { const t = klemm((x - k.x) * k.dx + (z - k.z) * k.dz, 0, k.l); return { k, t, ab: Math.hypot(x - k.x - k.dx * t, z - k.z - k.dz * t) } }).sort((a, b) => a.ab - b.ab)[0]

function hinstellen(m, raum) {
  raum ??= raumVon(wahl?.art === 'raum' ? wahl.id : null) ?? raumBei(steuer.target.x, steuer.target.z) ?? plan.raeume[0]
  if (!raum) return melde('Leg zuerst einen Raum an.')
  const [mx, mz] = mitte(raum), s = { x: mx, z: mz, r: 0, y: 0 }
  if (m.platz === 'wand') { const k = kanten(raum).sort((a, b) => b.l - a.l)[0]; anWand(m, s, k, k.l / 2, 1.3) } else {
    suche: for (let ring = 0; ring < 14; ring++) for (let i = 0; i < Math.max(1, ring * 8); i++) {
      const w = i / Math.max(1, ring * 8) * 2 * Math.PI, p = { x: mx + Math.cos(w) * ring * 0.25, z: mz + Math.sin(w) * ring * 0.25, r: 0, y: 0 }
      if (!warnungen(m, p).length) { Object.assign(s, p); break suche }
    }
    if (m.platz === 'oben') s.y = ablageHoehe(m, s)
  }
  steht()[m.id] = s; wahl = { art: 'moebel', id: m.id }; geaendert(); zeigeTafel('moebelstueck'); groesse(); kameraAufRaum(raum)
}

// ---------- 3D-Ansicht ----------
const maler = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true })
maler.shadowMap.enabled = true
maler.shadowMap.type = THREE.PCFShadowMap
const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(38, 1, 0.1, 200), steuer = new OrbitControls(kamera, $('bild'))
steuer.maxPolarAngle = 1.4; steuer.minDistance = 1.5; steuer.maxDistance = 60; steuer.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
szene.add(new THREE.HemisphereLight('#ffffff', '#8fb0aa', 1.9))
const sonne = new THREE.DirectionalLight('#fff4e0', 2.1)
sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.02
szene.add(sonne, sonne.target)
const welt = new THREE.Group(), extra = new THREE.Group(), raster = new THREE.Group()
szene.add(raster, welt, extra)
const waende = [], koerper = new Map()
let boeden = [], marken = []
const stoffe = new Map()
const stoff = (farbe, o = {}) => { const k = farbe + JSON.stringify(o); if (!stoffe.has(k)) stoffe.set(k, new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.85, ...o })); return stoffe.get(k) }
const pappe = '#f4f1ea', dunkel = f => '#' + new THREE.Color(f).multiplyScalar(0.62).getHexString(), hell = f => '#' + new THREE.Color(f).lerp(new THREE.Color('#fff'), 0.5).getHexString()

function quader(g, w, h, d, x, y, z, m) { const k = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, 0.002), Math.max(h, 0.002), Math.max(d, 0.002)), m); k.position.set(x, y + h / 2, z); k.castShadow = k.receiveShadow = true; g.add(k); return k }
function rolle(g, r1, r2, h, x, y, z, m) { const k = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 24), m); k.position.set(x, y + h / 2, z); k.castShadow = k.receiveShadow = true; g.add(k); return k }

// Baut ein erkennbares Möbel in den echten Maßen. Rückseite liegt bei -z, Vorderseite bei +z.
function baueMoebel({ typ, w, d, h, farbe }) {
  const g = new THREE.Group(), f = stoff(farbe), t = stoff(dunkel(farbe)), l = stoff(hell(farbe)), metall = stoff('#5b6468', { roughness: 0.5 })
  const q = (...a) => quader(g, ...a), beine = (b, bis, m) => { for (const x of [-1, 1]) for (const z of [-1, 1]) q(b, bis, b, x * (w - b) / 2, 0, z * (d - b) / 2, m) }
  const fronten = (sp, ze, y0 = 0.05) => { for (let i = 0; i < sp; i++) for (let j = 0; j < ze; j++) { const bw = w / sp, bh = (h - y0 - 0.02) / ze; q(bw - 0.012, bh - 0.012, 0.012, -w / 2 + bw * (i + 0.5), y0 + bh * j + 0.006, d / 2 - 0.006, l); q(ze > 1 ? bw * 0.3 : 0.015, ze > 1 ? 0.015 : Math.min(0.2, bh * 0.4), 0.012, -w / 2 + bw * (i + 0.5) + (ze > 1 ? 0 : (i % 2 ? -1 : 1) * bw * 0.4), y0 + bh * (j + 0.5), d / 2 + 0.004, metall) } }
  switch (typ) {
    case 'bett': { const u = h * 0.45; q(w, u, d, 0, 0, 0, t); q(w - 0.06, h * 0.35, d - 0.1, 0, u, 0.02, stoff('#f7f5f0')); q(w - 0.03, h * 0.38, d * 0.62, 0, u, d * 0.17, f); q(w, h, 0.05, 0, 0, -d / 2 + 0.025, t); const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) q(w / n * 0.78, h * 0.18, d * 0.17, (i - (n - 1) / 2) * w / n, u + h * 0.35, -d / 2 + d * 0.14, stoff('#fff')); break }
    case 'sofa': case 'sessel': { const a = Math.min(0.2, w * 0.18), sitz = h * 0.5, n = typ === 'sofa' ? Math.max(2, Math.round((w - 2 * a) / 0.75)) : 1; q(w, sitz * 0.7, d, 0, 0.04, 0, t); q(w, h - 0.04, d * 0.25, 0, 0.04, -d * 0.375, f); for (const s of [-1, 1]) q(a, h * 0.7, d, s * (w - a) / 2, 0.04, 0, f); for (let i = 0; i < n; i++) { const b = (w - 2 * a) / n; q(b - 0.02, sitz * 0.35, d * 0.72, -w / 2 + a + b * (i + 0.5), sitz * 0.7 + 0.04, d * 0.13, l) } break }
    case 'stuhl': q(w, 0.04, d, 0, h * 0.5, 0, f); beine(0.035, h * 0.5, t); q(w, h * 0.32, 0.03, 0, h * 0.68, -d / 2 + 0.015, f); for (const s of [-1, 1]) q(0.035, h * 0.5, 0.03, s * (w / 2 - 0.018), h * 0.5, -d / 2 + 0.015, t); break
    case 'tisch': q(w, 0.04, d, 0, h - 0.04, 0, f); beine(0.06, h - 0.04, t); break
    case 'schreibtisch': q(w, 0.03, d, 0, h - 0.03, 0, f); beine(0.045, h - 0.03, metall); q(w - 0.1, 0.25, 0.02, 0, h - 0.32, -d / 2 + 0.05, l); break
    case 'schrank': q(w, h, d - 0.012, 0, 0, -0.006, f); fronten(Math.max(1, Math.round(w / 0.5)), 1); break
    case 'haengeschrank': q(w, h, d - 0.012, 0, 0, -0.006, f); fronten(Math.max(1, Math.round(w / 0.45)), 1, 0.01); break
    case 'kommode': q(w, h, d - 0.012, 0, 0, -0.006, f); fronten(w > 1 ? 2 : 1, Math.max(2, Math.round(h / 0.27))); break
    case 'nachttisch': q(w, h, d - 0.012, 0, 0, -0.006, f); fronten(1, 2); break
    case 'regal': { const b = 0.022, n = Math.max(1, Math.round(h / 0.36)); for (const s of [-1, 1]) q(b, h, d, s * (w - b) / 2, 0, 0, f); q(w - b, h, 0.008, 0, 0, -d / 2 + 0.004, t); for (let i = 0; i <= n; i++) q(w - 2 * b, b, d - 0.01, 0, (h - b) * i / n, 0.005, f); const bunt = ['#b0573c', '#4a6fa5', '#e9c46a', '#5c8a4a', '#f1f3f4']; for (let i = 0; i < n; i++) for (let j = 0, x = -w / 2 + 0.05 + (i % 2) * w * 0.3; j < 5 && x < w / 2 - 0.08; j++, x += 0.045) q(0.038, (h / n) * (0.55 + 0.07 * ((i + j) % 4)), d * 0.65, x, (h - b) * i / n + b, 0, stoff(bunt[(i + j) % 5])); break }
    case 'hantelbank': q(w * 0.5, 0.08, d, 0, h - 0.08, 0, f); q(0.06, 0.05, d * 0.85, 0, h * 0.35, 0, metall); for (const s of [-1, 1]) { q(w, 0.05, 0.06, 0, 0, s * d * 0.4, metall); q(0.06, h - 0.08, 0.06, 0, 0, s * d * 0.4, metall) } break
    case 'teppich': q(w, h, d, 0, 0, 0, f).castShadow = false; q(w - 0.2, 0.002, d - 0.2, 0, h, 0, l).castShadow = false; break
    case 'lampe': { const r = Math.min(w, d) / 2; rolle(g, r * 0.7, r * 0.7, 0.03, 0, 0, 0, metall); rolle(g, 0.012, 0.012, h - 0.25, 0, 0, 0, metall); rolle(g, r * 0.7, r, Math.min(0.3, h * 0.25), 0, h - Math.min(0.3, h * 0.25), 0, stoff(farbe, { emissive: farbe, emissiveIntensity: 0.35 })); break }
    case 'pflanze': { const r = Math.min(w, d) / 2, topf = h * 0.28; rolle(g, r * 0.65, r * 0.5, topf, 0, 0, 0, stoff('#b86a4a')); for (let i = 0; i < 9; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), i % 2 ? f : t), a = i * 2.4, e = i / 9; k.scale.set(r * 0.42, h * 0.13, r * 0.42); k.position.set(Math.cos(a) * r * 0.5 * (1 - e * 0.5), topf + h * 0.13 + e * h * 0.45, Math.sin(a) * r * 0.5 * (1 - e * 0.5)); k.castShadow = true; g.add(k) } break }
    case 'kuehlschrank': q(w, h, d - 0.012, 0, 0, -0.006, f); fronten(1, 1, h * 0.36); q(w - 0.012, h * 0.34, 0.012, 0, 0.01, d / 2 - 0.006, l); break
    case 'herd': q(w, h, d - 0.012, 0, 0, -0.006, f); q(w * 0.8, h * 0.4, 0.012, 0, h * 0.2, d / 2 - 0.006, stoff('#22282b', { roughness: 0.3 })); q(w * 0.94, 0.006, d * 0.88, 0, h - 0.004, 0, stoff('#22282b', { roughness: 0.3 })); for (const x of [-1, 1]) for (const z of [-1, 1]) rolle(g, w * 0.16, w * 0.16, 0.004, x * w * 0.22, h + 0.002, z * d * 0.21, metall); break
    case 'waschmaschine': { q(w, h, d - 0.02, 0, 0, -0.01, f); const k = rolle(g, w * 0.29, w * 0.29, 0.02, 0, 0, 0, stoff('#6d7a80', { roughness: 0.3 })); k.rotation.x = Math.PI / 2; k.position.set(0, h * 0.45, d / 2 - 0.01); q(w * 0.9, h * 0.1, 0.01, 0, h * 0.86, d / 2 - 0.015, metall); break }
    case 'spuele': q(w, h - 0.03, d - 0.02, 0, 0, -0.01, l); q(w, 0.03, d, 0, h - 0.03, 0, f); q(w * 0.7, 0.004, d * 0.6, 0, h, 0.03, metall); q(0.025, 0.18, 0.025, 0, h, -d * 0.38, metall); break
    case 'toilette': q(w, h - h * 0.45, d * 0.25, 0, h * 0.45, -d * 0.375, f); q(w * 0.7, h * 0.45, d * 0.7, 0, 0, -d * 0.1, f); { const k = rolle(g, 0.5, 0.42, h * 0.1, 0, h * 0.44, 0, l); k.scale.set(w, 1, d * 0.72); k.position.z = d * 0.14 } break
    case 'wanne': { const b = 0.06; q(w, h * 0.35, d, 0, 0, 0, f); for (const s of [-1, 1]) { q(w, h, b, 0, 0, s * (d - b) / 2, f); q(b, h, d, s * (w - b) / 2, 0, 0, f) } q(w - 2 * b, 0.01, d - 2 * b, 0, h * 0.6, 0, stoff('#9fd0dc')); break }
    case 'bild': q(w, h, d, 0, 0, 0, stoff('#2c2f31')); q(w - 0.06, h - 0.06, 0.004, 0, 0.03, d / 2, l); q((w - 0.06) * 0.6, (h - 0.06) * 0.45, 0.006, -(w - 0.06) * 0.2, 0.03, d / 2, f); break
    case 'spiegel': q(w, h, d, 0, 0, 0, metall); q(w - 0.04, h - 0.04, 0.004, 0, 0.02, d / 2, stoff(farbe, { roughness: 0.1 })); break
    case 'fernseherwand': q(w, h, d, 0, 0, 0, f); q(w - 0.03, h - 0.03, 0.004, 0, 0.015, d / 2, stoff('#30505c', { roughness: 0.25 })); break
    case 'fernseher': case 'monitor': { const fuss = h * 0.12; q(w * 0.35, 0.015, d, 0, 0, 0, f); q(0.05, fuss, 0.04, 0, 0, 0, f); q(w, h - fuss, 0.04, 0, fuss, 0, f); q(w - 0.03, h - fuss - 0.03, 0.004, 0, fuss + 0.015, 0.02, stoff('#30505c', { roughness: 0.25 })); break }
    default: q(w, h, d, 0, 0, 0, f)
  }
  return g
}

function baueRaum(raum) {
  const form = new THREE.Shape(raum.ecken.map(([x, z]) => new THREE.Vector2(x, -z)))
  const boden = new THREE.Mesh(new THREE.ShapeGeometry(form), stoff(raum.boden)); boden.rotation.x = -Math.PI / 2; boden.position.y = 0.004; boden.receiveShadow = true; boden.userData.raum = raum.id
  welt.add(boden); boeden.push(boden)
  const ks = kanten(raum), m = stoff(pappe)
  for (const k of ks) {
    const g = new THREE.Group(), hoch = new THREE.Group(), flach = new THREE.Group(); g.add(hoch, flach)
    g.position.set(k.x, 0, k.z); g.rotation.y = Math.atan2(k.nx, k.nz); welt.add(g)
    // Außenecken verlängern, damit die Wandstärke dort keine Lücke lässt
    const ueber = n => { const sin = k.dx * n.dz - k.dz * n.dx, cos = k.dx * n.dx + k.dz * n.dz; return sin > 0 ? Math.min(WAND * 1.5, WAND * sin / (1 + cos + 1e-6)) : 0 }
    const v = ks[(k.i + ks.length - 1) % ks.length], n = ks[(k.i + 1) % ks.length]
    const vorn = { dx: v.dx, dz: v.dz }, sinV = vorn.dx * k.dz - vorn.dz * k.dx, cosV = vorn.dx * k.dx + vorn.dz * k.dz
    const a0 = -(sinV > 0 ? Math.min(WAND * 1.5, WAND * sinV / (1 + cosV + 1e-6)) : 0), b0 = k.l + ueber(n)
    const stueck = (a, b, y0, y1, ziel = hoch) => { if (b - a > 0.001 && y1 - y0 > 0.001) quader(ziel, b - a, y1 - y0, WAND, (a + b) / 2, y0, -WAND / 2, m) }
    let x = a0, xf = a0
    for (const o of raum.luecken.filter(o => o.wand === k.i).sort((p, q) => p.bei - q.bei)) {
      const a = klemm(o.bei - o.w / 2, x, b0), b = klemm(o.bei + o.w / 2, a, b0), oben = Math.min(raum.h, o.y + o.h)
      stueck(x, a, 0, raum.h); stueck(a, b, 0, o.y); stueck(a, b, oben, raum.h); x = b
      if (o.y < FLACH) { stueck(xf, a, 0, FLACH, flach); xf = b }
      if (o.art === 'fenster') quader(hoch, b - a, oben - o.y, 0.015, (a + b) / 2, o.y, -WAND / 2, stoff('#a9dbe8', { transparent: true, opacity: 0.45, roughness: 0.1 })).castShadow = false
      if (o.art === 'tuer') { quader(hoch, b - a - 0.02, oben - o.y - 0.01, 0.03, (a + b) / 2, o.y, -WAND / 2, stoff('#dcc7a4')); quader(hoch, 0.1, 0.02, 0.07, b - 0.13, o.y + 1.02, -WAND / 2, stoff('#5b6468')); quader(flach, b - a, 0.006, WAND, (a + b) / 2, 0, -WAND / 2, stoff('#dcc7a4')) }
    }
    stueck(x, b0, 0, raum.h); stueck(xf, b0, 0, FLACH, flach)
    const ax = k.x + k.dx * k.l / 2 - k.nx * 0.5, az = k.z + k.dz * k.l / 2 - k.nz * 0.5
    waende.push({ k, hoch, flach, innen: plan.raeume.some(r => r !== raum && drin(r.ecken, ax, az)) }) // Innenwände würden den Raum dahinter verdecken
  }
}

function baue() {
  welt.traverse(o => o.geometry?.dispose()); welt.clear(); waende.length = 0; boeden = []; koerper.clear()
  plan.raeume.forEach(baueRaum)
  for (const m of plan.moebel) if (steht()[m.id]) { const g = baueMoebel(m); g.traverse(o => { o.userData.moebel = m.id }); welt.add(g); koerper.set(m.id, g); setzeKoerper(m) }
  // Schneidematte mit 1-Meter-Raster
  const [x0, z0, x1, z1] = grenzen(), r = 4, a = Math.floor(x0) - r, b = Math.ceil(x1) + r, c = Math.floor(z0) - r, e = Math.ceil(z1) + r, p = []
  for (let x = a; x <= b; x++) p.push(x, 0, c, x, 0, e)
  for (let z = c; z <= e; z++) p.push(a, 0, z, b, 0, z)
  raster.children.forEach(o => o.geometry.dispose()); raster.clear()
  const linien = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.16 })); linien.position.y = -0.01; raster.add(linien)
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, g = Math.hypot(x1 - x0, z1 - z0) / 2 + 1
  sonne.position.set(mx - g * 0.7, g * 1.9, mz + g * 0.9); sonne.target.position.set(mx, 0, mz)
  Object.assign(sonne.shadow.camera, { left: -g, right: g, top: g, bottom: -g, near: 0.1, far: g * 5 }); sonne.shadow.camera.updateProjectionMatrix()
  zeigeWahl()
}
function setzeKoerper(m) { const s = steht()[m.id], g = koerper.get(m.id); g.position.set(s.x, s.y + 0.006, s.z); g.rotation.y = s.r }
function grenzen() { const e = plan.raeume.flatMap(r => r.ecken); return e.length ? [Math.min(...e.map(p => p[0])), Math.min(...e.map(p => p[1])), Math.max(...e.map(p => p[0])), Math.max(...e.map(p => p[1]))] : [0, 0, 5, 4] }

// Rahmen, Abstände und Beschriftungen für den aktuellen Zustand
function zeigeWahl() {
  extra.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); extra.clear(); marken = []; $('marken').textContent = ''
  const marke = (el, x, y, z) => { $('marken').append(el); marken.push({ el, ort: new THREE.Vector3(x, y, z) }); return el }
  const schild = (art, text, x, y, z, tag = 'div') => { const el = document.createElement(tag); el.className = art; el.textContent = text; return marke(el, x, y, z) }
  const linie = (p, farbe, dicht = 1) => { const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: farbe, depthTest: false, transparent: true, opacity: dicht })); l.renderOrder = 9; extra.add(l) }
  if (wandModus) return zeigeWandModus(marke, schild)
  for (const raum of plan.raeume) { const [x, z] = mitte(raum); schild('raumname', raum.name, x, 0.02, z) }
  for (const m of plan.moebel) {
    const s = steht()[m.id]; if (!s) continue
    const an = wahl?.id === m.id, schlecht = warnungen(m, s).length
    if (!an && !schlecht) continue
    const u = umriss({ w: m.w + 0.02, d: m.d + 0.02 }, s), p = []
    for (let i = 0; i < 4; i++) { const a = u[i], b = u[(i + 1) % 4], y0 = s.y + 0.01, y1 = s.y + m.h + 0.01; p.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y1, b[1], a[0], y0, a[1], a[0], y1, a[1]) }
    linie(p, schlecht ? '#ff4433' : '#ffd21f')
    if (an) abstaende(m, s, schild, linie)
  }
  if (wahl?.art === 'raum') { const r = raumVon(wahl.id); linie(kanten(r).flatMap(k => [k.x, 0.03, k.z, k.x + k.dx * k.l, 0.03, k.z + k.dz * k.l]), '#ffd21f') }
  neuMalen()
}
function abstaende(m, s, schild, linie) {
  const raum = raumBei(s.x, s.z); if (!raum) return
  const a = achsen(s.r), y = m.platz === 'wand' ? s.y + m.h / 2 : s.y + Math.min(m.h, 0.4)
  const strecken = kanten(raum).map(k => [k.x, k.z, k.x + k.dx * k.l, k.z + k.dz * k.l])
  for (const n of plan.moebel) { const t = steht()[n.id]; if (n !== m && t && hoehenTreffen(m, s, n, t)) { const u = umriss(n, t); u.forEach((p, i) => strecken.push([...p, ...u[(i + 1) % 4]])) } }
  const richtungen = [[a.xx, a.xz, m.w / 2], [-a.xx, -a.xz, m.w / 2]]
  if (m.platz !== 'wand') richtungen.push([a.zx, a.zz, m.d / 2], [-a.zx, -a.zz, m.d / 2])
  for (const [dx, dz, halb] of richtungen) {
    const x = s.x + dx * halb, z = s.z + dz * halb; let nah = Infinity
    for (const [x1, z1, x2, z2] of strecken) { const ex = x2 - x1, ez = z2 - z1, n = dx * ez - dz * ex; if (Math.abs(n) < 1e-9) continue; const t = ((x1 - x) * ez - (z1 - z) * ex) / n, u = ((x1 - x) * dz - (z1 - z) * dx) / n; if (t > -0.001 && u >= -0.001 && u <= 1.001) nah = Math.min(nah, t) }
    if (nah < 0.015 || nah === Infinity) continue
    linie([x, y, z, x + dx * nah, y, z + dz * nah], '#ffd21f'); schild('mass', cm(nah) + ' cm', x + dx * nah / 2, y, z + dz * nah / 2)
  }
  if (m.platz === 'wand') { const vorn = (h0, h1) => { if (h1 - h0 > 0.015) { linie([s.x, h0, s.z, s.x, h1, s.z], '#ffd21f'); schild('mass', cm(h1 - h0) + ' cm', s.x, (h0 + h1) / 2, s.z) } }; vorn(0, s.y); vorn(s.y + m.h, raum.h) }
}

let malen = false
const neuMalen = () => { malen = true }
const punkt = new THREE.Vector3()
function schleife() {
  requestAnimationFrame(schleife)
  steuer.update()
  if (!malen) return
  malen = false
  const hoch = waendeHoch && !wandModus && steuer.getPolarAngle() > 0.2
  const s = wahl?.art === 'moebel' && steht()[wahl.id], imBlick = wahl?.art === 'raum' ? wahl.id : s && finde(wahl.id).platz === 'wand' ? raumBei(s.x, s.z)?.id : null
  for (const { k, hoch: h, flach, innen } of waende) { const auf = hoch && (!innen || k.raum.id === imBlick) && (kamera.position.x - k.x) * k.nx + (kamera.position.z - k.z) * k.nz > 0; h.visible = auf; flach.visible = !auf }
  maler.render(szene, kamera)
  const b = $('buehne').clientWidth, h = $('buehne').clientHeight
  for (const { el, ort } of marken) { punkt.copy(ort).project(kamera); el.style.transform = `translate(${(punkt.x + 1) * b / 2}px,${(1 - punkt.y) * h / 2}px) translate(-50%,-50%)` }
}
steuer.addEventListener('change', neuMalen)
function groesse() {
  const b = $('buehne').clientWidth, h = $('buehne').clientHeight; if (!b || !h) return
  maler.setPixelRatio(Math.min(devicePixelRatio, 2)); maler.setSize(b, h, false); kamera.aspect = b / h; kamera.updateProjectionMatrix(); neuMalen()
}
new ResizeObserver(groesse).observe($('buehne'))
const farbenLesen = () => { szene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor); neuMalen() }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', farbenLesen)
new MutationObserver(farbenLesen).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

function kameraAuf([x0, z0, x1, z1], oben) {
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
  steuer.target.set(mx, 0, mz)
  const passt = () => [x0, x1].every(x => [z0, z1].every(z => [0, oben ? 0 : 2.4].every(y => { punkt.set(x, y, z).project(kamera); return Math.abs(punkt.x) < 0.9 && punkt.y < 0.78 && punkt.y > -0.76 })))
  for (let weit = 3; weit < 60; weit *= 1.04) { // so nah heran, dass gerade alles im Bild ist
    kamera.position.set(mx, oben ? weit : weit * 0.8, mz + (oben ? 0.001 : weit * 0.6)); kamera.lookAt(steuer.target); kamera.updateMatrixWorld()
    if (passt()) break
  }
  steuer.update(); knoepfe(); neuMalen()
}
const kameraAufAlles = oben => kameraAuf(grenzen(), oben)
const kameraAufRaum = (raum, oben) => kameraAuf([Math.min(...raum.ecken.map(e => e[0])), Math.min(...raum.ecken.map(e => e[1])), Math.max(...raum.ecken.map(e => e[0])), Math.max(...raum.ecken.map(e => e[1]))], oben)

// ---------- Tippen und Ziehen ----------
const strahl = new THREE.Raycaster(), ebene = new THREE.Plane()
function zielen(e) { const r = $('bild').getBoundingClientRect(); strahl.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), kamera) }
const aufHoehe = y => { ebene.set(new THREE.Vector3(0, 1, 0), -y); return strahl.ray.intersectPlane(ebene, new THREE.Vector3()) }
let zug = null
const finger = new Set()

// Capture-Phase: entscheidet vor der Kamerasteuerung, ob ein Möbel bewegt wird
$('buehne').addEventListener('pointerdown', e => {
  if (e.target !== $('bild')) return
  finger.add(e.pointerId)
  if (finger.size > 1) { if (zug?.bewegt) { plan = JSON.parse(stand); baue() } zug = null; steuer.enabled = true; return }
  zielen(e)
  if (wandModus) { const b = strahl.intersectObjects(boeden)[0]; if (b?.object.userData.raum === wandModus.raum) { const p = aufHoehe(0); zug = { art: 'raum', x: e.clientX, y: e.clientY, p }; steuer.enabled = false } return }
  const sichtbar = [...koerper.values(), ...waende.filter(w => w.hoch.visible).map(w => w.hoch), ...boeden], t = strahl.intersectObjects(sichtbar, true)[0], mid = t?.object.userData.moebel
  zug = { art: mid ? 'moebel' : 'nichts', mid, raum: t?.object.userData.raum, x: e.clientX, y: e.clientY }
  if (!mid) return
  steuer.enabled = false
  const s = steht()[mid], m = finde(mid)
  zug.hoehe = t.point.y; zug.dx = s.x - t.point.x; zug.dz = s.z - t.point.z; zug.dy = s.y - t.point.y
  const w = m.platz === 'wand' && naechsteWand(s.x, s.z, waende.map(v => v.k))
  if (w) { zug.wand = w.k; zug.dt = w.t - ((t.point.x - w.k.x) * w.k.dx + (t.point.z - w.k.z) * w.k.dz) }
  zug.mit = m.platz === 'boden' ? plan.moebel.filter(n => n.platz === 'oben' && steht()[n.id] && drin(umriss(m, s), steht()[n.id].x, steht()[n.id].z)).map(n => { const o = steht()[n.id], a = achsen(s.r), x = o.x - s.x, z = o.z - s.z; return { n, u: x * a.xx + z * a.xz, v: x * a.zx + z * a.zz, r: o.r - s.r } }) : []
}, true)
addEventListener('pointermove', e => {
  if (!zug || zug.art === 'nichts') return
  if (!zug.bewegt && Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 7) return
  if (!zug.bewegt) { zug.bewegt = true; if (zug.mid && wahl?.id !== zug.mid) { wahl = { art: 'moebel', id: zug.mid }; if (tafel) zeigeTafel('moebelstueck') } }
  zielen(e)
  if (zug.art === 'raum') { const p = aufHoehe(0); if (p) { verschiebeRaum(raumVon(wandModus.raum), p.x - zug.p.x, p.z - zug.p.z); zug.p = p; baue() } return }
  const m = finde(zug.mid), s = steht()[zug.mid]
  if (m.platz === 'wand') zieheAnWand(m, s); else {
    const p = aufHoehe(zug.hoehe); if (!p) return
    s.x = p.x + zug.dx; s.z = p.z + zug.dz
    einrasten(m, s, zug.mit.map(o => o.n.id))
    if (m.platz === 'oben') s.y = ablageHoehe(m, s)
    tragen(s, zug.mit)
  }
  setzeKoerper(m); zeigeWahl()
})
function tragen(s, mit) { const a = achsen(s.r); for (const { n, u, v, r } of mit) { Object.assign(steht()[n.id], { x: s.x + u * a.xx + v * a.zx, z: s.z + u * a.xz + v * a.zz, r: s.r + r }); setzeKoerper(n) } }
function zieheAnWand(m, s) {
  if (steuer.getPolarAngle() < 0.35) { const p = aufHoehe(zug.hoehe); if (!p) return; const n = naechsteWand(p.x, p.z, waende.map(w => w.k)); return anWand(m, s, n.k, n.t, s.y) }
  const treffer = k => {
    ebene.setFromNormalAndCoplanarPoint(new THREE.Vector3(k.nx, 0, k.nz), new THREE.Vector3(k.x, 0, k.z)); const p = strahl.ray.intersectPlane(ebene, new THREE.Vector3()); if (!p) return null
    const t = (p.x - k.x) * k.dx + (p.z - k.z) * k.dz; return t >= -0.1 && t <= k.l + 0.1 && p.y >= -0.2 && p.y <= k.raum.h + 0.3 ? { k, t, y: p.y, weit: p.distanceTo(kamera.position) } : null
  }
  const n = treffer(zug.wand) ?? waende.filter(w => w.hoch.visible).map(w => treffer(w.k)).filter(Boolean).sort((a, b) => a.weit - b.weit)[0]
  if (!n) return
  if (n.k !== zug.wand) { zug.wand = n.k; zug.dt = 0 }
  anWand(m, s, n.k, n.t + zug.dt, n.y + zug.dy)
}
function loslassen(e) {
  finger.delete(e.pointerId)
  const z = zug; zug = null; steuer.enabled = true
  if (!z || e.type === 'pointercancel') { if (z?.bewegt) { plan = JSON.parse(stand); baue() } return }
  if (z.bewegt) { geaendert(z.art === 'raum'); if (z.mid && tafel === 'moebelstueck') zeigeTafel(tafel); return }
  if (z.art === 'raum' || Math.hypot(e.clientX - z.x, e.clientY - z.y) > 7) return
  if (z.mid) { wahl = { art: 'moebel', id: z.mid }; zeigeTafel('moebelstueck') } else if (z.raum) { wahl = { art: 'raum', id: z.raum }; zeigeTafel('raum') } else { wahl = null; zeigeTafel(null) }
  zeigeWahl()
}
addEventListener('pointerup', loslassen); addEventListener('pointercancel', loslassen)

function dreheMoebel(m, r) {
  const s = steht()[m.id], a = achsen(s.r)
  const mit = m.platz === 'boden' ? plan.moebel.filter(n => n.platz === 'oben' && steht()[n.id] && drin(umriss(m, s), steht()[n.id].x, steht()[n.id].z)).map(n => { const o = steht()[n.id], x = o.x - s.x, z = o.z - s.z; return { n, u: x * a.xx + z * a.xz, v: x * a.zx + z * a.zz, r: o.r - s.r } }) : []
  s.r = r; tragen(s, mit); setzeKoerper(m); zeigeWahl()
}

// ---------- Räume und Wände bearbeiten ----------
// Bewegt einen Raum samt Möbeln, und zwar in allen Varianten
function formeRaum(raum, f, dreh = 0) {
  for (const v of plan.varianten) for (const s of Object.values(v.steht)) if (drin(raum.ecken, s.x, s.z)) { [s.x, s.z] = f(s.x, s.z); s.r += dreh }
  raum.ecken = raum.ecken.map(e => f(...e))
}
const verschiebeRaum = (raum, dx, dz) => formeRaum(raum, (x, z) => [x + dx, z + dz])
const dreheRaum = (raum, w) => { const [mx, mz] = mitte(raum), c = Math.cos(w), s = Math.sin(w); formeRaum(raum, (x, z) => [mx + (x - mx) * c + (z - mz) * s, mz - (x - mx) * s + (z - mz) * c], w) }
function neuerRaum() {
  const [, z0, x1] = grenzen(), x = plan.raeume.length ? x1 + 0.3 : 0, z = plan.raeume.length ? z0 : 0
  const raum = { id: id(), name: 'Raum ' + (plan.raeume.length + 1), h: 2.5, boden: BODEN[plan.raeume.length % BODEN.length], ecken: [[x, z], [x + 4, z], [x + 4, z + 3], [x, z + 3]], luecken: [] }
  plan.raeume.push(raum); geaendert(); wandModusAn(raum)
}
function wandModusAn(raum) { wahl = { art: 'raum', id: raum.id }; wandModus = { raum: raum.id, wand: null }; steuer.enableRotate = false; steuer.touches.ONE = THREE.TOUCH.PAN; zeigeTafel(null); kameraAufRaum(raum, true); baue(); melde('Ecken ziehen, Maß antippen, Boden ziehen verschiebt den Raum') }
function wandModusAus() { if (!wandModus) return; wandModus = null; steuer.enableRotate = true; steuer.touches.ONE = THREE.TOUCH.ROTATE; if (tafel === 'wand') zeigeTafel(null); knoepfe(); baue() }
function zeigeWandModus(marke, schild) {
  const raum = raumVon(wandModus.raum)
  for (const k of kanten(raum)) {
    const b = schild('mass' + (wandModus.wand === k.i ? ' an' : ''), cm(k.l) + ' cm', k.x + k.dx * k.l / 2, 0, k.z + k.dz * k.l / 2, 'button')
    b.onclick = () => { wandModus.wand = k.i; zeigeTafel('wand'); zeigeWahl() }
    const e = document.createElement('div'); e.className = 'ecke'; marke(e, k.x, 0, k.z)
    e.onpointerdown = ev => {
      ev.preventDefault(); ev.stopPropagation(); const i = k.i, lage = laengenMerken(raum)
      const zieh = v => { zielen(v); const p = aufHoehe(0); if (!p) return; raum.ecken[i] = [p.x, p.z]; rechtwinklig(raum, i); luckenAnpassen(raum, lage); baue() }
      const los = () => { removeEventListener('pointermove', zieh); removeEventListener('pointerup', los); removeEventListener('pointercancel', los); if (flaeche(raum.ecken) < 0.3) { plan = JSON.parse(stand); baue(); return melde('Die Wände dürfen sich nicht überkreuzen.') } geaendert(); if (tafel === 'wand') zeigeTafel('wand') }
      addEventListener('pointermove', zieh); addEventListener('pointerup', los); addEventListener('pointercancel', los)
    }
  }
  neuMalen()
}
// Rastet eine Ecke auf die Flucht der Nachbarecken ein, damit rechte Winkel leicht gelingen
function rechtwinklig(raum, i) { const n = raum.ecken.length, e = raum.ecken[i]; for (const j of [(i + 1) % n, (i + n - 1) % n]) for (const a of [0, 1]) if (Math.abs(e[a] - raum.ecken[j][a]) < 0.07) e[a] = raum.ecken[j][a] }
const laengenMerken = raum => ({ l: kanten(raum).map(k => k.l), bei: raum.luecken.map(o => o.bei) })
function luckenAnpassen(raum, lage) { const ks = kanten(raum); raum.luecken.forEach((o, i) => { const l = ks[o.wand].l; o.bei = klemm(lage.bei[i] / lage.l[o.wand] * l, Math.min(o.w, l) / 2, l - Math.min(o.w, l) / 2) }) }
function wandLaenge(raum, i, l) { // verschiebt die nächste Wand parallel, die Winkel bleiben erhalten
  const k = kanten(raum)[i], n = raum.ecken.length, d = l - k.l, lage = laengenMerken(raum), alt = raum.ecken.map(e => [...e])
  for (const j of n > 3 ? [(i + 1) % n, (i + 2) % n] : [(i + 1) % n]) raum.ecken[j] = [raum.ecken[j][0] + k.dx * d, raum.ecken[j][1] + k.dz * d]
  if (flaeche(raum.ecken) < 0.3) { raum.ecken = alt; return melde('Mit dieser Länge geht der Raum nicht mehr auf.') }
  luckenAnpassen(raum, lage)
}
function eckeRein(raum, i) { const k = kanten(raum)[i]; raum.ecken.splice(i + 1, 0, [k.x + k.dx * k.l / 2, k.z + k.dz * k.l / 2]); for (const o of raum.luecken) if (o.wand > i) o.wand++; else if (o.wand === i && o.bei > k.l / 2) { o.wand++; o.bei -= k.l / 2 } }
function eckeRaus(raum, i) { const n = raum.ecken.length; if (n < 4) return melde('Ein Raum braucht mindestens drei Ecken.'); const weg = (i + 1) % n; raum.luecken = raum.luecken.filter(o => o.wand !== weg); raum.ecken.splice(weg, 1); for (const o of raum.luecken) if (o.wand > weg) o.wand--; wandModus.wand = Math.min(wandModus.wand, n - 2); luckenAnpassen(raum, { l: kanten(raum).map(k => k.l), bei: raum.luecken.map(o => o.bei) }) }

// ---------- Scan (RoomPlan) in Räume und Möbel umwandeln ----------
const SCANTYP = { storage: 'schrank', refrigerator: 'kuehlschrank', stove: 'herd', oven: 'herd', bed: 'bett', sink: 'spuele', washerDryer: 'waschmaschine', dishwasher: 'waschmaschine', toilet: 'toilette', bathtub: 'wanne', table: 'tisch', sofa: 'sofa', chair: 'stuhl', television: 'fernseherwand' }
const mal = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]

function scanEcken(roh) {
  const offen = roh.walls.filter(w => w.w > 0.1).map(w => { const a = mal(w.m, -w.w / 2, 0, 0), b = mal(w.m, w.w / 2, 0, 0); return { a: [a[0], a[2]], b: [b[0], b[2]], l: w.w } }).sort((p, q) => q.l - p.l)
  const weit = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), kette = offen.splice(0, 1)
  while (offen.length) { // Wände Ende an Ende aneinanderhängen
    const ende = kette.at(-1).b; let best = null
    offen.forEach((w, i) => { for (const um of [false, true]) { const d = weit(ende, um ? w.b : w.a); if (!best || d < best.d) best = { d, i, um } } })
    if (kette.length > 2 && weit(ende, kette[0].a) < best.d) break
    const [w] = offen.splice(best.i, 1); kette.push(best.um ? { a: w.b, b: w.a, l: w.l } : w)
  }
  let ecken = []
  if (kette.length > 2) kette.forEach((p, i) => {
    const q = kette[(i + 1) % kette.length], ux = p.b[0] - p.a[0], uz = p.b[1] - p.a[1], vx = q.b[0] - q.a[0], vz = q.b[1] - q.a[1], n = ux * vz - uz * vx
    if (Math.abs(n) / (Math.hypot(ux, uz) * Math.hypot(vx, vz)) > 0.25) { const t = ((q.a[0] - p.a[0]) * vz - (q.a[1] - p.a[1]) * vx) / n, s = [p.a[0] + ux * t, p.a[1] + uz * t]; if (weit(s, p.b) < 0.6 && weit(s, q.a) < 0.6) return ecken.push(s) }
    if (weit(p.b, q.a) < 0.15) ecken.push([(p.b[0] + q.a[0]) / 2, (p.b[1] + q.a[1]) / 2]); else ecken.push(p.b, q.a)
  })
  const b = roh.floors?.[0]
  if (b) { // Bodenfläche als Gegenprobe: passt die Wandkette nicht dazu, gilt der Boden
    const lokal = b.corners?.length > 2 ? b.corners : [[-b.w / 2, -b.h / 2, 0], [b.w / 2, -b.h / 2, 0], [b.w / 2, b.h / 2, 0], [-b.w / 2, b.h / 2, 0]]
    const boden = lokal.map(c => { const p = mal(b.m, ...c); return [p[0], p[2]] }), soll = Math.abs(flaeche(boden))
    if (soll > 0.5 && (ecken.length < 3 || Math.abs(Math.abs(flaeche(ecken)) - soll) / soll > 0.25)) ecken = boden
  }
  if (ecken.length < 3) return null
  if (flaeche(ecken) < 0) ecken.reverse()
  for (let i = 0; i < ecken.length && ecken.length > 3;) { // doppelte Punkte und Punkte mitten auf einer geraden Wand entfernen
    const n = ecken.length, p = ecken[(i + n - 1) % n], e = ecken[i], q = ecken[(i + 1) % n], l = weit(p, q), ab = l ? Math.abs((q[0] - p[0]) * (e[1] - p[1]) - (q[1] - p[1]) * (e[0] - p[0])) / l : 0
    if (weit(e, q) < 0.05 || ab < 0.02) ecken.splice(i, 1); else i++
  }
  return ecken
}
function scanUmwandeln(roh) {
  let c = 0, s = 0
  for (const w of roh.rooms.flatMap(r => r.walls)) { const a = Math.atan2(w.m[2], w.m[0]) * 4; c += w.w * Math.cos(a); s += w.w * Math.sin(a) }
  const dreh = Math.atan2(s, c) / 4, co = Math.cos(dreh), si = Math.sin(dreh), rund = v => Math.round(v * 1000) / 1000
  const um = (x, z) => [rund(x * co + z * si), rund(-x * si + z * co)] // richtet die Wohnung am Raster aus
  const raeume = [], teile = [], orte = {}
  for (const r of roh.rooms) {
    const ecken = scanEcken(r)?.map(e => um(...e)); if (!ecken) continue
    const unten = Math.min(...r.walls.map(w => w.m[13] - w.h / 2)), hat = t => r.objects.some(o => o.type === t)
    const name = hat('toilet') || hat('bathtub') ? 'Bad' : hat('stove') || hat('oven') || hat('refrigerator') ? 'Küche' : hat('bed') ? 'Schlafzimmer' : hat('sofa') ? 'Wohnzimmer' : 'Raum ' + (raeume.length + 1)
    const raum = { id: id(), name, h: rund(Math.max(...r.walls.map(w => w.h), 2)), boden: BODEN[raeume.length % BODEN.length], ecken, luecken: [] }, ks = kanten(raum)
    for (const [liste, art] of [[r.doors, 'tuer'], [r.windows, 'fenster'], [r.openings, 'durchgang']]) for (const o of liste) {
      const [x, z] = um(o.m[12], o.m[14]), n = naechsteWand(x, z, ks); if (n.ab > 0.5) continue
      const w = Math.min(o.w, n.k.l - 0.02), y = Math.max(0, o.m[13] - o.h / 2 - unten)
      raum.luecken.push({ id: id(), art, wand: n.k.i, bei: rund(klemm(n.t, w / 2, n.k.l - w / 2)), w: rund(w), h: rund(o.h), y: art === 'fenster' ? rund(y) : 0 })
    }
    for (const o of r.objects) {
      const [x, z] = um(o.m[12], o.m[14]), ort = { x, z, r: Math.atan2(o.m[8], o.m[10]) + dreh, y: Math.max(0, rund(o.m[13] - o.h / 2 - unten)) }
      const typ = SCANTYP[o.type] ?? 'kasten', mass = { w: rund(o.w), d: rund(Math.max(o.d, 0.02)), h: rund(o.h) }
      if (teile.some(t => t.typ === typ && Math.hypot(orte[t.id].x - x, orte[t.id].z - z) < 0.3)) continue // durch die offene Tür doppelt gesehen
      const m = moebel(typ, mass)
      if (o.type === 'dishwasher') m.name = 'Geschirrspüler'
      if (typ === 'schrank' && m.h < 1.2) { m.typ = 'kommode'; m.name = 'Kommode' }
      if (typ === 'schrank' && ort.y > 0.8) { m.typ = 'haengeschrank'; m.name = 'Hängeschrank' }
      if (typ === 'kasten') m.name = 'Unbekanntes Teil'
      const vorn = p => Math.min(...ks.map(k => (ort.x + p * Math.sin(ort.r) * m.d / 2 - k.x) * k.nx + (ort.z + p * Math.cos(ort.r) * m.d / 2 - k.z) * k.nz).map(Math.abs))
      if (vorn(1) < 0.2 && vorn(-1) > vorn(1)) ort.r += Math.PI // Rückseite gehört an die Wand
      if (m.typ === 'haengeschrank' || typ === 'fernseherwand') { const n = naechsteWand(x, z, ks); if (n.ab < 0.3) { m.platz = 'wand'; anWand(m, ort, n.k, n.t, ort.y) } else if (typ === 'fernseherwand') { m.typ = 'fernseher'; m.name = 'Fernseher'; m.platz = 'oben' } }
      if (m.platz === 'boden') ort.y = 0
      teile.push(m); orte[m.id] = ort
    }
    raeume.push(raum)
  }
  return { raeume, teile, orte }
}
let gescannt = null
async function scannen() {
  try {
    const { rooms } = await RoomScan.scan(); if (!rooms.length) return
    gescannt = scanUmwandeln({ rooms })
    if (!gescannt.raeume.length) return melde('Im Scan waren zu wenige Wände. Versuch den Raum noch einmal.')
    if (plan.beispiel || !plan.raeume.length) scanUebernehmen(true); else zeigeTafel('scan')
  } catch (e) { melde('Der Scan hat nicht geklappt: ' + e.message) }
}
function scanUebernehmen(ersetzen) {
  const g = gescannt; gescannt = null
  if (ersetzen) plan = leererPlan(); else { const [, z0, x1] = grenzen(), xs = g.raeume.flatMap(r => r.ecken.map(e => e[0])), zs = g.raeume.flatMap(r => r.ecken.map(e => e[1])), dx = x1 + 0.5 - Math.min(...xs), dz = z0 - Math.min(...zs); for (const r of g.raeume) r.ecken = r.ecken.map(([x, z]) => [x + dx, z + dz]); for (const o of Object.values(g.orte)) { o.x += dx; o.z += dz } }
  plan.raeume.push(...g.raeume); plan.moebel.push(...g.teile)
  for (const v of plan.varianten) Object.assign(v.steht, structuredClone(g.orte))
  setzePlan(plan); zeigeTafel('raeume'); melde('Scan übernommen. Gib den Räumen jetzt Namen.')
}

// ---------- Tafel (Seitenleiste, auf dem Handy unten) ----------
let tafel = null, meldeUhr
function melde(text) { $('meldung').textContent = text; $('meldung').hidden = false; clearTimeout(meldeUhr); meldeUhr = setTimeout(() => { $('meldung').hidden = true }, 4500) }
const masse = m => `${cm(m.w)} × ${cm(m.d)} × ${cm(m.h)} cm`
const kopf = t => `<div class="kopf"><h2>${esc(t)}</h2><button data-t="zu" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`
const zahl = (feld, name, wert, zusatz = '') => `<label>${name}<input id="f-${feld}" data-f="${feld}" type="number" inputmode="decimal" value="${wert}" ${zusatz}></label>`
const farbwahl = (liste, akt) => `<div class="farben">${liste.map(f => `<button data-t="farbe" data-w="${f}" class="${f === akt ? 'an' : ''}" aria-label="Farbe ${f}"><i style="background:${f}"></i></button>`).join('')}</div>`

const TAFELN = {
  moebel() {
    const orte = new Map([['', []], ...plan.raeume.map(r => [r.id, []]), ['draussen', []]])
    for (const m of plan.moebel) { const s = steht()[m.id]; orte.get(s ? raumBei(s.x, s.z)?.id ?? 'draussen' : '').push(m) }
    const zeile = (m, da) => `<div class="zeile"><div>${esc(m.name)}<small>${masse(m)}</small></div><button data-t="${da ? 'zeigen' : 'hin'}" data-w="${m.id}" class="${da ? '' : 'haupt'}">${da ? 'Zeigen' : 'Hinstellen'}</button></div>`
    return kopf('Möbel') + `<button class="haupt" data-t="neu" style="width:100%">Neues Möbel anlegen</button><h3>Ablage</h3>` + (orte.get('').map(m => zeile(m)).join('') || '<p>Leer. Was gerade keinen Platz hat, landet hier.</p>') +
      [...orte].filter(([k, l]) => k && l.length).map(([k, l]) => `<h3>${esc(raumVon(k)?.name ?? 'Außerhalb der Räume')}</h3>` + l.map(m => zeile(m, true)).join('')).join('')
  },
  vorlagen: () => kopf('Was ist es?') + '<p>Maße, Name und Farbe änderst du im nächsten Schritt.</p>' + Object.entries(PLATZ).map(([p, n]) => `<h3>${{ boden: 'Steht auf dem Boden', wand: 'Hängt an der Wand', oben: 'Steht auf einem Möbel' }[p]}</h3><div class="vorlagen">${Object.entries(T).filter(([, v]) => v[5] === p).map(([k, v]) => `<button data-t="vorlage" data-w="${k}">${v[0]}<small>${cm(v[1])} × ${cm(v[2])} × ${cm(v[3])} cm</small></button>`).join('')}</div>`).join(''),
  moebelstueck() {
    const m = finde(wahl.id), s = steht()[m.id], grad = s && Math.round(((s.r * 180 / Math.PI) % 360 + 360) % 360)
    return kopf(m.name) + (s ? warnungen(m, s).map(w => `<p class="warnung">${esc(w)}</p>`).join('') : '') + `<label>Name<input id="f-name" data-f="name" value="${esc(m.name)}"></label><div class="drei">${zahl('w', 'Breite cm', cm(m.w), 'min="1"')}${zahl('d', 'Tiefe cm', cm(m.d), 'min="1"')}${zahl('h', 'Höhe cm', cm(m.h), 'min="1"')}</div>` +
      `<div class="wahl">${Object.entries(PLATZ).map(([k, n]) => `<button data-t="platz" data-w="${k}" class="${m.platz === k ? 'an' : ''}">${n}</button>`).join('')}</div>` +
      (!s ? '<button class="haupt" data-t="hin" data-w="' + m.id + '" style="width:100%">Hinstellen</button>' : m.platz === 'wand' ? zahl('y', 'Unterkante über dem Boden cm', cm(s.y), 'min="0"') : `<div class="reihe"><button data-t="dreh" data-w="90">90° links</button><button data-t="dreh" data-w="-90">90° rechts</button></div><label>Drehung <span id="grad">${grad}</span>°<input type="range" id="f-r" data-f="r" min="0" max="359" value="${grad}"></label>`) +
      farbwahl(FARBEN, m.farbe) + `<div class="reihe">${s ? '<button data-t="ablage">In die Ablage</button>' : ''}<button data-t="doppelt">Duplizieren</button><button class="weg" data-t="loeschen">Löschen</button></div>`
  },
  raeume: () => kopf('Räume') + plan.raeume.map(r => `<div class="zeile"><div><input id="n-${r.id}" data-raumname="${r.id}" aria-label="Name des Raums" value="${esc(r.name)}"><small>${flaeche(r.ecken).toFixed(1).replace('.', ',')} m²</small></div><button data-t="raum" data-w="${r.id}">Öffnen</button></div>`).join('') + `<div class="reihe"><button class="haupt" data-t="raumneu">Raum von Hand anlegen</button></div>` + (NATIV ? '' : '<p>Der Raumscan läuft nur in der App auf einem iPad oder iPhone mit Laserscanner.</p>'),
  raum() { const r = raumVon(wahl.id); return kopf(r.name) + `<label>Name<input id="f-name" data-f="name" value="${esc(r.name)}"></label><div class="drei">${zahl('h', 'Raumhöhe cm', cm(r.h), 'min="100"')}</div><p>${flaeche(r.ecken).toFixed(1).replace('.', ',')} m² Fläche</p><div class="reihe"><button class="haupt" data-t="waende">Wände, Türen, Fenster</button><button data-t="naeher">Heranholen</button></div><div class="reihe"><button data-t="raumdreh" data-w="90">Raum 90° drehen</button><button class="weg" data-t="raumweg">Raum löschen</button></div><h3>Boden</h3>${farbwahl(BODEN, r.boden)}` },
  wand() {
    const r = raumVon(wandModus.raum), i = wandModus.wand, k = kanten(r)[i], n = kanten(r)[(i + 1) % r.ecken.length], winkel = Math.round(180 - Math.atan2(k.dx * n.dz - k.dz * n.dx, k.dx * n.dx + k.dz * n.dz) * 180 / Math.PI)
    return kopf('Wand') + `<div class="drei">${zahl('laenge', 'Länge cm', cm(k.l), 'min="5"')}</div><p>Winkel zur nächsten Wand: ${winkel}°</p><div class="reihe">${Object.entries(OEFFNUNG).map(([a, o]) => `<button data-t="oeffnung" data-w="${a}">${o[0]} dazu</button>`).join('')}</div>` +
      r.luecken.filter(o => o.wand === i).map(o => `<div class="oeffnung"><b>${OEFFNUNG[o.art][0]}</b><div class="drei">${zahl('o-' + o.id + '-bei', 'Mitte ab Wandanfang cm', cm(o.bei))}${zahl('o-' + o.id + '-w', 'Breite cm', cm(o.w))}${zahl('o-' + o.id + '-h', 'Höhe cm', cm(o.h))}${o.art === 'fenster' ? zahl('o-' + o.id + '-y', 'Brüstung cm', cm(o.y)) : ''}</div><button class="weg" data-t="oeffnungweg" data-w="${o.id}">Entfernen</button></div>`).join('') +
      '<div class="reihe"><button data-t="eckerein">Ecke einfügen</button><button data-t="eckeraus">Ecke am Ende entfernen</button></div>'
  },
  varianten: () => kopf('Varianten') + '<p>Probier Ideen aus, ohne den jetzigen Stand zu verlieren. Räume und Möbel sind in allen Varianten gleich, nur die Plätze ändern sich.</p>' + plan.varianten.map((v, i) => `<div class="zeile"><div><input id="v-${v.id}" data-variante="${i}" aria-label="Name der Variante" value="${esc(v.name)}"></div>${i === plan.akt ? '<b>Aktiv</b>' : `<button data-t="variante" data-w="${i}">Öffnen</button>`}${i ? `<button class="weg" data-t="varianteweg" data-w="${i}">Löschen</button>` : ''}</div>`).join('') + '<div class="reihe"><button class="haupt" data-t="varianteneu">Aktive Variante kopieren</button></div>',
  liste() {
    const a = plan.varianten[0], b = plan.varianten[plan.akt]
    if (!plan.akt) return kopf('Umzugsliste') + `<p>Die Liste zeigt, was sich gegenüber „${esc(a.name)}“ ändert. Leg dafür zuerst eine Variante an und räum dort um.</p><button class="haupt" data-t="varianteneu" style="width:100%">Neue Variante anlegen</button>`
    const ort = s => s ? raumBei(s.x, s.z)?.name ?? 'Außerhalb' : null, gruppen = {}
    for (const m of plan.moebel) { const s = a.steht[m.id], t = b.steht[m.id], von = ort(s), nach = ort(t); let g = null; if (!s && t) g = `Neu in: ${nach}`; else if (s && !t) g = `Raus aus: ${von}`; else if (s && von !== nach) g = `${von} → ${nach}`; else if (s && (Math.hypot(s.x - t.x, s.z - t.z) > 0.05 || Math.abs(Math.sin((s.r - t.r) / 2)) > 0.02 || Math.abs(s.y - t.y) > 0.05)) g = `Umstellen in: ${von}`; if (g) (gruppen[g] ??= []).push(m) }
    return kopf('Umzugsliste') + `<p>Von „${esc(a.name)}“ zu „${esc(b.name)}“</p>` + (Object.entries(gruppen).map(([g, l]) => `<h3>${esc(g)}</h3>` + l.map(m => `<div class="zeile"><div>${esc(m.name)}<small>${masse(m)}</small></div><button data-t="zeigen" data-w="${m.id}" ${b.steht[m.id] ? '' : 'disabled'}>Zeigen</button></div>`).join('')).join('') || '<p>Noch keine Unterschiede.</p>')
  },
  menue: () => kopf('Plan') + `<div class="reihe"><button data-t="teilen">${NATIV ? 'Plan teilen' : 'Plan kopieren'}</button></div><p>${NATIV ? 'Schickt den Plan als Datei, zum Beispiel per AirDrop vom iPad ans iPhone.' : 'Kopiert den Plan als Text. In der App kannst du ihn unten wieder einfügen.'}</p><h3>Plan öffnen</h3><label>Datei<input type="file" id="datei" accept=".json,application/json"></label><label style="margin-top:10px">Oder Text einfügen<textarea id="text"></textarea></label><div class="reihe"><button data-t="einfuegen">Text öffnen</button></div><h3>Neu anfangen</h3><p>Ersetzt den jetzigen Plan. Mit „Rückgängig“ kommst du zurück.</p><div class="reihe"><button data-t="leer">Leerer Plan</button><button data-t="beispiel">Beispiel-Wohnung</button></div>`,
  scan: () => kopf('Scan übernehmen') + `<p>${gescannt.raeume.length === 1 ? 'Ein Raum' : gescannt.raeume.length + ' Räume'} und ${gescannt.teile.length} Möbel erkannt.</p><div class="reihe"><button class="haupt" data-t="scandazu">Zum Plan dazunehmen</button><button data-t="scanneu">Plan ersetzen</button></div>`,
}
function zeigeTafel(name) {
  const oben = name === tafel ? $('tafel').scrollTop : 0
  tafel = name; $('tafel').hidden = !name; document.body.classList.toggle('offen', !!name)
  if (name) { $('tafel').innerHTML = TAFELN[name](); $('tafel').scrollTop = oben }
}
function knoepfe() {
  $('b-variante').textContent = plan.varianten[plan.akt].name + ' ▾'; $('b-undo').disabled = !zurueck.length; $('b-redo').disabled = !vor.length
  $('b-oben').textContent = steuer.getPolarAngle() < 0.2 ? 'Schräg' : 'Von oben'; $('b-waende').textContent = waendeHoch ? 'Wände flach' : 'Wände hoch'
  $('b-fertig').hidden = !wandModus; $('unten').hidden = $('ansicht').hidden = !!wandModus
}
const TUN = {
  zu() { if (tafel === 'scan') gescannt = null; if (wandModus) wandModus.wand = null; else wahl = null; zeigeTafel(null); zeigeWahl() },
  neu: () => zeigeTafel('vorlagen'),
  vorlage(t) { const m = moebel(t); plan.moebel.push(m); if (plan.raeume.length) hinstellen(m); else { wahl = { art: 'moebel', id: m.id }; geaendert(); zeigeTafel('moebelstueck') } },
  hin: w => hinstellen(finde(w)),
  zeigen(w) { const s = steht()[w]; wahl = { art: 'moebel', id: w }; zeigeTafel('moebelstueck'); groesse(); const r = raumBei(s.x, s.z); if (r) kameraAufRaum(r); else kameraAufAlles(); zeigeWahl() },
  platz(p) { const m = finde(wahl.id), s = steht()[m.id]; m.platz = p; if (s) { if (p === 'wand') { const n = naechsteWand(s.x, s.z, kanten(raumBei(s.x, s.z) ?? plan.raeume[0])); anWand(m, s, n.k, n.t, 1.2) } else s.y = p === 'oben' ? ablageHoehe(m, s) : 0 } geaendert(); zeigeTafel(tafel) },
  dreh(g) { const m = finde(wahl.id), s = steht()[m.id]; dreheMoebel(m, s.r + g * Math.PI / 180); einrasten(m, s); geaendert(); zeigeTafel(tafel) },
  farbe(f) { if (tafel === 'raum') raumVon(wahl.id).boden = f; else finde(wahl.id).farbe = f; geaendert(); zeigeTafel(tafel) },
  ablage() { delete steht()[wahl.id]; wahl = null; geaendert(); zeigeTafel('moebel') },
  doppelt() { const m = { ...finde(wahl.id), id: id() }; plan.moebel.push(m); if (plan.raeume.length) hinstellen(m); else geaendert() },
  loeschen() { plan.moebel = plan.moebel.filter(m => m.id !== wahl.id); for (const v of plan.varianten) delete v.steht[wahl.id]; wahl = null; geaendert(); zeigeTafel(null); melde('Gelöscht. „Rückgängig“ holt es zurück.') },
  raum(r) { wahl = { art: 'raum', id: r }; zeigeTafel('raum'); groesse(); kameraAufRaum(raumVon(r)); zeigeWahl() },
  raumneu: neuerRaum, waende: () => wandModusAn(raumVon(wahl.id)), naeher: () => kameraAufRaum(raumVon(wahl.id)),
  raumdreh(g) { dreheRaum(raumVon(wahl.id), g * Math.PI / 180); geaendert() },
  raumweg() { const r = raumVon(wahl.id); for (const v of plan.varianten) for (const [k, s] of Object.entries(v.steht)) if (drin(r.ecken, s.x, s.z)) delete v.steht[k]; plan.raeume = plan.raeume.filter(x => x !== r); wahl = null; geaendert(); zeigeTafel(null); melde('Raum gelöscht, die Möbel liegen in der Ablage.') },
  oeffnung(a) { const r = raumVon(wandModus.raum), k = kanten(r)[wandModus.wand], [, w, h, y] = OEFFNUNG[a]; r.luecken.push({ id: id(), art: a, wand: k.i, bei: k.l / 2, w: Math.min(w, k.l), h: Math.min(h, r.h - y), y }); geaendert(); zeigeTafel(tafel) },
  oeffnungweg(o) { const r = raumVon(wandModus.raum); r.luecken = r.luecken.filter(x => x.id !== o); geaendert(); zeigeTafel(tafel) },
  eckerein() { eckeRein(raumVon(wandModus.raum), wandModus.wand); geaendert(); zeigeTafel(tafel) },
  eckeraus() { eckeRaus(raumVon(wandModus.raum), wandModus.wand); geaendert(); zeigeTafel(tafel) },
  variante(i) { plan.akt = +i; wahl = null; geaendert(); zeigeTafel(tafel) },
  varianteneu() { plan.varianten.push({ id: id(), name: 'Idee ' + plan.varianten.length, steht: structuredClone(steht()) }); plan.akt = plan.varianten.length - 1; geaendert(); zeigeTafel('varianten') },
  varianteweg(i) { plan.varianten.splice(+i, 1); if (plan.akt >= +i) plan.akt--; geaendert(); zeigeTafel(tafel) },
  async teilen() {
    try {
      if (!NATIV) { await navigator.clipboard.writeText(stand); return melde('Plan kopiert.') }
      const { uri } = await Filesystem.writeFile({ path: 'Raumplaner.json', data: stand, directory: Directory.Cache, encoding: Encoding.UTF8 }); await Share.share({ title: 'Raumplaner', files: [uri] })
    } catch (e) { if (!/cancel/i.test(e.message)) melde('Teilen hat nicht geklappt: ' + e.message) }
  },
  einfuegen: () => oeffne($('text').value), leer: () => setzePlan(leererPlan()), beispiel: () => setzePlan(beispielPlan()),
  scandazu: () => scanUebernehmen(false), scanneu: () => scanUebernehmen(true),
}
function oeffne(text) { let p; try { p = pruefe(JSON.parse(text)) } catch { return melde('Das ist kein Raumplaner-Plan.') } setzePlan(p); melde('Plan geöffnet.') }
$('tafel').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) TUN[b.dataset.t](b.dataset.w) })
$('tafel').addEventListener('input', e => { if (e.target.dataset.f === 'r') { $('grad').textContent = e.target.value; dreheMoebel(finde(wahl.id), e.target.value * Math.PI / 180) } })
$('tafel').addEventListener('change', async e => {
  const el = e.target, f = el.dataset.f, w = el.valueAsNumber / 100
  if (el.id === 'datei') return oeffne(await el.files[0].text())
  if (el.dataset.raumname) { raumVon(el.dataset.raumname).name = el.value.trim() || 'Raum'; return geaendert() }
  if (el.dataset.variante) { plan.varianten[el.dataset.variante].name = el.value.trim() || 'Variante'; return geaendert(false) }
  if (!f) return
  const ziel = tafel === 'raum' ? raumVon(wahl.id) : tafel === 'moebelstueck' ? finde(wahl.id) : null
  if (f === 'name') ziel.name = el.value.trim() || ziel.name
  else if (f !== 'r' && !(w >= (/^y$|-y$|-bei$/.test(f) ? 0 : 0.01) && w <= 50)) { melde('Bitte ein Maß zwischen 1 und 5000 Zentimetern eingeben.'); return zeigeTafel(tafel) }
  else if (f === 'laenge') wandLaenge(raumVon(wandModus.raum), wandModus.wand, w)
  else if (f.startsWith('o-')) { const r = raumVon(wandModus.raum), [, oid, was] = f.split('-'), o = r.luecken.find(x => x.id === oid), l = kanten(r)[o.wand].l; o[was] = w; o.w = Math.min(o.w, l); o.bei = klemm(o.bei, o.w / 2, l - o.w / 2) }
  else if (f === 'y') { const s = steht()[wahl.id]; s.y = klemm(w, 0, Math.max(0, (raumBei(s.x, s.z)?.h ?? 9) - ziel.h)) }
  else if (f !== 'r') { ziel[f] = w; if (tafel === 'moebelstueck') for (const v of plan.varianten) { const s = v.steht[ziel.id]; if (s && ziel.platz === 'wand') { const n = naechsteWand(s.x, s.z, plan.raeume.flatMap(kanten)); anWand(ziel, s, n.k, n.t, s.y) } } if (tafel === 'moebelstueck' && steht()[ziel.id] && ziel.platz !== 'wand') einrasten(ziel, steht()[ziel.id]) }
  geaendert(); zeigeTafel(tafel)
})
const klick = (k, f) => $(k).addEventListener('click', f)
klick('b-scan', scannen); klick('b-raeume', () => zeigeTafel('raeume')); klick('b-moebel', () => zeigeTafel('moebel')); klick('b-liste', () => zeigeTafel('liste')); klick('b-menue', () => zeigeTafel('menue')); klick('b-variante', () => zeigeTafel('varianten'))
klick('b-undo', () => springe(zurueck, vor)); klick('b-redo', () => springe(vor, zurueck)); klick('b-fertig', () => { wandModusAus(); kameraAufAlles() })
klick('b-oben', () => kameraAufAlles(steuer.getPolarAngle() >= 0.2)); klick('b-waende', () => { waendeHoch = !waendeHoch; knoepfe(); neuMalen() })
steuer.addEventListener('end', knoepfe)
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? springe(vor, zurueck) : springe(zurueck, vor) } })

try { plan = await laden() } catch (e) { plan = beispielPlan(); melde('Der gespeicherte Plan ließ sich nicht öffnen: ' + e.message) }
stand = JSON.stringify(plan)
farbenLesen(); groesse(); baue(); kameraAufAlles(); schleife()
if (NATIV) RoomScan.isSupported().then(({ supported }) => { $('b-scan').hidden = !supported })
window.raumplaner = { plan: () => plan, scanUmwandeln, koerper, kamera, setzePlan, leererPlan } // für automatische Tests
