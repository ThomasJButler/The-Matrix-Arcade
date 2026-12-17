import type { RegistryId } from '../../src/lib/saveKeys';

export interface KnownFailure {
  game: RegistryId;
  fault: string;
  reason: string;
}

const notOnDisk = (game: RegistryId, key: string, path: string): KnownFailure => ({
  game,
  fault: `console error: Failed to process file: %s "%s" image ${key}`,
  reason: `${path} is not on disk; it stops loading at ${game}'s turn`,
});

// a line goes when its game's turn fixes it; smoke fails on a stale line
export const KNOWN_FAILURES: KnownFailure[] = [
  notOnDisk('ctrl-s-world', 'portrait-protagonist', 'public/assets/ctrl-s/portraits/protagonist-idle.png'),
  notOnDisk('ctrl-s-world', 'portrait-protagonist-action', 'public/assets/ctrl-s/portraits/protagonist-action.png'),
  notOnDisk('ctrl-s-world', 'portrait-protagonist-attack', 'public/assets/ctrl-s/portraits/protagonist-attack.png'),
  notOnDisk('ctrl-s-world', 'portrait-protagonist-idle2', 'public/assets/ctrl-s/portraits/protagonist-idle-2.png'),
  notOnDisk('ctrl-s-world', 'bg-cyberpunk-city', 'public/assets/ctrl-s/backgrounds/cyberpunk-city-1.png'),
  notOnDisk('ctrl-s-world', 'bg-cyberpunk-city-mid', 'public/assets/ctrl-s/backgrounds/cyberpunk-city-mid.png'),
  notOnDisk('ctrl-s-world', 'bg-hub-node', 'public/assets/ctrl-s/backgrounds/hub-node-1.png'),
  notOnDisk('ctrl-s-world', 'icon-checkmark', 'public/assets/ctrl-s/icons/checkmark.png'),
  notOnDisk('ctrl-s-world', 'icon-star', 'public/assets/ctrl-s/icons/star.png'),
  notOnDisk('ctrl-s-world', 'icon-network-node', 'public/assets/ctrl-s/icons/network-node.png'),
  notOnDisk('cloud-jumper', 'cloud_base', 'public/assets/Treasure Hunters/Palm Tree Island/Sprites/Background/Big Clouds.png'),
];
