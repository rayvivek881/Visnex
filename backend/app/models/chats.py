from sqlalchemy import Column, DateTime, Integer, String, func

from app.databases.db_connection import Base


class Chat(Base):
  __tablename__ = "chats"

  id = Column(Integer, primary_key=True, autoincrement=True)
  chat_uuid = Column(String, unique=True, nullable=False, index=True)
  user_uuid = Column(String, nullable=False, index=True)
  title = Column(String, nullable=True)

  created_at = Column(DateTime, server_default=func.now())
  updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
  deleted_at = Column(DateTime, nullable=True)
