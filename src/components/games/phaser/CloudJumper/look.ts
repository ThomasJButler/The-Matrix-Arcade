import { TOKENS, toNumber } from '@/lib/phaser/ui/tokens';

export type CloudKind = 'normal' | 'moving' | 'disappearing' | 'storm';

// each kind of cloud on its own token: the pale art takes the tint whole
export const CLOUD_TINTS: Record<CloudKind, number> = {
  normal: toNumber(TOKENS.light),
  moving: toNumber(TOKENS.accent),
  disappearing: toNumber(TOKENS.warning),
  storm: toNumber(TOKENS.error),
};

// what the menu calls each kind, and what it does
export const CLOUD_NAMES: Record<CloudKind, string> = {
  normal: 'SAFE',
  moving: 'MOVES',
  disappearing: 'FADES',
  storm: 'STORM',
};

// the backdrop is felt, never read: a green tint at 0.15 or less
export const BACKDROP_ALPHA = 0.12;

// what a pickup is called on the news plate
export type PickupKind = 'star' | 'gem' | 'coin';

export const PICKUP_NAMES: Record<PickupKind, string> = { star: 'STAR', gem: 'GEM', coin: 'COIN' };
