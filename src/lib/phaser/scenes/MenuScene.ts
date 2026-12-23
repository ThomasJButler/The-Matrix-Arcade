/**
 * MenuScene - Base menu scene with Matrix theme
 *
 * Shows title, start button, and matrix rain background.
 * Override for game-specific menu options.
 */

import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { SCENE_KEYS, MATRIX_COLORS } from '../types';
import { button } from '../ui/button';
import { TOKENS } from '../ui/tokens';

export interface MenuSceneConfig {
  /** Scene key for this menu scene */
  key?: string;
  /** Game title to display */
  title?: string;
  /** Subtitle or instructions */
  subtitle?: string;
  /** Scene to start on play */
  gameScene?: string;
}

export class MenuScene extends BaseScene {
  protected override allowPause = false;
  protected title: string;
  protected subtitle: string;
  protected gameScene: string;
  protected rainGroup?: Phaser.GameObjects.Group;

  constructor(config?: MenuSceneConfig) {
    super(config?.key ?? SCENE_KEYS.MENU);
    this.title = config?.title ?? 'GAME';
    this.subtitle = config?.subtitle ?? 'Press ENTER or click START';
    this.gameScene = config?.gameScene ?? SCENE_KEYS.GAME;
  }

  create(): void {
    this.createMatrixBackground();
    this.rainGroup = this.addMatrixRain(30);

    const width = Number(this.game.config.width);
    const height = Number(this.game.config.height);
    const centerX = width / 2;

    // Title
    this.createMatrixText(centerX, height * 0.25, this.title, 32);

    // Subtitle
    this.createMatrixText(centerX, height * 0.4, this.subtitle, 12, TOKENS.accent);

    // Start button — dropped from 0.60 → shared BaseScene ratio (R83.G4) so the
    // button stops overlapping the conventional 0.52–0.64 instruction band
    // that subclasses stack above it via createMatrixText.
    this.createStartButton(centerX, height * BaseScene.MENU_START_BUTTON_Y_RATIO);

    // Controls info — pushed lower in tandem so the button still has breathing
    // room below it (especially at 400-px canvas heights like Snake).
    this.createMatrixText(
      centerX,
      height * BaseScene.MENU_CONTROLS_HINT_Y_RATIO,
      'ESC: Exit  P: Pause  M: Mute',
      10,
      MATRIX_COLORS.PRIMARY_HEX
    ).setAlpha(0.3);

    // Keyboard input
    this.setupMenuInput();

    // Common inputs (ESC, P, M)
    this.setupCommonInputs();
  }

  update(_time: number, delta: number): void {
    if (this.rainGroup) {
      this.updateMatrixRain(this.rainGroup, delta);
    }
    this.exposeTestState({});
  }

  /**
   * Create interactive start button
   */
  protected createStartButton(x: number, y: number): Phaser.GameObjects.Container {
    const start = button(this, { kind: 'primary', x, y, w: 200, h: 40, label: 'START', onClick: () => this.startGame() });
    // tab gives START keyboard focus, which shows its hover frame
    this.waitForKeyboard(() => {
      this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.TAB).on('down', () => start.setFocused(true));
    });
    return start;
  }

  /**
   * Set up keyboard input for menu
   */
  protected setupMenuInput(): void {
    this.waitForKeyboard(() => {
      if (!this.input.keyboard) return;

      const enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      enterKey.on('down', () => this.startGame());

      const spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      spaceKey.on('down', () => this.startGame());
    });
  }

  shutdown(): void {
    this.rainGroup?.destroy(true);
    this.rainGroup = undefined;
    if (this.input.keyboard) {
      this.input.keyboard.removeAllKeys(true);
    }
    super.shutdown();
  }

  /**
   * Start the game
   */
  protected startGame(): void {
    this.playSound('menu');
    this.scene.start(this.gameScene);
  }
}
