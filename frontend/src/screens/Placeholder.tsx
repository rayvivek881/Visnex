import { ScreenProps } from '@/registry/screenRegistry'
import { SCREEN_META } from '@/registry/screenMeta'

export default function Placeholder({ panel }: ScreenProps) {
  const meta = SCREEN_META[panel.screen_type]

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 px-6 text-center">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-app">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-tertiary">
          <rect x="2" y="2" width="12" height="12" rx="3" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2.5 2" />
        </svg>
      </div>
      <div className="text-[12.5px] font-medium text-primary">{meta?.title ?? 'Unknown screen'}</div>
      <div className="font-mono text-[10px] text-tertiary">{panel.screen_type}</div>
      <div className="text-[11px] text-tertiary">Renderer not built yet</div>
    </div>
  )
}
