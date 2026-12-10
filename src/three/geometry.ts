import * as THREE from 'three'
import type { AircraftSpec } from './specs'

// Sistema de coordenadas del avión: nariz hacia -Z, arriba +Y, ala derecha (estribor) hacia +X. 1 unidad = 1 metro.

export interface FuselageProfile {
  radiusAt: (s: number) => number
  centerYAt: (s: number) => number
  zAt: (s: number) => number
  R: number
  L: number
}

export function fuselageProfile(spec: AircraftSpec): FuselageProfile {
  const R = spec.diameter / 2
  const L = spec.length
  const radiusAt = (s: number) => {
    if (s <= 0) return 0
    if (s < spec.noseLen) {
      const t = s / spec.noseLen
      // ojiva roma: crece rápido y se suaviza hacia el cilindro
      return R * Math.pow(1 - Math.pow(1 - t, 2.2), 0.62)
    }
    const tailStart = L - spec.tailLen
    if (s > tailStart) {
      const t = Math.min(1, (s - tailStart) / spec.tailLen)
      return R * (1 - 0.86 * Math.pow(t, 1.35))
    }
    return R
  }
  const centerYAt = (s: number) => {
    if (s < spec.noseLen) {
      const t = s / spec.noseLen
      return -0.28 * R * Math.pow(1 - t, 2)
    }
    const tailStart = L - spec.tailLen
    if (s > tailStart) {
      const t = Math.min(1, (s - tailStart) / spec.tailLen)
      return 0.6 * R * Math.pow(t, 1.5)
    }
    return 0
  }
  return { radiusAt, centerYAt, zAt: (s) => -L / 2 + s, R, L }
}

/** Fuselaje como anillos a lo largo del eje. UV: u = 1 en la nariz → 0 en la cola, v = ángulo/2π (0 = techo). */
export function buildFuselage(spec: AircraftSpec, radial = 64): { geometry: THREE.BufferGeometry; profile: FuselageProfile } {
  const p = fuselageProfile(spec)
  const stations: number[] = []
  // más resolución en nariz y cola
  for (let i = 0; i <= 40; i++) stations.push(spec.noseLen * Math.pow(i / 40, 1.6))
  const midStart = spec.noseLen
  const midEnd = p.L - spec.tailLen
  for (let i = 1; i < 30; i++) stations.push(midStart + ((midEnd - midStart) * i) / 30)
  for (let i = 0; i <= 40; i++) stations.push(midEnd + (spec.tailLen * i) / 40)
  stations.push(p.L + 0.0001)

  const hf = 1.04 // sección levemente ovalada
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  stations.forEach((s, i) => {
    const r = i === stations.length - 1 ? 0 : p.radiusAt(s)
    const cy = p.centerYAt(Math.min(s, p.L))
    const z = p.zAt(Math.min(s, p.L))
    for (let j = 0; j <= radial; j++) {
      const phi = (j / radial) * Math.PI * 2
      positions.push(r * Math.sin(phi), cy + r * Math.cos(phi) * hf, z)
      uvs.push(1 - Math.min(s, p.L) / p.L, j / radial)
    }
  })
  const row = radial + 1
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * row + j
      const b = (i + 1) * row + j
      const c = i * row + j + 1
      const d = (i + 1) * row + j + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return { geometry: g, profile: p }
}

export interface Section {
  le: THREE.Vector3
  chord: number
  /** dirección de la cuerda (borde de ataque → borde de fuga) */
  chordDir?: THREE.Vector3
  /** dirección del espesor */
  up: THREE.Vector3
  thick: number
  camber?: number
}

function airfoil(n: number, t: number, camber: number): [number, number][] {
  const yt = (x: number) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
  const yc = (x: number) => camber * 4 * x * (1 - x)
  const xs: number[] = []
  for (let k = 0; k <= n; k++) xs.push((1 - Math.cos((Math.PI * k) / n)) / 2)
  const upper = xs.map((x) => [x, yc(x) + yt(x)] as [number, number]).reverse()
  const lower = xs.slice(1).map((x) => [x, yc(x) - yt(x)] as [number, number])
  return [...upper, ...lower]
}

