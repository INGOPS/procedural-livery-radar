/** Posición aproximada del sol (precisión ~0.5°), suficiente para decidir día, ocaso o noche. */
export function sunPosition(date: Date, latDeg: number, lonDeg: number): { elevationDeg: number; azimuthDeg: number } {
  const rad = Math.PI / 180
  const d = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000
  const g = (357.529 + 0.98560028 * d) * rad
  const q = 280.459 + 0.98564736 * d
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = (23.439 - 0.00000036 * d) * rad
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))
  const dec = Math.asin(Math.sin(e) * Math.sin(L))
  const gmstH = (18.697374558 + 24.06570982441908 * d) % 24
  const lst = (gmstH * 15 + lonDeg) * rad
  const H = lst - ra
  const lat = latDeg * rad
  const elev = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H))
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H))
  return { elevationDeg: elev / rad, azimuthDeg: ((az / rad) + 360) % 360 }
}

export type DayPhase = 'day' | 'twilight' | 'night'

export function phaseFor(elevationDeg: number): DayPhase {
  if (elevationDeg > 4) return 'day'
  if (elevationDeg > -8) return 'twilight'
  return 'night'
}
