from app.utilities.constants import SCREEN_CATALOG
from app.utilities.structures import ScreenCatalogEntry, ScreenCatalogResponse


class ScreenCatalogService:

  @staticmethod
  def list_screens() -> ScreenCatalogResponse:
    """
    Return every screen the backend knows about.

    The frontend registry is checked against this list, so a screen added on
    one side and forgotten on the other is caught rather than rendering blank.

    Returns:
      ScreenCatalogResponse: The full catalogue.
    """
    screens = [
      ScreenCatalogEntry(screen_type=screen_type, title=title, group=group.value)
      for screen_type, (title, group) in SCREEN_CATALOG.items()
    ]

    return ScreenCatalogResponse(screens=screens)
