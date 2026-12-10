import { describe, expect, it } from 'vitest';
import {
  buildBracketConnectorPaths,
  buildPairToTargetPath,
  buildPlayoffCollectorPath,
  type AnchorRect,
  type BracketAnchorKey,
} from './bracket-connectors';

function rect(left: number, top: number, width: number, height: number): AnchorRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

describe('bracket SVG connector geometry', () => {
  it('connects two symmetrical source cards cleanly into a centered target card', () => {
    const qf1 = rect(0, 0, 256, 100); // centerY = 50
    const qf2 = rect(0, 120, 256, 100); // centerY = 170
    const sf1 = rect(304, 60, 256, 100); // centerY = 110, xMid = 280

    const path = buildPairToTargetPath('qf-top-to-sf1', qf1, qf2, sf1);

    expect(path.id).toBe('qf-top-to-sf1');
    expect(path.d).toBe('M 256 50 H 280 M 256 170 H 280 M 280 50 V 170 M 280 110 H 304');
  });

  it('attaches cleanly to the exact target left-center even when cards have asymmetrical heights', () => {
    // SF-1 has an override footer (taller: 140px), SF-2 is standard (100px),
    // and FINAL is vertically offset above their midpoint (centerY = 100)
    const sf1 = rect(300, 40, 256, 140); // right = 556, centerY = 110
    const sf2 = rect(300, 260, 256, 100); // right = 556, centerY = 310
    const grandFinal = rect(604, 40, 256, 120); // left = 604, centerY = 100 (< sf1 centerY!)

    const path = buildPairToTargetPath('sf-to-final', sf1, sf2, grandFinal);

    // Spine extends from min(110, 310, 100) = 100 to max(110, 310, 100) = 310
    // Outgoing horizontal exits at y = 100 directly into grandFinal.left (604)
    expect(path.d).toBe('M 556 110 H 580 M 556 310 H 580 M 580 100 V 310 M 580 100 H 604');
  });

  it('builds a non-overlapping right-gutter collector from PO-1..PO-3 into PO-SUMMARY', () => {
    const po1 = rect(0, 0, 256, 100); // centerY = 50
    const po2 = rect(0, 112, 256, 100); // centerY = 162
    const po3 = rect(0, 224, 256, 100); // centerY = 274
    const summary = rect(0, 344, 256, 180); // centerY = 434

    const path = buildPlayoffCollectorPath(po1, po2, po3, summary, 14);

    expect(path.id).toBe('po-to-summary');
    expect(path.d).toBe(
      'M 256 50 H 270 M 256 162 H 270 M 256 274 H 270 M 270 50 V 434 M 270 434 H 256',
    );
  });

  it('builds all expected progression paths for a full bracket layout without crossing lines', () => {
    const anchors: Partial<Record<BracketAnchorKey, AnchorRect>> = {
      'PO-1': rect(0, 20, 256, 100),
      'PO-2': rect(0, 132, 256, 100),
      'PO-3': rect(0, 244, 256, 100),
      'PO-SUMMARY': rect(0, 360, 256, 170),
      'QF-1': rect(312, 20, 256, 100),
      'QF-2': rect(312, 136, 256, 100),
      'QF-3': rect(312, 268, 256, 100),
      'QF-4': rect(312, 384, 256, 100),
      'SF-1': rect(616, 78, 256, 100),
      'SF-2': rect(616, 326, 256, 100),
      FINAL: rect(920, 202, 256, 100), // centerY = 252 (exact midpoint of SF-1 128 & SF-2 376)
      '3RD': rect(920, 520, 256, 100), // cleanly below main SF -> FINAL flow
      PODIUM: rect(1224, 160, 240, 440), // spans both FINAL (252) and 3RD (570)
    };

    const paths = buildBracketConnectorPaths(anchors);

    expect(paths.map((item) => item.id)).toEqual([
      'po-to-summary',
      'qf-top-to-sf1',
      'qf-bottom-to-sf2',
      'sf-to-final',
      'final-to-podium',
      'third-to-podium',
    ]);

    const sfToFinal = paths.find((item) => item.id === 'sf-to-final');
    expect(sfToFinal?.d).toBe('M 872 128 H 896 M 872 376 H 896 M 896 128 V 376 M 896 252 H 920');

    const finalToPodium = paths.find((item) => item.id === 'final-to-podium');
    expect(finalToPodium?.d).toBe('M 1176 252 H 1224');

    const thirdToPodium = paths.find((item) => item.id === 'third-to-podium');
    expect(thirdToPodium?.d).toBe('M 1176 570 H 1224');
  });

  it('routes 3RD into the lower edge of PODIUM without crossing FINAL when 3RD sits below PODIUM', () => {
    const anchors: Partial<Record<BracketAnchorKey, AnchorRect>> = {
      FINAL: rect(920, 200, 256, 100), // centerY = 250
      '3RD': rect(920, 560, 256, 100), // centerY = 610 (below PODIUM bottom 510)
      PODIUM: rect(1224, 170, 240, 340), // top = 170, bottom = 510 -> maxTargetY = 486
    };

    const paths = buildBracketConnectorPaths(anchors);
    const finalPath = paths.find((item) => item.id === 'final-to-podium');
    const thirdPath = paths.find((item) => item.id === 'third-to-podium');

    expect(finalPath?.d).toBe('M 1176 250 H 1224');
    expect(thirdPath?.d).toBe('M 1176 610 H 1200 V 486 H 1224');
  });

  it('skips missing anchors gracefully when rendering a partial DOM measurement', () => {
    const paths = buildBracketConnectorPaths({
      'QF-1': rect(0, 0, 256, 100),
      'SF-1': rect(300, 50, 256, 100),
    });
    expect(paths).toEqual([]);
  });
});
