interface PlaybackBarProps {
  frame: number
  total: number
  playing: boolean
  note?: string
  onToggle: () => void
  onScrub: (frame: number) => void
}

export default function PlaybackBar({
  frame,
  total,
  playing,
  note,
  onToggle,
  onScrub,
}: PlaybackBarProps) {
  if (total <= 1) return null

  return (
    <div className="flex w-full flex-col items-center gap-1.5 px-6">
      {note && <div className="h-4 text-[12px] text-secondary">{note}</div>}
      <div className="flex w-full max-w-[460px] items-center gap-3">
        <button
          onClick={onToggle}
          className="rounded-lg border border-line bg-surface px-2.5 py-1 font-mono text-[10.5px] text-primary transition-colors hover:border-strong"
        >
          {playing ? 'pause' : 'play'}
        </button>
        <input
          type="range"
          min={0}
          max={total - 1}
          value={frame}
          onChange={(event) => onScrub(Number(event.target.value))}
          className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
        />
        <span className="font-mono text-[10px] text-tertiary">
          {frame + 1}/{total}
        </span>
      </div>
    </div>
  )
}
