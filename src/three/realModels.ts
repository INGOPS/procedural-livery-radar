import * as THREE from 'three'
import type { LiverySpec, TailStyle } from './liveries'

// Modelos 3D de amvlab (CC BY 4.0, variantes sin logo): https://github.com/amvlab/aircraft-models
// Se recolorean en el navegador con el esquema de colores de cada aerolínea.

export type Role = 'base' | 'crown' | 'tail' | 'accent' | 'engine'

export interface TitleSlot {
  /** posición en px de la textura (1024²) del borde de texto más cercano a la nariz */
  x: number
  y: number
  size: number
  /** dibujar espejado (cuando el UV de ese costado está invertido) */
  flipX?: boolean
  flipY?: boolean
  /** dirección hacia la cola: 1 = hacia +x en la textura */
  dir: 1 | -1
}

export interface RealModelConfig {
  key: string
  url: string
  /** `box` limita el reemplazo a una zona de la textura [x0, y0, x1, y1] (px en base 1024) */
  palette: { color: string; role: Role; tol: number; box?: [number, number, number, number] }[]
  /** bandas de ventanillas [yMin, yMax, xMin, xMax] para encenderlas de noche */
  windowBands: [number, number, number, number][]
  /** cajas de la deriva en la textura, para dibujar el diseño de cola [x0, y0, x1, y1] */
  tailBoxes: [number, number, number, number][]
  titles: TitleSlot[]
}

export const REAL_MODELS: Record<string, RealModelConfig> = {
  A320: {
    key: 'A320',
    url: '/models/amvlab/A320.glb',
    palette: [
      { color: '#18a8d8', role: 'crown', tol: 60 },
      { color: '#082868', role: 'tail', tol: 55 },
      { color: '#083868', role: 'tail', tol: 30 },
      { color: '#b8c8d8', role: 'engine', tol: 22 },
      { color: '#f8f8f8', role: 'base', tol: 26 },
    ],
    windowBands: [
      [289, 305, 175, 765],
      [664, 680, 185, 775],
    ],
    tailBoxes: [
      [720, 0, 1024, 225],
      [715, 392, 1024, 612],
    ],
    titles: [
      { x: 470, y: 262, size: 44, dir: 1, flipX: true },
      { x: 250, y: 637, size: 44, dir: 1 },
    ],
  },
  A350: {
    key: 'A350',
    url: '/models/amvlab/A350.glb',
    palette: [
      { color: '#283848', role: 'tail', tol: 30 },
      { color: '#485868', role: 'accent', tol: 18 },
      { color: '#586878', role: 'accent', tol: 18 },
      { color: '#f8f8f8', role: 'base', tol: 26 },
    ],
    windowBands: [
      [90, 104, 220, 720],
      [278, 292, 220, 720],
      [705, 719, 15, 440],
      [893, 907, 15, 420],
    ],
    tailBoxes: [[700, 420, 1024, 600]],
    titles: [
      { x: 225, y: 60, size: 40, dir: 1 },
      { x: 225, y: 248, size: 40, dir: 1 },
    ],
  },
  A380: {
    key: 'A380',
    url: '/models/amvlab/A380.glb',
    palette: [
      { color: '#083868', role: 'tail', tol: 45 },
      { color: '#0898c8', role: 'accent', tol: 50 },
      { color: '#086898', role: 'accent', tol: 30 },
      { color: '#f8f8f8', role: 'base', tol: 22 },
    ],
    windowBands: [
      [482, 498, 180, 780],
      [513, 529, 120, 720],
    ],
    tailBoxes: [
      [680, 0, 1024, 320],
      [680, 260, 1024, 590],
    ],
    titles: [{ x: 330, y: 466, size: 34, dir: 1 }],
  },
  B737: {
    key: 'B737',
    url: '/models/amvlab/B737.glb',
    palette: [
      { color: '#184828', role: 'crown', tol: 40 },
      { color: '#f8f8f8', role: 'base', tol: 26 },
    ],
    windowBands: [
      [84, 100, 205, 670],
      [228, 244, 205, 670],
      [496, 512, 10, 400],
      [648, 664, 10, 400],
    ],
    tailBoxes: [],
    titles: [
      { x: 240, y: 55, size: 40, dir: 1 },
      { x: 240, y: 200, size: 40, dir: 1 },
    ],
  },
  B787: {
    key: 'B787',
    url: '/models/amvlab/B787.glb',
    palette: [
      { color: '#184828', role: 'crown', tol: 40 },
      { color: '#11131a', role: 'tail', tol: 10 },
      { color: '#f8f8f8', role: 'base', tol: 26 },
    ],
    windowBands: [[764, 781, 140, 750]],
    tailBoxes: [[610, 500, 1024, 740]],
    titles: [{ x: 360, y: 748, size: 30, dir: 1 }],
  },
}

/** Tipo ICAO → modelo real + escala de largo para variantes (A321 más largo, E190 más corto…). */
export function realModelFor(type: string | null | undefined): { cfg: RealModelConfig; lengthScale: number } {
  const t = (type ?? '').toUpperCase().replace(/[\s-]/g, '')
  if (/^A21N|^A321/.test(t)) return { cfg: REAL_MODELS.A320, lengthScale: 1.18 }
  if (/^A319|^A19N/.test(t)) return { cfg: REAL_MODELS.A320, lengthScale: 0.9 }
  if (/^A3[0-2]/.test(t)) return { cfg: REAL_MODELS.A320, lengthScale: 1 }
  if (/^B73|^B3[789]M/.test(t)) return { cfg: REAL_MODELS.B737, lengthScale: 1 }
  if (/^B78/.test(t)) return { cfg: REAL_MODELS.B787, lengthScale: /^B78X|^B789/.test(t) ? 1.1 : 1 }
  if (/^B77|^B76|^A33|^A34/.test(t)) return { cfg: REAL_MODELS.B787, lengthScale: 1.1 }
  if (/^A35/.test(t)) return { cfg: REAL_MODELS.A350, lengthScale: 1 }
  if (/^A38|^B74/.test(t)) return { cfg: REAL_MODELS.A380, lengthScale: 1 }
  if (/^E1|^E2|^E7|^E9|^CRJ|^AT|^DH/.test(t)) return { cfg: REAL_MODELS.A320, lengthScale: 0.96 }
  return { cfg: REAL_MODELS.A320, lengthScale: 1 }
}

