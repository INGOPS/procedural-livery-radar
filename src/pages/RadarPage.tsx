import { useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import RadarMap from '../components/RadarMap'
import FlightModal from '../components/FlightModal'
import { useFlights } from '../lib/flights'
import { useAirspaceLive } from '../lib/realtime'
import type { Flight } from '../lib/types'

const SOURCE_LABEL: Record<string, { text: string; cls: string }> = {
  opensky: { text: 'EN VIVO · OpenSky', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' },
  cache: { text: 'EN VIVO · caché', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' },
  mock: { text: 'SIMULADO · respaldo', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/50' },
  'local-mock': { text: 'SIMULADO · local', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/50' },
}

export default function RadarPage() {
  const { flights, source, lastFetch } = useFlights()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [turbulence, setTurbulence] = useState(false)
  const [turbCount, setTurbCount] = useState(0)
  const timer = useRef<number | undefined>(undefined)

  const onTurbulence = useCallback(() => {
    setTurbCount((c) => c + 1)
    setTurbulence(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setTurbulence(false), 4000)
  }, [])
  const { status } = useAirspaceLive(onTurbulence)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // precarga en segundo plano del visor 3D y los modelos, para que el primer clic sea inmediato
  useEffect(() => {
    const id = window.setTimeout(() => {
      import('../components/three/AircraftViewer').catch(() => {})
      for (const m of ['A320', 'B737', 'B787', 'A350', 'A380']) fetch(`/models/amvlab/${m}.glb`).catch(() => {})
    }, 1500)
    return () => window.clearTimeout(id)
  }, [])

  const selected: Flight | null = flights.find((f) => f.icao24 === selectedId) ?? null
  const closeModal = useCallback(() => setSelectedId(null), [])
  const liveUrl = `${window.location.origin}/live`
  const badge = SOURCE_LABEL[source] ?? SOURCE_LABEL.mock

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      <div className={`relative h-full flex-1 ${turbulence ? 'turbulence' : ''}`}>
        <RadarMap flights={flights} selectedId={selectedId} onSelect={(f) => setSelectedId(f.icao24)} />
      </div>

      <div className="pointer-events-none absolute left-4 top-4 z-[1000] max-w-[calc(100%-2rem)]">
        <div className="pointer-events-auto rounded-lg border border-sky-900/70 bg-slate-950/85 px-4 py-3 shadow-xl backdrop-blur">
          <h1 className="font-mono text-lg font-black tracking-widest text-sky-300">PROCEDURAL LIVERY RADAR</h1>
          <p className="text-xs text-slate-400">Espacio aéreo de Santiago (SCEL) · toca un avión</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded border px-2 py-0.5 font-semibold ${badge.cls}`}>{badge.text}</span>
            <span className="text-slate-300">{flights.length} vuelos</span>
            {lastFetch && <span className="text-slate-500">act. {lastFetch.toLocaleTimeString('es-CL')}</span>}
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 left-4 z-[1000] hidden flex-col items-center gap-1 rounded-lg border border-sky-900/70 bg-slate-950/85 p-3 text-center backdrop-blur sm:flex">
        <div className="rounded bg-white p-1.5">
          <QRCodeSVG value={liveUrl} size={112} />
        </div>
        <div className="text-xs font-semibold text-sky-300">Escanea y provoca turbulencia</div>
        <div className="text-[10px] text-slate-500">
          {status === 'connected' ? `Realtime conectado · ${turbCount} sacudidas` : status === 'local' ? 'Realtime local (sin Supabase)' : `Realtime: ${status}`}
        </div>
      </div>

      {turbulence && (
        <div className="pointer-events-none absolute left-1/2 top-6 z-[1100] -translate-x-1/2 rounded-full border border-amber-400 bg-amber-500/90 px-6 py-2 font-black tracking-widest text-slate-950 shadow-2xl">
          ⚠ TURBULENCIA ENVIADA DESDE EL PÚBLICO
        </div>
      )}

      {selected && <FlightModal key={selected.icao24} flight={selected} turbulence={turbulence} onClose={closeModal} />}
    </div>
  )
}
