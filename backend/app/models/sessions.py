from sqlalchemy import Column, DateTime, Index, Integer, String, func

from app.databases.db_connection import Base


class Session(Base):
  __tablename__ = "sessions"

  id = Column(Integer, primary_key=True, autoincrement=True)
  token_id = Column(String, unique=True, nullable=False, index=True)
  user_uuid = Column(String, nullable=False, index=True)
  expires_at = Column(DateTime, nullable=False)
  revoked_at = Column(DateTime, nullable=True)

  created_at = Column(DateTime, server_default=func.now())
  updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

  __table_args__ = (Index("ix_sessions_user_expires", "user_uuid", "expires_at"),)
