export interface FloatingTriggerRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface FloatingBounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface ComputeFloatingPopoverPositionInput {
  triggerRect: FloatingTriggerRect;
  preferredWidth: number;
  estimatedHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  margin?: number;
  gap?: number;
  align?: 'left' | 'right';
}

export interface FloatingPopoverPosition {
  top: number;
  anchorBottom: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

const FLIP_HEIGHT_THRESHOLD = 220;

export function computeFloatingPopoverPosition({
  triggerRect,
  preferredWidth,
  estimatedHeight,
  viewportWidth,
  viewportHeight,
  margin = 8,
  gap = 6,
  align = 'left',
}: ComputeFloatingPopoverPositionInput): FloatingPopoverPosition {
  const maxAvailableWidth = Math.max(0, viewportWidth - margin * 2);
  const width = Math.round(Math.min(Math.max(0, preferredWidth), maxAvailableWidth));

  const rawLeft = align === 'right' ? triggerRect.right - width : triggerRect.left;
  const maxLeft = Math.max(margin, viewportWidth - margin - width);
  const left = Math.round(Math.min(Math.max(rawLeft, margin), maxLeft));

  const spaceBelow = Math.max(0, viewportHeight - triggerRect.bottom - gap - margin);
  const spaceAbove = Math.max(0, triggerRect.top - gap - margin);
  const requiredHeight = Math.min(Math.max(0, estimatedHeight), FLIP_HEIGHT_THRESHOLD);

  const shouldFlipTop = spaceBelow < requiredHeight && spaceAbove > spaceBelow;
  const placement: 'bottom' | 'top' = shouldFlipTop ? 'top' : 'bottom';
  const maxHeight = Math.max(0, Math.floor(placement === 'top' ? spaceAbove : spaceBelow));

  const effectiveHeight = Math.min(Math.max(0, estimatedHeight), maxHeight);
  const top =
    placement === 'top'
      ? Math.max(margin, Math.round(triggerRect.top - gap - effectiveHeight))
      : Math.max(margin, Math.round(triggerRect.bottom + gap));

  const anchorBottom = Math.max(margin, Math.round(viewportHeight - triggerRect.top + gap));

  return {
    top,
    anchorBottom,
    left,
    width,
    maxHeight,
    placement,
  };
}

export function isTriggerOutOfBounds(
  triggerRect: FloatingTriggerRect,
  bounds: FloatingBounds,
): boolean {
  return (
    triggerRect.bottom <= bounds.top ||
    triggerRect.top >= bounds.bottom ||
    triggerRect.right <= bounds.left ||
    triggerRect.left >= bounds.right
  );
}
