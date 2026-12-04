from typing import List

from app.utilities.constants import PANEL_KEYS
from app.utilities.enums import LayoutKind
from app.utilities.structures import LayoutSpec, PanelSlot


def build_layout(kind: LayoutKind, panel_count: int) -> LayoutSpec:
  """
  Turn a layout choice and a panel count into concrete slot sizes.

  The model only picks the shape of the layout. The percentages are derived
  here so a model that names a layout without sizing it still produces a grid
  the frontend can lay out.

  Args:
    kind (LayoutKind): The layout the model chose.
    panel_count (int): How many panels the turn produced.

  Returns:
    LayoutSpec: The layout with one slot per panel.
  """
  keys = PANEL_KEYS[:panel_count]

  if panel_count <= 1:
    return LayoutSpec(kind=LayoutKind.SINGLE, slots=[PanelSlot(panel_key=key) for key in keys])

  slots: List[PanelSlot] = []

  if panel_count == 2:
    resolved = (
      LayoutKind.SPLIT_VERTICAL
      if kind == LayoutKind.SPLIT_VERTICAL
      else LayoutKind.SPLIT_HORIZONTAL
    )
    for key in keys:
      if resolved == LayoutKind.SPLIT_VERTICAL:
        slots.append(PanelSlot(panel_key=key, width_percent=100.0, height_percent=50.0))
      else:
        slots.append(PanelSlot(panel_key=key, width_percent=50.0, height_percent=100.0))
    return LayoutSpec(kind=resolved, slots=slots)

  if panel_count == 3:
    slots.append(PanelSlot(panel_key="A", width_percent=50.0, height_percent=100.0))
    slots.append(PanelSlot(panel_key="B", width_percent=50.0, height_percent=50.0))
    slots.append(PanelSlot(panel_key="C", width_percent=50.0, height_percent=50.0))
    return LayoutSpec(kind=LayoutKind.LEFT_STACKED_RIGHT, slots=slots)

  if panel_count == 4:
    for key in keys:
      slots.append(PanelSlot(panel_key=key, width_percent=50.0, height_percent=50.0))
    return LayoutSpec(kind=LayoutKind.GRID, slots=slots)

  for index, key in enumerate(keys):
    wide = index == 0
    slots.append(
      PanelSlot(
        panel_key=key,
        width_percent=66.6 if wide else 33.3,
        height_percent=50.0 if wide else 33.3,
      )
    )

  return LayoutSpec(kind=LayoutKind.GRID, slots=slots)
