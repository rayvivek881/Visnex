import base64
import hashlib
import hmac
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import Depends, Header

from app.core.config import AuthConfig
from app.core.exceptions import AuthenticationError, InvalidInputError

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SALT_BYTES = 16


def normalise_email(email: str) -> str:
  """
  Trim and lower case an email so it matches however the user typed it.

  Args:
    email (str): The raw email.

  Returns:
    str: The normalised email.
  """
  cleaned = (email or "").strip().lower()
  if not EMAIL_PATTERN.match(cleaned):
    raise InvalidInputError("Enter a valid email address")

  return cleaned


def hash_password(password: str) -> str:
  """
  Derive a storable hash for a password.

  A fresh salt is generated per password and stored alongside the digest, so
  two users with the same password never share a hash.

  Args:
    password (str): The plain password.

  Returns:
    str: The salt and digest, joined for storage.
  """
  if len(password or "") < AuthConfig.MIN_PASSWORD_LENGTH:
    raise InvalidInputError(
      f"Password must be at least {AuthConfig.MIN_PASSWORD_LENGTH} characters"
    )

  salt = os.urandom(SALT_BYTES)
  digest = hashlib.pbkdf2_hmac(
    "sha256", password.encode(), salt, AuthConfig.PBKDF2_ITERATIONS
  )

  return (
    f"pbkdf2_sha256${AuthConfig.PBKDF2_ITERATIONS}$"
    f"{base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"
  )


def verify_password(password: str, stored: str) -> bool:
  """
  Check a password against a stored hash in constant time.

  Args:
    password (str): The plain password being checked.
    stored (str): The stored salt and digest.

  Returns:
    bool: True when the password matches.
  """
  try:
    _, iterations, salt_b64, digest_b64 = stored.split("$")
    salt = base64.b64decode(salt_b64)
    expected = base64.b64decode(digest_b64)
  except (ValueError, TypeError):
    return False

  candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, int(iterations))

  return hmac.compare_digest(candidate, expected)


ACCESS = "access"
REFRESH = "refresh"


def create_access_token(user_uuid: str) -> str:
  """
  Issue a short lived token that proves who the caller is.

  Args:
    user_uuid (str): The user the token belongs to.

  Returns:
    str: The encoded access token.
  """
  expires = datetime.now(timezone.utc) + timedelta(
    minutes=AuthConfig.ACCESS_TTL_MINUTES
  )
  payload = {
    "sub": user_uuid,
    "type": ACCESS,
    "exp": expires,
    "jti": base64.urlsafe_b64encode(os.urandom(9)).decode(),
  }

  return jwt.encode(payload, AuthConfig.SECRET_KEY, algorithm=AuthConfig.ALGORITHM)


def create_refresh_token(user_uuid: str, token_id: str) -> tuple:
  """
  Issue a long lived token that can buy new access tokens.

  The token carries an id so the matching row can be revoked, which is what
  makes signing out mean something rather than just forgetting a string.

  Args:
    user_uuid (str): The user the token belongs to.
    token_id (str): The id recorded against this session.

  Returns:
    tuple: The encoded refresh token and when it expires.
  """
  expires = datetime.now(timezone.utc) + timedelta(days=AuthConfig.REFRESH_TTL_DAYS)
  payload = {"sub": user_uuid, "type": REFRESH, "jti": token_id, "exp": expires}

  return (
    jwt.encode(payload, AuthConfig.SECRET_KEY, algorithm=AuthConfig.ALGORITHM),
    expires,
  )


def read_token(token: str, expected: str = ACCESS) -> dict:
  """
  Read and check a signed token of the kind that was asked for.

  The kind is checked because a refresh token must not be usable as an access
  token: it lives far longer, so accepting one in the Authorization header
  would quietly undo the short access lifetime.

  Args:
    token (str): The encoded token.
    expected (str): Which kind of token this must be.

  Returns:
    dict: The token's claims.
  """
  try:
    payload = jwt.decode(
      token, AuthConfig.SECRET_KEY, algorithms=[AuthConfig.ALGORITHM]
    )
  except jwt.ExpiredSignatureError:
    raise AuthenticationError("Your session has expired")
  except jwt.InvalidTokenError:
    raise AuthenticationError("Invalid session")

  if payload.get("type") != expected:
    raise AuthenticationError("Invalid session")

  if not payload.get("sub"):
    raise AuthenticationError("Invalid session")

  return payload


def current_user_uuid(authorization: Optional[str] = Header(default=None)) -> str:
  """
  Resolve the signed in user from the Authorization header.

  The user is taken from the token rather than from anything the caller sends
  in the body, so one account can never act as another.

  Args:
    authorization (Optional[str]): The Authorization header.

  Returns:
    str: The signed in user's uuid.
  """
  if not authorization or not authorization.lower().startswith("bearer "):
    raise AuthenticationError("Sign in to continue")

  return read_token(authorization[7:].strip())["sub"]


CurrentUser = Depends(current_user_uuid)
