import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  get,
  getRefreshToken,
  onSessionExpired,
  post,
  setTokens,
} from '@/api/client'
import { AuthResponse, UserProfile } from '@/types/api'

interface AuthValue {
  user: UserProfile | null
  ready: boolean
  signup: (email: string, password: string, confirmPassword: string) => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onSessionExpired(() => setUser(null))
  }, [])

  useEffect(() => {
    let active = true

    get<UserProfile>('/auth/me')
      .then((profile) => {
        if (active) setUser(profile)
      })
      .catch(() => {
        setTokens(null, null)
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setReady(true)
      })

    return () => {
      active = false
    }
  }, [])

  const apply = useCallback((response: AuthResponse) => {
    setTokens(response.token, response.refresh_token)
    setUser(response.user)
  }, [])

  const signup = useCallback(
    async (email: string, password: string, confirmPassword: string) => {
      apply(
        await post<AuthResponse>('/auth/signup', {
          email,
          password,
          confirm_password: confirmPassword,
        }),
      )
    },
    [apply],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      apply(await post<AuthResponse>('/auth/login', { email, password }))
    },
    [apply],
  )

  const logout = useCallback(async () => {
    const refresh = getRefreshToken()

    if (refresh) {
      try {
        await post('/auth/logout', { refresh_token: refresh })
      } catch {
        setTokens(null, null)
      }
    }

    setTokens(null, null)
    setUser(null)
    window.localStorage.removeItem('visnex.composer.draft')
  }, [])

  const value = useMemo(
    () => ({ user, ready, signup, login, logout }),
    [user, ready, signup, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
