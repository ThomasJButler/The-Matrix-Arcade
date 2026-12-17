import type { RegistryId } from '../../src/lib/saveKeys';

export type State = 'any' | 'menu' | 'play' | 'game over' | 'high-score entry';

export interface KnownGlitch {
  game: RegistryId;
  state: State;
  fault: string;
  reason: string;
}

const missing = (key: string): string => `console error: Failed to process file: %s "%s" image ${key}`;
const CTRL_S_MISSING = [
  'portrait-protagonist', 'portrait-protagonist-action', 'portrait-protagonist-attack', 'portrait-protagonist-idle2',
  'bg-cyberpunk-city', 'bg-cyberpunk-city-mid', 'bg-hub-node', 'icon-checkmark', 'icon-star', 'icon-network-node',
];

// a line goes at its game's turn; the glitch run fails on a stale line
export const KNOWN_GLITCHES: KnownGlitch[] = [
  ...CTRL_S_MISSING.map((key): KnownGlitch => ({
    game: 'ctrl-s-world',
    state: 'any',
    fault: missing(key),
    reason: 'CtrlSWorld loads art that is not in public/; the map drops these loads at its turn',
  })),
  {
    game: 'cloud-jumper',
    state: 'any',
    fault: missing('cloud_base'),
    reason: 'BootScene loads a cloud_base image that is not in public/; its turn swaps the art',
  },
  ...['LEVEL', 'LINES', 'COMBO'].map((label): KnownGlitch => ({
    game: 'metris',
    state: 'play',
    fault: `text over text in GameScene: "#" and "${label}"`,
    reason: 'the stat value above runs into the next label; its turn puts the stats on plates',
  })),
  {
    game: 'neo-jump',
    state: 'menu',
    fault: 'text over text in MenuScene: "↑ / W" and "JETPACK"',
    reason: 'the controls list prints the arrow key against its action (Tom saw it); its turn fixes the menu',
  },
  {
    game: 'code-breaker',
    state: 'menu',
    fault: 'text over text in MenuScene: "Break Through the Firewall" and "HOW TO PLAY"',
    reason: 'the subtitle sits on the HOW TO PLAY heading; its turn fixes the menu',
  },
  ...(['matrix-frogger', 'neo-jump', 'code-breaker'] as const).map((game): KnownGlitch => ({
    game,
    state: 'menu',
    fault: 'colours outside the palette in MenuScene',
    reason: 'the menu draws in MATRIX_COLORS cyan #00ffff, not the accent token; its turn moves it to tokens',
  })),
];
