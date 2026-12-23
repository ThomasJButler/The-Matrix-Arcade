import { describe, expect, it } from 'vitest';
import { fitsFrame, sameBox } from './canvas-fit';

describe('a frame box that has not moved', () => {
  it('a frame that drifted 0.1 px with the scroll has not moved', () => {
    expect(sameBox({ x: 122.7, y: 98.1, width: 1034.7, height: 582 }, { x: 122.7, y: 98, width: 1034.7, height: 582 })).toBe(true);
  });

  it('a frame nudged 0.8 px as the dashbar takes the wheel\'s place has not moved', () => {
    expect(sameBox({ x: 122.7, y: 98.2, width: 1034.7, height: 582 }, { x: 122.7, y: 97.4, width: 1034.7, height: 582 })).toBe(true);
  });

  it('a frame still growing by 1.6 px a frame has moved', () => {
    expect(sameBox({ x: 122.7, y: 98.2, width: 1034.7, height: 582 }, { x: 123.5, y: 94.3, width: 1033.1, height: 582 })).toBe(false);
  });
});

// boxes measured in Chromium and WebKit at 1280x800 on 18 Dec 2026
describe('a canvas that fits its frame', () => {
  it('a 16:9 game that fills its frame fits', () => {
    expect(fitsFrame({ x: 122.7, y: 98, width: 1034.7, height: 582 }, { x: 122.7, y: 98, width: 1034.7, height: 582 })).toBe(true);
  });

  it('a canvas sized for the frame mid-grow does not fit the grown frame', () => {
    expect(fitsFrame({ x: 276.7, y: 204.1, width: 656.4, height: 369.2 }, { x: 122.7, y: 204.1, width: 1034.7, height: 582 })).toBe(false);
  });

  it('the small canvas at the left that Safari showed does not fit', () => {
    expect(fitsFrame({ x: 399, y: 345, width: 156, height: 87.8 }, { x: 399, y: 345, width: 482, height: 582 })).toBe(false);
  });

  it('a tall game, full height and centred across, fits', () => {
    expect(fitsFrame({ x: 406.7, y: 98, width: 465.6, height: 582 }, { x: 122.7, y: 98, width: 1034.7, height: 582 })).toBe(true);
  });
});