/** Hex sRGB → [r, g, b] 0..255 sin conversión a espacio lineal (comparamos con píxeles del canvas). */
function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b

function tailPatternRole(style: TailStyle, u: number, v: number): 0 | 1 | 2 {
  switch (style) {
    case 'arc': {
      const d = Math.hypot(u - 0.15, v - 1.05)
      if (d > 0.62 && d < 0.78) return 1
      if (d > 0.84 && d < 0.88) return 2
      return 0
    }
    case 'stripes':
      return Math.floor((u + v) * 6) % 3 === 0 ? 1 : 0
    case 'gradient':
      return u + (1 - v) > 1.15 ? 1 : 0
    case 'solid':
      return v > 0.62 + u * 0.2 ? 1 : 0
    case 'split':
      return u + v > 1.25 ? 1 : u + v > 1.15 ? 2 : 0
    case 'flag':
      return v < 0.3 ? 0 : Math.floor(v * 7) % 2 === 0 ? 1 : 2
    case 'widget':
      return u > 0.3 && u < 0.75 && v > 0.35 && v < 0.8 && Math.abs(u - 0.52) < (v - 0.35) * 0.55 ? 1 : 0
  }
}

/** Recolorea la textura del modelo y genera el mapa emisivo de ventanillas para la noche. */
export function recolorTexture(source: CanvasImageSource & { width: number; height: number }, cfg: RealModelConfig, liv: LiverySpec, callsign: string) {
  const W = source.width
  const H = source.height
  const k = W / 1024
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0)
  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data

  const roleColor: Record<Role, [number, number, number]> = {
    base: hexRgb(liv.base),
    crown: hexRgb(liv.crown ?? liv.base),
    tail: hexRgb(liv.tail.colors[0]),
    accent: hexRgb(liv.tail.colors[1] ?? liv.tail.colors[0]),
    engine: hexRgb(liv.engine),
  }
  const third = hexRgb(liv.tail.colors[2] ?? liv.base)
  const pal = cfg.palette.map((p) => ({ rgb: hexRgb(p.color), role: p.role, tol2: p.tol * p.tol, box: p.box?.map((v) => v * (W / 1024)) }))
  const boxes = cfg.tailBoxes.map((b) => b.map((v) => v * k))

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const r = d[i]
      const g = d[i + 1]
      const b = d[i + 2]
      let best = -1
      let bestD = Infinity
      for (let p = 0; p < pal.length; p++) {
        const bx = pal[p].box
        if (bx && (x < bx[0] || x > bx[2] || y < bx[1] || y > bx[3])) continue
        const [pr, pg, pb] = pal[p].rgb
        const dd = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2
        if (dd < pal[p].tol2 && dd < bestD) {
          bestD = dd
          best = p
        }
      }
      if (best < 0) continue
      const entry = pal[best]
      let target = roleColor[entry.role]
      if (entry.role === 'tail') {
        const box = boxes.find((bx) => x >= bx[0] && x <= bx[2] && y >= bx[1] && y <= bx[3])
        if (box) {
          const pr = tailPatternRole(liv.tail.style, (x - box[0]) / (box[2] - box[0]), (y - box[1]) / (box[3] - box[1]))
          target = pr === 1 ? roleColor.accent : pr === 2 ? third : roleColor.tail
        }
      }
      // conserva el sombreado original (relación de luminancia)
      const shade = Math.min(1.25, Math.max(0.55, (lum(r, g, b) + 8) / (lum(...entry.rgb) + 8)))
      d[i] = Math.min(255, target[0] * shade)
      d[i + 1] = Math.min(255, target[1] * shade)
      d[i + 2] = Math.min(255, target[2] * shade)
    }
  }
  ctx.putImageData(img, 0, 0)

  // el nombre de la aerolínea no se pinta aquí: los UV de ambos costados son espejo,
  // así que se proyecta como calcomanía por costado (ver titleDecals.ts)
  void callsign

  const map = new THREE.CanvasTexture(canvas)
  map.flipY = false
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8

  // emisivo: ventanillas (píxeles oscuros dentro de las bandas) en tono cálido
  const em = document.createElement('canvas')
  em.width = W
  em.height = H
  const ectx = em.getContext('2d')!
  ectx.fillStyle = '#000'
  ectx.fillRect(0, 0, W, H)
  const src = ctx.getImageData(0, 0, W, H).data
  const eimg = ectx.getImageData(0, 0, W, H)
  const ed = eimg.data
  for (const [y0, y1, x0, x1] of cfg.windowBands) {
    for (let y = Math.floor(y0 * k); y <= y1 * k; y++) {
      for (let x = Math.floor(x0 * k); x <= x1 * k; x++) {
        const i = (y * W + x) * 4
        if (lum(src[i], src[i + 1], src[i + 2]) < 120) {
          ed[i] = 255
          ed[i + 1] = 200
          ed[i + 2] = 130
        }
      }
    }
  }
  ectx.putImageData(eimg, 0, 0)
  const emissiveMap = new THREE.CanvasTexture(em)
  emissiveMap.flipY = false
  emissiveMap.colorSpace = THREE.SRGBColorSpace
  return { map, emissiveMap }
}
