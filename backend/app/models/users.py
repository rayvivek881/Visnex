from sqlalchemy import Column, DateTime, Integer, String, func

from app.databases.db_connection import Base


class User(Base):
  __tablename__ = "users"

  id = Column(Integer, primary_key=True, autoincrement=True)
  user_uuid = Column(String, unique=True, nullable=False, index=True)
  email = Column(String, unique=True, nullable=False, index=True)
  password_hash = Column(String, nullable=False)
  display_name = Column(String, nullable=True)
  plan = Column(String, nullable=False, server_default="free")

  created_at = Column(DateTime, server_default=func.now())
  updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
  deleted_at = Column(DateTime, nullable=True)
