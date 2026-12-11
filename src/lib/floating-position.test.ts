import { describe, expect, it } from 'vitest';
import { computeFloatingPopoverPosition, isTriggerOutOfBounds } from './floating-position';

describe('computeFloatingPopoverPosition', () => {
  it('places popover below the trigger when sufficient space exists', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 140, bottom: 184, left: 24, right: 224, width: 200, height: 44 },
      preferredWidth: 200,
      estimatedHeight: 200,
      viewportWidth: 390,
      viewportHeight: 844,
    });

    expect(pos.placement).toBe('bottom');
    expect(pos.top).toBe(190);
    expect(pos.left).toBe(24);
    expect(pos.width).toBe(200);
    expect(pos.maxHeight).toBe(844 - 184 - 6 - 8);
  });

  it('automatically flips to top near the bottom of a mobile viewport (364x742)', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 650, bottom: 694, left: 188, right: 344, width: 156, height: 44 },
      preferredWidth: 180,
      estimatedHeight: 184,
      viewportWidth: 364,
      viewportHeight: 742,
    });

    expect(pos.placement).toBe('top');
    expect(pos.top).toBe(650 - 6 - 184);
    expect(pos.anchorBottom).toBe(742 - 650 + 6);
    expect(pos.maxHeight).toBe(650 - 6 - 8);
    expect(pos.left + pos.width).toBeLessThanOrEqual(364 - 8);
  });

  it('clamps horizontally against the right viewport edge when menu is wider than trigger', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 200, bottom: 244, left: 210, right: 350, width: 140, height: 44 },
      preferredWidth: 240,
      estimatedHeight: 200,
      viewportWidth: 364,
      viewportHeight: 742,
      margin: 8,
    });

    expect(pos.width).toBe(240);
    expect(pos.left).toBe(364 - 8 - 240);
    expect(pos.left + pos.width).toBe(356);
  });

  it('clamps preferred width and left cleanly on narrow 320px viewports', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 120, bottom: 164, left: 16, right: 304, width: 288, height: 44 },
      preferredWidth: 340,
      estimatedHeight: 300,
      viewportWidth: 320,
      viewportHeight: 568,
      margin: 8,
    });

    expect(pos.width).toBe(304);
    expect(pos.left).toBe(8);
  });

  it('clamps right-aligned popovers against the left viewport edge', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 120, bottom: 160, left: 20, right: 120, width: 100, height: 40 },
      preferredWidth: 320,
      estimatedHeight: 260,
      viewportWidth: 360,
      viewportHeight: 740,
      align: 'right',
      margin: 8,
    });

    expect(pos.width).toBe(320);
    expect(pos.left).toBe(8);
    expect(pos.left + pos.width).toBeLessThanOrEqual(352);
  });

  it('constrains maxHeight when space in both directions is tight', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 140, bottom: 184, left: 16, right: 200, width: 184, height: 44 },
      preferredWidth: 200,
      estimatedHeight: 320,
      viewportWidth: 360,
      viewportHeight: 320,
      margin: 8,
      gap: 6,
    });

    // spaceBelow = 320 - 184 - 6 - 8 = 122, spaceAbove = 140 - 6 - 8 = 126 -> flips top
    expect(pos.placement).toBe('top');
    expect(pos.maxHeight).toBe(126);
    expect(pos.top).toBe(8);
  });

  it('stays below when space below is tight but still larger than space above', () => {
    const pos = computeFloatingPopoverPosition({
      triggerRect: { top: 80, bottom: 124, left: 16, right: 200, width: 184, height: 44 },
      preferredWidth: 200,
      estimatedHeight: 300,
      viewportWidth: 360,
      viewportHeight: 260,
      margin: 8,
      gap: 6,
    });

    // spaceBelow = 260 - 124 - 14 = 122, spaceAbove = 80 - 14 = 66
    expect(pos.placement).toBe('bottom');
    expect(pos.maxHeight).toBe(122);
    expect(pos.top).toBe(130);
  });
});

describe('isTriggerOutOfBounds', () => {
  const viewport = { top: 0, bottom: 742, left: 0, right: 364 };

  it('returns false when trigger is visible inside bounds', () => {
    expect(
      isTriggerOutOfBounds(
        { top: 100, bottom: 144, left: 16, right: 200, width: 184, height: 44 },
        viewport,
      ),
    ).toBe(false);
  });

  it('returns true when trigger has scrolled past top, bottom, left, or right edge', () => {
    expect(
      isTriggerOutOfBounds(
        { top: -50, bottom: 0, left: 16, right: 200, width: 184, height: 50 },
        viewport,
      ),
    ).toBe(true);
    expect(
      isTriggerOutOfBounds(
        { top: 742, bottom: 786, left: 16, right: 200, width: 184, height: 44 },
        viewport,
      ),
    ).toBe(true);
    expect(
      isTriggerOutOfBounds(
        { top: 100, bottom: 144, left: 364, right: 500, width: 136, height: 44 },
        viewport,
      ),
    ).toBe(true);
  });
});
