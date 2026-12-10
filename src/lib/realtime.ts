import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { REALTIME_CHANNEL, supabase } from './supabase'

export interface TurbulenceEvent {
  id: string
  at: number
  from?: string
}

export type LiveStatus = 'connecting' | 'connected' | 'local' | 'error'

/**
 * Canal `airspace-live`: Supabase Realtime Broadcast entre `/` (proyector) y `/live` (teléfonos).
 * Sin Supabase configurado cae a BroadcastChannel del navegador (útil para probar en local).
 */
export function useAirspaceLive(onTurbulence?: (e: TurbulenceEvent) => void) {
  const [status, setStatus] = useState<LiveStatus>(supabase ? 'connecting' : 'local')
  const handlerRef = useRef(onTurbulence)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const localRef = useRef<BroadcastChannel | null>(null)

  useEffect(() => {
    handlerRef.current = onTurbulence
  }, [onTurbulence])

  useEffect(() => {
    if (supabase) {
      const ch = supabase
        .channel(REALTIME_CHANNEL, { config: { broadcast: { self: false, ack: false } } })
        .on('broadcast', { event: 'turbulence' }, ({ payload }) => handlerRef.current?.(payload as TurbulenceEvent))
        .subscribe((s) => {
          if (s === 'SUBSCRIBED') setStatus('connected')
          else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') setStatus('error')
        })
      channelRef.current = ch
      return () => {
        channelRef.current = null
        supabase?.removeChannel(ch)
      }
    }
    const bc = new BroadcastChannel(REALTIME_CHANNEL)
    bc.onmessage = (m) => {
      const data = m.data as { event?: string; payload?: TurbulenceEvent }
      if (data?.event === 'turbulence' && data.payload) handlerRef.current?.(data.payload)
    }
    localRef.current = bc
    return () => {
      localRef.current = null
      bc.close()
    }
  }, [])

  const sendTurbulence = async (from?: string) => {
    const payload: TurbulenceEvent = { id: crypto.randomUUID(), at: Date.now(), from }
    if (channelRef.current) {
      await channelRef.current.send({ type: 'broadcast', event: 'turbulence', payload })
      return true
    }
    if (localRef.current) {
      localRef.current.postMessage({ event: 'turbulence', payload })
      return true
    }
    return false
  }

  return { status, sendTurbulence }
}
