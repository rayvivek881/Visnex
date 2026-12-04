import { FormEvent, useState } from 'react'
import Logo from '@/components/Logo'
import { useAuth } from './AuthProvider'

type Mode = 'login' | 'signup'

const MIN_PASSWORD = Number(import.meta.env.VITE_MIN_PASSWORD_LENGTH ?? 8)

export default function AuthScreen() {
  const { login, signup } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const mismatch =
    mode === 'signup' && confirmPassword.length > 0 && confirmPassword !== password
  const tooShort = mode === 'signup' && password.length > 0 && password.length < MIN_PASSWORD

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return

    if (mode === 'signup') {
      if (password.length < MIN_PASSWORD) {
        setError(`Password must be at least ${MIN_PASSWORD} characters`)
        return
      }
      if (password !== confirmPassword) {
        setError('The two passwords do not match')
        return
      }
    }

    setBusy(true)
    setError(null)

    try {
      if (mode === 'login') await login(email, password)
      else await signup(email, password, confirmPassword)
    } catch (caught) {
      setError((caught as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function swap() {
    setMode(mode === 'login' ? 'signup' : 'login')
    setError(null)
    setConfirmPassword('')
  }

  const field =
    'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13.5px] text-primary outline-none transition-colors placeholder:text-tertiary focus:border-strong'

  return (
    <div className="flex h-screen items-center justify-center bg-app px-6">
      <div className="w-full max-w-[340px]">
        <div className="mb-7 flex flex-col items-center gap-3">
          <Logo />
          <div className="text-center">
            <div className="text-[17px] font-semibold tracking-tight text-primary">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </div>
            <div className="mt-0.5 text-[12.5px] text-secondary">
              {mode === 'login'
                ? 'Sign in to pick up your visualizations'
                : 'Email and a password is all it takes'}
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-2.5">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email"
            autoComplete="email"
            required
            className={field}
          />
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            className={field}
          />

          {mode === 'signup' && (
            <>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm password"
                autoComplete="new-password"
                required
                className={
                  mismatch
                    ? field.replace('border-line', 'border-accent')
                    : field
                }
              />
              <div className="h-4 px-1 font-mono text-[10px] text-tertiary">
                {mismatch
                  ? 'the two passwords do not match'
                  : tooShort
                    ? `at least ${MIN_PASSWORD} characters`
                    : ''}
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-accent/30 bg-accentSoft px-3 py-2 text-[12px] text-accentText">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || mismatch}
            className="w-full rounded-xl bg-accent py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-accentHover disabled:opacity-50"
          >
            {busy ? 'Please wait' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="mt-5 text-center text-[12.5px] text-secondary">
          {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
          <button
            onClick={swap}
            className="font-medium text-accentText transition-opacity hover:opacity-80"
          >
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </div>
      </div>
    </div>
  )
}
