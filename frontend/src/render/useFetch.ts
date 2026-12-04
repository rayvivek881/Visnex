import { useCallback, useEffect, useState } from 'react'
import { post } from '@/api/client'

export function useFetch<T>(path: string, body: unknown, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  useEffect(() => {
    let active = true
    setLoading(true)

    post<T>(path, body)
      .then((response) => {
        if (!active) return
        setData(response)
        setError(null)
      })
      .catch((caught) => {
        if (active) setError((caught as Error).message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [...deps, attempt])

  return { data, error, loading, retry }
}
