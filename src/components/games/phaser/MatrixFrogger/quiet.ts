import Phaser from 'phaser';

// a stream of its own, so the Texts made quietly never share a key
let own = 1;
const ownRandom = (): number => {
  own = (own * 16807) % 2147483647;
  return own / 2147483647;
};

// the draws old Texts took, for an event that makes none now
export const burn = (texts: number): void => {
  for (let i = 0; i < texts; i++) Phaser.Utils.String.UUID();
};

// a Text takes a UUID of draws; the seeded traffic counts on the old ones
export const quietly = <T>(make: () => T, oldTexts: number): T => {
  const real = Math.random;
  Math.random = ownRandom;
  try {
    return make();
  } finally {
    Math.random = real;
    burn(oldTexts);
  }
};
