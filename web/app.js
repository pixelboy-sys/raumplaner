// Raumplaner: Plan (Daten), 3D-Ansicht, Bedienung und Umwandlung des Raumscans.
// Alle Längen sind in Metern gespeichert, die Bedienung zeigt Zentimeter.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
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
const INNENWAND = 0.1 // Abstand zweier angedockter Räume, also die Dicke der Wand dazwischen

// ---------- Vorlagen für Möbel: Name, Breite, Tiefe, Höhe, Farbe, Platz ----------
const T = {
  bett: ['Bett', 1.6, 2.05, 0.55, '#7d95a8', 'boden'], sofa: ['Sofa', 2.1, 0.9, 0.8, '#b0573c', 'boden'],
  sessel: ['Sessel', 0.8, 0.8, 0.85, '#c98a3b', 'boden'], stuhl: ['Stuhl', 0.45, 0.5, 0.88, '#a9794b', 'boden'],
  tisch: ['Tisch 1', 1.4, 0.8, 0.75, '#c39a6b', 'boden'], schreibtisch: ['Schreibtisch', 1.4, 0.7, 0.74, '#d8c3a0', 'boden'],
  schrank: ['Kleiderschrank 1', 1.5, 0.6, 2.0, '#e8e2d6', 'boden'], regal: ['Regal 1', 0.8, 0.3, 1.8, '#c39a6b', 'boden'],
  kommode: ['Kommode', 0.8, 0.45, 0.85, '#e8e2d6', 'boden'], nachttisch: ['Nachttisch 1', 0.45, 0.4, 0.5, '#c39a6b', 'boden'],
  hantelbank: ['Hantelbank', 0.6, 1.3, 0.5, '#3a3f45', 'boden'], kasten: ['Kiste', 0.6, 0.4, 0.4, '#b9a27f', 'boden'],
  teppich: ['Teppich', 2.0, 1.4, 0.01, '#a34a4a', 'boden'], lampe: ['Stehlampe 1', 0.35, 0.35, 1.6, '#e9c46a', 'boden'],
  pflanze: ['Pflanze 1', 0.4, 0.4, 1.0, '#5c8a4a', 'boden'], kuehlschrank: ['Kühlschrank', 0.6, 0.65, 1.8, '#e4e8ea', 'boden'],
  herd: ['Herd', 0.6, 0.6, 0.85, '#d5dadd', 'boden'], waschmaschine: ['Waschmaschine', 0.6, 0.6, 0.85, '#f1f3f4', 'boden'],
  spuele: ['Waschbecken', 0.6, 0.5, 0.85, '#eef1f2', 'boden'], toilette: ['Toilette', 0.38, 0.65, 0.8, '#f4f6f6', 'boden'],
  wanne: ['Badewanne', 1.7, 0.75, 0.58, '#f4f6f6', 'boden'],
  ecksofa: ['Ecksofa', 2.6, 1.7, 0.82, '#6f7f86', 'boden'], rundtisch: ['Tisch 2', 0.9, 0.9, 0.75, '#c39a6b', 'boden'],
  bausofa: ['Big-Sofa, selbst gebaut', 2.25, 1.28, 0.73, '#75805a', 'boden'], bausessel: ['XL-Sessel, selbst gebaut', 1.15, 1.28, 0.73, '#75805a', 'boden'],
  pctisch: ['Computertisch', 1.8, 0.8, 0.75, '#8a5a35', 'boden'], chefsessel: ['Bürostuhl 3', 0.74, 0.6, 1.15, '#b98f8c', 'boden'],
  buerostuhl: ['Bürostuhl 1', 0.62, 0.62, 1.0, '#3a3f45', 'boden'], kleiderstange: ['Kleiderstange', 1.2, 0.45, 1.6, '#3a3f45', 'boden'],
  waeschestaender: ['Wäscheständer 1', 1.8, 0.55, 1.0, '#5f6b70', 'boden'], kratzbaum: ['Kratzbaum', 1.0, 0.62, 1.85, '#54575d', 'boden'],
  squatrack: ['Squat-Rack', 2.0, 1.22, 2.15, '#d0312d', 'boden'], hantelstaender: ['Hantelständer', 1.2, 0.5, 0.8, '#3a3f45', 'boden'],
  industrieregal: ['Regal 2', 1.2, 0.35, 1.75, '#4a3024', 'boden'], kombischrank: ['Schrank 1', 1.05, 0.4, 1.75, '#b9793f', 'boden'],
  halbschrank: ['Schrank 2', 0.95, 0.4, 1.1, '#b9793f', 'boden'], lowboard: ['Fernsehschrank', 1.6, 0.45, 0.45, '#b9793f', 'boden'],
  rollwagen: ['Werkstattwagen', 0.7, 0.35, 0.78, '#23262a', 'boden'], katzenklo: ['Katzenklo 1', 0.42, 0.56, 0.44, '#e4e6e6', 'boden'],
  wuerfelregal: ['Regal 3', 1.47, 0.39, 0.77, '#f1f0ec', 'boden'], nachttisch2: ['Nachttisch 2', 0.46, 0.38, 0.68, '#f1f0ec', 'boden'],
  drehstuhl: ['Bürostuhl 2', 0.6, 0.58, 0.82, '#3b3d40', 'boden'], sitzsack: ['Sitzsack', 0.95, 0.95, 0.95, '#dccfae', 'boden'],
  spiegelschrank: ['Kleiderschrank 2', 1.2, 0.5, 1.8, '#f1f0ec', 'boden'], rahmenschrank: ['Kleiderschrank 3', 1.17, 0.5, 1.74, '#f1f0ec', 'boden'],
  egitarre: ['E-Gitarre', 0.33, 0.1, 1.0, '#4b5058', 'wand'], agitarre: ['Akustikgitarre', 0.4, 0.15, 1.04, '#d07a2a', 'wand'],
  lampe2: ['Stehlampe 2', 0.34, 0.24, 1.45, '#23262a', 'boden'], lampe3: ['Stehlampe 3', 0.28, 0.28, 1.5, '#f4f1e6', 'boden'], tischlampe: ['Tischlampe', 0.22, 0.22, 0.42, '#e6d6b8', 'oben'],
  pflanze2: ['Pflanze 2', 0.24, 0.24, 0.34, '#5c8a4a', 'oben'], kissenhaufen: ['Kissenhaufen', 1.2, 0.95, 0.62, '#c4762f', 'boden'], teddy: ['Teddybär', 0.62, 0.55, 0.78, '#b58f63', 'boden'],
  konsole1: ['Spielkonsole 1', 0.1, 0.26, 0.38, '#f1f3f4', 'oben'], konsole2: ['Spielkonsole 2', 0.07, 0.3, 0.27, '#1f2125', 'oben'],
  lautsprecher: ['Lautsprecher', 0.12, 0.12, 0.17, '#23262a', 'oben'], subwoofer: ['Subwoofer', 0.4, 0.34, 0.4, '#1f2125', 'boden'],
  waeschekorb1: ['Wäschekorb 1', 0.42, 0.42, 0.52, '#26282b', 'boden'], waeschekorb2: ['Wäschekorb 2', 0.6, 0.4, 0.27, '#f0c02c', 'boden'],
  rollhocker: ['Rollhocker', 0.5, 0.5, 0.52, '#6b3a26', 'boden'], rucksack: ['Rucksack', 0.32, 0.22, 0.5, '#dba5a3', 'boden'], yogamatte: ['Yogamatte', 0.15, 0.15, 0.62, '#7c4a86', 'boden'], naehmaschine: ['Nähmaschine', 0.4, 0.18, 0.3, '#efeaf2', 'oben'],
  schuhregal: ['Schuhregal', 0.8, 0.32, 0.55, '#f1f0ec', 'boden'], garderobe: ['Garderobe', 0.95, 0.34, 1.2, '#23262a', 'wand'], stiefel: ['Stiefel', 0.3, 0.3, 0.26, '#b98242', 'boden'],
  staubsauger: ['Staubsauger', 0.26, 0.26, 1.15, '#2b2d3a', 'boden'], wischeimer: ['Wischeimer', 0.3, 0.5, 1.25, '#25304f', 'boden'], koffer: ['Koffer', 0.46, 0.28, 0.7, '#b98a84', 'boden'],
  skateboards: ['Skateboards', 0.21, 0.2, 0.8, '#26282b', 'boden'], ventilator: ['Turmventilator', 0.28, 0.28, 0.82, '#f1f3f4', 'boden'], waeschestaender2: ['Wäscheständer 2', 0.55, 0.12, 1.4, '#6b7276', 'boden'],
  massageliege1: ['Massageliege 1', 0.7, 0.2, 0.95, '#26282b', 'boden'], massageliege2: ['Massageliege 2', 0.7, 1.85, 0.7, '#26282b', 'boden'],
  boxen: ['Plastikboxen', 0.39, 0.28, 0.36, '#dfe8ea', 'oben'], kleinteile: ['Kleinteile-Kasten', 0.3, 0.15, 0.46, '#1f2125', 'oben'], werkzeugkoffer: ['Werkzeugkoffer', 0.42, 0.3, 0.14, '#4b5058', 'oben'], karton: ['Karton', 0.16, 0.3, 0.42, '#b9946a', 'oben'],
  taschen: ['Einkaufstaschen', 0.45, 0.28, 0.75, '#1f7f8c', 'wand'], wandregal3: ['Wandregal 3', 0.9, 0.3, 0.2, '#d6b98f', 'wand'],
  katzenschrank: ['Katzenklo 2', 1.0, 0.55, 0.52, '#c9935a', 'boden'],
  haengeregal: ['Wandregal 2', 0.6, 0.2, 0.26, '#3b2a22', 'wand'], katzenhoehle: ['Katzenhöhle', 0.42, 0.34, 0.4, '#54575d', 'wand'],
  katzenbruecke: ['Katzenbrücke', 0.95, 0.28, 0.42, '#54575d', 'wand'], katzenstufe: ['Katzenstufe 1', 0.42, 0.28, 0.12, '#54575d', 'wand'],
  katzendoppel: ['Katzenstufe 2', 0.65, 0.28, 0.42, '#54575d', 'wand'], katzenschale: ['Katzenmulde', 0.52, 0.32, 0.18, '#54575d', 'wand'],
  kratzbrett: ['Kratzbrett', 0.38, 0.04, 0.55, '#3f4247', 'wand'],
  wandregal: ['Wandregal 1', 0.8, 0.25, 0.04, '#c39a6b', 'wand'], haengeschrank: ['Hängeschrank', 0.8, 0.35, 0.6, '#e8e2d6', 'wand'],
  bild: ['Bild', 0.7, 0.03, 0.5, '#4a6fa5', 'wand'], spiegel: ['Spiegel', 0.5, 0.03, 1.2, '#cfe3ea', 'wand'],
  fernseherwand: ['Wandfernseher', 1.23, 0.06, 0.71, '#1f2326', 'wand'],
  fernseher: ['Fernseher', 1.23, 0.25, 0.76, '#1f2326', 'oben'], monitor: ['Monitor', 0.61, 0.2, 0.48, '#1f2326', 'oben'],
}
const GRUPPEN = {
  'Wohnen und Schlafen': ['bett', 'nachttisch', 'nachttisch2', 'schrank', 'spiegelschrank', 'rahmenschrank', 'kleiderstange', 'kombischrank', 'halbschrank', 'lowboard', 'kommode', 'regal', 'industrieregal', 'wuerfelregal', 'sofa', 'ecksofa', 'bausofa', 'sessel', 'bausessel', 'sitzsack', 'kissenhaufen', 'teppich'],
  'Lampen und Deko': ['lampe', 'lampe2', 'lampe3', 'tischlampe', 'pflanze', 'pflanze2', 'teddy', 'konsole1', 'konsole2', 'lautsprecher', 'subwoofer', 'naehmaschine', 'rucksack', 'yogamatte', 'waeschekorb1', 'waeschekorb2'],
  'Flur und Abstellkammer': ['garderobe', 'schuhregal', 'stiefel', 'staubsauger', 'wischeimer', 'waeschestaender', 'waeschestaender2', 'massageliege1', 'massageliege2', 'koffer', 'skateboards', 'ventilator', 'taschen', 'boxen', 'kleinteile', 'werkzeugkoffer', 'karton'],
  'Tische und Stühle': ['tisch', 'rundtisch', 'stuhl', 'schreibtisch', 'pctisch', 'buerostuhl', 'drehstuhl', 'chefsessel', 'rollhocker'],
  'Küche und Bad': ['kuehlschrank', 'herd', 'spuele', 'waschmaschine', 'toilette', 'wanne'],
  'Katzen': ['kratzbaum', 'katzenhoehle', 'katzenbruecke', 'katzenstufe', 'katzendoppel', 'katzenschale', 'kratzbrett', 'katzenklo', 'katzenschrank'],
  'Sport, Werkstatt, Sonstiges': ['squatrack', 'hantelbank', 'hantelstaender', 'rollwagen', 'kasten'],
  'Hängt an der Wand': ['wandregal', 'haengeregal', 'wandregal3', 'haengeschrank', 'bild', 'spiegel', 'fernseherwand', 'egitarre', 'agitarre'],
  'Steht auf einem Möbel': ['fernseher', 'monitor'],
}
// Möbel mit einer freien Fläche oben, auf die Kleinkram gestellt werden kann
const ABSTELLEN = ['tisch', 'rundtisch', 'schreibtisch', 'kommode', 'nachttisch', 'nachttisch2', 'halbschrank', 'lowboard', 'wuerfelregal', 'rollwagen', 'katzenschrank', 'kasten']
// An der Wand, aber mit Platz obendrauf: so hoch liegt das Brett über der Unterkante
const BRETT = { wandregal: m => m.h, wandregal3: m => m.h, haengeregal: m => m.h * 0.2 + 0.02, haengeschrank: m => m.h }
// Einstellungen einzelner Möbel: Schlüssel, Überschrift, Auswahl. Der erste Wert ist der Standard.
const JANEIN = [['ja', 'Ja'], ['nein', 'Nein']], SEITE = [['links', 'Links'], ['rechts', 'Rechts']]
const BAUHOLZ = { natur: '#d9b27c', nuss: '#7a5236', weiss: '#e9e6df', schwarz: '#2b2d30' }
const BAUMOEBEL = [['matratze', 'Matratze', [['ja', 'Drauf'], ['nein', 'Nur Holzgestell']]], ['holz', 'Lasur', [['natur', 'Natur'], ['nuss', 'Nussbaum'], ['weiss', 'Weiß'], ['schwarz', 'Schwarz']]]]
const OPTIONEN = {
  bausofa: BAUMOEBEL, bausessel: BAUMOEBEL,
  ecksofa: [['seite', 'Lange Seite, von vorne gesehen', SEITE]],
  pctisch: [['form', 'Tischform', [['gerade', 'Gerade'], ['links', 'Ecke links'], ['rechts', 'Ecke rechts']]], ['gestell', 'Gestell', [['sockel', 'Zwei Standfüße'], ['beine', 'Vier Beine']]], ['schirm', 'Bildschirme', [['breit', 'Ultrabreit'], ['1', '1'], ['2', '2'], ['3', '3'], ['tv', 'Fernseher'], ['0', 'Keine']]], ['lage', 'Bildschirme stehen', [['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']]], ['rechner', 'Rechner', [['oben', 'Auf dem Tisch'], ['unten', 'Darunter'], ['nein', 'Keiner']]], ['seite', 'Rechner steht', [['rechts', 'Rechts'], ['links', 'Links']]], ['mikro', 'Mikrofonarm', JANEIN], ['boxen', 'Lautsprecher', [['nein', 'Nein'], ['ja', 'Ja']]]],
  fernseherwand: [['halterung', 'Halterung, von vorne gesehen', [['gerade', 'Gerade'], ['geneigt', 'Nach unten geneigt'], ['links', 'Nach links gedreht'], ['rechts', 'Nach rechts gedreht']]]],
  schuhregal: [['schuhe', 'Schuhe drin', JANEIN]], garderobe: [['jacken', 'Jacken dran', JANEIN]],
  rollhocker: [['lage', 'Steht', [['richtig', 'Normal'], ['kopf', 'Auf dem Kopf']]]],
  wuerfelregal: [['boxen', 'Boxen in den Fächern', JANEIN]], sitzsack: [['kissen', 'Kissen obendrauf', JANEIN]],
  spiegel: [['form', 'Form', [['eckig', 'Eckig'], ['rund', 'Rund']]]],
  kombischrank: [['seite', 'Tür, von vorne gesehen', [['rechts', 'Rechts'], ['links', 'Links']]]], halbschrank: [['seite', 'Tür, von vorne gesehen', SEITE]],
  rollwagen: [['seite', 'Griff, von vorne gesehen', SEITE]], katzenklo: [['haube', 'Haube', JANEIN]], katzenschrank: [['seite', 'Eingang, von vorne gesehen', SEITE]],
  katzenbruecke: [['form', 'Verlauf', [['rechts', 'Nach rechts runter'], ['links', 'Nach links runter'], ['durch', 'Hängt durch']]]],
  katzendoppel: [['seite', 'Obere Stufe', [['rechts', 'Rechts'], ['links', 'Links']]]],
  squatrack: [['stange', 'Hantelstange', JANEIN], ['ablage', 'Höhe der Stange', [['mitte', 'Mitte'], ['hoch', 'Hoch'], ['tief', 'Tief']]], ['scheiben', 'Scheiben drauf', [['nein', 'Nein'], ['ja', 'Ja']]], ['bank', 'Bank', [['hochkant', 'Hochkant'], ['drin', 'Liegt drin'], ['nein', 'Keine']]], ['dip', 'Dip-Griffe, von vorne gesehen', [['rechts', 'Rechts'], ['links', 'Links'], ['nein', 'Keine']]]],
}
const PLATZ = { boden: 'Boden', wand: 'Wand', oben: 'Auf Möbel' }
const FARBEN = ['#f1f3f4', '#e8e2d6', '#c39a6b', '#7a5236', '#3a3f45', '#7d95a8', '#4a6fa5', '#5c8a4a', '#e9c46a', '#b0573c', '#a34a4a', '#9a7fb0', '#d0312d', '#b98f8c', '#54575d', '#4a3024', '#b9793f', '#23262a']
// Wandfarben. Gestrichen wird mit Rand: oben und unten immer, seitlich nur neben einer Wand ohne Farbe
const WANDFARBEN = ['#ffffff', '#e9e1d2', '#d8c3a5', '#c9a27e', '#b5654a', '#8c3f3a', '#d9a441', '#e8c7bd', '#c4a0a6', '#a9b8a0', '#6f8465', '#3f5a4b', '#a8c1c9', '#5f8296', '#2f4a63', '#8d86a8', '#a7a7a3', '#4a4d52']
const STREICHRAND = 0.05
const BODEN = ['#d9b98c', '#b88a5a', '#8a6242', '#cfd3d2', '#9aa3a3', '#c9c2b4']
const OEFFNUNG = { tuer: ['Tür', 0.86, 2.0, 0], fenster: ['Fenster', 1.2, 1.3, 0.85], durchgang: ['Durchgang', 1.0, 2.1, 0], heizung: ['Heizung', 1.0, 0.6, 0.12] }

// ---------- Plan ----------
const standard = typ => Object.fromEntries(OPTIONEN[typ].map(([k, , w]) => [k, w[0][0]]))
const moebel = (typ, extra = {}) => { const [name, w, d, h, farbe, platz] = T[typ]; return { id: id(), typ, name, w, d, h, farbe, platz, ...OPTIONEN[typ] && { opt: standard(typ) }, ...extra } }
const leererPlan = () => ({ v: 1, raeume: [], moebel: [], varianten: [{ id: id(), name: 'Jetzt', steht: {} }], akt: 0 })

