// Pantallas de cabina dibujadas por código (estilo glass cockpit genérico).

export interface CockpitData {
  callsign: string
  origin: string
  destination: string
  altitudeFt: number
  speedKts: number
  headingDeg: number
  verticalRateFpm: number
  etaMin?: number
  distNm?: number
  bearingToDestDeg?: number
  pitchDeg: number
  rollDeg: number
  family: 'airbus' | 'boeing' | 'embraer'
}

const GREEN = '#3ee86b'
const CYAN = '#3fd2ff'
const MAGENTA = '#ff5cf4'
const AMBER = '#ffb000'
const WHITE = '#f2f5f7'
const YELLOW = '#ffe14a'

function mono(ctx: CanvasRenderingContext2D, size: number, weight = 700) {
  ctx.font = `${weight} ${size}px "Consolas", "Courier New", monospace`
}

export function drawPFD(ctx: CanvasRenderingContext2D, d: CockpitData) {
  const S = 512
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, S, S)
  // --- actitud ---
  const cx = 256
  const cy = 236
  const ppd = 7 // px por grado de cabeceo
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(cx - 140, cy - 140, 280, 280, 30)
  ctx.clip()
  ctx.translate(cx, cy)
  ctx.rotate((-d.rollDeg * Math.PI) / 180)
  ctx.translate(0, d.pitchDeg * ppd)
  ctx.fillStyle = '#2f8fe0'
  ctx.fillRect(-400, -800, 800, 800)
  ctx.fillStyle = '#8a5524'
  ctx.fillRect(-400, 0, 800, 800)
  ctx.strokeStyle = WHITE
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-400, 0)
  ctx.lineTo(400, 0)
  ctx.stroke()
  mono(ctx, 15)
  ctx.fillStyle = WHITE
  for (let p = -30; p <= 30; p += 2.5) {
    if (p === 0) continue
    const y = -p * ppd
    const major = p % 10 === 0
    const half = major ? 50 : p % 5 === 0 ? 30 : 14
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-half, y)
    ctx.lineTo(half, y)
    ctx.stroke()
    if (major) {
      ctx.fillText(String(Math.abs(p)), half + 6, y + 5)
      ctx.fillText(String(Math.abs(p)), -half - 26, y + 5)
    }
  }
  ctx.restore()
  // escala de alabeo
  ctx.strokeStyle = WHITE
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, 128, Math.PI * 1.17, Math.PI * 1.83)
  ctx.stroke()
  ctx.fillStyle = YELLOW
  ctx.beginPath()
  ctx.moveTo(cx, cy - 126)
  ctx.lineTo(cx - 9, cy - 110)
  ctx.lineTo(cx + 9, cy - 110)
  ctx.closePath()
  ctx.fill()
  // símbolo del avión
  ctx.fillStyle = '#000'
  ctx.strokeStyle = YELLOW
  ctx.lineWidth = 5
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + s * 95, cy)
    ctx.lineTo(cx + s * 40, cy)
    ctx.lineTo(cx + s * 40, cy + 14)
    ctx.stroke()
  }
  ctx.strokeRect(cx - 5, cy - 5, 10, 10)

  // --- cinta de velocidad ---
  ctx.fillStyle = '#3c4249'
  ctx.fillRect(18, 96, 74, 280)
  ctx.save()
  ctx.beginPath()
  ctx.rect(18, 96, 74, 280)
  ctx.clip()
  mono(ctx, 18)
  ctx.fillStyle = WHITE
  ctx.strokeStyle = WHITE
  ctx.lineWidth = 2
  const kpx = 3.2
  for (let v = Math.floor((d.speedKts - 50) / 10) * 10; v <= d.speedKts + 50; v += 10) {
    const y = cy - (v - d.speedKts) * kpx
    ctx.beginPath()
    ctx.moveTo(80, y)
    ctx.lineTo(92, y)
    ctx.stroke()
    if (v % 20 === 0) ctx.fillText(String(v).padStart(3, '0'), 30, y + 6)
  }
  ctx.restore()
  ctx.strokeStyle = YELLOW
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(14, cy)
  ctx.lineTo(100, cy)
  ctx.stroke()
  mono(ctx, 15)
  ctx.fillStyle = CYAN
  ctx.fillText(`${Math.round(d.speedKts)}`, 36, 88)

  // --- cinta de altitud ---
  ctx.fillStyle = '#3c4249'
  ctx.fillRect(412, 96, 72, 280)
  ctx.save()
  ctx.beginPath()
  ctx.rect(412, 96, 72, 280)
  ctx.clip()
  const fpx = 0.11
  ctx.fillStyle = WHITE
  ctx.strokeStyle = WHITE
  mono(ctx, 15)
  for (let a = Math.floor((d.altitudeFt - 1300) / 100) * 100; a <= d.altitudeFt + 1300; a += 100) {
    const y = cy - (a - d.altitudeFt) * fpx
    ctx.beginPath()
    ctx.moveTo(412, y)
    ctx.lineTo(a % 500 === 0 ? 426 : 420, y)
    ctx.stroke()
    if (a % 500 === 0) ctx.fillText(String(Math.round(a / 100)).padStart(3, '0'), 432, y + 5)
  }
  ctx.restore()
  ctx.fillStyle = '#000'
  ctx.fillRect(404, cy - 20, 92, 40)
  ctx.strokeStyle = YELLOW
  ctx.lineWidth = 2
  ctx.strokeRect(404, cy - 20, 92, 40)
  mono(ctx, 22)
  ctx.fillStyle = GREEN
  ctx.fillText(String(Math.round(d.altitudeFt)).padStart(5, ' '), 408, cy + 8)
  // V/S
  mono(ctx, 14)
  ctx.fillStyle = GREEN
  const vs = Math.round(d.verticalRateFpm / 100)
  ctx.fillText(`${vs >= 0 ? '+' : ''}${vs}`, 488, vs >= 0 ? cy - 60 : cy + 70)

  // --- cinta de rumbo ---
  ctx.fillStyle = '#3c4249'
  ctx.fillRect(120, 410, 272, 46)
  ctx.save()
  ctx.beginPath()
  ctx.rect(120, 410, 272, 46)
  ctx.clip()
  ctx.strokeStyle = WHITE
  ctx.fillStyle = WHITE
  mono(ctx, 17)
  for (let h = Math.floor(d.headingDeg / 5) * 5 - 30; h <= d.headingDeg + 30; h += 5) {
    const x = 256 + (h - d.headingDeg) * 4.4
    ctx.beginPath()
    ctx.moveTo(x, 410)
    ctx.lineTo(x, h % 10 === 0 ? 424 : 418)
    ctx.stroke()
    if (h % 10 === 0) ctx.fillText(String(((h % 360) + 360) % 360 / 10).padStart(2, '0'), x - 10, 446)
  }
  ctx.restore()
  ctx.strokeStyle = YELLOW
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(256, 402)
  ctx.lineTo(256, 430)
  ctx.stroke()

  // --- anunciador de modos ---
  ctx.strokeStyle = '#7d858f'
  ctx.lineWidth = 1.5
  for (let i = 1; i < 5; i++) {
    ctx.beginPath()
    ctx.moveTo(i * 102, 8)
    ctx.lineTo(i * 102, 66)
    ctx.stroke()
  }
  mono(ctx, 17)
  ctx.fillStyle = GREEN
  const vmode = d.verticalRateFpm > 400 ? 'CLB' : d.verticalRateFpm < -400 ? 'DES' : 'ALT CRZ'
  const fma = d.family === 'airbus' ? ['SPEED', vmode, 'NAV', 'AP1', 'A/THR'] : ['SPD', vmode === 'ALT CRZ' ? 'VNAV PTH' : `VNAV ${vmode === 'CLB' ? 'SPD' : 'PTH'}`, 'LNAV', 'CMD', '']
  fma.forEach((t, i) => {
    ctx.fillStyle = i >= 3 ? WHITE : GREEN
    ctx.fillText(t, i * 102 + 10, 32)
  })
  ctx.fillStyle = CYAN
  mono(ctx, 14)
  ctx.fillText(`${d.origin}-${d.destination}`, 214, 58)
}

