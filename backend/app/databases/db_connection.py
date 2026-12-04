from contextlib import contextmanager

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import PgsqlConfig

engine = create_engine(
  PgsqlConfig.uri(),
  pool_pre_ping=True,
  pool_size=PgsqlConfig.POOL_SIZE,
  max_overflow=PgsqlConfig.MAX_OVERFLOW,
  pool_recycle=PgsqlConfig.POOL_RECYCLE,
  echo=PgsqlConfig.ECHO,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


@contextmanager
def get_connection():
  """
  Provide a context managed database connection.

  Yields:
    Connection: A SQLAlchemy connection that is closed on exit.
  """
  connection = engine.connect()
  try:
    yield connection
  finally:
    connection.close()


@contextmanager
def get_session():
  """
  Provide a transactional scope around a series of operations.

  Yields:
    Session: A SQLAlchemy session that is closed on exit.
  """
  session = SessionLocal()
  try:
    yield session
  finally:
    session.close()


def init_models() -> None:
  """
  Create any table that does not yet exist for the registered models.

  Returns:
    None
  """
  from app.models import chats, messages, users  # noqa: F401

  Base.metadata.create_all(bind=engine)
