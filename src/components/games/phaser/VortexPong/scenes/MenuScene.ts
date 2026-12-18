/**
 * Vortex Pong — Menu Scene
 */

import Phaser from 'phaser';
import { MenuScene } from '../../../../../lib/phaser/scenes/MenuScene';
import { SCENE_KEYS } from '../../../../../lib/phaser/types';
import { button, type UiButton } from '@/lib/phaser/ui/button';
import { TOKENS } from '@/lib/phaser/ui/tokens';
import {
  type DifficultyTier,
  DIFFICULTY_TIERS,
  cycleDifficulty,
  readStoredDifficulty,
  writeStoredDifficulty,
} from '../config';

export const DIFFICULTY_REGISTRY_KEY = 'vortexPong.difficulty';

export class VortexPongMenuScene extends MenuScene {
  private difficulty: DifficultyTier = 'normal';
  private difficultyButton?: UiButton;

  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'VORTEX PONG',
      subtitle: 'Battle a ruthless AI in hypnotic pong!',
      gameScene: SCENE_KEYS.GAME,
    });
  }

  create(): void {
    super.create();

    this.difficulty = readStoredDifficulty();
    this.registry.set(DIFFICULTY_REGISTRY_KEY, this.difficulty);

    const width = Number(this.game.config.width);
    const height = Number(this.game.config.height);
    const centerX = width / 2;

    // the stack ends above 0.70h, so it never meets START at 0.75h
    this.createMatrixText(
      centerX,
      height * 0.49,
      'Arrow keys / WASD / Mouse: Move paddle',
      10,
    );
    this.createMatrixText(
      centerX,
      height * 0.535,
      'Collect power-ups | First to 10 wins!',
      10,
    );

    this.createMatrixText(centerX, height * 0.6, 'DIFFICULTY', 10, TOKENS.accent);
    this.difficultyButton = button(this, {
      kind: 'secondary',
      x: centerX,
      y: height * 0.66,
      w: 200,
      h: 28,
      label: this.difficultyLabel(),
      onClick: () => this.cycleDifficulty(),
    });
    this.waitForKeyboard(() => {
      this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT).on('down', () => this.cycleDifficulty(-1));
      this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT).on('down', () => this.cycleDifficulty(1));
    });
  }

  // the arrows in the label are the keys that change it
  private difficultyLabel(): string {
    return `< ${DIFFICULTY_TIERS[this.difficulty].label} >`;
  }

  /**
   * Test-visible so the Phaser mock suite can exercise cycle + persistence
   * without synthesising pointer events.
   */
  cycleDifficulty(step: 1 | -1 = 1): DifficultyTier {
    this.difficulty = cycleDifficulty(this.difficulty, step);
    this.registry.set(DIFFICULTY_REGISTRY_KEY, this.difficulty);
    writeStoredDifficulty(this.difficulty);
    this.difficultyButton?.setLabel(this.difficultyLabel());
    this.playSound('menu');
    return this.difficulty;
  }

  /**
   * Exposed so tests can assert the currently-selected tier without prodding
   * at internal state.
   */
  getDifficulty(): DifficultyTier {
    return this.difficulty;
  }
}
