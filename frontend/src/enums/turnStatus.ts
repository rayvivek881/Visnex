export enum TurnStatus {
  DRAWN = 'drawn',
  ANSWERED = 'answered',
  NEEDS_MORE_DATA = 'needs_more_data',
  REJECTED = 'rejected',
}

export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

export enum LayoutKind {
  SINGLE = 'single',
  SPLIT_HORIZONTAL = 'split_horizontal',
  SPLIT_VERTICAL = 'split_vertical',
  LEFT_STACKED_RIGHT = 'left_stacked_right',
  GRID = 'grid',
}
