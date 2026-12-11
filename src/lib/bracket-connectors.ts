export type BracketAnchorKey =
  'QF-1' | 'QF-2' | 'QF-3' | 'QF-4' | 'SF-1' | 'SF-2' | 'FINAL' | '3RD' | 'PODIUM';

export interface AnchorRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface BracketConnectorPath {
  id: string;
  d: string;
  kind: 'primary' | 'secondary';
}

function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getRectCenterY(rect: AnchorRect): number {
  return roundCoord(rect.top + rect.height / 2);
}

/**
 * Builds a crisp 90-degree orthogonal fork connecting two stacked source cards
 * (right-center edges) into a single target card (left-center edge), even when
 * card heights are asymmetrical and the target center is not the midpoint.
 */
export function buildPairToTargetPath(
  id: string,
  topSource: AnchorRect,
  bottomSource: AnchorRect,
  target: AnchorRect,
): BracketConnectorPath {
  const xTop = roundCoord(topSource.right);
  const yTop = getRectCenterY(topSource);
  const xBottom = roundCoord(bottomSource.right);
  const yBottom = getRectCenterY(bottomSource);
  const xTarget = roundCoord(target.left);
  const yTarget = getRectCenterY(target);

  const sourceRight = Math.max(xTop, xBottom);
  const xMid = roundCoord(sourceRight + (xTarget - sourceRight) / 2);
  const spineTop = roundCoord(Math.min(yTop, yBottom, yTarget));
  const spineBottom = roundCoord(Math.max(yTop, yBottom, yTarget));

  const d = [
    `M ${xTop} ${yTop} H ${xMid}`,
    `M ${xBottom} ${yBottom} H ${xMid}`,
    `M ${xMid} ${spineTop} V ${spineBottom}`,
    `M ${xMid} ${yTarget} H ${xTarget}`,
  ].join(' ');

  return { id, d, kind: 'primary' };
}

/**
 * Builds an orthogonal connector from a source card's right-center edge to a
 * target element's left edge (straight horizontal when aligned, or a clean
 * 90-degree elbow when vertically offset).
 */
export function buildDirectConnectorPath(
  id: string,
  source: AnchorRect,
  target: AnchorRect,
  kind: 'primary' | 'secondary' = 'secondary',
): BracketConnectorPath {
  const xSource = roundCoord(source.right);
  const ySource = getRectCenterY(source);
  const xTarget = roundCoord(target.left);

  // Clamp target Y cleanly inside the target's vertical span so FINAL (upper)
  // and 3RD (lower) connectors never cross each other into the Podium column.
  const minTargetY = roundCoord(target.top + Math.min(24, target.height / 4));
  const maxTargetY = roundCoord(target.bottom - Math.min(24, target.height / 4));
  const yTarget = roundCoord(Math.min(Math.max(ySource, minTargetY), maxTargetY));

  if (ySource === yTarget) {
    return { id, d: `M ${xSource} ${ySource} H ${xTarget}`, kind };
  }

  const xMid = roundCoord(xSource + (xTarget - xSource) / 2);
  return {
    id,
    d: `M ${xSource} ${ySource} H ${xMid} V ${yTarget} H ${xTarget}`,
    kind,
  };
}

export function buildBracketConnectorPaths(
  anchors: Partial<Record<BracketAnchorKey, AnchorRect>>,
): BracketConnectorPath[] {
  const paths: BracketConnectorPath[] = [];

  if (anchors['QF-1'] && anchors['QF-2'] && anchors['SF-1']) {
    paths.push(
      buildPairToTargetPath('qf-top-to-sf1', anchors['QF-1'], anchors['QF-2'], anchors['SF-1']),
    );
  }

  if (anchors['QF-3'] && anchors['QF-4'] && anchors['SF-2']) {
    paths.push(
      buildPairToTargetPath('qf-bottom-to-sf2', anchors['QF-3'], anchors['QF-4'], anchors['SF-2']),
    );
  }

  if (anchors['SF-1'] && anchors['SF-2'] && anchors.FINAL) {
    paths.push(
      buildPairToTargetPath('sf-to-final', anchors['SF-1'], anchors['SF-2'], anchors.FINAL),
    );
  }

  if (anchors.FINAL && anchors.PODIUM) {
    paths.push(
      buildDirectConnectorPath('final-to-podium', anchors.FINAL, anchors.PODIUM, 'primary'),
    );
  }

  if (anchors['3RD'] && anchors.PODIUM) {
    paths.push(
      buildDirectConnectorPath('third-to-podium', anchors['3RD'], anchors.PODIUM, 'secondary'),
    );
  }

  return paths;
}
