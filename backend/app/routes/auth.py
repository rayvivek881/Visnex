from fastapi import APIRouter

from app.core.security import CurrentUser
from app.services.auth import AuthService
from app.utilities.structures import (
  AuthResponse,
  LoginRequest,
  SignupRequest,
  UserProfile,
)

router = APIRouter()


@router.post("/signup", response_model=AuthResponse)
def signup(payload: SignupRequest) -> AuthResponse:
  """
  Create an account and return a session token.

  Args:
    payload (SignupRequest): The email, password and optional name.

  Returns:
    AuthResponse: The new profile and a session token.
  """
  return AuthService.signup(payload.email, payload.password, payload.display_name)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
  """
  Sign in and return a session token.

  Args:
    payload (LoginRequest): The email and password.

  Returns:
    AuthResponse: The profile and a session token.
  """
  return AuthService.login(payload.email, payload.password)


@router.get("/me", response_model=UserProfile)
def me(user_uuid: str = CurrentUser) -> UserProfile:
  """
  Return the signed in user's profile.

  Args:
    user_uuid (str): The signed in user, taken from the session token.

  Returns:
    UserProfile: The safe fields only.
  """
  return AuthService.profile(user_uuid)
