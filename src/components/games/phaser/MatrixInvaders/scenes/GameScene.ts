import Phaser from 'phaser';
import { BaseScene } from '@/lib/phaser/scenes/BaseScene';
import { SCENE_KEYS, MATRIX_COLORS, SOUND_KEYS, REGISTRY_KEYS } from '@/lib/phaser/types';
import {
  GAME_CONFIG,
  ACHIEVEMENTS,
  ATMOSPHERE,
  ENEMY_DEFS,
  POWERUP_DEFS,
  ROW_TINTS,
  type EnemyState,
  type BossState,
  type BulletState,
  type ParticleState,
  type FieldPowerUp,
  type EnemyType,
  type PowerUpType,
} from '../config';
import { createHud, type InvadersHud } from '../hud';
import { MUTED, TOKENS, toNumber } from '@/lib/phaser/ui/tokens';
import { UI_TEXTURE } from '@/lib/phaser/ui/parts';

// not icon(): a falling pickup is no HUD part for the glitch run to hold
const KIT_PICKUPS: Partial<Record<PowerUpType, string>> = { bomb: 'icon.grenade', rapidFire: 'icon.smg' };

// the site's tokens, which this game draws in since its reskin
const ERROR = toNumber(TOKENS.error);
const SMOKE = toNumber(MUTED);
const LIGHT = toNumber(TOKENS.light);

export class MatrixInvadersGameScene extends BaseScene {
  private player!: Phaser.GameObjects.Sprite;
  // R85.I4: the shield is drawn as a separate Graphics GameObject that orbits
  // the player. Before R85.I4, the shield power-up mutated the player sprite
  // (setTexture/setTint re-asserted every frame in updateHUD) — Tom's playtest
  // reported "when getting many power-ups, the shooter becomes invisible", and
  // any future alpha- or texture-mutating effect layered on top of that was
  // guaranteed to collide. Giving the shield its own layer makes power-up
  // stacking provably incapable of hiding the player.
  private shieldAura!: Phaser.GameObjects.Graphics;
  private playerHealth = GAME_CONFIG.PLAYER_MAX_HEALTH;
  private isInvulnerable = false;
  private shieldActive = false;

  private enemies: EnemyState[] = [];
  private enemyDirection = 1;

  private boss: BossState | null = null;
  private isBossWave = false;
  private bossTime = 0;
  private bossSpawning = false;

  private playerBullets: BulletState[] = [];
  private enemyBullets: BulletState[] = [];
  private lastFireTime = 0;

  private particles: ParticleState[] = [];
  // R85.I3: accumulator that drives enemy-bullet trail spawning. Reset to 0
  // each time we spawn a batch of trails so cadence is stable regardless of
  // framerate. Trails are pushed into `particles` — reusing the existing
  // decay loop means no new lifecycle machinery.
  private enemyBulletTrailAccum = 0;
  private fieldPowerUps: FieldPowerUp[] = [];
  private rapidFireActive = false;
  private scoreMultiplierActive = false;

  private score = 0;
  private highScore = 0;
  private wave = 1;
  private combo = 0;
  private enemiesKilled = 0;
  private bulletTimeUses = 0;
  private waveDamageTaken = false;
  private dangerWarningTriggered = false;

  private bulletTimeActive = false;
  // R85.I2: charge ∈ [0,1]. 1 = ready, drains to 0 during active, refills
  // back to 1 over BULLET_TIME_COOLDOWN. `wasReady` is an edge latch so the
  // "READY" pulse only fires once per transition, not every frame at charge=1.
  private bulletTimeCharge = 1;
  private bulletTimeWasReady = true;
  private isGameOver = false;
  private waveTransitioning = false;
  private achievementsUnlocked = new Set<string>();

  private hud!: InvadersHud;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private wasdA!: Phaser.Input.Keyboard.Key;
  private wasdD!: Phaser.Input.Keyboard.Key;
  private bulletTimeKey!: Phaser.Input.Keyboard.Key;

  private matrixRainGroup!: Phaser.GameObjects.Group;
  // R85.I7: CRT-style scanline overlay drawn once in create() and left alone
  // for the scene lifetime. Owning a reference lets shutdown() destroy it
  // cleanly if Phaser ever starts tracking Graphics as GC roots (currently
  // the scene teardown handles this, but explicit ownership mirrors the
  // shieldAura pattern from R85.I4 and removes the one untyped Graphics
  // leak vector in this scene).
  private scanlineOverlay?: Phaser.GameObjects.Graphics;

  private _spriteMode = false;

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  create(): void {
    this._spriteMode = this.game.registry.get('spriteMode') === true;
    this.createMatrixBackground();
    this.createSkyline();
    // R85.I7: rain density tripled (10 → 30). Atmospheric backdrop density
    // is the cheapest lever for "more jazz" — fills the dead-black zones
    // between enemy rows with drifting glyphs. See ATMOSPHERE.RAIN_DENSITY.
    this.matrixRainGroup = this.addMatrixRain(ATMOSPHERE.RAIN_DENSITY);
    // R85.I7: scanline overlay painted once. Must sit after rain (so it
    // covers the rain) but before any gameplay adds (so it's below them if
    // their depth is higher) — depth gates the visual stack, not call order.
    this.createScanlineOverlay();
    this.resetState();
    this.createPlayer();
    this.createHUD();
    this.setupInput();
    this.setupCommonInputs();
    this.spawnWave();
    this.playSound(SOUND_KEYS.MENU);
    this.playBackgroundMusic('/assets/audio/music/ostcrunch2-epic.mp3');
    this.startCountdown(5, () => {});
  }

  // under the rain (depth 0), and only when the free pack is on disk
  private createSkyline(): void {
    if (!this.textures.exists('invaders_skyline')) return;
    this.add.image(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT, 'invaders_skyline').setOrigin(0.5, 1).setTint(toNumber(TOKENS.primary)).setAlpha(0.15).setDepth(-1);
  }

  // R85.I7: horizontal CRT scanlines painted as a single Graphics object.
  // Drawing is one-shot in create() — the overlay does not animate, so there
  // is zero per-frame cost. Skipped in E2E test mode for the same reason
  // BaseScene skips matrix rain: Phaser's RNG isn't seeded by the ?test=1
  // seam, and while scanline geometry IS deterministic we want the backdrop
  // stack fully controlled so visual baselines stay stable even if future
  // changes add stochasticity to this method.
  private createScanlineOverlay(): void {
    if (typeof window !== 'undefined' && (window as { __TEST__?: boolean }).__TEST__) {
      return;
    }
    const g = this.add.graphics();
    g.setDepth(ATMOSPHERE.SCANLINE_DEPTH);
    g.fillStyle(MATRIX_COLORS.PRIMARY, ATMOSPHERE.SCANLINE_ALPHA);
    for (let y = 0; y < GAME_CONFIG.HEIGHT; y += ATMOSPHERE.SCANLINE_SPACING) {
      g.fillRect(0, y, GAME_CONFIG.WIDTH, 1);
    }
    this.scanlineOverlay = g;
  }

