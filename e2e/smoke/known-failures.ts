import type { RegistryId } from '../../src/lib/saveKeys';

export interface KnownFailure {
  game: RegistryId;
  fault: string;
  reason: string;
}

// a line goes when its game's turn fixes it; smoke fails on a stale line
export const KNOWN_FAILURES: KnownFailure[] = [];