function beispielPlan() {
  const p = leererPlan(), jetzt = p.varianten[0].steht
  p.beispiel = true
  const o = (art, wand, bei, w = OEFFNUNG[art][1]) => ({ id: id(), art, wand, bei, w, h: OEFFNUNG[art][2], y: OEFFNUNG[art][3] })
  p.raeume = [
    { id: id(), name: 'Wohnzimmer', h: 2.55, boden: BODEN[0], ecken: [[0, 0], [5.2, 0], [5.2, 3.4], [3.9, 4.4], [0, 4]], luecken: [o('fenster', 0, 2.2, 1.6), o('tuer', 3, 2.7)] },
    { id: id(), name: 'Schlafzimmer', h: 2.55, boden: BODEN[1], ecken: [[5.4, 0], [9.2, 0], [8.9, 3.4], [5.4, 3.4]], luecken: [o('fenster', 0, 1.9, 1.4), o('tuer', 2, 2.6)] },
    { id: id(), name: 'Flur', h: 2.55, boden: BODEN[3], ecken: [[0, 4.2], [3.95, 4.6], [5.3, 3.6], [8.9, 3.6], [8.9, 5], [0, 5.7]], luecken: [o('tuer', 3, 0.7)] },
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
  doppelteWeg(p.raeume)
  for (const m of p.moebel) if (OPTIONEN[m.typ]) m.opt = { ...standard(m.typ), ...m.opt } // Pläne von früher kennen neue Einstellungen noch nicht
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
  if (wandblick && !raumVon(wandblick.raum)?.ecken[wandblick.i]) wandblickAus()
  if (wandModus) { if (raumVon(wandModus.raum)) { wandModus = { raum: wandModus.raum }; zeigeTafel(null) } else wandModusAus() }
  if (wandblick?.luecke && gewaehlt()?.wand !== wandblick.i) { delete wandblick.luecke; if (tafel === 'luecke') zeigeTafel(null) }
  baue(); knoepfe(); if (tafel) zeigeTafel(tafel)
}
function setzePlan(p) { wandblick = null; plan = p; wahl = null; wandModusAus(); zeigeTafel(null); geaendert(); kameraAufAlles() }

// ---------- Geometrie (Grundriss in x und z) ----------
const flaeche = e => e.reduce((s, [x, z], i) => { const [a, b] = e[(i + 1) % e.length]; return s + x * b - a * z }, 0) / 2
const kanten = raum => raum.ecken.map(([x, z], i) => {
  const [a, b] = raum.ecken[(i + 1) % raum.ecken.length], l = Math.hypot(a - x, b - z) || 1e-6, dx = (a - x) / l, dz = (b - z) / l
  return { i, raum, x, z, l, dx, dz, nx: -dz, nz: dx }
})
// Heizkörper hängen fest an der Wand ihres Raums. Sie liegen mit in raum.luecken, machen aber kein Loch.
// Türen und Fenster gehören zu einem Raum, gelten aber auch für den Nachbarraum an derselben Wand.
// Liefert alle Lücken eines Raums: { o: Lücke, von: Raum, wand, bei } mit der Lage aus Sicht dieses Raums.
function alleLuecken(raum, raeume = plan.raeume) {
  const liste = raum.luecken.map(o => ({ o, von: raum, wand: o.wand, bei: o.bei })), ks = kanten(raum)
  for (const n of raeume) if (n !== raum && n.luecken.length) { const nk = kanten(n); for (const o of n.luecken) {
    if (o.art === 'heizung') continue
    const q = nk[o.wand], x = q.x + q.dx * o.bei, z = q.z + q.dz * o.bei
    for (const k of ks) {
      const bei = (x - k.x) * k.dx + (z - k.z) * k.dz, ab = (x - k.x) * k.nx + (z - k.z) * k.nz
      if (k.dx * q.dx + k.dz * q.dz > -0.98 || Math.abs(ab) > 0.4 || bei < 0.1 || bei > k.l - 0.1 || liste.some(l => l.von === raum && l.o.art !== 'heizung' && l.wand === k.i && Math.abs(l.bei - bei) < (l.o.w + o.w) / 2)) continue
      liste.push({ o, von: n, wand: k.i, bei }); break
    }
  } }
  return liste
}
// Haben zwei Räume dieselbe Tür doppelt (zum Beispiel von beiden Seiten gescannt), bleibt nur eine übrig
function doppelteWeg(raeume) {
  raeume.forEach((r, i) => { r.luecken = r.luecken.filter(o => { if (o.art === 'heizung') return true; const k = kanten(r)[o.wand], x = k.x + k.dx * o.bei, z = k.z + k.dz * o.bei; return !raeume.slice(0, i).some(n => n.luecken.some(u => { if (u.art === 'heizung') return false; const q = kanten(n)[u.wand]; return k.dx * q.dx + k.dz * q.dz < -0.95 && Math.hypot(x - q.x - q.dx * u.bei, z - q.z - q.dz * u.bei) < 0.5 })) }) })
}
// Heizkörper eines Raums als Körper mit Maßen und Ort, wie ein Möbel
const heizungen = raum => raum.luecken.filter(o => o.art === 'heizung').map(o => { const k = kanten(raum)[o.wand]; return { m: { w: o.w, d: o.t, h: o.h }, s: { x: k.x + k.dx * o.bei + k.nx * o.t / 2, z: k.z + k.dz * o.bei + k.nz * o.t / 2, r: Math.atan2(k.nx, k.nz), y: o.y } } })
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
// Möbel, die kein einfacher Quader sind: ihre Teile als [x, z, y, Breite, Tiefe, Höhe] ab der Mitte am Boden.
// So passt ein Tisch in die freie Ecke eines Ecksofas und unter die überstehende Hantelstange.
const sofaTiefe = m => Math.min(0.95, m.d * 0.6, m.w * 0.45), plattenTiefe = m => Math.min(0.7, m.d * 0.6), ecke = m => m.opt.seite === 'links' || m.opt.form === 'links' ? -1 : 1
function rackMasse({ w, d, h, opt }) { // Verhältnisse vom echten Rack: Stange 200, Fuß 142 x 122, Rahmen 114 x 81, Höhe 215, Griffe 33 cm
  const voll = opt.stange === 'ja' ? w : w / 0.71
  return { voll, px: voll * 0.285, pz: d * 0.332, fuss: voll * 0.71, y: h * { tief: 0.46, mitte: 0.6, hoch: 0.7 }[opt.ablage], griff: voll * 0.165 }
}
function schirmMasse({ w, d, opt }) { // Anzahl, Breite je Bildschirm und Mitte der ganzen Reihe
  const n = { 0: 0, tv: 1, breit: 1 }[opt.schirm] ?? +opt.schirm, b = { tv: Math.min(1.1, w * 0.85), breit: Math.min(0.82, w * 0.85) }[opt.schirm] ?? Math.min(0.6, w / Math.max(1, n) * 0.95)
  return { n, b, hoch: b * (opt.schirm === 'breit' ? 0.44 : 0.6), x: { links: -1, mitte: 0, rechts: 1 }[opt.lage] * Math.max(0, (w - n * b) / 2 - 0.06), z: -d / 2 + 0.13 }
}
// Höhe der Katzenbrücke an der Stelle t (0 = links, 1 = rechts), 0 bis 1
const brueckenhoehe = (m, t) => m.opt.form === 'durch' ? (2 * t - 1) ** 2 : (1 + Math.cos(Math.PI * (m.opt.form === 'links' ? 1 - t : t))) / 2
// Selbst gebautes Sofa und Sessel: Sitz mit Armlehnen, dahinter die schmalere, schräge Lehne
const bauform = m => [[0, m.d * 0.113, 0, m.w, m.d * 0.774, m.h * 0.61], [0, -m.d * 0.387, 0, m.w - 0.25, m.d * 0.226, m.h]]
const FORM = {
  haengeregal: m => [[0, 0, m.h * 0.2, m.w, m.d, 0.02]], wandregal3: m => [[0, 0, m.h - 0.02, m.w, m.d, 0.02], [0, -m.d * 0.45, 0, m.w * 0.7, m.d * 0.1, m.h]],
  garderobe: m => m.opt.jacken === 'nein' ? [[0, 0, m.h - 0.14, m.w, m.d, 0.14]] : [[0, 0, 0, m.w, m.d, m.h]],
  katzenbruecke: m => [0, 1, 2, 3, 4, 5].map(i => { const a = brueckenhoehe(m, i / 6), b = brueckenhoehe(m, (i + 1) / 6), hub = m.h - 0.04; return [((i + 0.5) / 6 - 0.5) * m.w, 0, Math.min(a, b) * hub, m.w / 6, m.d, Math.abs(a - b) * hub + 0.04] }),
  katzendoppel: m => { const e = m.opt.seite === 'links' ? -1 : 1; return [[-e * m.w * 0.19, 0, 0, m.w * 0.62, m.d, 0.04], [e * m.w * 0.19, 0, m.h - 0.04, m.w * 0.62, m.d, 0.04], [0, 0, 0, 0.09, 0.09, m.h]] },
  ecksofa: m => { const t = sofaTiefe(m); return [[0, -(m.d - t) / 2, 0, m.w, t, m.h], [ecke(m) * (m.w - t) / 2, 0, 0, t, m.d, m.h]] },
  bausofa: bauform, bausessel: bauform,
  pctisch: m => { const t = m.opt.form === 'gerade' ? m.d : plattenTiefe(m), l = [[0, -(m.d - t) / 2, 0, m.w, t, m.h]]; if (t < m.d) l.push([ecke(m) * (m.w - t) / 2, 0, 0, t, m.d, m.h]); const k = schirmMasse(m); if (k.n) l.push([k.x, k.z, m.h, k.n * k.b, 0.22, k.hoch + 0.1]); if (m.opt.rechner === 'oben') l.push([(m.opt.seite === 'links' ? -1 : 1) * (m.w / 2 - 0.16), -m.d / 2 + 0.25, m.h, 0.23, 0.45, 0.46]); return l },
  squatrack: m => { const k = rackMasse(m), l = [[0, 0, 0, k.px * 2, m.d, 0.08], [0, 0, 0, k.px * 2, k.pz * 2, m.h], [0, -k.pz + 0.03, 0, k.fuss, 0.08, 0.08], [0, k.pz - 0.2, 0, k.fuss, 0.08, 0.08]]; if (m.opt.stange === 'ja') l.push(m.opt.scheiben === 'ja' ? [0, -k.pz + 0.09, k.y - 0.225, m.w, 0.45, 0.45] : [0, -k.pz + 0.09, k.y - 0.03, m.w, 0.06, 0.06]); if (m.opt.dip !== 'nein') l.push([(m.opt.dip === 'links' ? -1 : 1) * (k.px + k.griff / 2), 0, m.h * 0.45, k.griff, k.pz * 2, 0.06]); return l },
}
const teile = (m, s) => { const f = FORM[m.typ]?.(m); if (!f) return [{ m, s }]; const a = achsen(s.r); return f.map(([x, z, y, w, d, h]) => ({ m: { w, d, h }, s: { x: s.x + x * a.xx + z * a.zx, z: s.z + x * a.xz + z * a.zz, y: s.y + y, r: s.r } })) }
// Tiefste Überschneidung zweier Möbel, Teil für Teil und nur dort, wo sie auf gleicher Höhe sind
function stoss(m1, s1, m2, s2) {
  let best = null
  for (const a of teile(m1, s1)) for (const b of teile(m2, s2)) if (hoehenTreffen(a.m, a.s, b.m, b.s)) { const u = ueberlappt(a.m, a.s, b.m, b.s); if (u && !(best?.tief >= u.tief)) best = u }
  return best
}
const hoehenTreffen = (m1, s1, m2, s2) => Math.min(s1.y + m1.h, s2.y + m2.h) - Math.max(s1.y, s2.y) > 0.015

function warnungen(m, s) {
  const w = [], raum = raumBei(s.x, s.z)
  if (!raum) return ['Steht außerhalb der Räume']
  const passt = t => { const rand = umriss({ w: Math.max(0.01, t.m.w - 0.04), d: Math.max(0.01, t.m.d - 0.04) }, t.s); return rand.every((p, i) => { const q = rand[(i + 1) % 4]; return drin(raum.ecken, ...p) && drin(raum.ecken, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2) }) }
  if (!teile(m, s).every(passt)) w.push('Ragt in die Wand')
  if (s.y + m.h > raum.h + 0.005) w.push('Ist höher als der Raum')
  for (const n of plan.moebel) { const t = steht()[n.id]; if (n !== m && t && (stoss(m, s, n, t)?.tief ?? 0) > 0.01) w.push('Überschneidet sich mit ' + n.name) }
  for (const h of heizungen(raum)) if ((stoss(m, s, h.m, h.s)?.tief ?? 0) > 0.01) w.push('Überschneidet sich mit der Heizung')
  if (s.y < 1.9 && m.h > 0.03) for (const { o, wand, bei } of alleLuecken(raum)) if (o.art === 'tuer' || o.art === 'durchgang') {
    const k = kanten(raum)[wand]
    const t = Math.min(o.w, 0.8), zone = { w: o.w - 0.04, d: t, h: 1.9 }, ort = { y: 0, x: k.x + k.dx * bei + k.nx * t / 2, z: k.z + k.dz * bei + k.nz * t / 2, r: Math.atan2(k.nx, k.nz) }
    if ((stoss(m, s, zone, ort)?.tief ?? 0) > 0.02) w.push(o.art === 'tuer' ? 'Steht vor einer Tür' : 'Steht im Durchgang')
  }
  return [...new Set(w)]
}

// Schiebt ein Möbel bündig an nahe Wände und Nachbarn. Beim Anlegen dreht es sich parallel zur Wand.
function einrasten(m, s, ohne = []) {
  if (m.frei) return // Schalter „Einrasten“ an diesem Möbel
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
  for (const n of plan.moebel) { const t = steht()[n.id]; if (n === m || !t || ohne.includes(n.id)) continue; const u = stoss(m, s, n, t); if (u && u.tief < 0.12) { s.x += u.rx * u.tief; s.z += u.rz * u.tief } }
  anWaende()
  for (const h of heizungen(raum)) { const u = stoss(m, s, h.m, h.s); if (u && u.tief < 0.25) { s.x += u.rx * u.tief; s.z += u.rz * u.tief } }
}
// Höhe der Fläche, auf der etwas stehen kann, sonst null
const deckel = (n, s) => n.platz === 'boden' ? (n.h > 0.03 ? s.y + n.h : null) : n.platz === 'wand' && BRETT[n.typ] ? s.y + BRETT[n.typ](n) : null
const flaechen = m => plan.moebel.filter(n => n !== m && steht()[n.id]).map(n => ({ n, s: steht()[n.id], y: deckel(n, steht()[n.id]) })).filter(a => a.y !== null)
// Ohne wunsch auf das Möbel am Boden, mit wunsch auf die nächstliegende Fläche, auch auf ein Wandregal
function ablageHoehe(m, s, wunsch = 0) {
  const hier = flaechen(m).filter(a => drin(umriss(a.n, a.s), s.x, s.z)), unten = Math.max(0, ...hier.filter(a => a.n.platz === 'boden').map(a => a.y))
  return [unten, ...hier.filter(a => a.n.platz === 'wand' && a.y > unten).map(a => a.y)].sort((a, b) => Math.abs(a - wunsch) - Math.abs(b - wunsch))[0]
}
function anWand(m, s, k, t, y) {
  t = klemm(t, Math.min(m.w, k.l) / 2, k.l - Math.min(m.w, k.l) / 2)
  Object.assign(s, { x: k.x + k.dx * t + k.nx * m.d / 2, z: k.z + k.dz * t + k.nz * m.d / 2, r: Math.atan2(k.nx, k.nz), y: klemm(y, 0, Math.max(0, k.raum.h - m.h)) })
}
const wandStelle = (m, s) => naechsteWand(s.x, s.z, kanten(raumBei(s.x, s.z) ?? plan.raeume[0]))
const naechsteWand = (x, z, waende) => waende.map(k => { const t = klemm((x - k.x) * k.dx + (z - k.z) * k.dz, 0, k.l); return { k, t, ab: Math.hypot(x - k.x - k.dx * t, z - k.z - k.dz * t) } }).sort((a, b) => a.ab - b.ab)[0]

function hinstellen(m, raum) {
  raum ??= raumVon(wandblick?.raum) ?? raumVon(wahl?.art === 'raum' ? wahl.id : null) ?? raumBei(blick.x, blick.z) ?? plan.raeume[0]
  if (!raum) return melde('Leg zuerst einen Raum an.')
  const [mx, mz] = mitte(raum), s = { x: mx, z: mz, r: 0, y: 0 }
  if (m.platz === 'wand') {
    const hoch = m.typ === 'garderobe' ? 0.7 : m.typ === 'taschen' ? 1.1 : 1.3
    const vorne = k => wandblick?.raum === raum.id && wandblick.i === k.i, ks = kanten(raum).sort((a, b) => vorne(b) - vorne(a) || b.l - a.l); anWand(m, s, ks[0], ks[0].l / 2, hoch)
    const offen = alleLuecken(raum), davor = (k, p) => offen.some(l => l.wand === k.i && Math.abs((p.x - k.x) * k.dx + (p.z - k.z) * k.dz - l.bei) < (m.w + l.o.w) / 2 && p.y < l.o.y + l.o.h && p.y + m.h > l.o.y) // nicht vor Fenster und Türen
    wand: for (const k of ks) for (let i = 0; i * 0.1 < k.l; i++) { const p = {}; anWand(m, p, k, k.l / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.2, hoch); if (!davor(k, p) && !warnungen(m, p).length) { Object.assign(s, p); break wand } }
  } else {
    suche: for (let ring = 0; ring < 14; ring++) for (let i = 0; i < Math.max(1, ring * 8); i++) {
      const w = i / Math.max(1, ring * 8) * 2 * Math.PI, p = { x: mx + Math.cos(w) * ring * 0.25, z: mz + Math.sin(w) * ring * 0.25, r: 0, y: 0 }
      if (!warnungen(m, p).length) { Object.assign(s, p); break suche }
    }
    if (m.platz === 'oben') { // am liebsten gleich auf ein Möbel im Raum
      s.y = ablageHoehe(m, s)
      moebelsuche: for (const { n, s: t, y } of flaechen(m)) { if (raumBei(t.x, t.z) !== raum || (n.platz === 'boden' && (n.h < 0.35 || n.h > 1.3 || !ABSTELLEN.includes(n.typ)))) continue
        const a = achsen(t.r), vor = Math.max(0, (m.d - n.d) / 2); for (const u of [0, 0.3, -0.3, 0.15, -0.15, 0.4, -0.4]) { const p = { x: t.x + a.xx * u * n.w + a.zx * vor, z: t.z + a.xz * u * n.w + a.zz * vor, r: t.r, y }; if (m.w / 2 + Math.abs(u) * n.w < n.w / 2 + 0.05 && !warnungen(m, p).length) { Object.assign(s, p); break moebelsuche } } }
    }
  }
  steht()[m.id] = s; wahl = { art: 'moebel', id: m.id }; geaendert(); zeigeTafel('moebelstueck'); insBild(s)
}

// ---------- 3D-Ansicht ----------
const maler = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true })
maler.shadowMap.enabled = true
maler.shadowMap.type = THREE.PCFShadowMap
const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(38, 1, 0.1, 200)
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
function baueMoebel(moebelstueck) {
  const { typ, w, d, h, farbe, opt } = moebelstueck
  const g = new THREE.Group(), f = stoff(farbe), t = stoff(dunkel(farbe)), l = stoff(hell(farbe)), metall = stoff('#5b6468', { roughness: 0.5 })
  const q = (...a) => quader(g, ...a), beine = (b, bis, m) => { for (const x of [-1, 1]) for (const z of [-1, 1]) q(b, bis, b, x * (w - b) / 2, 0, z * (d - b) / 2, m) }
  const fronten = (sp, ze, y0 = 0.05) => { for (let i = 0; i < sp; i++) for (let j = 0; j < ze; j++) { const bw = w / sp, bh = (h - y0 - 0.02) / ze; q(bw - 0.012, bh - 0.012, 0.012, -w / 2 + bw * (i + 0.5), y0 + bh * j + 0.006, d / 2 - 0.006, l); q(ze > 1 ? bw * 0.3 : 0.015, ze > 1 ? 0.015 : Math.min(0.2, bh * 0.4), 0.012, -w / 2 + bw * (i + 0.5) + (ze > 1 ? 0 : (i % 2 ? -1 : 1) * bw * 0.4), y0 + bh * (j + 0.5), d / 2 + 0.004, metall) } }
  const chrom = stoff('#c9ced1', { roughness: 0.25, metalness: 0.5 }), schwarz = stoff('#23262a', { roughness: 0.6 })
  // Weiches Polster mit runden Kanten, neigt sich um kipp nach hinten
  const weich = (b, ho, ti, x, y, z, m, kipp = 0, rund = 0.045) => { const k = new THREE.Mesh(new RoundedBoxGeometry(b, ho, ti, 3, Math.min(rund, b * 0.45, ho * 0.45, ti * 0.45)), m); k.position.set(x, y + ho / 2, z); k.rotation.x = kipp; k.castShadow = k.receiveShadow = true; g.add(k); return k }
  const stab = (a, b, r, m) => { const p = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(p), k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 12), m); k.position.copy(p).addScaledVector(v, 0.5); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); k.castShadow = true; g.add(k); return k }
  const drehfuss = (r, y, m) => { for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 + Math.PI / 2, x = Math.cos(a) * r, z = Math.sin(a) * r; stab([0, 0.13, 0], [x, 0.075, z], 0.017, m); const rad = rolle(g, 0.032, 0.032, 0.045, 0, 0, 0, schwarz); rad.position.set(x, 0.033, z); rad.rotation.set(Math.PI / 2, 0, a) } rolle(g, 0.028, 0.028, y - 0.1, 0, 0.1, 0, m) }
  const schirm = (b, ho, x, z, dreh, y0) => { const k = new THREE.Group(); quader(k, 0.2, 0.012, 0.18, 0, 0, 0, schwarz); quader(k, 0.04, 0.14, 0.03, 0, 0, -0.03, schwarz); quader(k, b, ho, 0.03, 0, 0.1, 0, schwarz); quader(k, b - 0.025, ho - 0.025, 0.004, 0, 0.1125, 0.016, stoff('#30505c', { roughness: 0.25 })); k.position.set(x, y0, z); k.rotation.y = dreh; g.add(k) }
  const sisal = stoff('#d8c7a0'), loch = stoff('#191a1d'), seil = stoff('#cfc3a5')
  const bogen = (x, y, z, b, ho) => { const form = new THREE.Shape(); form.moveTo(-b / 2, 0); form.lineTo(-b / 2, ho - b / 2); form.absarc(0, ho - b / 2, b / 2, Math.PI, 0, true); form.lineTo(b / 2, 0); const k = new THREE.Mesh(new THREE.ShapeGeometry(form), loch); k.position.set(x, y, z); g.add(k); const ring = new THREE.Mesh(new THREE.TorusGeometry(b / 2, 0.007, 6, 20, Math.PI), seil); ring.position.set(x, y + ho - b / 2, z); g.add(ring) }
  // Bahn aus kurzen Stücken entlang einer Kurve, für Hängebrücke und Mulde
  const bahn = (hoehe, dick, stuecke) => { for (let i = 0; i < stuecke; i++) { const x0 = (i / stuecke - 0.5) * w, x1 = ((i + 1) / stuecke - 0.5) * w, y0 = hoehe(i / stuecke), y1 = hoehe((i + 1) / stuecke), k = q(Math.hypot(x1 - x0, y1 - y0) + 0.012, dick, d, (x0 + x1) / 2, (y0 + y1) / 2, 0, f); k.rotation.z = Math.atan2(y1 - y0, x1 - x0) } }
  const winkel = (x, y, ho) => { q(0.022, ho, 0.008, x, y, -d / 2 + 0.004, schwarz); stab([x, y + 0.01, -d / 2 + 0.01], [x, y + ho, d * 0.1], 0.006, schwarz) } // kleine Halterung unter einem Brett
  // Schrank aus Brettern: Außenkorpus, dann Türen, Schubladen und offene Fächer nach Spalten
  const korpus = () => { const b = 0.02; for (const x of [-1, 1]) q(b, h, d, x * (w - b) / 2, 0, 0, f); q(w, b, d, 0, h - b, 0, f); q(w - 2 * b, 0.05, d - 0.02, 0, 0, -0.01, f); q(w - 2 * b, h - b, 0.008, 0, 0, -d / 2 + 0.004, t) }
  const tuer = (x0, x1, griff) => { q(x1 - x0 - 0.006, h - 0.075, 0.018, (x0 + x1) / 2, 0.052, d / 2 - 0.009, l0); q(0.014, Math.min(0.16, h * 0.3), 0.02, griff > 0 ? x1 - 0.05 : x0 + 0.05, h * 0.45, d / 2 + 0.008, schwarz) }
  const faecher = (x0, x1, y0, n) => { q(0.018, h - 0.02, d - 0.01, x0, 0, -0.005, f); q(0.018, h - 0.02, d - 0.01, x1, 0, -0.005, f); for (let i = 0; i <= n; i++) if (i || y0 > 0.1) q(x1 - x0, 0.018, d - 0.02, (x0 + x1) / 2, y0 + (h - 0.02 - y0) * i / (n + 1), -0.01, f) }
  const l0 = stoff('#' + new THREE.Color(farbe).multiplyScalar(1.12).getHexString())
  const schuh = (x, y, z, ti, hoch, bunt, sohle) => { const b = ti * 0.36; weich(b, 0.026, ti, x, y, z, sohle, 0, 0.012); weich(b * 0.94, 0.055, ti * 0.94, x, y + 0.022, z, bunt, 0, 0.026); weich(b * 0.86, hoch - 0.03, ti * 0.46, x, y + 0.03, z - ti * 0.24, bunt, 0, 0.025); rolle(g, b * 0.3, b * 0.3, 0.003, x, y + hoch - 0.001, z - ti * 0.24, loch) }
  switch (typ) {
    case 'schuhregal': {
      const b = 0.032, ebenen = [0.1, 0.1 + (h - 0.16) / 2, h - 0.06], bunt = ['#e9e6df', '#23262a', '#8a8d86', '#dba5a3', '#5f6b4c', '#f1f0ec', '#6b4a35'].map(c => stoff(c))
      for (const x of [-1, 1]) { for (const z of [-1, 1]) q(b, h, b, x * (w - b) / 2, 0, z * (d - b) / 2, f); for (const y of ebenen) q(b * 0.7, b, d - b, x * (w - b) / 2, y - b - 0.004, 0, f) }
      const n = Math.max(1, Math.floor((w - 0.08) / 0.24)), ti = Math.min(0.27, d * 0.86)
      ebenen.forEach((y, e) => { for (const z of [-0.36, -0.12, 0.12, 0.36]) stab([-w / 2 + b, y - 0.008, z * d], [w / 2 - b, y - 0.008, z * d], 0.007, metall); if (opt.schuhe !== 'nein') for (let i = 0; i < n; i++) for (const s of [-1, 1]) schuh((i - (n - 1) / 2) * (w - 0.08) / n + s * ti * 0.2, y, 0, ti, e === 2 && i === 0 ? 0.2 : 0.1, bunt[(i * 2 + e * 3) % 7], e === 1 ? schwarz : stoff('#f4f1ea')) }); break }
    case 'stiefel': for (const s of [-1, 1]) { schuh(s * w * 0.24, 0, s * d * 0.03, d * 0.92, h - 0.02, f, stoff('#8a6a48')); weich(d * 0.33, 0.04, d * 0.46, s * w * 0.24, h - 0.045, s * d * 0.03 - d * 0.22, stoff('#4a2a22'), 0, 0.02) } break
    case 'garderobe': {
      q(w, 0.12, 0.022, 0, h - 0.13, -d / 2 + 0.011, f); const n = Math.max(2, Math.round(w / 0.24)), xs = [...Array(n)].map((_, i) => ((i + 0.5) / n - 0.5) * w)
      for (const x of xs) { stab([x, h - 0.05, -d / 2 + 0.02], [x, h - 0.05, -d / 2 + 0.1], 0.007, f); stab([x, h - 0.05, -d / 2 + 0.1], [x, h - 0.005, -d / 2 + 0.115], 0.007, f) }
      if (opt.jacken === 'nein') break
      const arten = [['#23262a', '#7a6547', 0.8], ['#efeae0', '#efeae0', 0.86], ['#1f2125', '#1f2125', 0.93]]
      xs.forEach((x, i) => { const k = new THREE.Group(), da = g.children.length, z0 = -d / 2 + 0.14
        if (i === n - 1) { // Rucksack am letzten Haken
          const gelb = stoff('#e2b11f'); weich(0.27, h * 0.36, 0.15, 0, h * 0.58, z0 + 0.02, gelb, 0, 0.06); weich(0.22, h * 0.17, 0.08, 0, h * 0.6, z0 + 0.1, gelb, 0, 0.035); weich(0.25, h * 0.09, 0.15, 0, h * 0.88, z0 + 0.02, gelb, 0, 0.04); for (const s of [-1, 1]) q(0.022, h * 0.32, 0.004, s * 0.07, h * 0.61, z0 + 0.142, schwarz)
        } else { const [o, u, lang] = arten[i % 3], ob = stoff(o), un = stoff(u), l = h * lang, y0 = h - 0.03 - l
          weich(0.29, l * 0.58, 0.13, 0, y0, z0, un, 0, 0.045); weich(0.27, l * 0.4, 0.14, 0, y0 + l * 0.48, z0, ob, 0, 0.055); weich(0.17, l * 0.24, 0.15, 0, y0 + l * 0.77, z0 + 0.01, ob, 0, 0.07); if (i % 3 === 1) weich(0.19, l * 0.23, 0.07, 0, y0 + l * 0.73, z0 + 0.075, stoff('#faf8f2'), 0, 0.034)
          for (const s of [-1, 1]) { const a = weich(0.09, l * 0.68, 0.1, s * 0.15, y0 + l * 0.08, z0 + 0.03, ob, 0, 0.04); a.rotation.z = s * 0.06 } stab([0, y0 + 0.03, z0 + 0.067], [0, y0 + l * 0.5, z0 + 0.068], 0.004, metall) }
        for (const c of g.children.slice(da)) k.add(c); k.position.x = x; k.scale.x = Math.min(1, w / n / 0.27); k.scale.z = Math.min(1, d / 0.34); k.position.z = (k.scale.z - 1) * d / 2; g.add(k) }); break }
    case 'staubsauger': { const blau = stoff('#2f3f8a'), gold = stoff('#c98a3b', { roughness: 0.4 }), z = -d * 0.12
      weich(w, 0.06, 0.1, 0, 0, z + 0.03, f, 0, 0.02); stab([0, 0.05, z], [0, h * 0.66, z], 0.018, blau); stab([0, h * 0.62, z], [0, h * 0.74, z], 0.03, f)
      rolle(g, 0.055, 0.05, h * 0.2, 0, h * 0.62, z + 0.09, stoff('#3a3d42', { roughness: 0.25 })); rolle(g, 0.06, 0.056, h * 0.035, 0, h * 0.82, z + 0.09, gold); rolle(g, 0.045, 0.055, h * 0.09, 0, h * 0.855, z + 0.09, blau); rolle(g, 0.05, 0.05, h * 0.045, 0, h * 0.945, z + 0.09, schwarz)
      stab([0, h * 0.72, z], [0, h * 0.95, z - 0.03], 0.017, f); stab([0, h * 0.95, z - 0.03], [0, h * 0.92, z + 0.06], 0.015, f); weich(0.06, h * 0.12, 0.06, 0, h * 0.7, z - 0.03, schwarz, 0, 0.012); break }
    case 'wischeimer': { const e = Math.min(0.26, h), gelb = stoff('#f0cf1c'); weich(w * 0.94, e, d * 0.96, 0, 0, 0, f, 0, 0.04); weich(w, 0.02, d, 0, e - 0.025, 0, gelb, 0, 0.009); q(w * 0.84, 0.004, d * 0.88, 0, e - 0.002, 0, stoff('#161c2e')); rolle(g, w * 0.36, w * 0.32, 0.05, 0, e - 0.02, d * 0.22, chrom); rolle(g, w * 0.32, w * 0.32, 0.004, 0, e + 0.03, d * 0.22, loch)
      const mop = stoff('#f1ece0'); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; stab([0, e + 0.07, -d * 0.2], [Math.cos(a) * w * 0.4, e + 0.012 + 0.02 * (i % 2), -d * 0.2 + Math.sin(a) * w * 0.4], 0.017, mop) } if (h > 0.4) { rolle(g, 0.035, 0.07, 0.05, 0, e + 0.05, -d * 0.2, f); stab([0, e + 0.09, -d * 0.2], [0, h, -d * 0.2], 0.012, chrom); stab([0, h - 0.2, -d * 0.2], [0, h, -d * 0.2], 0.015, f) } break }
    case 'koffer': weich(w, h * 0.86, d, 0, h * 0.075, 0, f, 0, 0.055); for (let i = 0; i < 5; i++) for (const z of [-1, 1]) weich(0.012, h * 0.7, 0.01, (i - 2) * w * 0.17, h * 0.15, z * d / 2, t, 0, 0.004); q(w * 1.002, h * 0.78, 0.008, 0, h * 0.115, 0, t); for (const x of [-1, 1]) { for (const z of [-1, 1]) { const rad = rolle(g, h * 0.036, h * 0.036, 0.03, 0, 0, 0, schwarz); rad.rotation.z = Math.PI / 2; rad.position.set(x * w * 0.38, h * 0.037, z * d * 0.32) } stab([x * w * 0.2, h * 0.92, -d * 0.3], [x * w * 0.2, h - 0.012, -d * 0.3], 0.007, chrom) } q(w * 0.46, 0.022, 0.026, 0, h - 0.022, -d * 0.3, schwarz); break
    case 'skateboards': for (const [z, kipp, unten] of [[-d * 0.2, -0.05, '#c98a3b'], [d * 0.16, -0.07, '#b0573c']]) { const k = new THREE.Group(), form = new THREE.Shape(), a = w / 2; form.absarc(0, a, a, Math.PI, 2 * Math.PI); form.absarc(0, h * 0.985 - a, a, 0, Math.PI)
      for (const [dick, zz, m] of [[0.004, 0.008, f], [0.008, 0, stoff(unten)]]) { const brett = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: dick, bevelEnabled: false }), m); brett.position.z = zz; brett.castShadow = true; k.add(brett) }
      for (const y of [0.22, 0.78]) { quader(k, w * 0.5, 0.03, 0.03, 0, h * y, -0.018, metall); for (const x of [-1, 1]) { const rad = rolle(k, 0.024, 0.024, 0.03, 0, 0, 0, stoff('#f1ece0')); rad.rotation.z = Math.PI / 2; rad.position.set(x * w * 0.36, h * y + 0.015, -0.03) } } k.position.z = z; k.rotation.x = kipp; g.add(k) } break
    case 'ventilator': { const b = w * 0.56; rolle(g, w * 0.46, w * 0.5, 0.025, 0, 0, 0, f); rolle(g, 0.04, 0.05, 0.04, 0, 0.02, 0, f); weich(b, h - 0.05, d * 0.52, 0, 0.05, 0, f, 0, 0.07); q(b * 0.62, h * 0.66, 0.006, 0, h * 0.13, d * 0.26, loch); const n = Math.round(h * 0.66 / 0.028); for (let i = 0; i < n; i++) q(b * 0.62, 0.006, 0.01, 0, h * 0.135 + i * 0.028, d * 0.262, f); q(0.012, h * 0.66, 0.012, 0, h * 0.13, d * 0.263, f); for (let i = 0; i < 4; i++) q(0.014, 0.022, 0.012, (i - 1.5) * 0.024, h * 0.9, d * 0.262, t); { const knopf = rolle(g, 0.014, 0.014, 0.02, 0, 0, 0, t); knopf.rotation.x = Math.PI / 2; knopf.position.set(0, h * 0.85, d * 0.265) } break }
    case 'waeschestaender2': for (const [z, y0, y1, b] of [[-d * 0.36, 0.08, h - 0.012, w * 0.96], [0, 0.012, h * 0.7, w * 0.8], [d * 0.36, 0.14, h * 0.62, w * 0.96]]) { for (const x of [-1, 1]) stab([x * b / 2, y0, z], [x * b / 2, y1, z], 0.011, f); for (const y of [y0, y1]) stab([-b / 2, y, z], [b / 2, y, z], 0.011, f); if (z) for (let i = 1; i < 8; i++) stab([(i / 8 - 0.5) * b, y0, z], [(i / 8 - 0.5) * b, y1, z], 0.004, f); if (z) for (let i = 1; i < 4; i++) stab([-b / 2, y0 + (y1 - y0) * i / 4, z], [b / 2, y0 + (y1 - y0) * i / 4, z], 0.004, f) } break
    case 'massageliege1': for (const z of [-1, 1]) { weich(w, h - 0.02, d * 0.36, 0, 0.02, z * d * 0.31, f, 0, 0.035); q(w * 0.96, h - 0.06, d * 0.1, 0, 0.04, z * d * 0.08, stoff('#a9794b')) } for (const x of [-1, 1]) { for (const z of [-1, 1]) q(0.03, 0.02, 0.03, x * w * 0.4, 0, z * d * 0.3, schwarz); q(0.012, 0.05, d * 0.24, x * w * 0.25, h - 0.06, 0, chrom) } { const griff = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 20), schwarz); griff.scale.y = 0.6; griff.position.set(0, h * 0.55, d / 2 - 0.002); g.add(griff) } break
    case 'massageliege2': { const kopf = Math.min(0.28, d * 0.16), lang = d - kopf, z0 = kopf / 2, holz = stoff('#a9794b'); for (const s of [-1, 1]) { weich(w, 0.07, lang / 2 - 0.004, 0, h - 0.07, z0 + s * lang / 4, f, 0, 0.03); q(w * 0.94, 0.07, lang / 2 - 0.03, 0, h - 0.14, z0 + s * lang / 4, holz); for (const x of [-1, 1]) { stab([x * w * 0.42, h - 0.1, z0 + s * lang * 0.42], [x * w * 0.46, 0.012, z0 + s * lang * 0.46], 0.017, holz); stab([x * w * 0.42, h - 0.1, z0 + s * lang * 0.12], [x * w * 0.46, 0.012, z0 + s * lang * 0.08], 0.017, holz); stab([x * w * 0.44, h * 0.32, z0 + s * lang * 0.44], [x * w * 0.43, h * 0.75, z0 + s * lang * 0.1], 0.005, metall) } stab([-w * 0.44, h * 0.3, z0 + s * lang * 0.445], [w * 0.44, h * 0.3, z0 + s * lang * 0.445], 0.012, holz) }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(kopf * 0.33, kopf * 0.15, 12, 28), f); ring.rotation.x = Math.PI / 2; ring.scale.set(1.1, 1, 0.8); ring.position.set(0, h - 0.035, -d / 2 + kopf * 0.49); ring.castShadow = true; g.add(ring); break }
    case 'boxen': { const n = Math.max(1, Math.round(h / 0.18)), ho = h / n, glas = stoff(farbe, { transparent: true, opacity: 0.42, roughness: 0.2 }), bunt = ['#f0c02c', '#4a6fa5', '#e9e6df', '#b0573c', '#23262a', '#8fb6c4'].map(c => stoff(c)); for (let i = 0; i < n; i++) { const y = i * ho; for (let j = 0; j < 5; j++) weich(w * (0.2 + 0.05 * (j % 3)), ho * (0.3 + 0.12 * ((i + j) % 3)), d * 0.4, (j % 3 - 1) * w * 0.28, y + 0.012, (j < 3 ? -1 : 1) * d * 0.2, bunt[(i * 2 + j) % 6], 0, 0.015); weich(w * 0.94, ho * 0.86, d * 0.92, 0, y + 0.004, 0, glas, 0, 0.02).castShadow = false; weich(w, ho * 0.12, d, 0, y + ho * 0.87, 0, stoff(farbe, { transparent: true, opacity: 0.7 }), 0, 0.01) } break }
    case 'kleinteile': { q(w, h, d - 0.01, 0, 0, -0.005, f); const fach = stoff('#c3ced2', { roughness: 0.3 }), unten = h * 0.26; for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) q(w / 3 - 0.012, unten / 2 - 0.012, 0.012, (i - 1) * (w / 3 - 0.003), 0.008 + j * unten / 2, d / 2 - 0.007, stoff('#8d9aa3')); const n = Math.max(2, Math.round((h - unten) / 0.045)); for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) q(w / 4 - 0.009, (h - unten) / n - 0.009, 0.01, (i - 1.5) * (w / 4 - 0.002), unten + j * (h - unten) / n, d / 2 - 0.007, fach); break }
    case 'werkzeugkoffer': weich(w, h * 0.49, d - 0.03, 0, 0, -0.015, f, 0, 0.018); weich(w, h * 0.49, d - 0.03, 0, h * 0.51, -0.015, f, 0, 0.018); for (const x of [-1, 1]) { q(0.035, h * 0.4, 0.012, x * w * 0.3, h * 0.3, d / 2 - 0.028, stoff('#b0573c')); q(0.02, 0.022, 0.03, x * w * 0.14, h * 0.45, d / 2 - 0.02, schwarz) } weich(w * 0.32, 0.024, 0.02, 0, h * 0.45, d / 2 - 0.01, schwarz, 0, 0.009); break
    case 'karton': q(w, h, d, 0, 0, 0, f); q(w * 0.3, 0.002, d, 0, h, 0, l); q(w * 0.3, h * 0.16, 0.002, 0, h * 0.84, d / 2, l); q(w * 0.6, h * 0.12, 0.002, 0, h * 0.55, d / 2 + 0.001, t); break
    case 'taschen': { const tasche = (x, y, z, b, ho, ti, bunt, rand) => { weich(b, ho, ti, x, y, z, bunt, 0, 0.05); weich(b * 1.01, ho * 0.09, ti * 1.01, x, y + 0.004, z, rand, 0, 0.02); for (const s of [-1, 1]) { stab([x + s * b * 0.25, y + ho * 0.85, z + ti * 0.5], [x, h - 0.03, -d / 2 + 0.04], 0.008, rand) } }
      q(0.05, 0.05, 0.03, 0, h - 0.055, -d / 2 + 0.015, metall); tasche(-w * 0.17, h * 0.3, -d * 0.24, w * 0.62, h * 0.5, d * 0.42, stoff('#d9d23a'), stoff('#5c8a4a')); tasche(w * 0.1, 0, d * 0.12, w * 0.76, h * 0.6, d * 0.6, f, stoff('#c43d35')); weich(w * 0.6, h * 0.09, d * 0.46, w * 0.1, h * 0.55, d * 0.12, stoff('#f1ece0'), 0, 0.03); break }
    case 'wandregal3': { const grau = stoff('#c3c9cb', { roughness: 0.4 }), n = w > 1.3 ? 3 : 2; q(w, h - 0.02, d * 0.9, 0, 0, 0, stoff('#ffffff', { visible: false })) /* unsichtbare Greiffläche, das Brett allein ist zu dünn */; q(w, 0.02, d, 0, h - 0.02, 0, f); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * w * 0.68; q(0.022, h - 0.02, 0.005, x, 0, -d / 2 + 0.003, grau); q(0.022, 0.005, d * 0.8, x, h - 0.025, -d * 0.08, grau); stab([x, h * 0.18, -d / 2 + 0.008], [x, h - 0.026, d * 0.16], 0.006, grau) } break }
    case 'lampe2': { // schwarz und dünn, mit gebogenem Hals
      const x0 = -w / 2 + 0.1, kopfX = w / 2 - 0.05, l = new THREE.CatmullRomCurve3([[x0, 0.02], [x0, h * 0.55], [x0 + 0.005, h * 0.86], [x0 + (kopfX - x0) * 0.35, h - 0.012], [x0 + (kopfX - x0) * 0.75, h * 0.97], [kopfX - 0.05, h * 0.925]].map(p => new THREE.Vector3(p[0], p[1], 0)))
      rolle(g, 0.1, 0.105, 0.02, x0, 0, 0, f); const k = new THREE.Mesh(new THREE.TubeGeometry(l, 50, 0.008, 8), f); k.castShadow = true; g.add(k)
      stab([kopfX - 0.07, h * 0.932, 0], [kopfX + 0.04, h * 0.885, 0], 0.021, f); q(0.085, 0.004, 0.026, kopfX - 0.012, h * 0.885, 0, stoff('#fff3cf', { emissive: '#ffe9ad', emissiveIntensity: 0.9 })).rotation.z = -0.4; break }
    case 'lampe3': { const r = Math.min(w, d) / 2, n = Math.max(2, Math.round(h / 0.5)), leucht = stoff(farbe, { emissive: farbe, emissiveIntensity: 0.3 }); for (let i = 0; i < n; i++) { rolle(g, r * 0.96, r * 0.96, h / n - 0.012, 0, i * h / n + 0.006, 0, leucht); rolle(g, r, r, 0.012, 0, i * h / n, 0, metall) } rolle(g, r, r, 0.012, 0, h - 0.012, 0, metall); break }
    case 'tischlampe': { const r = Math.min(w, d) / 2, n = Math.round(h / 0.035); for (let i = 0; i < n; i++) rolle(g, r * (i % 2 ? 1 : 0.975), r * (i % 2 ? 1 : 0.975), h / n, 0, i * h / n, 0, i % 2 ? stoff(farbe, { emissive: farbe, emissiveIntensity: 0.3 }) : t); break }
    case 'pflanze2': { const r = Math.min(w, d) / 2, topf = h * 0.38; rolle(g, r * 0.55, r * 0.42, topf, 0, 0, 0, stoff('#f1f0ec')); for (let i = 0; i < 11; i++) { const a = i * 2.4, weit = r * (0.45 + 0.4 * (i % 3) / 2), k = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), i % 2 ? f : t); k.scale.set(r * 0.13, h * 0.24, r * 0.3); k.position.set(Math.cos(a) * weit * 0.6, topf + h * (0.24 + 0.12 * (i % 4) / 3), Math.sin(a) * weit * 0.6); k.rotation.set(Math.sin(a) * 0.6, -a, -Math.cos(a) * 0.6); k.castShadow = true; g.add(k) } break }
    case 'kissenhaufen': for (const [x, y, z, b, rx, ry, rz, bunt] of [[-0.25, 0.02, 0.05, 0.46, 0.05, 0.3, 0, farbe], [0.22, 0.02, 0.12, 0.46, 0, -0.35, 0.05, '#596046'], [0.02, 0.05, -0.24, 0.44, -0.12, 0.1, 0, '#4b5058'], [-0.12, 0.34, -0.02, 0.44, 0.12, 0.7, 0.1, '#2f3a4c'], [0.17, 0.36, -0.06, 0.4, -0.1, -0.5, -0.14, '#8e4d5c'], [0.0, 0.66, 0, 0.38, 0.08, 0.2, 0.06, '#d9b6b4']]) weich(w * b, h * 0.3, d * b, x * w, y * h, z * d, stoff(bunt), 0, 0.09).rotation.set(rx, ry, rz); break
    case 'teddy': {
      const bauch = stoff('#e3cda6'), kugel = (rx, ry, rz, x, y, z, m) => { const k = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m); k.scale.set(rx * w, ry * h, rz * d); k.position.set(x * w, y * h, z * d); k.castShadow = k.receiveShadow = true; g.add(k) }
      kugel(0.27, 0.27, 0.27, 0, 0.29, -0.12, f); kugel(0.18, 0.19, 0.1, 0, 0.29, 0.09, bauch); kugel(0.25, 0.21, 0.24, 0, 0.71, -0.1, f); kugel(0.11, 0.08, 0.1, 0, 0.66, 0.13, bauch); kugel(0.035, 0.022, 0.03, 0, 0.69, 0.225, schwarz)
      for (const s of [-1, 1]) { kugel(0.085, 0.075, 0.05, s * 0.2, 0.9, -0.12, f); kugel(0.026, 0.02, 0.022, s * 0.1, 0.76, 0.105, schwarz); kugel(0.1, 0.16, 0.11, s * 0.3, 0.42, -0.02, f); kugel(0.13, 0.11, 0.24, s * 0.25, 0.12, 0.22, f); kugel(0.09, 0.075, 0.02, s * 0.25, 0.12, 0.455, bauch) } break }
    case 'konsole1': weich(w, h, d, 0, 0, 0, f, 0, 0.02); q(w * 0.3, h * 0.84, 0.004, 0, h * 0.08, d / 2, schwarz); q(0.004, h * 0.5, 0.004, w * 0.06, h * 0.3, d / 2 + 0.003, stoff('#7fb4ff', { emissive: '#5a9dff', emissiveIntensity: 0.9 })); break
    case 'konsole2': q(w, h * 0.62, d, 0, h * 0.38, 0, f); q(w * 0.94, 0.006, d * 0.985, 0, h * 0.368, 0, metall); q(w, h * 0.36, d, 0, 0, 0, stoff('#2f3237', { roughness: 0.3 })); break
    case 'lautsprecher': weich(w, h, d, 0, 0, 0, f, 0, 0.045); q(w * 0.5, 0.002, d * 0.5, 0, h, 0, metall); break
    case 'subwoofer': weich(w, h, d, 0, 0, 0, stoff(farbe, { roughness: 0.25 }), 0, 0.03); weich(w * 0.24, h * 0.5, 0.012, 0, h * 0.25, d / 2, loch, 0, 0.005); break
    case 'waeschekorb1': { const r1 = 0.5, wand = new THREE.Mesh(new THREE.CylinderGeometry(r1, r1 * 0.78, h - 0.01, 28, 1, true), stoff(farbe, { side: THREE.DoubleSide })); wand.scale.set(w, 1, d); wand.position.y = (h - 0.01) / 2; wand.castShadow = true; g.add(wand); for (const y of [0.2, 0.45, 0.7, 0.985]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r1 * (0.78 + 0.22 * y), 0.018, 8, 32), f); ring.rotation.x = Math.PI / 2; ring.scale.set(w, d, 1); ring.position.y = y * h; g.add(ring) } for (const [x, z, bunt] of [[-0.1, 0.05, '#3a3d42'], [0.12, -0.05, '#d9d5cc'], [0.02, 0.12, '#4a4e55']]) weich(w * 0.45, h * 0.18, d * 0.4, x * w, h * 0.74, z * d, stoff(bunt), 0.2, 0.05); break }
    case 'waeschekorb2': { const b = 0.018; q(w * 0.86, b, d * 0.82, 0, 0, 0, f); for (const s of [-1, 1]) { const l = q(w * 0.9, h * 0.97, b, 0, 0.005, s * (d / 2 - 0.03), f), k = q(b, h * 0.97, d * 0.86, s * (w / 2 - 0.03), 0.005, 0, f); l.rotation.x = s * 0.1; k.rotation.z = -s * 0.1; for (let i = 0; i < 7; i++) q(0.018, h * 0.5, b + 0.004, (i - 3) * w * 0.115, h * 0.22, s * (d / 2 - 0.03), t).rotation.x = s * 0.1; q(w, 0.02, 0.03, 0, h - 0.02, s * (d / 2 - 0.015), f); q(0.03, 0.02, d, s * (w / 2 - 0.015), h - 0.02, 0, f) } weich(w * 0.6, h * 0.4, d * 0.55, -0.02, h * 0.3, 0, stoff('#3a3d42'), 0.1, 0.05); weich(w * 0.35, h * 0.3, d * 0.4, w * 0.14, h * 0.58, 0.02, stoff('#9aa3a3'), -0.1, 0.04); break }
    case 'rollhocker': { const k = new THREE.Group(), alt = [...g.children]; drehfuss(Math.min(w, d) * 0.44, h - 0.12, chrom); const sitz = rolle(g, 1, 1, 0.09, 0, h - 0.1, 0, f); sitz.scale.set(w * 0.36, 1, d * 0.36); const rand = new THREE.Mesh(new THREE.TorusGeometry(w * 0.34, 0.045, 12, 32), f); rand.rotation.x = Math.PI / 2; rand.position.y = h - 0.055; rand.castShadow = true; g.add(rand); for (const c of g.children.filter(c => !alt.includes(c))) k.add(c); if (opt.lage === 'kopf') { k.rotation.x = Math.PI; k.position.y = h } g.add(k); break }
    case 'rucksack': weich(w, h * 0.86, d * 0.72, 0, 0, -d * 0.1, f, 0, 0.07); weich(w * 0.8, h * 0.4, d * 0.3, 0, h * 0.06, d * 0.3, t, 0, 0.05); weich(w * 0.94, h * 0.16, d * 0.66, 0, h * 0.8, -d * 0.1, f, 0, 0.04); for (const s of [-1, 1]) stab([s * w * 0.28, h * 0.5, d * 0.28], [s * w * 0.28, h * 0.9, d * 0.22], 0.011, schwarz); { const griff = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), schwarz); griff.position.set(0, h - 0.04, -d * 0.1); g.add(griff) } break
    case 'yogamatte': { const r = Math.min(w, d) / 2; rolle(g, r, r, h, 0, 0, 0, f); for (let i = 1; i < 4; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r * i / 4.4, r * 0.045, 6, 28), l); ring.rotation.x = Math.PI / 2; ring.position.set(r * 0.03 * i, h, 0); g.add(ring) } break }
    case 'naehmaschine': weich(w, h * 0.22, d, 0, 0, 0, f, 0, 0.02); weich(w * 0.27, h * 0.8, d * 0.8, w * 0.33, h * 0.12, 0, f, 0, 0.03); weich(w * 0.92, h * 0.27, d * 0.72, 0, h * 0.62, 0, f, 0, 0.03); weich(w * 0.2, h * 0.24, d * 0.6, -w * 0.33, h * 0.44, 0, f, 0, 0.02); stab([-w * 0.33, h * 0.24, 0], [-w * 0.33, h * 0.46, 0], 0.005, chrom); q(w * 0.24, 0.004, d * 0.5, -w * 0.3, h * 0.22, 0, chrom); { const rad = rolle(g, h * 0.12, h * 0.12, 0.02, 0, 0, 0, stoff('#a98bb8')); rad.rotation.z = Math.PI / 2; rad.position.set(w / 2 - 0.005, h * 0.72, 0) } for (const s of [-1, 1]) q(0.012, h * 0.1, 0.02, s * w * 0.13, h * 0.88, 0, t); q(w * 0.28, 0.012, 0.02, 0, h * 0.965, 0, t); break
    case 'wuerfelregal': {
      const sp = Math.max(1, Math.round(w / 0.36)), ze = Math.max(1, Math.round(h / 0.38)), b = 0.04, bw = (w - 2 * b) / sp, bh = (h - 2 * b) / ze
      for (const x of [-1, 1]) q(b, h, d, x * (w - b) / 2, 0, 0, f); for (const y of [0, h - b]) q(w - 2 * b, b, d, 0, y, 0, f)
      for (let i = 1; i < sp; i++) q(0.016, h - 2 * b, d - 0.004, -w / 2 + b + bw * i, b, 0, f); for (let j = 1; j < ze; j++) q(w - 2 * b, 0.016, d - 0.004, 0, b + bh * j - 0.008, 0, f)
      if (opt.boxen === 'ja') for (let i = 0; i < sp; i++) for (let j = 0; j < ze; j++) if ((i + j * 3) % 4 === 1 || (i + j) % 4 === 3) q(bw - 0.035, bh * 0.9, d - 0.04, -w / 2 + b + bw * (i + 0.5), b + bh * j + (j ? 0.008 : 0), 0.01, stoff(j ? '#2b2c30' : '#e3c4c6'))
      break }
    case 'nachttisch2': {
      const u = h * 0.16, ho = h - u - 0.02
      for (const x of [-1, 1]) for (const z of [-1, 1]) q(0.045, h - 0.02, 0.045, x * (w / 2 - 0.035), 0, z * (d / 2 - 0.035), f)
      q(w - 0.05, ho, d - 0.05, 0, u, 0, f); q(w, 0.022, d, 0, h - 0.022, 0, f)
      for (let i = 0; i < 2; i++) { q(w - 0.11, ho / 2 - 0.02, 0.016, 0, u + 0.01 + i * ho / 2, d / 2 - 0.02, l0); const k = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), schwarz); k.position.set(0, u + ho * (0.25 + i / 2), d / 2 + 0.004); g.add(k) }
      break }
    case 'drehstuhl': {
      const sitz = h * 0.56, v = (x, y, z) => new THREE.Vector3(x, y, z), wx = w / 2 - 0.05
      drehfuss(Math.min(w, d) * 0.44, sitz - 0.08, chrom); weich(w * 0.8, 0.1, d * 0.78, 0, sitz - 0.1, d * 0.06, f, 0, 0.05)
      const bogenlinie = new THREE.CatmullRomCurve3([v(-w * 0.34, sitz - 0.04, d * 0.05), v(-wx, sitz + (h - sitz) * 0.45, -d * 0.08), v(-w * 0.27, h - 0.07, -d * 0.36), v(0, h - 0.05, -d / 2 + 0.05), v(w * 0.27, h - 0.07, -d * 0.36), v(wx, sitz + (h - sitz) * 0.45, -d * 0.08), v(w * 0.34, sitz - 0.04, d * 0.05)])
      const k = new THREE.Mesh(new THREE.TubeGeometry(bogenlinie, 48, 0.05, 12), f); k.castShadow = k.receiveShadow = true; g.add(k); break }
    case 'sitzsack': {
      const hs = opt.kissen === 'ja' ? h * 0.68 : h, profil = new THREE.SplineCurve([[0.3, 0], [0.46, 0.05], [0.5, 0.2], [0.47, 0.42], [0.37, 0.68], [0.2, 0.9], [0.05, 0.99], [0, 1]].map(p => new THREE.Vector2(...p))).getPoints(30).map(p => new THREE.Vector2(Math.max(0, p.x), p.y))
      const k = new THREE.Mesh(new THREE.LatheGeometry(profil, 36), stoff(farbe, { side: THREE.DoubleSide })); k.scale.set(w, hs, d); k.castShadow = k.receiveShadow = true; g.add(k)
      if (opt.kissen === 'ja') for (const [x, y, z, rx, ry, rz, bunt] of [[-0.2, 0.52, 0.12, 0.5, 0.4, 0.35, '#c4762f'], [0.2, 0.52, 0.1, 0.45, -0.5, -0.35, '#596046'], [0.02, 0.6, -0.16, -0.35, 0.1, 0.1, '#2f3a4c'], [-0.02, 0.78, 0, 0.1, 0.9, 0.08, '#8e4d5c']]) weich(w * 0.44, h * 0.14, d * 0.42, x * w, y * h, z * d, stoff(bunt), 0, 0.07).rotation.set(rx, ry, rz)
      break }
    case 'egitarre': case 'agitarre': {
      const e = typ === 'egitarre', kh = h * (e ? 0.41 : 0.48), ti = e ? Math.min(0.045, d * 0.5) : d * 0.66, z0 = -d / 2 + 0.035
      const punkte = e ? [[0, 0], [0.32, 0.03], [0.48, 0.22], [0.42, 0.42], [0.34, 0.54], [0.37, 0.72], [0.45, 0.92], [0.3, 0.9], [0.14, 0.76], [-0.14, 0.76], [-0.3, 0.94], [-0.46, 1], [-0.42, 0.78], [-0.35, 0.55], [-0.42, 0.42], [-0.49, 0.22], [-0.32, 0.03]] : [[0, 0], [0.35, 0.04], [0.5, 0.25], [0.44, 0.46], [0.34, 0.6], [0.39, 0.8], [0.25, 0.97], [0, 1], [-0.25, 0.97], [-0.39, 0.8], [-0.34, 0.6], [-0.44, 0.46], [-0.5, 0.25], [-0.35, 0.04]]
      const koerperform = (gr, dick, z, m) => { const linie = new THREE.CatmullRomCurve3(punkte.map(([x, y]) => new THREE.Vector3(x * w * gr, kh / 2 + (y - 0.5) * kh * gr, 0)), true).getPoints(70), k = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(linie.map(p => new THREE.Vector2(p.x, p.y))), { depth: dick, bevelEnabled: false }), m); k.position.z = z; k.castShadow = true; g.add(k) }
      const vorn = z0 + ti, holz = stoff('#3b241a'), hals = e ? kh * 0.7 : kh * 0.72
      if (e) koerperform(1, ti, z0, f); else { koerperform(1, ti, z0, holz); koerperform(0.86, 0.002, vorn, f) }
      q(0.044, h * 0.87 - hals, 0.02, 0, hals, vorn, holz); for (let i = 0; i < 9; i++) q(0.044, 0.002, 0.003, 0, hals + (h * 0.86 - hals) * (1 - 0.87 ** (i + 1)) * 1.3, vorn + 0.02, chrom)
      weich(0.075, h * 0.15, 0.018, 0, h * 0.85, vorn - 0.004, e ? stoff('#c99a5e') : schwarz, 0, 0.012); for (const x of [-1, 1]) for (let i = 0; i < 3; i++) q(0.018, 0.014, 0.012, x * 0.045, h * (0.88 + i * 0.035), vorn - 0.002, chrom)
      if (e) { for (let i = 0; i < 3; i++) q(0.075, 0.018, 0.008, 0, kh * (0.3 + i * 0.14), vorn, stoff('#c23a4c')); q(0.075, 0.03, 0.01, 0, kh * 0.16, vorn, chrom) } else { const l = rolle(g, w * 0.13, w * 0.13, 0.002, 0, 0, 0, loch); l.rotation.x = Math.PI / 2; l.position.set(0, kh * 0.64, vorn + 0.004); q(w * 0.4, 0.022, 0.01, 0, kh * 0.25, vorn, schwarz) }
      q(0.05, 0.08, 0.012, 0, h * 0.84, -d / 2 + 0.006, schwarz); for (const x of [-1, 1]) stab([x * 0.032, h * 0.85, -d / 2 + 0.01], [x * 0.036, h * 0.85, vorn + 0.03], 0.007, schwarz) // Wandhalter
      break }
    case 'spiegelschrank': case 'rahmenschrank': {
      const rahmen = typ === 'rahmenschrank', glas = stoff('#cfe3ea', { roughness: 0.1 }), silber = stoff('#a9adaf', { roughness: 0.4 }), u = 0.05, z = d / 2 - 0.01, x1 = rahmen ? w / 6 : w * 0.15
      q(w - 0.004, h - 0.02, d - 0.022, 0, 0, -0.011, f); q(w, 0.022, d, 0, h - 0.022, 0, f)
      const ho = h - u - (rahmen ? 0.07 : 0.03), blatt = (a, b, y, hh) => q(b - a - 0.006, hh, 0.018, (a + b) / 2, y, z - 0.001, l0)
      if (rahmen) {
        for (const [a, b, spiegel] of [[-w / 2, -x1], [-x1, x1, true], [x1, w / 2]]) {
          const m = (a + b) / 2, br = b - a - 0.006, r = 0.055; blatt(a, b, u, ho); for (const x of [-1, 1]) q(r, ho, 0.012, m + x * (br - r) / 2, u, z + 0.014, f); for (const y of [0, ho - r]) q(br, r, 0.012, m, u + y, z + 0.014, f)
          if (spiegel) q(br - 2 * r, ho - 2 * r, 0.004, m, u + r, z + 0.011, glas); else q(br, r, 0.012, m, u + ho * 0.46, z + 0.014, f)
        }
        for (const x of [-x1 - 0.028, x1 - 0.028, x1 + 0.028]) { stab([x, h * 0.44, z + 0.045], [x, h * 0.53, z + 0.045], 0.007, schwarz); for (const y of [0.44, 0.53]) stab([x, h * y, z + 0.045], [x, h * y, z + 0.015], 0.007, schwarz) }
      } else {
        blatt(-w / 2, -x1, u, ho); blatt(x1, w / 2, u, ho); const sh = ho * 0.085; for (let i = 0; i < 2; i++) { blatt(-x1, x1, u + i * (sh + 0.006), sh); q(w * 0.12, 0.014, 0.024, 0, u + i * (sh + 0.006) + sh * 0.5, z + 0.018, silber) }
        const y = u + 2 * (sh + 0.006); blatt(-x1, x1, y, ho - 2 * (sh + 0.006)); q(2 * x1 - 0.05, ho - 2 * sh - 0.055, 0.004, 0, y + 0.02, z + 0.01, glas); for (const x of [-1, 1]) q(0.014, 0.2, 0.024, x * (x1 + 0.03), h * 0.42, z + 0.018, silber)
      }
      break }
    case 'industrieregal': {
      const n = Math.max(2, Math.round(h / 0.36)), hoch = i => h * (0.08 + 0.78 * i / (n - 1)), x1 = w * 0.36, z1 = d / 2 - 0.018
      for (const x of [-1, 1]) { for (const z of [-1, 1]) q(0.032, h, 0.032, x * x1, 0, z * z1, schwarz); q(0.032, 0.032, 2 * z1, x * x1, h - 0.032, 0, schwarz) }
      for (let i = 0; i < n; i++) q(w, 0.028, d - 0.04, 0, hoch(i), 0, f)
      if (n > 3) for (const s of [-1, 1]) stab([s * x1, hoch(1), -z1], [-s * x1, hoch(n - 2), -z1], 0.005, schwarz)
      const bunt = ['#f1f3f4', '#3fae9a', '#b0573c', '#e8e2d6', '#4a6fa5']; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const ho = Math.min(0.2, h / n * 0.5) * (0.7 + 0.15 * ((i + j) % 3)); rolle(g, 0.045, 0.045, ho, (j - 1 + (i % 2) * 0.35) * w * 0.2, hoch(i) + 0.028, 0, stoff(bunt[(i * 2 + j) % 5])) }
      break }
    case 'haengeregal': { const y = h * 0.2; q(w, 0.02, d - 0.01, 0, y, 0.005, f); for (const x of [-1, 1]) { const px = x * (w / 2 - 0.05); q(0.026, h, 0.01, px, 0, -d / 2 + 0.005, schwarz); q(0.026, 0.008, d * 0.95, px, y - 0.008, 0, schwarz); stab([px, h * 0.86, -d / 2 + 0.012], [px, y + 0.02, d / 2 - 0.025], 0.007, schwarz); stab([px, 0.01, -d / 2 + 0.01], [px, y - 0.005, -d * 0.2], 0.006, schwarz) } break }
    case 'kombischrank': { korpus(); const e = opt.seite === 'links' ? -1 : 1, m = -e * w * 0.07, a = e > 0 ? [-w / 2 + 0.01, m] : [m, w / 2 - 0.01], b = e > 0 ? [m, w / 2] : [-w / 2, m]; tuer(...b, e); faecher(...a, h * 0.36, 3); for (let i = 0; i < 3; i++) { const ho = (h * 0.36 - 0.05) / 3; q(a[1] - a[0] - 0.012, ho - 0.008, 0.018, (a[0] + a[1]) / 2, 0.052 + i * ho, d / 2 - 0.009, l0); q(Math.min(0.13, w * 0.15), 0.014, 0.02, (a[0] + a[1]) / 2, 0.052 + (i + 0.55) * ho, d / 2 + 0.008, schwarz) } break }
    case 'halbschrank': { korpus(); const e = opt.seite === 'links' ? -1 : 1, m = -e * w * 0.06; tuer(...(e > 0 ? [m, w / 2] : [-w / 2, m]), e); faecher(...(e > 0 ? [-w / 2 + 0.01, m] : [m, w / 2 - 0.01]), 0.05, 2); break }
    case 'lowboard': korpus(); tuer(-w / 2, -w * 0.2, 1); tuer(w * 0.2, w / 2, -1); faecher(-w * 0.2, w * 0.2, 0.05, 0); break
    case 'rollwagen': {
      const e = opt.seite === 'links' ? -1 : 1, bw = w - 0.08, x = -e * 0.04, u = 0.11, silber = stoff('#c4c8ca', { roughness: 0.35, metalness: 0.4 }), n = 5
      q(bw, h - u - 0.02, d - 0.02, x, u, -0.01, f); for (const s of [-1, 1]) { q(bw, 0.02, 0.01, x, h - 0.02, s * (d / 2 - 0.01), t); q(0.01, 0.02, d - 0.02, x + s * (bw / 2 - 0.005), h - 0.02, 0, t) }
      for (let i = 0; i < n; i++) { const ho = (h - u - 0.09) / n, y = u + 0.03 + i * ho; q(bw - 0.05, ho - 0.012, 0.012, x, y, d / 2 - 0.018, stoff('#2f3337', { roughness: 0.4 })); q(bw - 0.06, 0.012, 0.014, x, y + ho - 0.026, d / 2 - 0.008, silber) }
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const rad = rolle(g, 0.045, 0.045, 0.03, 0, 0, 0, schwarz); rad.rotation.z = Math.PI / 2; rad.position.set(x + a * (bw / 2 - 0.06), 0.046, b * (d / 2 - 0.06)); q(0.05, 0.03, 0.06, x + a * (bw / 2 - 0.06), 0.085, b * (d / 2 - 0.06), metall) }
      const gx = e * (w / 2 - 0.015), k = e * (w / 2 - 0.08); stab([gx, h * 0.86, -d * 0.34], [gx, h * 0.86, d * 0.34], 0.013, schwarz); for (const s of [-1, 1]) stab([k, h * 0.82, s * d * 0.28], [gx, h * 0.86, s * d * 0.28], 0.009, schwarz)
      break }
    case 'katzenklo': {
      if (opt.haube === 'nein') { const b = 0.025; q(w - 0.04, 0.03, d - 0.04, 0, 0, 0, t); for (const x of [-1, 1]) weich(b, h, d, x * (w - b) / 2, 0, 0, f, 0, 0.01); weich(w, h, b, 0, 0, -(d - b) / 2, f, 0, 0.01); weich(w, h * 0.7, b, 0, 0, (d - b) / 2, f, 0, 0.01); q(w - 0.05, h * 0.35, d - 0.05, 0, 0.02, 0, stoff('#b9b0a2')); break }
      weich(w, h * 0.42, d, 0, 0, 0, t, 0, 0.04); weich(w * 0.97, h * 0.68, d * 0.97, 0, h * 0.32, 0, f, 0, 0.07); bogen(0, h * 0.24, d / 2 + 0.003, w * 0.62, h * 0.56); q(w * 0.3, 0.012, 0.03, 0, h - 0.012, 0, t); break }
    case 'katzenschrank': {
      const e = opt.seite === 'links' ? -1 : 1, weiss = stoff('#f1f0ec'), b = 0.016, br = w - 0.03, ti = d - 0.03, u = 0.02, ho = h - 2 * u, m = -e * (br / 2 - w * 0.27) // Trennwand, dahinter das offene Fach
      q(w, u, d, 0, 0, 0, f); q(w, u, d, 0, h - u, 0, f)
      for (const s of [-1, 1]) q(b, ho, ti, s * (br - b) / 2, u, 0, weiss); q(b, ho, ti, m, u, 0, weiss); q(br, ho, 0.008, 0, u, -ti / 2 + 0.004, weiss)
      q(w * 0.27 - b, b, ti - 0.02, (m - e * br / 2) / 2, u + ho * 0.5, 0, weiss)
      const aussen = e * br / 2, mitteTuer = (m + aussen) / 2, tb = Math.abs(aussen - m) / 2; for (const s of [-1, 1]) q(tb - 0.004, ho - 0.006, b, mitteTuer + s * tb / 2, u + 0.003, ti / 2 - b / 2, weiss)
      const dreieck = new THREE.Shape(); dreieck.moveTo(-0.05, 0); dreieck.lineTo(0.05, 0); dreieck.lineTo(0, -0.07); const griffloch = new THREE.Mesh(new THREE.ShapeGeometry(dreieck), loch); griffloch.position.set(mitteTuer, h - u, ti / 2 + 0.002); g.add(griffloch)
      const rad = Math.min(ho * 0.3, ti * 0.26), eingang = new THREE.Mesh(new THREE.CircleGeometry(rad, 32), loch), rand = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.007, 8, 36), weiss); for (const k of [eingang, rand]) { k.rotation.y = e * Math.PI / 2; k.position.set(e * (br / 2 + 0.002), u + ho * 0.5, 0); g.add(k) }
      break }
    case 'katzenhoehle': q(w, 0.022, d, 0, 0, 0, t); weich(w * 0.98, h - 0.022, d * 0.97, 0, 0.022, -0.004, f, 0, 0.03); bogen(0, 0.05, d * 0.485 + 0.002, w * 0.56, h * 0.66); for (const x of [-1, 1]) { const k = new THREE.Mesh(new THREE.CircleGeometry(Math.min(d * 0.2, h * 0.2), 20), loch); k.rotation.y = x * Math.PI / 2; k.position.set(x * (w * 0.49 + 0.002), h * 0.5, 0); g.add(k) } break
    case 'katzenbruecke': bahn(x => brueckenhoehe(moebelstueck, x) * (h - 0.04), 0.036, 18); break
    case 'katzenstufe': weich(w, 0.04, d, 0, h - 0.04, 0, f, 0, 0.015); for (const x of [-1, 1]) winkel(x * w * 0.3, 0, h - 0.04); break
    case 'katzendoppel': { const e = opt.seite === 'links' ? -1 : 1; weich(w * 0.62, 0.04, d, -e * w * 0.19, 0, 0, f, 0, 0.015); weich(w * 0.62, 0.04, d, e * w * 0.19, h - 0.04, 0, f, 0, 0.015); rolle(g, 0.042, 0.042, h - 0.08, 0, 0.04, 0, sisal); break }
    case 'katzenschale': bahn(x => h * 0.3 + (2 * x - 1) ** 2 * h * 0.5, h * 0.2, 14); for (const x of [-1, 1]) winkel(x * w * 0.26, 0, h * 0.32); break
    case 'kratzbrett': weich(w, h, d * 0.8, 0, 0, -d * 0.1, f, 0, 0.012); q(w - 0.06, h - 0.06, d * 0.3, 0, 0.03, d * 0.35, sisal); break
    case 'chefsessel': {
      const sitz = h * 0.42, hell2 = stoff('#cfd2c3'), k = -0.2, lehne = h - sitz, oben = y => -d / 2 + 0.2 - (y - sitz) * 0.17
      drehfuss(Math.min(w, d) * 0.46, sitz - 0.1, chrom)
      weich(w * 0.76, 0.13, d * 0.9, 0, sitz - 0.13, d * 0.04, f); weich(w * 0.42, 0.03, d * 0.74, 0, sitz - 0.015, d * 0.08, hell2)
      weich(w * 0.66, lehne * 0.97, 0.09, 0, sitz, oben(sitz + lehne / 2) - 0.05, f, k)
      for (let i = 0; i < 3; i++) { const y = sitz + 0.03 + lehne * 0.31 * i; weich(w * 0.36, lehne * 0.3, 0.07, 0, y, oben(y + lehne * 0.15) + 0.005, hell2, k, 0.03) }
      for (const x of [-1, 1]) {
        weich(w * 0.17, lehne * 0.6, 0.12, x * w * 0.29, sitz + 0.03, oben(sitz + lehne * 0.33) + 0.02, f, k).rotation.y = -x * 0.35
        weich(w * 0.15, lehne * 0.29, 0.11, x * w * 0.27, sitz + lehne * 0.67, oben(sitz + lehne * 0.8) + 0.03, f, k).rotation.y = -x * 0.45
        const ax = x * (w / 2 - 0.05); weich(0.1, 0.075, d * 0.62, ax, sitz + 0.17, d * 0.1, f); for (const z of [-0.08, 0.3]) stab([ax, sitz + 0.18, d * z], [x * w * 0.36, sitz - 0.09, d * z], 0.011, chrom)
      } break }
    case 'buerostuhl': drehfuss(Math.min(w, d) * 0.46, h * 0.45, metall); weich(w * 0.8, 0.08, d * 0.8, 0, h * 0.45, 0.02, f); weich(w * 0.72, h * 0.42, 0.06, 0, h * 0.58, -d / 2 + 0.09, f, -0.08); stab([0, h * 0.45, -d * 0.2], [0, h * 0.7, -d / 2 + 0.07], 0.02, metall); for (const x of [-1, 1]) { stab([x * w * 0.4, h * 0.48, 0], [x * w * 0.45, h * 0.66, 0], 0.013, metall); weich(0.06, 0.03, d * 0.42, x * w * 0.45, h * 0.66, 0, schwarz) } break
    case 'kratzbaum': {
      const creme = stoff('#d9d0bb'), p = 0.042
      const pfosten = (x, z, y0, y1) => { rolle(g, p, p, (y1 - y0) * h, x * w, y0 * h, z * d, f); rolle(g, p + 0.003, p + 0.003, (y1 - y0) * h * 0.42, x * w, (y0 + (y1 - y0) * 0.29) * h, z * d, sisal) }
      const mulde = (x, y, z, rad) => { const k = new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), stoff(farbe, { side: THREE.DoubleSide })); k.scale.y = 0.65; k.position.set(x, y, z); k.castShadow = true; g.add(k); const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.02, 10, 28), f); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); ring.castShadow = true; g.add(ring) }
      weich(w * 0.6, 0.03, d * 0.92, -w * 0.02, 0, 0, t, 0, 0.012)
      weich(w * 0.4, h * 0.24, d * 0.62, -w * 0.06, 0.02, d * 0.1, f); bogen(-w * 0.04, 0.05, d * 0.41 + 0.004, 0.17, h * 0.15)
      pfosten(-0.2, -0.3, 0.02, 0.51); pfosten(0.18, -0.3, 0.02, 0.51); pfosten(0.22, 0.28, 0.02, 0.83)
      rolle(g, 0.13, 0.13, 0.035, w * 0.24, h * 0.24, d * 0.2, f)
      weich(w * 0.48, 0.035, d * 0.75, 0, h * 0.375, 0, f, 0, 0.015)
      pfosten(-0.16, 0.2, 0.25, 0.35); mulde(-w / 2 + 0.2, h * 0.42, d * 0.5 - 0.21, 0.18)
      { const rampe = q(0.13, 0.02, Math.hypot(h * 0.12, 0.2), w * 0.06, h * 0.445, d * 0.12, sisal); rampe.rotation.x = Math.atan2(h * 0.12, 0.2) }
      weich(w * 0.54, h * 0.165, d * 0.66, -w * 0.03, h * 0.51, -d * 0.08, f); bogen(w * 0.1, h * 0.53, d * 0.25 + 0.004, 0.17, h * 0.115)
      mulde(w / 2 - 0.17, h * 0.63, d * 0.12, 0.15)
      pfosten(-0.2, -0.05, 0.67, 0.95); weich(w * 0.44, 0.085, d * 0.72, -w * 0.2, h - 0.085, -d * 0.05, creme)
      pfosten(0.08, -0.25, 0.67, 0.83); weich(w * 0.46, 0.075, d * 0.72, w * 0.2, h * 0.825, 0, f)
      stab([w * 0.36, h * 0.825, d * 0.3], [w * 0.36, h * 0.74, d * 0.3], 0.003, seil); { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), creme); ball.position.set(w * 0.36, h * 0.73, d * 0.3); g.add(ball) } break }
    case 'squatrack': {
      const { voll, px, pz, fuss, y, griff } = rackMasse(moebelstueck), b = 0.06, x1 = px - b / 2, z1 = pz - b / 2, k = h / 2.15
      for (const x of [-1, 1]) {
        q(b, b, d, x * x1, 0, 0, schwarz); q(b, b, 2 * pz, x * x1, h - 0.13 * k, 0, schwarz)
        for (const z of [-1, 1]) q(b, h - (z > 0 ? 0 : 0.06 * k), b, x * x1, 0, z * z1, schwarz)
        q(b * 0.8, b, 2 * z1, x * x1, 0.36 * k, 0, f); for (const z of [-1, 1]) q(b + 0.02, 0.17 * k, b + 0.02, x * x1, 0.3 * k, z * z1, f) // Sicherheitsablage
        q(b + 0.02, 0.12, b + 0.02, x * x1, y - 0.1, -z1, f); q(b * 0.7, 0.03, 0.1, x * x1, y - 0.045, -z1 + 0.07, f); q(b * 0.7, 0.06, 0.015, x * x1, y - 0.045, -z1 + 0.12, f) // Haken
        for (let i = 0; i < 12; i++) q(0.014, 0.014, b + 0.004, x * x1, h * (0.3 + i * 0.05), z1, stoff('#8b9296'))
      }
      q(fuss, b, b, 0, 0, -z1, schwarz); for (const x of [-1, 1]) q(fuss / 2 - x1, b, b, x * (fuss / 2 + x1) / 2, 0, z1 - 0.17, schwarz) // Fuß, vorne in der Mitte offen
      q(2 * px, b, b, 0, h - 0.13 * k, -z1, schwarz)
      { const m = px * 0.62, u = h - 0.09 * k, o = h - 0.018, v = [z1, z1 - 0.2]; for (const z of v) { stab([-x1, u, z], [-m, o, z], 0.017, f); stab([-m, o, z], [m, o, z], 0.017, f); stab([m, o, z], [x1, u, z], 0.017, f) } for (const x of [-m, -m * 0.35, m * 0.35, m]) stab([x, o, v[0]], [x + (Math.abs(x) < m ? Math.sign(x) * 0.07 : 0), o, v[1]], 0.014, f) } // Klimmzugstange
      stab([0.08, h - 0.13 * k, -z1 + 0.05], [0.08, 0.22, -z1 + 0.05], 0.005, schwarz); q(0.2, 0.09, 0.2, 0.08, 0.06, -z1 + 0.13, schwarz); rolle(g, 0.045, 0.045, 0.1, 0.08, 0.15, -z1 + 0.05, schwarz) // Seilzug
      if (opt.stange === 'ja') {
        const z = -pz + 0.09, e = voll / 2, h1 = Math.min(0.32, e - px - 0.06); stab([-e, y, z], [e, y, z], 0.014, chrom); for (const x of [-1, 1]) { stab([x * (e - h1), y, z], [x * e, y, z], 0.025, chrom); if (opt.scheiben === 'ja') { stab([x * (e - h1 + 0.01), y, z], [x * (e - h1 + 0.06), y, z], 0.225, schwarz); stab([x * (e - h1 + 0.065), y, z], [x * (e - h1 + 0.1), y, z], 0.17, f) } }
      }
      if (opt.dip !== 'nein') { const x = opt.dip === 'links' ? -1 : 1; for (const z of [-1, 1]) { q(b + 0.02, 0.15, b + 0.02, x * x1, h * 0.45 - 0.05, z * z1, f); stab([x * x1, h * 0.46, z * z1], [x * (px + griff), h * 0.46, z * z1], 0.017, f); stab([x * (px + griff - 0.13), h * 0.46, z * z1], [x * (px + griff), h * 0.46, z * z1], 0.021, schwarz) } }
      if (opt.bank === 'hochkant') { const x = px * 0.5, z = -z1 + 0.22; q(0.07, 1.15 * k, 0.07, x, 0.12, z, f); q(0.42, 0.06, 0.07, x, 0.08, z, f); for (const i of [-1, 1]) q(0.05, 0.08, 0.05, x + i * 0.17, 0, z, schwarz); weich(0.26, 0.72 * k, 0.08, x, 0.2, z - 0.08, schwarz); weich(0.26, 0.36 * k, 0.08, x, 0.95 * k, z - 0.08, schwarz) }
      if (opt.bank === 'drin') { const l = d * 0.98, z = 0.02; weich(0.28, 0.08, l * 0.66, 0, 0.37, z - l * 0.16, schwarz); weich(0.28, 0.08, l * 0.3, 0, 0.37, z + l * 0.34, schwarz); q(0.07, 0.07, l * 0.86, 0, 0.29, z, f); for (const i of [-1, 1]) { q(0.45, 0.05, 0.06, 0, 0, z + i * l * 0.38, f); q(0.06, 0.28, 0.06, 0, 0.03, z + i * l * 0.38, f) } }
      break }
    case 'hantelstaender': for (const x of [-1, 1]) { q(0.05, h, 0.05, x * (w / 2 - 0.04), 0, -d * 0.2, metall); q(0.06, 0.05, d, x * (w / 2 - 0.04), 0, 0, metall) } for (const [e, z] of [[0.35, 0.1], [0.82, -0.05]]) { q(w, 0.03, d * 0.5, 0, h * e, d * z, metall); const n = Math.max(2, Math.floor(w / 0.2)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w / n, r = 0.045 + 0.012 * (i % 4) * (e < 0.5 ? 1 : 0.7), y = h * e + 0.03 + r; stab([x, y, d * z - 0.09], [x, y, d * z + 0.09], 0.014, chrom); for (const s of [-1, 1]) stab([x, y, d * z + s * 0.06], [x, y, d * z + s * 0.14], r, f) } } break
    case 'kleiderstange': for (const x of [-1, 1]) { stab([x * (w / 2 - 0.02), 0.02, 0], [x * (w / 2 - 0.02), h - 0.015, 0], 0.015, f); stab([x * (w / 2 - 0.02), 0.02, -d / 2], [x * (w / 2 - 0.02), 0.02, d / 2], 0.015, f) } stab([-w / 2, h - 0.02, 0], [w / 2, h - 0.02, 0], 0.015, f); stab([-w / 2, 0.12, 0], [w / 2, 0.12, 0], 0.012, f); { const bunt = ['#b0573c', '#4a6fa5', '#e8e2d6', '#3a3f45', '#5c8a4a', '#9a7fb0'], n = Math.floor(w * 0.75 / 0.075); for (let i = 0; i < n; i++) weich(0.04, h * (0.4 + 0.07 * (i % 3)), d * 0.85, (i - (n - 1) / 2) * 0.075, h - 0.07 - h * (0.4 + 0.07 * (i % 3)), 0, stoff(bunt[i % 6])) } break
    case 'waeschestaender': for (const x of [-1, 1]) { stab([x * w * 0.3, 0, -d / 2], [x * w * 0.3, h * 0.92, d / 2 - 0.03], 0.011, f); stab([x * w * 0.3, 0, d / 2], [x * w * 0.3, h * 0.92, -d / 2 + 0.03], 0.011, f) } for (let i = 0; i < 9; i++) { const z = (i / 8 - 0.5) * (d - 0.06); stab([-w * 0.3, h * 0.92, z], [w * 0.3, h * 0.92, z], 0.004, f); for (const x of [-1, 1]) stab([x * w * 0.3, h * 0.92, z], [x * w / 2, h - 0.005, z], 0.004, f) } for (const x of [-1, 1]) stab([x * w / 2, h - 0.01, -d / 2 + 0.03], [x * w / 2, h - 0.01, d / 2 - 0.03], 0.01, f); break
    case 'rundtisch': { const r = Math.min(w, d) / 2, k = rolle(g, 1, 1, 0.035, 0, h - 0.035, 0, f); k.scale.set(w / 2, 1, d / 2); rolle(g, 0.04, 0.05, h - 0.035, 0, 0, 0, t); rolle(g, r * 0.5, r * 0.55, 0.03, 0, 0, 0, t); break }
    case 'bausofa': case 'bausessel': { // Maße aus dem Bauplan in Metern: Tiefe ab Vorderkante, Höhe ab Boden, angepasst an d und h
      const holz = stoff(BAUHOLZ[opt.holz]), gross = typ === 'bausofa', i = w / 2 - 0.125, kt = d / 1.28, kh = h / 0.726, schraeg = Math.PI / 6
      const b = (br, ho, ti, x, y, tiefe) => q(br, ho * kh, ti * kt, x, y * kh, d / 2 - tiefe * kt, holz) // y ist die Unterkante, tiefe die Mitte
      const lehne = (br, ho, ti, x, y, tiefe) => { b(br, ho, ti, x, y - ho / 2, tiefe).rotation.x = -schraeg } // y ist hier die Mitte
      b(2 * i, 0.12, 0.018, 0, 0.182, 0.009); b(2 * i, 0.06, 0.04, 0, 0.114, 1.132)
      for (let n = 0; n < 12; n++) b(2 * i - 0.006, 0.03, 0.05, 0, 0.254, 0.054 + n * 0.0816)
      const boecke = gross ? [-i + 0.03, 0, i - 0.03] : [-i + 0.03, i - 0.03], traeger = gross ? [-i * 0.485, i * 0.485] : [0]
      for (const x of [...boecke, ...traeger]) { const aussen = Math.abs(x) > i - 0.05; b(0.06, 0.08, 1.194, x, 0.174, 0.615); b(0.06, 0.174, 0.04, x, 0, aussen ? 0.038 : 0.37); if (aussen && !gross) b(0.06, 0.174, 0.04, x, 0, 1.092) }
      for (const x of boecke) { const zu = x > 0.1 ? -1 : 1; b(0.04, 0.4, 0.06, x + zu * 0.05, 0, 1.182); lehne(0.06, 0.52, 0.08, x + zu * 0.06, 0.386, 1.115) }
      if (gross) { for (const n of [0, 1, 2]) lehne(2 * i - 0.006, 0.05, 0.03, 0, 0.334 + n * 0.075, 1.0225 + n * 0.0433); lehne(2 * i, 0.12, 0.018, 0, 0.587, 1.1745) }
      else for (let n = 0; n < 5; n++) lehne(2 * i - 0.006, 0.05, 0.03, 0, 0.334 + n * 0.0715, 1.0225 + n * 0.04125)
      for (const s of [-1, 1]) {
        b(0.018, 0.12, 0.99, s * (i + 0.009), 0.182, 0.495); b(0.12, 0.018, 0.99, s * (i + 0.065), 0.426, 0.495)
        b(0.018, 0.12, 0.99, s * (i + 0.0224), 0.3034, 0.495).rotation.z = -s * Math.atan2(5.4, 24.4)
        for (const tiefe of [0.112, 0.495, 0.83]) b(0.065, 0.244, 0.06, s * (i + 0.0655), 0.182, tiefe)
      }
      if (opt.matratze === 'nein') break
      // Matratze am Stück, im Knick gebogen. Seitenansicht als [Tiefe, Höhe, Rundung], die Rundung an den Seiten kommt durch die Fase dazu
      const r = 0.015, form = new THREE.Shape(), rand = [[0.044, 0.299, 0.01], [0.967, 0.299, 0.08], [1.182, 0.671, 0.02], [1.122, 0.706, 0.02], [0.926, 0.369, 0.05], [0.044, 0.369, 0.02]].map(([a, y, k]) => [a * kt, y * kh, k])
      rand.forEach(([a, y, k], n) => { const [va, vy] = rand[(n + 5) % 6], [na, ny] = rand[(n + 1) % 6], vor = k / Math.hypot(va - a, vy - y), nach = k / Math.hypot(na - a, ny - y); form[n ? 'lineTo' : 'moveTo'](a + (va - a) * vor, y + (vy - y) * vor); form.quadraticCurveTo(a, y, a + (na - a) * nach, y + (ny - y) * nach) })
      const polster = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: 2 * (i - r), bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 8 }), f)
      polster.rotation.y = Math.PI / 2; polster.position.set(-i + r, 0, d / 2); polster.castShadow = polster.receiveShadow = true; g.add(polster); break
    }
    case 'ecksofa': {
      const tief = sofaTiefe(moebelstueck), e = ecke(moebelstueck), sitz = h * 0.5, lehne = 0.2, arm = 0.18, y = 0.05
      weich(w, sitz * 0.62, tief, 0, y, -(d - tief) / 2, t); weich(tief, sitz * 0.62, d, e * (w - tief) / 2, y, 0, t)
      weich(w, h - y, lehne, 0, y, -(d - lehne) / 2, f); weich(lehne, h - y, d * 0.82, e * (w - lehne) / 2, y, -d * 0.09, f); weich(arm, h * 0.68, tief, -e * (w - arm) / 2, y, -(d - tief) / 2, f)
      const frei2 = w - tief - arm, n = Math.max(1, Math.round(frei2 / 0.75)); for (let i = 0; i < n; i++) weich(frei2 / n - 0.012, sitz * 0.36, tief - lehne, e * (-w / 2 + arm + frei2 / n * (i + 0.5)), y + sitz * 0.6, -(d - tief) / 2 + lehne / 2, l)
      weich(tief - lehne, sitz * 0.36, d - lehne, e * (w / 2 - lehne - (tief - lehne) / 2), y + sitz * 0.6, lehne / 2, l); weich(0.42, 0.4, 0.13, e * (w / 2 - lehne - 0.3), y + sitz * 0.9, -d / 2 + lehne + 0.1, f, -0.25); break }
    case 'pctisch': {
      const eck = opt.form !== 'gerade', tief = eck ? plattenTiefe(moebelstueck) : d, e = ecke(moebelstueck)
      q(w, 0.03, tief, 0, h - 0.03, -(d - tief) / 2, f); if (eck) q(tief, 0.03, d - tief, e * (w - tief) / 2, h - 0.03, tief / 2, f)
      const bein = (x, z) => q(0.045, h - 0.03, 0.045, x, 0, z, metall), rx = w / 2 - 0.04, rz = d / 2 - 0.04
      if (opt.gestell === 'beine') { for (const x of [-1, 1]) bein(x * rx, -rz); bein(-e * rx, -d / 2 + tief - 0.04); if (eck) { bein(e * rx, rz); bein(e * (w / 2 - tief + 0.04), rz) } else bein(e * rx, rz) } else {
        const zm = -(d - tief) / 2, fuss = (x, z, laengs) => { q(0.09, h - 0.03, 0.06, x, 0, z, schwarz); weich(laengs ? 0.08 : tief * 0.85, 0.035, laengs ? tief * 0.85 : 0.08, x, 0, z, schwarz, 0, 0.015) }
        fuss(-e * (w / 2 - 0.28), zm, true); fuss(e * (w / 2 - (eck ? tief / 2 : 0.28)), zm, true); if (eck) fuss(e * (w - tief) / 2, d / 2 - 0.2, false); q(w - 0.56, 0.04, 0.05, 0, h - 0.07, zm, schwarz)
      }
      const { n, b: sb, hoch, x: sx, z: hz } = schirmMasse(moebelstueck), seite = opt.seite === 'links' ? -1 : 1, py = -d / 2 + tief * 0.62, breit = Math.min(0.85, w * 0.6), mx = klemm(sx, -(w - breit) / 2, (w - breit) / 2)
      for (let i = 0; i < n; i++) { const p = i - (n - 1) / 2; schirm(sb, hoch, sx + p * sb * 0.98, hz + Math.abs(p) * 0.05 * (n > 2 ? 1 : 0), -p * (n > 2 ? 0.3 : 0.12), h) }
      q(breit, 0.003, 0.32, mx, h, py, stoff('#2b2f33')).castShadow = false; weich(0.42, 0.022, 0.13, mx - 0.08, h, py, schwarz, 0, 0.008); weich(0.06, 0.03, 0.1, mx + breit * 0.4, h, py, schwarz, 0, 0.012)
      const pc = (x, y0, z) => { q(0.22, 0.45, 0.44, x, y0, z, schwarz); q(0.004, 0.38, 0.38, x - Math.sign(x) * 0.112, y0 + 0.035, z, stoff('#2c3350', { roughness: 0.2 })); for (const y of [0.16, 0.3]) { const luft = rolle(g, 0.05, 0.05, 0.004, 0, 0, 0, stoff('#5468ff', { emissive: '#4a5cff', emissiveIntensity: 0.9 })); luft.rotation.z = Math.PI / 2; luft.position.set(x - Math.sign(x) * 0.115, y0 + y, z + 0.06) } }
      if (opt.rechner === 'unten') pc(seite * (w / 2 - 0.16), 0.04, -d / 2 + 0.25); if (opt.rechner === 'oben') pc(seite * (w / 2 - 0.16), h, -d / 2 + 0.25)
      if (opt.mikro === 'ja') { // Arm hinten am Tisch neben den Bildschirmen, Mikrofon hängt vorne herunter
        const s = opt.lage === 'rechts' || (opt.lage === 'mitte' && opt.rechner !== 'nein' && seite > 0) ? -1 : 1, ax = klemm(sx + s * (n * sb / 2 + 0.14), -w / 2 + 0.06, w / 2 - 0.06), az = -d / 2 + 0.07, k1 = [ax - s * 0.03, h + 0.42, az + 0.02], k2 = [ax - s * 0.12, h + 0.78, az + 0.12]
        rolle(g, 0.026, 0.026, 0.1, ax, h, az, schwarz); stab([ax, h + 0.09, az], k1, 0.014, schwarz); stab(k1, k2, 0.014, schwarz); stab([k2[0], k2[1], k2[2] - 0.04], [k2[0], k2[1], k2[2] + 0.05], 0.028, schwarz); const m = [k2[0] - s * 0.09, k2[1] - 0.09, k2[2] + 0.05]; stab(k2, m, 0.008, chrom); stab(m, [m[0] - s * 0.015, m[1] - 0.19, m[2]], 0.032, schwarz); stab([m[0] - s * 0.01, m[1] - 0.12, m[2]], [m[0] - s * 0.011, m[1] - 0.13, m[2]], 0.034, chrom)
      }
      if (opt.boxen === 'ja') for (const x of [-1, 1]) { const bx = klemm(sx + x * (n * sb / 2 + 0.09), -w / 2 + 0.07, w / 2 - 0.07); q(0.12, 0.2, 0.13, bx, h, hz + 0.03, schwarz); const m = rolle(g, 0.042, 0.042, 0.006, 0, 0, 0, metall); m.rotation.x = Math.PI / 2; m.position.set(bx, h + 0.075, hz + 0.098) }
      break }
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
    case 'spiegel': if (opt.form === 'rund') { for (const [rand, z, m] of [[0, 0, stoff('#eceff0')], [0.012, 0.002, stoff(farbe, { roughness: 0.1 })]]) { const k = rolle(g, 1, 1, 1, 0, 0, 0, m); k.geometry.dispose(); k.geometry = new THREE.CylinderGeometry(1, 1, 1, 56); k.rotation.x = Math.PI / 2; k.scale.set(w / 2 - rand, d, h / 2 - rand); k.position.set(0, h / 2, z) } break }
      q(w, h, d, 0, 0, 0, metall); q(w - 0.04, h - 0.04, 0.004, 0, 0.02, d / 2, stoff(farbe, { roughness: 0.1 })); break
    case 'fernseherwand': {
      const k = new THREE.Group(), a = Math.asin(klemm((d - 0.06) / (opt.halterung === 'geneigt' ? h : w), 0, 0.9)), gerade = opt.halterung === 'gerade', ti = gerade ? d : 0.05
      quader(k, w, h, ti, 0, -h / 2, 0, f); quader(k, w - 0.03, h - 0.03, 0.004, 0, -h / 2 + 0.015, ti / 2, stoff('#30505c', { roughness: 0.25 })); k.position.y = h / 2; g.add(k)
      if (!gerade) { if (opt.halterung === 'geneigt') k.rotation.x = a; else k.rotation.y = opt.halterung === 'links' ? -a : a; q(0.24, 0.24, 0.02, 0, h / 2 - 0.12, -d / 2 + 0.01, schwarz); q(0.05, 0.05, d / 2, 0, h / 2 - 0.025, -d / 4, schwarz) }
      break }
    case 'fernseher': case 'monitor': { const fuss = h * 0.12; q(w * 0.35, 0.015, d, 0, 0, 0, f); q(0.05, fuss, 0.04, 0, 0, 0, f); q(w, h - fuss, 0.04, 0, fuss, 0, f); q(w - 0.03, h - fuss - 0.03, 0.004, 0, fuss + 0.015, 0.02, stoff('#30505c', { roughness: 0.25 })); break }
    default: q(w, h, d, 0, 0, 0, f)
  }
  return g
}

