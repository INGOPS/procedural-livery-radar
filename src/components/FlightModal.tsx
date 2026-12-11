import { Suspense, lazy, useEffect, useState } from 'react'
import { etaMinutes } from '../lib/geo'
import { specFor } from '../three/specs'
import type { Flight, ViewMode } from '../lib/types'
import { computeSun, type TimeMode } from '../three/sunMode'

const AircraftViewer = lazy(() => import('./three/AircraftViewer'))

const PHASE_LABEL = { day: 'Día', twilight: 'Atardecer', night: 'Noche' } as const

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border border-sky-900/60 bg-slate-950/70 px-3 py-1.5">
      <div className="text-[10px] uppercase tracking-widest text-sky-400/80">{label}</div>
      <div className="truncate font-mono text-base font-bold text-slate-50 md:text-lg">{value}</div>
    </div>
  )
}

export default function FlightModal({ flight, turbulence, onClose }: { flight: Flight; turbulence: boolean; onClose: () => void }) {
  const [viewMode, setViewMode] = useState<ViewMode>('exterior')
  const [timeMode, setTimeMode] = useState<TimeMode>('auto')
  const eta = etaMinutes(flight)
  const spec = specFor(flight.aircraftType)
  const sun = computeSun(flight, timeMode)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="absolute inset-0 z-[1200] flex items-center justify-center bg-slate-950/55 p-2 backdrop-blur-sm md:p-6" onClick={onClose}>
      <div
        className="relative flex h-full max-h-[860px] w-full max-w-[1280px] flex-col overflow-hidden rounded-2xl border border-sky-800/70 bg-slate-950 shadow-[0_0_60px_rgba(56,189,248,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-900/60 px-4 py-3">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-2xl font-black tracking-wider text-sky-200">{flight.callsign}</span>
            <span className="text-sm text-slate-300">
              {flight.airlineName ?? flight.airlineIcao ?? 'Aerolínea desconocida'} · {spec.label}
              {flight.aircraftType && flight.aircraftType !== spec.key ? ` (${flight.aircraftType})` : ''}
            </span>
            <span className="font-mono text-sm text-fuchsia-300">
              {flight.origin ?? '---'} → {flight.destination ?? '---'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-full border border-sky-800 bg-slate-900 p-0.5 text-xs">
              {(['auto', 'day', 'night'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setTimeMode(m)}
                  className={`rounded-full px-3 py-1 font-semibold transition ${timeMode === m ? 'bg-amber-400 text-slate-950' : 'text-amber-200 hover:bg-slate-800'}`}
                >
                  {m === 'auto' ? `Hora real · ${PHASE_LABEL[computeSun(flight, 'auto').phase]}` : m === 'day' ? 'Día' : 'Noche'}
                </button>
              ))}
            </div>
            <button onClick={onClose} className="rounded-full px-3 py-1 text-lg text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Cerrar">
              ✕
            </button>
          </div>
        </header>

        <div className="relative min-h-0 flex-1">
          <Suspense fallback={<div className="grid h-full place-items-center text-sky-400">Generando avión 3D…</div>}>
            <AircraftViewer flight={flight} viewMode={viewMode} timeMode={timeMode} turbulence={turbulence} />
          </Suspense>
          <div className="pointer-events-none absolute left-3 top-3 rounded bg-slate-950/60 px-2 py-1 text-[11px] text-slate-300">
            {viewMode === 'exterior' ? 'Arrastra para girar · rueda para acercar' : 'Arrastra para mirar alrededor'} · {PHASE_LABEL[sun.phase]} (sol {Math.round(sun.elev)}°)
          </div>
          <div className="absolute bottom-1 right-2 text-[10px] text-slate-300/80">
            Modelos 3D:{' '}
            <a className="underline" href="https://github.com/amvlab/aircraft-models" target="_blank" rel="noreferrer">
              amvlab
            </a>{' '}
            ·{' '}
            <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>{' '}
            · recoloreados con libreas aproximadas
          </div>
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1 rounded-full border border-sky-700 bg-slate-950/85 p-1 shadow-xl">
            {(['exterior', 'cockpit'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`rounded-full px-5 py-2 text-sm font-bold transition ${viewMode === m ? 'bg-sky-400 text-slate-950' : 'text-sky-200 hover:bg-slate-800'}`}
              >
                {m === 'exterior' ? 'Vista exterior' : 'Entrar a cabina'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-sky-900/60 p-2 md:grid-cols-6">
          <Stat label="Altitud" value={`${Math.round(flight.altitudeFt).toLocaleString('es-CL')} ft`} />
          <Stat label="Velocidad" value={`${Math.round(flight.speedKts)} kt`} />
          <Stat label="Rumbo" value={`${String(Math.round(flight.headingDeg) % 360).padStart(3, '0')}°`} />
          <Stat label="V/S" value={`${flight.verticalRateFpm >= 0 ? '+' : ''}${Math.round(flight.verticalRateFpm)} fpm`} />
          <Stat label="ETA" value={eta != null ? `${eta} min` : '—'} />
          <Stat label="ICAO24" value={flight.icao24.toUpperCase()} />
        </div>
      </div>
    </div>
  )
}
