import { useEffect, useRef, useState } from 'react'
import { advance } from './geo'
import { liveryFor } from './livery'
import { mockFlights } from './mock'
import { supabase } from './supabase'
import type { DataSource, Flight, FlightsResponse } from './types'

const POLL_MS = 15_000
const TICK_MS = 1_000

function isFlight(x: unknown): x is Flight {
  const f = x as Flight
  return !!f && typeof f.icao24 === 'string' && typeof f.lat === 'number' && typeof f.lon === 'number'
}

async function fetchFromEdge(): Promise<FlightsResponse | null> {
  if (!supabase) return null
  const { data, error } = await supabase.functions.invoke('flights-and-livery', { method: 'GET' })
  if (error || !data) return null
  const res = data as FlightsResponse
  if (!Array.isArray(res.flights)) return null
  const flights = res.flights.filter(isFlight).map((f) => (f.livery ? f : { ...f, ...liveryFor(f.callsign, f.aircraftType) }))
  return { ...res, flights }
}

export interface FlightsState {
  flights: Flight[]
  source: DataSource
  lastFetch: Date | null
}

/** Pide vuelos a la Edge Function cada 15 s y los interpola por estima cada 1 s. Sin Supabase usa mock local. */
export function useFlights(): FlightsState {
  const [state, setState] = useState<FlightsState>(() => ({ flights: mockFlights(), source: 'local-mock', lastFetch: null }))
  const lastTick = useRef(performance.now())

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const res = await fetchFromEdge()
        if (!alive || !res) return
        lastTick.current = performance.now()
        setState({ flights: res.flights, source: res.source, lastFetch: new Date() })
      } catch {
        // mantener datos actuales (mock o último fetch)
      }
    }
    load()
    const poll = setInterval(load, POLL_MS)
    const tick = setInterval(() => {
      const now = performance.now()
      const dt = (now - lastTick.current) / 1000
      lastTick.current = now
      setState((s) => ({ ...s, flights: s.flights.map((f) => advance(f, dt)) }))
    }, TICK_MS)
    return () => {
      alive = false
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [])

  return state
}
