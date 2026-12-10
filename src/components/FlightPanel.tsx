import { Suspense, lazy, useMemo, useState } from 'react'
import { etaMinutes } from '../lib/geo'
import type { Flight, FlightTelemetry, ViewMode } from '../lib/types'

const ProceduralAircraftScene = lazy(() => import('./ProceduralAircraftScene'))

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-sky-900/60 bg-slate-950/70 px-3 py-2">
      <div className="text-[10px] uppercase tracking-widest text-sky-400/80">{label}</div>
      <div className="font-mono text-lg font-bold text-slate-50">{value}</div>
    </div>
  )
}

export default function FlightPanel({ flight, turbulence, onClose }: { flight: Flight; turbulence: boolean; onClose: () => void }) {
  const [viewMode, setViewMode] = useState<ViewMode>('exterior')
  const eta = etaMinutes(flight)

  // la telemetría del canvas de cabina se redibuja solo cuando cambian valores redondeados
  const altR = Math.round(flight.altitudeFt / 50) * 50
  const spdR = Math.round(flight.speedKts)
  const hdgR = Math.round(flight.headingDeg)
  const telemetry: FlightTelemetry = useMemo(
    () => ({
      callsign: flight.callsign,
      origin: flight.origin ?? '---',
      destination: flight.destination ?? '---',
      altitudeFt: altR,
      speedKts: spdR,
      headingDeg: hdgR,
      verticalRateFpm: Math.round(flight.verticalRateFpm),
      etaMin: eta,
    }),
    [flight.callsign, flight.origin, flight.destination, altR, spdR, hdgR, flight.verticalRateFpm, eta],
  )

  return (
    <aside className="pointer-events-auto flex h-full w-full flex-col overflow-hidden border-l border-sky-900/60 bg-slate-950/90 backdrop-blur md:w-[460px]">
      <header className="flex items-start justify-between gap-2 border-b border-sky-900/60 px-4 py-3">
        <div>
          <div className="font-mono text-2xl font-black tracking-wider" style={{ color: flight.livery.accentHex }}>
            {flight.callsign}
          </div>
          <div className="text-sm text-slate-300">
            {flight.airlineName ?? flight.airlineIcao ?? 'Aerolínea desconocida'} · {flight.aircraftType ?? 'tipo ?'}
          </div>
          <div className="mt-1 font-mono text-sm text-fuchsia-300">
            {flight.origin ?? '---'} → {flight.destination ?? '---'}
          </div>
        </div>
        <button onClick={onClose} className="rounded px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Cerrar">
          ✕
        </button>
      </header>

      <div className="relative min-h-[260px] flex-1">
        <Suspense fallback={<div className="grid h-full place-items-center text-sky-400">Cargando 3D…</div>}>
          <ProceduralAircraftScene livery={flight.livery} telemetry={telemetry} viewMode={viewMode} turbulence={turbulence} />
        </Suspense>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full border border-sky-800 bg-slate-950/80 p-1">
          {(['exterior', 'cockpit'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${viewMode === m ? 'bg-sky-500 text-slate-950' : 'text-sky-300 hover:bg-slate-800'}`}
            >
              {m === 'exterior' ? 'Exterior' : 'Entrar a cabina'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-sky-900/60 p-3">
        <Stat label="Altitud" value={`${Math.round(flight.altitudeFt).toLocaleString('es-CL')} ft`} />
        <Stat label="Velocidad" value={`${Math.round(flight.speedKts)} kt`} />
        <Stat label="Rumbo" value={`${String(Math.round(flight.headingDeg) % 360).padStart(3, '0')}°`} />
        <Stat label="V/S" value={`${flight.verticalRateFpm >= 0 ? '+' : ''}${Math.round(flight.verticalRateFpm)} fpm`} />
        <Stat label="ETA" value={eta != null ? `${eta} min` : '—'} />
        <Stat label="ICAO24" value={flight.icao24.toUpperCase()} />
      </div>
    </aside>
  )
}
