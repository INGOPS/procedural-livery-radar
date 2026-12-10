// Edge Function: flights-and-livery
// Vuelos sobre Santiago (OpenSky) + ruta/tipo (adsbdb) + librea (tabla airlines o procedural).
// Si OpenSky falla o no devuelve vuelos, responde con 8 vuelos simulados (source: "mock").
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const BBOX = { lamin: -34.6, lamax: -32.2, lomin: -72.0, lomax: -69.6 }
const CACHE_TTL_MS = 25_000
const MAX_LOOKUPS_PER_CALL = 8
const SCL = { lat: -33.393, lon: -70.7858 }

type TailPattern = 'stripes' | 'gradient' | 'solid'
type AircraftCategory = 'narrowbody' | 'widebody' | 'regional'

interface LiveryConfig {
  primaryHex: string
  secondaryHex: string
  accentHex: string
  tailPattern: TailPattern
  wingletHex: string
  aircraftType: AircraftCategory
}

interface AirlineRow {
  icao: string
  name: string
  primary_hex: string
  secondary_hex: string
  accent_hex: string
  winglet_hex: string
  tail_pattern: TailPattern
}

interface CacheRow {
  icao24: string
  callsign: string
  lat: number | null
  lon: number | null
  altitude_ft: number | null
  speed_kts: number | null
  heading_deg: number | null
  vertical_rate_fpm: number | null
  on_ground: boolean
  origin: string | null
  destination: string | null
  dest_lat: number | null
  dest_lon: number | null
  aircraft_type: string | null
  route_checked: boolean
  type_checked: boolean
  source: string
  fetched_at: string
}

