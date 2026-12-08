import { useEffect, useState } from 'react'
import { currentBundle, hardRefresh, publishedBundle } from '../lib/appUpdate'
import './UpdateBanner.css'

export function UpdateBanner() {
  const [available, setAvailable] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancel = false

    async function check() {
      const local = currentBundle()
      if (!local) return
      try {
        const remote = await publishedBundle()
        if (!cancel && remote && remote !== local) setAvailable(true)
      } catch {
        /* sin red no hay aviso */
      }
    }

    void check()
    function onVisible() {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancel = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (!available) return null

  return (
    <div className="update-banner" role="status">
      <p>Hay una versión nueva.</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void hardRefresh()
        }}
      >
        {busy ? 'Actualizando…' : 'Actualizar'}
      </button>
    </div>
  )
}
