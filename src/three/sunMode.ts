import { phaseFor, sunPosition, type DayPhase } from './sun'
import type { Flight } from '../lib/types'

export type TimeMode = 'auto' | 'day' | 'night'

/** Sol real para la posición y hora del vuelo, o forzado a día/noche para la demo. */
export function computeSun(flight: Flight, timeMode: TimeMode): { elev: number; az: number; phase: DayPhase } {
  if (timeMode === 'day') return { elev: 38, az: (flight.headingDeg + 40) % 360, phase: 'day' }
  if (timeMode === 'night') return { elev: -35, az: (flight.headingDeg + 180) % 360, phase: 'night' }
  const s = sunPosition(new Date(), flight.lat, flight.lon)
  return { elev: s.elevationDeg, az: s.azimuthDeg, phase: phaseFor(s.elevationDeg) }
}