interface Flight {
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

async function fetchJson(url: string, init: RequestInit = {}, timeoutMs = 4000): Promise<unknown | null> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

// ---------- Librea ----------
const WIDEBODY = /^(A30|A31|A33|A34|A35|A38|B74|B76|B77|B78|MD11|IL96)/
const REGIONAL = /^(E1|E2|E17|E19|E75|E90|E95|CRJ|AT4|AT7|ATR|DH8|DHC|SF34|B190|C208|PC12|E13|E14)/

function categoryFor(type: string | null): AircraftCategory {
  const t = (type ?? '').toUpperCase().replace(/\s+/g, '')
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

function proceduralLivery(seed: string, aircraftType: AircraftCategory): LiveryConfig {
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

function withLivery(base: Omit<Flight, 'livery' | 'airlineIcao' | 'airlineName'>, airlines: Map<string, AirlineRow>): Flight {
  const prefix = base.callsign.trim().slice(0, 3).toUpperCase()
  const cat = categoryFor(base.aircraftType)
  const a = airlines.get(prefix)
  if (a) {
    return {
      ...base,
      airlineIcao: a.icao,
      airlineName: a.name,
      livery: { primaryHex: a.primary_hex, secondaryHex: a.secondary_hex, accentHex: a.accent_hex, tailPattern: a.tail_pattern, wingletHex: a.winglet_hex, aircraftType: cat },
    }
  }
  return { ...base, airlineIcao: /^[A-Z]{3}$/.test(prefix) ? prefix : null, airlineName: null, livery: proceduralLivery(prefix, cat) }
}

// ---------- OpenSky ----------
async function openSkyToken(): Promise<string | null> {
  const id = Deno.env.get('OPENSKY_CLIENT_ID')
  const secret = Deno.env.get('OPENSKY_CLIENT_SECRET')
  if (!id || !secret) return null
  const data = (await fetchJson(
    'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    },
    4000,
  )) as { access_token?: string } | null
  return data?.access_token ?? null
}

async function fetchOpenSky(): Promise<Partial<CacheRow>[] | null> {
  const token = await openSkyToken()
  const url = `https://opensky-network.org/api/states/all?lamin=${BBOX.lamin}&lomin=${BBOX.lomin}&lamax=${BBOX.lamax}&lomax=${BBOX.lomax}`
  const data = (await fetchJson(url, token ? { headers: { Authorization: `Bearer ${token}` } } : {}, 6000)) as { states?: unknown[][] | null } | null
  if (!data || !Array.isArray(data.states)) return null
  const now = new Date().toISOString()
  return data.states
    .filter((s) => typeof s[5] === 'number' && typeof s[6] === 'number')
    .map((s) => ({
      icao24: String(s[0]),
      callsign: String(s[1] ?? '').trim(),
      lon: s[5] as number,
      lat: s[6] as number,
      altitude_ft: Math.round(((s[13] as number | null) ?? (s[7] as number | null) ?? 0) * 3.28084),
      on_ground: Boolean(s[8]),
      speed_kts: Math.round(((s[9] as number | null) ?? 0) * 1.94384),
      heading_deg: (s[10] as number | null) ?? 0,
      vertical_rate_fpm: Math.round(((s[11] as number | null) ?? 0) * 196.85),
      source: 'opensky',
      fetched_at: now,
    }))
}

// ---------- adsbdb ----------
interface AdsbdbAirport { iata_code?: string; icao_code?: string; latitude?: number; longitude?: number }

async function lookupRoute(callsign: string) {
  const data = (await fetchJson(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`, {}, 3000)) as
    | { response?: { flightroute?: { origin?: AdsbdbAirport; destination?: AdsbdbAirport } } }
    | null
  const r = data?.response && typeof data.response === 'object' ? data.response.flightroute : undefined
  if (!r) return null
  return {
    origin: r.origin?.iata_code ?? r.origin?.icao_code ?? null,
    destination: r.destination?.iata_code ?? r.destination?.icao_code ?? null,
    dest_lat: r.destination?.latitude ?? null,
    dest_lon: r.destination?.longitude ?? null,
  }
}

async function lookupType(icao24: string): Promise<string | null> {
  const data = (await fetchJson(`https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(icao24)}`, {}, 3000)) as
    | { response?: { aircraft?: { icao_type?: string; type?: string } } }
    | null
  const a = data?.response && typeof data.response === 'object' ? data.response.aircraft : undefined
  return a?.icao_type ?? a?.type ?? null
}

// ---------- Mock ----------
const AIRPORTS: Record<string, { lat: number; lon: number }> = {
  SCL: SCL,
  CCP: { lat: -36.7727, lon: -73.0631 },
  PMC: { lat: -41.4389, lon: -73.094 },
  ANF: { lat: -23.4445, lon: -70.4451 },
  IQQ: { lat: -20.5352, lon: -70.1813 },
  PUQ: { lat: -53.0026, lon: -70.8546 },
  LIM: { lat: -12.0219, lon: -77.1143 },
  AEP: { lat: -34.5592, lon: -58.4156 },
  DFW: { lat: 32.8998, lon: -97.0403 },
}

function bearingDeg(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180
  const y = Math.sin((bLon - aLon) * r) * Math.cos(bLat * r)
  const x = Math.cos(aLat * r) * Math.sin(bLat * r) - Math.sin(aLat * r) * Math.cos(bLat * r) * Math.cos((bLon - aLon) * r)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

const MOCK_SPECS: [string, string, string, string, string, number, number, number, number][] = [
  // icao24, callsign, from, to, type, nmFromScl, altFt, kts, fpm
  ['e80451', 'LAN540', 'SCL', 'CCP', 'A320', 38, 18500, 395, 1800],
  ['e80a12', 'SKU203', 'SCL', 'ANF', 'A20N', 55, 27000, 430, 1200],
  ['e8c1f3', 'JAT118', 'SCL', 'PMC', 'A320', 22, 11000, 310, 2400],
  ['e80772', 'LAN2604', 'LIM', 'SCL', 'B788', 70, 21000, 410, -1600],
  ['e06a11', 'ARG1281', 'SCL', 'AEP', 'B738', 44, 24500, 420, 1500],
  ['e80b90', 'LAN283', 'SCL', 'PUQ', 'A321', 60, 33000, 455, 300],
  ['e80c07', 'SKU106', 'IQQ', 'SCL', 'A20N', 32, 9500, 280, -1400],
  ['a1b2c3', 'AAL940', 'DFW', 'SCL', 'B772', 85, 29000, 445, -1200],
]

function mockFlights(airlines: Map<string, AirlineRow>): Flight[] {
  // la posición avanza con el reloj para que el mock "se mueva" entre llamadas
  const phase = ((Date.now() / 1000) % 600) / 600
  return MOCK_SPECS.map(([icao24, callsign, from, to, type, nm0, alt, kts, fpm]) => {
    const departing = from === 'SCL'
    const other = AIRPORTS[departing ? to : from]
    const outbound = bearingDeg(SCL.lat, SCL.lon, other.lat, other.lon)
    const travelled = (kts * phase * 600) / 3600
    const nm = departing ? nm0 + (travelled % 60) : Math.max(5, nm0 - (travelled % (nm0 - 5)))
    const h = (outbound * Math.PI) / 180
    const lat = SCL.lat + (nm * Math.cos(h)) / 60
    const lon = SCL.lon + (nm * Math.sin(h)) / (60 * Math.cos((SCL.lat * Math.PI) / 180))
    const dest = AIRPORTS[to]
    return withLivery(
      {
        icao24,
        callsign,
        lat,
        lon,
        altitudeFt: alt,
        speedKts: kts,
        headingDeg: departing ? outbound : (outbound + 180) % 360,
        verticalRateFpm: fpm,
        onGround: false,
        origin: from,
        destination: to,
        destLat: dest.lat,
        destLon: dest.lon,
        aircraftType: type,
      },
      airlines,
    )
  })
}

function rowToFlight(r: CacheRow, airlines: Map<string, AirlineRow>): Flight {
  return withLivery(
    {
      icao24: r.icao24,
      callsign: r.callsign || r.icao24.toUpperCase(),
      lat: r.lat ?? 0,
      lon: r.lon ?? 0,
      altitudeFt: r.altitude_ft ?? 0,
      speedKts: r.speed_kts ?? 0,
      headingDeg: r.heading_deg ?? 0,
      verticalRateFpm: r.vertical_rate_fpm ?? 0,
      onGround: r.on_ground,
      origin: r.origin,
      destination: r.destination,
      destLat: r.dest_lat,
      destLon: r.dest_lon,
      aircraftType: r.aircraft_type,
    },
    airlines,
  )
}

// ---------- Handler ----------
let airlinesCache: { at: number; map: Map<string, AirlineRow> } | null = null

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })

  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const db = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null
  const forceMock = new URL(req.url).searchParams.get('mock') === '1'

  // Aerolíneas (caché en memoria 5 min)
  let airlines = new Map<string, AirlineRow>()
  if (airlinesCache && Date.now() - airlinesCache.at < 300_000) {
    airlines = airlinesCache.map
  } else if (db) {
    const { data } = await db.from('airlines').select('icao,name,primary_hex,secondary_hex,accent_hex,winglet_hex,tail_pattern')
    for (const a of (data ?? []) as AirlineRow[]) airlines.set(a.icao, a)
    airlinesCache = { at: Date.now(), map: airlines }
  }

  if (forceMock || !db) {
    return json({ source: 'mock', fetchedAt: new Date().toISOString(), flights: mockFlights(airlines) })
  }

  try {
    // 1) Caché fresca (< 25 s): no gastar cuota de OpenSky
    const freshSince = new Date(Date.now() - CACHE_TTL_MS).toISOString()
    const { data: fresh } = await db.from('flights_cache').select('*').eq('source', 'opensky').gte('fetched_at', freshSince)
    if (fresh && fresh.length > 0) {
      return json({ source: 'cache', fetchedAt: new Date().toISOString(), flights: (fresh as CacheRow[]).map((r) => rowToFlight(r, airlines)) })
    }

    // 2) OpenSky en vivo
    const live = await fetchOpenSky()
    const airborne = (live ?? []).filter((s) => !s.on_ground)
    if (airborne.length === 0) {
      return json({ source: 'mock', fetchedAt: new Date().toISOString(), flights: mockFlights(airlines) })
    }

    // 3) Enriquecer con lo ya conocido + lookups nuevos a adsbdb (limitados)
    const ids = airborne.map((s) => s.icao24!)
    const { data: known } = await db.from('flights_cache').select('*').in('icao24', ids)
    const knownMap = new Map(((known ?? []) as CacheRow[]).map((r) => [r.icao24, r]))

    let budget = MAX_LOOKUPS_PER_CALL
    const rows: CacheRow[] = await Promise.all(
      airborne.map(async (s) => {
        const prev = knownMap.get(s.icao24!)
        const sameCallsign = prev && prev.callsign === s.callsign
        const row: CacheRow = {
          icao24: s.icao24!,
          callsign: s.callsign ?? '',
          lat: s.lat ?? null,
          lon: s.lon ?? null,
          altitude_ft: s.altitude_ft ?? null,
          speed_kts: s.speed_kts ?? null,
          heading_deg: s.heading_deg ?? null,
          vertical_rate_fpm: s.vertical_rate_fpm ?? null,
          on_ground: false,
          origin: sameCallsign ? prev!.origin : null,
          destination: sameCallsign ? prev!.destination : null,
          dest_lat: sameCallsign ? prev!.dest_lat : null,
          dest_lon: sameCallsign ? prev!.dest_lon : null,
          aircraft_type: prev?.aircraft_type ?? null,
          route_checked: sameCallsign ? prev!.route_checked : false,
          type_checked: prev?.type_checked ?? false,
          source: 'opensky',
          fetched_at: s.fetched_at!,
        }
        const lookups: Promise<void>[] = []
        if (!row.route_checked && row.callsign && budget > 0) {
          budget--
          lookups.push(
            lookupRoute(row.callsign).then((r) => {
              row.route_checked = true
              if (r) Object.assign(row, r)
            }),
          )
        }
        if (!row.type_checked && budget > 0) {
          budget--
          lookups.push(
            lookupType(row.icao24).then((t) => {
              row.type_checked = true
              row.aircraft_type = t
            }),
          )
        }
        await Promise.all(lookups)
        return row
      }),
    )

    await db.from('flights_cache').upsert(rows, { onConflict: 'icao24' })
    return json({ source: 'opensky', fetchedAt: new Date().toISOString(), flights: rows.map((r) => rowToFlight(r, airlines)) })
  } catch (e) {
    console.error('flights-and-livery error', e)
    return json({ source: 'mock', fetchedAt: new Date().toISOString(), flights: mockFlights(airlines) })
  }
})
