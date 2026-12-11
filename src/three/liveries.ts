import type { LiveryConfig } from '../lib/types'

export type TailStyle = 'arc' | 'stripes' | 'gradient' | 'solid' | 'flag' | 'widget' | 'split'

export interface Cheatline {
  /** posición vertical como fracción del medio perímetro (0 = techo, 1 = panza) */
  y: number
  /** alto en metros */
  h: number
  color: string
  /** desde/hasta como fracción del largo medida desde la nariz */
  from?: number
  to?: number
}

export interface LiverySpec {
  base: string
  /** color del techo del fuselaje en modelos reales (por defecto = base) */
  crown?: string
  belly?: { color: string; from: number }
  cheatlines?: Cheatline[]
  title?: { text: string; color: string; accent?: string; font?: string; sizeM: number; atFrac: number; y: number; italic?: boolean }
  tail: { style: TailStyle; colors: string[] }
  tailWrap?: string
  engine: string
  engineLip: string
  wing: string
  wingtip: string
  windowFrame?: string
}

/**
 * Esquemas de color aproximados por aerolínea (no son logotipos oficiales; solo colores y nombre en texto).
 * Para ajustar una librea, edita solo esta tabla.
 */
export const LIVERY_SPECS: Record<string, LiverySpec> = {
  LAN: {
    base: '#f7f8fa',
    belly: { color: '#eceef2', from: 0.78 },
    title: { text: 'LATAM', color: '#1b0f6b', accent: '#e8114b', sizeM: 1.35, atFrac: 0.27, y: 0.25, font: '"Arial Black", Arial, sans-serif' },
    tail: { style: 'arc', colors: ['#1b0f6b', '#e8114b', '#f7f8fa'] },
    engine: '#f7f8fa',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#1b0f6b',
  },
  SKU: {
    base: '#f7f8fa',
    belly: { color: '#2b1a6b', from: 0.84 },
    cheatlines: [{ y: 0.8, h: 0.18, color: '#8bc53f', from: 0.1, to: 0.9 }],
    title: { text: 'SKY', color: '#2b1a6b', sizeM: 1.5, atFrac: 0.26, y: 0.24, font: '"Arial Black", Arial, sans-serif', italic: true },
    tail: { style: 'gradient', colors: ['#2b1a6b', '#6d3fbf', '#8bc53f'] },
    tailWrap: '#2b1a6b',
    engine: '#2b1a6b',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#8bc53f',
  },
  JAT: {
    base: '#f7f8fa',
    title: { text: 'JetSMART', color: '#1d2a6b', accent: '#e4002b', sizeM: 1.25, atFrac: 0.25, y: 0.25, font: '"Arial Black", Arial, sans-serif' },
    tail: { style: 'split', colors: ['#1d2a6b', '#e4002b', '#f7f8fa'] },
    tailWrap: '#1d2a6b',
    engine: '#1d2a6b',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#e4002b',
  },
  ARG: {
    base: '#f7f8fa',
    cheatlines: [{ y: 0.62, h: 0.35, color: '#6cace4' }],
    title: { text: 'Aerolíneas Argentinas', color: '#14356b', sizeM: 0.95, atFrac: 0.22, y: 0.25, font: 'Georgia, serif' },
    tail: { style: 'gradient', colors: ['#6cace4', '#14356b', '#f7f8fa'] },
    engine: '#f7f8fa',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#6cace4',
  },
  AAL: {
    base: '#c9ced4',
    title: { text: 'American', color: '#0b3a73', sizeM: 1.2, atFrac: 0.25, y: 0.26, font: 'Arial, sans-serif' },
    tail: { style: 'flag', colors: ['#0b3a73', '#c8102e', '#f7f8fa'] },
    engine: '#c9ced4',
    engineLip: '#9aa1aa',
    wing: '#b8bec6',
    wingtip: '#c9ced4',
  },
  DAL: {
    base: '#f7f8fa',
    belly: { color: '#0b1f4d', from: 0.72 },
    title: { text: 'DELTA', color: '#0b1f4d', sizeM: 1.3, atFrac: 0.26, y: 0.25, font: '"Arial Black", Arial, sans-serif' },
    tail: { style: 'widget', colors: ['#0b1f4d', '#c8102e', '#7a0019'] },
    tailWrap: '#0b1f4d',
    engine: '#0b1f4d',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#0b1f4d',
  },
  IBE: {
    base: '#f7f8fa',
    title: { text: 'IBERIA', color: '#d7192d', sizeM: 1.3, atFrac: 0.26, y: 0.25, font: '"Arial Black", Arial, sans-serif' },
    tail: { style: 'split', colors: ['#d7192d', '#fcc000', '#f7f8fa'] },
    tailWrap: '#d7192d',
    engine: '#f7f8fa',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#d7192d',
  },
  AVA: {
    base: '#f7f8fa',
    title: { text: 'avianca', color: '#da291c', sizeM: 1.4, atFrac: 0.26, y: 0.25, font: 'Arial, sans-serif' },
    tail: { style: 'solid', colors: ['#da291c', '#da291c', '#f7f8fa'] },
    tailWrap: '#da291c',
    engine: '#da291c',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#da291c',
  },
  CMP: {
    base: '#f7f8fa',
    title: { text: 'COPA AIRLINES', color: '#0b2a6f', sizeM: 1.0, atFrac: 0.24, y: 0.26, font: 'Arial, sans-serif' },
    tail: { style: 'gradient', colors: ['#0b2a6f', '#1d4fa0', '#c5a14a'] },
    engine: '#0b2a6f',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#0b2a6f',
  },
  GLO: {
    base: '#f7f8fa',
    title: { text: 'GOL', color: '#ff6b00', sizeM: 1.6, atFrac: 0.26, y: 0.24, font: '"Arial Black", Arial, sans-serif' },
    tail: { style: 'solid', colors: ['#ff6b00', '#ff8c1a', '#f7f8fa'] },
    tailWrap: '#ff6b00',
    engine: '#ff6b00',
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: '#ff6b00',
  },
}
// Filiales de LATAM con la misma librea
for (const k of ['LPE', 'LXP', 'TAM', 'DSM', 'LNE', 'ARE']) LIVERY_SPECS[k] = LIVERY_SPECS.LAN

/** Librea detallada: tabla propia o, si no existe, derivada de la librea base (Edge Function / procedural). */
export function liverySpecFor(airlineIcao: string | null, base: LiveryConfig, airlineName: string | null, callsign: string): LiverySpec {
  if (airlineIcao && LIVERY_SPECS[airlineIcao]) return LIVERY_SPECS[airlineIcao]
  const style: TailStyle = base.tailPattern === 'stripes' ? 'stripes' : base.tailPattern === 'gradient' ? 'gradient' : 'solid'
  return {
    base: base.primaryHex,
    cheatlines: [
      { y: 0.6, h: 0.22, color: base.secondaryHex },
      { y: 0.66, h: 0.1, color: base.accentHex },
    ],
    title: { text: airlineName ?? callsign.slice(0, 3), color: base.secondaryHex, sizeM: 1.1, atFrac: 0.25, y: 0.26, font: 'Arial, sans-serif' },
    tail: { style, colors: [base.secondaryHex, base.accentHex, base.primaryHex] },
    engine: base.secondaryHex,
    engineLip: '#c9ccd2',
    wing: '#c8ccd3',
    wingtip: base.wingletHex,
  }
}
