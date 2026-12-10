import { useState } from 'react'
import { useAirspaceLive } from '../lib/realtime'

const COOLDOWN_MS = 5000

export default function LivePage() {
  const { status, sendTurbulence } = useAirspaceLive()
  const [cooldown, setCooldown] = useState(false)
  const [sent, setSent] = useState(0)

  const ready = status === 'connected' || status === 'local'

  const onPress = async () => {
    if (cooldown || !ready) return
    const ok = await sendTurbulence()
    if (!ok) return
    navigator.vibrate?.([60, 40, 120])
    setSent((n) => n + 1)
    setCooldown(true)
    window.setTimeout(() => setCooldown(false), COOLDOWN_MS)
  }

  return (
    <main className="flex min-h-full flex-col items-center justify-between gap-6 px-6 py-10 text-center">
      <header>
        <h1 className="font-mono text-xl font-black tracking-widest text-sky-300">AIRSPACE LIVE</h1>
        <p className="mt-1 text-sm text-slate-400">Controla el radar del proyector desde tu teléfono</p>
      </header>

      <button
        onClick={onPress}
        disabled={cooldown || !ready}
        className={`grid aspect-square w-[min(80vw,340px)] place-items-center rounded-full border-4 text-3xl font-black tracking-widest shadow-2xl transition active:scale-95 ${
          cooldown || !ready
            ? 'border-slate-700 bg-slate-800 text-slate-500'
            : 'border-amber-300 bg-amber-500 text-slate-950 shadow-amber-500/40'
        }`}
      >
        {cooldown ? 'ENVIADO ✓' : 'TURBULENCIA'}
      </button>

      <footer className="text-xs text-slate-500">
        {status === 'connected' && <span className="text-emerald-400">● Conectado al canal airspace-live</span>}
        {status === 'connecting' && <span className="text-amber-400">● Conectando…</span>}
        {status === 'error' && <span className="text-red-400">● Error de conexión, recarga la página</span>}
        {status === 'local' && <span className="text-amber-400">● Modo local (sin Supabase)</span>}
        <div className="mt-1">Enviadas: {sent}</div>
      </footer>
    </main>
  )
}
