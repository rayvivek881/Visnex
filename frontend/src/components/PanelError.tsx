interface PanelErrorProps {
  message: string
  onRetry: () => void
}

export default function PanelError({ message, onRetry }: PanelErrorProps) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-app text-tertiary">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path
            d="M8 5v3.5M8 11h.01"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </div>

      <div className="max-w-[260px] text-[12px] leading-relaxed text-secondary">{message}</div>

      <button
        onClick={onRetry}
        className="rounded-lg border border-line px-3 py-1 text-[11.5px] font-medium text-primary transition-colors hover:border-accent/50 hover:text-accentText"
      >
        Retry
      </button>
    </div>
  )
}
