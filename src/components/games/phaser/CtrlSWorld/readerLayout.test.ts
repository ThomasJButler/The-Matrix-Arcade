import { describe, it, expect } from 'vitest';
import { placeReaderBlock } from './readerLayout';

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
});
