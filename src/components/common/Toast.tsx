'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'

const EVENT = 'gems:toast'

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: message }))
}

export function ToastHost() {
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null)

  useEffect(() => {
    let timer: number | undefined
    const onToast = (event: Event) => {
      setMessage({ text: (event as CustomEvent<string>).detail, id: Date.now() })
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setMessage(null), 2200)
    }
    window.addEventListener(EVENT, onToast)
    return () => { window.removeEventListener(EVENT, onToast); window.clearTimeout(timer) }
  }, [])

  return (
    <div className="toast-host" aria-live="polite">
      {message ? <div key={message.id} className="toast"><Check aria-hidden="true" />{message.text}</div> : null}
    </div>
  )
}
