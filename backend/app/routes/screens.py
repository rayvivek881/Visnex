from fastapi import APIRouter

from app.services.screen_catalog import ScreenCatalogService
from app.utilities.structures import ScreenCatalogResponse

router = APIRouter()


@router.get("/", response_model=ScreenCatalogResponse)
def list_screens() -> ScreenCatalogResponse:
  """
  Return every screen type the backend can plan for.

  Returns:
    ScreenCatalogResponse: The full catalogue.
  """
  return ScreenCatalogService.list_screens()
