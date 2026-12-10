import type { AircraftCategory, LiveryConfig, TailPattern } from './types'

/** Presets de respaldo en el cliente (la fuente principal es la tabla `airlines`). Colores aproximados. */
export const AIRLINE_PRESETS: Record<string, { name: string; livery: Omit<LiveryConfig, 'aircraftType'> }> = {
  LAN: { name: 'LATAM Chile', livery: { primaryHex: '#f8fafc', secondaryHex: '#1b1464', accentHex: '#ed1651', tailPattern: 'stripes', wingletHex: '#1b1464' } },
  LPE: { name: 'LATAM Perú', livery: { primaryHex: '#f8fafc', secondaryHex: '#1b1464', accentHex: '#ed1651', tailPattern: 'stripes', wingletHex: '#1b1464' } },
  SKU: { name: 'Sky Airline', livery: { primaryHex: '#f8fafc', secondaryHex: '#84cc16', accentHex: '#a855f7', tailPattern: 'gradient', wingletHex: '#84cc16' } },
  JAT: { name: 'JetSMART', livery: { primaryHex: '#f8fafc', secondaryHex: '#0ea5e9', accentHex: '#ef4444', tailPattern: 'solid', wingletHex: '#ef4444' } },
  ARG: { name: 'Aerolíneas Argentinas', livery: { primaryHex: '#f8fafc', secondaryHex: '#7dd3fc', accentHex: '#1e3a8a', tailPattern: 'gradient', wingletHex: '#7dd3fc' } },
  AAL: { name: 'American Airlines', livery: { primaryHex: '#cbd5e1', secondaryHex: '#1e3a8a', accentHex: '#dc2626', tailPattern: 'stripes', wingletHex: '#1e3a8a' } },
  DAL: { name: 'Delta', livery: { primaryHex: '#f8fafc', secondaryHex: '#0b1f4d', accentHex: '#c8102e', tailPattern: 'solid', wingletHex: '#c8102e' } },
  IBE: { name: 'Iberia', livery: { primaryHex: '#f8fafc', secondaryHex: '#d7192d', accentHex: '#fcc000', tailPattern: 'solid', wingletHex: '#d7192d' } },
  AMX: { name: 'Aeroméxico', livery: { primaryHex: '#f8fafc', secondaryHex: '#0b2343', accentHex: '#94a3b8', tailPattern: 'gradient', wingletHex: '#0b2343' } },
  AVA: { name: 'Avianca', livery: { primaryHex: '#f8fafc', secondaryHex: '#da291c', accentHex: '#f8fafc', tailPattern: 'solid', wingletHex: '#da291c' } },
  CMP: { name: 'Copa Airlines', livery: { primaryHex: '#f8fafc', secondaryHex: '#0b2a6f', accentHex: '#c5a14a', tailPattern: 'gradient', wingletHex: '#0b2a6f' } },
  GLO: { name: 'GOL', livery: { primaryHex: '#f8fafc', secondaryHex: '#ff6b00', accentHex: '#f8fafc', tailPattern: 'solid', wingletHex: '#ff6b00' } },
  AFR: { name: 'Air France', livery: { primaryHex: '#f8fafc', secondaryHex: '#002157', accentHex: '#ef4135', tailPattern: 'stripes', wingletHex: '#002157' } },
  KLM: { name: 'KLM', livery: { primaryHex: '#e0f2fe', secondaryHex: '#00a1de', accentHex: '#f8fafc', tailPattern: 'solid', wingletHex: '#00a1de' } },
  UAL: { name: 'United', livery: { primaryHex: '#f8fafc', secondaryHex: '#002244', accentHex: '#1d4ed8', tailPattern: 'gradient', wingletHex: '#002244' } },
}

const WIDEBODY = /^(A30|A31|A33|A34|A35|A38|B74|B76|B77|B78|B788|B789|B78X|B772|B773|B77W|B763|B764|MD11|IL96)/
const REGIONAL = /^(E1|E2|E17|E19|E75|E90|E95|CRJ|AT4|AT7|ATR|DH8|DHC|SF34|B190|C208|PC12|E13|E14)/

export function categoryFor(type: string | null | undefined): AircraftCategory {
  const t = (type ?? '').toUpperCase().replace(/\s+/g, '')
  if (!t) return 'narrowbody'
  if (WIDEBODY.test(t)) return 'widebody'
  if (REGIONAL.test(t)) return 'regional'
  return 'narrowbody'
}

function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function hsl(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const c = l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * c).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

/** Librea procedural determinística para aerolíneas sin preset. */
export function proceduralLivery(seed: string, aircraftType: AircraftCategory): LiveryConfig {
  const h = hashString(seed || 'UNKNOWN')
  const hue = h % 360
  const patterns: TailPattern[] = ['stripes', 'gradient', 'solid']
  return {
    primaryHex: '#f8fafc',
    secondaryHex: hsl(hue, 70, 32),
    accentHex: hsl((hue + 140 + ((h >> 9) % 80)) % 360, 85, 55),
    tailPattern: patterns[(h >> 3) % 3],
    wingletHex: hsl(hue, 70, 45),
    aircraftType,
  }
}

export function liveryFor(callsign: string, aircraftType: string | null): { livery: LiveryConfig; airlineName: string | null; airlineIcao: string | null } {
  const prefix = callsign.trim().slice(0, 3).toUpperCase()
  const category = categoryFor(aircraftType)
  const preset = AIRLINE_PRESETS[prefix]
  if (preset) return { livery: { ...preset.livery, aircraftType: category }, airlineName: preset.name, airlineIcao: prefix }
  return { livery: proceduralLivery(prefix, category), airlineName: null, airlineIcao: /^[A-Z]{3}$/.test(prefix) ? prefix : null }
}
