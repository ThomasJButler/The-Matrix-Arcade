/**
 * Agent Chase - Boot Scene
 *
 * Loads the fruit with a Matrix-themed loading screen and draws the rest
 * of the game's textures (look.ts).
 */

import { BootScene } from '../../../../../lib/phaser/scenes/BootScene';
import { SCENE_KEYS } from '../../../../../lib/phaser/types';
import { GAME_CONFIG } from '../config';
import { drawLook } from '../look';

// only the fruit is loaded; look.ts draws the rest on the tokens
const SPRITE_ASSETS: Array<{ key: string; path: string }> = [
  { key: 'fruit_cherry', path: 'assets/agent-chase/fruit_cherry.png' },
  { key: 'fruit_strawberry', path: 'assets/agent-chase/fruit_strawberry.png' },
  { key: 'fruit_orange', path: 'assets/agent-chase/fruit_orange.png' },
  { key: 'fruit_apple', path: 'assets/agent-chase/fruit_apple.png' },
  { key: 'fruit_grape', path: 'assets/agent-chase/fruit_grape.png' },
  { key: 'fruit_banana', path: 'assets/agent-chase/fruit_banana.png' },
];

export class AgentChaseBootScene extends BootScene {
  constructor() {
    super({
      key: SCENE_KEYS.BOOT,
      nextScene: SCENE_KEYS.MENU,
    });
  }

  protected loadCommonAssets(): void {
    for (const { key, path } of SPRITE_ASSETS) {
      this.load.image(key, path);
    }
  }

  create(): void {
    // false turns the player by angle, as the drawn fallback did
    this.game.registry.set('spriteMode', false);
    if (this.textures.exists('fruit_cherry')) this.resizeFruitToGameSize();

    drawLook(this, GAME_CONFIG.PLAYER.SIZE, GAME_CONFIG.TILE_SIZE);
    this.createFruitTextures();

    super.create();
  }

  private resizeFruitToGameSize(): void {
    const fs = 20;
    for (const key of ['fruit_cherry', 'fruit_strawberry', 'fruit_orange', 'fruit_apple', 'fruit_grape', 'fruit_banana']) {
      this.resizeLoadedSprite(key, fs, fs);
    }
  }

  private resizeLoadedSprite(key: string, width: number, height: number): void {
    try {
      if (!this.textures.exists(key)) return;
      const source = this.textures.get(key).getSourceImage() as HTMLImageElement;
      if (source.width === width && source.height === height) return;

      this.textures.remove(key);
      const canvas = this.textures.createCanvas(key, width, height);
      if (!canvas) return;
      const ctx = canvas.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source, 0, 0, width, height);
      canvas.refresh();
    } catch {
      // Sprite resize failed — procedural fallback will handle this texture
    }
  }

  private createFruitTextures(): void {
    const fruits = ['cherry', 'strawberry', 'orange', 'apple', 'grape', 'banana'];
    const colors = [0xff0000, 0xff0066, 0xff8800, 0x00ff00, 0x9900ff, 0xffff00];

    fruits.forEach((fruit, index) => {
      const key = `fruit_${fruit}`;
      if (this.textures.exists(key)) return;
      const g = this.add.graphics();
      g.fillStyle(colors[index], 1);
      g.fillCircle(10, 10, 8);
      g.fillStyle(0x00ff00, 1);
      g.fillRect(8, 2, 4, 4);
      g.generateTexture(key, 20, 20);
      g.destroy();
    });
  }
}
