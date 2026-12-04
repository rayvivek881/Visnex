import { Container, getContainer } from '@cloudflare/containers'

interface Env {
  BACKEND: DurableObjectNamespace<VisnexBackend>
  DATABASE_URL?: string
  GEMINI_API_KEY?: string
  GROQ_API_KEY?: string
  AUTH_SECRET_KEY?: string
  CORS_ORIGINS?: string
}

const SETTINGS = {
  PORT: '8000',
  APP_ENV: 'production',
  DEBUG: 'false',
  API_PREFIX: '/api/v1',
  PGSQL_SSLMODE: 'require',
  PGSQL_POOL_SIZE: '5',
  PGSQL_MAX_OVERFLOW: '10',
  GEMINI_MODELS:
    'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.5-flash,gemini-3.6-flash,gemini-flash-latest',
  GEMINI_TIMEOUT_SECONDS: '30',
  GEMINI_MAX_RETRIES: '2',
  GEMINI_TOTAL_DEADLINE_SECONDS: '75',
  LLM_PROVIDERS: 'gemini',
  CHAT_CONTEXT_MESSAGE_LIMIT: '15',
  CHAT_CONTEXT_CHAR_LIMIT: '100000',
  CHAT_MAX_PANELS: '5',
  AUTH_ACCESS_TTL_MINUTES: '30',
  AUTH_REFRESH_TTL_DAYS: '30',
  AUTH_PBKDF2_ITERATIONS: '240000',
  AUTH_MIN_PASSWORD_LENGTH: '8',
  EXPRESSION_TIMEOUT_SECONDS: '2',
  MAX_SAMPLE_POINTS: '8000',
  MAX_GRID_POINTS: '200',
  MAX_RASTER_POINTS: '560',
  MAX_FRACTAL_ITERATIONS: '600',
  MAX_SERIES_LENGTH: '2000',
  MAX_DATASET_ROWS: '4000',
  CACHE_ENABLED: 'true',
  CACHE_DEFAULT_TTL_MINUTES: '10',
  CACHE_MAX_ENTRIES: '400',
}

const REQUIRED = ['DATABASE_URL', 'GEMINI_API_KEY', 'AUTH_SECRET_KEY'] as const

export class VisnexBackend extends Container<Env> {
  defaultPort = 8000
  sleepAfter = '20m'
  envVars: Record<string, string> = SETTINGS

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)

    const missing = REQUIRED.filter((name) => !env[name])
    if (missing.length) {
      console.error(
        `visnex backend is missing required secrets: ${missing.join(', ')}. ` +
          'Set them with: npx wrangler secret put <NAME>',
      )
    }

    this.envVars = {
      ...SETTINGS,
      DATABASE_URL: env.DATABASE_URL ?? '',
      GEMINI_API_KEY: env.GEMINI_API_KEY ?? '',
      GROQ_API_KEY: env.GROQ_API_KEY ?? '',
      AUTH_SECRET_KEY: env.AUTH_SECRET_KEY ?? '',
      CORS_ORIGINS: env.CORS_ORIGINS ?? '',
    }
  }

  onStart() {
    console.log('visnex backend container started')
  }

  onError(error: unknown) {
    console.error('visnex backend container failed', error)
    return new Response('The backend is not available', { status: 503 })
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const container = getContainer(env.BACKEND, 'visnex')
    return container.fetch(request)
  },
}