function baueRaum(raum) {
  const form = new THREE.Shape(raum.ecken.map(([x, z]) => new THREE.Vector2(x, -z)))
  const boden = new THREE.Mesh(new THREE.ShapeGeometry(form), stoff(raum.boden)); boden.rotation.x = -Math.PI / 2; boden.position.y = 0.004; boden.receiveShadow = true; boden.userData.raum = raum.id
  welt.add(boden); boeden.push(boden)
  const ks = kanten(raum), m = stoff(pappe), luecken = alleLuecken(raum)
  for (const k of ks) {
    const g = new THREE.Group(), hoch = new THREE.Group(), flach = new THREE.Group(); g.add(hoch, flach)
    g.position.set(k.x, 0, k.z); g.rotation.y = Math.atan2(k.nx, k.nz); welt.add(g)
    // Außenecken verlängern, damit die Wandstärke dort keine Lücke lässt
    const ueber = n => { const sin = k.dx * n.dz - k.dz * n.dx, cos = k.dx * n.dx + k.dz * n.dz; return sin > 0 ? Math.min(WAND * 1.5, WAND * sin / (1 + cos + 1e-6)) : 0 }
    const v = ks[(k.i + ks.length - 1) % ks.length], n = ks[(k.i + 1) % ks.length]
    const vorn = { dx: v.dx, dz: v.dz }, sinV = vorn.dx * k.dz - vorn.dz * k.dx, cosV = vorn.dx * k.dx + vorn.dz * k.dz
    const a0 = -(sinV > 0 ? Math.min(WAND * 1.5, WAND * sinV / (1 + cosV + 1e-6)) : 0), b0 = k.l + ueber(n)
    const stueck = (a, b, y0, y1, ziel = hoch) => { if (b - a > 0.001 && y1 - y0 > 0.001) quader(ziel, b - a, y1 - y0, WAND, (a + b) / 2, y0, -WAND / 2, m) }
    // Farbe auf der Innenseite, in Stücken um Türen und Fenster herum
    const farben = raum.wandfarben ?? [], farbe = farben[k.i], links = farben[v.i] ? 0 : STREICHRAND, rechts = k.l - (farben[n.i] ? 0 : STREICHRAND)
    const streiche = (a, b, y0, y1) => {
      a = Math.max(a, links); b = Math.min(b, rechts); y0 = Math.max(y0, STREICHRAND); y1 = Math.min(y1, raum.h - STREICHRAND); if (!farbe || b - a < 0.001 || y1 - y0 < 0.001) return
      const p = new THREE.Mesh(new THREE.PlaneGeometry(b - a, y1 - y0), stoff(farbe, { roughness: 0.95 })); p.position.set((a + b) / 2, (y0 + y1) / 2, 0.002); p.receiveShadow = true; hoch.add(p)
    }
    let x = a0, xf = a0
    for (const { o, bei } of luecken.filter(l => l.wand === k.i && l.o.art !== 'heizung').sort((p, q) => p.bei - q.bei)) {
      const a = klemm(bei - o.w / 2, x, b0), b = klemm(bei + o.w / 2, a, b0), oben = Math.min(raum.h, o.y + o.h)
      for (const teil of [[x, a, 0, raum.h], [a, b, 0, o.y], [a, b, oben, raum.h]]) { stueck(...teil); streiche(...teil) } x = b
      if (o.y < FLACH) { stueck(xf, a, 0, FLACH, flach); xf = b }
      if (o.art === 'fenster') quader(hoch, b - a, oben - o.y, 0.015, (a + b) / 2, o.y, -WAND / 2, stoff('#a9dbe8', { transparent: true, opacity: 0.45, roughness: 0.1 })).castShadow = false
      if (o.art === 'tuer') { quader(hoch, b - a - 0.02, oben - o.y - 0.01, 0.03, (a + b) / 2, o.y, -WAND / 2, stoff('#dcc7a4')); quader(hoch, 0.1, 0.02, 0.07, b - 0.13, o.y + 1.02, -WAND / 2, stoff('#5b6468'))}
      if (o.y < FLACH && raum.luecken.includes(o)) { // Boden in der Öffnung, bis zum Nachbarraum durchgezogen
        const n = naechsteWand(k.x + k.dx * bei, k.z + k.dz * bei, plan.raeume.filter(r => r !== raum).flatMap(kanten)), t = n?.ab < 0.4 ? n.ab : WAND
        quader(g, b - a, 0.004, t, (a + b) / 2, 0, -t / 2, stoff(o.art === 'tuer' ? '#dcc7a4' : raum.boden)).castShadow = false
      }
    }
    stueck(x, b0, 0, raum.h); streiche(x, b0, 0, raum.h); stueck(xf, b0, 0, FLACH, flach)
    for (const o of raum.luecken) if (o.art === 'heizung' && o.wand === k.i) {
      const weiss = stoff('#fbfbf8', { roughness: 0.45 }), n = Math.max(2, Math.round(o.w / 0.07))
      quader(g, o.w, o.h, o.t * 0.6, o.bei, o.y, o.t * 0.45, weiss)
      for (let i = 0; i < n; i++) quader(g, o.w / n * 0.6, o.h * 0.9, o.t * 0.25, o.bei - o.w / 2 + o.w / n * (i + 0.5), o.y + o.h * 0.05, o.t * 0.87, weiss)
      const ventil = rolle(g, 0.022, 0.022, 0.07, 0, 0, 0, stoff('#d9dcdb')); ventil.rotation.z = Math.PI / 2; ventil.position.set(o.bei + o.w / 2 + 0.035, o.y + o.h - 0.06, o.t * 0.5)
    }
    const ax = k.x + k.dx * k.l / 2 - k.nx * 0.5, az = k.z + k.dz * k.l / 2 - k.nz * 0.5
    waende.push({ k, hoch, flach, innen: plan.raeume.some(r => r !== raum && drin(r.ecken, ax, az)) }) // Innenwände würden den Raum dahinter verdecken
  }
}

