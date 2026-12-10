import { useMemo } from 'react'
import L from 'leaflet'
import { Circle, MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet'
import { AIRPORTS, SCL } from '../lib/geo'
import type { Flight } from '../lib/types'

const PLANE_PATH =
  'M12 1.5c.9 0 1.5 1.1 1.5 2.6v5.2l8 4.6v2.2l-8-2.3v4.6l2.4 1.8v1.8L12 21l-3.9 1.0v-1.8l2.4-1.8v-4.6l-8 2.3v-2.2l8-4.6V4.1c0-1.5.6-2.6 1.5-2.6z'

function planeIcon(f: Flight, selected: boolean): L.DivIcon {
  const fill = selected ? '#facc15' : f.livery.secondaryHex
  const stroke = selected ? '#fef9c3' : '#7dd3fc'
  const size = selected ? 34 : 24
  const label = `${f.callsign}${f.altitudeFt ? ` · FL${String(Math.round(f.altitudeFt / 100)).padStart(3, '0')}` : ''}`
  return L.divIcon({
    className: `plane-icon${selected ? ' selected' : ''}`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="transform: rotate(${Math.round(f.headingDeg)}deg)"><path d="${PLANE_PATH}" fill="${fill}" stroke="${stroke}" stroke-width="0.9"/></svg><span class="plane-label">${label}</span>`,
  })
}

function FlightMarker({ flight, selected, onSelect }: { flight: Flight; selected: boolean; onSelect: (f: Flight) => void }) {
  const fl = Math.round(flight.altitudeFt / 1000)
  const hdg = Math.round(flight.headingDeg / 3)
  // el icono solo se reconstruye cuando cambia algo visible (rumbo, FL o selección)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const icon = useMemo(() => planeIcon(flight, selected), [flight.callsign, selected, fl, hdg, flight.livery.secondaryHex])
  return <Marker position={[flight.lat, flight.lon]} icon={icon} eventHandlers={{ click: () => onSelect(flight) }} />
}

export default function RadarMap({
  flights,
  selectedId,
  onSelect,
}: {
  flights: Flight[]
  selectedId: string | null
  onSelect: (f: Flight) => void
}) {
  const selected = flights.find((f) => f.icao24 === selectedId) ?? null
  const dest = selected
    ? selected.destLat != null && selected.destLon != null
      ? { lat: selected.destLat, lon: selected.destLon }
      : selected.destination
        ? AIRPORTS[selected.destination]
        : undefined
    : undefined

  return (
    <MapContainer center={[SCL.lat, SCL.lon]} zoom={8} zoomControl={false} className="h-full w-full" preferCanvas>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
        subdomains="abcd"
        maxZoom={19}
      />
      {[25, 50, 100].map((nm) => (
        <Circle key={nm} center={[SCL.lat, SCL.lon]} radius={nm * 1852} pathOptions={{ color: '#0ea5e9', weight: 1, opacity: 0.25, fill: false, dashArray: '4 6' }} />
      ))}
      {selected && dest && (
        <Polyline positions={[[selected.lat, selected.lon], [dest.lat, dest.lon]]} pathOptions={{ color: '#e879f9', weight: 2, dashArray: '6 6', opacity: 0.8 }} />
      )}
      {flights.map((f) => (
        <FlightMarker key={f.icao24} flight={f} selected={f.icao24 === selectedId} onSelect={onSelect} />
      ))}
    </MapContainer>
  )
}
