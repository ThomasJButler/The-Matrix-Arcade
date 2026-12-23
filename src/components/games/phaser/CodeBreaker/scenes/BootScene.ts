import { BootScene } from '@/lib/phaser/scenes/BootScene';
import { SCENE_KEYS, MATRIX_COLORS } from '@/lib/phaser/types';
import { TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { loadHeld } from '@/lib/phaser/held-art';
import { POWERUP_DEFS, BRICK_DEFS, GAME_CONFIG, type PowerUpType } from '../config';

const WARNING = toNumber(TOKENS.warning);
const ACCENT = toNumber(TOKENS.accent);
const ERROR = toNumber(TOKENS.error);

const SPRITE_ASSETS: Array<{ key: string; path: string }> = [
  { key: 'brick_code', path: 'assets/code-breaker/brick_code.png' },
  { key: 'brick_agent', path: 'assets/code-breaker/brick_agent.png' },
  { key: 'brick_sentinel', path: 'assets/code-breaker/brick_sentinel.png' },
  { key: 'brick_unbreakable', path: 'assets/code-breaker/brick_unbreakable.png' },
  { key: 'paddle', path: 'assets/code-breaker/paddle.png' },
  { key: 'paddle_wide', path: 'assets/code-breaker/paddle_wide.png' },
  { key: 'ball', path: 'assets/code-breaker/ball.png' },
  { key: 'powerup_multiBall', path: 'assets/code-breaker/powerup_multiBall.png' },
  { key: 'powerup_widePaddle', path: 'assets/code-breaker/powerup_widePaddle.png' },
  { key: 'powerup_laser', path: 'assets/code-breaker/powerup_laser.png' },
  { key: 'powerup_bulletTime', path: 'assets/code-breaker/powerup_bulletTime.png' },
  { key: 'powerup_firewall', path: 'assets/code-breaker/powerup_firewall.png' },
  { key: 'powerup_emp', path: 'assets/code-breaker/powerup_emp.png' },
];

// free-pack art this checkout may not have; the game draws its own without
const HELD_FILES = [{ key: 'codebreaker_sparks', path: 'code-breaker/sparks.png', frame: 48 }];

export class CodeBreakerBootScene extends BootScene {
  constructor() {
    super(SCENE_KEYS.BOOT, SCENE_KEYS.MENU);
  }

  protected loadCommonAssets(): void {
    for (const { key, path } of SPRITE_ASSETS) {
      this.load.image(key, path);
    }
    this.load.image('bg_server_room', 'assets/skin/backdrops/bg_underground_server_room.png');
    loadHeld(this, HELD_FILES);
  }

  create(): void {
    const C = GAME_CONFIG;
    this.createPaddleTexture(C);
    this.createBallTexture(C);
    this.createBrickTextures(C);
    this.createAgentTexture(C);
    this.createBossTexture(C);
    this.createPowerUpTextures(C);
    this.createLaserTexture(C);
    this.createFirewallTexture(C);
    this.createPortalTexture();
    super.create();
  }

  private createPaddleTexture(C: typeof GAME_CONFIG): void {
    if (!this.textures.exists('paddle')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(MATRIX_COLORS.PRIMARY, 1);
      g.fillRoundedRect(0, 0, C.PADDLE_WIDTH, C.PADDLE_HEIGHT, 4);
      g.lineStyle(1, MATRIX_COLORS.MEDIUM_GREEN, 0.8);
      g.strokeRoundedRect(0, 0, C.PADDLE_WIDTH, C.PADDLE_HEIGHT, 4);
      g.fillStyle(MATRIX_COLORS.MEDIUM_GREEN, 0.6);
      g.fillRect(4, 3, C.PADDLE_WIDTH - 8, 3);
      g.generateTexture('paddle', C.PADDLE_WIDTH, C.PADDLE_HEIGHT);
      g.destroy();
    }

    if (!this.textures.exists('paddle_wide')) {
      const gw = this.make.graphics({ x: 0, y: 0 });
      gw.fillStyle(toNumber(TOKENS.light), 1);
      gw.fillRoundedRect(0, 0, C.PADDLE_WIDE_WIDTH, C.PADDLE_HEIGHT, 4);
      gw.lineStyle(1, MATRIX_COLORS.MEDIUM_GREEN, 0.8);
      gw.strokeRoundedRect(0, 0, C.PADDLE_WIDE_WIDTH, C.PADDLE_HEIGHT, 4);
      gw.fillStyle(MATRIX_COLORS.MEDIUM_GREEN, 0.6);
      gw.fillRect(4, 3, C.PADDLE_WIDE_WIDTH - 8, 3);
      gw.generateTexture('paddle_wide', C.PADDLE_WIDE_WIDTH, C.PADDLE_HEIGHT);
      gw.destroy();
    }

    const gl = this.make.graphics({ x: 0, y: 0 });
    gl.fillStyle(WARNING, 1);
    gl.fillRoundedRect(0, 0, C.PADDLE_WIDTH, C.PADDLE_HEIGHT, 4);
    gl.lineStyle(1, toNumber(TOKENS.light), 0.8);
    gl.strokeRoundedRect(0, 0, C.PADDLE_WIDTH, C.PADDLE_HEIGHT, 4);
    gl.fillStyle(toNumber(TOKENS.light), 0.5);
    gl.fillRect(C.PADDLE_WIDTH / 2 - 3, 2, 6, C.PADDLE_HEIGHT - 4);
    gl.generateTexture('paddle_laser', C.PADDLE_WIDTH, C.PADDLE_HEIGHT);
    gl.destroy();
  }

  private createBallTexture(C: typeof GAME_CONFIG): void {
    if (this.textures.exists('ball')) return;

    const r = C.BALL_RADIUS;
    const size = r * 2 + 2;
    const cx = size / 2;
    const cy = size / 2;

    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(MATRIX_COLORS.PRIMARY, 1);
    g.fillCircle(cx, cy, r);
    g.fillStyle(0xffffff, 0.6);
    g.fillCircle(cx - 1, cy - 1, r * 0.4);
    g.generateTexture('ball', size, size);
    g.destroy();
  }

  private createBrickTextures(C: typeof GAME_CONFIG): void {
    const brickTypes: Array<{ key: string; color: number }> = [
      { key: 'brick_code', color: BRICK_DEFS.code.color },
      { key: 'brick_agent', color: BRICK_DEFS.agent.color },
      { key: 'brick_sentinel', color: BRICK_DEFS.sentinel.color },
      { key: 'brick_unbreakable', color: BRICK_DEFS.unbreakable.color },
    ];

    for (const { key, color } of brickTypes) {
      if (this.textures.exists(key)) continue;

      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(color, 1);
      g.fillRoundedRect(0, 0, C.BRICK_WIDTH, C.BRICK_HEIGHT, 2);
      g.lineStyle(1, 0xffffff, 0.15);
      g.strokeRoundedRect(0, 0, C.BRICK_WIDTH, C.BRICK_HEIGHT, 2);

      if (key !== 'brick_unbreakable') {
        g.fillStyle(0xffffff, 0.2);
        g.fillRect(2, 2, C.BRICK_WIDTH - 4, 4);
      } else {
        g.lineStyle(1, 0x888888, 0.4);
        g.lineBetween(C.BRICK_WIDTH / 3, 0, C.BRICK_WIDTH / 3, C.BRICK_HEIGHT);
        g.lineBetween((C.BRICK_WIDTH * 2) / 3, 0, (C.BRICK_WIDTH * 2) / 3, C.BRICK_HEIGHT);
        g.lineBetween(0, C.BRICK_HEIGHT / 2, C.BRICK_WIDTH, C.BRICK_HEIGHT / 2);
      }

      g.generateTexture(key, C.BRICK_WIDTH, C.BRICK_HEIGHT);
      g.destroy();
    }
  }

  private createAgentTexture(C: typeof GAME_CONFIG): void {
    if (this.textures.exists('agent_smith')) return;

    const w = C.AGENT_WIDTH;
    const h = C.AGENT_HEIGHT;
    const g = this.make.graphics({ x: 0, y: 0 });

    g.fillStyle(0x003300, 1);
    g.fillRect(4, 0, w - 8, h * 0.7);
    g.fillStyle(MATRIX_COLORS.PRIMARY, 1);
    g.fillRect(2, h * 0.3, w - 4, h * 0.4);
    g.fillStyle(ERROR, 1);
    g.fillCircle(w * 0.35, h * 0.2, 2);
    g.fillCircle(w * 0.65, h * 0.2, 2);
    g.fillStyle(0x003300, 1);
    g.fillRect(0, h * 0.7, w, h * 0.3);

    g.generateTexture('agent_smith', w, h);
    g.destroy();
  }

  private createBossTexture(C: typeof GAME_CONFIG): void {
    if (this.textures.exists('boss_brick')) return;

    const w = C.BOSS_WIDTH;
    const h = C.BOSS_HEIGHT;
    const g = this.make.graphics({ x: 0, y: 0 });

    // the error token at half its light, as GameScene draws the boss
    g.fillStyle(0x7a1831, 1);
    g.fillRoundedRect(0, 0, w, h, 4);
    g.lineStyle(2, ERROR, 1);
    g.strokeRoundedRect(0, 0, w, h, 4);
    g.fillStyle(ERROR, 0.5);
    g.fillRect(10, 4, w - 20, h - 8);

    for (let i = 0; i < 5; i++) {
      g.fillStyle(WARNING, 0.6);
      g.fillRect(15 + i * 20, 6, 8, 4);
    }

    g.generateTexture('boss_brick', w, h);
    g.destroy();
  }

  private createPowerUpTextures(C: typeof GAME_CONFIG): void {
    const types = Object.entries(POWERUP_DEFS) as Array<[PowerUpType, typeof POWERUP_DEFS[PowerUpType]]>;
    const size = C.POWERUP_SIZE;
    const r = size / 2;

    for (const [type, def] of types) {
      const key = `powerup_${type}`;
      if (this.textures.exists(key)) continue;

      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(def.color, 0.3);
      g.fillCircle(r, r, r);
      g.lineStyle(2, def.color, 1);
      g.strokeCircle(r, r, r - 1);
      g.fillStyle(def.color, 1);
      g.fillCircle(r, r, r * 0.5);
      g.generateTexture(key, size, size);
      g.destroy();
    }
  }

  private createLaserTexture(C: typeof GAME_CONFIG): void {
    if (this.textures.exists('laser_beam')) return;

    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(WARNING, 1);
    g.fillRect(0, 0, C.LASER_WIDTH, C.LASER_HEIGHT);
    g.fillStyle(0xffffff, 0.5);
    g.fillRect(1, 0, 2, C.LASER_HEIGHT);
    g.generateTexture('laser_beam', C.LASER_WIDTH, C.LASER_HEIGHT);
    g.destroy();
  }

  private createFirewallTexture(C: typeof GAME_CONFIG): void {
    if (this.textures.exists('firewall')) return;

    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(ACCENT, 0.6);
    g.fillRect(0, 0, C.WIDTH, C.FIREWALL_HEIGHT);
    g.lineStyle(1, ACCENT, 1);
    g.lineBetween(0, 0, C.WIDTH, 0);
    g.lineBetween(0, C.FIREWALL_HEIGHT, C.WIDTH, C.FIREWALL_HEIGHT);
    g.generateTexture('firewall', C.WIDTH, C.FIREWALL_HEIGHT);
    g.destroy();
  }

  private createPortalTexture(): void {
    if (this.textures.exists('portal')) return;

    const size = 48;
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(ACCENT, 0.3);
    g.fillCircle(size / 2, size / 2, size / 2);
    g.lineStyle(3, ACCENT, 0.8);
    g.strokeCircle(size / 2, size / 2, size / 2 - 2);
    g.lineStyle(2, MATRIX_COLORS.PRIMARY, 0.6);
    g.strokeCircle(size / 2, size / 2, size / 3);
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(size / 2, size / 2, 4);
    g.generateTexture('portal', size, size);
    g.destroy();
  }
}
