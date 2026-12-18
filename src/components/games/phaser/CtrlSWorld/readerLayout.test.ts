import { describe, it, expect } from 'vitest';
import { cutToTyped, placeReaderBlock } from './readerLayout';

describe('placing a passage in the reader', () => {
  it('puts a short passage a little above the middle of the canvas', () => {
    const place = placeReaderBlock({ textHeight: 42 });
    const middle = (place.top + place.bottom) / 2;
    expect(middle).toBeGreaterThanOrEqual(260);
    expect(middle).toBeLessThan(300);
  });

  it('stacks the chapter sigil above the passage and its art below, none touching', () => {
    const place = placeReaderBlock({ sigilHeight: 139, textHeight: 94, artHeight: 161 });
    expect(place.sigilY).toBe(place.top);
    expect(place.sigilY! + 139).toBeLessThan(place.textY);
    expect(place.textY + 94).toBeLessThan(place.artY!);
    expect(place.bottom).toBe(place.artY! + 161);
  });

  it('starts a block too tall to centre under the title band, not over it', () => {
    expect(placeReaderBlock({ textHeight: 500 }).top).toBe(88);
  });

  it('frames the words alone, so the brackets close above the art and open under the sigil', () => {
    // 94 + 20 + 160 centres on 276, so the words start at 139
    const withArt = placeReaderBlock({ textHeight: 94, artHeight: 160 });
    expect(withArt.frame).toEqual({ x: 124, y: 127, w: 552, h: 118 });
    expect(withArt.frame.y + withArt.frame.h).toBeLessThan(withArt.artY!);
    const withSigil = placeReaderBlock({ sigilHeight: 139, textHeight: 120 });
    expect(withSigil.frame.y).toBeGreaterThan(withSigil.sigilY! + 139);
  });

  it('keeps the frame on whole pixels when the browser measures a part of one', () => {
    const { frame } = placeReaderBlock({ sigilHeight: 138.86, textHeight: 120.08 });
    expect([frame.y, frame.h]).toEqual([284, 144]);
  });

  it('starts a half-typed word on the line it will end on, so it never jumps down', () => {
    const lines = ['In a world barely ', 'distinguishable from our own,'];
    expect(cutToTyped(lines, 'In a world barely dis')).toBe('In a world barely \ndis');
  });
});
