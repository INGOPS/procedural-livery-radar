import type { Flight } from './types'

export const SCL = { lat: -33.393, lon: -70.7858 }

/** Aeropuertos conocidos para rutas mock y ETA. */
export const AIRPORTS: Record<string, { lat: number; lon: number; name: string }> = {
  SCL: { lat: -33.393, lon: -70.7858, name: 'Santiago' },
  CCP: { lat: -36.7727, lon: -73.0631, name: 'Concepción' },
  PMC: { lat: -41.4389, lon: -73.094, name: 'Puerto Montt' },
  ANF: { lat: -23.4445, lon: -70.4451, name: 'Antofagasta' },
  IQQ: { lat: -20.5352, lon: -70.1813, name: 'Iquique' },
  PUQ: { lat: -53.0026, lon: -70.8546, name: 'Punta Arenas' },
  LSC: { lat: -29.9162, lon: -71.1995, name: 'La Serena' },
  CJC: { lat: -22.4982, lon: -68.9036, name: 'Calama' },
  ZCO: { lat: -38.9259, lon: -72.6515, name: 'Temuco' },
  LIM: { lat: -12.0219, lon: -77.1143, name: 'Lima' },
  AEP: { lat: -34.5592, lon: -58.4156, name: 'Buenos Aires' },
  EZE: { lat: -34.8222, lon: -58.5358, name: 'Ezeiza' },
  GRU: { lat: -23.4356, lon: -46.4731, name: 'São Paulo' },
  DFW: { lat: 32.8998, lon: -97.0403, name: 'Dallas' },
  MDZ: { lat: -32.8317, lon: -68.7929, name: 'Mendoza' },
}

const R_NM = 3440.065

export function distanceNm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = Math.PI / 180
  const dLat = (bLat - aLat) * toRad
  const dLon = (bLon - aLon) * toRad
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLon / 2) ** 2
  return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(x)))
}

export function etaMinutes(f: Flight): number | undefined {
  const dest = f.destLat != null && f.destLon != null ? { lat: f.destLat, lon: f.destLon } : f.destination ? AIRPORTS[f.destination] : undefined
  if (!dest || f.speedKts < 40) return undefined
  return Math.max(1, Math.round((distanceNm(f.lat, f.lon, dest.lat, dest.lon) / f.speedKts) * 60))
}

/** Avanza un vuelo `dt` segundos por estima (dead reckoning). */
export function advance(f: Flight, dtSec: number): Flight {
  if (f.onGround || f.speedKts < 30) return f
  const nm = (f.speedKts * dtSec) / 3600
  const h = (f.headingDeg * Math.PI) / 180
  const lat = f.lat + (nm * Math.cos(h)) / 60
  const lon = f.lon + (nm * Math.sin(h)) / (60 * Math.cos((f.lat * Math.PI) / 180))
  const altitudeFt = Math.max(0, f.altitudeFt + (f.verticalRateFpm * dtSec) / 60)
  return { ...f, lat, lon, altitudeFt }
}

export function bearingDeg(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = Math.PI / 180
  const y = Math.sin((bLon - aLon) * toRad) * Math.cos(bLat * toRad)
  const x = Math.cos(aLat * toRad) * Math.sin(bLat * toRad) - Math.sin(aLat * toRad) * Math.cos(bLat * toRad) * Math.cos((bLon - aLon) * toRad)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}