export function drawND(ctx: CanvasRenderingContext2D, d: CockpitData) {
  const S = 512
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, S, S)
  const cx = 256
  const cy = 420
  const R = 330
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 40, S, S - 40)
  ctx.clip()
  // rosa de rumbos
  ctx.strokeStyle = WHITE
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85)
  ctx.stroke()
  mono(ctx, 18)
  ctx.fillStyle = WHITE
  for (let h = 0; h < 360; h += 5) {
    const rel = ((h - d.headingDeg + 540) % 360) - 180
    if (Math.abs(rel) > 62) continue
    const a = ((rel - 90) * Math.PI) / 180
    const inner = h % 10 === 0 ? R - 16 : R - 9
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R)
    ctx.stroke()
    if (h % 30 === 0) {
      ctx.save()
      ctx.translate(cx + Math.cos(a) * (R - 34), cy + Math.sin(a) * (R - 34))
      ctx.rotate(a + Math.PI / 2)
      ctx.fillText(String(h / 10), -8, 6)
      ctx.restore()
    }
  }
  // anillos de distancia
  ctx.setLineDash([6, 8])
  ctx.strokeStyle = '#8a93a0'
  for (const r of [R / 2]) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
  }
  ctx.setLineDash([])
  // ruta al destino
  if (d.bearingToDestDeg != null) {
    const rel = ((d.bearingToDestDeg - d.headingDeg + 540) % 360) - 180
    const a = ((rel - 90) * Math.PI) / 180
    const range = 80
    const dist = Math.min(1.2, (d.distNm ?? range) / range) * R
    const x = cx + Math.cos(a) * dist
    const y = cy + Math.sin(a) * dist
    ctx.strokeStyle = GREEN
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.fillStyle = MAGENTA
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.PI / 4)
    ctx.strokeStyle = MAGENTA
    ctx.strokeRect(-7, -7, 14, 14)
    ctx.restore()
    mono(ctx, 17)
    ctx.fillText(d.destination, x + 12, y - 8)
  }
  ctx.restore()
  // símbolo del avión y marca de rumbo
  ctx.strokeStyle = YELLOW
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx, cy - 22)
  ctx.lineTo(cx, cy + 26)
  ctx.moveTo(cx - 24, cy - 4)
  ctx.lineTo(cx + 24, cy - 4)
  ctx.moveTo(cx - 10, cy + 20)
  ctx.lineTo(cx + 10, cy + 20)
  ctx.stroke()
  ctx.fillStyle = YELLOW
  ctx.fillRect(cx - 2, cy - R - 14, 4, 22)
  // datos
  mono(ctx, 17)
  ctx.fillStyle = WHITE
  ctx.fillText('GS', 10, 26)
  ctx.fillStyle = GREEN
  ctx.fillText(String(Math.round(d.speedKts)), 40, 26)
  ctx.fillStyle = WHITE
  ctx.fillText('TAS', 92, 26)
  ctx.fillStyle = GREEN
  ctx.fillText(String(Math.round(d.speedKts * (1 + d.altitudeFt / 60000))), 132, 26)
  ctx.fillStyle = WHITE
  ctx.fillText(d.destination, 380, 26)
  ctx.fillStyle = GREEN
  ctx.fillText(d.distNm != null ? `${Math.round(d.distNm)} NM` : '--- NM', 380, 48)
  ctx.fillText(d.etaMin != null ? `ETA ${d.etaMin}'` : 'ETA --', 380, 70)
  ctx.fillStyle = CYAN
  ctx.fillText('80', cx + R / 2 * 0.6, cy - R / 2 * 0.82)
}

