from typing import List

from pydantic import BaseModel

from app.utilities.enums import LayoutKind, ScreenType, TurnStatus


class PlannedPanel(BaseModel):
  screen_type: ScreenType
  title: str
  subtitle: str
  params_json: str
  variants: List[str]
  active_variant: str
  column_start: int
  row_start: int
  column_span: int
  row_span: int


class PlannedTurn(BaseModel):
  status: TurnStatus
  reply: str
  layout_kind: LayoutKind
  panels: List[PlannedPanel]