function baue() {
  welt.traverse(o => o.geometry?.dispose()); welt.clear(); waende.length = 0; boeden = []; koerper.clear()
  plan.raeume.forEach(baueRaum)
  for (const m of plan.moebel) if (steht()[m.id]) stelleKoerper(m)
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
function stelleKoerper(m) { // baut ein Möbel neu und ersetzt das bisherige
  const alt = koerper.get(m.id); if (alt) { alt.traverse(o => o.geometry?.dispose()); welt.remove(alt) }
  const g = baueMoebel(m); g.traverse(o => { o.userData.moebel = m.id }); welt.add(g); koerper.set(m.id, g); setzeKoerper(m)
}
function setzeKoerper(m) { const s = steht()[m.id], g = koerper.get(m.id); g.position.set(s.x, s.y + 0.006, s.z); g.rotation.y = s.r }
function grenzen() { const e = plan.raeume.flatMap(r => r.ecken); return e.length ? [Math.min(...e.map(p => p[0])), Math.min(...e.map(p => p[1])), Math.max(...e.map(p => p[0])), Math.max(...e.map(p => p[1]))] : [0, 0, 5, 4] }

// Rahmen, Abstände und Beschriftungen für den aktuellen Zustand
function zeigeWahl() {
  extra.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); extra.clear(); marken = []; $('marken').textContent = ''
  const marke = (el, x, y, z) => { $('marken').append(el); marken.push({ el, ort: new THREE.Vector3(x, y, z) }); return el }
  const schild = (art, text, x, y, z, tag = 'div') => { const el = document.createElement(tag); el.className = art; el.textContent = text; return marke(el, x, y, z) }
  const linie = (p, farbe, dicht = 1) => { const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: farbe, depthTest: false, transparent: true, opacity: dicht })); l.renderOrder = 9; extra.add(l) }
  if (wandModus) return zeigeWandModus(marke, schild, linie)
  if (wandblick?.bau) return zeigeWandBau(schild, linie)
  if (!wandblick) for (const raum of plan.raeume) { const [x, z] = mitte(raum); schild('raumname', raum.name, x, 0.02, z) }
  for (const m of plan.moebel) {
    const s = steht()[m.id]; if (!s || !anDerWand(m)) continue
    const an = wahl?.id === m.id, schlecht = !m.ohneLinien && warnungen(m, s).length
    if (!an && !schlecht) continue
    const u = umriss({ w: m.w + 0.02, d: m.d + 0.02 }, s), p = []
    for (let i = 0; i < 4; i++) { const a = u[i], b = u[(i + 1) % 4], y0 = s.y + 0.01, y1 = s.y + m.h + 0.01; p.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y1, b[1], a[0], y0, a[1], a[0], y1, a[1]) }
    linie(p, schlecht ? '#ff4433' : '#ffd21f')
    if (an && tafel === 'moebelstueck') zeigeAnker(m, s)
    if (an) abstaende(m, s, schild, linie)
  }
  if (wahl?.art === 'raum' && !wandblick) { const r = raumVon(wahl.id); linie(kanten(r).flatMap(k => [k.x, 0.03, k.z, k.x + k.dx * k.l, 0.03, k.z + k.dz * k.l]), '#ffd21f') }
  neuMalen()
}
// Rahmen um Türen, Fenster und Heizungen in der Wandansicht, bei der gewählten mit Abständen
function zeigeWandBau(schild, linie) {
  const k = wandVor(), raum = k.raum, ort = (t, y) => [k.x + k.dx * t + k.nx * 0.12, y, k.z + k.dz * t + k.nz * 0.12]
  const mass = (t0, y0, t1, y1) => { const l = Math.hypot(t1 - t0, y1 - y0); if (l > 0.015) { linie([...ort(t0, y0), ...ort(t1, y1)], '#ffd21f'); schild('mass', cm(l) + ' cm', ...ort((t0 + t1) / 2, (y0 + y1) / 2)) } }
  for (const { o, wand, bei } of alleLuecken(raum)) { if (wand !== k.i) continue
    const a = bei - o.w / 2, b = bei + o.w / 2, u = o.y + 0.005, h = Math.min(raum.h, o.y + o.h), an = o.id === wandblick.luecke
    const rahmen = d => linie([...ort(a - d, u), ...ort(b + d, u), ...ort(b + d, u), ...ort(b + d, h + d), ...ort(b + d, h + d), ...ort(a - d, h + d), ...ort(a - d, h + d), ...ort(a - d, u)], an ? '#ffd21f' : '#d1402f')
    rahmen(0); rahmen(0.008); if (!an) { schild('teilname', OEFFNUNG[o.art][0], ...ort(bei, (u + h) / 2)); continue }
    const my = (u + h) / 2; mass(0, my, a, my); mass(b, my, k.l, my); mass(bei, 0, bei, o.y); mass(bei, h, bei, raum.h)
    if (hebbar(o)) zeigeMitte(ort(bei, my), o.y + o.h / 2, schild, linie, k)
    if (tafel === 'luecke') { // die Kante, die beim Ändern der Größe stehen bleibt
      const leiste = (t0, y0, t1, y1) => { for (let i = 0; i < 5; i++) { const v = i * 0.006; linie(t0 === t1 ? [...ort(t0 + v * -anker.w, y0), ...ort(t1 + v * -anker.w, y1)] : [...ort(t0, y0 + v * -anker.h), ...ort(t1, y1 + v * -anker.h)], '#ffd21f') } }
      if (anker.w) leiste(anker.w < 0 ? a : b, u, anker.w < 0 ? a : b, h)
      if (hebbar(o) && anker.h) leiste(a, anker.h < 0 ? u : h, b, anker.h < 0 ? u : h)
    }
  }
  neuMalen()
}
// Kreuz auf der Mitte und ihre Höhe über dem Boden
const mitZeichen = m => m.platz === 'wand' && (m.mitte ?? ['bild', 'spiegel'].includes(m.typ))
function zeigeMitte([x, y, z], hoch, schild, linie, k) {
  const g = 0.07; linie([x - k.dx * g, y, z - k.dz * g, x + k.dx * g, y, z + k.dz * g, x, y - g, z, x, y + g, z], '#ffd21f')
  schild('mass mitte', 'Mitte ' + cm(hoch) + ' cm hoch', x, y, z); marken.at(-1).dy = 26
}
// Gelbe Fläche an der Kante, die beim Ändern der Größe stehen bleibt
function zeigeAnker(m, s) {
  const g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = s.r; extra.add(g)
  const platte = (b, h, x, y, z, dreh, dicht = 0.16) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: dicht, side: THREE.DoubleSide, depthTest: false })); p.renderOrder = 8; p.position.set(x, y, z); p.rotation.set(...dreh); g.add(p) }
  const w = ankerSeite(m, 'w'), d = ankerSeite(m, 'd'), h = ankerSeite(m, 'h')
  const leiste = (b, t, x, z) => { platte(b, t, x, m.h + 0.012, z, [Math.PI / 2, 0, 0], 0.85); platte(b, t, x, 0.012, z, [Math.PI / 2, 0, 0], 0.85) } // dazu kräftige Streifen oben und am Boden
  if (w) { platte(m.d, m.h, w * (m.w / 2 + 0.008), m.h / 2, 0, [0, Math.PI / 2, 0]); leiste(0.05, m.d, w * (m.w / 2 - 0.025), 0) }
  if (d && m.platz !== 'wand') { platte(m.w, m.h, 0, m.h / 2, d * (m.d / 2 + 0.008), [0, 0, 0]); leiste(m.w, 0.05, 0, d * (m.d / 2 - 0.025)) }
  if (h && m.platz === 'wand') platte(m.w, m.d, 0, h < 0 ? -0.008 : m.h + 0.008, 0, [Math.PI / 2, 0, 0], 0.85)
}
function abstaende(m, s, schild, linie) {
  const raum = raumBei(s.x, s.z); if (!raum) return
  const a = achsen(s.r), y = m.platz === 'wand' ? s.y + m.h / 2 : s.y + Math.min(m.h, 0.4)
  const strecken = kanten(raum).map(k => [k.x, k.z, k.x + k.dx * k.l, k.z + k.dz * k.l])
  for (const n of plan.moebel) { const t = steht()[n.id]; if (n !== m && t) for (const b of teile(n, t)) if (hoehenTreffen(m, s, b.m, b.s)) { const u = umriss(b.m, b.s); u.forEach((p, i) => strecken.push([...p, ...u[(i + 1) % 4]])) } }
  for (const h of heizungen(raum)) if (hoehenTreffen(m, s, h.m, h.s)) { const u = umriss(h.m, h.s); u.forEach((p, i) => strecken.push([...p, ...u[(i + 1) % 4]])) }
  const richtungen = [[a.xx, a.xz, m.w / 2], [-a.xx, -a.xz, m.w / 2]]
  if (m.platz !== 'wand') richtungen.push([a.zx, a.zz, m.d / 2], [-a.zx, -a.zz, m.d / 2])
  for (const [dx, dz, halb] of richtungen) {
    const x = s.x + dx * halb, z = s.z + dz * halb; let nah = Infinity
    for (const [x1, z1, x2, z2] of strecken) { const ex = x2 - x1, ez = z2 - z1, n = dx * ez - dz * ex; if (Math.abs(n) < 1e-9) continue; const t = ((x1 - x) * ez - (z1 - z) * ex) / n, u = ((x1 - x) * dz - (z1 - z) * dx) / n; if (t > -0.001 && u >= -0.001 && u <= 1.001) nah = Math.min(nah, t) }
    if (nah < 0.015 || nah === Infinity) continue
    linie([x, y, z, x + dx * nah, y, z + dz * nah], '#ffd21f'); schild('mass', cm(nah) + ' cm', x + dx * nah / 2, y, z + dz * nah / 2)
  }
  if (m.platz === 'wand') { const vorn = (h0, h1) => { if (h1 - h0 > 0.015) { linie([s.x, h0, s.z, s.x, h1, s.z], '#ffd21f'); schild('mass', cm(h1 - h0) + ' cm', s.x, (h0 + h1) / 2, s.z) } }; vorn(0, s.y); vorn(s.y + m.h, raum.h) }
  if (mitZeichen(m)) { const k = { dx: a.xx, dz: a.xz }, v = m.d / 2 + 0.01; zeigeMitte([s.x + a.zx * v, s.y + m.h / 2, s.z + a.zz * v], s.y + m.h / 2, schild, linie, k) }
}