function gauge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, frac: number, label: string, value: string) {
  ctx.strokeStyle = WHITE
  ctx.lineWidth = 3
  const a0 = Math.PI * 0.8
  const a1 = Math.PI * 2.2
  ctx.beginPath()
  ctx.arc(x, y, r, a0, a1)
  ctx.stroke()
  ctx.strokeStyle = '#ff3b3b'
  ctx.beginPath()
  ctx.arc(x, y, r, a1 - 0.25, a1)
  ctx.stroke()
  const a = a0 + (a1 - a0) * frac
  ctx.strokeStyle = GREEN
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  ctx.stroke()
  mono(ctx, 22)
  ctx.fillStyle = GREEN
  ctx.fillText(value, x - 6, y + r * 0.55)
  mono(ctx, 14)
  ctx.fillStyle = CYAN
  ctx.fillText(label, x - r - 4, y - r - 6)
}

export function drawEWD(ctx: CanvasRenderingContext2D, d: CockpitData) {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 512, 512)
  const n1 = Math.min(98, 60 + d.speedKts / 15 + Math.max(0, d.verticalRateFpm) / 200)
  gauge(ctx, 140, 120, 70, n1 / 110, 'N1 %', n1.toFixed(1))
  gauge(ctx, 372, 120, 70, (n1 - 0.4) / 110, '', (n1 - 0.4).toFixed(1))
  const egt = Math.round(420 + n1 * 3)
  gauge(ctx, 140, 290, 48, egt / 1000, 'EGT °C', String(egt))
  gauge(ctx, 372, 290, 48, (egt - 4) / 1000, '', String(egt - 4))
  mono(ctx, 18)
  ctx.fillStyle = WHITE
  ctx.fillText('FOB :', 20, 400)
  ctx.fillStyle = GREEN
  ctx.fillText(`${Math.round(5200 + (d.distNm ?? 200) * 9)} KG`, 90, 400)
  ctx.fillStyle = GREEN
  ctx.fillText('SEAT BELTS', 20, 450)
  ctx.fillText('NO SMOKING', 20, 474)
  ctx.fillStyle = AMBER
  ctx.fillText(d.verticalRateFpm < -500 ? 'LDG INHIBIT' : '', 300, 450)
}

