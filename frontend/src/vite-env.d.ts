/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  readonly VITE_API_PREFIX: string
  readonly VITE_DEFAULT_USER_UUID: string
  readonly VITE_MAX_PANELS: string
  readonly VITE_FRAME_PLAYBACK_FPS: string
  readonly VITE_SAMPLE_POINTS: string
  readonly VITE_SIDEBAR_DEFAULT_WIDTH: string
  readonly VITE_SIDEBAR_MIN_WIDTH: string
  readonly VITE_SIDEBAR_MAX_WIDTH: string
  readonly VITE_MIN_CANVAS_WIDTH: string
  readonly VITE_THINKING_NOTICE_SECONDS: string
  readonly VITE_DEFAULT_THEME: string
  readonly VITE_MIN_PASSWORD_LENGTH: string
  readonly VITE_SPEECH_LANGUAGE: string
  readonly VITE_BOUND_GRAB_RADIUS: string
  readonly VITE_SURFACE_RESOLUTION: string
  readonly VITE_EXPORT_SCALE: string
  readonly VITE_PLOT_REVEAL_MS: string
  readonly VITE_SURFACE_ZOOM_STEP: string
  readonly VITE_SURFACE_REFETCH_DELAY_MS: string
  readonly VITE_TURN_TIMEOUT_SECONDS: string
  readonly VITE_FETCH_MAX_RETRIES: string
  readonly VITE_FETCH_RETRY_DELAY_MS: string
  readonly VITE_ZOOM_STEP: string
  readonly VITE_KEY_ZOOM_STEP: string
  readonly VITE_PAN_STEP: string
  readonly VITE_MIN_VIEWPORT_SPAN: string
  readonly VITE_MAX_VIEWPORT_SPAN: string
  readonly VITE_VIEWPORT_FETCH_PADDING: string
  readonly VITE_VIEWPORT_REFETCH_RATIO: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
