import { Container, getContainer } from '@cloudflare/containers'

interface Env {
  BACKEND: DurableObjectNamespace<VisnexBackend>
}

export class VisnexBackend extends Container<Env> {
  defaultPort = 8000
  sleepAfter = '20m'

  envVars = {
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
    AUTH_TOKEN_TTL_HOURS: '720',
    AUTH_MIN_PASSWORD_LENGTH: '8',
    EXPRESSION_TIMEOUT_SECONDS: '2',
    MAX_SAMPLE_POINTS: '8000',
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