  private resetState(): void {
    this.score = 0;
    this.wave = this.testStartWave() ?? 1;
    this.combo = 0;
    this.playerHealth = GAME_CONFIG.PLAYER_MAX_HEALTH;
    this.isInvulnerable = false;
    this.shieldActive = false;
    this.bulletTimeActive = false;
    this.bulletTimeCharge = 1;
    this.bulletTimeWasReady = true;
    this.bulletTimeUses = 0;
    this.rapidFireActive = false;
    this.scoreMultiplierActive = false;
    this.isGameOver = false;
    this.enemiesKilled = 0;
    this.waveDamageTaken = false;
    this.lastFireTime = 0;
    this.enemyDirection = 1;
    this.waveTransitioning = false;
    this.isBossWave = false;
    this.bossSpawning = false;
    this.boss = null;
    this.bossTime = 0;
    this.highScore = 0;
    const saveSystem = this.registry.get(REGISTRY_KEYS.SAVE_SYSTEM);
    if (saveSystem) {
      const saveData = saveSystem.getSaveData();
      this.highScore = saveData?.games?.matrixInvaders?.highScore ?? 0;
    }
    this.achievementsUnlocked = new Set();
    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.fieldPowerUps = [];
  }

  // the glitch run starts at a boss with ?wave=5; players never see this
  private testStartWave(): number | undefined {
    if (typeof window === 'undefined' || !(window as { __TEST__?: boolean }).__TEST__) return undefined;
    const wave = Number.parseInt(new URLSearchParams(window.location.search).get('wave') ?? '', 10);
    return wave > 0 ? wave : undefined;
  }

  private createPlayer(): void {
    const key = this._spriteMode ? 'sprite_player' : 'player';
    this.player = this.add.sprite(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.HEIGHT - GAME_CONFIG.PLAYER_Y_OFFSET, key);
    this.player.setDepth(3);
    if (this._spriteMode) {
      this.player.setDisplaySize(GAME_CONFIG.PLAYER_WIDTH, GAME_CONFIG.PLAYER_HEIGHT);
    }

    // R85.I4: shield drawn as a ring + faint fill behind the player. Stays
    // hidden until the shield power-up is active. Kept at a lower depth than
    // the player so the ring pokes out as a halo while the inner fill is
    // occluded by the ship itself — reads as a protective field without
    // obscuring the player silhouette.
    this.shieldAura = this.add.graphics();
    this.shieldAura.setDepth(2);
    this.drawShieldAura();
    this.shieldAura.setVisible(false);
    this.shieldAura.setPosition(this.player.x, this.player.y);
  }

  private drawShieldAura(): void {
    const r = Math.max(GAME_CONFIG.PLAYER_WIDTH, GAME_CONFIG.PLAYER_HEIGHT) * 0.7;
    this.shieldAura.clear();
    this.shieldAura.fillStyle(LIGHT, 0.12);
    this.shieldAura.fillCircle(0, 0, r);
    this.shieldAura.lineStyle(2, LIGHT, 0.9);
    this.shieldAura.strokeCircle(0, 0, r);
  }

  // R85.I4: hard invariant — after this runs the player is fully visible with
  // no tint and no texture drift. Called at the end of any state window where
  // player visuals might have been mutated (hit-blink cleanup, shield-hit
  // cleanup, power-up activation). Cheap and idempotent, so stacking calls is
  // safe.
  private restorePlayerVisuals(): void {
    if (!this.player?.active) return;
    this.player.setVisible(true);
    this.player.setAlpha(1);
    this.player.clearTint();
  }

  private createHUD(): void {
    this.hud = createHud(this);
    // update() waits out the countdown, so fill it now
    this.updateHUD(0);
  }