/** Superficie aerodinámica interpolada entre secciones de perfil NACA. */
export function loft(sections: Section[], n = 18): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const defaultChord = new THREE.Vector3(0, 0, 1)
  let loopLen = 0
  sections.forEach((sec, si) => {
    const pts = airfoil(n, sec.thick, sec.camber ?? 0.015)
    loopLen = pts.length
    const cd = sec.chordDir ?? defaultChord
    pts.forEach(([x, y], k) => {
      const v = sec.le.clone().addScaledVector(cd, x * sec.chord).addScaledVector(sec.up, y * sec.chord)
      positions.push(v.x, v.y, v.z)
      uvs.push(k / (pts.length - 1), si / (sections.length - 1))
    })
  })
  for (let s = 0; s < sections.length - 1; s++) {
    for (let k = 0; k < loopLen - 1; k++) {
      const a = s * loopLen + k
      const b = (s + 1) * loopLen + k
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  // tapas en ambos extremos
  for (const s of [0, sections.length - 1]) {
    let cx = 0, cy = 0, cz = 0
    for (let k = 0; k < loopLen; k++) {
      cx += positions[(s * loopLen + k) * 3]
      cy += positions[(s * loopLen + k) * 3 + 1]
      cz += positions[(s * loopLen + k) * 3 + 2]
    }
    const center = positions.length / 3
    positions.push(cx / loopLen, cy / loopLen, cz / loopLen)
    uvs.push(0.5, s === 0 ? 0 : 1)
    for (let k = 0; k < loopLen - 1; k++) indices.push(center, s * loopLen + k, s * loopLen + k + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const UP = new THREE.Vector3(0, 1, 0)
const deg = THREE.MathUtils.degToRad

/** Ala de estribor (+X). Se refleja con scale x = -1 para babor. */
export function buildWing(spec: AircraftSpec, profile: FuselageProfile) {
  const semi = spec.span / 2
  const sweep = Math.tan(deg(spec.sweepDeg))
  const dih = Math.tan(deg(spec.dihedralDeg))
  const sRoot = spec.length * spec.wingLeFrac
  const rootLeZ = profile.zAt(sRoot)
  const wingY = -profile.R * 0.55
  const kinkX = profile.R + (semi - profile.R) * 0.33
  const leAt = (x: number) => new THREE.Vector3(x, wingY + Math.max(0, x - profile.R * 0.6) * dih, rootLeZ + x * sweep)
  // el borde de fuga es recto hasta el quiebre (yehudi), luego se estrecha
  const teKinkZ = rootLeZ + spec.rootChord * 0.92 + kinkX * 0.18
  const kinkChord = teKinkZ - leAt(kinkX).z
  const sections: Section[] = [
    { le: leAt(0), chord: spec.rootChord, up: UP, thick: 0.15 },
    { le: leAt(profile.R), chord: spec.rootChord * 0.97, up: UP, thick: 0.14 },
    { le: leAt(kinkX), chord: kinkChord, up: UP, thick: 0.12 },
    { le: leAt(semi * 0.75), chord: THREE.MathUtils.lerp(kinkChord, spec.tipChord, 0.6), up: UP, thick: 0.11 },
    { le: leAt(semi), chord: spec.tipChord, up: UP, thick: 0.1 },
  ]
  const tip = leAt(semi)
  const h = spec.wingtipHeight
  const tipSections: Section[] = [sections[sections.length - 1]]
  if (spec.wingtip === 'sharklet' || spec.wingtip === 'blended' || spec.wingtip === 'winglet') {
    const inward = new THREE.Vector3(-1, 0, 0)
    const bendR = spec.wingtip === 'sharklet' ? 0.25 : 0.45
    tipSections.push(
      { le: tip.clone().add(new THREE.Vector3(bendR * 0.7, bendR * 0.4, 0.15)), chord: spec.tipChord * 0.95, up: new THREE.Vector3(-0.5, 0.86, 0).normalize(), thick: 0.09 },
      { le: tip.clone().add(new THREE.Vector3(bendR, bendR * 1.2, 0.35)), chord: spec.tipChord * 0.85, up: inward, thick: 0.08 },
      { le: tip.clone().add(new THREE.Vector3(bendR + h * 0.12, h, 0.35 + h * 0.65)), chord: spec.tipChord * 0.35, up: inward, thick: 0.07 },
    )
  } else if (spec.wingtip === 'raked') {
    const ext = semi * 0.06
    sections.push({ le: tip.clone().add(new THREE.Vector3(ext, ext * dih, ext * 1.9)), chord: spec.tipChord * 0.35, up: UP, thick: 0.08 })
  }
  const geometry = loft(sections)
  const wingletGeometry = tipSections.length > 1 ? loft(tipSections) : null
  const last = tipSections.length > 1 ? tipSections[tipSections.length - 1] : sections[sections.length - 1]
  return { geometry, wingletGeometry, tipPoint: last.le.clone().add(new THREE.Vector3(0, 0, last.chord * 0.5)), leAt, semi, wingY, rootLeZ }
}

export function buildHStab(spec: AircraftSpec, profile: FuselageProfile) {
  const s = spec.length - spec.tailLen * 0.42
  const z = profile.zAt(s)
  const y = profile.centerYAt(s) + profile.R * 0.05
  const semi = spec.hStabSpan / 2
  const sw = Math.tan(deg(spec.hStabSweepDeg))
  const dih = Math.tan(deg(6))
  return loft([
    { le: new THREE.Vector3(0, y, z), chord: spec.hStabRoot, up: UP, thick: 0.11, camber: 0 },
    { le: new THREE.Vector3(semi, y + semi * dih, z + semi * sw), chord: spec.hStabTip, up: UP, thick: 0.09, camber: 0 },
  ])
}

/** Deriva vertical con UV planares (z, y) normalizadas para pintar la librea de cola. */
export function buildFin(spec: AircraftSpec, profile: FuselageProfile) {
  const s = spec.length - spec.tailLen * 0.95
  const z = profile.zAt(s)
  const yBase = profile.centerYAt(s) + profile.radiusAt(s) * 0.7
  const sw = Math.tan(deg(spec.finSweepDeg))
  const side = new THREE.Vector3(1, 0, 0)
  const g = loft([
    { le: new THREE.Vector3(0, yBase - 0.4, z - 0.3), chord: spec.finRoot * 1.15, up: side, thick: 0.12, camber: 0 },
    { le: new THREE.Vector3(0, yBase + 0.6, z + 0.6), chord: spec.finRoot, up: side, thick: 0.12, camber: 0 },
    { le: new THREE.Vector3(0, yBase + spec.finHeight, z + 0.6 + spec.finHeight * sw), chord: spec.finTip, up: side, thick: 0.1, camber: 0 },
  ])
  g.computeBoundingBox()
  const bb = g.boundingBox!
  const pos = g.attributes.position as THREE.BufferAttribute
  const uv = g.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (bb.max.z - pos.getZ(i)) / (bb.max.z - bb.min.z), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y))
  }
  uv.needsUpdate = true
  return { geometry: g, bounds: bb.clone() }
}

/** Góndola de motor (eje en Z, toma de aire en z = 0, escape hacia +Z). */
export function buildNacelle(spec: AircraftSpec) {
  const D = spec.engineDiam
  const Lg = spec.engineLen
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(D * 0.4, 0.12 * D),
    new THREE.Vector2(D * 0.44, 0),
    new THREE.Vector2(D * 0.49, 0.06 * Lg),
    new THREE.Vector2(D * 0.5, 0.22 * Lg),
    new THREE.Vector2(D * 0.47, 0.55 * Lg),
    new THREE.Vector2(D * 0.38, 0.78 * Lg),
    new THREE.Vector2(D * 0.3, 0.8 * Lg),
    new THREE.Vector2(D * 0.27, 0.95 * Lg),
  ]
  const shell = new THREE.LatheGeometry(pts, 48)
  shell.rotateX(Math.PI / 2)
  const plug = new THREE.ConeGeometry(D * 0.2, 0.35 * Lg, 32)
  plug.rotateX(Math.PI / 2)
  plug.translate(0, 0, 0.95 * Lg + 0.1 * Lg)
  const spinner = new THREE.ConeGeometry(D * 0.13, D * 0.3, 32)
  spinner.rotateX(-Math.PI / 2)
  spinner.translate(0, 0, 0.12 * D + D * 0.1)
  return { shell, plug, spinner }
}
