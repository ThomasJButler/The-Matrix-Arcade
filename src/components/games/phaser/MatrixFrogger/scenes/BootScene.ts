/**
 * Matrix Frogger - Boot Scene
 *
 * Loads all game assets with Matrix-themed loading screen.
 */

import { BootScene } from '../../../../../lib/phaser/scenes/BootScene';
import { SCENE_KEYS } from '../../../../../lib/phaser/types';
import { COLOUR, drawArt } from '../look';

export class FroggerBootScene extends BootScene {
  constructor() {
    super({
      key: SCENE_KEYS.BOOT,
      nextScene: SCENE_KEYS.MENU,
    });
  }

  preload(): void {
    super.preload();

    this.load.image('fly_sprite', '/assets/matrix-frogger/fly.png');

    // Load flower ground tiles for safe zones (16x16 pixel art)
    this.load.image('flower_ground_1', '/assets/matrix-frogger/flower_ground_1.png');
    this.load.image('flower_ground_2', '/assets/matrix-frogger/flower_ground_2.png');

    // Load enemy sprites (64x64 robot pack — replaces procedural fallbacks)
    this.load.image('enemy_agent', '/assets/matrix-frogger/agent_smith.png');
    this.load.image('enemy_sentinel', '/assets/matrix-frogger/sentinel.png');
  }

  create(): void {
    // the art is drawn first, so sprite mode finds the drawn Neo
    drawArt(this);
    const frogSpritesLoaded = this.textures.exists('frog_idle') && this.textures.exists('frog_hop');
    this.game.registry.set('frogSpriteMode', frogSpritesLoaded);

    const neoSpritesLoaded = this.textures.exists('neo_idle') && this.textures.exists('neo_hop');
    this.game.registry.set('neoSpriteMode', neoSpritesLoaded);

    this.createEnemyTextures();
    this.createRoadDashTexture();
    super.create();
  }

  private createRoadDashTexture(): void {
    const g = this.add.graphics();
    g.fillStyle(COLOUR.secondary, 0.8);
    for (let x = 0; x < 128; x += 40) {
      g.fillRect(x, 0, 20, 4);
    }
    g.generateTexture('road_dashes', 128, 4);
    g.destroy();
  }

  /**
   * Create procedural fallback textures for enemy sprites.
   * Used when no external sprite sheet is available.
   */
  private createEnemyTextures(): void {
    // Agent enemy — humanoid silhouette in the danger colour
    if (!this.textures.exists('enemy_agent')) {
      const agent = this.add.graphics();
      agent.fillStyle(COLOUR.error, 1);
      agent.fillRect(6, 0, 12, 12);  // head
      agent.fillRect(4, 12, 16, 18); // body
      agent.fillRect(2, 30, 8, 14);  // left leg
      agent.fillRect(14, 30, 8, 14); // right leg
      agent.fillStyle(COLOUR.light, 1);
      agent.fillRect(8, 3, 8, 6);    // face highlight
      agent.generateTexture('enemy_agent', 24, 44);
      agent.destroy();
    }

    // Sentinel enemy — mechanical shape in the danger colour
    if (!this.textures.exists('enemy_sentinel')) {
      const sentinel = this.add.graphics();
      sentinel.fillStyle(COLOUR.error, 1);
      sentinel.fillCircle(16, 12, 10); // body core
      sentinel.fillStyle(COLOUR.light, 1);
      sentinel.fillCircle(16, 12, 6);  // inner glow
      sentinel.fillStyle(COLOUR.error, 1);
      sentinel.fillRect(10, 22, 4, 10); // tentacle 1
      sentinel.fillRect(18, 22, 4, 10); // tentacle 2
      sentinel.fillRect(6, 20, 4, 8);   // tentacle 3
      sentinel.fillRect(22, 20, 4, 8);  // tentacle 4
      sentinel.generateTexture('enemy_sentinel', 32, 32);
      sentinel.destroy();
    }
  }
}