  private setupInput(): void {
    this.waitForKeyboard(() => {
      if (!this.input.keyboard) return;
      this.cursors = this.input.keyboard.createCursorKeys();
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.wasdA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.wasdD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.bulletTimeKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B);
    });
  }

  update(time: number, delta: number): void {
    if (this.isPaused || this.isGameOver) return;
    if (this.isCountingDown) return;

    this.updateMatrixRain(this.matrixRainGroup, delta);

    const dt = delta / 1000;
    const timeScale = this.bulletTimeActive ? GAME_CONFIG.BULLET_TIME_SCALE : 1.0;
    const scaledDt = dt * timeScale;

    this.handleMovement(scaledDt);
    this.handleShooting(time);
    this.handleBulletTime();
    this.updateBulletTimeCharge(delta);
    this.updatePlayerBullets(scaledDt);
    this.updateEnemyBullets(scaledDt);

    if (!this.waveTransitioning) {
      if (this.isBossWave && this.boss) {
        this.updateBoss(scaledDt);
      } else if (!this.bossSpawning) {
        this.updateEnemies(scaledDt);
        this.handleEnemyShooting(scaledDt);
      }
    }

    this.updateParticles(scaledDt);
    this.updateFieldPowerUps(scaledDt);
    this.checkPlayerBulletCollisions();
    this.checkEnemyBulletCollisions();
    this.checkPowerUpCollisions();
    this.checkGameOverConditions();
    this.checkWaveComplete();
    this.updateHUD(time);
    this.checkAchievements();
    this.exposeTestState(this.getTestState());
  }

  // -- Movement --

  private handleMovement(dt: number): void {
    const speed = GAME_CONFIG.PLAYER_SPEED * dt;
    let dx = 0;

    if (this.cursors?.left.isDown || this.wasdA?.isDown) dx -= speed;
    if (this.cursors?.right.isDown || this.wasdD?.isDown) dx += speed;

    this.player.x = Phaser.Math.Clamp(
      this.player.x + dx,
      GAME_CONFIG.PLAYER_WIDTH / 2,
      GAME_CONFIG.WIDTH - GAME_CONFIG.PLAYER_WIDTH / 2
    );
  }

  // -- Shooting --

  private handleShooting(time: number): void {
    if (!this.spaceKey?.isDown) return;

    const cooldown = this.rapidFireActive ? GAME_CONFIG.RAPID_FIRE_COOLDOWN : GAME_CONFIG.FIRE_COOLDOWN;
    if (time - this.lastFireTime < cooldown) return;
    this.lastFireTime = time;

    this.playSound(SOUND_KEYS.SHOOT);

    const hasLaserGreen = this.textures?.exists('laser_green') ?? false;
    const texKey = hasLaserGreen
      ? 'laser_green'
      : this._spriteMode ? 'sprite_bullet_player' : 'bullet_player';
    const img = this.add.image(
      this.player.x,
      this.player.y - GAME_CONFIG.PLAYER_HEIGHT / 2,
      texKey
    );
    img.setDisplaySize(
      this._spriteMode || hasLaserGreen ? 8 : GAME_CONFIG.PLAYER_BULLET_WIDTH,
      this._spriteMode || hasLaserGreen ? 20 : GAME_CONFIG.PLAYER_BULLET_HEIGHT
    );
    img.setDepth(5);

    const bullet: BulletState = {
      sprite: img,
      vy: -GAME_CONFIG.PLAYER_BULLET_SPEED,
      damage: 1,
      isPlayer: true,
    };
    this.playerBullets.push(bullet);
  }

  private handleBulletTime(): void {
    if (!this.bulletTimeKey || !Phaser.Input.Keyboard.JustDown(this.bulletTimeKey)) return;
    if (this.bulletTimeActive) return;
    // R85.I2: gate activation on full charge so the meter is load-bearing,
    // not decorative. Pressing B on empty/partial meter no-ops silently.
    if (this.bulletTimeCharge < 1) return;

    this.bulletTimeActive = true;
    this.bulletTimeCharge = 1;
    this.bulletTimeWasReady = false;
    this.bulletTimeUses++;
    this.hud.say('bulletTime');
    this.playSound(SOUND_KEYS.POWERUP);

    this.time.delayedCall(GAME_CONFIG.BULLET_TIME_DURATION, () => {
      this.bulletTimeActive = false;
    });
  }

  // R85.I2: drain/refill drives the HUD meter + arms the READY pulse.
  // Called unconditionally from update() — pause/gameover return before it,
  // so charge correctly freezes with the rest of the world.
  private updateBulletTimeCharge(delta: number): void {
    if (this.bulletTimeActive) {
      this.bulletTimeCharge = Math.max(0, this.bulletTimeCharge - delta / GAME_CONFIG.BULLET_TIME_DURATION);
      return;
    }
    if (this.bulletTimeCharge >= 1) return;
    this.bulletTimeCharge = Math.min(1, this.bulletTimeCharge + delta / GAME_CONFIG.BULLET_TIME_COOLDOWN);
    if (this.bulletTimeCharge >= 1 && !this.bulletTimeWasReady) {
      this.bulletTimeWasReady = true;
      this.pulseBulletTimeReady();
    }
  }

  private pulseBulletTimeReady(): void {
    this.hud.say('bulletTimeReady');
    this.playSound(SOUND_KEYS.POWERUP);
  }

  private handleEnemyShooting(dt: number): void {
    const fireChance = GAME_CONFIG.ENEMY_FIRE_CHANCE * 60;

    for (const enemy of this.enemies) {
      if (Math.random() < fireChance * dt) {
        // the drawn halo and core read at speed; both PNGs are dark specks
        const img = this.add.image(
          enemy.sprite.x,
          enemy.sprite.y + enemy.height / 2,
          'bullet_enemy'
        );
        img.setDisplaySize(GAME_CONFIG.ENEMY_BULLET_WIDTH, GAME_CONFIG.ENEMY_BULLET_HEIGHT);
        img.setDepth(5);

        const bullet: BulletState = {
          sprite: img,
          vy: GAME_CONFIG.ENEMY_BULLET_SPEED,
          damage: GAME_CONFIG.PLAYER_HIT_DAMAGE,
          isPlayer: false,
        };
        this.enemyBullets.push(bullet);
      }
    }
  }

  // -- Updates --

  private updatePlayerBullets(dt: number): void {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.sprite.y += b.vy * dt;
      if (b.sprite.y < -10) {
        b.sprite.destroy();
        this.playerBullets.splice(i, 1);
      }
    }
  }

  private updateEnemyBullets(dt: number): void {
    // R85.I3: spawn trail ghosts at a throttled cadence so peripheral motion
    // reads without flooding the particle pool. Gate on actual bullets being
    // alive — otherwise an idle scene would still allocate rects every tick.
    this.enemyBulletTrailAccum += dt;
    const shouldSpawnTrail =
      this.enemyBullets.length > 0 &&
      this.enemyBulletTrailAccum >= GAME_CONFIG.ENEMY_BULLET_TRAIL_INTERVAL;
    if (shouldSpawnTrail) this.enemyBulletTrailAccum = 0;

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.sprite.y += b.vy * dt;
      if (shouldSpawnTrail && b.sprite.y > 0 && b.sprite.y < GAME_CONFIG.HEIGHT) {
        this.spawnEnemyBulletTrail(b.sprite.x, b.sprite.y - GAME_CONFIG.ENEMY_BULLET_HEIGHT / 2);
      }
      if (b.sprite.y > GAME_CONFIG.HEIGHT + 10) {
        b.sprite.destroy();
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  // R85.I3: trail ghost, a red streak that fades via the existing
  // particle decay loop. Depth 4 keeps it below the bullet (depth 5) so
  // the bright core stays readable on top of the glow tail.
  private spawnEnemyBulletTrail(x: number, y: number): void {
    // 12 px is one trail interval of travel, so the ghosts join up
    const rect = this.add.rectangle(x, y, 4, 12, ERROR, 0.7);
    rect.setDepth(4);
    this.particles.push({ rect, vx: 0, vy: 0, life: 0.5 });
  }

  private updateEnemies(dt: number): void {
    if (this.enemies.length === 0) return;

    const waveSpeedFactor = 1 + (this.wave - 1) * GAME_CONFIG.WAVE_SPEED_BONUS;
    const totalSlots = GAME_CONFIG.WAVE_COLS * GAME_CONFIG.WAVE_ROWS;
    const aliveRatio = Math.min(this.enemies.length / totalSlots, 1);
    const speedBoost = 1 + (1 - aliveRatio) * 0.3;

    let shouldReverse = false;
    const halfW = GAME_CONFIG.ENEMY_WIDTH / 2;

    for (const enemy of this.enemies) {
      enemy.sprite.x += this.enemyDirection * GAME_CONFIG.ENEMY_BASE_SPEED *
        enemy.speedMultiplier * waveSpeedFactor * speedBoost * dt;

      if (enemy.sprite.x - halfW < 0 || enemy.sprite.x + halfW > GAME_CONFIG.WIDTH) {
        shouldReverse = true;
        enemy.sprite.x = Phaser.Math.Clamp(enemy.sprite.x, halfW, GAME_CONFIG.WIDTH - halfW);
      }
    }

    if (shouldReverse) {
      this.enemyDirection *= -1;
      for (const enemy of this.enemies) {
        enemy.sprite.y += GAME_CONFIG.ENEMY_DESCENT;
      }
    }

    if (!this.dangerWarningTriggered) {
      const dangerThreshold = GAME_CONFIG.HEIGHT * 0.6;
      const inDanger = this.enemies.some(e => e.sprite.y > dangerThreshold);
      if (inDanger) {
        this.dangerWarningTriggered = true;
        this.playSound(SOUND_KEYS.DANGER_WARNING);
      }
    }
  }

  private updateBoss(dt: number): void {
    if (!this.boss) return;

    this.bossTime += dt;

    const centerX = GAME_CONFIG.WIDTH / 2;
    const amplitude = (GAME_CONFIG.WIDTH - GAME_CONFIG.BOSS_WIDTH) / 2 - 20;
    this.boss.sprite.x = centerX + Math.sin(this.bossTime * GAME_CONFIG.BOSS_SPEED) * amplitude;

    // R85.I8: encounter + enrage scaling. encounterMult ramps fire rate per
    // 5-wave encounter so wave-25 bosses are visibly nastier than wave-5.
    // enrageMult doubles the rate when HP dips below 25%, where the bar pulses.
    const encounterMult =
      1 + (this.boss.encounter - 1) * GAME_CONFIG.BOSS_FIRE_CHANCE_PER_ENCOUNTER;
    const healthPct = this.boss.maxHealth > 0
      ? this.boss.health / this.boss.maxHealth
      : 1;
    this.hud.setBoss(Math.max(0, healthPct), this.bossTime * 1000);
    const enrageMult = healthPct < GAME_CONFIG.BOSS_ENRAGE_THRESHOLD
      ? GAME_CONFIG.BOSS_ENRAGE_FIRE_MULTIPLIER
      : 1;
    const fireChance = GAME_CONFIG.BOSS_FIRE_CHANCE * 60 * encounterMult * enrageMult;
    for (const offset of this.boss.barrelOffsets) {
      if (Math.random() < fireChance * dt) {
        // R85.I3: boss bullets scale up from regular enemy bullets (+2 / +4)
        // to preserve threat hierarchy now that regular bullets are 8×18.
        const hasLaserRed = this.textures?.exists('laser_red') ?? false;
        const texKey = hasLaserRed
          ? 'laser_red'
          : this._spriteMode ? 'sprite_bullet_enemy' : 'bullet_enemy';
        const img = this.add.image(
          this.boss.sprite.x + offset,
          GAME_CONFIG.BOSS_SHOT_Y,
          texKey
        );
        img.setDisplaySize(
          GAME_CONFIG.ENEMY_BULLET_WIDTH + 2,
          GAME_CONFIG.ENEMY_BULLET_HEIGHT + 4
        );
        img.setDepth(5);

        const bullet: BulletState = {
          sprite: img,
          vy: GAME_CONFIG.ENEMY_BULLET_SPEED,
          damage: GAME_CONFIG.PLAYER_HIT_DAMAGE,
          isPlayer: false,
        };
        this.enemyBullets.push(bullet);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.rect.x += p.vx * dt;
      p.rect.y += p.vy * dt;
      p.life -= GAME_CONFIG.PARTICLE_DECAY * dt;
      p.rect.setAlpha(Math.max(0, p.life));

      if (p.life <= 0) {
        p.rect.destroy();
        this.particles.splice(i, 1);
      }
    }
  }

  private updateFieldPowerUps(dt: number): void {
    for (let i = this.fieldPowerUps.length - 1; i >= 0; i--) {
      const pu = this.fieldPowerUps[i];
      pu.sprite.y += pu.vy * dt;

      if (pu.sprite.y > GAME_CONFIG.HEIGHT + 10) {
        // R85.I4: kill the infinite yoyo tween before we destroy the sprite
        // so it doesn't outlive its target in the tween manager.
        this.tweens.killTweensOf(pu.sprite);
        pu.sprite.destroy();
        this.fieldPowerUps.splice(i, 1);
      }
    }
  }

  // -- Collisions --

  private aabbOverlap(
    ax: number, ay: number, aw: number, ah: number,
    bx: number, by: number, bw: number, bh: number
  ): boolean {
    return Math.abs(ax - bx) < (aw + bw) / 2 && Math.abs(ay - by) < (ah + bh) / 2;
  }

  private checkPlayerBulletCollisions(): void {
    for (let bi = this.playerBullets.length - 1; bi >= 0; bi--) {
      const bullet = this.playerBullets[bi];
      let consumed = false;

      if (this.boss) {
        if (this.aabbOverlap(
          bullet.sprite.x, bullet.sprite.y, GAME_CONFIG.PLAYER_BULLET_WIDTH, GAME_CONFIG.PLAYER_BULLET_HEIGHT,
          this.boss.sprite.x, this.boss.sprite.y, this.boss.width, this.boss.height
        )) {
          this.hitBoss(bullet.damage);
          bullet.sprite.destroy();
          this.playerBullets.splice(bi, 1);
          consumed = true;
        }
      }

      if (consumed) continue;

      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const enemy = this.enemies[ei];
        if (this.aabbOverlap(
          bullet.sprite.x, bullet.sprite.y, GAME_CONFIG.PLAYER_BULLET_WIDTH, GAME_CONFIG.PLAYER_BULLET_HEIGHT,
          enemy.sprite.x, enemy.sprite.y, enemy.width, enemy.height
        )) {
          this.hitEnemy(ei, bullet.damage);
          bullet.sprite.destroy();
          this.playerBullets.splice(bi, 1);
          break;
        }
      }
    }
  }

  private checkEnemyBulletCollisions(): void {
    if (this.isInvulnerable) return;

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = this.enemyBullets[i];
      if (this.aabbOverlap(
        bullet.sprite.x, bullet.sprite.y,
        GAME_CONFIG.ENEMY_BULLET_WIDTH + 2, GAME_CONFIG.ENEMY_BULLET_HEIGHT + 2,
        this.player.x, this.player.y,
        GAME_CONFIG.PLAYER_WIDTH, GAME_CONFIG.PLAYER_HEIGHT
      )) {
        this.hitPlayer();
        bullet.sprite.destroy();
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  private checkPowerUpCollisions(): void {
    const pickupDist = (GAME_CONFIG.PLAYER_WIDTH + GAME_CONFIG.POWERUP_SIZE) / 2;

    for (let i = this.fieldPowerUps.length - 1; i >= 0; i--) {
      const pu = this.fieldPowerUps[i];
      const dx = this.player.x - pu.sprite.x;
      const dy = this.player.y - pu.sprite.y;
      if (Math.sqrt(dx * dx + dy * dy) < pickupDist) {
        this.activatePowerUp(pu.type);
        this.hud.say(pu.type);
        // R85.I4: kill the pickup's yoyo tween so it doesn't outlive the
        // sprite — pickup is the hot path where leaks accumulate fastest.
        this.tweens.killTweensOf(pu.sprite);
        pu.sprite.destroy();
        this.fieldPowerUps.splice(i, 1);
      }
    }
  }

  // -- Hit handling --

  private hitEnemy(enemyIndex: number, damage: number): void {
    const enemy = this.enemies[enemyIndex];
    enemy.health -= damage;

    if (enemy.health <= 0) {
      this.killEnemy(enemyIndex);
    } else {
      this.playSound(SOUND_KEYS.HIT);
      enemy.sprite.setTint(LIGHT);
      this.time.delayedCall(100, () => {
        if (enemy.sprite.active) enemy.sprite.clearTint();
      });
    }
  }

  private killEnemy(enemyIndex: number): void {
    const enemy = this.enemies[enemyIndex];
    const x = enemy.sprite.x;
    const y = enemy.sprite.y;
    const def = ENEMY_DEFS[enemy.type];

    const scoreBonus = Math.floor(enemy.value * (1 + this.combo * GAME_CONFIG.COMBO_MULTIPLIER));
    this.score += scoreBonus * (this.scoreMultiplierActive ? 2 : 1);
    this.combo++;
    this.enemiesKilled++;

    if (this.score > this.highScore) this.highScore = this.score;
    this.reportScore(this.score, this.highScore);
    this.playSound(SOUND_KEYS.SCORE);
    this.cameras.main.shake(50, 0.003);

    this.spawnBurst(x, y, def.color);
    // R85.I7: Matrix-green halo on every kill — brands kills with the series
    // palette rather than the per-enemy tint (which can be red/yellow/cyan).
    // Decays via the existing particles[] loop so no new lifecycle code.
    this.spawnKillFlash(x, y);
    // R85.I7: every Nth kill in a combo chain fires a subtle green camera
    // flash. combo is post-increment above, so `combo % N === 0` triggers
    // on 5th/10th/15th/… kill without needing a separate counter. Shaping
    // reward schedule — makes streak upkeep feel like a chain of punches.
    if (this.combo > 0 && this.combo % ATMOSPHERE.COMBO_PULSE_EVERY === 0) {
      this.cameras.main.flash(
        ATMOSPHERE.COMBO_PULSE_DURATION,
        0, 255, 0,
        false, undefined, undefined, ATMOSPHERE.COMBO_PULSE_ALPHA,
      );
    }

    if (def.splits) {
      this.spawnVirusChildren(x, y);
    }

    if (Math.random() < GAME_CONFIG.POWERUP_DROP_CHANCE) {
      this.spawnPowerUp(x, y);
    }

    enemy.sprite.destroy();
    this.enemies.splice(enemyIndex, 1);

    this.tryUnlockAchievement(ACHIEVEMENTS.FIRST_KILL);
    if (this.enemiesKilled >= 100) {
      this.tryUnlockAchievement(ACHIEVEMENTS.ENEMIES_100);
    }
  }

  private hitBoss(damage: number): void {
    if (!this.boss) return;

    this.boss.health -= damage;
    this.playSound(SOUND_KEYS.HIT);

    this.boss.sprite.setTint(LIGHT);
    this.time.delayedCall(100, () => {
      if (this.boss?.sprite.active) this.boss.sprite.clearTint();
    });

    // R85.I8: short camera shake per hit — the 100ms white tint above is
    // lost against the 120×60 boss silhouette, and players need kinetic
    // confirmation they landed a hit. Intensity is small (0.003) so that
    // rapid-fire shots don't chain the shake into motion sickness; duration
    // is 50ms so overlapping shakes compose into a steady tremor rather
    // than spike-spike-spike.
    this.cameras.main.shake(
      GAME_CONFIG.BOSS_HIT_SHAKE_DURATION,
      GAME_CONFIG.BOSS_HIT_SHAKE_INTENSITY
    );

    if (this.boss.health <= 0) {
      this.defeatBoss();
    }
  }

  private defeatBoss(): void {
    if (!this.boss) return;

    const x = this.boss.sprite.x;
    const y = this.boss.sprite.y;
    // R85.I8: scale particle counts by encounter so bigger bosses get
    // bigger death throes. encounter 1 = 40/20/20/15 (pre-fix values),
    // encounter 3 = 56/28/28/21, encounter 5 = 72/36/36/27. Side bursts
    // and bottom burst scale in proportion via simple multipliers so the
    // visual "weight" stays consistent across encounter sizes.
    const encounter = this.boss.encounter;
    const mainCount =
      GAME_CONFIG.BOSS_DEFEAT_MAIN_PARTICLES_BASE +
      (encounter - 1) * GAME_CONFIG.BOSS_DEFEAT_PARTICLES_PER_ENCOUNTER;
    const sideCount = Math.round(mainCount * 0.5);
    const bottomCount = Math.round(mainCount * 0.375);

    this.spawnExplosion(x, y, ERROR, mainCount);
    this.spawnExplosion(x - 30, y, toNumber(TOKENS.warning), sideCount);
    this.spawnExplosion(x + 30, y, toNumber(TOKENS.warning), sideCount);
    this.spawnExplosion(x, y + 20, LIGHT, bottomCount);

    // R85.I8: camera juice — shake + green flash. Parity intent with
    // wave-complete's camera feedback but stronger because defeating the
    // boss is a multi-minute climax. Matrix-green flash matches the
    // arcade-wide "success" colour (wave-complete, menu selects).
    this.cameras.main.shake(
      GAME_CONFIG.BOSS_DEFEAT_SHAKE_DURATION,
      GAME_CONFIG.BOSS_DEFEAT_SHAKE_INTENSITY
    );
    this.cameras.main.flash(
      GAME_CONFIG.BOSS_DEFEAT_FLASH_DURATION,
      0, 255, 0,
      false, undefined, undefined,
      GAME_CONFIG.BOSS_DEFEAT_FLASH_ALPHA
    );

    const bossValue = this.boss.value * (this.scoreMultiplierActive ? 2 : 1);
    this.score += bossValue;
    if (this.score > this.highScore) this.highScore = this.score;
    this.reportScore(this.score, this.highScore);

    this.boss.sprite.destroy();
    this.hud.hideBoss();
    this.boss = null;
    this.isBossWave = false;

    this.playSound(SOUND_KEYS.BOSS_EXPLOSION);
    this.playSound(SOUND_KEYS.LEVEL_UP);
    this.tryUnlockAchievement(ACHIEVEMENTS.BOSS_DEFEAT);
  }

  private hitPlayer(): void {
    if (this.isInvulnerable || this.isGameOver) return;

    if (this.shieldActive) {
      // R85.I4: shield break no longer mutates the player sprite — the aura
      // Graphics owns the visual, and the next updateShieldAura() tick hides
      // it. restorePlayerVisuals() is defensive: if any future effect ever
      // touches player alpha/tint, this guarantees the player returns to a
      // clean state on shield-break.
      this.shieldActive = false;
      this.isInvulnerable = true;
      this.playSound(SOUND_KEYS.HIT);
      this.cameras.main.shake(200, 0.005);
      this.restorePlayerVisuals();
      this.time.delayedCall(GAME_CONFIG.INVULNERABLE_DURATION, () => {
        this.isInvulnerable = false;
        this.restorePlayerVisuals();
      });
      return;
    }

    this.playerHealth -= GAME_CONFIG.PLAYER_HIT_DAMAGE;
    this.playerHealth = Math.max(0, this.playerHealth);
    this.combo = 0;
    this.waveDamageTaken = true;
    this.playSound(SOUND_KEYS.HIT);
    this.cameras.main.shake(200, 0.005);

    const dying = this.playerHealth <= 0;
    const foot = this.player.y + GAME_CONFIG.PLAYER_HEIGHT / 2;
    // the game-over screen waits for the puff, or nobody would see it
    const smoke = dying ? this.playHeld('invaders_smoke', this.player.x, foot) : undefined;
    // red squares over the smoke read as debris, so a death has none
    if (!smoke) this.spawnExplosion(this.player.x, this.player.y, ERROR, 10);

    if (dying) {
      if (!smoke) {
        this.handleGameOver();
        return;
      }
      // play holds still while it smokes, so a ship nobody sees cannot fire
      this.isGameOver = true;
      this.player.setVisible(false);
      this.updateHUD(this.time.now);
      // the pack's puff is a few px at the foot of its frame, left of centre
      smoke.setScale(4).setOrigin(0.33, 1).setTint(SMOKE).once('animationcomplete', () => this.endGame());
      // two smaller puffs either side make one cloud of the wisp
      for (const dx of [-18, 18]) {
        this.playHeld('invaders_smoke', this.player.x + dx, foot - 4)?.setScale(3).setOrigin(0.33, 1).setTint(SMOKE);
      }
      return;
    }

    this.isInvulnerable = true;
    const flashEvent = this.time.addEvent({
      delay: 80,
      repeat: Math.floor(GAME_CONFIG.INVULNERABLE_DURATION / 80) - 1,
      callback: () => {
        if (this.player.active) this.player.setVisible(!this.player.visible);
      },
    });

    this.time.delayedCall(GAME_CONFIG.INVULNERABLE_DURATION, () => {
      this.isInvulnerable = false;
      flashEvent.destroy();
      // R85.I4: hard-restore the player instead of relying on the flash-toggle
      // parity landing on "visible". If anything ever throws mid-blink, this
      // still returns the player to a clean visible/alpha=1 state.
      this.restorePlayerVisuals();
    });
  }

  // -- Wave system --

  private spawnWave(): void {
    this.waveDamageTaken = false;
    this.dangerWarningTriggered = false;
    this.enemyDirection = 1;

    if (this.wave % 5 === 0) {
      this.spawnBossWave();
      return;
    }

    this.playSound(SOUND_KEYS.JACK_IN);

    for (let row = 0; row < GAME_CONFIG.WAVE_ROWS; row++) {
      for (let col = 0; col < GAME_CONFIG.WAVE_COLS; col++) {
        const type = this.getEnemyType(row);
        const def = ENEMY_DEFS[type];

        const x = GAME_CONFIG.GRID_START_X + col * GAME_CONFIG.GRID_COL_SPACING;
        const y = GAME_CONFIG.GRID_START_Y + row * GAME_CONFIG.GRID_ROW_SPACING;

        // R85.I1: enemies always use the procedural UFO/battleship
        // textures — the PNG sprites read as faces at game scale.
        // setScale(0.8) delivers the PG6 "visible 20% shrink" without
        // changing grid spacing or collision bounds.
        const sprite = this.add.sprite(x, y, `enemy_${type}`);
        sprite.setDepth(3);
        sprite.setScale(0.8);
        sprite.setTint(ROW_TINTS[row % ROW_TINTS.length]);

        this.enemies.push({
          sprite,
          type,
          health: def.health,
          maxHealth: def.health,
          value: def.value,
          speedMultiplier: def.speedMultiplier,
          width: GAME_CONFIG.ENEMY_WIDTH,
          height: GAME_CONFIG.ENEMY_HEIGHT,
        });
      }
    }
  }

  private getEnemyType(row: number): EnemyType {
    if (this.wave >= 10 && row === 0) return 'sentinel';
    if (this.wave <= 2) return 'code';
    if (this.wave <= 5) return Math.random() < 0.5 ? 'code' : 'agent';

    const rand = Math.random();
    if (rand < 0.3) return 'code';
    if (rand < 0.6) return 'agent';
    if (rand < 0.8) return 'sentinel';
    return 'virus';
  }

  private spawnBossWave(): void {
    this.isBossWave = true;
    this.bossSpawning = true;
    this.bossTime = 0;

    this.hud.say('bossIncoming');
    this.playSound(SOUND_KEYS.LEVEL_UP);

    this.time.delayedCall(GAME_CONFIG.BOSS_WARNING_MS, () => {
      this.bossSpawning = false;

      const encounter = this.wave / 5;
      const health = GAME_CONFIG.BOSS_BASE_HEALTH + (encounter - 1) * GAME_CONFIG.BOSS_HEALTH_PER_ENCOUNTER;
      const value = GAME_CONFIG.BOSS_BASE_VALUE * encounter;

      const sprite = this.add.sprite(GAME_CONFIG.WIDTH / 2, GAME_CONFIG.BOSS_Y, 'boss');
      sprite.setDepth(3);

      this.boss = {
        sprite,
        health,
        maxHealth: health,
        value,
        width: GAME_CONFIG.BOSS_WIDTH,
        height: GAME_CONFIG.BOSS_HEIGHT,
        barrelOffsets: [-30, 0, 30],
        // R85.I8: stamp encounter so updateBoss/defeatBoss can scale
        // without re-reading the scene's wave counter (which will tick
        // past this encounter's value post-defeat).
        encounter,
      };

      this.hud.showBoss();
    });
  }

  private checkWaveComplete(): void {
    if (this.waveTransitioning || this.bossSpawning) return;
    if (this.isBossWave && this.boss) return;
    if (this.enemies.length > 0) return;

    this.waveTransitioning = true;

    if (this.wave > 1 && !this.waveDamageTaken) {
      this.tryUnlockAchievement(ACHIEVEMENTS.PERFECT_WAVE);
    }

    if (this.wave >= 5) this.tryUnlockAchievement(ACHIEVEMENTS.WAVE_5);
    if (this.wave >= 10) this.tryUnlockAchievement(ACHIEVEMENTS.WAVE_10);
    if (this.wave >= 20) this.tryUnlockAchievement(ACHIEVEMENTS.WAVE_20);

    this.hud.say('waveComplete');
    this.playSound(SOUND_KEYS.LEVEL_UP);
    this.cameras.main.shake(150, 0.006);
    this.cameras.main.flash(150, 0, 255, 0, false, undefined, undefined, 0.15);

    this.playerHealth = GAME_CONFIG.PLAYER_MAX_HEALTH;
    this.clearAllBullets();

    this.time.delayedCall(GAME_CONFIG.WAVE_DELAY, () => {
      this.wave++;
      this.isBossWave = false;
      this.waveTransitioning = false;
      this.spawnWave();
    });
  }

  private checkGameOverConditions(): void {
    if (this.isGameOver || this.waveTransitioning) return;

    const playerTopY = this.player.y - GAME_CONFIG.PLAYER_HEIGHT / 2;
    for (const enemy of this.enemies) {
      if (enemy.sprite.y + enemy.height / 2 >= playerTopY) {
        this.handleGameOver();
        return;
      }
    }
  }

  private handleGameOver(): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.endGame();
  }

  private endGame(): void {
    if (this.combo >= 10) this.tryUnlockAchievement(ACHIEVEMENTS.COMBO_10);
    if (this.bulletTimeUses >= 5) this.tryUnlockAchievement(ACHIEVEMENTS.BULLET_TIME);
    if (this.score >= 10000) this.tryUnlockAchievement(ACHIEVEMENTS.HIGH_SCORE);

    this.playSound(SOUND_KEYS.GAME_OVER);
    this.cameras.main.shake(180, 0.012);
    this.cameras.main.flash(120, 0xff, 0x33, 0x66, false, undefined, undefined, 0.25);

    const reason = this.playerHealth <= 0 ? 'Ship destroyed' : 'Enemies reached your position';
    this.gameOver(this.score, reason, this.highScore, [
      { label: 'Wave', value: this.wave },
      { label: 'Enemies', value: this.enemiesKilled },
      { label: 'Max Combo', value: `${this.combo}×` },
      { label: 'Bullet Time', value: this.bulletTimeUses },
    ], this.wave, this.getGameDuration());
  }

  // -- Power-ups --

  private spawnPowerUp(x: number, y: number): void {
    const types: PowerUpType[] = ['rapidFire', 'shield', 'scoreMultiplier', 'bomb'];
    const type = types[Math.floor(Math.random() * types.length)];

    const kit = KIT_PICKUPS[type];
    const sprite = kit
      ? this.add.sprite(x, y, UI_TEXTURE, kit).setDisplaySize(GAME_CONFIG.POWERUP_SIZE, GAME_CONFIG.POWERUP_SIZE)
      : this.add.sprite(x, y, `powerup_${type}`);
    sprite.setDepth(4);

    // R85.I4: infinite yoyo tween. Before R85.I4 it was leaked — the sprite
    // got destroyed on pickup but the tween kept running against a destroyed
    // target forever, accumulating dangling targets across a run. Tweens are
    // now killed at every destroy site (pickup + off-screen cleanup).
    this.tweens.add({
      targets: sprite,
      scaleX: sprite.scaleX * 1.2,
      scaleY: sprite.scaleY * 1.2,
      alpha: 0.7,
      duration: 400,
      yoyo: true,
      repeat: -1,
    });

    this.fieldPowerUps.push({ sprite, type, vy: GAME_CONFIG.POWERUP_FALL_SPEED });
  }

  private activatePowerUp(type: PowerUpType): void {
    this.playSound(SOUND_KEYS.POWERUP);

    switch (type) {
      case 'rapidFire':
        this.rapidFireActive = true;
        this.time.delayedCall(POWERUP_DEFS.rapidFire.duration, () => {
          this.rapidFireActive = false;
        });
        break;

      case 'shield':
        // R85.I4: NO player-sprite mutation. The shield aura Graphics layer
        // handles the visual (see updateShieldAura). Before this change, the
        // shield call-site + updateHUD both setTexture/setTint on the player
        // every frame, and stacking several power-ups created pathological
        // interactions (Tom's "shooter becomes invisible" playtest note).
        this.shieldActive = true;
        break;

      case 'scoreMultiplier':
        this.scoreMultiplierActive = true;
        this.time.delayedCall(POWERUP_DEFS.scoreMultiplier.duration, () => {
          this.scoreMultiplierActive = false;
        });
        break;

      case 'bomb':
        this.activateBomb();
        break;
    }

    // R85.I4: invariant — no power-up activation can leave the player with
    // mutated alpha/tint/texture. Belt-and-braces for any future power-up
    // that might add its own visual effect.
    this.restorePlayerVisuals();
  }

  private activateBomb(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      this.spawnBurst(enemy.sprite.x, enemy.sprite.y, ENEMY_DEFS[enemy.type].color, 5);
      this.score += enemy.value;
      this.enemiesKilled++;
      enemy.sprite.destroy();
    }
    this.enemies = [];

    if (this.boss) {
      this.boss.health -= 20;
      if (this.boss.health <= 0) {
        this.defeatBoss();
      }
    }

    this.cameras.main.flash(200, 0, 255, 0);

    if (this.score > this.highScore) this.highScore = this.score;
    this.reportScore(this.score, this.highScore);
  }

  // -- Effects --

  // plays a held free-pack strip once; false when this checkout has none
  private playHeld(key: string, x: number, y: number): Phaser.GameObjects.Sprite | undefined {
    if (!this.textures.exists(key)) return undefined;
    if (!this.anims.exists(key)) {
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate: 12 });
    }
    const sprite = this.add.sprite(x, y, key).setDepth(6);
    sprite.play(key);
    sprite.once('animationcomplete', () => sprite.destroy());
    return sprite;
  }

  // the sparks when the free pack is here, today's squares when not
  private spawnBurst(x: number, y: number, color: number, count?: number): void {
    if (this.playHeld('invaders_sparks', x, y)) return;
    this.spawnExplosion(x, y, color, count);
  }

  private spawnExplosion(x: number, y: number, color: number, count: number = GAME_CONFIG.PARTICLE_COUNT): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const speed = GAME_CONFIG.PARTICLE_SPEED_MIN + Math.random() * (GAME_CONFIG.PARTICLE_SPEED_MAX - GAME_CONFIG.PARTICLE_SPEED_MIN);
      const size = 2 + Math.random() * 4;

      const rect = this.add.rectangle(x, y, size, size, color);
      rect.setAlpha(1);
      rect.setDepth(6);

      this.particles.push({
        rect,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
      });
    }
  }

  // R85.I7: Matrix-green kill flash — a single stationary rect spawned at the
  // enemy's death position. Riding the existing particles[] pool means the
  // decay loop (updateParticles) handles fade + teardown without bespoke
  // lifecycle code. The distinct depth (7) keeps the flash above the
  // explosion particles (6) so the bright halo visually sits on top of the
  // debris cloud, reading as "killing energy" rather than another shard.
  private spawnKillFlash(x: number, y: number): void {
    const rect = this.add.rectangle(
      x, y,
      ATMOSPHERE.KILL_FLASH_SIZE,
      ATMOSPHERE.KILL_FLASH_SIZE,
      MATRIX_COLORS.PRIMARY,
    );
    rect.setAlpha(ATMOSPHERE.KILL_FLASH_INITIAL_ALPHA);
    rect.setDepth(ATMOSPHERE.KILL_FLASH_DEPTH);
    this.particles.push({
      rect,
      vx: 0,
      vy: 0,
      life: ATMOSPHERE.KILL_FLASH_LIFE,
    });
  }

  private spawnVirusChildren(x: number, y: number): void {
    for (const offsetX of [-20, 20]) {
      // R85.I1: children inherit the procedural UFO silhouette + 20% shrink.
      const sprite = this.add.sprite(x + offsetX, y, 'enemy_code');
      sprite.setDepth(3);
      sprite.setScale(0.8);
      this.enemies.push({
        sprite,
        type: 'code',
        health: 1,
        maxHealth: 1,
        value: GAME_CONFIG.VIRUS_CHILD_VALUE,
        speedMultiplier: ENEMY_DEFS.code.speedMultiplier,
        width: GAME_CONFIG.ENEMY_WIDTH,
        height: GAME_CONFIG.ENEMY_HEIGHT,
      });
    }
  }

  // -- HUD --

  private updateHUD(time: number): void {
    this.hud.update({
      score: this.score,
      wave: this.wave,
      highScore: this.highScore,
      combo: this.combo,
      health: this.playerHealth / GAME_CONFIG.PLAYER_MAX_HEALTH,
      charge: this.bulletTimeCharge,
      ready: this.bulletTimeCharge >= 1 && !this.bulletTimeActive,
      time,
    });
    // R85.I4: shield visuals live on a separate layer — see updateShieldAura.
    // updateHUD no longer touches the player sprite at all, which means no
    // per-frame texture churn can interfere with the hit-blink setVisible()
    // toggle or any future alpha effect.
    this.updateShieldAura(time);
  }

  // R85.I4: keep the aura glued to the player and pulse alpha when active so
  // the shield reads as a living field rather than a static ring. Hidden when
  // shieldActive=false; the draw is skipped entirely in that case so the
  // Graphics object costs nothing beyond its presence.
  private updateShieldAura(time: number): void {
    if (!this.shieldAura) return;
    this.shieldAura.setPosition(this.player.x, this.player.y);
    if (!this.shieldActive) {
      if (this.shieldAura.visible) this.shieldAura.setVisible(false);
      return;
    }
    if (!this.shieldAura.visible) this.shieldAura.setVisible(true);
    const pulse = 0.75 + 0.25 * Math.sin(time * 0.005);
    this.shieldAura.setAlpha(pulse);
  }

  // -- Achievements --

  private tryUnlockAchievement(id: string): void {
    if (this.achievementsUnlocked.has(id)) return;
    this.achievementsUnlocked.add(id);
    this.unlockAchievement(id);
  }

  private checkAchievements(): void {
    if (this.combo >= 10) this.tryUnlockAchievement(ACHIEVEMENTS.COMBO_10);
    if (this.score >= 10000) this.tryUnlockAchievement(ACHIEVEMENTS.HIGH_SCORE);
    if (this.bulletTimeUses >= 5) this.tryUnlockAchievement(ACHIEVEMENTS.BULLET_TIME);
    if (this.enemiesKilled >= 100) this.tryUnlockAchievement(ACHIEVEMENTS.ENEMIES_100);
  }

  // -- Cleanup --

  private clearAllBullets(): void {
    for (const b of this.playerBullets) b.sprite.destroy();
    this.playerBullets = [];
    for (const b of this.enemyBullets) b.sprite.destroy();
    this.enemyBullets = [];
  }

  private getTestState(): Record<string, unknown> {
    return {
      score: this.score,
      highScore: this.highScore,
      wave: this.wave,
      combo: this.combo,
      playerHealth: this.playerHealth,
      playerX: this.player.x,
      isInvulnerable: this.isInvulnerable,
      shieldActive: this.shieldActive,
      rapidFireActive: this.rapidFireActive,
      scoreMultiplierActive: this.scoreMultiplierActive,
      bulletTimeActive: this.bulletTimeActive,
      bulletTimeUses: this.bulletTimeUses,
      bulletTimeCharge: this.bulletTimeCharge,
      enemiesKilled: this.enemiesKilled,
      waveDamageTaken: this.waveDamageTaken,
      isGameOver: this.isGameOver,
      isBossWave: this.isBossWave,
      bossHealth: this.boss?.health ?? null,
      enemyCount: this.enemies.length,
      playerBulletCount: this.playerBullets.length,
      enemyBulletCount: this.enemyBullets.length,
      fieldPowerUpCount: this.fieldPowerUps.length,
      waveTransitioning: this.waveTransitioning,
      countdownValue: this.countdownValue,
    };
  }

  shutdown(): void {
    this.stopBackgroundMusic();
    for (const e of this.enemies) e.sprite.destroy();
    this.enemies = [];
    for (const b of this.playerBullets) b.sprite.destroy();
    this.playerBullets = [];
    for (const b of this.enemyBullets) b.sprite.destroy();
    this.enemyBullets = [];
    for (const p of this.particles) p.rect.destroy();
    this.particles = [];
    // R85.I4: kill lingering yoyo tweens so scene teardown doesn't leak tween
    // targets into the next scene instance.
    for (const pu of this.fieldPowerUps) {
      this.tweens?.killTweensOf(pu.sprite);
      pu.sprite.destroy();
    }
    this.fieldPowerUps = [];

    if (this.boss) {
      this.boss.sprite.destroy();
      this.boss = null;
    }

    // R85.I7: scanline overlay Graphics cleanup. Phaser normally GCs scene
    // game objects on shutdown, but explicit destroy mirrors the pattern
    // used by shieldAura so any future refactor that loses
    // the implicit cleanup doesn't silently leak a 450-line Graphics.
    this.scanlineOverlay?.destroy();
    this.scanlineOverlay = undefined;

    this.input.keyboard?.removeAllKeys(true);
    super.shutdown();
  }
}
