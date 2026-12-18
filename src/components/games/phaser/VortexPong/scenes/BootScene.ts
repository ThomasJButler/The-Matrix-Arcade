import { BootScene } from '../../../../../lib/phaser/scenes/BootScene';
import { SCENE_KEYS, MATRIX_COLORS } from '../../../../../lib/phaser/types';
import { GAME_CONFIG, POWERUP_DEFS, type PowerUpType } from '../config';
import { TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { loadHeld } from '@/lib/phaser/held-art';

// pickups are drawn on the tokens; the motion ball was never drawn
const SPRITE_ASSETS: Array<{ key: string; path: string }> = [
  { key: 'paddle_player', path: 'assets/vortex-pong/paddle_player.png' },
  { key: 'paddle_ai', path: 'assets/vortex-pong/paddle_ai.png' },
  { key: 'ball', path: 'assets/vortex-pong/ball.png' },
  { key: 'ball_multi', path: 'assets/vortex-pong/ball_multi.png' },
  { key: 'board', path: 'assets/vortex-pong/board.png' },
];

// free-pack art this checkout may not have; the game draws its own without
const HELD_FILES = [{ key: 'vortex_sparks', path: 'vortex-pong/sparks.png', frame: 48 }];

export class VortexPongBootScene extends BootScene {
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
    loadHeld(this, HELD_FILES);
  }

  create(): void {
    this.createPaddleTextures();
    this.createBallTexture();
    this.createPowerUpTextures();
    super.create();
  }

  private createPaddleTextures(): void {
    const { WIDTH, HEIGHT } = GAME_CONFIG.PADDLE;

    if (!this.textures.exists('paddle_player')) {
      const pg = this.make.graphics({ x: 0, y: 0 });
      pg.fillStyle(0x00ff00, 1);
      pg.fillRoundedRect(0, 0, WIDTH, HEIGHT, 3);
      pg.lineStyle(1, MATRIX_COLORS.MEDIUM_GREEN, 0.6);
      pg.strokeRoundedRect(0, 0, WIDTH, HEIGHT, 3);
      pg.generateTexture('paddle_player', WIDTH, HEIGHT);
      pg.destroy();
    }

    if (!this.textures.exists('paddle_ai')) {
      const ag = this.make.graphics({ x: 0, y: 0 });
      ag.fillStyle(0x00bb00, 1);
      ag.fillRoundedRect(0, 0, WIDTH, HEIGHT, 3);
      ag.lineStyle(1, MATRIX_COLORS.FOREST_GREEN, 0.6);
      ag.strokeRoundedRect(0, 0, WIDTH, HEIGHT, 3);
      ag.generateTexture('paddle_ai', WIDTH, HEIGHT);
      ag.destroy();
    }
  }

  private createBallTexture(): void {
    if (this.textures.exists('ball')) return;

    const r = GAME_CONFIG.BALL.RADIUS;
    const size = r * 2 + 4;
    const center = size / 2;

    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x00ff00, 1);
    g.fillCircle(center, center, r);
    g.fillStyle(toNumber(TOKENS.light), 0.6);
    g.fillCircle(center - 1, center - 1, r * 0.4);
    g.generateTexture('ball', size, size);
    g.destroy();
  }

  private createPowerUpTextures(): void {
    // the ring is the catch radius, so what you see is what you can take
    const radius = GAME_CONFIG.POWERUP.COLLISION_RADIUS;
    const size = 32;
    const c = size / 2;
    const marks: Record<PowerUpType, (g: Phaser.GameObjects.Graphics) => void> = {
      bigger_paddle: (g) => g.fillRect(c - 2, c - 7, 4, 14),
      slower_ball: (g) => g.lineStyle(2, POWERUP_DEFS.slower_ball.color, 1).strokeCircle(c, c, 4),
      score_multiplier: (g) => g.lineStyle(3, POWERUP_DEFS.score_multiplier.color, 1).lineBetween(c - 4, c - 4, c + 4, c + 4).lineBetween(c - 4, c + 4, c + 4, c - 4),
      multi_ball: (g) => g.fillCircle(c, c - 4, 2.5).fillCircle(c - 4, c + 3, 2.5).fillCircle(c + 4, c + 3, 2.5),
    };

    for (const [type, def] of Object.entries(POWERUP_DEFS) as Array<[PowerUpType, { color: number }]>) {
      if (this.textures.exists(`powerup_${type}`)) continue;

      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(def.color, 0.15);
      g.fillCircle(c, c, radius);
      g.lineStyle(2, def.color, 1);
      g.strokeCircle(c, c, radius);
      g.fillStyle(def.color, 1);
      marks[type](g);
      g.generateTexture(`powerup_${type}`, size, size);
      g.destroy();
    }
  }
}
