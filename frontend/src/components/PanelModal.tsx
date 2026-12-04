import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { resolveScreen } from '@/registry/screenRegistry'
import { exportPanelImage } from '@/render/exportImage'
import { useTheme } from '@/theme/ThemeProvider'
import { Panel } from '@/types/api'
import { CloseIcon, DownloadIcon } from './Icons'

interface PanelModalProps {
  panel: Panel
  onClose: () => void
  onVariantChange: (panelKey: string, variant: string) => void
}

export default function PanelModal({ panel, onClose, onVariantChange }: PanelModalProps) {
  const Screen = resolveScreen(panel.screen_type)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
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

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKeyDown)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={panel.title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex animate-rise items-center justify-center bg-black/55 p-5 backdrop-blur-sm"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-raised"
      >
        <div className="flex items-start justify-between gap-3 border-b border-hairline px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold tracking-tight text-primary">
              {panel.title}
            </div>
            {panel.subtitle && (
              <div className="truncate font-mono text-[11px] text-tertiary">
                {panel.subtitle}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {panel.variants.length > 1 && (
              <div className="flex gap-1">
                {panel.variants.map((variant) => (
                  <button
                    key={variant}
                    onClick={() => onVariantChange(panel.panel_key, variant)}
                    className={
                      variant === panel.active_variant
                        ? 'rounded-full bg-accentSoft px-2.5 py-0.5 text-[11px] font-medium text-accentText'
                        : 'rounded-full px-2.5 py-0.5 text-[11px] text-tertiary transition-colors hover:bg-hover hover:text-primary'
                    }
                  >
                    {variant.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            )}
            <span className="font-mono text-[10px] text-tertiary">
              {saveError ?? 'esc to close'}
            </span>
            <button
              onClick={save}
              aria-label="Save as image"
              title="Save as PNG"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary"
            >
              <DownloadIcon size={14} />
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-tertiary transition-colors hover:bg-hover hover:text-primary"
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        <div ref={bodyRef} className="min-h-0 flex-1">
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
      </div>
    </div>,
    document.body,
  )
}
