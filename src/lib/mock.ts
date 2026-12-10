import { AIRPORTS, SCL, bearingDeg } from './geo'
import { liveryFor } from './livery'
import type { Flight } from './types'

interface MockSpec {
  icao24: string
  callsign: string
  from: string
  to: string
  type: string
  /** distancia en NM desde SCL a lo largo de la ruta */
  nmFromScl: number
  altitudeFt: number
  speedKts: number
  verticalRateFpm: number
}

const SPECS: MockSpec[] = [
  { icao24: 'e80451', callsign: 'LAN540', from: 'SCL', to: 'CCP', type: 'A320', nmFromScl: 38, altitudeFt: 18500, speedKts: 395, verticalRateFpm: 1800 },
  { icao24: 'e80a12', callsign: 'SKU203', from: 'SCL', to: 'ANF', type: 'A20N', nmFromScl: 55, altitudeFt: 27000, speedKts: 430, verticalRateFpm: 1200 },
  { icao24: 'e8c1f3', callsign: 'JAT118', from: 'SCL', to: 'PMC', type: 'A320', nmFromScl: 22, altitudeFt: 11000, speedKts: 310, verticalRateFpm: 2400 },
  { icao24: 'e80772', callsign: 'LAN2604', from: 'LIM', to: 'SCL', type: 'B788', nmFromScl: 70, altitudeFt: 21000, speedKts: 410, verticalRateFpm: -1600 },
  { icao24: 'e06a11', callsign: 'ARG1281', from: 'SCL', to: 'AEP', type: 'B738', nmFromScl: 44, altitudeFt: 24500, speedKts: 420, verticalRateFpm: 1500 },
  { icao24: 'e80b90', callsign: 'LAN283', from: 'SCL', to: 'PUQ', type: 'A321', nmFromScl: 60, altitudeFt: 33000, speedKts: 455, verticalRateFpm: 300 },
  { icao24: 'e80c07', callsign: 'SKU106', from: 'IQQ', to: 'SCL', type: 'A20N', nmFromScl: 32, altitudeFt: 9500, speedKts: 280, verticalRateFpm: -1400 },
  { icao24: 'a1b2c3', callsign: 'AAL940', from: 'DFW', to: 'SCL', type: 'B772', nmFromScl: 85, altitudeFt: 29000, speedKts: 445, verticalRateFpm: -1200 },
]

function pointAlong(fromLat: number, fromLon: number, bearing: number, nm: number) {
  const h = (bearing * Math.PI) / 180
  return {
    lat: fromLat + (nm * Math.cos(h)) / 60,
    lon: fromLon + (nm * Math.sin(h)) / (60 * Math.cos((fromLat * Math.PI) / 180)),
  }
}

export function mockFlights(): Flight[] {
  return SPECS.map((s) => {
    const departing = s.from === 'SCL'
    const other = AIRPORTS[departing ? s.to : s.from]
    const outbound = bearingDeg(SCL.lat, SCL.lon, other.lat, other.lon)
    const pos = pointAlong(SCL.lat, SCL.lon, outbound, s.nmFromScl)
    const heading = departing ? outbound : (outbound + 180) % 360
    const dest = AIRPORTS[s.to]
    const { livery, airlineName, airlineIcao } = liveryFor(s.callsign, s.type)
    return {
      icao24: s.icao24,
      callsign: s.callsign,
      lat: pos.lat,
      lon: pos.lon,
      altitudeFt: s.altitudeFt,
      speedKts: s.speedKts,
      headingDeg: heading,
      verticalRateFpm: s.verticalRateFpm,
      onGround: false,
      origin: s.from,
      destination: s.to,
      destLat: dest.lat,
      destLon: dest.lon,
      aircraftType: s.type,
      airlineIcao,
      airlineName,
      livery,
    }
  })
}
