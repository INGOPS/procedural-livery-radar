import * as THREE from 'three'
import type { AircraftSpec } from './specs'
import type { LiverySpec } from './liveries'

const W = 4096
const H = 1024

type Side = 'starboard' | 'port'

interface SideCtx {
  ctx: CanvasRenderingContext2D
  /** px por metro a lo largo */
  pxm: number
  /** largo del avión en unidades locales */
  len: number
  /** medio perímetro en unidades locales (0 = techo, arc = panza) */
  arc: number
  /** x local de un punto a `m` metros de la nariz */
  fromNose: (m: number) => number
  /** 1 si la nariz queda a la derecha (estribor), -1 si queda a la izquierda (babor) */
  dir: 1 | -1
}

/**
 * Mapeo UV del fuselaje (ver geometry.ts): u = 1 en la nariz, v = ángulo/2π con 0 en el techo.
 * Con flipY, el estribor queda invertido verticalmente y el babor espejado horizontalmente;
 * esta función deja un sistema local "como lo ve una persona parada al costado": y = 0 en el techo, texto legible.
 */
function withSide(ctx: CanvasRenderingContext2D, spec: AircraftSpec, side: Side, draw: (s: SideCtx) => void) {
  const R = spec.diameter / 2
  const pxm = W / spec.length
  const arcM = Math.PI * R * 1.02
  const bandPx = H / 2
  const ky = bandPx / (arcM * pxm)
  ctx.save()
  ctx.beginPath()
  if (side === 'starboard') {
    ctx.rect(0, H / 2, W, H / 2)
    ctx.clip()
    ctx.translate(0, H)
    ctx.scale(1, -ky)
  } else {
    ctx.rect(0, 0, W, H / 2)
    ctx.clip()
    ctx.translate(W, 0)
    ctx.scale(-1, ky)
  }
  const len = W
  const fromNose = side === 'starboard' ? (m: number) => len - m * pxm : (m: number) => m * pxm
  draw({ ctx, pxm, len, arc: arcM * pxm, fromNose, dir: side === 'starboard' ? 1 : -1 })
  ctx.restore()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Posiciones de puertas (metros desde la nariz) según el largo. */
function doorStations(spec: AircraftSpec): { s: number; w: number; h: number }[] {
  const L = spec.length
  const doors = [
    { s: spec.noseLen + 0.9, w: 0.82, h: 1.85 },
    { s: L - spec.tailLen * 0.8, w: 0.82, h: 1.85 },
  ]
  const wingS = L * (spec.length > 50 ? 0.42 : 0.46)
  doors.push({ s: wingS, w: 0.52, h: 1.0 }, { s: wingS + 0.95, w: 0.52, h: 1.0 })
  if (spec.length > 50) doors.push({ s: L * 0.3, w: 1.05, h: 1.9 }, { s: L * 0.62, w: 1.05, h: 1.9 })
  return doors
}

function paintFuselage(ctx: CanvasRenderingContext2D, spec: AircraftSpec, liv: LiverySpec, emissive: boolean, callsign: string) {
  ctx.fillStyle = emissive ? '#000' : liv.base
  ctx.fillRect(0, 0, W, H)
  const R = spec.diameter / 2
  const L = spec.length

  for (const side of ['starboard', 'port'] as Side[]) {
    withSide(ctx, spec, side, ({ ctx, pxm, arc, fromNose, dir }) => {
      const span = (a: number, b: number) => {
        const x1 = fromNose(a)
        const x2 = fromNose(b)
        return [Math.min(x1, x2), Math.abs(x2 - x1)] as const
      }
      const windowY = arc * 0.43
      const winW = 0.25 * pxm
      const winH = 0.36 * pxm

      if (!emissive) {
        // panza
        if (liv.belly) {
          ctx.fillStyle = liv.belly.color
          ctx.fillRect(0, arc * liv.belly.from, W, arc)
        }
        // color de cola que baja al fuselaje trasero
        if (liv.tailWrap) {
          ctx.fillStyle = liv.tailWrap
          const [x, w] = span(L - spec.tailLen * 0.55, L + 1)
          ctx.beginPath()
          ctx.moveTo(x + (dir === 1 ? 0 : w), 0)
          ctx.lineTo(x + (dir === 1 ? w : 0), 0)
          ctx.lineTo(x + (dir === 1 ? w : 0), arc * 0.62)
          ctx.closePath()
          ctx.fill()
        }
        for (const c of liv.cheatlines ?? []) {
          const [x, w] = span(L * (c.from ?? 0), L * (c.to ?? 1))
          ctx.fillStyle = c.color
          ctx.fillRect(x, arc * c.y, w, c.h * pxm)
        }
        // título
        if (liv.title) {
          const t = liv.title
          const size = t.sizeM * pxm
          ctx.save()
          ctx.font = `${t.italic ? 'italic ' : ''}900 ${size}px ${t.font ?? 'Arial, sans-serif'}`
          ctx.textBaseline = 'middle'
          const tw = ctx.measureText(t.text).width
          const anchor = fromNose(L * t.atFrac)
          const x = dir === 1 ? anchor - tw : anchor
          if (t.accent) {
            // marca abstracta junto al nombre (no es un logo oficial)
            ctx.fillStyle = t.accent
            const mx = dir === 1 ? x - size * 0.75 : x + tw + size * 0.75
            ctx.beginPath()
            ctx.ellipse(mx, arc * t.y, size * 0.3, size * 0.42, -0.5, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.fillStyle = t.color
          ctx.fillText(t.text, x, arc * t.y)
          ctx.restore()
        }
        // matrícula pequeña cerca de la cola
        ctx.fillStyle = '#2a2f38'
        ctx.font = `700 ${0.42 * pxm}px Arial, sans-serif`
        ctx.textBaseline = 'middle'
        const reg = callsign.toUpperCase()
        const rw = ctx.measureText(reg).width
        ctx.fillText(reg, fromNose(L - spec.tailLen * 0.62) - rw / 2, arc * 0.42)

        // puertas
        ctx.strokeStyle = 'rgba(40,46,56,0.55)'
        ctx.lineWidth = 0.035 * pxm
        for (const d of doorStations(spec)) {
          const [x, w] = span(d.s, d.s + d.w)
          roundRect(ctx, x, windowY - d.h * pxm * 0.42, w, d.h * pxm, 0.12 * pxm)
          ctx.stroke()
        }
        // líneas de paneles sutiles
        ctx.strokeStyle = 'rgba(0,0,0,0.05)'
        ctx.lineWidth = 0.02 * pxm
        for (let s = spec.noseLen; s < L - spec.tailLen * 0.4; s += 2.1) {
          const x = fromNose(s)
          ctx.beginPath()
          ctx.moveTo(x, arc * 0.05)
          ctx.lineTo(x, arc * 0.95)
          ctx.stroke()
        }
      }

      // ventanillas de pasajeros
      const doors = doorStations(spec)
      for (let s = spec.noseLen + 2.4; s < L - spec.tailLen * 0.78; s += spec.windowPitch) {
        if (doors.some((d) => s > d.s - 0.3 && s < d.s + d.w + 0.15)) continue
        const x = fromNose(s) - winW / 2
        roundRect(ctx, x, windowY - winH / 2, winW, winH, winW * 0.45)
        if (emissive) {
          ctx.fillStyle = Math.random() < 0.12 ? '#140c04' : '#ffcf86'
          ctx.fill()
        } else {
          ctx.fillStyle = '#1a222c'
          ctx.fill()
          ctx.strokeStyle = 'rgba(120,130,145,0.6)'
          ctx.lineWidth = 0.025 * pxm
          ctx.stroke()
        }
      }

      // ventanas de cabina de mando (posiciones en ángulo desde el techo, escaladas al largo de la nariz)
      const k = spec.noseLen / 5.2
      const a = (deg: number) => (deg / 180) * arc
      const panes: [number, number][][] = [
        [[1.55 * k, 30], [2.35 * k, 18], [2.45 * k, 46], [1.75 * k, 56]],
        [[2.6 * k, 20], [3.35 * k, 22], [3.3 * k, 52], [2.65 * k, 50]],
        [[3.5 * k, 23], [4.15 * k, 26], [4.05 * k, 50], [3.45 * k, 50]],
      ]
      ctx.fillStyle = emissive ? '#3a5a7a' : '#0d141d'
      for (const pane of panes) {
        ctx.beginPath()
        pane.forEach(([m, d], i) => (i === 0 ? ctx.moveTo(fromNose(m), a(d)) : ctx.lineTo(fromNose(m), a(d))))
        ctx.closePath()
        ctx.fill()
      }
      void R
    })
  }
}

export function createFuselageTextures(spec: AircraftSpec, liv: LiverySpec, callsign: string) {
  const make = (emissive: boolean) => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    paintFuselage(c.getContext('2d')!, spec, liv, emissive, callsign)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: make(false), emissiveMap: make(true) }
}

/** Deriva: canvas x = 0 → borde de fuga, x = 1024 → borde de ataque; y = 0 → punta. */
export function createTailTexture(liv: LiverySpec): THREE.CanvasTexture {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')!
  const [c0, c1, c2] = liv.tail.colors
  ctx.fillStyle = c0
  ctx.fillRect(0, 0, S, S)
  switch (liv.tail.style) {
    case 'arc': {
      // arco abstracto de dos tonos
      ctx.strokeStyle = c1
      ctx.lineWidth = 120
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(S * 0.62, S * 0.95, S * 0.48, Math.PI * 1.08, Math.PI * 1.62)
      ctx.stroke()
      ctx.strokeStyle = c2
      ctx.lineWidth = 34
      ctx.beginPath()
      ctx.arc(S * 0.62, S * 0.95, S * 0.3, Math.PI * 1.12, Math.PI * 1.55)
      ctx.stroke()
      break
    }
    case 'stripes': {
      ctx.fillStyle = c1
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(0, 260 + i * 150)
        ctx.lineTo(S, 120 + i * 150)
        ctx.lineTo(S, 180 + i * 150)
        ctx.lineTo(0, 320 + i * 150)
        ctx.closePath()
        ctx.fill()
      }
      break
    }
    case 'gradient': {
      const g = ctx.createLinearGradient(0, S, S, 0)
      g.addColorStop(0, c0)
      g.addColorStop(0.6, c1)
      g.addColorStop(1, c2)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, S, S)
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'
      ctx.lineWidth = 26
      ctx.beginPath()
      ctx.moveTo(S * 0.1, S * 0.85)
      ctx.quadraticCurveTo(S * 0.55, S * 0.55, S * 0.95, S * 0.15)
      ctx.stroke()
      break
    }
    case 'solid': {
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(0, S * 0.7)
      ctx.lineTo(S, S * 0.45)
      ctx.lineTo(S, S)
      ctx.lineTo(0, S)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'split': {
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(0, S * 0.15)
      ctx.lineTo(S * 0.75, S)
      ctx.lineTo(0, S)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.moveTo(0, S * 0.28)
      ctx.lineTo(S * 0.06, S * 0.28)
      ctx.lineTo(S * 0.78, S)
      ctx.lineTo(S * 0.7, S)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'flag': {
      ctx.fillStyle = c2
      ctx.fillRect(0, 0, S, S)
      const bands = [c0, c2, c1, c2, c1, c2, c1]
      bands.forEach((col, i) => {
        ctx.fillStyle = col
        ctx.beginPath()
        const y = i * (S / bands.length)
        ctx.moveTo(0, y + 40)
        ctx.bezierCurveTo(S * 0.3, y - 30, S * 0.6, y + 90, S, y)
        ctx.lineTo(S, y + S / bands.length)
        ctx.bezierCurveTo(S * 0.6, y + 90 + S / bands.length, S * 0.3, y - 30 + S / bands.length, 0, y + 40 + S / bands.length)
        ctx.closePath()
        ctx.fill()
      })
      ctx.fillStyle = c0
      ctx.fillRect(0, 0, S, S * 0.3)
      break
    }
    case 'widget': {
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(S * 0.55, S * 0.35)
      ctx.lineTo(S * 0.85, S * 0.85)
      ctx.lineTo(S * 0.25, S * 0.85)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.moveTo(S * 0.55, S * 0.35)
      ctx.lineTo(S * 0.85, S * 0.85)
      ctx.lineTo(S * 0.55, S * 0.85)
      ctx.closePath()
      ctx.fill()
      break
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
