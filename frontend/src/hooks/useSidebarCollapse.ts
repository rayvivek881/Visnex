import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'visnex.sidebar.collapsed'

export function useSidebarCollapse() {
  const [collapsed, setCollapsed] = useState(
    () => window.localStorage.getItem(STORAGE_KEY) === 'true',
  )

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      window.localStorage.setItem(STORAGE_KEY, String(!current))
      return !current
    })
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault()
        toggle()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggle])

  return { collapsed, toggle }
}
