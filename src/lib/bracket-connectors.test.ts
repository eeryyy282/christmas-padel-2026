import { describe, expect, it } from 'vitest';
import {
  buildBracketConnectorPaths,
  buildPairToTargetPath,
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

describe('bracket SVG connector geometry — 4-Column Direct 8-Team Bracket', () => {
  it('connects two symmetrical source cards cleanly into a centered target card', () => {
    const qf1 = rect(0, 0, 240, 100); // centerY = 50
    const qf2 = rect(0, 120, 240, 100); // centerY = 170
    const sf1 = rect(288, 60, 240, 100); // centerY = 110, xMid = 264

    const path = buildPairToTargetPath('qf-top-to-sf1', qf1, qf2, sf1);

    expect(path.id).toBe('qf-top-to-sf1');
    expect(path.d).toBe('M 240 50 H 264 M 240 170 H 264 M 264 50 V 170 M 264 110 H 288');
  });

  it('attaches cleanly to the exact target left-center even when cards have asymmetrical heights', () => {
    const sf1 = rect(288, 40, 240, 140); // right = 528, centerY = 110
    const sf2 = rect(288, 260, 240, 100); // right = 528, centerY = 310
    const grandFinal = rect(576, 40, 240, 120); // left = 576, centerY = 100 (< sf1 centerY)

    const path = buildPairToTargetPath('sf-to-final', sf1, sf2, grandFinal);

    expect(path.d).toBe('M 528 110 H 552 M 528 310 H 552 M 552 100 V 310 M 552 100 H 576');
  });

  it('builds all 5 progression paths for the 4-column 8-team bracket without crossing lines', () => {
    const anchors: Partial<Record<BracketAnchorKey, AnchorRect>> = {
      'QF-1': rect(0, 20, 240, 100),
      'QF-2': rect(0, 136, 240, 100),
      'QF-3': rect(0, 268, 240, 100),
      'QF-4': rect(0, 384, 240, 100),
      'SF-1': rect(288, 78, 240, 100),
      'SF-2': rect(288, 326, 240, 100),
      FINAL: rect(576, 202, 240, 100), // centerY = 252
      '3RD': rect(576, 520, 240, 100), // centerY = 570
      PODIUM: rect(864, 160, 240, 440), // spans both FINAL (252) and 3RD (570)
    };

    const paths = buildBracketConnectorPaths(anchors);

    expect(paths.map((item) => item.id)).toEqual([
      'qf-top-to-sf1',
      'qf-bottom-to-sf2',
      'sf-to-final',
      'final-to-podium',
      'third-to-podium',
    ]);

    const sfToFinal = paths.find((item) => item.id === 'sf-to-final');
    expect(sfToFinal?.d).toBe('M 528 128 H 552 M 528 376 H 552 M 552 128 V 376 M 552 252 H 576');

    const finalToPodium = paths.find((item) => item.id === 'final-to-podium');
    expect(finalToPodium?.d).toBe('M 816 252 H 864');

    const thirdToPodium = paths.find((item) => item.id === 'third-to-podium');
    expect(thirdToPodium?.d).toBe('M 816 570 H 864');
  });

  it('routes 3RD into the lower edge of PODIUM without crossing FINAL when 3RD sits below PODIUM', () => {
    const anchors: Partial<Record<BracketAnchorKey, AnchorRect>> = {
      FINAL: rect(576, 200, 240, 100), // centerY = 250
      '3RD': rect(576, 560, 240, 100), // centerY = 610 (below PODIUM bottom 510)
      PODIUM: rect(864, 170, 240, 340), // top = 170, bottom = 510 -> maxTargetY = 486
    };

    const paths = buildBracketConnectorPaths(anchors);
    const finalPath = paths.find((item) => item.id === 'final-to-podium');
    const thirdPath = paths.find((item) => item.id === 'third-to-podium');

    expect(finalPath?.d).toBe('M 816 250 H 864');
    expect(thirdPath?.d).toBe('M 816 610 H 840 V 486 H 864');
  });

  it('skips missing anchors gracefully when rendering a partial DOM measurement', () => {
    const paths = buildBracketConnectorPaths({
      'QF-1': rect(0, 0, 240, 100),
      'SF-1': rect(288, 50, 240, 100),
    });
    expect(paths).toEqual([]);
  });
});
