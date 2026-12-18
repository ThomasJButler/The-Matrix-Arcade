import { describe, it, expect, vi, beforeEach } from 'vitest';
import Phaser from 'phaser';
import { MatrixInvadersGameScene } from './GameScene';
import { GAME_CONFIG, ACHIEVEMENTS, ATMOSPHERE, ROW_TINTS } from '../config';

// hud.test.ts pins the HUD's parts; here only what the scene tells it
vi.mock('../hud', () => ({
  createHud: () => ({ update: vi.fn(), say: vi.fn(), showBoss: vi.fn(), setBoss: vi.fn(), hideBoss: vi.fn() }),
}));

const C = GAME_CONFIG;

function collectPrototypeMethods(cls: new (...args: unknown[]) => unknown): string[] {
  const methods: string[] = [];
  let proto = cls.prototype;
  while (proto && proto !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key !== 'constructor' && typeof proto[key] === 'function' && !methods.includes(key)) {
        methods.push(key);
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
  return methods;
}

function createMockGraphics() {
  const g: Record<string, unknown> = {
    x: 0,
    y: 0,
    visible: true,
    fillStyle: vi.fn().mockReturnThis(),
    fillRect: vi.fn().mockReturnThis(),
    fillCircle: vi.fn().mockReturnThis(),
    fillRoundedRect: vi.fn().mockReturnThis(),
    fillTriangle: vi.fn().mockReturnThis(),
    lineStyle: vi.fn().mockReturnThis(),
    lineBetween: vi.fn().mockReturnThis(),
    strokeRect: vi.fn().mockReturnThis(),
    strokeRoundedRect: vi.fn().mockReturnThis(),
    strokeCircle: vi.fn().mockReturnThis(),
    clear: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    setDepth: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setPosition: vi.fn(function (this: Record<string, unknown>, px: number, py: number) { this.x = px; this.y = py; return this; }),
    setVisible: vi.fn(function (this: Record<string, unknown>, v: boolean) { this.visible = v; return this; }),
    generateTexture: vi.fn().mockReturnThis(),
  };
  return g;
}

function createMockText() {
  return {
    setText: vi.fn().mockReturnThis(),
    setColor: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setOrigin: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    x: 0,
    y: 0,
    visible: true,
  };
}

function createMockSprite(x = 0, y = 0) {
  const sprite: Record<string, unknown> = {
    x,
    y,
    active: true,
    visible: true,
    width: 40,
    height: 30,
    setX: vi.fn(function (this: Record<string, unknown>, v: number) { this.x = v; return this; }),
    setY: vi.fn(function (this: Record<string, unknown>, v: number) { this.y = v; return this; }),
    setPosition: vi.fn(function (this: Record<string, unknown>, px: number, py: number) { this.x = px; this.y = py; return this; }),
    setAlpha: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setRotation: vi.fn().mockReturnThis(),
    setTexture: vi.fn().mockReturnThis(),
    setVisible: vi.fn(function (this: Record<string, unknown>, v: boolean) { this.visible = v; return this; }),
    setScale: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    clearTint: vi.fn().mockReturnThis(),
    setOrigin: vi.fn().mockReturnThis(),
    setDisplaySize: vi.fn(function (this: Record<string, unknown>, w: number, h: number) {
      this.scaleX = w / (this.width as number);
      this.scaleY = h / (this.height as number);
      return this;
    }),
    play: vi.fn().mockReturnThis(),
    once: vi.fn().mockReturnThis(),
    destroy: vi.fn(function (this: Record<string, unknown>) { this.active = false; }),
  };
  return sprite;
}

function createMockRect(x = 0, y = 0, w = 10, h = 10) {
  return {
    x,
    y,
    width: w,
    height: h,
    setAlpha: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setStrokeStyle: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createTestScene(): any {
  const scene = new MatrixInvadersGameScene();

  for (const name of collectPrototypeMethods(MatrixInvadersGameScene)) {
    const fn = MatrixInvadersGameScene.prototype[name as keyof typeof MatrixInvadersGameScene.prototype];
    if (typeof fn === 'function') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      scene[name] = (fn as any).bind(scene);
    }
  }

  scene.playSound = vi.fn();
  scene.unlockAchievement = vi.fn();
  scene.reportScore = vi.fn();
  scene.gameOver = vi.fn();
  scene.emitGameEvent = vi.fn();
  scene.createMatrixText = vi.fn().mockImplementation(() => createMockText());
  scene.createMatrixBackground = vi.fn();
  scene.addMatrixRain = vi.fn().mockReturnValue({ getChildren: () => [] });
  scene.updateMatrixRain = vi.fn();
  scene.setupCommonInputs = vi.fn();
  scene.exposeTestState = vi.fn();

  scene.cameras = { main: { shake: vi.fn(), flash: vi.fn(), setBackgroundColor: vi.fn() } };
  scene.tweens = {
    add: vi.fn().mockReturnValue({ destroy: vi.fn() }),
    killTweensOf: vi.fn(),
    killAll: vi.fn(),
  };
  scene.time = {
    addEvent: vi.fn().mockReturnValue({ destroy: vi.fn(), delay: 0 }),
    // R85.I6: each delayedCall returns a fresh TimerEvent-like mock that
    // captures the callback + delay so tests can fire the timer directly and
    // assert its arguments. `remove` is included so clearPowerUpLegend's
    // `timer.remove(false)` path is exercised rather than throwing.
    delayedCall: vi.fn().mockImplementation((delay: number, callback: () => void) => ({
      destroy: vi.fn(),
      remove: vi.fn(),
      callback,
      delay,
    })),
    removeAllEvents: vi.fn(),
  };
  scene.input = {
    keyboard: {
      addKey: vi.fn().mockReturnValue({ isDown: false, on: vi.fn() }),
      removeAllKeys: vi.fn(),
      createCursorKeys: vi.fn().mockReturnValue({
        left: { isDown: false },
        right: { isDown: false },
        up: { isDown: false },
        down: { isDown: false },
      }),
    },
    on: vi.fn(),
    off: vi.fn(),
    activePointer: { isDown: false },
  };
  scene.add = {
    graphics: vi.fn().mockImplementation(() => createMockGraphics()),
    rectangle: vi.fn().mockImplementation((x: number, y: number, w: number, h: number) => createMockRect(x, y, w, h)),
    sprite: vi.fn().mockImplementation((x: number, y: number) => createMockSprite(x, y)),
    text: vi.fn().mockImplementation(() => createMockText()),
    circle: vi.fn().mockImplementation(() => ({ destroy: vi.fn() })),
    image: vi.fn().mockImplementation((x: number, y: number) => {
      const img: Record<string, unknown> = {
        x: x ?? 0,
        y: y ?? 0,
        displayWidth: 10,
        displayHeight: 10,
        setDisplaySize: vi.fn(function (this: Record<string, unknown>, w: number, h: number) {
          this.displayWidth = w;
          this.displayHeight = h;
          return this;
        }),
        setDepth: vi.fn().mockReturnThis(),
        setAlpha: vi.fn().mockReturnThis(),
        setAngle: vi.fn().mockReturnThis(),
        setOrigin: vi.fn().mockReturnThis(),
        setTint: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      };
      return img;
    }),
  };
  scene.make = {
    graphics: vi.fn().mockImplementation(() => createMockGraphics()),
  };
  scene.game = { config: { width: C.WIDTH, height: C.HEIGHT }, renderer: { type: 1 } };
  scene.scene = { restart: vi.fn(), start: vi.fn(), stop: vi.fn() };
  scene.scale = { width: C.WIDTH, height: C.HEIGHT };
  scene.events = { on: vi.fn(), off: vi.fn(), emit: vi.fn() };
  scene.sys = { game: scene.game };
  scene.registry = { get: vi.fn().mockReturnValue(undefined), set: vi.fn() };
  // the held free-pack art is absent unless a test says otherwise
  Object.assign(scene, {
    textures: { exists: vi.fn().mockReturnValue(false) },
    anims: { exists: vi.fn().mockReturnValue(false), create: vi.fn(), generateFrameNumbers: vi.fn().mockReturnValue([]) },
  });
  scene.isPaused = false;

  scene.resetState();
  return scene;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const s = (scene: any, key: string) => scene[key];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = (scene: any, method: string, ...args: unknown[]) => scene[method](...args);

describe('MatrixInvadersGameScene', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let scene: any;

  beforeEach(() => {
    scene = createTestScene();

    scene.player = createMockSprite(C.WIDTH / 2, C.HEIGHT - C.PLAYER_Y_OFFSET);
    scene.matrixRainGroup = { getChildren: () => [] };
    scene.hud = { update: vi.fn(), say: vi.fn(), showBoss: vi.fn(), setBoss: vi.fn(), hideBoss: vi.fn() };
    // R85.I4: shieldAura is created by createPlayer() in production; in tests
    // we inject a mock Graphics directly so handler unit tests don't need the
    // full create() lifecycle. Must carry x/y/visible state to survive round
    // trips through updateShieldAura().
    scene.shieldAura = createMockGraphics();

    scene.cursors = {
      left: { isDown: false },
      right: { isDown: false },
      up: { isDown: false },
      down: { isDown: false },
    };
    scene.spaceKey = { isDown: false };
    scene.wasdA = { isDown: false };
    scene.wasdD = { isDown: false };
    scene.bulletTimeKey = { isDown: false };

    (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(false);
    (Phaser as Record<string, unknown>).Math = {
      Clamp: (value: number, min: number, max: number) => Math.min(Math.max(value, min), max),
    };
  });

  describe('Skyline backdrop', () => {
    const skyline = (present: boolean) => {
      scene.textures = { exists: vi.fn((key: string) => present && key === 'invaders_skyline') };
      call(scene, 'createSkyline');
      return scene.add.image.mock.calls.filter((c: unknown[]) => c[2] === 'invaders_skyline');
    };

    it('stands the skyline along the bottom in green at 0.15, far back and under the rain, when the checkout has it', () => {
      expect(skyline(true)).toEqual([[400, 450, 'invaders_skyline']]);
      const img = scene.add.image.mock.results.at(-1).value;
      expect(img.setOrigin).toHaveBeenCalledWith(0.5, 1);
      expect(img.setTint).toHaveBeenCalledWith(0x00ff00);
      expect(img.setAlpha).toHaveBeenCalledWith(0.15);
      // the rain's glyphs sit at depth 0
      expect(img.setDepth.mock.calls[0][0]).toBeLessThan(0);
    });

    it('draws nothing in its place when the checkout has none', () => {
      expect(skyline(false)).toEqual([]);
    });
  });

  describe('Initial State', () => {
    it('starts with score 0', () => {
      expect(s(scene, 'score')).toBe(0);
    });

    it('starts with wave 1', () => {
      expect(s(scene, 'wave')).toBe(1);
    });

    it('starts at the wave in ?wave= under test mode only, so the glitch run can reach a boss', () => {
      const w = window as Window & { __TEST__?: boolean };
      window.history.replaceState(null, '', '/?test=1&wave=5');
      try {
        call(scene, 'resetState');
        expect(s(scene, 'wave')).toBe(1);
        w.__TEST__ = true;
        call(scene, 'resetState');
        expect(s(scene, 'wave')).toBe(5);
      } finally {
        delete w.__TEST__;
        window.history.replaceState(null, '', '/');
      }
    });

    it('starts with combo 0', () => {
      expect(s(scene, 'combo')).toBe(0);
    });

    it('starts with full health', () => {
      expect(s(scene, 'playerHealth')).toBe(C.PLAYER_MAX_HEALTH);
    });

    it('starts with no invulnerability', () => {
      expect(s(scene, 'isInvulnerable')).toBe(false);
    });

    it('starts with no shield', () => {
      expect(s(scene, 'shieldActive')).toBe(false);
    });

    it('starts with bullet time inactive', () => {
      expect(s(scene, 'bulletTimeActive')).toBe(false);
    });

    it('starts with bullet-time charge full', () => {
      expect(s(scene, 'bulletTimeCharge')).toBe(1);
    });

    it('starts with bullet-time ready-latch armed', () => {
      // `wasReady` guards the pulse edge — initially true so no pulse on spawn.
      expect(s(scene, 'bulletTimeWasReady')).toBe(true);
    });

    it('starts with 0 enemies killed', () => {
      expect(s(scene, 'enemiesKilled')).toBe(0);
    });

    it('starts with empty enemy array', () => {
      expect(s(scene, 'enemies')).toHaveLength(0);
    });

    it('starts with no bullets', () => {
      expect(s(scene, 'playerBullets')).toHaveLength(0);
      expect(s(scene, 'enemyBullets')).toHaveLength(0);
    });

    it('starts not transitioning', () => {
      expect(s(scene, 'waveTransitioning')).toBe(false);
    });

    it('starts not game over', () => {
      expect(s(scene, 'isGameOver')).toBe(false);
    });
  });

  describe('Player Movement', () => {
    it('moves left when left arrow pressed', () => {
      scene.cursors.left.isDown = true;
      const startX = scene.player.x;
      call(scene, 'handleMovement', 1 / 60);
      expect(scene.player.x).toBeLessThan(startX);
    });

    it('moves right when right arrow pressed', () => {
      scene.cursors.right.isDown = true;
      const startX = scene.player.x;
      call(scene, 'handleMovement', 1 / 60);
      expect(scene.player.x).toBeGreaterThan(startX);
    });

    it('moves left with A key', () => {
      scene.wasdA.isDown = true;
      const startX = scene.player.x;
      call(scene, 'handleMovement', 1 / 60);
      expect(scene.player.x).toBeLessThan(startX);
    });

    it('moves right with D key', () => {
      scene.wasdD.isDown = true;
      const startX = scene.player.x;
      call(scene, 'handleMovement', 1 / 60);
      expect(scene.player.x).toBeGreaterThan(startX);
    });

    it('clamps player to left boundary', () => {
      scene.player.x = 5;
      scene.cursors.left.isDown = true;
      call(scene, 'handleMovement', 1);
      expect(scene.player.x).toBe(C.PLAYER_WIDTH / 2);
    });

    it('clamps player to right boundary', () => {
      scene.player.x = C.WIDTH - 5;
      scene.cursors.right.isDown = true;
      call(scene, 'handleMovement', 1);
      expect(scene.player.x).toBe(C.WIDTH - C.PLAYER_WIDTH / 2);
    });

    it('does not move when no keys pressed', () => {
      const startX = scene.player.x;
      call(scene, 'handleMovement', 1 / 60);
      expect(scene.player.x).toBe(startX);
    });
  });

  describe('Player Shooting', () => {
    it('creates bullet when space is pressed', () => {
      scene.spaceKey.isDown = true;
      call(scene, 'handleShooting', 1000);
      expect(s(scene, 'playerBullets')).toHaveLength(1);
    });

    it('plays shoot sound', () => {
      scene.spaceKey.isDown = true;
      call(scene, 'handleShooting', 1000);
      expect(scene.playSound).toHaveBeenCalledWith('shoot');
    });

    it('respects fire cooldown', () => {
      scene.spaceKey.isDown = true;
      call(scene, 'handleShooting', 1000);
      call(scene, 'handleShooting', 1100);
      expect(s(scene, 'playerBullets')).toHaveLength(1);
    });

    it('fires again after cooldown expires', () => {
      scene.spaceKey.isDown = true;
      call(scene, 'handleShooting', 1000);
      call(scene, 'handleShooting', 1000 + C.FIRE_COOLDOWN);
      expect(s(scene, 'playerBullets')).toHaveLength(2);
    });

    it('does not fire when space is not pressed', () => {
      call(scene, 'handleShooting', 1000);
      expect(s(scene, 'playerBullets')).toHaveLength(0);
    });

    it('bullet has upward velocity', () => {
      scene.spaceKey.isDown = true;
      call(scene, 'handleShooting', 1000);
      expect(s(scene, 'playerBullets')[0].vy).toBe(-C.PLAYER_BULLET_SPEED);
    });
  });

  describe('Bullet Time', () => {
    it('activates on B key press', () => {
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(s(scene, 'bulletTimeActive')).toBe(true);
    });

    it('increments usage counter', () => {
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(s(scene, 'bulletTimeUses')).toBe(1);
    });

    it('plays power-up sound', () => {
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(scene.playSound).toHaveBeenCalledWith('powerup');
    });

    it('does not activate twice', () => {
      scene.bulletTimeActive = true;
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(s(scene, 'bulletTimeUses')).toBe(0);
    });

    it('says BULLET TIME through the HUD', () => {
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(scene.hud.say).toHaveBeenCalledWith('bulletTime');
    });

    it('schedules deactivation', () => {
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(scene.time.delayedCall).toHaveBeenCalledWith(C.BULLET_TIME_DURATION, expect.any(Function));
    });

    // R85.I2 — charge gate, drain, refill, READY pulse edge.
    it('refuses activation while charge is below full', () => {
      scene.bulletTimeCharge = 0.5;
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(s(scene, 'bulletTimeActive')).toBe(false);
      expect(s(scene, 'bulletTimeUses')).toBe(0);
    });

    it('arms the ready-latch (wasReady→false) on activation so the next refill can pulse', () => {
      (Phaser.Input.Keyboard as Record<string, unknown>).JustDown = vi.fn().mockReturnValue(true);
      scene.bulletTimeKey = { isDown: true };
      call(scene, 'handleBulletTime');
      expect(s(scene, 'bulletTimeWasReady')).toBe(false);
    });

    it('drains charge during active at 1 / BULLET_TIME_DURATION per ms', () => {
      scene.bulletTimeActive = true;
      scene.bulletTimeCharge = 1;
      call(scene, 'updateBulletTimeCharge', C.BULLET_TIME_DURATION / 2);
      expect(s(scene, 'bulletTimeCharge')).toBeCloseTo(0.5, 5);
    });

    it('drain clamps at 0', () => {
      scene.bulletTimeActive = true;
      scene.bulletTimeCharge = 0.1;
      call(scene, 'updateBulletTimeCharge', C.BULLET_TIME_DURATION);
      expect(s(scene, 'bulletTimeCharge')).toBe(0);
    });

    it('refills charge while inactive at 1 / BULLET_TIME_COOLDOWN per ms', () => {
      scene.bulletTimeActive = false;
      scene.bulletTimeCharge = 0;
      scene.bulletTimeWasReady = false;
      call(scene, 'updateBulletTimeCharge', C.BULLET_TIME_COOLDOWN / 4);
      expect(s(scene, 'bulletTimeCharge')).toBeCloseTo(0.25, 5);
    });

    it('refill clamps at 1 and says BULLET TIME READY exactly once on the edge', () => {
      scene.bulletTimeActive = false;
      scene.bulletTimeCharge = 0.95;
      scene.bulletTimeWasReady = false;
      call(scene, 'updateBulletTimeCharge', C.BULLET_TIME_COOLDOWN); // overshoot
      expect(s(scene, 'bulletTimeCharge')).toBe(1);
      expect(s(scene, 'bulletTimeWasReady')).toBe(true);
      expect(scene.hud.say.mock.calls).toEqual([['bulletTimeReady']]);

      // Subsequent ticks at full charge must not say it again.
      call(scene, 'updateBulletTimeCharge', 16);
      expect(scene.hud.say.mock.calls).toEqual([['bulletTimeReady']]);
    });

    it('says nothing when already ready (no edge to trigger on)', () => {
      scene.bulletTimeActive = false;
      scene.bulletTimeCharge = 1;
      scene.bulletTimeWasReady = true;
      call(scene, 'updateBulletTimeCharge', 100);
      expect(scene.hud.say).not.toHaveBeenCalled();
    });
  });

  describe('Bullet Updates', () => {
    it('moves player bullets upward', () => {
      scene.playerBullets = [{ sprite: createMockRect(400, 200), vy: -C.PLAYER_BULLET_SPEED, damage: 1, isPlayer: true }];
      call(scene, 'updatePlayerBullets', 1 / 60);
      expect(scene.playerBullets[0].sprite.y).toBeLessThan(200);
    });

    it('removes off-screen player bullets', () => {
      scene.playerBullets = [{ sprite: createMockRect(400, -5), vy: -C.PLAYER_BULLET_SPEED, damage: 1, isPlayer: true }];
      call(scene, 'updatePlayerBullets', 1 / 60);
      expect(scene.playerBullets).toHaveLength(0);
    });

    it('moves enemy bullets downward', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, 200, 3, 6), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      call(scene, 'updateEnemyBullets', 1 / 60);
      expect(scene.enemyBullets[0].sprite.y).toBeGreaterThan(200);
    });

    it('removes off-screen enemy bullets', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, C.HEIGHT + 15, 3, 6), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      call(scene, 'updateEnemyBullets', 1 / 60);
      expect(scene.enemyBullets).toHaveLength(0);
    });
  });

  describe('Enemy Movement', () => {
    it('moves enemies horizontally', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'updateEnemies', 1 / 60);
      expect(sprite.x).not.toBe(200);
    });

    it('reverses direction on wall hit', () => {
      const sprite = createMockSprite(C.WIDTH - 10, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      scene.enemyDirection = 1;
      call(scene, 'updateEnemies', 0.5);
      expect(s(scene, 'enemyDirection')).toBe(-1);
    });

    it('descends on wall hit', () => {
      const sprite = createMockSprite(C.WIDTH - 10, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      scene.enemyDirection = 1;
      call(scene, 'updateEnemies', 0.5);
      expect(sprite.y).toBe(100 + C.ENEMY_DESCENT);
    });

    it('does nothing with empty enemies', () => {
      scene.enemies = [];
      expect(() => call(scene, 'updateEnemies', 1 / 60)).not.toThrow();
    });
  });

  describe('Enemy Shooting', () => {
    it('fires bullets probabilistically', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      vi.spyOn(Math, 'random').mockReturnValue(0);
      call(scene, 'handleEnemyShooting', 1 / 60);
      expect(s(scene, 'enemyBullets').length).toBeGreaterThanOrEqual(1);
      vi.restoreAllMocks();
    });

    it('enemy bullets have downward velocity', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      vi.spyOn(Math, 'random').mockReturnValue(0);
      call(scene, 'handleEnemyShooting', 1 / 60);
      expect(s(scene, 'enemyBullets')[0].vy).toBe(C.ENEMY_BULLET_SPEED);
      vi.restoreAllMocks();
    });
  });

  // R85.I3: Tom's playtest — "enemy bullets Needs to be bigger". These
  // tests lock the contract so a future config tweak can't silently shrink
  // them back to the pre-R85 3×6 pigeon-pellets. Size invariants first,
  // then spawn-dimension parity, then the trail-ghost cadence.
  describe('R85.I3 Enemy Bullet Size + Trail', () => {
    it('enemy bullet width >= 8 (visibility floor)', () => {
      expect(C.ENEMY_BULLET_WIDTH).toBeGreaterThanOrEqual(8);
    });

    it('enemy bullet height >= 16 (visibility floor)', () => {
      expect(C.ENEMY_BULLET_HEIGHT).toBeGreaterThanOrEqual(16);
    });

    it('enemy bullet is taller than player bullet (threat hierarchy)', () => {
      // Players read "incoming threat" partly from size; enemy projectiles
      // must dominate their own visually.
      expect(C.ENEMY_BULLET_HEIGHT).toBeGreaterThan(C.PLAYER_BULLET_HEIGHT);
    });

    it('spawned enemy bullet displaySize matches config exactly', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      vi.spyOn(Math, 'random').mockReturnValue(0);
      call(scene, 'handleEnemyShooting', 1 / 60);
      const bullet = s(scene, 'enemyBullets')[0].sprite;
      expect(bullet.displayWidth).toBe(C.ENEMY_BULLET_WIDTH);
      expect(bullet.displayHeight).toBe(C.ENEMY_BULLET_HEIGHT);
      vi.restoreAllMocks();
    });

    it('draws an enemy shot in the bright drawn texture even when the dark PNG shots are loaded', () => {
      scene.textures = { exists: vi.fn(() => true) };
      scene._spriteMode = true;
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      vi.spyOn(Math, 'random').mockReturnValue(0);
      call(scene, 'handleEnemyShooting', 1 / 60);
      expect(scene.add.image.mock.calls.at(-1)[2]).toBe('bullet_enemy');
      vi.restoreAllMocks();
    });

    it('spawns a trail particle once per interval when bullets alive', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, 200, C.ENEMY_BULLET_WIDTH, C.ENEMY_BULLET_HEIGHT), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      scene.particles = [];
      // First tick: accumulator crosses the interval, expect 1 trail.
      call(scene, 'updateEnemyBullets', C.ENEMY_BULLET_TRAIL_INTERVAL + 0.001);
      expect(scene.particles.length).toBe(1);
    });

    it('does not double-spawn trails within one interval', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, 200, C.ENEMY_BULLET_WIDTH, C.ENEMY_BULLET_HEIGHT), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      scene.particles = [];
      // Two sub-interval ticks should spawn AT MOST one trail, not two.
      const half = C.ENEMY_BULLET_TRAIL_INTERVAL * 0.4;
      call(scene, 'updateEnemyBullets', half);
      call(scene, 'updateEnemyBullets', half);
      expect(scene.particles.length).toBeLessThanOrEqual(1);
    });

    it('does not spawn trails when no enemy bullets alive', () => {
      scene.enemyBullets = [];
      scene.particles = [];
      // Even with a huge dt, an idle scene should allocate nothing.
      call(scene, 'updateEnemyBullets', C.ENEMY_BULLET_TRAIL_INTERVAL * 10);
      expect(scene.particles.length).toBe(0);
    });

    it('trail spawned below bullet follows bullet position', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, 200, C.ENEMY_BULLET_WIDTH, C.ENEMY_BULLET_HEIGHT), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      scene.particles = [];
      call(scene, 'updateEnemyBullets', C.ENEMY_BULLET_TRAIL_INTERVAL + 0.001);
      expect(scene.particles[0].rect.x).toBe(400);
      // Trail is nudged upward by HEIGHT/2 so it sits "behind" the downward-moving bullet.
      expect(scene.particles[0].rect.y).toBeLessThan(scene.enemyBullets[0].sprite.y);
    });

    it('lays each trail ghost as a 4 x 12 streak, one interval of travel, so the tail is a line and not dots', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, 200, C.ENEMY_BULLET_WIDTH, C.ENEMY_BULLET_HEIGHT), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      scene.particles = [];
      call(scene, 'updateEnemyBullets', C.ENEMY_BULLET_TRAIL_INTERVAL + 0.001);
      expect([scene.particles[0].rect.width, scene.particles[0].rect.height]).toEqual([4, 12]);
    });

    it('trail rect uses particles pool (decays through updateParticles)', () => {
      scene.enemyBullets = [{ sprite: createMockRect(400, 200, C.ENEMY_BULLET_WIDTH, C.ENEMY_BULLET_HEIGHT), vy: C.ENEMY_BULLET_SPEED, damage: 5, isPlayer: false }];
      scene.particles = [];
      call(scene, 'updateEnemyBullets', C.ENEMY_BULLET_TRAIL_INTERVAL + 0.001);
      expect(scene.particles[0].life).toBeGreaterThan(0);
      // Existing decay loop must strip the trail cleanly — no orphaned rects.
      call(scene, 'updateParticles', 10);
      expect(scene.particles.length).toBe(0);
    });
  });

  describe('Collision Detection', () => {
    it('detects AABB overlap', () => {
      const result = call(scene, 'aabbOverlap', 100, 100, 20, 20, 110, 110, 20, 20);
      expect(result).toBe(true);
    });

    it('detects no overlap when far apart', () => {
      const result = call(scene, 'aabbOverlap', 100, 100, 20, 20, 200, 200, 20, 20);
      expect(result).toBe(false);
    });
  });

  describe('Hit Enemy', () => {
    it('reduces enemy health', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'agent', health: 2, maxHealth: 2, value: 30, speedMultiplier: 1.5, width: 40, height: 30 }];
      call(scene, 'hitEnemy', 0, 1);
      expect(scene.enemies[0].health).toBe(1);
    });

    it('plays hit sound on damage', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'agent', health: 2, maxHealth: 2, value: 30, speedMultiplier: 1.5, width: 40, height: 30 }];
      call(scene, 'hitEnemy', 0, 1);
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });

    it('flashes enemy in the light token (#CCFFCC) on hit', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'agent', health: 2, maxHealth: 2, value: 30, speedMultiplier: 1.5, width: 40, height: 30 }];
      call(scene, 'hitEnemy', 0, 1);
      expect(sprite.setTint).toHaveBeenCalledWith(0xccffcc);
    });
  });

  describe('Kill Enemy', () => {
    it('bursts every enemy a bomb clears into sparks when the checkout has them', () => {
      scene.textures.exists.mockImplementation((key: string) => key === 'invaders_sparks');
      scene.enemies = [100, 200].map((x) => ({ sprite: createMockSprite(x, 80), type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }));
      scene.add.rectangle.mockClear();
      call(scene, 'activateBomb');
      const sparks = scene.add.sprite.mock.calls.filter((c: unknown[]) => c[2] === 'invaders_sparks');
      expect(sparks).toEqual([[200, 80, 'invaders_sparks'], [100, 80, 'invaders_sparks']]);
      expect(scene.add.rectangle).not.toHaveBeenCalled();
    });

    it('bursts into the free pack\'s sparks, not squares, when the checkout has them', () => {
      scene.textures.exists.mockImplementation((key: string) => key === 'invaders_sparks');
      scene.enemies = [{ sprite: createMockSprite(200, 100), type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      scene.add.rectangle.mockClear();
      call(scene, 'killEnemy', 0);
      const sparks = scene.add.sprite.mock.calls.filter((c: unknown[]) => c[2] === 'invaders_sparks');
      expect(sparks).toEqual([[200, 100, 'invaders_sparks']]);
      expect(scene.add.sprite.mock.results.at(-1).value.play).toHaveBeenCalledWith('invaders_sparks');
      // the kill flash's fading square read as a dark box round the sparks
      expect(scene.add.rectangle).not.toHaveBeenCalled();
    });

    it('adds score with combo multiplier', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      scene.combo = 5;
      call(scene, 'killEnemy', 0);
      expect(s(scene, 'score')).toBe(Math.floor(10 * (1 + 5 * C.COMBO_MULTIPLIER)));
    });

    it('doubles score with score multiplier active', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      scene.scoreMultiplierActive = true;
      call(scene, 'killEnemy', 0);
      expect(s(scene, 'score')).toBe(20);
    });

    it('increments combo', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(s(scene, 'combo')).toBe(1);
    });

    it('increments enemies killed', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(s(scene, 'enemiesKilled')).toBe(1);
    });

    it('reports score', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.reportScore).toHaveBeenCalled();
    });

    it('plays score sound', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.playSound).toHaveBeenCalledWith('score');
    });

    it('removes enemy from array', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.enemies).toHaveLength(0);
    });

    it('destroys enemy sprite', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(sprite.destroy).toHaveBeenCalled();
    });

    it('unlocks first kill achievement', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.FIRST_KILL);
    });

    it('updates high score when exceeded', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'sentinel', health: 1, maxHealth: 3, value: 50, speedMultiplier: 1.2, width: 40, height: 30 }];
      scene.highScore = 0;
      call(scene, 'killEnemy', 0);
      expect(s(scene, 'highScore')).toBe(s(scene, 'score'));
    });
  });

  describe('Virus Split', () => {
    it('spawns 2 children on virus kill', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'virus', health: 1, maxHealth: 1, value: 20, speedMultiplier: 2.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.enemies).toHaveLength(2);
    });

    it('children are code type', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'virus', health: 1, maxHealth: 1, value: 20, speedMultiplier: 2.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.enemies[0].type).toBe('code');
      expect(scene.enemies[1].type).toBe('code');
    });

    it('children have reduced value', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'virus', health: 1, maxHealth: 1, value: 20, speedMultiplier: 2.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.enemies[0].value).toBe(C.VIRUS_CHILD_VALUE);
    });

    it('children positioned at offsets', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'virus', health: 1, maxHealth: 1, value: 20, speedMultiplier: 2.0, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.enemies[0].sprite.x).toBe(180);
      expect(scene.enemies[1].sprite.x).toBe(220);
    });
  });

  describe('Hit Player', () => {
    it('reduces health', () => {
      call(scene, 'hitPlayer');
      expect(s(scene, 'playerHealth')).toBe(C.PLAYER_MAX_HEALTH - C.PLAYER_HIT_DAMAGE);
    });

    it('resets combo', () => {
      scene.combo = 5;
      call(scene, 'hitPlayer');
      expect(s(scene, 'combo')).toBe(0);
    });

    it('sets wave damage taken', () => {
      call(scene, 'hitPlayer');
      expect(s(scene, 'waveDamageTaken')).toBe(true);
    });

    it('plays hit sound', () => {
      call(scene, 'hitPlayer');
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });

    it('shakes camera', () => {
      call(scene, 'hitPlayer');
      expect(scene.cameras.main.shake).toHaveBeenCalled();
    });

    it('sets invulnerability', () => {
      call(scene, 'hitPlayer');
      expect(s(scene, 'isInvulnerable')).toBe(true);
    });

    it('does not reduce health when invulnerable', () => {
      scene.isInvulnerable = true;
      call(scene, 'hitPlayer');
      expect(s(scene, 'playerHealth')).toBe(C.PLAYER_MAX_HEALTH);
    });

    it('triggers game over at 0 health', () => {
      scene.playerHealth = C.PLAYER_HIT_DAMAGE;
      call(scene, 'hitPlayer');
      expect(scene.gameOver).toHaveBeenCalled();
    });

    it('goes up in the free pack\'s smoke, and ends the game when the puff has gone, when the checkout has it', () => {
      scene.textures.exists.mockImplementation((key: string) => key === 'invaders_smoke');
      scene.playerHealth = C.PLAYER_HIT_DAMAGE;
      call(scene, 'hitPlayer');
      const at = scene.add.sprite.mock.calls.findIndex((c: unknown[]) => c[2] === 'invaders_smoke');
      // the pack's puff is a few px tall at the foot of its 48 px frame
      expect(scene.add.sprite.mock.calls[at].slice(0, 2)).toEqual([scene.player.x, scene.player.y + C.PLAYER_HEIGHT / 2]);
      expect(scene.add.sprite.mock.results[at].value.setScale).toHaveBeenCalledWith(4);
      expect(scene.gameOver).not.toHaveBeenCalled();
      // play holds still while it smokes, so a ship nobody sees cannot fire
      expect(s(scene, 'isGameOver')).toBe(true);
      expect(scene.hud.update.mock.lastCall?.[0].health).toBe(0);
      const smoke = scene.add.sprite.mock.results[at].value;
      for (const [event, done] of smoke.once.mock.calls) if (event === 'animationcomplete') done();
      expect(scene.gameOver).toHaveBeenCalledTimes(1);
    });

    it('dies in three soft puffs of smoke and no red debris, ending the game once', () => {
      scene.textures.exists.mockImplementation((key: string) => key === 'invaders_smoke');
      const burst = vi.spyOn(scene, 'spawnExplosion');
      scene.playerHealth = C.PLAYER_HIT_DAMAGE;
      call(scene, 'hitPlayer');
      expect(burst).not.toHaveBeenCalled();
      const puffs = scene.add.sprite.mock.results
        .filter((_: unknown, i: number) => scene.add.sprite.mock.calls[i][2] === 'invaders_smoke')
        .map((r: { value: Record<string, { mock: { calls: unknown[][] } }> }) => r.value);
      expect(puffs).toHaveLength(3);
      for (const puff of puffs) expect(puff.setTint.mock.calls).toEqual([[0x6ea16e]]);
      for (const puff of puffs) for (const [event, done] of puff.once.mock.calls) if (event === 'animationcomplete') (done as () => void)();
      expect(scene.gameOver).toHaveBeenCalledTimes(1);
    });

    it('does not go below 0 health', () => {
      scene.playerHealth = 3;
      call(scene, 'hitPlayer');
      expect(s(scene, 'playerHealth')).toBe(0);
    });
  });

  describe('Shield Mechanics', () => {
    it('absorbs hit without health loss', () => {
      scene.shieldActive = true;
      call(scene, 'hitPlayer');
      expect(s(scene, 'playerHealth')).toBe(C.PLAYER_MAX_HEALTH);
    });

    it('deactivates shield on hit', () => {
      scene.shieldActive = true;
      call(scene, 'hitPlayer');
      expect(s(scene, 'shieldActive')).toBe(false);
    });

    it('grants invulnerability after shield break', () => {
      scene.shieldActive = true;
      call(scene, 'hitPlayer');
      expect(s(scene, 'isInvulnerable')).toBe(true);
    });

    it('plays hit sound on shield break', () => {
      scene.shieldActive = true;
      call(scene, 'hitPlayer');
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });
  });

  describe('Wave System', () => {
    it('spawns 40 enemies for non-boss wave', () => {
      call(scene, 'spawnWave');
      expect(s(scene, 'enemies')).toHaveLength(C.WAVE_COLS * C.WAVE_ROWS);
    });

    it('keeps the top row clear of the top band, which ends at y28', () => {
      call(scene, 'spawnWave');
      const top = Math.min(...s(scene, 'enemies').map((e: { sprite: { y: number } }) => e.sprite.y));
      // drawn at 80%, so the sprite's top is 0.4 of its height above centre
      expect(top - C.ENEMY_HEIGHT * 0.4).toBeGreaterThanOrEqual(28);
    });

    it('starts the lowest row no lower than before the move (y187), so the march takes as many drops', () => {
      call(scene, 'spawnWave');
      const lowest = Math.max(...s(scene, 'enemies').map((e: { sprite: { y: number } }) => e.sprite.y));
      expect(lowest).toBeLessThanOrEqual(187);
    });

    it('spawns only code enemies on wave 1', () => {
      scene.wave = 1;
      call(scene, 'spawnWave');
      expect(s(scene, 'enemies').every((e: { type: string }) => e.type === 'code')).toBe(true);
    });

    it('forces sentinel in top row from wave 10', () => {
      scene.wave = 10;
      call(scene, 'spawnWave');
      const topRowEnemies = s(scene, 'enemies').filter(
        (_: unknown, i: number) => i < C.WAVE_COLS
      );
      expect(topRowEnemies.every((e: { type: string }) => e.type === 'sentinel')).toBe(true);
    });

    it('spawns boss wave on wave 5', () => {
      scene.wave = 5;
      call(scene, 'spawnWave');
      expect(s(scene, 'isBossWave')).toBe(true);
    });

    it('spawns boss wave on wave 10', () => {
      scene.wave = 10;
      scene.enemies = [];
      call(scene, 'spawnBossWave');
      expect(s(scene, 'isBossWave')).toBe(true);
      expect(s(scene, 'bossSpawning')).toBe(true);
    });

    it('says BOSS INCOMING through the HUD', () => {
      scene.wave = 5;
      call(scene, 'spawnWave');
      expect(scene.hud.say).toHaveBeenCalledWith('bossIncoming');
    });
  });

  // R85.I1 — enemy sprite contract regression tripwire.
  //
  // Guards three invariants that Tom's 2026-04-20 playtest surfaced:
  //   1. Enemies use the procedural UFO textures (`enemy_<type>`) regardless
  //      of `spriteMode`. The PNG fallbacks scaled as face-like blobs.
  //   2. Per-row tint from ROW_TINTS applies for PG6 colour variation.
  //   3. 20% visible shrink (PG6) lands via setScale(0.8), without touching
  //      grid spacing or collision width/height.
  // Virus children inherit the same contract so split enemies stay consistent.
  describe('R85.I1 enemy sprite contract', () => {
    it('spawns enemies with procedural enemy_<type> texture keys (not sprite_enemy_*)', () => {
      scene.wave = 1;
      scene._spriteMode = true; // even with sprite-mode on, enemies stay procedural
      scene.add.sprite.mockClear();
      call(scene, 'spawnWave');

      const enemyCalls = scene.add.sprite.mock.calls.filter(
        (args: unknown[]) => typeof args[2] === 'string' && String(args[2]).startsWith('enemy_')
      );
      expect(enemyCalls).toHaveLength(C.WAVE_COLS * C.WAVE_ROWS);
      for (const args of enemyCalls) {
        const key = String(args[2]);
        expect(key).toMatch(/^enemy_(code|agent|sentinel|virus)$/);
        expect(key.startsWith('sprite_enemy_')).toBe(false);
      }
    });

    it('applies ROW_TINTS[row] to every spawned enemy', () => {
      scene.wave = 1;
      call(scene, 'spawnWave');
      const enemies = s(scene, 'enemies') as Array<{ sprite: { setTint: ReturnType<typeof vi.fn> } }>;
      for (let i = 0; i < enemies.length; i++) {
        const row = Math.floor(i / C.WAVE_COLS);
        expect(enemies[i].sprite.setTint).toHaveBeenCalledWith(ROW_TINTS[row % ROW_TINTS.length]);
      }
    });

    it('shrinks every spawned enemy to 80% via setScale (PG6 20% shrink)', () => {
      scene.wave = 1;
      call(scene, 'spawnWave');
      const enemies = s(scene, 'enemies') as Array<{ sprite: { setScale: ReturnType<typeof vi.fn> } }>;
      for (const e of enemies) {
        expect(e.sprite.setScale).toHaveBeenCalledWith(0.8);
      }
    });

    it('virus split children use enemy_code texture with 20% shrink', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'virus', health: 1, maxHealth: 1, value: 20, speedMultiplier: 2.0, width: 40, height: 30 }];
      scene.add.sprite.mockClear();
      call(scene, 'killEnemy', 0);

      const childCalls = scene.add.sprite.mock.calls.filter(
        (args: unknown[]) => args[2] === 'enemy_code'
      );
      expect(childCalls).toHaveLength(2);
      for (const child of s(scene, 'enemies') as Array<{ sprite: { setScale: ReturnType<typeof vi.fn> } }>) {
        expect(child.sprite.setScale).toHaveBeenCalledWith(0.8);
      }
    });
  });

  describe('Wave Complete', () => {
    it('triggers when all enemies dead', () => {
      scene.enemies = [];
      scene.boss = null;
      scene.isBossWave = false;
      scene.bossSpawning = false;
      call(scene, 'checkWaveComplete');
      expect(s(scene, 'waveTransitioning')).toBe(true);
    });

    it('restores health on complete', () => {
      scene.enemies = [];
      scene.playerHealth = 50;
      call(scene, 'checkWaveComplete');
      expect(s(scene, 'playerHealth')).toBe(C.PLAYER_MAX_HEALTH);
    });

    it('plays level-up sound', () => {
      scene.enemies = [];
      call(scene, 'checkWaveComplete');
      expect(scene.playSound).toHaveBeenCalledWith('levelUp');
    });

    it('says wave complete through the HUD', () => {
      scene.enemies = [];
      call(scene, 'checkWaveComplete');
      expect(scene.hud.say).toHaveBeenCalledWith('waveComplete');
    });

    it('does not trigger during transition', () => {
      scene.enemies = [];
      scene.waveTransitioning = true;
      call(scene, 'checkWaveComplete');
      expect(scene.playSound).not.toHaveBeenCalled();
    });

    it('does not trigger during boss spawning', () => {
      scene.enemies = [];
      scene.bossSpawning = true;
      call(scene, 'checkWaveComplete');
      expect(s(scene, 'waveTransitioning')).toBe(false);
    });

    it('does not trigger with boss alive', () => {
      scene.enemies = [];
      scene.isBossWave = true;
      scene.boss = { health: 50 };
      call(scene, 'checkWaveComplete');
      expect(s(scene, 'waveTransitioning')).toBe(false);
    });
  });

  describe('Boss Battle', () => {
    function createBoss(encounter = 1, health = 50) {
      scene.boss = {
        sprite: createMockSprite(C.WIDTH / 2, C.BOSS_Y),
        health,
        maxHealth: health,
        value: 500 * encounter,
        width: C.BOSS_WIDTH,
        height: C.BOSS_HEIGHT,
        barrelOffsets: [-30, 0, 30],
        encounter,
      };
      scene.isBossWave = true;
    }

    it('reduces boss health on hit', () => {
      createBoss();
      call(scene, 'hitBoss', 1);
      expect(scene.boss.health).toBe(49);
    });

    it('plays hit sound on boss damage', () => {
      createBoss();
      call(scene, 'hitBoss', 1);
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });

    it('defeats boss when health reaches 0', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      expect(s(scene, 'boss')).toBeNull();
    });

    it('awards score on boss defeat', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      expect(s(scene, 'score')).toBe(500);
    });

    it('unlocks boss defeat achievement', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.BOSS_DEFEAT);
    });

    it('clears boss flag on defeat', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      expect(s(scene, 'isBossWave')).toBe(false);
    });

    it('creates explosion on defeat', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      expect(s(scene, 'particles').length).toBeGreaterThan(0);
    });

    it('destroys the boss and takes its bar off the HUD on defeat', () => {
      createBoss();
      const bossSprite = scene.boss.sprite;
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      expect(bossSprite.destroy).toHaveBeenCalled();
      expect(scene.hud.hideBoss).toHaveBeenCalled();
    });

    it('puts the boss bar up when the boss lands, and feeds it the health left', () => {
      scene.wave = 5;
      call(scene, 'spawnBossWave');
      const landing = scene.time.delayedCall.mock.results.at(-1).value;
      landing.callback();
      expect(scene.hud.showBoss).toHaveBeenCalled();
      scene.boss.health = scene.boss.maxHealth / 4;
      call(scene, 'updateBoss', 0.016);
      expect(scene.hud.setBoss).toHaveBeenLastCalledWith(0.25, expect.any(Number));
    });

    it('lands the boss at y70, below the boss bar in the top band', () => {
      scene.wave = 5;
      call(scene, 'spawnBossWave');
      scene.time.delayedCall.mock.results.at(-1).value.callback();
      expect(scene.boss.sprite.y).toBe(70);
    });

    it('fires from y90, where its shots left before it moved down, so the ship gets as long to dodge', () => {
      createBoss();
      scene.boss.sprite.y = 70;
      const random = vi.spyOn(Math, 'random').mockReturnValue(0);
      try {
        call(scene, 'updateBoss', 0.016);
      } finally {
        random.mockRestore();
      }
      const ys = s(scene, 'enemyBullets').map((b: { sprite: { y: number } }) => b.sprite.y);
      expect(ys.length).toBeGreaterThan(0);
      expect(new Set(ys)).toEqual(new Set([90]));
    });

    it('boss moves sinusoidally', () => {
      createBoss();
      const startX = scene.boss.sprite.x;
      call(scene, 'updateBoss', 0.5);
      expect(scene.boss.sprite.x).not.toBe(startX);
    });
  });

  // R85.I8 — Boss verify + polish. Tom's testing-doc note was *"Boss (if any)
  // fires correctly — not got to boss yet"*. Static audit surfaced four bugs
  // behind that deferred live-test:
  //   (1) Boss fired 6-7× less often than a regular 40-enemy wave — climax
  //       felt less threatening than the wave it replaces.
  //   (2) Difficulty curve scaled health + value per encounter but fire rate
  //       was fixed → wave-25 bosses felt like wave-5 bosses.
  //   (3) No enrage mechanic — the RED healthbar at <25% HP was decorative.
  //   (4) Hit + defeat juice was mute — no camera shake on hit, no shake or
  //       flash on defeat; a trivial wave-complete beat the boss climax.
  // These tests lock the fixes so future refactors that drop encounter/enrage
  // scaling or remove camera feedback fail the gate.
  describe('R85.I8 Boss Fire Cadence + Juice Scaling', () => {
    function createBoss(encounter = 1, health = 50) {
      scene.boss = {
        sprite: createMockSprite(C.WIDTH / 2, C.BOSS_Y),
        health,
        maxHealth: health,
        value: 500 * encounter,
        width: C.BOSS_WIDTH,
        height: C.BOSS_HEIGHT,
        barrelOffsets: [-30, 0, 30],
        encounter,
      };
      scene.isBossWave = true;
    }

    // ---- Config invariants ---------------------------------------------
    // These tripwires lock the design intent so a future "balance pass"
    // that accidentally reverts BOSS_FIRE_CHANCE to 0.002 fails CI.

    it('fire-chance floor matches regular-wave-ish cadence', () => {
      // Pre-R85.I8 was 0.002 → ~0.36 shots/sec total across 3 barrels.
      // Post-fix floor of 0.005 gives ≥ ~0.9 shots/sec (3 × 0.005 × 60).
      expect(C.BOSS_FIRE_CHANCE).toBeGreaterThanOrEqual(0.005);
    });

    it('per-encounter fire-rate multiplier is positive', () => {
      // If this silently regresses to 0, the encounter-scaling test below
      // still passes (both sides evaluate to 1×) but the ramp disappears.
      expect(C.BOSS_FIRE_CHANCE_PER_ENCOUNTER).toBeGreaterThan(0);
    });

    it('enrage threshold matches the red healthbar (< 0.5)', () => {
      // the boss bar's fill pulses below the threshold (hud.ts), so the
      // visual warning arrives with the mechanical consequence.
      expect(C.BOSS_ENRAGE_THRESHOLD).toBeGreaterThan(0);
      expect(C.BOSS_ENRAGE_THRESHOLD).toBeLessThan(0.5);
    });

    it('enrage multiplier is > 1 (otherwise enrage is a no-op)', () => {
      expect(C.BOSS_ENRAGE_FIRE_MULTIPLIER).toBeGreaterThan(1);
    });

    it('defeat shake intensity > hit shake intensity (hierarchy)', () => {
      // Per-hit shake must not drown defeat shake — defeat is the
      // climax so its kinetic feedback must dominate.
      expect(C.BOSS_DEFEAT_SHAKE_INTENSITY).toBeGreaterThan(
        C.BOSS_HIT_SHAKE_INTENSITY
      );
    });

    it('defeat particle count scales per encounter', () => {
      expect(C.BOSS_DEFEAT_PARTICLES_PER_ENCOUNTER).toBeGreaterThan(0);
    });

    // ---- Fire cadence scaling -----------------------------------------
    // Uses deterministic Math.random mocks — we set the mock's return
    // value to a threshold and assert whether a bullet spawns, rather
    // than run dt-rollups statistically.

    it('spawns bullets at encounter 1 given high-enough roll', () => {
      createBoss(1);
      // encounter 1, no enrage: rate = 0.006 * 60 * 1.0 * 1.0 = 0.36 / sec.
      // At dt=1: 3 barrels each roll Math.random() < 0.36.
      // Math.random() stub returns 0.1 < 0.36 → spawn on all three barrels.
      const rng = vi.spyOn(Math, 'random').mockReturnValue(0.1);
      try {
        call(scene, 'updateBoss', 1);
        expect(scene.enemyBullets.length).toBe(3);
      } finally {
        rng.mockRestore();
      }
    });

    it('encounter 3 fires more often than encounter 1 at the same roll', () => {
      // At encounter 1: rate = 0.006 * 60 * 1.0 = 0.36 per sec.
      // At encounter 3: rate = 0.006 * 60 * 1.6 = 0.576 per sec.
      // Pick a roll between the two (0.45) — encounter 3 fires, enc 1 doesn't.
      const rng = vi.spyOn(Math, 'random').mockReturnValue(0.45);
      try {
        createBoss(1);
        call(scene, 'updateBoss', 1);
        const enc1Count = scene.enemyBullets.length;

        scene.enemyBullets = [];
        createBoss(3);
        call(scene, 'updateBoss', 1);
        const enc3Count = scene.enemyBullets.length;

        expect(enc3Count).toBeGreaterThan(enc1Count);
      } finally {
        rng.mockRestore();
      }
    });

    it('enrage doubles fire rate below health threshold', () => {
      // Pick a roll that misses at nominal rate but hits at enraged rate.
      // Nominal: 0.006 * 60 = 0.36. Enraged: × 2.0 = 0.72. Roll 0.5.
      const rng = vi.spyOn(Math, 'random').mockReturnValue(0.5);
      try {
        // Healthy boss — 50% HP, no enrage.
        createBoss(1, 100);
        scene.boss.health = 50;
        call(scene, 'updateBoss', 1);
        const healthyCount = scene.enemyBullets.length;

        // Enraged boss — 10% HP, triggers enrage.
        scene.enemyBullets = [];
        createBoss(1, 100);
        scene.boss.health = 10;
        call(scene, 'updateBoss', 1);
        const enragedCount = scene.enemyBullets.length;

        expect(enragedCount).toBeGreaterThan(healthyCount);
      } finally {
        rng.mockRestore();
      }
    });

    it('does not enrage at exactly the threshold', () => {
      // Boundary test — < 0.25 enrages, == 0.25 does not. Prevents an
      // accidental `<=` regression that would broaden enrage.
      const rng = vi.spyOn(Math, 'random').mockReturnValue(0.5);
      try {
        createBoss(1, 100);
        scene.boss.health = 25; // exactly 25% HP
        call(scene, 'updateBoss', 1);
        // At threshold boundary, no enrage — same as healthy; roll 0.5
        // exceeds nominal 0.36 rate, so no bullets.
        expect(scene.enemyBullets.length).toBe(0);
      } finally {
        rng.mockRestore();
      }
    });

    // ---- Per-hit juice -------------------------------------------------

    it('hitBoss triggers camera shake', () => {
      createBoss();
      call(scene, 'hitBoss', 1);
      expect(scene.cameras.main.shake).toHaveBeenCalledWith(
        C.BOSS_HIT_SHAKE_DURATION,
        C.BOSS_HIT_SHAKE_INTENSITY
      );
    });

    it('hit shake fires even when damage does not defeat boss', () => {
      // Regression tripwire — shake must NOT be gated on health > 0, it
      // fires on every hit so the player always feels their shot land.
      createBoss(1, 100);
      scene.boss.health = 80; // plenty of HP left
      call(scene, 'hitBoss', 1);
      expect(scene.cameras.main.shake).toHaveBeenCalled();
    });

    // ---- Defeat juice + scaling ---------------------------------------

    it('defeatBoss triggers camera shake', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      // Shake is called twice — once for hit, once for defeat. Grab the
      // defeat call (second) and assert its args match defeat config.
      const defeatShakeCall = scene.cameras.main.shake.mock.calls.find(
        (c: [number, number]) =>
          c[0] === C.BOSS_DEFEAT_SHAKE_DURATION &&
          c[1] === C.BOSS_DEFEAT_SHAKE_INTENSITY
      );
      expect(defeatShakeCall).toBeDefined();
    });

    it('defeatBoss triggers green camera flash', () => {
      createBoss();
      scene.boss.health = 1;
      call(scene, 'hitBoss', 1);
      const flashCall = scene.cameras.main.flash.mock.calls[0];
      expect(flashCall[0]).toBe(C.BOSS_DEFEAT_FLASH_DURATION);
      expect(flashCall[1]).toBe(0); // R
      expect(flashCall[2]).toBe(255); // G — Matrix green
      expect(flashCall[3]).toBe(0); // B
    });

    it('defeat particle count scales with encounter', () => {
      const spy = vi.spyOn(scene, 'spawnExplosion');
      try {
        createBoss(1);
        scene.boss.health = 1;
        call(scene, 'hitBoss', 1);
        const enc1Main = spy.mock.calls[0][3];

        spy.mockClear();
        createBoss(3);
        scene.boss.health = 1;
        call(scene, 'hitBoss', 1);
        const enc3Main = spy.mock.calls[0][3];

        expect(enc3Main).toBeGreaterThan(enc1Main);
        expect(enc1Main).toBe(C.BOSS_DEFEAT_MAIN_PARTICLES_BASE);
        expect(enc3Main).toBe(
          C.BOSS_DEFEAT_MAIN_PARTICLES_BASE +
            2 * C.BOSS_DEFEAT_PARTICLES_PER_ENCOUNTER
        );
      } finally {
        spy.mockRestore();
      }
    });

    it('side + bottom bursts scale proportionally to main burst', () => {
      // Catches a regression where only the main burst scales but the side
      // bursts stay at hard-coded 20/20/15.
      const spy = vi.spyOn(scene, 'spawnExplosion');
      try {
        createBoss(3);
        scene.boss.health = 1;
        call(scene, 'hitBoss', 1);
        const mainCount = spy.mock.calls[0][3];
        const sideCount1 = spy.mock.calls[1][3];
        const sideCount2 = spy.mock.calls[2][3];
        const bottomCount = spy.mock.calls[3][3];

        expect(sideCount1).toBe(Math.round(mainCount * 0.5));
        expect(sideCount2).toBe(Math.round(mainCount * 0.5));
        expect(bottomCount).toBe(Math.round(mainCount * 0.375));
      } finally {
        spy.mockRestore();
      }
    });

    // ---- spawnBossWave populates encounter ----------------------------

    it('spawnBossWave populates encounter from wave number', () => {
      scene.wave = 15; // encounter = 15 / 5 = 3
      call(scene, 'spawnBossWave');

      // The boss is assigned inside a delayedCall — fire the stored callback.
      const delayedCalls = scene.time.delayedCall.mock.calls;
      const spawnCallback = delayedCalls[delayedCalls.length - 1][1];
      spawnCallback();

      expect(scene.boss).not.toBeNull();
      expect(scene.boss.encounter).toBe(3);
    });
  });

  describe('Power-up System', () => {
    it('spawns power-up with falling velocity', () => {
      call(scene, 'spawnPowerUp', 200, 100);
      expect(s(scene, 'fieldPowerUps')).toHaveLength(1);
      expect(s(scene, 'fieldPowerUps')[0].vy).toBe(C.POWERUP_FALL_SPEED);
    });

    it.each([
      ['bomb', 0.8, 'icon.grenade'],
      ['rapidFire', 0, 'icon.smg'],
    ])('drops a %s as the kit\'s icon, 20 px square, pulsing to 1.2 times that', (type, roll, frame) => {
      const random = vi.spyOn(Math, 'random').mockReturnValue(roll as number);
      try {
        call(scene, 'spawnPowerUp', 200, 100);
      } finally {
        random.mockRestore();
      }
      const [{ sprite, type: dropped }] = s(scene, 'fieldPowerUps');
      expect(dropped).toBe(type);
      expect(scene.add.sprite).toHaveBeenLastCalledWith(200, 100, 'ui', frame);
      expect(sprite.setDisplaySize).toHaveBeenCalledWith(20, 20);
      const pulse = scene.tweens.add.mock.calls.at(-1)[0];
      expect([pulse.scaleX, pulse.scaleY]).toEqual([sprite.scaleX * 1.2, sprite.scaleY * 1.2]);
    });

    it('power-ups fall downward', () => {
      const sprite = createMockSprite(200, 100);
      scene.fieldPowerUps = [{ sprite, type: 'shield', vy: C.POWERUP_FALL_SPEED }];
      call(scene, 'updateFieldPowerUps', 1 / 60);
      expect(sprite.y).toBeGreaterThan(100);
    });

    it('removes off-screen power-ups', () => {
      const sprite = createMockSprite(200, C.HEIGHT + 20);
      scene.fieldPowerUps = [{ sprite, type: 'shield', vy: C.POWERUP_FALL_SPEED }];
      call(scene, 'updateFieldPowerUps', 1 / 60);
      expect(scene.fieldPowerUps).toHaveLength(0);
    });
  });

  describe('Power-up Activation', () => {
    it('activates rapid fire', () => {
      call(scene, 'activatePowerUp', 'rapidFire');
      expect(s(scene, 'rapidFireActive')).toBe(true);
    });

    it('activates shield', () => {
      call(scene, 'activatePowerUp', 'shield');
      expect(s(scene, 'shieldActive')).toBe(true);
    });

    it('activates score multiplier', () => {
      call(scene, 'activatePowerUp', 'scoreMultiplier');
      expect(s(scene, 'scoreMultiplierActive')).toBe(true);
    });

    it('bomb clears all enemies', () => {
      scene.enemies = [
        { sprite: createMockSprite(100, 100), type: 'code' as const, health: 1, maxHealth: 1, value: 10, speedMultiplier: 1, width: 40, height: 30 },
        { sprite: createMockSprite(200, 100), type: 'code' as const, health: 1, maxHealth: 1, value: 10, speedMultiplier: 1, width: 40, height: 30 },
      ];
      call(scene, 'activatePowerUp', 'bomb');
      expect(scene.enemies).toHaveLength(0);
    });

    it('bomb adds score for killed enemies', () => {
      scene.enemies = [
        { sprite: createMockSprite(100, 100), type: 'code' as const, health: 1, maxHealth: 1, value: 10, speedMultiplier: 1, width: 40, height: 30 },
      ];
      call(scene, 'activatePowerUp', 'bomb');
      expect(s(scene, 'score')).toBe(10);
    });

    it('bomb flashes camera', () => {
      scene.enemies = [];
      call(scene, 'activatePowerUp', 'bomb');
      expect(scene.cameras.main.flash).toHaveBeenCalled();
    });

    it('plays power-up sound', () => {
      call(scene, 'activatePowerUp', 'shield');
      expect(scene.playSound).toHaveBeenCalledWith('powerup');
    });

    it('rapid fire reduces fire cooldown', () => {
      scene.rapidFireActive = true;
      scene.spaceKey.isDown = true;
      call(scene, 'handleShooting', 1000);
      call(scene, 'handleShooting', 1000 + C.RAPID_FIRE_COOLDOWN);
      expect(s(scene, 'playerBullets')).toHaveLength(2);
    });
  });

  describe('Game Over', () => {
    it('calls gameOver on health depletion', () => {
      scene.playerHealth = C.PLAYER_HIT_DAMAGE;
      call(scene, 'hitPlayer');
      expect(scene.gameOver).toHaveBeenCalledWith(0, 'Ship destroyed', 0, expect.any(Array), expect.any(Number), expect.any(Number));
    });

    it('calls gameOver when enemy reaches player', () => {
      scene.enemies = [{
        sprite: createMockSprite(200, C.HEIGHT - C.PLAYER_Y_OFFSET - 10),
        type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1,
        width: 40, height: 30,
      }];
      call(scene, 'checkGameOverConditions');
      expect(scene.gameOver).toHaveBeenCalled();
    });

    it('sets isGameOver flag', () => {
      call(scene, 'handleGameOver');
      expect(s(scene, 'isGameOver')).toBe(true);
    });

    it('checks remaining achievements on game over', () => {
      scene.combo = 15;
      scene.bulletTimeUses = 6;
      scene.score = 15000;
      call(scene, 'handleGameOver');
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.COMBO_10);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.BULLET_TIME);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.HIGH_SCORE);
    });

    it('does not trigger twice', () => {
      scene.isGameOver = true;
      call(scene, 'handleGameOver');
      expect(scene.gameOver).not.toHaveBeenCalled();
    });
  });

  describe('Achievements', () => {
    it('unlocks first kill on first enemy', () => {
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.FIRST_KILL);
    });

    it('unlocks 100 enemies achievement', () => {
      scene.enemiesKilled = 99;
      const sprite = createMockSprite(200, 100);
      scene.enemies = [{ sprite, type: 'code', health: 1, maxHealth: 1, value: 10, speedMultiplier: 1, width: 40, height: 30 }];
      call(scene, 'killEnemy', 0);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.ENEMIES_100);
    });

    it('unlocks combo 10 achievement', () => {
      scene.combo = 10;
      call(scene, 'checkAchievements');
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.COMBO_10);
    });

    it('unlocks high score achievement', () => {
      scene.score = 10000;
      call(scene, 'checkAchievements');
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.HIGH_SCORE);
    });

    it('unlocks bullet time achievement', () => {
      scene.bulletTimeUses = 5;
      call(scene, 'checkAchievements');
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.BULLET_TIME);
    });

    it('does not unlock below threshold', () => {
      scene.combo = 9;
      scene.score = 9999;
      scene.bulletTimeUses = 4;
      call(scene, 'checkAchievements');
      expect(scene.unlockAchievement).not.toHaveBeenCalled();
    });

    it('is idempotent', () => {
      scene.combo = 10;
      call(scene, 'checkAchievements');
      call(scene, 'checkAchievements');
      expect(scene.unlockAchievement).toHaveBeenCalledTimes(1);
    });

    it('unlocks wave 5 on wave complete', () => {
      scene.wave = 5;
      scene.enemies = [];
      call(scene, 'checkWaveComplete');
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.WAVE_5);
    });

    it('unlocks perfect wave when no damage taken', () => {
      scene.wave = 3;
      scene.waveDamageTaken = false;
      scene.enemies = [];
      call(scene, 'checkWaveComplete');
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.PERFECT_WAVE);
    });

    it('does not unlock perfect wave on first wave', () => {
      scene.wave = 1;
      scene.waveDamageTaken = false;
      scene.enemies = [];
      call(scene, 'checkWaveComplete');
      expect(scene.unlockAchievement).not.toHaveBeenCalledWith(ACHIEVEMENTS.PERFECT_WAVE);
    });
  });

  describe('Particle Effects', () => {
    it('spawns explosion particles', () => {
      call(scene, 'spawnExplosion', 200, 100, 0x00ff00, 10);
      expect(s(scene, 'particles')).toHaveLength(10);
    });

    it('particles have velocity', () => {
      call(scene, 'spawnExplosion', 200, 100, 0x00ff00, 5);
      const p = s(scene, 'particles')[1];
      expect(p.vx).not.toBe(0);
      expect(p.vy).not.toBe(0);
    });

    it('particles decay over time', () => {
      call(scene, 'spawnExplosion', 200, 100, 0x00ff00, 5);
      const initialLife = s(scene, 'particles')[0].life;
      call(scene, 'updateParticles', 0.1);
      expect(s(scene, 'particles')[0].life).toBeLessThan(initialLife);
    });

    it('removes dead particles', () => {
      call(scene, 'spawnExplosion', 200, 100, 0x00ff00, 5);
      for (const p of s(scene, 'particles')) p.life = 0.01;
      call(scene, 'updateParticles', 1);
      expect(s(scene, 'particles')).toHaveLength(0);
    });
  });

  describe('Enemy Type Selection', () => {
    it('returns code for early waves', () => {
      scene.wave = 1;
      expect(call(scene, 'getEnemyType', 2)).toBe('code');
    });

    it('returns sentinel for top row on wave 10+', () => {
      scene.wave = 10;
      expect(call(scene, 'getEnemyType', 0)).toBe('sentinel');
    });
  });

  describe('Test State Exposure', () => {
    it('returns all required fields', () => {
      const state = call(scene, 'getTestState');
      expect(state).toHaveProperty('score');
      expect(state).toHaveProperty('highScore');
      expect(state).toHaveProperty('wave');
      expect(state).toHaveProperty('combo');
      expect(state).toHaveProperty('playerHealth');
      expect(state).toHaveProperty('playerX');
      expect(state).toHaveProperty('isInvulnerable');
      expect(state).toHaveProperty('shieldActive');
      expect(state).toHaveProperty('rapidFireActive');
      expect(state).toHaveProperty('scoreMultiplierActive');
      expect(state).toHaveProperty('bulletTimeActive');
      expect(state).toHaveProperty('bulletTimeUses');
      expect(state).toHaveProperty('bulletTimeCharge');
      expect(state).toHaveProperty('enemiesKilled');
      expect(state).toHaveProperty('isGameOver');
      expect(state).toHaveProperty('isBossWave');
      expect(state).toHaveProperty('bossHealth');
      expect(state).toHaveProperty('enemyCount');
      expect(state).toHaveProperty('playerBulletCount');
      expect(state).toHaveProperty('enemyBulletCount');
      expect(state).toHaveProperty('fieldPowerUpCount');
      expect(state).toHaveProperty('waveTransitioning');
    });

    it('reflects current enemy count', () => {
      scene.enemies = [
        { sprite: createMockSprite(), type: 'code' },
        { sprite: createMockSprite(), type: 'code' },
      ];
      const state = call(scene, 'getTestState');
      expect(state.enemyCount).toBe(2);
    });
  });

  describe('Cleanup', () => {
    it('destroys all enemies on shutdown', () => {
      const sprite1 = createMockSprite();
      const sprite2 = createMockSprite();
      scene.enemies = [{ sprite: sprite1 }, { sprite: sprite2 }];
      call(scene, 'shutdown');
      expect(sprite1.destroy).toHaveBeenCalled();
      expect(sprite2.destroy).toHaveBeenCalled();
      expect(scene.enemies).toHaveLength(0);
    });

    it('destroys all bullets on shutdown', () => {
      const pb = createMockRect();
      const eb = createMockRect();
      scene.playerBullets = [{ sprite: pb }];
      scene.enemyBullets = [{ sprite: eb }];
      call(scene, 'shutdown');
      expect(pb.destroy).toHaveBeenCalled();
      expect(eb.destroy).toHaveBeenCalled();
    });

    it('destroys boss on shutdown', () => {
      scene.boss = {
        sprite: createMockSprite(),
      };
      const bossSprite = scene.boss.sprite;
      call(scene, 'shutdown');
      expect(bossSprite.destroy).toHaveBeenCalled();
      expect(scene.boss).toBeNull();
    });

    it('removes keyboard listeners on shutdown', () => {
      call(scene, 'shutdown');
      expect(scene.input.keyboard.removeAllKeys).toHaveBeenCalledWith(true);
    });

    it('destroys particles on shutdown', () => {
      const rect = createMockRect();
      scene.particles = [{ rect }];
      call(scene, 'shutdown');
      expect(rect.destroy).toHaveBeenCalled();
      expect(scene.particles).toHaveLength(0);
    });

    it('destroys power-ups on shutdown', () => {
      const sprite = createMockSprite();
      scene.fieldPowerUps = [{ sprite }];
      call(scene, 'shutdown');
      expect(sprite.destroy).toHaveBeenCalled();
      expect(scene.fieldPowerUps).toHaveLength(0);
    });

    // R85.I4: shutdown must also kill the infinite yoyo tween the pickup
    // sprite was running. If the tween outlives the scene, the next run
    // inherits a dangling target that the tween manager keeps ticking.
    it('kills power-up tweens on shutdown', () => {
      const sprite = createMockSprite();
      scene.fieldPowerUps = [{ sprite }];
      call(scene, 'shutdown');
      expect(scene.tweens.killTweensOf).toHaveBeenCalledWith(sprite);
    });
  });

  // R85.I4 regression tripwires — "when getting many power-ups, the shooter
  // becomes invisible" (Tom's Matrix Invaders playtest, 2026-04-20). Root
  // cause was that the shield power-up mutated the player sprite itself
  // (setTexture/setTint in activatePowerUp + re-asserted every frame in
  // updateHUD), leaving the player one bug away from vanishing if any other
  // effect also touched alpha/visibility. The fix gives the shield its own
  // Graphics aura layer; these tests lock in the invariant that power-up
  // activation can never mutate the player's visual state.
  describe('R85.I4 Power-up Shooter Visibility Invariant', () => {
    // Outcome-based invariant: the restorePlayerVisuals() helper is allowed
    // to call setVisible(true) / setAlpha(1) / clearTint() — what's
    // forbidden is leaving the player in any non-visible / non-opaque /
    // tinted / re-textured state after a power-up activation.
    const assertPlayerVisibleAndOpaque = (player: { visible: boolean; setAlpha: { mock: { calls: unknown[][] } }; setVisible: { mock: { calls: unknown[][] } }; setTexture: { mock: { calls: unknown[][] } }; setTint: { mock: { calls: unknown[][] } } }) => {
      expect(player.visible).toBe(true);
      // Every setAlpha call must be with 1 (no dim/fade effects on the player).
      for (const c of player.setAlpha.mock.calls) expect(c[0]).toBe(1);
      // Every setVisible call must be with true (no hide effects on the player).
      for (const c of player.setVisible.mock.calls) expect(c[0]).toBe(true);
      // No texture swap, no tint — shield visuals live on the aura layer.
      expect(player.setTexture).not.toHaveBeenCalled();
      expect(player.setTint).not.toHaveBeenCalled();
    };

    it('shield activation leaves player visible, opaque, untinted, untextured', () => {
      call(scene, 'activatePowerUp', 'shield');
      assertPlayerVisibleAndOpaque(scene.player);
    });

    it('rapidFire activation leaves player visible, opaque, untinted, untextured', () => {
      call(scene, 'activatePowerUp', 'rapidFire');
      assertPlayerVisibleAndOpaque(scene.player);
    });

    it('scoreMultiplier activation leaves player visible, opaque, untinted, untextured', () => {
      call(scene, 'activatePowerUp', 'scoreMultiplier');
      assertPlayerVisibleAndOpaque(scene.player);
    });

    it('bomb activation leaves player visible, opaque, untinted, untextured', () => {
      call(scene, 'activatePowerUp', 'bomb');
      assertPlayerVisibleAndOpaque(scene.player);
    });

    // The canonical repro for Tom's note: collect every power-up type in
    // rapid succession. After the stack, the player must still be visible
    // with alpha = 1 and no residual tint.
    it('stacking every power-up type leaves the player visible and opaque', () => {
      call(scene, 'activatePowerUp', 'rapidFire');
      call(scene, 'activatePowerUp', 'shield');
      call(scene, 'activatePowerUp', 'scoreMultiplier');
      call(scene, 'activatePowerUp', 'bomb');
      assertPlayerVisibleAndOpaque(scene.player);
      // clearTint is part of the invariant — called at least once via
      // restorePlayerVisuals to guarantee no residual tint.
      expect(scene.player.clearTint).toHaveBeenCalled();
    });

    // Repeated shield pickups exercise the pathological case where a
    // per-activation mutation would accumulate. The aura layer owns the
    // visual, so repeats are idempotent.
    it('10 consecutive shield activations never hide the player', () => {
      for (let i = 0; i < 10; i++) {
        call(scene, 'activatePowerUp', 'shield');
      }
      assertPlayerVisibleAndOpaque(scene.player);
    });

    it('shield aura shows when shield is active', () => {
      scene.shieldActive = true;
      call(scene, 'updateShieldAura', 0);
      expect(scene.shieldAura.visible).toBe(true);
    });

    it('shield aura hides when shield is inactive', () => {
      scene.shieldActive = false;
      scene.shieldAura.visible = true;
      call(scene, 'updateShieldAura', 0);
      expect(scene.shieldAura.visible).toBe(false);
    });

    it('shield aura pins to the player position', () => {
      scene.player.x = 420;
      scene.player.y = 240;
      call(scene, 'updateShieldAura', 0);
      expect(scene.shieldAura.x).toBe(420);
      expect(scene.shieldAura.y).toBe(240);
    });

    // Shield-break via hitPlayer must clear shieldActive (so the next
    // updateShieldAura tick hides the aura) and must not mutate the player
    // sprite itself.
    it('shield-break does not mutate player texture or tint', () => {
      scene.shieldActive = true;
      call(scene, 'hitPlayer');
      expect(scene.shieldActive).toBe(false);
      expect(scene.player.setTexture).not.toHaveBeenCalled();
      expect(scene.player.setTint).not.toHaveBeenCalled();
    });

    // updateHUD used to re-assert shield texture/tint every frame. Locking
    // in that it no longer touches the player stops a future regression
    // from re-introducing the exact shape of Tom's bug.
    it('updateHUD does not mutate player texture or tint', () => {
      scene.shieldActive = true;
      call(scene, 'updateHUD', 0);
      expect(scene.player.setTexture).not.toHaveBeenCalled();
      expect(scene.player.setTint).not.toHaveBeenCalled();
    });

    // Pickup destroys the power-up sprite; the yoyo tween must die with it.
    it('power-up pickup kills the pickup tween before destroy', () => {
      const sprite = createMockSprite(scene.player.x, scene.player.y);
      scene.fieldPowerUps = [{ sprite, type: 'shield', vy: 0 }];
      call(scene, 'checkPowerUpCollisions');
      expect(scene.tweens.killTweensOf).toHaveBeenCalledWith(sprite);
      expect(sprite.destroy).toHaveBeenCalled();
    });

    // Off-screen cleanup destroys the sprite; the tween must die with it.
    it('off-screen power-up kills its tween before destroy', () => {
      const sprite = createMockSprite(100, C.HEIGHT + 20);
      scene.fieldPowerUps = [{ sprite, type: 'shield', vy: 0 }];
      call(scene, 'updateFieldPowerUps', 0);
      expect(scene.tweens.killTweensOf).toHaveBeenCalledWith(sprite);
      expect(sprite.destroy).toHaveBeenCalled();
    });
  });

  // R85.I6 regression tripwires — "6 power-ups each collect + activate — need
  // work and we need a key" (Tom's Matrix Invaders playtest, 2026-04-20). The
  // legend teaches the power-up verbs on every pickup: the row for the picked
  // type paints in its own colour at ACTIVE_ALPHA, the other rows dim to
  // INACTIVE_ALPHA so the player still sees every option. Tests lock in the
  // render contract (4 rows, colours, positions, depth), the cleanup contract
  // (hide timer, tween kill, back-to-back refresh), and the reduced-motion
  // contract (no fade tweens under `prefers-reduced-motion: reduce`).
  // the map's one toast per pickup replaces the R85.I6 four-line legend
  describe('Power-up pickup toast', () => {
    it.each(['rapidFire', 'shield', 'scoreMultiplier', 'bomb'] as const)('a %s pickup says so through the HUD', (type) => {
      const sprite = createMockSprite(scene.player.x, scene.player.y);
      scene.fieldPowerUps = [{ sprite, type, vy: 0 }];
      call(scene, 'checkPowerUpCollisions');
      expect(scene.hud.say).toHaveBeenCalledWith(type);
    });
  });

  // ── R85.I7: Matrix-style atmosphere amp-up ────────────────────────────
  //
  // Tom's playtest: *"Needs more Matrix-style jazz / atmosphere"*. The
  // implementation bumps rain density 10 → 30, paints a CRT scanline
  // overlay, spawns a Matrix-green kill flash on each kill without sparks, and
  // fires a subtle green camera pulse every Nth combo kill. These tests
  // lock the knobs that balance "visible atmosphere" against "legible
  // gameplay" — if a future change drops rain density below 20 or pushes
  // scanline alpha above 0.12, bullets/enemies start losing contrast. The
  // floors/ceilings in these tests are the tuning guard rails.
  describe('R85.I7 Atmosphere Amp-up', () => {
    describe('ATMOSPHERE config invariants', () => {
      it('RAIN_DENSITY >= 20 — atmosphere floor', () => {
        // < 20 reads as sparse/empty; the R85.I7 uplift is specifically the
        // 10 → 30 bump so 20 is the regression floor below which the change
        // is effectively reverted.
        expect(ATMOSPHERE.RAIN_DENSITY).toBeGreaterThanOrEqual(20);
      });

      it('RAIN_DENSITY <= 50 — readability ceiling', () => {
        // > 50 on the 800×450 canvas starts choking bullet/enemy reads.
        expect(ATMOSPHERE.RAIN_DENSITY).toBeLessThanOrEqual(50);
      });

      it('SCANLINE_ALPHA in (0.03, 0.12] — visible but not drowning', () => {
        expect(ATMOSPHERE.SCANLINE_ALPHA).toBeGreaterThan(0.03);
        expect(ATMOSPHERE.SCANLINE_ALPHA).toBeLessThanOrEqual(0.12);
      });

      it('SCANLINE_SPACING in [2, 6] — visible stripes without matte', () => {
        expect(ATMOSPHERE.SCANLINE_SPACING).toBeGreaterThanOrEqual(2);
        expect(ATMOSPHERE.SCANLINE_SPACING).toBeLessThanOrEqual(6);
      });

      it('SCANLINE_DEPTH > enemy depth (3) and < HUD depth (100)', () => {
        // Scanlines must sit above gameplay for the authentic CRT-on-top
        // look, but below HUD banners so score/wave text stays crisp.
        expect(ATMOSPHERE.SCANLINE_DEPTH).toBeGreaterThan(3);
        expect(ATMOSPHERE.SCANLINE_DEPTH).toBeLessThan(100);
      });

      it('KILL_FLASH_SIZE > ENEMY_WIDTH * 0.8 — reads as halo, not replacement', () => {
        // Enemies render at scale 0.8 (R85.I1), so effective width ≈ 25.6.
        // Flash must exceed that for halo effect, else it covers the sprite.
        expect(ATMOSPHERE.KILL_FLASH_SIZE).toBeGreaterThan(C.ENEMY_WIDTH * 0.8);
      });

      it('KILL_FLASH_LIFE > 0 and <= 1 — decay loop compatibility', () => {
        // Particles decay at PARTICLE_DECAY=1.2 per second. Life must be in
        // a range where the decay loop cleans up within a reasonable frame
        // budget. > 1 means > 833ms fade, which overstays its welcome.
        expect(ATMOSPHERE.KILL_FLASH_LIFE).toBeGreaterThan(0);
        expect(ATMOSPHERE.KILL_FLASH_LIFE).toBeLessThanOrEqual(1);
      });

      it('COMBO_PULSE_EVERY > 1 — must be a milestone, not every kill', () => {
        // Every-kill pulses cause seizure/nausea risk. The whole point is
        // reward shaping at streak milestones.
        expect(ATMOSPHERE.COMBO_PULSE_EVERY).toBeGreaterThan(1);
      });

      it('COMBO_PULSE_ALPHA < wave-clear flash alpha (0.15)', () => {
        // Combo pulses are ambient; wave-clear punctuation should remain
        // the strongest single feedback moment. Keep combo below wave-clear.
        expect(ATMOSPHERE.COMBO_PULSE_ALPHA).toBeLessThan(0.15);
      });
    });

    describe('createScanlineOverlay', () => {
      it('paints fillRect HEIGHT / SPACING times — one line per row', () => {
        call(scene, 'createScanlineOverlay');
        const graphics = scene.scanlineOverlay;
        expect(graphics).toBeDefined();
        const expectedLines = Math.ceil(C.HEIGHT / ATMOSPHERE.SCANLINE_SPACING);
        expect(graphics.fillRect).toHaveBeenCalledTimes(expectedLines);
      });

      it('sets depth to SCANLINE_DEPTH — CRT stack position', () => {
        call(scene, 'createScanlineOverlay');
        expect(scene.scanlineOverlay.setDepth).toHaveBeenCalledWith(
          ATMOSPHERE.SCANLINE_DEPTH,
        );
      });

      it('uses Matrix PRIMARY green at SCANLINE_ALPHA', () => {
        call(scene, 'createScanlineOverlay');
        // fillStyle called exactly once for the whole pass — all scanlines
        // share the same colour, so opening a single style is enough.
        expect(scene.scanlineOverlay.fillStyle).toHaveBeenCalledTimes(1);
        const [color, alpha] = scene.scanlineOverlay.fillStyle.mock.calls[0];
        expect(color).toBe(0x00ff00);
        expect(alpha).toBe(ATMOSPHERE.SCANLINE_ALPHA);
      });

      it('skips when window.__TEST__ is set — E2E visual baseline stability', () => {
        // Mirrors the BaseScene.addMatrixRain skip — Phaser's RNG can't be
        // seeded, so atmospheric layers need a test-mode escape hatch.
        (window as { __TEST__?: boolean }).__TEST__ = true;
        try {
          const freshAddGraphics = vi.fn();
          scene.add.graphics = freshAddGraphics;
          scene.scanlineOverlay = undefined;
          call(scene, 'createScanlineOverlay');
          expect(freshAddGraphics).not.toHaveBeenCalled();
          expect(scene.scanlineOverlay).toBeUndefined();
        } finally {
          delete (window as { __TEST__?: boolean }).__TEST__;
        }
      });
    });

    describe('spawnKillFlash', () => {
      it('pushes exactly 1 particle into the pool', () => {
        scene.particles = [];
        call(scene, 'spawnKillFlash', 100, 200);
        expect(scene.particles).toHaveLength(1);
      });

      it('kill flash has zero velocity — stays at death position', () => {
        scene.particles = [];
        call(scene, 'spawnKillFlash', 100, 200);
        expect(scene.particles[0].vx).toBe(0);
        expect(scene.particles[0].vy).toBe(0);
      });

      it('kill flash life = KILL_FLASH_LIFE — decays via existing loop', () => {
        scene.particles = [];
        call(scene, 'spawnKillFlash', 100, 200);
        expect(scene.particles[0].life).toBe(ATMOSPHERE.KILL_FLASH_LIFE);
      });

      it('kill flash sized to KILL_FLASH_SIZE — matches config', () => {
        scene.particles = [];
        const rectSpy = vi.spyOn(scene.add, 'rectangle');
        call(scene, 'spawnKillFlash', 100, 200);
        const [, , w, h] = rectSpy.mock.calls[0];
        expect(w).toBe(ATMOSPHERE.KILL_FLASH_SIZE);
        expect(h).toBe(ATMOSPHERE.KILL_FLASH_SIZE);
      });

      it('kill flash uses Matrix PRIMARY green colour', () => {
        scene.particles = [];
        const rectSpy = vi.spyOn(scene.add, 'rectangle');
        call(scene, 'spawnKillFlash', 100, 200);
        const [, , , , color] = rectSpy.mock.calls[0];
        expect(color).toBe(0x00ff00);
      });

      it('kill flash alpha = INITIAL_ALPHA — pops on first frame', () => {
        scene.particles = [];
        call(scene, 'spawnKillFlash', 100, 200);
        expect(scene.particles[0].rect.setAlpha).toHaveBeenCalledWith(
          ATMOSPHERE.KILL_FLASH_INITIAL_ALPHA,
        );
      });

      it('kill flash depth = KILL_FLASH_DEPTH — above explosion particles (6)', () => {
        scene.particles = [];
        call(scene, 'spawnKillFlash', 100, 200);
        expect(scene.particles[0].rect.setDepth).toHaveBeenCalledWith(
          ATMOSPHERE.KILL_FLASH_DEPTH,
        );
      });

      it('kill flash decays cleanly via existing updateParticles loop', () => {
        // End-to-end: push a flash, tick enough frames to age it past life,
        // confirm the pool cleans it up without bespoke teardown.
        scene.particles = [];
        call(scene, 'spawnKillFlash', 100, 200);
        const rect = scene.particles[0].rect;
        // PARTICLE_DECAY is 1.2/s; life 0.3 → needs 0.25s of dt to clear.
        call(scene, 'updateParticles', 0.3);
        expect(scene.particles).toHaveLength(0);
        expect(rect.destroy).toHaveBeenCalled();
      });
    });

    describe('killEnemy combo-milestone pulse', () => {
      function seedEnemy(x = 200, y = 100) {
        const sprite = createMockSprite(x, y);
        scene.enemies = [{
          sprite, type: 'code', health: 1, maxHealth: 1,
          value: 10, speedMultiplier: 1.0,
          width: C.ENEMY_WIDTH, height: C.ENEMY_HEIGHT,
        }];
      }

      it('does NOT pulse on kill below combo milestone', () => {
        seedEnemy();
        // combo starts at 0, becomes 1 after kill (post-increment). 1 % 5 !== 0.
        call(scene, 'killEnemy', 0);
        expect(scene.cameras.main.flash).not.toHaveBeenCalled();
      });

      it('pulses on exact combo-milestone kill', () => {
        seedEnemy();
        // combo=4 pre-kill, becomes 5 post-kill, 5 % 5 === 0 → pulse fires.
        scene.combo = ATMOSPHERE.COMBO_PULSE_EVERY - 1;
        call(scene, 'killEnemy', 0);
        expect(scene.cameras.main.flash).toHaveBeenCalledTimes(1);
      });

      it('combo pulse uses Matrix green with configured duration + alpha', () => {
        seedEnemy();
        scene.combo = ATMOSPHERE.COMBO_PULSE_EVERY - 1;
        call(scene, 'killEnemy', 0);
        const callArgs = scene.cameras.main.flash.mock.calls[0];
        expect(callArgs[0]).toBe(ATMOSPHERE.COMBO_PULSE_DURATION);
        // (duration, r=0, g=255, b=0, ...) — Matrix green
        expect(callArgs[1]).toBe(0);
        expect(callArgs[2]).toBe(255);
        expect(callArgs[3]).toBe(0);
        // Last arg is alpha intensity
        expect(callArgs[callArgs.length - 1]).toBe(ATMOSPHERE.COMBO_PULSE_ALPHA);
      });

      it('pulses again on subsequent milestone (every Nth)', () => {
        seedEnemy();
        // combo=9 pre-kill, becomes 10 post-kill — 10 % 5 === 0.
        scene.combo = ATMOSPHERE.COMBO_PULSE_EVERY * 2 - 1;
        call(scene, 'killEnemy', 0);
        expect(scene.cameras.main.flash).toHaveBeenCalledTimes(1);
      });

      it('does NOT pulse off-milestone even on large combos', () => {
        seedEnemy();
        // combo=5 pre-kill, becomes 6 post-kill — 6 % 5 === 1, no pulse.
        scene.combo = ATMOSPHERE.COMBO_PULSE_EVERY;
        call(scene, 'killEnemy', 0);
        expect(scene.cameras.main.flash).not.toHaveBeenCalled();
      });
    });

    describe('killEnemy spawns kill flash + explosion particles', () => {
      it('killEnemy produces PARTICLE_COUNT + 1 particles (explosion + flash)', () => {
        const sprite = createMockSprite(200, 100);
        scene.enemies = [{
          sprite, type: 'code', health: 1, maxHealth: 1,
          value: 10, speedMultiplier: 1.0,
          width: C.ENEMY_WIDTH, height: C.ENEMY_HEIGHT,
        }];
        scene.particles = [];
        call(scene, 'killEnemy', 0);
        // Explosion adds PARTICLE_COUNT, kill flash adds 1.
        expect(scene.particles).toHaveLength(C.PARTICLE_COUNT + 1);
      });

      it('kill flash particle sits at enemy death position, not radiating', () => {
        // Explosion particles have non-zero vx/vy; kill flash alone has zero.
        // The flash should be the only particle with vx=0 AND vy=0.
        const sprite = createMockSprite(200, 100);
        scene.enemies = [{
          sprite, type: 'code', health: 1, maxHealth: 1,
          value: 10, speedMultiplier: 1.0,
          width: C.ENEMY_WIDTH, height: C.ENEMY_HEIGHT,
        }];
        scene.particles = [];
        call(scene, 'killEnemy', 0);
        const stationary = scene.particles.filter(
          (p: { vx: number; vy: number }) => p.vx === 0 && p.vy === 0,
        );
        expect(stationary).toHaveLength(1);
      });
    });

    describe('shutdown cleans scanline overlay', () => {
      it('destroys scanlineOverlay if present', () => {
        const overlay = createMockGraphics();
        scene.scanlineOverlay = overlay;
        call(scene, 'shutdown');
        expect(overlay.destroy).toHaveBeenCalled();
        expect(scene.scanlineOverlay).toBeUndefined();
      });

      it('does not throw when scanlineOverlay is undefined (test-mode path)', () => {
        scene.scanlineOverlay = undefined;
        expect(() => call(scene, 'shutdown')).not.toThrow();
      });
    });
  });

  // ── R85.I9 — cross-cutting integration coverage refresh ─────────────
  //
  // Each I1-I8 task shipped with direct tripwires on its own contract.
  // This block locks INTERACTIONS between those features — the seams where
  // a seemingly-unrelated refactor to one feature quietly breaks another.
  // Example: updateShieldAura (I4) must keep working when the player moves
  // (bullet-time I2 scales movement, health-bar I2 draws at low HP, etc.).
  // If one of these asserts fires, someone rewrote a feature without
  // remembering it co-exists with the others in the same update frame.
  describe('R85.I9 Integration coverage refresh', () => {
    // the kit bars draw themselves; hud.test.ts pins how they look
    describe('updateHUD hands the HUD its numbers', () => {
      it('fills the HUD as it is made, so the countdown shows the starting wave', () => {
        scene.wave = 5;
        call(scene, 'createHUD');
        expect(scene.hud.update.mock.lastCall?.[0].wave).toBe(5);
      });

      it('passes score, wave, HI, combo, health and bullet-time charge each frame', () => {
        scene.score = 1234;
        scene.wave = 3;
        scene.highScore = 5000;
        scene.combo = 7;
        scene.playerHealth = 25;
        scene.bulletTimeCharge = 0.4;
        call(scene, 'updateHUD', 900);
        expect(scene.hud.update).toHaveBeenLastCalledWith({
          score: 1234, wave: 3, highScore: 5000, combo: 7, health: 0.25, charge: 0.4, ready: false, time: 900,
        });
      });

      it('calls the meter ready only when it is full and bullet time is off', () => {
        scene.bulletTimeCharge = 1;
        call(scene, 'updateHUD', 0);
        expect(scene.hud.update.mock.lastCall[0].ready).toBe(true);
        scene.bulletTimeActive = true;
        call(scene, 'updateHUD', 0);
        expect(scene.hud.update.mock.lastCall[0].ready).toBe(false);
      });
    });

    describe('updateShieldAura integration', () => {
      it('pins to player across multiple movement frames', () => {
        scene.shieldActive = true;
        const positions = [
          [100, 410],
          [250, 410],
          [400, 410],
          [650, 410],
        ];
        for (const [x, y] of positions) {
          scene.player.x = x;
          scene.player.y = y;
          call(scene, 'updateShieldAura', 0);
          expect(scene.shieldAura.x).toBe(x);
          expect(scene.shieldAura.y).toBe(y);
        }
      });

      it('pulse alpha matches 0.75 + 0.25 * sin(t*0.005) formula', () => {
        scene.shieldActive = true;
        const t = 1234;
        call(scene, 'updateShieldAura', t);
        const setAlphaCalls = scene.shieldAura.setAlpha.mock.calls;
        const lastAlpha = setAlphaCalls[setAlphaCalls.length - 1][0];
        const expected = 0.75 + 0.25 * Math.sin(t * 0.005);
        expect(lastAlpha).toBeCloseTo(expected, 5);
      });

      it('pins player position even when shield is inactive (invisible aura)', () => {
        // The aura must still track so that re-activation does not flash a
        // stale position before the next update tick.
        scene.shieldActive = false;
        scene.player.x = 333;
        scene.player.y = 420;
        call(scene, 'updateShieldAura', 0);
        expect(scene.shieldAura.x).toBe(333);
        expect(scene.shieldAura.y).toBe(420);
        expect(scene.shieldAura.visible).toBe(false);
      });
    });

    describe('Bomb + boss integration', () => {
      function armBoss(health = 50) {
        scene.boss = {
          sprite: createMockSprite(C.WIDTH / 2, C.BOSS_Y),
          health,
          maxHealth: health,
          value: 500,
          width: C.BOSS_WIDTH,
          height: C.BOSS_HEIGHT,
          barrelOffsets: [-30, 0, 30],
          encounter: 1,
        };
        scene.isBossWave = true;
      }

      it('reduces boss health by 20 on bomb', () => {
        armBoss(50);
        call(scene, 'activateBomb');
        // Boss either took 20 damage (50 → 30) or was defeated. With
        // starting HP 50 > 20, boss survives.
        expect(scene.boss.health).toBe(30);
      });

      it('triggers defeatBoss when bomb drops boss to 0 HP', () => {
        armBoss(15); // 15 - 20 ≤ 0 → defeat
        call(scene, 'activateBomb');
        expect(s(scene, 'boss')).toBeNull();
        // Boss defeat achievement is the cleanest observable side-effect.
        expect(scene.unlockAchievement).toHaveBeenCalledWith(
          ACHIEVEMENTS.BOSS_DEFEAT,
        );
      });

      it('leaves boss alive when damage is non-lethal', () => {
        armBoss(25);
        call(scene, 'activateBomb');
        expect(scene.boss).not.toBeNull();
        expect(scene.boss.health).toBe(5);
      });

      it('bomb does NOT apply scoreMultiplier (panic-button design invariant)', () => {
        // Enemy with value=100. scoreMultiplier=2 would yield 200 if the bomb
        // respected the multiplier. The design intentionally pays raw value.
        scene.scoreMultiplierActive = true;
        scene.enemies = [
          {
            sprite: createMockSprite(100, 100),
            type: 'code',
            health: 1,
            maxHealth: 1,
            value: 100,
            speedMultiplier: 1,
            width: 32,
            height: 24,
          },
        ];
        const startScore = scene.score;
        call(scene, 'activateBomb');
        // Raw +100, not +200.
        expect(scene.score).toBe(startScore + 100);
      });
    });

    describe('Danger warning one-shot', () => {
      function enemyAt(y: number) {
        return {
          sprite: createMockSprite(100, y),
          type: 'code' as const,
          health: 1,
          maxHealth: 1,
          value: 10,
          speedMultiplier: 1,
          width: 32,
          height: 24,
        };
      }

      it('fires danger SFX once when enemies cross 60% of HEIGHT', () => {
        // 60% of 450 = 270. Seed an enemy below the threshold and a wall so
        // updateEnemies runs its danger check.
        scene.enemies = [enemyAt(300)];
        scene.dangerWarningTriggered = false;
        call(scene, 'updateEnemies', 0);
        expect(scene.playSound).toHaveBeenCalledWith('dangerWarning');
        expect(scene.dangerWarningTriggered).toBe(true);
      });

      it('does not fire when all enemies are above the 60% threshold', () => {
        scene.enemies = [enemyAt(100)]; // well above threshold
        scene.dangerWarningTriggered = false;
        call(scene, 'updateEnemies', 0);
        expect(scene.playSound).not.toHaveBeenCalledWith('dangerWarning');
        expect(scene.dangerWarningTriggered).toBe(false);
      });

      it('does not re-fire on subsequent ticks once triggered', () => {
        scene.enemies = [enemyAt(300)];
        scene.dangerWarningTriggered = false;
        call(scene, 'updateEnemies', 0);
        // reset the call log so the tick after counts in isolation.
        (scene.playSound as ReturnType<typeof vi.fn>).mockClear();
        call(scene, 'updateEnemies', 0);
        call(scene, 'updateEnemies', 0);
        expect(scene.playSound).not.toHaveBeenCalledWith('dangerWarning');
      });
    });

    describe('Wave-complete + transitioning integration', () => {
      it('clearAllBullets fires on wave complete', () => {
        // Push a player + enemy bullet, trigger wave complete.
        const playerBullet = createMockSprite(100, 100);
        const enemyBullet = createMockSprite(200, 100);
        scene.playerBullets = [{ sprite: playerBullet, vy: -1, damage: 1, isPlayer: true }];
        scene.enemyBullets = [{ sprite: enemyBullet, vy: 1, damage: 1, isPlayer: false }];
        scene.enemies = []; // no enemies → wave complete path
        scene.wave = 2; // past 1 so achievement branches engage
        call(scene, 'checkWaveComplete');
        expect(playerBullet.destroy).toHaveBeenCalled();
        expect(enemyBullet.destroy).toHaveBeenCalled();
        expect(scene.playerBullets).toHaveLength(0);
        expect(scene.enemyBullets).toHaveLength(0);
      });

      it('stacks WAVE_5 + WAVE_10 + WAVE_20 achievements at wave 20', () => {
        scene.enemies = [];
        scene.wave = 20;
        call(scene, 'checkWaveComplete');
        expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.WAVE_5);
        expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.WAVE_10);
        expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.WAVE_20);
      });

      it('checkGameOverConditions is a no-op during wave transition', () => {
        scene.waveTransitioning = true;
        scene.enemies = [{
          sprite: createMockSprite(100, GAME_CONFIG.HEIGHT - 10), // enemy at player
          type: 'code' as const,
          health: 1,
          maxHealth: 1,
          value: 10,
          speedMultiplier: 1,
          width: 32,
          height: 24,
        }];
        call(scene, 'checkGameOverConditions');
        expect(scene.gameOver).not.toHaveBeenCalled();
        expect(scene.isGameOver).toBe(false);
      });
    });

    describe('Bullet-time time-scale (I2 × enemy movement)', () => {
      it('enemy advance distance shrinks by BULLET_TIME_SCALE under bullet time', () => {
        // Seed a single enemy and compare one-frame advance with bullet-time
        // off vs on. The production `update()` multiplies delta by
        // BULLET_TIME_SCALE before passing to updateEnemies, so we pass the
        // scaled dt directly here.
        const enemy = {
          sprite: createMockSprite(100, 100),
          type: 'code' as const,
          health: 1,
          maxHealth: 1,
          value: 10,
          speedMultiplier: 1,
          width: 32,
          height: 24,
        };
        scene.enemies = [enemy];
        scene.enemyDirection = 1;
        const dt = 0.016;
        // Normal tick
        const startX = enemy.sprite.x;
        call(scene, 'updateEnemies', dt);
        const normalAdvance = enemy.sprite.x - startX;
        // Reset and run scaled tick
        enemy.sprite.x = startX;
        call(scene, 'updateEnemies', dt * GAME_CONFIG.BULLET_TIME_SCALE);
        const scaledAdvance = enemy.sprite.x - startX;
        // scaledAdvance should be ~0.3× normal (BULLET_TIME_SCALE).
        expect(scaledAdvance).toBeCloseTo(normalAdvance * GAME_CONFIG.BULLET_TIME_SCALE, 5);
        // Sanity: direction preserved, not zeroed.
        expect(scaledAdvance).toBeGreaterThan(0);
      });
    });
  });
});
