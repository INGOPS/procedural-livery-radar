export type TailPattern = 'stripes' | 'gradient' | 'solid'
export type AircraftCategory = 'narrowbody' | 'widebody' | 'regional'
export type ViewMode = 'exterior' | 'cockpit'
export type DataSource = 'opensky' | 'cache' | 'mock' | 'local-mock'

export interface LiveryConfig {
  primaryHex: string
  secondaryHex: string
  accentHex: string
  tailPattern: TailPattern
  wingletHex: string
  aircraftType: AircraftCategory
}

export interface Flight {
  icao24: string
  callsign: string
  lat: number
  lon: number
  altitudeFt: number
  speedKts: number
  headingDeg: number
  verticalRateFpm: number
  onGround: boolean
  origin: string | null
  destination: string | null
  destLat: number | null
  destLon: number | null
  aircraftType: string | null
  airlineIcao: string | null
  airlineName: string | null
  livery: LiveryConfig
}

export interface FlightsResponse {
  source: DataSource
  fetchedAt: string
  flights: Flight[]
}

export interface FlightTelemetry {
  callsign: string
  origin: string
  destination: string
  altitudeFt: number
  speedKts: number
  headingDeg: number
  verticalRateFpm?: number
  etaMin?: number
  pitchDeg?: number
  rollDeg?: number
}