export function drawSD(ctx: CanvasRenderingContext2D, d: CockpitData) {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 512, 512)
  mono(ctx, 22)
  ctx.fillStyle = WHITE
  ctx.fillText('CRUISE', 200, 34)
  mono(ctx, 16)
  ctx.fillStyle = CYAN
  ctx.fillText('ENG', 30, 80)
  ctx.fillStyle = WHITE
  ctx.fillText('F.USED', 30, 110)
  ctx.fillStyle = GREEN
  ctx.fillText(`${1400 + Math.round(d.speedKts)}  ${1380 + Math.round(d.speedKts)} KG`, 140, 110)
  ctx.fillStyle = WHITE
  ctx.fillText('OIL', 30, 140)
  ctx.fillStyle = GREEN
  ctx.fillText('14.5   14.0 QT', 140, 140)
  ctx.fillStyle = CYAN
  ctx.fillText('AIR', 30, 200)
  ctx.fillStyle = WHITE
  ctx.fillText('CKPT 22   FWD 23   AFT 22 °C', 30, 230)
  ctx.fillText('CAB ALT', 30, 270)
  ctx.fillStyle = GREEN
  ctx.fillText(`${Math.round(Math.min(8000, d.altitudeFt * 0.2))} FT`, 140, 270)
  ctx.fillStyle = WHITE
  ctx.fillText('CAB V/S', 30, 300)
  ctx.fillStyle = GREEN
  ctx.fillText(`${Math.round(d.verticalRateFpm * 0.15)} FT/MIN`, 140, 300)
  ctx.strokeStyle = '#7d858f'
  ctx.beginPath()
  ctx.moveTo(0, 440)
  ctx.lineTo(512, 440)
  ctx.stroke()
  ctx.fillStyle = WHITE
  const now = new Date()
  ctx.fillText(`TAT ${Math.round(15 - d.altitudeFt / 500)}°C   SAT ${Math.round(10 - d.altitudeFt / 450)}°C`, 20, 475)
  ctx.fillStyle = GREEN
  ctx.fillText(`${String(now.getUTCHours()).padStart(2, '0')} H ${String(now.getUTCMinutes()).padStart(2, '0')}`, 380, 475)
}

