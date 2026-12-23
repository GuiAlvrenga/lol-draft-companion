import { useEffect, useState } from 'react'
import type { SystemStatus } from '../../shared/types'

/** Estado do modo administrador do Windows (Ctrl+X dentro do jogo). */
export function useSystemStatus(): SystemStatus | null {
  const [st, setSt] = useState<SystemStatus | null>(null)
  useEffect(() => {
    void window.companion.system.getStatus().then(setSt)
    return window.companion.system.onStatus(setSt)
  }, [])
  return st
}
