from app.core.exceptions import AuthenticationError, ConflictError
from app.core.security import (
  create_token,
  hash_password,
  normalise_email,
  verify_password,
)
from app.databases.db_connection import get_session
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
  def signup(email: str, password: str, display_name: str = None) -> AuthResponse:
    """
    Create an account and sign the new user in.

    Args:
      email (str): The address to register.
      password (str): The chosen password.
      display_name (str): An optional name to show.

    Returns:
      AuthResponse: The new profile and a session token.
    """
    address = normalise_email(email)
    password_hash = hash_password(password)

    with get_session() as session:
      existing = (
        session.query(User)
        .filter(User.email == address, User.deleted_at.is_(None))
        .first()
      )
      if existing is not None:
        raise ConflictError("An account with this email already exists")

      user = User(
        user_uuid=new_uuid(),
        email=address,
        password_hash=password_hash,
        display_name=(display_name or address.split("@")[0]),
      )
      session.add(user)
      session.commit()
      session.refresh(user)

      return AuthResponse(
        token=create_token(user.user_uuid), user=AuthService._profile(user)
      )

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
      AuthResponse: The profile and a session token.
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

      return AuthResponse(
        token=create_token(user.user_uuid), user=AuthService._profile(user)
      )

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
