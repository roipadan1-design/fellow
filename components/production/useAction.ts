'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Runs one database write from a client component: tracks the busy state, shows the
 * error if it fails (never swallowed), and refreshes the server data when it works.
 */
export function useAction() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<{ error: { message: string } | null }>): Promise<boolean> {
    setBusy(true)
    setError(null)
    const result = await action()
    setBusy(false)
    if (result.error) {
      setError(result.error.message)
      return false
    }
    router.refresh()
    return true
  }

  return { busy, error, setError, run }
}
