import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.core.config import AppConfig, AuthConfig
from app.databases.db_connection import init_models
from app.routes.auth import router as auth_router
from app.routes.chat import router as chat_router
from app.routes.screens import router as screens_router
from app.routes.visualizations import router as visualizations_router

logging.basicConfig(level=logging.DEBUG if AppConfig.DEBUG else logging.INFO)
logger = logging.getLogger(AppConfig.APP_NAME)

app = FastAPI(title=AppConfig.APP_NAME, debug=AppConfig.DEBUG)

app.add_middleware(GZipMiddleware, minimum_size=1024)

app.add_middleware(
  CORSMiddleware,
  allow_origins=AppConfig.CORS_ORIGINS,
  allow_credentials=True,
  allow_methods=["*"],
  allow_headers=["*"],
)


DEFAULT_SECRET = "change-me-in-production"


def _refuse_unsafe_production() -> None:
  """
  Stop the app from serving production traffic with a guessable session key.

  Without this the app would start happily on the built in development key,
  and anyone who knows it could mint a token for any account. Failing loudly
  at boot is far cheaper than discovering that later.

  Raises:
    RuntimeError: When running in production without a real session key.

  Returns:
    None
  """
  if AppConfig.APP_ENV.lower() not in ("production", "staging"):
    return

  if not AuthConfig.SECRET_KEY or AuthConfig.SECRET_KEY == DEFAULT_SECRET:
    raise RuntimeError(
      "AUTH_SECRET_KEY is unset or still the development default. "
      "Set a real one before serving production traffic."
    )


@app.on_event("startup")
def on_startup() -> None:
  """
  Prepare the database before the first request is served.

  Returns:
    None
  """
  try:
    _refuse_unsafe_production()
    init_models()
  except Exception as error:
    logger.error("Database initialisation failed: %s", error)


@app.get("/")
def health_check() -> JSONResponse:
  """
  Report that the service is up.

  Returns:
    JSONResponse: A small status payload.
  """
  return JSONResponse(
    content={"service": AppConfig.APP_NAME, "status": "ok", "env": AppConfig.APP_ENV}
  )


@app.exception_handler(HTTPException)
def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
  """
  Render HTTPExceptions as JSON rather than HTML.

  Args:
    request (Request): The request that failed.
    exc (HTTPException): The raised exception.

  Returns:
    JSONResponse: The error body and its status code.
  """
  return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})


@app.exception_handler(RequestValidationError)
def validation_exception_handler(
  request: Request, exc: RequestValidationError
) -> JSONResponse:
  """
  Render request validation failures in the same shape as every other error.

  FastAPI returns a detail list for these by default, which does not match the
  error key the frontend reads, so the first problem is flattened into one line.

  Args:
    request (Request): The request that failed validation.
    exc (RequestValidationError): The raised validation error.

  Returns:
    JSONResponse: The flattened error body.
  """
  errors = exc.errors()
  if errors:
    location = ".".join(str(part) for part in errors[0].get("loc", []) if part != "body")
    message = errors[0].get("msg", "Invalid request")
    detail = f"{location}: {message}" if location else message
  else:
    detail = "Invalid request"

  return JSONResponse(
    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content={"error": detail}
  )


app.include_router(auth_router, prefix=f"{AppConfig.API_PREFIX}/auth", tags=["auth"])
app.include_router(chat_router, prefix=f"{AppConfig.API_PREFIX}/chats", tags=["chats"])
app.include_router(
  visualizations_router,
  prefix=f"{AppConfig.API_PREFIX}/visualizations",
  tags=["visualizations"],
)
app.include_router(
  screens_router, prefix=f"{AppConfig.API_PREFIX}/screens", tags=["screens"]
)


if __name__ == "__main__":
  import uvicorn

  uvicorn.run(app, host="0.0.0.0", port=8000)