export function drawMCDU(ctx: CanvasRenderingContext2D, d: CockpitData) {
  ctx.fillStyle = '#05070a'
  ctx.fillRect(0, 0, 512, 400)
  mono(ctx, 24)
  ctx.fillStyle = WHITE
  ctx.fillText(` ${d.callsign}`, 20, 40)
  mono(ctx, 20)
  const lines: [string, string][] = [
    [`FROM   ${d.origin}`, GREEN],
    [`TO     ${d.destination}`, GREEN],
    [`DIST   ${d.distNm != null ? Math.round(d.distNm) : '---'} NM`, GREEN],
    [`CRZ FL ${String(Math.round(Math.max(d.altitudeFt, 30000) / 100)).padStart(3, '0')}`, CYAN],
    [`SPD    ${Math.round(d.speedKts)} KT`, CYAN],
    [`ETA    ${d.etaMin != null ? d.etaMin + ' MIN' : '----'}`, WHITE],
  ]
  lines.forEach(([t, c], i) => {
    ctx.fillStyle = c
    ctx.fillText(t, 20, 90 + i * 46)
  })
}

export function drawFCU(ctx: CanvasRenderingContext2D, d: CockpitData) {
  ctx.fillStyle = '#2c3138'
  ctx.fillRect(0, 0, 1024, 128)
  const windows: [string, string, number][] = [
    ['SPD', String(Math.round(d.speedKts)), 40],
    ['HDG', String(Math.round(d.headingDeg)).padStart(3, '0'), 300],
    ['ALT', String(Math.round(d.altitudeFt / 100) * 100), 560],
    ['V/S', `${d.verticalRateFpm >= 0 ? '+' : ''}${String(Math.round(d.verticalRateFpm / 100)).padStart(2, '0')}oo`, 820],
  ]
  for (const [label, value, x] of windows) {
    mono(ctx, 22)
    ctx.fillStyle = WHITE
    ctx.fillText(label, x, 30)
    ctx.fillStyle = '#0b0d0f'
    ctx.fillRect(x - 6, 40, 180, 56)
    mono(ctx, 40)
    ctx.fillStyle = '#ff9a3c'
    ctx.fillText(value, x + 4, 84)
  }
}

export function drawOverhead(ctx: CanvasRenderingContext2D, emissive: boolean) {
  const W = 1024
  const H = 1024
  ctx.fillStyle = emissive ? '#000' : '#4a535e'
  ctx.fillRect(0, 0, W, H)
  let seed = 17
  const r = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const labels = ['ENG', 'FUEL', 'HYD', 'ELEC', 'AIR COND', 'BLEED', 'ANTI ICE', 'EXT LT', 'SIGNS', 'APU', 'CALLS', 'WIPER']
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 20 + col * 250
      const y = 20 + row * 168
      if (!emissive) {
        ctx.strokeStyle = '#2b3138'
        ctx.lineWidth = 4
        ctx.strokeRect(x, y, 230, 150)
      }
      ctx.fillStyle = emissive ? 'rgba(255,240,210,0.55)' : '#e9edf1'
      ctx.font = '700 18px Arial'
      ctx.fillText(labels[(row * 4 + col) % labels.length], x + 10, y + 24)
      for (let k = 0; k < 6; k++) {
        const bx = x + 14 + (k % 3) * 72
        const by = y + 40 + Math.floor(k / 3) * 54
        if (r() < 0.5) {
          ctx.fillStyle = emissive ? (r() < 0.15 ? '#ffb000' : 'rgba(255,255,255,0.08)') : '#1d2126'
          ctx.fillRect(bx, by, 54, 40)
        } else if (!emissive) {
          ctx.fillStyle = '#20252b'
          ctx.beginPath()
          ctx.arc(bx + 27, by + 20, 14, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#c9cfd6'
          ctx.fillRect(bx + 24, by + 2, 6, 18)
        }
      }
    }
  }
}
