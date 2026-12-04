from fastapi import HTTPException, status


class AuthenticationError(HTTPException):
  def __init__(self, detail: str = "Invalid credentials"):
    """
    Initialize the AuthenticationError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)


class ConflictError(HTTPException):
  def __init__(self, detail: str = "Already exists"):
    """
    Initialize the ConflictError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(status_code=status.HTTP_409_CONFLICT, detail=detail)


class InvalidInputError(HTTPException):
  def __init__(self, detail: str = "Invalid input provided"):
    """
    Initialize the InvalidInputError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=detail)


class ResourceNotFoundError(HTTPException):
  def __init__(self, resource: str = "Resource"):
    """
    Initialize the ResourceNotFoundError exception.

    Args:
      resource (str): The name of the resource that was not found.
    """
    super().__init__(
      status_code=status.HTTP_404_NOT_FOUND, detail=f"{resource} not found"
    )


class ExpressionError(HTTPException):
  def __init__(self, detail: str = "Expression could not be parsed"):
    """
    Initialize the ExpressionError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


class EngineError(HTTPException):
  def __init__(self, detail: str = "Visualization engine failed"):
    """
    Initialize the EngineError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(
      status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=detail
    )


class GeminiError(HTTPException):
  def __init__(self, detail: str = "Gemini request failed"):
    """
    Initialize the GeminiError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(status_code=status.HTTP_502_BAD_GATEWAY, detail=detail)


class GeminiNotConfiguredError(HTTPException):
  def __init__(self, detail: str = "Gemini API key is not configured"):
    """
    Initialize the GeminiNotConfiguredError exception.

    Args:
      detail (str): The detail to include in the exception.
    """
    super().__init__(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=detail
    )
