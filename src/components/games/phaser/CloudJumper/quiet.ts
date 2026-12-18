import Phaser from 'phaser';

// a stream of its own, so the Texts made quietly never share a key
let own = 1;
const ownRandom = (): number => {
  own = (own * 16807) % 2147483647;
  return own / 2147483647;
};

// a Text takes a UUID of draws; the seeded clouds count on the old ones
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