let malen = false
const neuMalen = () => { malen = true }
const punkt = new THREE.Vector3()
function schleife() {
  requestAnimationFrame(schleife)
  if (!malen) return
  malen = false
  const hoch = wandblick || waendeHoch && !wandModus && blick.neig > 0.2
  const s = wahl?.art === 'moebel' && steht()[wahl.id], imBlick = wahl?.art === 'raum' ? wahl.id : s && finde(wahl.id).platz === 'wand' ? raumBei(s.x, s.z)?.id : null
  for (const { k, hoch: h, flach, innen } of waende) { const auf = hoch && (!innen || wandblick || k.raum.id === imBlick) && (kamera.position.x - k.x) * k.nx + (kamera.position.z - k.z) * k.nz > 0; h.visible = auf; flach.visible = !auf; h.parent.visible = !wandblick || k.raum.id === wandblick.raum }
  for (const [mid, g] of koerper) g.visible = !wandblick?.bau && anDerWand(finde(mid))
  maler.render(szene, kamera)
  const b = $('buehne').clientWidth, h = $('buehne').clientHeight
  const proMeter = h / 2 / Math.tan(kamera.fov * Math.PI / 360) / blick.weit
  for (const { el, ort, dx = 0, dy = 0, platz } of marken) { punkt.copy(ort).project(kamera); el.style.transform = `translate(${(punkt.x + 1) * b / 2 + dx}px,${(1 - punkt.y) * h / 2 + dy}px) translate(-50%,-50%)`; el.style.visibility = platz * proMeter < 76 ? 'hidden' : '' }
}
function groesse() {
  const b = $('buehne').clientWidth, h = $('buehne').clientHeight; if (!b || !h) return
  maler.setPixelRatio(Math.min(devicePixelRatio, 2)); maler.setSize(b, h, false); kamera.aspect = b / h; kamera.updateProjectionMatrix(); neuMalen()
}
new ResizeObserver(groesse).observe($('buehne'))
const farbenLesen = () => { szene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor); neuMalen() }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', farbenLesen)
new MutationObserver(farbenLesen).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

// Kamera: Punkt am Boden, um den sie kreist, dazu Abstand, Drehung und Neigung (0 = senkrecht von oben)
const blick = { x: 0, y: 0, z: 0, weit: 10, dreh: 0, neig: 0.64, fov: 38 }
function kameraSetzen() {
  blick.weit = klemm(blick.weit, 1.5, 90); blick.neig = klemm(blick.neig, 0, wandblick ? Math.PI / 2 : 1.5); blick.y = klemm(blick.y, 0, 3)
  const c = Math.cos(blick.neig)
  if (kamera.fov !== blick.fov) { kamera.fov = blick.fov; kamera.updateProjectionMatrix() }
  const s = Math.sin(blick.neig), sd = Math.sin(blick.dreh), cd = Math.cos(blick.dreh)
  kamera.up.set(-sd * c, s, -cd * c); kamera.position.set(blick.x + blick.weit * s * sd, blick.y + blick.weit * c, blick.z + blick.weit * s * cd)
  kamera.lookAt(blick.x, blick.y, blick.z); kamera.updateMatrixWorld(); neuMalen()
}
// Der Teil der Bühne, den die Tafel nicht verdeckt
function frei() { const b = $('buehne').clientWidth, h = $('buehne').clientHeight, t = $('tafel'); return t.hidden ? { b, h } : innerWidth > 760 ? { b: b - t.offsetWidth, h } : { b, h: h - t.offsetHeight } }
// Woran sich die Ansicht beim Zoomen und Schieben festhält: am Boden, bei flachem Blick an einer Ebene quer zur Blickrichtung.
// Der Boden liegt bei flachem Blick viel zu weit hinten, dann springt die Ansicht.
function ankerBei(x, y, durch = new THREE.Vector3(blick.x, blick.y, blick.z)) {
  const r = $('bild').getBoundingClientRect(); zielen({ clientX: x + r.left, clientY: y + r.top })
  if (blick.neig < 1) return aufHoehe(durch.y)
  ebene.setFromNormalAndCoplanarPoint(kamera.getWorldDirection(new THREE.Vector3()), durch); return strahl.ray.intersectPlane(ebene, new THREE.Vector3())
}
const bildPunkt = (x, y, z) => { punkt.set(x, y, z).project(kamera); return [(punkt.x + 1) * $('buehne').clientWidth / 2, (1 - punkt.y) * $('buehne').clientHeight / 2] }
function schiebe(p, bx, by) { const q = ankerBei(bx, by, p); if (q) { blick.x += p.x - q.x; blick.y += p.y - q.y; blick.z += p.z - q.z; kameraSetzen() } } // legt den Punkt p unter die Bildstelle bx, by
// Schiebt die Ansicht nur, wenn die Stelle sonst verdeckt wäre. Zoom und Drehung bleiben, wie sie sind.
function insBild({ x, y, z }) { const { b, h } = frei(), [px, py] = bildPunkt(x, y, z), nx = klemm(px, 50, b - 50), ny = klemm(py, Math.min(150, h * 0.4), h * 0.72); if (nx !== px || ny !== py) schiebe(new THREE.Vector3(x, y, z), nx, ny) }

// Fährt die Kamera weich zu einem neuen Stand. Bildgröße (sicht) statt Abstand mischen, sonst pumpt das Bild beim Wechsel der Brennweite.
let fahrt = null
const sichtVon = b => b.weit * Math.tan(b.fov * Math.PI / 360)
const kurz = w => Math.atan2(Math.sin(w), Math.cos(w)) // Winkel auf dem kürzesten Weg
function mischen(a, b, t) {
  for (const k of ['x', 'y', 'z', 'neig', 'fov']) blick[k] = a[k] + (b[k] - a[k]) * t
  blick.dreh = a.dreh + kurz(b.dreh - a.dreh) * t; blick.weit = (sichtVon(a) + (sichtVon(b) - sichtVon(a)) * t) / Math.tan(blick.fov * Math.PI / 360); kameraSetzen()
}
function fahre(ziel) {
  const von = { ...blick }, start = performance.now(), dauer = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 280, diese = fahrt = { ziel }
  const schritt = jetzt => { if (fahrt !== diese) return; const t = klemm((jetzt - start) / dauer, 0, 1); mischen(von, ziel, 1 - (1 - t) ** 3); if (t < 1) requestAnimationFrame(schritt); else { fahrt = null; knoepfe() } }
  requestAnimationFrame(schritt)
}
function fahrtBeenden() { if (fahrt) { const z = fahrt.ziel; fahrt = null; mischen(z, z, 1) } }
// Rechnet aus, wo eine andere Kamerafunktion landen würde, ohne schon hinzuspringen
function standNach(f) { const alt = { ...blick }; f(); const ziel = { ...blick }; Object.assign(blick, alt); kameraSetzen(); return ziel }

