import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import AuthConfig
from app.core.exceptions import AuthenticationError, ConflictError
from app.models.sessions import Session
from app.models.users import User
from app.services.auth import AuthService


class AuthTests(unittest.TestCase):
  def setUp(self):
    directory = tempfile.TemporaryDirectory()
    self.addCleanup(directory.cleanup)
    engine = create_engine(f"sqlite:///{Path(directory.name) / 'auth.db'}")
    self.addCleanup(engine.dispose)
    User.__table__.create(engine)
    Session.__table__.create(engine)
    sessions = patch("app.services.auth.get_session", sessionmaker(bind=engine))
    sessions.start()
    self.addCleanup(sessions.stop)
    secret = patch.object(AuthConfig, "SECRET_KEY", "local-test-signing-key")
    secret.start()
    self.addCleanup(secret.stop)

  def test_concurrent_rotation_accepts_one_request(self):
    signup = AuthService.signup("person@example.com", "example-password")
    start = Barrier(2)

    def rotate():
      start.wait(timeout=5)
      try:
        return AuthService.refresh(signup.refresh_token)
      except AuthenticationError:
        return None

    with ThreadPoolExecutor(max_workers=2) as pool:
      futures = [pool.submit(rotate) for _ in range(2)]
      results = [future.result(timeout=10) for future in futures]

    successful = [result for result in results if result is not None]
    self.assertEqual(len(successful), 1)
    self.assertEqual(AuthService.refresh(successful[0].refresh_token).user, signup.user)

  def test_failed_rotation_preserves_previous_session(self):
    signup = AuthService.signup("person@example.com", "example-password")
    with patch("app.services.auth.create_access_token", side_effect=RuntimeError):
      with self.assertRaises(RuntimeError):
        AuthService.refresh(signup.refresh_token)
    self.assertEqual(AuthService.refresh(signup.refresh_token).user, signup.user)

  def test_duplicate_signup_reports_a_conflict(self):
    AuthService.signup("person@example.com", "example-password")
    with self.assertRaises(ConflictError):
      AuthService.signup("Person@example.com", "example-password")
