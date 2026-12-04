from sqlalchemy import Column, DateTime, Index, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB

from app.databases.db_connection import Base


class Message(Base):
  __tablename__ = "messages"

  id = Column(Integer, primary_key=True, autoincrement=True)
  message_uuid = Column(String, unique=True, nullable=False)
  chat_uuid = Column(String, nullable=False)
  role = Column(String, nullable=False)
  content = Column(Text, nullable=False)
  turn_plan = Column(JSONB, nullable=True)

  created_at = Column(DateTime, server_default=func.now())
  updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
  deleted_at = Column(DateTime, nullable=True)

  __table_args__ = (
    Index("ix_messages_chat_uuid_created_at", "chat_uuid", "created_at"),
  )