// ---------- Wandansicht: eine Wand genau von vorne ----------
let wandblick = null, wandHinweis = false // { raum, i, zoom: selbst eingestellte Bildgröße und Höhe, bau: Türen und Fenster statt Möbel, ausEditor, luecke }
const bauStand = () => wandModus ?? wandblick // wo gerade Türen, Fenster und Heizungen bearbeitet werden: von oben oder an der Wand
const gewaehlt = () => { const b = bauStand(); return b?.luecke && raumVon(b.raum) ? alleLuecken(raumVon(b.raum)).find(l => l.o.id === b.luecke) : null }
const wandVor = () => kanten(raumVon(wandblick.raum))[wandblick.i]
// In der Wandansicht sind nur Sachen zu sehen, die an dieser Wand hängen oder nah davor stehen
function anDerWand(m) {
  if (!wandblick) return true
  const s = steht()[m.id], k = wandVor(), t = (s.x - k.x) * k.dx + (s.z - k.z) * k.dz, ab = (s.x - k.x) * k.nx + (s.z - k.z) * k.nz
  return ab > 0 && ab - reich(m, s.r, k.nx, k.nz) < 0.6 && t > -0.05 && t < k.l + 0.05
}
// Kamerastand, bei dem die Wand den freien Teil des Bildes füllt. Lange Brennweite, damit sie flach wirkt wie eine Zeichnung.
const wandStand = k => standNach(() => {
  const { b, h } = frei(), oben = Math.min(80, h * 0.2), unten = Math.min(130, h * 0.2), proMeter = Math.min(b * 0.86 / (k.l + 0.3), (h - oben - unten) / (k.raum.h + 0.2))
  Object.assign(blick, { x: k.x + k.dx * k.l / 2, y: k.raum.h / 2, z: k.z + k.dz * k.l / 2, dreh: Math.atan2(k.nx, k.nz), neig: Math.PI / 2, fov: 16, weit: $('buehne').clientHeight / 2 / Math.tan(8 * Math.PI / 180) / proMeter })
  const m = new THREE.Vector3(blick.x, blick.y, blick.z); kameraSetzen(); if (wandblick?.zoom) blick.weit = wandblick.zoom.sicht / Math.tan(8 * Math.PI / 180), kameraSetzen()
  schiebe(m, b / 2, oben + (h - oben - unten) / 2); if (wandblick?.zoom) { blick.y = wandblick.zoom.y; kameraSetzen() }
})
const zoomMerken = () => { if (wandblick) wandblick.zoom = { sicht: sichtVon(blick), y: blick.y } } // bleibt beim Wechsel zur nächsten Wand
function kameraAufWand(k, extra = {}) {
  const { zoom, bau, ausEditor } = wandblick ?? {}; if (wandblick?.luecke && !(wandblick.raum === k.raum.id && wandblick.i === k.i)) zeigeTafel(null)
  wandblick = { zoom, bau, ausEditor, ...extra, raum: k.raum.id, i: k.i }
  if (wahl && !(wahl.art === 'moebel' && steht()[wahl.id] && anDerWand(finde(wahl.id)))) { wahl = null; zeigeTafel(null) }
  fahre(wandStand(k)); knoepfe(); zeigeWandkarte(); zeigeWahl(); if (tafel === 'moebelstueck' || tafel === 'streichen') zeigeTafel(tafel)
  if (!wandHinweis) { wandHinweis = true; melde('Seitlich wischen dreht zur nächsten Wand. Nach unten ziehen führt wieder raus.') }
}
// Zurück in den Raum, mit derselben Blickrichtung, damit man weiß, wo man war
function wandblickAus() {
  if (!wandblick) return
  if (tafel === 'luecke' || tafel === 'streichen') zeigeTafel(null)
  if (wandblick.ausEditor && raumVon(wandblick.raum)) return wandModusAn(raumVon(wandblick.raum))
  const raum = raumVon(wandblick.raum), dreh = raum?.ecken[wandblick.i] ? Math.atan2(wandVor().nx, wandVor().nz) : 0; wandblick = null
  fahre(standNach(() => raum ? kameraAufRaum(raum, false, 0.3, dreh) : kameraAufAlles())); knoepfe(); zeigeWahl(); if (tafel === 'moebelstueck') zeigeTafel(tafel)
}
function wandDaneben(schritt) { const ks = kanten(raumVon(wandblick.raum)); let i = wandblick.i; do i = (i + schritt + ks.length) % ks.length; while (ks[i].l < 0.4 && i !== wandblick.i); return ks[i] }
// Türen, Fenster und Heizungen von vorne bearbeiten. Aus dem Raumeditor heraus geht es danach dorthin zurück.
function wandBauAn() {
  if (!wandModus) { wandblick.bau = true; delete wandblick.luecke; wahl = null; zeigeTafel(null); knoepfe(); zeigeWahl(); return melde('Türen, Fenster und Heizungen lassen sich hier an der Wand verschieben.') }
  const raum = raumVon(wandModus.raum), l = gewaehlt(), i = l?.wand ?? wandModus.wand, k = i != null ? kanten(raum)[i] : wandZu(raum, 0)?.k; if (!k) return
  const luecke = l?.o.id, offen = tafel === 'luecke'; wandModus = null; $('meldung').hidden = true; zeigeTafel(null); baue(); wandblick = null
  kameraAufWand(k, { bau: true, ausEditor: true }); if (luecke) { wandblick.luecke = luecke; if (offen) { zeigeTafel('luecke'); lueckeInsBild() } zeigeWahl() }
}
function lueckeInsBild() { // ohne eigenen Zoom rückt die ganze Wand neben die Leiste
  if (!wandblick.zoom) return fahre(wandStand(wandVor()))
  const { o, bei } = gewaehlt(), k = wandVor(); insBild({ x: k.x + k.dx * bei, y: o.y + o.h / 2, z: k.z + k.dz * bei })
}
function bauFertig() {
  if (wandModus) { wandModusAus(); return kameraAufAlles() }
  if (tafel === 'luecke') zeigeTafel(null)
  if (wandblick.ausEditor) { wandblick = null; wahl = null; knoepfe(); zeigeWahl(); return kameraAufAlles() }
  delete wandblick.luecke; wandblick.bau = false; knoepfe(); zeigeWahl()
}
// Stelle auf der Wand unter dem Finger: t entlang der Wand von links, y Höhe über dem Boden
function aufWand(k) {
  ebene.setFromNormalAndCoplanarPoint(new THREE.Vector3(k.nx, 0, k.nz), new THREE.Vector3(k.x, 0, k.z)); const p = strahl.ray.intersectPlane(ebene, new THREE.Vector3())
  return p && { t: (p.x - k.x) * k.dx + (p.z - k.z) * k.dz, y: p.y }
}
const hebbar = o => o.art === 'fenster' || o.art === 'heizung' // Türen und Durchgänge fangen am Boden an
function zieheOeffnung() {
  const k = wandVor(), p = aufWand(k), raum = raumVon(wandblick.raum); if (!p) return
  const o = uebernimm(raum, zug.luecke), andere = alleLuecken(raum).filter(l => l.wand === k.i && l.o !== o)
  const fange = (wert, ziele) => ziele.filter(z => Math.abs(z - wert) < 0.04).sort((a, b) => Math.abs(a - wert) - Math.abs(b - wert))[0] ?? wert // Mitte der Wand, Mitte und Kanten der Nachbarn
  o.bei = klemm(fange(p.t + zug.dt, [k.l / 2, ...andere.map(l => l.bei)]), o.w / 2, k.l - o.w / 2)
  if (hebbar(o)) o.y = klemm(fange(p.y + zug.dy, andere.flatMap(l => [l.o.y, l.o.y + l.o.h - o.h])), 0, Math.max(0, raum.h - o.h))
  baue()
}
// Größe mit Ankerpunkt wie bei Möbeln, links und rechts von innen gesehen
function setzeOeffnung(f, wert) {
  const raum = raumVon(bauStand().raum), o = uebernimm(raum, bauStand().luecke), l = kanten(raum)[o.wand].l
  massStart ??= { w: o.w, h: o.h, bei: o.bei, y: o.y }; const alt = massStart; Object.assign(o, alt)
  if (f === 'w') { o.w = Math.min(wert, l); o.bei = klemm(alt.bei - anker.w * (o.w - alt.w) / 2, o.w / 2, l - o.w / 2) }
  else { o.h = Math.min(wert, raum.h); if (hebbar(o)) o.y = klemm(alt.y - (o.h - alt.h) * (anker.h + 1) / 2, 0, raum.h - o.h) }
}
// Wischen in der Wandansicht: seitlich dreht zur Nachbarwand, nach unten kippt die Ansicht heraus
function wischeWand(dx, dy) {
  zug.achse ??= Math.abs(dx) > Math.abs(dy) ? 'seite' : 'kippen'; zug.von ??= { ...blick }
  if (zug.achse === 'seite') { const s = dx < 0 ? 1 : -1; if (zug.schritt !== s) { zug.schritt = s; zug.nach = wandStand(wandDaneben(s)) } zug.teil = klemm(Math.abs(dx) / (frei().b * 0.55), 0, 1); mischen(zug.von, zug.nach, zug.teil) } else { blick.neig = Math.PI / 2 - Math.max(0, dy) * 0.005; kameraSetzen() }
}
function wischenEnde(z) { if (z.achse === 'seite' && z.teil > 0.18) kameraAufWand(wandDaneben(z.schritt)); else if (z.achse === 'kippen' && blick.neig < 1.35) wandblickAus(); else fahre(z.von) }
// Kleiner Grundriss: zeigt Raum und Wand, vor der man steht. Antippen springt dorthin.
function zeigeWandkarte() {
  const [x0, z0, x1, z1] = grenzen(), gr = Math.max(x1 - x0, z1 - z0), k = wandVor(), mx = k.x + k.dx * k.l / 2, mz = k.z + k.dz * k.l / 2, p = gr * 0.045
  const pfeil = [[mx + k.nx * p * 1.2, mz + k.nz * p * 1.2], [mx + k.nx * p * 4 + k.dx * p * 1.5, mz + k.nz * p * 4 + k.dz * p * 1.5], [mx + k.nx * p * 4 - k.dx * p * 1.5, mz + k.nz * p * 4 - k.dz * p * 1.5]]
  $('wandkarte').innerHTML = `<svg viewBox="${x0 - p * 1.5} ${z0 - p * 1.5} ${x1 - x0 + p * 3} ${z1 - z0 + p * 3}">` + plan.raeume.map(r => `<polygon data-raum="${r.id}" points="${r.ecken.map(e => e.join()).join(' ')}" class="${r === k.raum ? 'an' : ''}" stroke-width="${gr * 0.012}"/>`).join('') +
    `<line class="wand" x1="${k.x}" y1="${k.z}" x2="${k.x + k.dx * k.l}" y2="${k.z + k.dz * k.l}" stroke-width="${gr * 0.045}"/><polygon class="pfeil" points="${pfeil.map(e => e.join()).join(' ')}"/>` +
    kanten(k.raum).map(w => `<line class="griffwand" data-wand="${w.i}" x1="${w.x}" y1="${w.z}" x2="${w.x + w.dx * w.l}" y2="${w.z + w.dz * w.l}" stroke-width="${gr * 0.13}"/>`).join('') + '</svg>'
  $('wandraeume').innerHTML = plan.raeume.map(r => `<button data-raum="${r.id}" class="${r === k.raum ? 'an' : ''}">${esc(r.name)}</button>`).join('')
  $('wandraeume').querySelector('.an').scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
// In einen anderen Raum: dort auf die Wand, die in dieselbe Richtung liegt
function wandImRaum(rid) { const d = Math.atan2(wandVor().nx, wandVor().nz), k = wandZu(raumVon(rid), d)?.k; if (k) kameraAufWand(k) }
const wandZu = (raum, dreh) => kanten(raum).filter(k => k.l > 0.4).map(k => ({ k, passt: k.nx * Math.sin(dreh) + k.nz * Math.cos(dreh) })).sort((a, b) => Math.abs(b.passt - a.passt) > 0.05 ? b.passt - a.passt : b.k.l - a.k.l)[0]
// Die Wand des Raums in der Bildmitte, auf die man gerade am ehesten schaut
function wandVoraus() {
  const s = wahl?.art === 'moebel' && steht()[wahl.id], raum = (wahl?.art === 'raum' ? raumVon(wahl.id) : s && raumBei(s.x, s.z)) || raumBei(blick.x, blick.z) || plan.raeume[0]; if (!raum) return null
  return wandZu(raum, blick.dreh)
}

function kameraAuf([x0, z0, x1, z1], oben, dreh = 0) {
  wandblick = null; fahrt = null
  const { b, h } = frei(), punkte = [x0, x1].flatMap(x => [z0, z1].flatMap(z => [0, oben ? 0 : 2.4].map(y => [x, y, z])))
  Object.assign(blick, { x: (x0 + x1) / 2, y: 0, z: (z0 + z1) / 2, dreh, neig: oben ? 0 : 0.64, fov: 38 })
  for (blick.weit = 3; blick.weit < 60; blick.weit *= 1.04) { // so nah heran, dass gerade alles in den freien Teil passt
    blick.x = (x0 + x1) / 2; blick.z = (z0 + z1) / 2; kameraSetzen(); schiebe(new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), b / 2, h * (oben ? 0.5 : 0.56))
    if (punkte.every(p => { const [x, y] = bildPunkt(...p); return x > b * 0.05 && x < b * 0.95 && y > Math.min(80, h * 0.2) && y < h - Math.min(80, h * 0.12) })) break
  }
  knoepfe()
}
const kameraAufAlles = oben => kameraAuf(grenzen(), oben)
const kameraAufRaum = (raum, oben, luft = 0, dreh = 0) => kameraAuf([Math.min(...raum.ecken.map(e => e[0])) - luft, Math.min(...raum.ecken.map(e => e[1])) - luft, Math.max(...raum.ecken.map(e => e[0])) + luft, Math.max(...raum.ecken.map(e => e[1])) + luft], oben, dreh)

// ---------- Tippen und Ziehen ----------
const strahl = new THREE.Raycaster(), ebene = new THREE.Plane()
function zielen(e) { const r = $('bild').getBoundingClientRect(); strahl.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), kamera) }
const aufHoehe = y => { ebene.set(new THREE.Vector3(0, 1, 0), -y); return strahl.ray.intersectPlane(ebene, new THREE.Vector3()) }
// Alle Finger laufen über diese eine Stelle: ein Finger zieht ein Teil oder dreht die Ansicht, zwei Finger bewegen immer nur die Kamera.
let zug = null, geste = null
const finger = new Map(), buehne = $('buehne')
function beginne(e, griff) {
  const z = { art: 'blick', x: e.clientX, y: e.clientY, schieben: e.button === 2 || e.shiftKey }
  if (wandModus) {
    const raum = raumVon(wandModus.raum), p = aufHoehe(0)
    Object.assign(z, { p, raum, start: kopie(raum), schieben: true })
    if (griff) return Object.assign(z, { art: griff.dataset.art, i: +griff.dataset.i, luecke: griff.dataset.luecke })
    const b = strahl.intersectObjects(boeden)[0]?.object.userData.raum
    if (b === raum.id) return Object.assign(z, { art: 'raum', lage: raumLage(raum) })
    z.nachbar = b
    return z
  }
  if (wandblick?.bau) { // die gewählte zuerst, sonst die kleinste unter dem Finger
    const k = wandVor(), p = aufWand(k), rand = 0.06, da = p && alleLuecken(k.raum).filter(({ o, wand, bei }) => wand === k.i && Math.abs(p.t - bei) < o.w / 2 + rand && p.y > o.y - rand && p.y < o.y + o.h + rand).sort((a, b) => (b.o.id === wandblick.luecke) - (a.o.id === wandblick.luecke) || a.o.w * a.o.h - b.o.w * b.o.h)[0]
    return da ? Object.assign(z, { art: 'oeffnung', luecke: da.o.id, dt: da.bei - p.t, dy: da.o.y - p.y }) : z
  }
  const t = strahl.intersectObjects([...[...koerper.values()].filter(g => g.visible), ...waende.filter(w => w.hoch.visible && w.hoch.parent.visible).map(w => w.hoch), ...boeden], true)[0], mid = t?.object.userData.moebel
  z.raumId = t?.object.userData.raum
  if (!mid) return z
  const s = steht()[mid], m = finde(mid)
  Object.assign(z, { art: 'moebel', mid, hoehe: t.point.y, dx: s.x - t.point.x, dz: s.z - t.point.z, dy: s.y - t.point.y, mit: ladung(m, s) })
  const w = m.platz === 'wand' && naechsteWand(s.x, s.z, waende.map(v => v.k))
  if (w) { z.wand = w.k; z.dt = w.t - ((t.point.x - w.k.x) * w.k.dx + (t.point.z - w.k.z) * w.k.dz) }
  return z
}
// Wo der Finger bei Sachen hinzeigt, die auf Möbeln stehen: die oberste Fläche unter dem Finger zählt, sonst der Boden
function aufAblage(m) {
  for (const { n, s, y } of flaechen(m).sort((a, b) => b.y - a.y)) {
    const p = aufHoehe(y - zug.dy); if (p && drin(umriss(n, s), p.x + zug.dx, p.z + zug.dz)) { p.y = y; return p }
  }
  const p = aufHoehe(-zug.dy); if (p) p.y = 0; return p
}
// Von vorne gesehen: auf die Fläche an dieser Wand, die dem Finger am nächsten ist
function ablageVorne(m, s, k, y) {
  const lage = p => [(p.x - k.x) * k.dx + (p.z - k.z) * k.dz, (p.x - k.x) * k.nx + (p.z - k.z) * k.nz], [t, ab] = lage(s)
  const da = flaechen(m).map(a => { const [t2, ab2] = lage(a.s); return { ...a, ab: ab2, passt: Math.abs(t - t2) < reich(a.n, a.s.r, k.dx, k.dz) && ab2 > 0 && ab2 - reich(a.n, a.s.r, k.nx, k.nz) < 0.3 } }).filter(a => a.passt).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]
  if (da && Math.abs(da.y - y) < Math.abs(y)) { if (!drin(umriss(da.n, da.s), s.x, s.z)) { const weg = Math.max(da.ab, reich(m, s.r, k.nx, k.nz)) - ab; s.x += k.nx * weg; s.z += k.nz * weg } s.y = da.y }
  else s.y = ablageHoehe(m, s)
}
function ziehe(e) {
  zielen(e)
  if (zug.art === 'blick') {
    const dx = e.clientX - zug.lx, dy = e.clientY - zug.ly; zug.lx = e.clientX; zug.ly = e.clientY
    if (wandblick && !zug.schieben) return wischeWand(e.clientX - zug.x, e.clientY - zug.y)
    if (!zug.schieben) { blick.dreh -= dx * 0.006; blick.neig -= dy * 0.006; return kameraSetzen() }
    const r = $('bild').getBoundingClientRect(), p = ankerBei(e.clientX - r.left - dx, e.clientY - r.top - dy); if (p) schiebe(p, e.clientX - r.left, e.clientY - r.top)
    return
  }
  if (wandModus) return zieheWand()
  if (zug.art === 'oeffnung') return zieheOeffnung()
  const m = finde(zug.mid), s = steht()[zug.mid]
  if (m.platz === 'wand') { zieheAnWand(m, s); tragen(s, zug.mit) } else if (wandblick) { // von vorne gesehen nur an der Wand entlang
    const k = wandVor(); ebene.setFromNormalAndCoplanarPoint(new THREE.Vector3(k.nx, 0, k.nz), new THREE.Vector3(s.x, 0, s.z)); const p = strahl.ray.intersectPlane(ebene, new THREE.Vector3()); if (!p) return
    const t = (p.x - s.x) * k.dx + (p.z - s.z) * k.dz; zug.griff ??= t; s.x += k.dx * (t - zug.griff); s.z += k.dz * (t - zug.griff)
    if (m.platz === 'oben') ablageVorne(m, s, k, p.y + zug.dy)
    tragen(s, zug.mit)
  } else {
    const p = m.platz === 'oben' ? aufAblage(m) : aufHoehe(zug.hoehe); if (!p) return
    s.x = p.x + zug.dx; s.z = p.z + zug.dz
    if (m.platz === 'oben') s.y = ablageHoehe(m, s, p.y)
    einrasten(m, s, zug.mit.map(o => o.n.id))
    if (m.platz === 'oben') s.y = ablageHoehe(m, s, s.y)
    tragen(s, zug.mit)
  }
  setzeKoerper(m); zeigeWahl()
}
const paar = () => { const [a, b] = [...finger.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, weit: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), winkel: Math.atan2(b.y - a.y, b.x - a.x) } }
function zieheGeste() {
  const n = paar(), r = $('bild').getBoundingClientRect(), p = ankerBei(geste.x - r.left, geste.y - r.top)
  const d = Math.atan2(Math.sin(n.winkel - geste.winkel), Math.cos(n.winkel - geste.winkel)); geste.gedreht += d
  if (Math.abs(geste.gedreht) > 0.12) geste.dreht = true // erst ab einer deutlichen Drehung, sonst kippt das Bild beim Zoomen
  blick.weit *= geste.weit / n.weit; if (geste.dreht && !wandModus && !wandblick) blick.dreh += d
  kameraSetzen(); if (p) schiebe(p, n.x - r.left, n.y - r.top)
  Object.assign(geste, n); zoomMerken()
}
buehne.addEventListener('pointerdown', e => {
  const griff = e.target.closest('.griff')
  if (e.target !== $('bild') && !griff) return
  document.activeElement?.blur(); fahrtBeenden()
  buehne.setPointerCapture(e.pointerId); finger.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (finger.size === 1) { zielen(e); zug = beginne(e, griff); return }
  if (zug?.bewegt && zug.art !== 'blick') { plan = JSON.parse(stand); baue() } // angefangenes Ziehen zurücknehmen
  if (zug?.achse) mischen(zug.von, zug.von, 1) // Wischen abgebrochen, jetzt wird gezoomt
  zug = null; geste = finger.size === 2 ? { ...paar(), gedreht: 0 } : null
})
buehne.addEventListener('pointermove', e => {
  if (!finger.has(e.pointerId)) return
  finger.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (geste) return zieheGeste()
  if (!zug) return
  if (!zug.bewegt) {
    if (Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 7) return
    zug.bewegt = true; zug.lx = e.clientX; zug.ly = e.clientY
    if (zug.art === 'oeffnung' && wandblick.luecke !== zug.luecke) { wandblick.luecke = zug.luecke; if (tafel) zeigeTafel('luecke') }
    if (zug.mid && wahl?.id !== zug.mid) { wahl = { art: 'moebel', id: zug.mid }; if (tafel) zeigeTafel('moebelstueck') }
  }
  ziehe(e)
})
function loslassen(e) {
  if (!finger.delete(e.pointerId)) return
  const z = zug; zug = null; geste = null // nach zwei Fingern bewirkt der übrige Finger nichts mehr
  if (!z) return knoepfe()
  if (e.type === 'pointercancel' && z.achse) return wischenEnde({ ...z, teil: 0, achse: 'seite' })
  if (e.type === 'pointercancel') { if (z.bewegt && z.art !== 'blick') { plan = JSON.parse(stand); baue() } return }
  if (z.bewegt) { if (z.art === 'blick' && z.achse) return wischenEnde(z)
    if (z.art === 'blick') { if (tafel === 'moebelstueck') zeigeWahl()
    const v = !wandModus && !z.schieben && blick.neig > 1.3 && wandVoraus(); if (v && v.passt > 0.9) kameraAufWand(v.k) // fast waagerecht auf eine Wand geschaut: genau von vorne einrasten
    return knoepfe() } geaendert(!z.mid); if (tafel && (z.mid || wandModus || z.art === 'oeffnung')) zeigeTafel(tafel); return }
  if (wandModus) return tippeWand(z)
  if (wandblick?.bau) { if (z.art === 'oeffnung') { wandblick.luecke = z.luecke; zeigeTafel('luecke'); lueckeInsBild() } else { delete wandblick.luecke; zeigeTafel(null) } return zeigeWahl() }
  if (z.mid) { wahl = { art: 'moebel', id: z.mid }; zeigeTafel('moebelstueck'); const s = steht()[z.mid]; insBild(s) } else if (z.raumId) { wahl = { art: 'raum', id: z.raumId }; zeigeTafel('raum') } else { wahl = null; zeigeTafel(null) }
  zeigeWahl()
}
buehne.addEventListener('pointerup', loslassen); buehne.addEventListener('pointercancel', loslassen)
addEventListener('gesturestart', e => e.preventDefault()) // Safari: Seitenzoom mit zwei Fingern
buehne.addEventListener('contextmenu', e => e.preventDefault())
buehne.addEventListener('wheel', e => { if (e.target !== $('bild')) return; e.preventDefault(); const r = $('bild').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = ankerBei(x, y); blick.weit *= Math.exp(klemm(e.deltaY, -80, 80) * 0.0025); kameraSetzen(); if (p) schiebe(p, x, y); zoomMerken() }, { passive: false })

// Was auf einem Möbel steht und beim Bewegen mitkommt
const ladung = (m, s) => deckel(m, s) === null ? [] : plan.moebel.filter(n => n.platz === 'oben' && steht()[n.id] && Math.abs(steht()[n.id].y - deckel(m, s)) < 0.03 && drin(umriss(m, s), steht()[n.id].x, steht()[n.id].z)).map(n => { const o = steht()[n.id], a = achsen(s.r), x = o.x - s.x, z = o.z - s.z; return { n, u: x * a.xx + z * a.xz, v: x * a.zx + z * a.zz, r: o.r - s.r, hoch: o.y - s.y } })
// Nimmt man das Möbel weg, fällt nichts in der Luft hängen: alles darauf kommt auf die nächste Fläche darunter
function absetzen(m) { const s = steht()[m.id]; if (!s) return; const mit = ladung(m, s); delete steht()[m.id]; for (const { n } of mit) steht()[n.id].y = ablageHoehe(n, steht()[n.id]) }
function tragen(s, mit) { const a = achsen(s.r); for (const { n, u, v, r, hoch } of mit) { Object.assign(steht()[n.id], { y: s.y + hoch, x: s.x + u * a.xx + v * a.zx, z: s.z + u * a.xz + v * a.zz, r: s.r + r }); setzeKoerper(n) } }
function zieheAnWand(m, s) {
  if (blick.neig < 0.35) { const p = aufHoehe(zug.hoehe); if (!p) return; const n = naechsteWand(p.x, p.z, waende.map(w => w.k)); return anWand(m, s, n.k, n.t, s.y) }
  const treffer = k => {
    ebene.setFromNormalAndCoplanarPoint(new THREE.Vector3(k.nx, 0, k.nz), new THREE.Vector3(k.x, 0, k.z)); const p = strahl.ray.intersectPlane(ebene, new THREE.Vector3()); if (!p) return null
    const t = (p.x - k.x) * k.dx + (p.z - k.z) * k.dz; return t >= -0.1 && t <= k.l + 0.1 && p.y >= -0.2 && p.y <= k.raum.h + 0.3 ? { k, t, y: p.y, weit: p.distanceTo(kamera.position) } : null
  }
  const n = treffer(zug.wand) ?? waende.filter(w => w.hoch.visible && !wandblick).map(w => treffer(w.k)).filter(Boolean).sort((a, b) => a.weit - b.weit)[0]
  if (!n) return
  if (n.k !== zug.wand) { zug.wand = n.k; zug.dt = 0 }
  anWand(m, s, n.k, n.t + zug.dt, n.y + zug.dy)
}
// ---------- Größe ändern mit Ankerpunkt ----------
// anker: welche Kante stehen bleibt, je Maß -1, 0 (Mitte) oder 1. Links und rechts gelten so, wie man das Möbel gerade sieht.
const anker = { w: -1, d: -1, h: -1 }
function ankerSeite(m, f) { // dieselbe Kante aus Sicht des Möbels
  if (f === 'd' && m.platz === 'wand') return -1 // hängt mit der Rückseite an der Wand
  if (f === 'h' && m.platz !== 'wand') return -1 // steht auf
  if (f !== 'w') return anker[f]
  const a = achsen(steht()[m.id]?.r ?? 0), vorn = a.xx * Math.cos(blick.dreh) - a.xz * Math.sin(blick.dreh)
  return vorn < 0 ? -anker.w : anker.w
}
let massStart = null // Stand vor dem Schieben, damit der Regler hin und zurück genau rechnet
function setzeMass(m, f, wert) {
  massStart ??= structuredClone({ mass: { w: m.w, d: m.d, h: m.h }, steht: plan.varianten.map(v => v.steht) })
  const seite = ankerSeite(m, f), alt = { ...m, ...massStart.mass }, mehr = wert - alt[f]
  Object.assign(m, massStart.mass, { [f]: wert })
  plan.varianten.forEach((v, i) => {
    v.steht = structuredClone(massStart.steht[i]); const s = v.steht[m.id]; if (!s) return
    if (f === 'h') {
      const auf = plan.moebel.filter(n => n.platz === 'oben').map(n => v.steht[n.id]).filter(o => o && deckel(alt, s) !== null && Math.abs(o.y - deckel(alt, s)) < 0.03 && drin(umriss(alt, s), o.x, o.z))
      if (m.platz === 'wand') s.y = klemm(s.y - mehr * (seite + 1) / 2, 0, Math.max(0, (raumBei(s.x, s.z)?.h ?? 9) - wert))
      for (const o of auf) o.y = deckel(m, s)
      return
    }
    const a = achsen(s.r), [x, z] = f === 'w' ? [a.xx, a.xz] : [a.zx, a.zz]
    s.x -= x * seite * mehr / 2; s.z -= z * seite * mehr / 2
  })
}

