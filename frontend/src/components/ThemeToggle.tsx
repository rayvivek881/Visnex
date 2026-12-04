import { useTheme } from '@/theme/ThemeProvider'
import { MonitorIcon, MoonIcon, SunIcon } from './Icons'

export default function ThemeToggle() {
  const { mode, cycle } = useTheme()

  return (
    <button
      onClick={cycle}
      aria-label={`Theme: ${mode}. Click to change`}
      title={`Theme: ${mode}`}
      className="flex h-7 w-7 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary"
    >
      {mode === 'light' && <SunIcon />}
      {mode === 'dark' && <MoonIcon />}
      {mode === 'system' && <MonitorIcon />}
    </button>
  )
}
