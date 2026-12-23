import { BootScene } from '@/lib/phaser/scenes/BootScene';
import { SCENE_KEYS, MATRIX_COLORS } from '@/lib/phaser/types';
import { loadHeld } from '@/lib/phaser/held-art';
import { TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { GAME_CONFIG, POWERUP_DEFS, BOSS_DEFS, type PowerUpType, type BossType } from '../config';
import { SMOKE } from '../hud';

// free-pack art this checkout may lack; the game plays the same without
const HELD_FILES = [{ key: SMOKE, path: 'matrix-cloud/smoke.png', frame: 48 }];

const ERROR = toNumber(TOKENS.error);
const LIGHT = toNumber(TOKENS.light);
const WARNING = toNumber(TOKENS.warning);
const DARK = toNumber(TOKENS.dark);

const SPRITE_ASSETS = [
  { key: 'bird_sprite', path: 'assets/matrix-cloud/bird.png', type: 'spritesheet' as const, frameWidth: 16, frameHeight: 16 },
  { key: 'pipe_sprite', path: 'assets/matrix-cloud/pipe.png', type: 'image' as const },
  { key: 'pipe_cap_sprite', path: 'assets/matrix-cloud/pipe-cap.png', type: 'image' as const },
  { key: 'bg_city', path: 'assets/matrix-cloud/bg_city.png', type: 'image' as const },
  { key: 'ground_tile', path: 'assets/matrix-cloud/ground_simple.png', type: 'image' as const },
];

export class MatrixCloudBootScene extends BootScene {
  constructor() {
    super({ key: SCENE_KEYS.BOOT, nextScene: SCENE_KEYS.MENU });
  }

  protected loadCommonAssets(): void {
    for (const asset of SPRITE_ASSETS) {
      if (asset.type === 'spritesheet') {
        this.load.spritesheet(asset.key, asset.path, {
          frameWidth: asset.frameWidth!,
          frameHeight: asset.frameHeight!,
        });
      } else {
        this.load.image(asset.key, asset.path);
      }
    }
    loadHeld(this, HELD_FILES);
  }

  create(): void {
    const spritesLoaded = this.textures.exists('bird_sprite');
    this.game.registry.set('spriteMode', spritesLoaded);

    if (spritesLoaded) {
      this.anims.create({
        key: 'bird_flap',
        frames: this.anims.generateFrameNumbers('bird_sprite', { start: 0, end: 3 }),
        frameRate: 10,
        repeat: -1,
      });
    }

    this.createPlayerTextures();
    this.createPowerUpTextures();
    this.createBossTextures();
    this.createAttackTextures();
    super.create();
  }

  private createPlayerTextures(): void {
    const w = GAME_CONFIG.PLAYER_WIDTH;
    const h = GAME_CONFIG.PLAYER_HEIGHT;

    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(MATRIX_COLORS.MEDIUM_GREEN, 1);
    g.fillRoundedRect(2, 4, w - 4, h - 8, 4);
    g.fillStyle(MATRIX_COLORS.PRIMARY, 1);
    g.fillTriangle(w - 4, h * 0.3, w + 4, h * 0.5, w - 4, h * 0.7);
    g.fillStyle(MATRIX_COLORS.WHITE, 1);
    g.fillCircle(w * 0.6, h * 0.35, 2);
    g.fillCircle(w * 0.6, h * 0.65, 2);
    g.fillStyle(0x008800, 1);
    g.fillTriangle(2, h * 0.2, -4, h * 0.1, 2, h * 0.4);
    g.fillTriangle(2, h * 0.6, -4, h * 0.9, 2, h * 0.8);
    g.generateTexture('player', w + 6, h);
    g.destroy();

    const sg = this.make.graphics({ x: 0, y: 0 });
    sg.fillStyle(MATRIX_COLORS.MEDIUM_GREEN, 1);
    sg.fillRoundedRect(2, 4, w - 4, h - 8, 4);
    sg.fillStyle(MATRIX_COLORS.PRIMARY, 1);
    sg.fillTriangle(w - 4, h * 0.3, w + 4, h * 0.5, w - 4, h * 0.7);
    sg.fillStyle(MATRIX_COLORS.WHITE, 1);
    sg.fillCircle(w * 0.6, h * 0.35, 2);
    sg.fillCircle(w * 0.6, h * 0.65, 2);
    sg.lineStyle(2, toNumber(TOKENS.accent), 0.9);
    sg.strokeCircle(w / 2, h / 2, h * 0.55);
    sg.generateTexture('player_shield', w + 6, h);
    sg.destroy();

    const dg = this.make.graphics({ x: 0, y: 0 });
    dg.fillStyle(ERROR, 0.6);
    dg.fillRoundedRect(2, 4, w - 4, h - 8, 4);
    dg.fillStyle(ERROR, 1);
    dg.fillTriangle(w - 4, h * 0.3, w + 4, h * 0.5, w - 4, h * 0.7);
    dg.fillStyle(MATRIX_COLORS.WHITE, 1);
    dg.fillCircle(w * 0.6, h * 0.35, 2);
    dg.fillCircle(w * 0.6, h * 0.65, 2);
    dg.generateTexture('player_damaged', w + 6, h);
    dg.destroy();
  }

  private createPowerUpTextures(): void {
    const s = GAME_CONFIG.POWERUP_SIZE;

    for (const [type, def] of Object.entries(POWERUP_DEFS) as [PowerUpType, (typeof POWERUP_DEFS)[PowerUpType]][]) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(def.color, 0.2);
      g.fillCircle(s / 2, s / 2, s * 0.45);
      g.lineStyle(2, def.color, 1);
      g.strokeCircle(s / 2, s / 2, s * 0.45);

      if (type === 'shield') {
        g.fillStyle(def.color, 1);
        g.fillCircle(s / 2, s / 2, s * 0.2);
      } else if (type === 'timeSlow') {
        g.fillStyle(def.color, 1);
        g.fillRect(s * 0.35, s * 0.3, s * 0.3, s * 0.4);
      } else if (type === 'extraLife') {
        g.fillStyle(def.color, 1);
        g.fillTriangle(s / 2, s * 0.25, s * 0.3, s * 0.7, s * 0.7, s * 0.7);
      } else {
        g.fillStyle(def.color, 1);
        g.fillRect(s * 0.33, s * 0.3, 3, s * 0.4);
        g.fillRect(s * 0.55, s * 0.3, 3, s * 0.4);
      }

      g.generateTexture(`powerup_${type}`, s, s);
      g.destroy();
    }
  }

  // each boss is drawn whole, dark inside a red edge, at the size it hits
  private createBossTextures(): void {
    for (const [type, def] of Object.entries(BOSS_DEFS) as [BossType, (typeof BOSS_DEFS)[BossType]][]) {
      const s = def.size;
      const g = this.make.graphics({ x: 0, y: 0 });
      if (type === 'agent_smith') this.drawAgent(g, s);
      else if (type === 'sentinel') this.drawSentinel(g, s);
      else this.drawArchitect(g, s);
      g.generateTexture(`boss_${type}`, s, s);
      g.destroy();
    }
  }

  // a suited head and shoulders in dark glasses, facing the bird
  private drawAgent(g: Phaser.GameObjects.Graphics, s: number): void {
    g.fillStyle(DARK, 1);
    g.fillRoundedRect(s * 0.08, s * 0.58, s * 0.84, s * 0.4, 6);
    g.fillEllipse(s / 2, s * 0.34, s * 0.46, s * 0.54);
    g.lineStyle(2, ERROR, 1);
    g.strokeRoundedRect(s * 0.08, s * 0.58, s * 0.84, s * 0.4, 6);
    g.strokeEllipse(s / 2, s * 0.34, s * 0.46, s * 0.54);
    g.fillStyle(LIGHT, 1);
    g.fillTriangle(s * 0.4, s * 0.6, s * 0.6, s * 0.6, s / 2, s * 0.78);
    g.fillStyle(ERROR, 1);
    g.fillRect(s * 0.47, s * 0.62, s * 0.06, s * 0.3);
    g.fillRect(s * 0.27, s * 0.28, s * 0.46, s * 0.09);
    g.fillStyle(LIGHT, 1);
    g.fillRect(s * 0.31, s * 0.3, s * 0.08, s * 0.03);
  }

  // a round machine head with one red eye and six arms trailing back
  private drawSentinel(g: Phaser.GameObjects.Graphics, s: number): void {
    g.lineStyle(3, ERROR, 1);
    for (let i = 0; i < 6; i++) {
      const y = s * (0.3 + i * 0.09);
      g.lineBetween(s * 0.55, y, s * 0.95, y + (i - 2.5) * s * 0.05);
    }
    g.fillStyle(DARK, 1);
    g.fillCircle(s * 0.42, s / 2, s * 0.34);
    g.lineStyle(2, ERROR, 1);
    g.strokeCircle(s * 0.42, s / 2, s * 0.34);
    g.fillStyle(ERROR, 1);
    g.fillCircle(s * 0.3, s / 2, s * 0.13);
    g.fillStyle(LIGHT, 1);
    g.fillCircle(s * 0.27, s * 0.47, s * 0.04);
  }

  // a white-haired head before a wall of screens
  private drawArchitect(g: Phaser.GameObjects.Graphics, s: number): void {
    g.lineStyle(1, ERROR, 0.8);
    for (let x = 0; x < 4; x++) {
      for (let y = 0; y < 4; y++) g.strokeRect(x * s / 4 + 2, y * s / 4 + 2, s / 4 - 4, s / 4 - 4);
    }
    g.fillStyle(DARK, 1);
    g.fillEllipse(s / 2, s * 0.5, s * 0.4, s * 0.52);
    g.lineStyle(2, ERROR, 1);
    g.strokeEllipse(s / 2, s * 0.5, s * 0.4, s * 0.52);
    g.fillStyle(LIGHT, 1);
    g.fillEllipse(s / 2, s * 0.28, s * 0.42, s * 0.14);
    g.fillTriangle(s * 0.36, s * 0.62, s * 0.64, s * 0.62, s / 2, s * 0.8);
    g.fillStyle(ERROR, 1);
    g.fillRect(s * 0.38, s * 0.44, s * 0.08, s * 0.04);
    g.fillRect(s * 0.54, s * 0.44, s * 0.08, s * 0.04);
  }

  private createAttackTextures(): void {
    const s = GAME_CONFIG.BOSS_ATTACK_SIZE;

    const lg = this.make.graphics({ x: 0, y: 0 });
    lg.fillStyle(ERROR, 1);
    lg.fillRect(0, s * 0.3, s, s * 0.4);
    lg.fillStyle(LIGHT, 1);
    lg.fillRect(0, s * 0.4, s, s * 0.2);
    lg.generateTexture('attack_laser', s, s);
    lg.destroy();

    const mg = this.make.graphics({ x: 0, y: 0 });
    mg.fillStyle(MATRIX_COLORS.PRIMARY, 1);
    mg.fillRect(1, 0, 4, s);
    mg.fillRect(7, 2, 4, s - 4);
    mg.fillRect(13, 1, 3, s - 2);
    mg.generateTexture('attack_matrix_rain', s, s);
    mg.destroy();

    const cg = this.make.graphics({ x: 0, y: 0 });
    cg.fillStyle(WARNING, 0.3);
    cg.fillCircle(s / 2, s / 2, s * 0.45);
    cg.fillStyle(WARNING, 1);
    cg.fillCircle(s / 2, s / 2, s * 0.25);
    cg.generateTexture('attack_code_bomb', s, s);
    cg.destroy();
  }
}
