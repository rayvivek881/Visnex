import { Suspense, useCallback, useRef, useState } from 'react'
import { resolveScreen } from '@/registry/screenRegistry'
import { exportPanelImage } from '@/render/exportImage'
import { useTheme } from '@/theme/ThemeProvider'
import { Panel } from '@/types/api'
import { DownloadIcon, ExpandIcon } from './Icons'
import PanelModal from './PanelModal'

interface PanelFrameProps {
  panel: Panel
  onVariantChange: (panelKey: string, variant: string) => void
}

export default function PanelFrame({ panel, onVariantChange }: PanelFrameProps) {
  const Screen = resolveScreen(panel.screen_type)
  const [expanded, setExpanded] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const { palette } = useTheme()

  const save = useCallback(async () => {
    const element = bodyRef.current
    if (!element) return

    try {
      await exportPanelImage(element, panel.title, palette.surface)
      setSaveError(null)
    } catch (caught) {
      setSaveError((caught as Error).message)
      window.setTimeout(() => setSaveError(null), 3200)
    }
  }, [panel.title, palette.surface])

  return (
    <>
      <div
        onDoubleClick={() => setExpanded(true)}
        className="group relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-panel transition-shadow hover:shadow-raised"
      >
        <div className="flex items-start justify-between gap-3 px-3.5 pb-2 pt-2.5">
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-semibold tracking-tight text-primary">
              {panel.title}
            </div>
            {panel.subtitle && (
              <div className="truncate font-mono text-[10.5px] text-tertiary">
                {panel.subtitle}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={save}
              aria-label="Save as image"
              title="Save as PNG"
              className="flex h-5 w-5 items-center justify-center rounded text-tertiary opacity-0 transition-all hover:bg-hover hover:text-primary group-hover:opacity-100"
            >
              <DownloadIcon />
            </button>
            <button
              onClick={() => setExpanded(true)}
              aria-label="Open full view"
              title="Full view"
              className="flex h-5 w-5 items-center justify-center rounded text-tertiary opacity-0 transition-all hover:bg-hover hover:text-primary group-hover:opacity-100"
            >
              <ExpandIcon />
            </button>
            <span className="ml-0.5 mt-0.5 flex h-4 w-4 items-center justify-center rounded border border-line font-mono text-[9px] text-tertiary">
              {panel.panel_key}
            </span>
          </div>
        </div>

        {panel.variants.length > 1 && (
          <div className="flex gap-1 px-3 pb-2">
            {panel.variants.map((variant) => (
              <button
                key={variant}
                onClick={() => onVariantChange(panel.panel_key, variant)}
                className={
                  variant === panel.active_variant
                    ? 'rounded-full bg-accentSoft px-2.5 py-0.5 text-[10.5px] font-medium text-accentText'
                    : 'rounded-full px-2.5 py-0.5 text-[10.5px] text-tertiary transition-colors hover:bg-hover hover:text-primary'
                }
              >
                {variant.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}

        <div
          ref={bodyRef}
          onDoubleClick={() => setExpanded(true)}
          className="min-h-0 flex-1 border-t border-hairline"
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
                loading
              </div>
            }
          >
            <Screen panel={panel} />
          </Suspense>
        </div>

        {saveError && (
          <div className="pointer-events-none absolute bottom-2 right-2 rounded-lg border border-line bg-surface px-2.5 py-1 text-[10.5px] text-secondary shadow-panel">
            {saveError}
          </div>
        )}
      </div>

      {expanded && (
        <PanelModal
          panel={panel}
          onClose={() => setExpanded(false)}
          onVariantChange={onVariantChange}
        />
      )}
    </>
  )
}
