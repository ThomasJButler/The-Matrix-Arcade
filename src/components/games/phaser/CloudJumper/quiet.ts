import Phaser from 'phaser';

// a stream of its own, so the Texts made quietly never share a key
let own = 1;
const ownRandom = (): number => {
  own = (own * 16807) % 2147483647;
  return own / 2147483647;
};

// A Text takes one UUID of Math.random draws, and in test mode those draws
// are the seeded stream the clouds follow. Build what the scene now shows
// from a stream of its own, then take the draws the old Texts took, so the
// same seed still gives the same clouds.
export const quietly = <T>(make: () => T, oldTexts: number): T => {
  const real = Math.random;
  Math.random = ownRandom;
  try {
    return make();
  } finally {
    Math.random = real;
    for (let i = 0; i < oldTexts; i++) Phaser.Utils.String.UUID();
  }
};