function dreheMoebel(m, r) { const s = steht()[m.id], mit = ladung(m, s); s.r = r; tragen(s, mit); setzeKoerper(m); zeigeWahl() }

// ---------- Räume und Wände bearbeiten ----------
// Merkt sich einen Raum samt Möbeln in allen Varianten. formeRaum rechnet immer von diesem Stand aus,
// damit ein Raum beim Schieben keine Möbel aus anderen Räumen mitnimmt.
const raumLage = raum => ({ ecken: structuredClone(raum.ecken), dinge: plan.varianten.flatMap(v => Object.values(v.steht)).filter(s => drin(raum.ecken, s.x, s.z)).map(s => ({ s, x: s.x, z: s.z, r: s.r })) })
function formeRaum(raum, f, dreh = 0, lage = raumLage(raum)) { raum.ecken = lage.ecken.map(e => f(...e)); for (const { s, x, z, r } of lage.dinge) { [s.x, s.z] = f(x, z); s.r = r + dreh } }
const dreheRaum = (raum, w) => { const [mx, mz] = mitte(raum), c = Math.cos(w), s = Math.sin(w); formeRaum(raum, (x, z) => [mx + (x - mx) * c + (z - mz) * s, mz - (x - mx) * s + (z - mz) * c], w) }

// Andocken: die Wände der Nachbarräume, um die Dicke der Innenwand nach außen versetzt
const andockwaende = raum => plan.raeume.filter(r => r !== raum).flatMap(kanten).map(k => ({ ...k, x: k.x - k.nx * INNENWAND, z: k.z - k.nz * INNENWAND }))
function dockeEcke(raum, p) {
  let best = null; const ks = andockwaende(raum)
  for (const k of ks) for (const t of [0, k.l]) { const e = [k.x + k.dx * t, k.z + k.dz * t], d = Math.hypot(p[0] - e[0], p[1] - e[1]); if (d < 0.25 && !(best?.d <= d)) best = { d, e } }
  if (!best) for (const k of ks) { const t = (p[0] - k.x) * k.dx + (p[1] - k.z) * k.dz, d = Math.abs((p[0] - k.x) * k.nx + (p[1] - k.z) * k.nz); if (t > 0 && t < k.l && d < 0.18 && !(best?.d <= d)) best = { d, e: [k.x + k.dx * t, k.z + k.dz * t] } }
  return best?.e
}
// Wie weit muss ein Raum mit diesen Wänden rutschen, damit er bündig an den Nachbarn passt?
function dockeRaum(raum, eigene) {
  const paare = []
  for (const e of eigene) for (const k of andockwaende(raum)) {
    if (e.dx * k.dx + e.dz * k.dz > -0.999) continue
    const ab = (e.x + e.dx * e.l / 2 - k.x) * k.nx + (e.z + e.dz * e.l / 2 - k.z) * k.nz, t = (e.x - k.x) * k.dx + (e.z - k.z) * k.dz
    if (Math.abs(ab) < 0.3 && t > -0.25 && t - e.l < k.l + 0.25) paare.push({ k, ab, enden: [-t, k.l - t, e.l - t, k.l + e.l - t] })
  }
  const a = paare.sort((p, q) => Math.abs(p.ab) - Math.abs(q.ab))[0]; if (!a) return [0, 0]
  let x = -a.ab * a.k.nx, z = -a.ab * a.k.nz
  const quer = paare.find(p => Math.abs(p.k.nx * a.k.nx + p.k.nz * a.k.nz) < 0.3)
  if (quer) { const w = quer.ab + x * quer.k.nx + z * quer.k.nz, n = a.k.dx * quer.k.nx + a.k.dz * quer.k.nz; x -= w / n * a.k.dx; z -= w / n * a.k.dz } else {
    const l = a.enden.sort((p, q) => Math.abs(p) - Math.abs(q))[0]; if (Math.abs(l) < 0.25) { x += l * a.k.dx; z += l * a.k.dz }
  }
  return [x, z]
}

function neuerRaum() {
  const nachbar = raumVon(wahl?.art === 'raum' ? wahl.id : null) ?? plan.raeume.at(-1), [, z0, x1] = nachbar ? [0, Math.min(...nachbar.ecken.map(e => e[1])), Math.max(...plan.raeume.flatMap(r => r.ecken.map(e => e[0])))] : [0, 0, -INNENWAND], x = x1 + INNENWAND
  const raum = { id: id(), name: 'Raum ' + (plan.raeume.length + 1), h: nachbar?.h ?? 2.5, boden: BODEN[plan.raeume.length % BODEN.length], ecken: [[x, z0], [x + 4, z0], [x + 4, z0 + 3], [x, z0 + 3]], luecken: [] }
  plan.raeume.push(raum); geaendert(); wandModusAn(raum)
}
function wandModusAn(raum) { wandblick = null; wahl = { art: 'raum', id: raum.id }; wandModus = { raum: raum.id }; zeigeTafel(null); knoepfe(); kameraAufRaum(raum, true, 0.9); baue(); melde('Ecken ziehen. Plus ziehen macht eine neue Ecke. Maß ziehen verschiebt die Wand.') }
function wandModusAus() { if (!wandModus) return; wandModus = null; $('meldung').hidden = true; if (tafel === 'wand' || tafel === 'ecke' || tafel === 'luecke') zeigeTafel(null); knoepfe(); baue() }

const kopie = raum => structuredClone({ ecken: raum.ecken, luecken: raum.luecken, wandfarben: raum.wandfarben })
const kreuztSich = e => { const n = e.length, seite = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = e[i], b = e[i + 1], c = e[j], d = e[(j + 1) % n]; if (seite(a, b, c) !== seite(a, b, d) && seite(c, d, a) !== seite(c, d, b)) return true } return false }
// Ändert die Ecken und lässt Türen und Fenster dabei an ihrer Stelle. Ein unmöglicher Grundriss wird nicht übernommen.
function umbauen(raum, f, start = kopie(raum)) {
  const vorher = kopie(raum), alt = kanten(start), orte = start.luecken.map(o => { const k = alt[o.wand]; return [k.x + k.dx * o.bei, k.z + k.dz * o.bei] })
  Object.assign(raum, structuredClone(start)); f(raum.ecken)
  if (raum.ecken.length < 3 || flaeche(raum.ecken) < 0.3 || kreuztSich(raum.ecken)) { Object.assign(raum, vorher); return false }
  const neu = kanten(raum)
  if (raum.wandfarben && neu.length !== alt.length) raum.wandfarben = neu.map(k => start.wandfarben[naechsteWand(k.x + k.dx * k.l / 2, k.z + k.dz * k.l / 2, alt).k.i] ?? null)
  raum.luecken.forEach((o, i) => { const k = neu.length === alt.length ? neu[o.wand] : naechsteWand(...orte[i], neu).k; o.wand = k.i; o.w = Math.min(o.w, k.l); o.bei = klemm((orte[i][0] - k.x) * k.dx + (orte[i][1] - k.z) * k.dz, o.w / 2, k.l - o.w / 2) })
  return true
}
const geht = ok => ok || melde('So geht der Raum nicht mehr auf.')
// Innenwinkel an Ecke i in Grad
function winkelAn(raum, i) { const ks = kanten(raum), v = ks[(i + ks.length - 1) % ks.length], k = ks[i]; return 180 - Math.atan2(v.dx * k.dz - v.dz * k.dx, v.dx * k.dx + v.dz * k.dz) * 180 / Math.PI }
function setzeWinkel(raum, i, grad) { // dreht die Wand nach der Ecke, ihre Länge bleibt
  const ks = kanten(raum), n = ks.length, v = ks[(i + n - 1) % n], k = ks[i], w = (180 - grad) * Math.PI / 180, c = Math.cos(w), s = Math.sin(w)
  return umbauen(raum, e => { e[(i + 1) % n] = [k.x + (v.dx * c - v.dz * s) * k.l, k.z + (v.dx * s + v.dz * c) * k.l] })
}
function wandLaenge(raum, i, l) { // verschiebt die nächste Wand parallel, die Winkel bleiben erhalten
  const k = kanten(raum)[i], d = l - k.l
  return umbauen(raum, e => { const n = e.length; for (const j of n > 3 ? [(i + 1) % n, (i + 2) % n] : [(i + 1) % n]) e[j] = [e[j][0] + k.dx * d, e[j][1] + k.dz * d] })
}
// Rastet eine Ecke so ein, dass ihre Wände gerade oder im 45-Grad-Winkel zum Raster laufen
function begradige(ecken, i) {
  const n = ecken.length, e = ecken[i], nachbarn = [ecken[(i + 1) % n], ecken[(i + n - 1) % n]]; let gerade = false
  for (const q of nachbarn) for (const a of [0, 1]) if (Math.abs(e[a] - q[a]) < 0.07) { e[a] = q[a]; gerade = true }
  if (!gerade) for (const q of nachbarn) { const x = e[0] - q[0], z = e[1] - q[1], d = Math.abs(x) - Math.abs(z); if (Math.abs(d) < 0.07) { e[0] -= Math.sign(x) * d / 2; e[1] += Math.sign(z) * d / 2; return } }
}
function zieheWand() {
  const { raum, start, i } = zug, p = aufHoehe(0); if (!p) return
  const dx = p.x - zug.p.x, dz = p.z - zug.p.z
  if (zug.art === 'raum') { const [ax, az] = dockeRaum(raum, kanten({ ecken: zug.lage.ecken.map(([x, z]) => [x + dx, z + dz]) })); formeRaum(raum, (x, z) => [x + dx + ax, z + dz + az], 0, zug.lage) }
  if (zug.art === 'ecke' || zug.art === 'plus') umbauen(raum, e => {
    const j = zug.art === 'plus' ? i + 1 : i
    if (zug.art === 'plus') e.splice(j, 0, [zug.p.x, zug.p.z]) // neue Ecke dort, wo das Plus war
    e[j] = [e[j][0] + dx, e[j][1] + dz]; const d = dockeEcke(raum, e[j]); if (d) e[j] = d; else begradige(e, j)
  }, start)
  if (zug.art === 'wand') umbauen(raum, e => { // Wand parallel verschieben, die Nachbarwände werden länger oder kürzer
    const ks = kanten({ ecken: start.ecken }), n = ks.length, k = ks[i], v = ks[(i + n - 1) % n], q = ks[(i + 1) % n]; let s = dx * k.nx + dz * k.nz
    const [ax, az] = dockeRaum(raum, [{ ...k, x: k.x + k.nx * s, z: k.z + k.nz * s }]); s += ax * k.nx + az * k.nz
    const a = v.dx * k.nx + v.dz * k.nz, b = q.dx * k.nx + q.dz * k.nz, um = (j, w, t) => { e[j] = Math.abs(t) > 0.2 ? [e[j][0] + w.dx * s / t, e[j][1] + w.dz * s / t] : [e[j][0] + k.nx * s, e[j][1] + k.nz * s] }
    um(i, v, a); um((i + 1) % n, q, b)
  }, start)
  if (zug.art === 'luecke') { const o = uebernimm(raum, zug.luecke), n = naechsteWand(p.x, p.z, kanten(raum)); if (n.k.l < 0.3) return; o.wand = n.k.i; o.w = Math.min(o.w, n.k.l); const mitten = [n.k.l / 2, ...o.art === 'heizung' ? raum.luecken.filter(f => f.art === 'fenster' && f.wand === n.k.i).map(f => f.bei) : []]; o.bei = klemm(mitten.find(t => Math.abs(n.t - t) < 0.06) ?? n.t, o.w / 2, n.k.l - o.w / 2); wandModus.luecke = o.id; delete wandModus.wand; delete wandModus.ecke }
  baue()
}
function tippeWand(z) {
  const m = wandModus; if (z.nachbar) return wandModusWechsel(raumVon(z.nachbar))
  delete m.wand; delete m.ecke; delete m.luecke
  if (z.art === 'wand') { m.wand = z.i; zeigeTafel('wand') } else if (z.art === 'ecke') { m.ecke = z.i; zeigeTafel('ecke') } else if (z.art === 'luecke') { m.luecke = z.luecke; zeigeTafel('luecke') } else if (z.art === 'plus') { eckeRein(z.raum, z.i); return geaendert() } else zeigeTafel(null)
  zeigeWahl()
}
function wandModusWechsel(raum) { wahl = { art: 'raum', id: raum.id }; wandModus = { raum: raum.id }; zeigeTafel(null); zeigeWahl() }
const eckeRein = (raum, i) => { const k = kanten(raum)[i]; umbauen(raum, e => e.splice(i + 1, 0, [k.x + k.dx * k.l / 2, k.z + k.dz * k.l / 2])) }
function nischeRein(raum, i) { const k = kanten(raum)[i], t = Math.min(0.3, k.l * 0.12); umbauen(raum, e => e.splice(i + 1, 0, ...[[0.25, 0], [0.25, 1], [0.75, 1], [0.75, 0]].map(([a, raus], j) => { const w = k.l * a + (raus ? (j < 2 ? t : -t) : 0); return [k.x + k.dx * w - k.nx * t * raus, k.z + k.dz * w - k.nz * t * raus] }))) }
// Holt eine Tür des Nachbarraums in diesen Raum, damit sie hier bearbeitet werden kann
function uebernimm(raum, oid) {
  const l = alleLuecken(raum).find(l => l.o.id === oid); if (!l) return raum.luecken.find(o => o.id === oid)
  if (l.von !== raum) { l.von.luecken = l.von.luecken.filter(o => o !== l.o); raum.luecken.push(l.o); l.o.wand = l.wand; l.o.bei = l.bei }
  return l.o
}
function luckeDazu(art) {
  const b = bauStand(), nurWand = wandModus ? wandModus.wand : wandblick.i, raum = raumVon(b.raum), alle = alleLuecken(raum), [, w, h, y] = OEFFNUNG[art]
  const fenster = art === 'heizung' && raum.luecken.find(f => f.art === 'fenster' && (nurWand ?? f.wand) === f.wand && !raum.luecken.some(h => h.art === 'heizung' && h.wand === f.wand && Math.abs(h.bei - f.bei) < 0.5))
  const platz = k => { if (fenster) return { k: ks[fenster.wand], l: Math.min(ks[fenster.wand].l, 2 * Math.min(fenster.bei, ks[fenster.wand].l - fenster.bei)), bei: fenster.bei }; let best = null; const belegt = alle.filter(l => l.wand === k.i).sort((a, b) => a.bei - b.bei); let x = 0; for (const [a, b] of [...belegt.map(l => [l.bei - l.o.w / 2, l.bei + l.o.w / 2]), [k.l, k.l]]) { if (!best || a - x > best.l) best = { k, l: a - x, bei: (a + x) / 2 }; x = b } return best }
  const ks = kanten(raum), p = nurWand != null ? platz(ks[nurWand]) : ks.map(platz).sort((a, b) => b.l - a.l)[0]
  if (p.l < 0.4) return melde('An dieser Wand ist kein Platz mehr.')
  const o = { id: id(), art, wand: p.k.i, bei: p.bei, w: Math.min(w, p.l), h: Math.min(h, raum.h - y), y, ...art === 'heizung' && { t: 0.1 } }
  raum.luecken.push(o); b.luecke = o.id; delete b.wand; delete b.ecke; geaendert(); if (tafel) zeigeTafel('luecke'); melde(OEFFNUNG[art][0] + ' an die richtige Stelle ziehen, antippen für die Maße.')
}
function zeigeWandModus(marke, schild, linie) {
  const raum = raumVon(wandModus.raum), ks = kanten(raum), alle = alleLuecken(raum), an = (a, b) => a === b ? ' an' : ''
  const griff = (klasse, text, x, z, daten, lage) => { const el = schild('griff ' + klasse, text, x, 0, z); Object.assign(el.dataset, daten); Object.assign(marken.at(-1), lage) }
  linie(ks.flatMap(k => [k.x, 0.1, k.z, k.x + k.dx * k.l, 0.1, k.z + k.dz * k.l]), '#ffd21f')
  for (const r of plan.raeume) if (r !== raum) { const [x, z] = mitte(r); schild('raumname', r.name, x, 0, z) }
  for (const k of ks) {
    const v = ks[(k.i + ks.length - 1) % ks.length], bx = k.nx + v.nx, bz = k.nz + v.nz, l = Math.hypot(bx, bz) || 1
    griff('winkel', Math.round(winkelAn(raum, k.i)) + '°', k.x, k.z, { art: 'ecke', i: k.i }, { dx: bx / l * 40, dy: bz / l * 34, platz: Math.min(k.l, v.l) * 1.3 })
    griff('mass' + an(wandModus.wand, k.i), cm(k.l) + ' cm', k.x + k.dx * k.l / 2, k.z + k.dz * k.l / 2, { art: 'wand', i: k.i }, { dx: -k.nx * 40, dy: -k.nz * 26 })
    // Plus in die Mitte des größten freien Wandstücks
    let x = 0, best = [0, 0]; for (const [a, b] of [...alle.filter(o => o.wand === k.i).sort((p, q) => p.bei - q.bei).map(o => [o.bei - o.o.w / 2, o.bei + o.o.w / 2]), [k.l, k.l]]) { if (a - x > best[0]) best = [a - x, (a + x) / 2]; x = b }
    griff('plus', '+', k.x + k.dx * best[1], k.z + k.dz * best[1], { art: 'plus', i: k.i }, { platz: best[0] * 0.75 })
  }
  for (const k of ks) griff('ecke' + an(wandModus.ecke, k.i), '', k.x, k.z, { art: 'ecke', i: k.i }, {})
  for (const { o, wand, bei } of alle) {
    const k = ks[wand], ort = t => [k.x + k.dx * t, k.z + k.dz * t], aktiv = o.id === wandModus.luecke, a = ort(bei - o.w / 2), b = ort(bei + o.w / 2)
    griff('luecke' + (aktiv ? ' an' : ''), OEFFNUNG[o.art][0], ...ort(bei), { art: 'luecke', luecke: o.id }, { dx: k.nx * (o.art === 'heizung' ? 60 : 24), dy: k.nz * (o.art === 'heizung' ? 54 : 20) })
    linie([a[0], 0.12, a[1], b[0], 0.12, b[1]], '#d1402f')
    if (aktiv) for (const [von, bis] of [[0, bei - o.w / 2], [bei + o.w / 2, k.l]]) if (bis - von > 0.02) { schild('mass', cm(bis - von) + ' cm', ...((q) => [q[0], 0, q[1]])(ort((von + bis) / 2))); Object.assign(marken.at(-1), { dx: k.nx * 40, dy: k.nz * 22 }) }
  }
  neuMalen()
}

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
      if (typ === 'schrank' && m.typ === 'schrank') m.name = 'Schrank'
      if (typ === 'tisch') m.name = 'Tisch'
      const vorn = p => Math.min(...ks.map(k => (ort.x + p * Math.sin(ort.r) * m.d / 2 - k.x) * k.nx + (ort.z + p * Math.cos(ort.r) * m.d / 2 - k.z) * k.nz).map(Math.abs))
      if (vorn(1) < 0.2 && vorn(-1) > vorn(1)) ort.r += Math.PI // Rückseite gehört an die Wand
      if (m.typ === 'haengeschrank' || typ === 'fernseherwand') { const n = naechsteWand(x, z, ks); if (n.ab < 0.3) { m.platz = 'wand'; anWand(m, ort, n.k, n.t, ort.y) } else if (typ === 'fernseherwand') { m.typ = 'fernseher'; m.name = 'Fernseher'; m.platz = 'oben' } }
      if (m.platz === 'boden') ort.y = 0
      teile.push(m); orte[m.id] = ort
    }
    raeume.push(raum)
  }
  doppelteWeg(raeume)
  return { raeume, teile, orte }
}
let gescannt = null, version = ''
const SCANDATEI = { path: 'scan.json', directory: Directory.Data, encoding: Encoding.UTF8 }
async function scannen() { try { await RoomScan.scan() } catch (e) { melde('Der Scan ist nicht gestartet: ' + e.message) } }
// Liest den gesicherten Scan: nach dem Scannen, beim Start der App oder von Hand über „Räume“ (dann auch einen schon übernommenen)
async function scanHolen(vonHand) {
  let roh
  try { roh = JSON.parse((await Filesystem.readFile(SCANDATEI)).data) } catch { return vonHand && melde('Es ist kein Scan gespeichert.') }
  if (!roh.offen && !vonHand) return
  try { gescannt = scanUmwandeln(roh) } catch (e) { return melde('Der Scan ist gespeichert, ließ sich aber nicht umwandeln: ' + e.message) }
  gescannt.fehlen = roh.rooms.length - gescannt.raeume.length
  wandModusAus()
  if (!gescannt.raeume.length) return melde('Im Scan waren zu wenige Wände. Versuch den Raum noch einmal.')
  scanUebernehmen(plan.beispiel || !plan.raeume.length)
}
async function scanErledigt() { const roh = JSON.parse((await Filesystem.readFile(SCANDATEI)).data); roh.offen = false; await Filesystem.writeFile({ ...SCANDATEI, data: JSON.stringify(roh) }) }
// Ein Scan kommt immer sofort in den Plan. gescannt bleibt gemerkt, damit „Nur diesen Scan behalten“ danach noch geht.
function scanUebernehmen(ersetzen) {
  const g = structuredClone(gescannt)
  if (ersetzen) { plan = leererPlan(); gescannt = null } else { const [, z0, x1] = grenzen(), xs = g.raeume.flatMap(r => r.ecken.map(e => e[0])), zs = g.raeume.flatMap(r => r.ecken.map(e => e[1])), dx = x1 + 0.5 - Math.min(...xs), dz = z0 - Math.min(...zs); for (const r of g.raeume) r.ecken = r.ecken.map(([x, z]) => [x + dx, z + dz]); for (const o of Object.values(g.orte)) { o.x += dx; o.z += dz } }
  plan.raeume.push(...g.raeume); plan.moebel.push(...g.teile)
  for (const v of plan.varianten) Object.assign(v.steht, structuredClone(g.orte))
  setzePlan(plan); zeigeTafel('raeume'); melde(g.raeume.length + (g.raeume.length === 1 ? ' Raum' : ' Räume') + (ersetzen ? ' übernommen.' : ' dazugekommen, rechts neben den anderen.') + (g.fehlen ? ` ${g.fehlen} hatten zu wenige Wände und fehlen.` : ' Gib ihnen jetzt Namen.'))
  if (NATIV) scanErledigt().catch(e => melde('Der Scan ließ sich nicht abhaken: ' + e.message))
}

// ---------- Tafel (Seitenleiste, auf dem Handy unten) ----------
let tafel = null, meldeUhr
function melde(text) { $('meldung').textContent = text; $('meldung').hidden = false; clearTimeout(meldeUhr); meldeUhr = setTimeout(() => { $('meldung').hidden = true }, 4500) }
const masse = m => `${cm(m.w)} × ${cm(m.d)} × ${cm(m.h)} cm`
const kopf = t => `<div class="kopf"><h2>${esc(t)}</h2><button data-t="zu" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`
const zahl = (feld, name, wert, zusatz = '') => `<label>${name}<input id="f-${feld}" data-f="${feld}" type="number" inputmode="decimal" value="${wert}" ${zusatz}></label>`
// Wandfarbe: für eine Wand (tun = farbe) oder den ganzen Raum (tun = waendefarbe), selbst gemischte Farben aus dem Plan stehen mit in der Auswahl
const wandAuswahl = (akt, tun) => farbwahl([...new Set([...WANDFARBEN, ...plan.raeume.flatMap(r => r.wandfarben ?? []).filter(Boolean)])], akt, tun) + `<label class="eigene">Eigene Farbe<input type="color" data-streiche="${tun}" value="${akt || '#d8c3a5'}"></label><div class="reihe"><button data-t="${tun}" data-w="">Ohne Farbe</button></div>`
const streichWand = () => wandModus ? { raum: raumVon(wandModus.raum), i: wandModus.wand } : { raum: raumVon(wandblick.raum), i: wandblick.i }
function faerbe(tun, f) {
  const alle = tun === 'waendefarbe', { raum, i } = alle && tafel === 'raum' ? { raum: raumVon(wahl.id) } : streichWand()
  raum.wandfarben = raum.ecken.map((_, j) => alle || j === i ? f || null : raum.wandfarben?.[j] ?? null); if (!raum.wandfarben.some(Boolean)) delete raum.wandfarben
}
const farbwahl = (liste, akt, tun = 'farbe') => `<div class="farben">${liste.map(f => `<button data-t="${tun}" data-w="${f}" class="${f === akt ? 'an' : ''}" aria-label="Farbe ${f}"><i style="background:${f}"></i></button>`).join('')}</div>`

// Eine Zeile je Maß: Ausrichtung wie bei Text, Zahl und Schieberegler
const ANKER = {
  w: ['Breite', ['Linke Kante bleibt', 'Mitte bleibt', 'Rechte Kante bleibt'], ['M4 3v18M8 8h12M8 16h7', 'M12 3v18M5 8h14M8 16h8', 'M20 3v18M4 8h12M9 16h7'], 300],
  d: ['Tiefe', ['Hintere Kante bleibt', 'Mitte bleibt', 'Vordere Kante bleibt'], ['M3 4h18M8 8v12M16 8v7', 'M3 12h18M8 5v14M16 8v8', 'M3 20h18M8 4v12M16 9v7'], 250],
  h: ['Höhe', ['Oberkante bleibt', 'Mitte bleibt', 'Unterkante bleibt'], ['M3 4h18M8 8v12M16 8v7', 'M3 12h18M8 5v14M16 8v8', 'M3 20h18M8 4v12M16 9v7'], 260],
}
function massZeile(m, f) {
  const [name, texte, bilder, bis] = ANKER[f], wert = cm(m[f]), fest = (f === 'h') !== (m.platz === 'wand') && f !== 'w'
  const seiten = f === 'h' ? [1, 0, -1] : [-1, 0, 1]
  return `<div class="mass-zeile"><b>${name}</b>${fest ? '' : `<span class="wahl">${seiten.map((w, i) => `<button data-t="anker" data-w="${f}${w}" class="${anker[f] === w ? 'an' : ''}" aria-label="${texte[i]}"><svg viewBox="0 0 24 24"><path d="${bilder[i]}"/></svg></button>`).join('')}</span>`}<input id="f-${f}" data-f="${f}" type="number" inputmode="decimal" min="1" value="${wert}" aria-label="${name} in Zentimetern"><i>cm</i><input type="range" id="s-${f}" data-s="${f}" min="1" max="${Math.max(bis, Math.ceil(wert * 1.5))}" value="${wert}" aria-label="${name} nach Gefühl"></div>`
}

// ---------- Kleine isometrische Vorschaubilder, aus den 3D-Modellen gezeichnet ----------
const bilder = new Map(), wartend = new Map() // Schlüssel → fertiges Bild / Möbel, das noch gezeichnet wird
let fotograf = null
function vorschau(m) {
  const k = JSON.stringify([m.typ, m.w, m.d, m.h, m.farbe, m.opt]); if (!bilder.has(k)) wartend.set(k, m)
  return `<img alt="" class="vorschau" data-bild="${esc(k)}" ${bilder.has(k) ? `src="${bilder.get(k)}"` : ''}>`
}
function zeichneVorschau(m) {
  if (!fotograf) {
    const maler2 = new THREE.WebGLRenderer({ antialias: true, alpha: true }), buehne2 = new THREE.Scene(), licht = new THREE.DirectionalLight('#fff4e0', 2.3)
    maler2.setSize(240, 180, false); licht.position.set(-1.2, 3, 2.2); buehne2.add(licht, new THREE.HemisphereLight('#ffffff', '#9fb5b0', 2)); fotograf = { maler2, buehne2, auge: new THREE.OrthographicCamera() }
  }
  const { maler2, buehne2, auge } = fotograf, g = baueMoebel(m), box = new THREE.Box3().setFromObject(g), mitte3 = box.getCenter(new THREE.Vector3())
  auge.position.copy(mitte3).add(new THREE.Vector3(1, 0.82, 1).multiplyScalar(10)); auge.lookAt(mitte3); auge.updateMatrixWorld()
  let bx = 0, by = 0; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) { const p = new THREE.Vector3(x, y, z).applyMatrix4(auge.matrixWorldInverse); bx = Math.max(bx, Math.abs(p.x)); by = Math.max(by, Math.abs(p.y)) }
  const halb = Math.max(by, bx * 0.75) * 1.06; Object.assign(auge, { left: -halb / 0.75, right: halb / 0.75, top: halb, bottom: -halb, near: 0.1, far: 40 }); auge.updateProjectionMatrix()
  buehne2.add(g); maler2.render(buehne2, auge); const bild = maler2.domElement.toDataURL(); buehne2.remove(g); g.traverse(o => o.geometry?.dispose()); return bild
}
// Zeichnet immer nur ein paar je Bildwechsel, damit die Liste sofort aufgeht
let zeichnet = false
function ladeVorschauen() {
  if (zeichnet || !wartend.size) return
  zeichnet = true
  requestAnimationFrame(() => {
    const ende = performance.now() + 10
    for (const [k, m] of wartend) { wartend.delete(k); bilder.set(k, zeichneVorschau(m)); for (const el of $('tafel').querySelectorAll('img.vorschau:not([src])')) if (el.dataset.bild === k) el.src = bilder.get(k); if (performance.now() > ende) break }
    zeichnet = false; ladeVorschauen()
  })
}

