from fastapi import APIRouter

from app.core.exceptions import InvalidInputError
from app.core.security import CurrentUser
from app.services.auth import AuthService
from app.utilities.structures import (
  AuthResponse,
  LoginRequest,
  LogoutResponse,
  RefreshRequest,
  SignupRequest,
  UserProfile,
)

router = APIRouter()


@router.post("/signup", response_model=AuthResponse)
def signup(payload: SignupRequest) -> AuthResponse:
  """
  Create an account and return a fresh pair of tokens.

  The confirmation field is checked here as well as in the browser, because a
  request can reach this endpoint without going through the form at all.

  Args:
    payload (SignupRequest): The email, password and confirmation.

  Returns:
    AuthResponse: The tokens and the new profile.
  """
  if payload.confirm_password is not None and payload.confirm_password != payload.password:
    raise InvalidInputError("The two passwords do not match")

  return AuthService.signup(payload.email, payload.password, payload.display_name)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
  """
  Sign in and return a fresh pair of tokens.

  Args:
    payload (LoginRequest): The email and password.

  Returns:
    AuthResponse: The tokens and the profile.
  """
  return AuthService.login(payload.email, payload.password)


@router.post("/refresh", response_model=AuthResponse)
def refresh(payload: RefreshRequest) -> AuthResponse:
  """
  Trade a refresh token for a new pair.

  Args:
    payload (RefreshRequest): The refresh token being presented.

  Returns:
    AuthResponse: A fresh pair of tokens and the profile.
  """
  return AuthService.refresh(payload.refresh_token)


@router.post("/logout", response_model=LogoutResponse)
def logout(payload: RefreshRequest) -> LogoutResponse:
  """
  Retire a refresh token so the session cannot continue.

  Args:
    payload (RefreshRequest): The refresh token to retire.

  Returns:
    LogoutResponse: Whether a live session was found.
  """
  return LogoutResponse(signed_out=AuthService.logout(payload.refresh_token))


@router.post("/logout-everywhere", response_model=LogoutResponse)
def logout_everywhere(user_uuid: str = CurrentUser) -> LogoutResponse:
  """
  Retire every live session the signed in user has.

  Args:
    user_uuid (str): The signed in user, taken from the access token.

  Returns:
    LogoutResponse: Whether anything was retired.
  """
  return LogoutResponse(signed_out=AuthService.logout_everywhere(user_uuid) > 0)


@router.get("/me", response_model=UserProfile)
def me(user_uuid: str = CurrentUser) -> UserProfile:
  """
  Return the signed in user's profile.

  Args:
    user_uuid (str): The signed in user, taken from the access token.

  Returns:
    UserProfile: The safe fields only.
  """
  return AuthService.profile(user_uuid)
