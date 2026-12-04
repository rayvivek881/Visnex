interface SuggestionsProps {
  onPick: (prompt: string) => void
}

const PROMPTS = [
  'y = 12x^2 + 3',
  'plot sin x and cos x from -2pi to 2pi',
  'show P(85 < X < 120) for N(100, 15)',
  'trie of car, cart, care, cat, do, dog',
]

export default function Suggestions({ onPick }: SuggestionsProps) {
  return (
    <div className="space-y-2 pt-1">
      <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-tertiary">
        try one
      </div>
      <div className="flex flex-col gap-1.5">
        {PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => onPick(prompt)}
            className="rounded-xl border border-hairline bg-surface px-3 py-2 text-left font-mono text-[11.5px] leading-relaxed text-secondary transition-colors hover:border-line hover:text-primary"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  )
}
