import type { Page } from '@playwright/test';
import { GAME_REGISTRY, type GameEntry } from '../../src/data/gameRegistry';
import type { RegistryId } from '../../src/lib/saveKeys';

type Step = (page: Page) => Promise<void>;

interface GameFacts {
  // the scene key whose test state means the player is in play
  playScene: string;
  // from the game's menu to its play scene
  beginPlay: Step;
  // one round of scripted play, repeated as long as a test needs
  play: Step;
}

export interface GameUnderTest extends GameEntry, GameFacts {
  id: RegistryId;
}

const pressEnter: Step = async (page) => {
  await page.keyboard.press('Enter');
};

const tap = async (page: Page, key: string, ms: number): Promise<void> => {
  await page.keyboard.press(key);
  await page.waitForTimeout(ms);
};

const hold = async (page: Page, key: string, ms: number): Promise<void> => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};

// copied from each playthrough spec's beginPlay and scoreLoop
export const GAME_FACTS: Record<RegistryId, GameFacts> = {
  'ctrl-s-world': {
    playScene: 'CtrlSNarrativeScene',
    beginPlay: async (p) => {
      await p.keyboard.press('Enter');
      // waits for the hub, where the spec's fixed 1.5 s missed it once
      await p.waitForFunction(() => document.body.dataset.gameReady === 'CtrlSChapterHubScene');
      await tap(p, 'Enter', 500);
    },
    play: async (p) => { await tap(p, 'Space', 1_000); },
  },
  'snake-classic': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await tap(p, 'ArrowDown', 200); await tap(p, 'ArrowRight', 200); },
  },
  'vortex-pong': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await hold(p, 'ArrowDown', 250); await hold(p, 'ArrowUp', 250); },
  },
  'matrix-cloud': {
    playScene: 'GameScene',
    // the bird hovers until a flap: wait for the count, flap through it
    beginPlay: async (p) => {
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => ((window as unknown as { __PHASER_GAME_STATE__?: { introLeft?: number } }).__PHASER_GAME_STATE__?.introLeft ?? 0) > 0);
      await p.keyboard.press('Space');
    },
    play: async (p) => { await tap(p, 'Space', 250); },
  },
  'matrix-invaders': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => {
      await tap(p, 'ArrowLeft', 150); await tap(p, 'Space', 150);
      await tap(p, 'ArrowRight', 150); await tap(p, 'Space', 150);
    },
  },
  'metris': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await tap(p, 'Space', 300); },
  },
  'matrix-frogger': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await tap(p, 'ArrowUp', 300); },
  },
  'neo-jump': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await tap(p, 'ArrowRight', 150); await tap(p, 'Space', 300); },
  },
  'agent-chase': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => {
      await tap(p, 'ArrowRight', 250); await tap(p, 'ArrowDown', 250);
      await tap(p, 'ArrowLeft', 250); await tap(p, 'ArrowUp', 250);
    },
  },
  'rhythm-hacker': {
    playScene: 'GameScene',
    beginPlay: async (p) => { await tap(p, 'Enter', 500); await tap(p, 'Enter', 5_500); },
    play: async (p) => {
      for (const k of ['q', 'w', 'o', 'p']) await tap(p, k, 180);
    },
  },
  'cloud-jumper': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await tap(p, 'ArrowRight', 150); await tap(p, 'Space', 300); },
  },
  'code-breaker': {
    playScene: 'GameScene',
    beginPlay: pressEnter,
    play: async (p) => { await hold(p, 'ArrowRight', 200); await hold(p, 'ArrowLeft', 200); },
  },
};

export const GAMES: GameUnderTest[] = GAME_REGISTRY.map((entry) => {
  const id = entry.id as RegistryId;
  return { ...entry, id, ...GAME_FACTS[id] };
});