const TAFELN = {
  moebel() {
    const orte = new Map([['', []], ...plan.raeume.map(r => [r.id, []]), ['draussen', []]])
    for (const m of plan.moebel) { const s = steht()[m.id]; orte.get(s ? raumBei(s.x, s.z)?.id ?? 'draussen' : '').push(m) }
    const zeile = (m, da) => `<div class="zeile">${vorschau(m)}<div>${esc(m.name)}<small>${masse(m)}</small></div><button data-t="${da ? 'zeigen' : 'hin'}" data-w="${m.id}" class="${da ? '' : 'haupt'}">${da ? 'Zeigen' : 'Hinstellen'}</button></div>`
    return kopf('Möbel') + `<button class="haupt" data-t="neu" style="width:100%">Neues Möbel anlegen</button><h3>Ablage</h3>` + (orte.get('').map(m => zeile(m)).join('') || '<p>Leer. Was gerade keinen Platz hat, landet hier.</p>') +
      [...orte].filter(([k, l]) => k && l.length).map(([k, l]) => `<h3>${esc(raumVon(k)?.name ?? 'Außerhalb der Räume')}</h3>` + l.map(m => zeile(m, true)).join('')).join('')
  },
  vorlagen: () => kopf('Was ist es?') + '<p>Maße, Name und Farbe änderst du im nächsten Schritt.</p>' + Object.entries(GRUPPEN).map(([n, l]) => `<h3>${n}</h3><div class="vorlagen">${l.map(k => `<button data-t="vorlage" data-w="${k}">${vorschau(moebel(k))}${T[k][0]}<small>${cm(T[k][1])} × ${cm(T[k][2])} × ${cm(T[k][3])} cm</small></button>`).join('')}</div>`).join(''),
  moebelstueck() {
    const m = finde(wahl.id), s = steht()[m.id], grad = s && Math.round(((s.r * 180 / Math.PI) % 360 + 360) % 360)
    return kopf(m.name) + (s ? warnungen(m, s).map(w => `<p class="warnung">${esc(w)}</p>`).join('') : '') + `<label>Name<input id="f-name" data-f="name" value="${esc(m.name)}"></label>${massZeile(m, 'w')}${massZeile(m, 'd')}${massZeile(m, 'h')}${s ? '<p>Die gelbe Kante bleibt stehen.</p>' : ''}` +
      `<div class="wahl">${Object.entries(PLATZ).map(([k, n]) => `<button data-t="platz" data-w="${k}" class="${m.platz === k ? 'an' : ''}">${n}</button>`).join('')}</div>` +
      (!s ? '<button class="haupt" data-t="hin" data-w="' + m.id + '" style="width:100%">Hinstellen</button>' : m.platz === 'wand' ? `<div class="drei">${zahl('y', 'Unterkante cm', cm(s.y), 'min="0"')}${zahl('mitte-y', 'Mitte Höhe cm', cm(s.y + m.h / 2))}${zahl('mitte-x', 'Mitte links cm', cm(wandStelle(m, s).t))}</div>` : `<div class="reihe"><button data-t="dreh" data-w="90">90° links</button><button data-t="dreh" data-w="-90">90° rechts</button></div><label>Drehung <span id="grad">${grad}</span>°<input type="range" id="f-r" data-f="r" min="0" max="359" value="${grad}"></label>`) +
      (s ? `<div class="reihe">${m.platz === 'wand' ? (wandblick ? '' : '<button data-t="wandansicht">Wand von vorne</button>') : `<button data-t="rasten" class="${m.frei ? 'haupt' : ''}">Einrasten: ${m.frei ? 'aus' : 'an'}</button>`}<button data-t="linien" class="${m.ohneLinien ? 'haupt' : ''}">Rote Linien: ${m.ohneLinien ? 'aus' : 'an'}</button></div>` + (m.platz === 'wand' ? `<div class="reihe"><button data-t="mitte" class="${mitZeichen(m) ? 'haupt' : ''}">Mitte anzeigen: ${mitZeichen(m) ? 'an' : 'aus'}</button></div>` : '') : '') +
      (OPTIONEN[m.typ] ?? []).filter(([k]) => !(m.opt.stange === 'nein' && ['ablage', 'scheiben'].includes(k)) && !(m.opt.schirm === '0' && k === 'lage') && !(m.opt.rechner === 'nein' && k === 'seite')).map(([k, name, werte]) => `<h3>${name}</h3><div class="wahl viele">${werte.map(([w, n]) => `<button data-t="opt" data-w="${k}:${w}" class="${m.opt[k] === w ? 'an' : ''}">${n}</button>`).join('')}</div>`).join('') +
      '<h3>Farbe</h3>' + farbwahl(FARBEN, m.farbe) + `<div class="reihe">${s ? '<button data-t="ablage">In die Ablage</button>' : ''}<button data-t="doppelt">Duplizieren</button><button class="weg" data-t="loeschen">Löschen</button></div>`
  },
  raeume: () => kopf('Räume') + (gescannt ? '<p>Der neue Scan liegt rechts neben den alten Räumen. Zum Verschieben den Raum öffnen und auf „Wände, Türen, Heizung“ tippen.</p><div class="reihe"><button data-t="scanneu">Nur diesen Scan behalten</button></div>' : '') + plan.raeume.map(r => `<div class="zeile"><div><input id="n-${r.id}" data-raumname="${r.id}" aria-label="Name des Raums" value="${esc(r.name)}"><small>${flaeche(r.ecken).toFixed(1).replace('.', ',')} m²</small></div><button data-t="raum" data-w="${r.id}">Öffnen</button></div>`).join('') + `<div class="reihe"><button class="haupt" data-t="raumneu">Raum von Hand anlegen</button></div>` + (NATIV ? '<h3>Letzter Scan</h3><div class="reihe"><button data-t="scanholen">Noch einmal einfügen</button><button data-t="scanteilen">Als Datei teilen</button></div>' : '<p>Der Raumscan läuft nur in der App auf einem iPad oder iPhone mit Laserscanner.</p>'),
  raum() { const r = raumVon(wahl.id); return kopf(r.name) + `<label>Name<input id="f-name" data-f="name" value="${esc(r.name)}"></label><div class="drei">${zahl('h', 'Raumhöhe cm', cm(r.h), 'min="100"')}</div><p>${flaeche(r.ecken).toFixed(1).replace('.', ',')} m² Fläche</p><div class="reihe"><button class="haupt" data-t="waende">Wände, Türen, Heizung</button><button data-t="naeher">Heranholen</button></div><div class="reihe"><button data-t="raumdreh" data-w="90">Raum 90° drehen</button><button class="weg" data-t="raumweg">Raum löschen</button></div><h3>Boden</h3>${farbwahl(BODEN, r.boden)}<h3>Alle Wände streichen</h3>${wandAuswahl(r.wandfarben?.every(f => f === r.wandfarben[0]) ? r.wandfarben[0] : null, 'waendefarbe')}<p>Einzelne Wände streichst du über „Wand von vorne“.</p>` },
  streichen() { const { raum, i } = streichWand(), f = raum.wandfarben?.[i]; return kopf('Wand streichen') + wandAuswahl(f, 'farbe') + `<p>Oben und unten bleiben 5 cm frei. Seitlich geht die Farbe bis in die Ecke, wenn die Nachbarwand auch gestrichen ist, sonst bleiben dort auch 5 cm.</p>${f ? '<div class="reihe"><button data-t="waendefarbe" data-w="' + f + '">Ganzen Raum so streichen</button></div>' : ''}` },
  wand() {
    const r = raumVon(wandModus.raum), i = wandModus.wand, k = kanten(r)[i]
    return kopf('Wand') + `<div class="drei">${zahl('laenge', 'Länge cm', cm(k.l), 'min="5"')}${zahl('winkel-' + i, 'Winkel Anfang °', Math.round(winkelAn(r, i)))}${zahl('winkel-' + (i + 1) % r.ecken.length, 'Winkel Ende °', Math.round(winkelAn(r, (i + 1) % r.ecken.length)))}</div><p>Die Winkel sind innen im Raum gemessen.</p><div class="reihe"><button data-t="eckerein">Ecke einfügen</button><button data-t="nische">Nische einfügen</button></div><h3>Wandfarbe</h3>` + wandAuswahl(r.wandfarben?.[i], 'farbe')
  },
  ecke() { const r = raumVon(wandModus.raum), i = wandModus.ecke; return kopf('Ecke') + `<div class="drei">${zahl('winkel-' + i, 'Winkel °', Math.round(winkelAn(r, i)))}</div><p>Innen im Raum gemessen. Beim Ändern dreht sich die folgende Wand.</p><div class="reihe"><button class="weg" data-t="eckeraus">Ecke entfernen</button></div>` },
  luecke() {
    const { o, bei, wand } = gewaehlt(), l = kanten(raumVon(bauStand().raum))[wand].l, form = { w: o.w, h: o.h, platz: hebbar(o) ? 'wand' : 'boden' }
    return kopf(OEFFNUNG[o.art][0]) + massZeile(form, 'w') + massZeile(form, 'h') + `<p>Links und rechts gelten von innen im Raum gesehen.</p><div class="drei">${zahl('o-rand', 'Links frei cm', cm(bei - o.w / 2))}${zahl('o-rechts', 'Rechts frei cm', cm(l - bei - o.w / 2))}${o.art === 'heizung' ? zahl('o-t', 'Tiefe cm', cm(o.t)) : ''}${hebbar(o) ? zahl('o-y', o.art === 'fenster' ? 'Brüstung cm' : 'Unterkante cm', cm(o.y)) + zahl('o-mitte', 'Mitte Höhe cm', cm(o.y + o.h / 2)) : ''}</div>` +
      `<p>${o.art === 'heizung' ? 'Möbel rasten vor der Heizung ein.' : 'In einer Wand zum Nachbarraum gilt das automatisch für beide Räume.'}</p><div class="reihe">${wandModus ? '<button data-t="wandbau">Wand von vorne</button>' : ''}<button class="weg" data-t="lueckeweg">Entfernen</button></div>`
  },
  varianten: () => kopf('Varianten') + '<p>Probier Ideen aus, ohne den jetzigen Stand zu verlieren. Räume und Möbel sind in allen Varianten gleich, nur die Plätze ändern sich.</p>' + plan.varianten.map((v, i) => `<div class="zeile"><div><input id="v-${v.id}" data-variante="${i}" aria-label="Name der Variante" value="${esc(v.name)}"></div>${i === plan.akt ? '<b>Aktiv</b>' : `<button data-t="variante" data-w="${i}">Öffnen</button>`}${i ? `<button class="weg" data-t="varianteweg" data-w="${i}">Löschen</button>` : ''}</div>`).join('') + '<div class="reihe"><button class="haupt" data-t="varianteneu">Aktive Variante kopieren</button></div>',
  liste() {
    const a = plan.varianten[0], b = plan.varianten[plan.akt]
    if (!plan.akt) return kopf('Umzugsliste') + `<p>Die Liste zeigt, was sich gegenüber „${esc(a.name)}“ ändert. Leg dafür zuerst eine Variante an und räum dort um.</p><button class="haupt" data-t="varianteneu" style="width:100%">Neue Variante anlegen</button>`
    const ort = s => s ? raumBei(s.x, s.z)?.name ?? 'Außerhalb' : null, gruppen = {}
    for (const m of plan.moebel) { const s = a.steht[m.id], t = b.steht[m.id], von = ort(s), nach = ort(t); let g = null; if (!s && t) g = `Neu in: ${nach}`; else if (s && !t) g = `Raus aus: ${von}`; else if (s && von !== nach) g = `${von} → ${nach}`; else if (s && (Math.hypot(s.x - t.x, s.z - t.z) > 0.05 || Math.abs(Math.sin((s.r - t.r) / 2)) > 0.02 || Math.abs(s.y - t.y) > 0.05)) g = `Umstellen in: ${von}`; if (g) (gruppen[g] ??= []).push(m) }
    return kopf('Umzugsliste') + `<p>Von „${esc(a.name)}“ zu „${esc(b.name)}“</p>` + (Object.entries(gruppen).map(([g, l]) => `<h3>${esc(g)}</h3>` + l.map(m => `<div class="zeile">${vorschau(m)}<div>${esc(m.name)}<small>${masse(m)}</small></div><button data-t="zeigen" data-w="${m.id}" ${b.steht[m.id] ? '' : 'disabled'}>Zeigen</button></div>`).join('')).join('') || '<p>Noch keine Unterschiede.</p>')
  },
  menue: () => kopf('Plan') + `<div class="reihe"><button data-t="teilen">${NATIV ? 'Plan teilen' : 'Plan kopieren'}</button></div><p>${NATIV ? 'Schickt den Plan als Datei, zum Beispiel per AirDrop vom iPad ans iPhone.' : 'Kopiert den Plan als Text. In der App kannst du ihn unten wieder einfügen.'}</p><h3>Plan öffnen</h3><label>Datei<input type="file" id="datei" accept=".json,application/json"></label><label style="margin-top:10px">Oder Text einfügen<textarea id="text"></textarea></label><div class="reihe"><button data-t="einfuegen">Text öffnen</button></div><h3>Neu anfangen</h3><p>Ersetzt den jetzigen Plan. Mit „Rückgängig“ kommst du zurück.</p><div class="reihe"><button data-t="leer">Leerer Plan</button><button data-t="beispiel">Beispiel-Wohnung</button></div>${version && `<p>Raumplaner ${esc(version)}</p>`}`,
}
function zeigeTafel(name) {
  const oben = name === tafel ? $('tafel').scrollTop : 0
  tafel = name; $('tafel').hidden = !name; document.body.classList.toggle('offen', !!name)
  if (name) { wartend.clear(); $('tafel').innerHTML = TAFELN[name](); ladeVorschauen(); $('tafel').scrollTop = oben }
}
function knoepfe() {
  $('b-variante').textContent = plan.varianten[plan.akt].name + ' ▾'; $('b-undo').disabled = !zurueck.length; $('b-redo').disabled = !vor.length
  $('b-oben').textContent = blick.neig < 0.2 ? 'Schräg' : 'Von oben'; $('b-waende').textContent = waendeHoch ? 'Wände flach' : 'Wände hoch'
  $('bauen').hidden = !(wandModus || wandblick?.bau); $('b-wandbau').textContent = wandModus ? 'Wand von vorne' : 'Von oben'; $('unten').hidden = $('ansicht').hidden = !!(wandModus || wandblick); $('wandnav').hidden = !wandblick || !!wandblick.bau; $('wandkarte').hidden = !wandblick
}
const TUN = {
  zu() { gescannt = null; if (wandModus) wandModus = { raum: wandModus.raum }; else { wahl = null; if (wandblick) delete wandblick.luecke } zeigeTafel(null); zeigeWahl() },
  neu: () => zeigeTafel('vorlagen'),
  vorlage(t) { const m = moebel(t); plan.moebel.push(m); if (plan.raeume.length) hinstellen(m); else { wahl = { art: 'moebel', id: m.id }; geaendert(); zeigeTafel('moebelstueck') } },
  hin: w => hinstellen(finde(w)),
  zeigen(w) { const s = steht()[w]; wahl = { art: 'moebel', id: w }; zeigeTafel('moebelstueck'); insBild(s); zeigeWahl() },
  platz(p) { const m = finde(wahl.id), s = steht()[m.id]; m.platz = p; if (s) { if (p === 'wand') { const n = naechsteWand(s.x, s.z, kanten(raumBei(s.x, s.z) ?? plan.raeume[0])); anWand(m, s, n.k, n.t, 1.2) } else s.y = p === 'oben' ? ablageHoehe(m, s) : 0 } geaendert(); zeigeTafel(tafel) },
  opt(a) {
    const m = finde(wahl.id), [k, w] = a.split(':'), alt = m.opt[k]; if (alt === w) return
    m.opt[k] = w // ohne Stange ist das Rack nur so breit wie sein Fuß, und ein Ecktisch reicht weiter in den Raum
    if (k === 'stange') { const seite = anker.w; anker.w = 0; setzeMass(m, 'w', w === 'ja' ? m.w / 0.71 : m.w * 0.71); anker.w = seite }
    if (k === 'halterung' && (alt === 'gerade') !== (w === 'gerade')) setzeMass(m, 'd', w === 'gerade' ? 0.06 : 0.3)
    if (k === 'kissen') setzeMass(m, 'h', w === 'ja' ? m.h / 0.68 : m.h * 0.68)
    if (k === 'haube') setzeMass(m, 'h', w === 'ja' ? m.h / 0.45 : m.h * 0.45)
    if (m.typ === 'pctisch' && k === 'form' && (alt === 'gerade') !== (w === 'gerade')) { const seite = anker.d; anker.d = -1; setzeMass(m, 'd', w === 'gerade' ? plattenTiefe(m) * 1.07 : Math.max(1.4, m.d * 1.8)); anker.d = seite }
    massStart = null; geaendert(); zeigeTafel(tafel)
  },
  anker(a) { anker[a[0]] = +a.slice(1); zeigeTafel(tafel); zeigeWahl() },
  rasten() { const m = finde(wahl.id); if (m.frei) delete m.frei; else m.frei = true; geaendert(); zeigeTafel(tafel) }, // nur für dieses Möbel
  wandansicht() { const s = steht()[wahl.id], n = naechsteWand(s.x, s.z, kanten(raumBei(s.x, s.z) ?? plan.raeume[0])); kameraAufWand(n.k) },
  linien() { const m = finde(wahl.id); if (m.ohneLinien) delete m.ohneLinien; else m.ohneLinien = true; geaendert(); zeigeTafel(tafel) }, // nur für dieses Möbel
  dreh(g) { const m = finde(wahl.id), s = steht()[m.id]; dreheMoebel(m, s.r + g * Math.PI / 180); einrasten(m, s); geaendert(); zeigeTafel(tafel) },
  waendefarbe(f) { faerbe('waendefarbe', f); geaendert(); zeigeTafel(tafel) },
  farbe(f) { if (tafel === 'streichen' || tafel === 'wand') faerbe('farbe', f); else if (tafel === 'raum') raumVon(wahl.id).boden = f; else finde(wahl.id).farbe = f; geaendert(); zeigeTafel(tafel) },
  ablage() { absetzen(finde(wahl.id)); wahl = null; geaendert(); zeigeTafel('moebel') },
  doppelt() { const m = { ...structuredClone(finde(wahl.id)), id: id() }; plan.moebel.push(m); if (plan.raeume.length) hinstellen(m); else geaendert() },
  loeschen() { absetzen(finde(wahl.id)); plan.moebel = plan.moebel.filter(m => m.id !== wahl.id); for (const v of plan.varianten) delete v.steht[wahl.id]; wahl = null; geaendert(); zeigeTafel(null); melde('Gelöscht. „Rückgängig“ holt es zurück.') },
  raum(r) { wahl = { art: 'raum', id: r }; zeigeTafel('raum'); kameraAufRaum(raumVon(r)); zeigeWahl() },
  raumneu: neuerRaum, waende: () => wandModusAn(raumVon(wahl.id)), naeher: () => kameraAufRaum(raumVon(wahl.id)),
  raumdreh(g) { dreheRaum(raumVon(wahl.id), g * Math.PI / 180); geaendert() },
  raumweg() { const r = raumVon(wahl.id); for (const v of plan.varianten) for (const [k, s] of Object.entries(v.steht)) if (drin(r.ecken, s.x, s.z)) delete v.steht[k]; plan.raeume = plan.raeume.filter(x => x !== r); wahl = null; geaendert(); zeigeTafel(null); melde('Raum gelöscht, die Möbel liegen in der Ablage.') },
  lueckeweg() { const b = bauStand(), r = raumVon(b.raum); uebernimm(r, b.luecke); r.luecken = r.luecken.filter(o => o.id !== b.luecke); delete b.luecke; geaendert(); zeigeTafel(null) },
  wandbau: wandBauAn,
  mitte() { const m = finde(wahl.id); m.mitte = !mitZeichen(m); geaendert(); zeigeTafel(tafel) },
  eckerein() { eckeRein(raumVon(wandModus.raum), wandModus.wand); geaendert(); zeigeTafel(tafel) },
  nische() { nischeRein(raumVon(wandModus.raum), wandModus.wand); wandModus = { raum: wandModus.raum }; geaendert(); zeigeTafel(null) },
  eckeraus() { if (!geht(umbauen(raumVon(wandModus.raum), e => e.splice(wandModus.ecke, 1)))) return; wandModus = { raum: wandModus.raum }; geaendert(); zeigeTafel(null) },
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
  scanholen: () => scanHolen(true),
  async scanteilen() { try { await Share.share({ title: 'Raumscan', files: [(await Filesystem.getUri({ path: SCANDATEI.path, directory: SCANDATEI.directory })).uri] }) } catch (e) { if (!/cancel/i.test(e.message)) melde('Teilen hat nicht geklappt: ' + e.message) } },
  scanneu: () => scanUebernehmen(true),
}
function oeffne(text) { let p; try { p = pruefe(JSON.parse(text)) } catch { return melde('Das ist kein Raumplaner-Plan.') } setzePlan(p); melde('Plan geöffnet.') }
$('tafel').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) TUN[b.dataset.t](b.dataset.w) })
$('tafel').addEventListener('input', e => { if (e.target.dataset.streiche) { faerbe(e.target.dataset.streiche, e.target.value); return baue() }
  if (e.target.dataset.f === 'r') { $('grad').textContent = e.target.value; dreheMoebel(finde(wahl.id), e.target.value * Math.PI / 180) }
  const f = e.target.dataset.s
  if (f && tafel === 'luecke') { setzeOeffnung(f, e.target.value / 100); $('f-' + f).value = e.target.value; return baue() }
  if (f) { const m = finde(wahl.id); setzeMass(m, f, e.target.value / 100); $('f-' + f).value = e.target.value; if (steht()[m.id]) { stelleKoerper(m); for (const n of plan.moebel) if (n.platz === 'oben' && steht()[n.id]) setzeKoerper(n); zeigeWahl() } }
})
$('tafel').addEventListener('change', async e => {
  const el = e.target, f = el.dataset.f, w = el.valueAsNumber / 100
  if (el.id === 'datei') return oeffne(await el.files[0].text())
  if (el.dataset.streiche) return geaendert()
  if (el.dataset.raumname) { raumVon(el.dataset.raumname).name = el.value.trim() || 'Raum'; return geaendert() }
  if (el.dataset.variante) { plan.varianten[el.dataset.variante].name = el.value.trim() || 'Variante'; return geaendert(false) }
  if (el.dataset.s) { massStart = null; geaendert(); return zeigeTafel(tafel) }
  if (!f) return
  const ziel = tafel === 'raum' ? raumVon(wahl.id) : tafel === 'moebelstueck' ? finde(wahl.id) : null
  if (f === 'name') ziel.name = el.value.trim() || ziel.name
  else if (f.startsWith('winkel-')) { if (!(el.valueAsNumber > 5 && el.valueAsNumber < 355)) { melde('Bitte einen Winkel zwischen 5 und 355 Grad eingeben.'); return zeigeTafel(tafel) } geht(setzeWinkel(raumVon(wandModus.raum), +f.split('-')[1], el.valueAsNumber)) }
  else if (f !== 'r' && !(w >= (/^y$|-y$|-rand$|-rechts$|-x$|-mitte$/.test(f) ? 0 : 0.01) && w <= 50)) { melde('Bitte ein Maß zwischen 1 und 5000 Zentimetern eingeben.'); return zeigeTafel(tafel) }
  else if (f === 'laenge') geht(wandLaenge(raumVon(wandModus.raum), wandModus.wand, w))
  else if (tafel === 'luecke' && (f === 'w' || f === 'h')) { setzeOeffnung(f, w); massStart = null }
  else if (f.startsWith('o-')) {
    const b = bauStand(), r = raumVon(b.raum), o = uebernimm(r, b.luecke), l = kanten(r)[o.wand].l
    if (f === 'o-rand') o.bei = w + o.w / 2; else if (f === 'o-rechts') o.bei = l - w - o.w / 2; else if (f === 'o-mitte') o.y = w - o.h / 2; else o[f.slice(2)] = w
    o.bei = klemm(o.bei, o.w / 2, l - o.w / 2); o.y = klemm(o.y, 0, Math.max(0, r.h - o.h))
  }
  else if (f === 'mitte-x' || f === 'mitte-y') { const s = steht()[wahl.id], mit = ladung(ziel, s), { k, t } = wandStelle(ziel, s); anWand(ziel, s, k, f === 'mitte-x' ? w : t, f === 'mitte-y' ? w - ziel.h / 2 : s.y); tragen(s, mit) }
  else if (f === 'y') { const s = steht()[wahl.id], mit = ladung(ziel, s); s.y = klemm(w, 0, Math.max(0, (raumBei(s.x, s.z)?.h ?? 9) - ziel.h)); tragen(s, mit) }
  else if (tafel === 'moebelstueck' && f !== 'r') { setzeMass(ziel, f, w); massStart = null }
  else if (f !== 'r') ziel[f] = w
  geaendert(); zeigeTafel(tafel)
})
const klick = (k, f) => $(k).addEventListener('click', f)
klick('b-scan', scannen); klick('b-raeume', () => zeigeTafel('raeume')); klick('b-moebel', () => zeigeTafel('moebel')); klick('b-liste', () => zeigeTafel('liste')); klick('b-menue', () => zeigeTafel('menue')); klick('b-variante', () => zeigeTafel('varianten'))
klick('b-undo', () => springe(zurueck, vor)); klick('b-redo', () => springe(vor, zurueck)); klick('b-fertig', bauFertig); klick('b-wandtueren', wandBauAn); klick('b-wandbau', () => { if (wandModus) return wandBauAn(); if (tafel === 'luecke') zeigeTafel(null); wandModusAn(raumVon(wandblick.raum)) }); for (const a of Object.keys(OEFFNUNG)) klick('b-' + a, () => luckeDazu(a))
klick('b-wand', () => { const v = wandVoraus(); if (v) kameraAufWand(v.k); else melde('Leg zuerst einen Raum an.') }); klick('b-wandzu', wandblickAus); klick('b-wandmoebel', () => zeigeTafel('moebel')); klick('b-streichen', () => { wahl = null; zeigeTafel('streichen'); zeigeWahl(); if (!wandblick.zoom) fahre(wandStand(wandVor())) })
$('wandraeume').addEventListener('click', e => { const b = e.target.closest('[data-raum]'); if (b) wandImRaum(b.dataset.raum) })
$('wandkarte').addEventListener('click', e => { const d = e.target.dataset; if (d.wand) kameraAufWand(kanten(raumVon(wandblick.raum))[+d.wand]); else if (d.raum) wandImRaum(d.raum) })
klick('b-oben', () => kameraAufAlles(blick.neig >= 0.2)); klick('b-waende', () => { waendeHoch = !waendeHoch; knoepfe(); neuMalen() })
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? springe(vor, zurueck) : springe(zurueck, vor) } })

try { plan = await laden() } catch (e) { plan = beispielPlan(); melde('Der gespeicherte Plan ließ sich nicht öffnen: ' + e.message) }
stand = JSON.stringify(plan)
farbenLesen(); groesse(); baue(); kameraAufAlles(); schleife()
if (NATIV) {
  RoomScan.isSupported().then(r => { $('b-scan').hidden = !r.supported; version = r.version })
  RoomScan.addListener('scanFertig', () => { RoomScan.resetZoom(); scanHolen() }); scanHolen()
  visualViewport.addEventListener('resize', () => { if (visualViewport.scale > 1.01) RoomScan.resetZoom() }) // nach einem Doppeltipp zurück auf normale Größe
}
$('bild').addEventListener('webglcontextrestored', baue)
window.raumplaner = { plan: () => plan, kameraSetzen, warnungen, stoss, scanUmwandeln, koerper, kamera, blick, setzePlan, leererPlan } // für automatische Tests
