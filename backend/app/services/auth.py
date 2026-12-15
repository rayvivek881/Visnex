from datetime import datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DatabaseSession

from app.core.exceptions import AuthenticationError, ConflictError
from app.core.security import (
  REFRESH,
  create_access_token,
  create_refresh_token,
  hash_password,
  normalise_email,
  read_token,
  verify_password,
)
from app.databases.db_connection import get_session
from app.models.sessions import Session
from app.models.users import User
from app.utilities.common import new_uuid
from app.utilities.structures import AuthResponse, UserProfile


class AuthService:
  @staticmethod
  def _profile(user: User) -> UserProfile:
    """
    Build the public view of a user account.

    The password hash never leaves this layer.

    Args:
      user (User): The stored account.

    Returns:
      UserProfile: The safe fields only.
    """
    return UserProfile(
      user_uuid=user.user_uuid,
      email=user.email,
      display_name=user.display_name,
      plan=user.plan,
    )

  @staticmethod
  def _issue(session: DatabaseSession, user: User) -> AuthResponse:
    """
    Issue a fresh pair of tokens and record the session behind the refresh one.

    Args:
      session (DatabaseSession): The transaction creating or rotating the session.
      user (User): The account signing in.

    Returns:
      AuthResponse: The tokens and the profile.
    """
    token_id = new_uuid()
    refresh_token, expires = create_refresh_token(user.user_uuid, token_id)

    session.add(
      Session(
        token_id=token_id,
        user_uuid=user.user_uuid,
        expires_at=expires.replace(tzinfo=None),
      )
    )

    response = AuthResponse(
      token=create_access_token(user.user_uuid),
      refresh_token=refresh_token,
      user=AuthService._profile(user),
    )
    session.commit()
    return response

  @staticmethod
  def signup(email: str, password: str, display_name: str = None) -> AuthResponse:
    """
    Create an account and sign the new user in.

    There is no email verification. An address that nobody has used is enough.

    Args:
      email (str): The address to register.
      password (str): The chosen password.
      display_name (str): An optional name to show.

    Returns:
      AuthResponse: The tokens and the new profile.
    """
    address = normalise_email(email)
    password_hash = hash_password(password)

    with get_session() as session:
      user = User(
        user_uuid=new_uuid(),
        email=address,
        password_hash=password_hash,
        display_name=display_name or address.split("@")[0],
      )
      session.add(user)
      try:
        session.flush()
      except IntegrityError:
        session.rollback()
        if session.query(User.id).filter(User.email == address).first():
          raise ConflictError("An account with this email already exists")
        raise

      return AuthService._issue(session, user)

  @staticmethod
  def login(email: str, password: str) -> AuthResponse:
    """
    Sign an existing user in.

    A missing account and a wrong password give the same answer, so the
    response cannot be used to discover which addresses are registered.

    Args:
      email (str): The address to sign in with.
      password (str): The password to check.

    Returns:
      AuthResponse: The tokens and the profile.
    """
    address = normalise_email(email)

    with get_session() as session:
      user = (
        session.query(User)
        .filter(User.email == address, User.deleted_at.is_(None))
        .first()
      )

      if user is None or not verify_password(password, user.password_hash):
        raise AuthenticationError("Email or password is incorrect")

      return AuthService._issue(session, user)

  @staticmethod
  def refresh(refresh_token: str) -> AuthResponse:
    """
    Trade a refresh token for a new pair, retiring the one that was used.

    Rotating on every use means a stolen refresh token stops working as soon
    as the real user's browser refreshes with it.

    Args:
      refresh_token (str): The refresh token being presented.

    Returns:
      AuthResponse: A fresh pair of tokens and the profile.
    """
    claims = read_token(refresh_token, REFRESH)
    token_id = claims.get("jti")

    with get_session() as session:
      now = datetime.utcnow()
      retired = (
        session.query(Session)
        .filter(
          Session.token_id == token_id,
          Session.user_uuid == claims["sub"],
          Session.revoked_at.is_(None),
          Session.expires_at > now,
        )
        .update({Session.revoked_at: now}, synchronize_session=False)
      )

      if not retired:
        raise AuthenticationError("Your session is no longer valid")

      user = (
        session.query(User)
        .filter(User.user_uuid == claims["sub"], User.deleted_at.is_(None))
        .first()
      )

      if user is None:
        raise AuthenticationError("Your account is no longer available")

      return AuthService._issue(session, user)

  @staticmethod
  def logout(refresh_token: str) -> bool:
    """
    Retire a refresh token so it cannot buy any more access tokens.

    The access token already issued stays valid until it expires, which is
    minutes rather than days, so nothing further is needed to end a session.

    Args:
      refresh_token (str): The refresh token to retire.

    Returns:
      bool: True when a live session was found and retired.
    """
    try:
      claims = read_token(refresh_token, REFRESH)
    except AuthenticationError:
      return False

    with get_session() as session:
      record = (
        session.query(Session)
        .filter(Session.token_id == claims.get("jti"), Session.revoked_at.is_(None))
        .first()
      )

      if record is None:
        return False

      record.revoked_at = datetime.utcnow()
      session.commit()
      return True

  @staticmethod
  def logout_everywhere(user_uuid: str) -> int:
    """
    Retire every live session a user has.

    Args:
      user_uuid (str): The user signing out everywhere.

    Returns:
      int: How many sessions were retired.
    """
    with get_session() as session:
      count = (
        session.query(Session)
        .filter(Session.user_uuid == user_uuid, Session.revoked_at.is_(None))
        .update({Session.revoked_at: datetime.utcnow()}, synchronize_session=False)
      )
      session.commit()
      return int(count)

  @staticmethod
  def profile(user_uuid: str) -> UserProfile:
    """
    Load the signed in user's profile.

    Args:
      user_uuid (str): The user to load.

    Returns:
      UserProfile: The safe fields only.
    """
    with get_session() as session:
      user = (
        session.query(User)
        .filter(User.user_uuid == user_uuid, User.deleted_at.is_(None))
        .first()
      )

      if user is None:
        raise AuthenticationError("Your account is no longer available")

      return AuthService._profile(user)
