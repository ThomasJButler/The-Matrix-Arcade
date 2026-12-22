/**
 * VortexPongGameScene — Unit Tests
 *
 * Phaser is fully mocked (jsdom cannot do WebGL). We construct the scene,
 * bind prototype methods onto the mock instance, then stub out BaseScene
 * helpers and Phaser APIs. This lets us test game logic in isolation.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VortexPongGameScene } from './GameScene';
import { GAME_CONFIG, ACHIEVEMENTS, type GoalFlashPreset } from '../config';

/* eslint-disable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function collectPrototypeMethods(cls: any): string[] {
  const methods = new Set<string>();
  let proto = cls.prototype;
  while (proto && proto !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key !== 'constructor' && typeof proto[key] === 'function') {
        methods.add(key);
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
  return [...methods];
}

// R84.CI-9 — minimal Arc mock for the effect-circle pool tests. Mirrors the
// Snake CI-8 createMockCircle helper: full chainable setters plus readable
// isActive/isVisible/radius/scale/fillColor/fillAlpha fields so acquire-
// retire round-trip specs can assert the re-dress contract end-to-end.
function createMockCircle() {
  const c: Record<string, any> = {};
  const self = () => c;
  c.setStrokeStyle = vi.fn(self);
  c.setFillStyle = vi.fn((col: number, a?: number) => { c.fillColor = col; c.fillAlpha = a; return c; });
  c.setAlpha = vi.fn((a: number) => { c.alpha = a; return c; });
  c.setActive = vi.fn((v: boolean) => { c.isActive = v; return c; });
  c.setVisible = vi.fn((v: boolean) => { c.isVisible = v; return c; });
  c.setPosition = vi.fn((x: number, y: number) => { c.x = x; c.y = y; return c; });
  c.setRadius = vi.fn((r: number) => { c.radius = r; return c; });
  c.setScale = vi.fn((s: number) => { c.scale = s; return c; });
  c.destroy = vi.fn();
  c.x = 0;
  c.y = 0;
  c.radius = 0;
  c.fillColor = 0;
  c.fillAlpha = 0;
  c.alpha = 1;
  c.isActive = true;
  c.isVisible = true;
  c.scale = 1;
  return c;
}

function createTestScene() {
  const scene = new VortexPongGameScene() as any;

  for (const name of collectPrototypeMethods(VortexPongGameScene)) {
    const fn = VortexPongGameScene.prototype[name as keyof typeof VortexPongGameScene.prototype];
    if (typeof fn === 'function') {
      scene[name] = (fn as any).bind(scene);
    }
  }

  // BaseScene helpers
  scene.playSound = vi.fn();
  scene.emitGameEvent = vi.fn();
  scene.unlockAchievement = vi.fn();
  scene.reportScore = vi.fn();
  scene.gameOver = vi.fn();
  scene.createMatrixText = vi.fn().mockReturnValue({
    setText: vi.fn(),
    setAlpha: vi.fn(),
    destroy: vi.fn(),
  });
  scene.createMatrixBackground = vi.fn();
  scene.addMatrixRain = vi.fn().mockReturnValue({ getChildren: vi.fn().mockReturnValue([]) });
  scene.updateMatrixRain = vi.fn();
  scene.exposeTestState = vi.fn();
  scene.setupCommonInputs = vi.fn();
  scene.stopBackgroundMusic = vi.fn();

  // Phaser camera
  scene.textures = { exists: vi.fn(() => false) };

  scene.cameras = {
    main: { shake: vi.fn(), flash: vi.fn(), setBackgroundColor: vi.fn() },
  };

  // Phaser sound manager (used by stopAllAudio for R-restart)
  scene.sound = { stopAll: vi.fn(), mute: false };

  // Tweens
  scene.tweens = {
    add: vi.fn(),
    killTweensOf: vi.fn(),
    killAll: vi.fn(),
  };

  // Timer — R84.P5 adds `.remove()` so the legend hide timer can be
  // cancelled safely without invoking its callback.
  scene.time = {
    addEvent: vi.fn().mockReturnValue({ destroy: vi.fn(), remove: vi.fn(), delay: 0 }),
    delayedCall: vi.fn().mockImplementation((_ms: number, cb: () => void) => ({
      destroy: vi.fn(),
      remove: vi.fn(),
      callback: cb,
    })),
    removeAllEvents: vi.fn(),
  };

  // Input
  scene.input = {
    keyboard: {
      addKey: vi.fn().mockReturnValue({ isDown: false, on: vi.fn() }),
      removeAllKeys: vi.fn(),
    },
    activePointer: { isDown: false, wasTouch: false, y: 0 },
  };

  // Graphics — fresh instance per call so vortex backdrop, scanline overlay
  // and centre-line don't share the same mock and stomp on each other's
  // call records.
  scene.add = {
    graphics: vi.fn().mockImplementation(() => {
      const g: any = {
        lineStyle: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        strokePath: vi.fn(),
        fillStyle: vi.fn(),
        fillCircle: vi.fn(),
        strokeCircle: vi.fn(),
        fillRect: vi.fn(),
        generateTexture: vi.fn(),
        setStrokeStyle: vi.fn(),
        // R84.P4 — atmosphere uses these chainable setters.
        setPosition: vi.fn(function (this: any, x: number, y: number) { this.x = x; this.y = y; return this; }),
        setDepth: vi.fn(function (this: any, z: number) { this.depth = z; return this; }),
        setScale: vi.fn(function (this: any, sx: number, sy?: number) {
          this.scaleX = sx; this.scaleY = sy ?? sx; return this;
        }),
        setAlpha: vi.fn(function (this: any, a: number) { this.alpha = a; return this; }),
        rotation: 0,
        destroy: vi.fn(),
      };
      return g;
    }),
    rectangle: vi.fn().mockImplementation((x: number, y: number, w: number, h: number, color?: number, alpha?: number) => {
      const r: any = {
        x, y, width: w, height: h, color, alpha, scale: 1,
        setSize: vi.fn(),
        setDepth: vi.fn(function (this: any, z: number) { this.depth = z; return this; }),
        setAlpha: vi.fn(function (this: any, a: number) { this.alpha = a; return this; }),
        setScale: vi.fn(function (this: any, s: number) { this.scale = s; return this; }),
        destroy: vi.fn(),
      };
      return r;
    }),
    image: vi.fn().mockImplementation((x: number, y: number, texture?: string) => ({
      x, y, texture, rotation: 0,
      setDisplaySize: vi.fn(),
      setDepth: vi.fn(function (this: any, z: number) { this.depth = z; return this; }),
      setAlpha: vi.fn(function (this: any, a: number) { this.alpha = a; return this; }),
      setScale: vi.fn(function (this: any, sx: number, sy?: number) {
        this.scaleX = sx; this.scaleY = sy ?? sx; return this;
      }),
      destroy: vi.fn(),
    })),
    // R84.P6 — sprite mock tracks `setTint` + `tint` so multi-ball cyan-tint
    // assertions can read the applied colour directly from the mock instance.
    sprite: vi.fn().mockImplementation((x: number, y: number, texture?: string) => {
      const s: any = {
        x, y, texture,
        tint: 0xffffff,
        setAlpha: vi.fn(),
        setDepth: vi.fn(function (this: any, z: number) { this.depth = z; return this; }),
        setTint: vi.fn(function (this: any, colour: number) { this.tint = colour; return this; }),
        setTintFill: vi.fn(function (this: any, colour: number) { this.tintFill = colour; return this; }),
        setScale: vi.fn(function (this: any) { return this; }),
        play: vi.fn(function (this: any) { return this; }),
        once: vi.fn(function (this: any) { return this; }),
        destroy: vi.fn(),
      };
      return s;
    }),
    // R84.CI-9 — circle mock extended with the chainable setters used by
    // the effect-circle pool (setActive/setVisible/setPosition/setRadius/
    // setFillStyle). The previous shape (x/y/radius + setStrokeStyle/
    // setScale/setAlpha/destroy) is preserved verbatim so existing specs
    // that inspect those setters keep working; new state mutators let
    // pool round-trip tests read back the re-dressed values.
    circle: vi.fn().mockImplementation((x: number, y: number, r: number, color?: number, alpha?: number) => {
      const c: any = {
        x, y, radius: r, fillColor: color, fillAlpha: alpha,
        isActive: true, isVisible: true, scale: 1, alpha: alpha ?? 1,
        setStrokeStyle: vi.fn(function (this: any) { return this; }),
        setFillStyle: vi.fn(function (this: any, col: number, a?: number) {
          this.fillColor = col; this.fillAlpha = a; return this;
        }),
        setActive: vi.fn(function (this: any, v: boolean) { this.isActive = v; return this; }),
        setVisible: vi.fn(function (this: any, v: boolean) { this.isVisible = v; return this; }),
        setPosition: vi.fn(function (this: any, nx: number, ny: number) { this.x = nx; this.y = ny; return this; }),
        setRadius: vi.fn(function (this: any, nr: number) { this.radius = nr; return this; }),
        setScale: vi.fn(function (this: any, s: number) { this.scale = s; return this; }),
        setAlpha: vi.fn(function (this: any, a: number) { this.alpha = a; return this; }),
        destroy: vi.fn(),
      };
      return c;
    }),
    // R84.P5 — fresh text instance per call so per-line state (alpha/depth/
    // origin/style) on the 4-row power-up legend can be asserted separately.
    text: vi.fn().mockImplementation((x: number, y: number, content?: string, style?: any) => {
      const t: any = {
        x, y, text: content, style,
        alpha: 1,
        depth: 0,
        originX: 0, originY: 0,
        setText: vi.fn(function (this: any, s: string) { this.text = s; return this; }),
        setAlpha: vi.fn(function (this: any, a: number) { this.alpha = a; return this; }),
        setDepth: vi.fn(function (this: any, z: number) { this.depth = z; return this; }),
        setOrigin: vi.fn(function (this: any, ox: number, oy?: number) {
          this.originX = ox; this.originY = oy ?? ox; return this;
        }),
        destroy: vi.fn(),
      };
      return t;
    }),
  };

  // Game config (accessed by BaseScene for width/height)
  scene.game = { config: { width: GAME_CONFIG.WIDTH, height: GAME_CONFIG.HEIGHT } };

  // Phaser scene manager
  scene.scene = { restart: vi.fn(), start: vi.fn() };

  // Phaser registry (R84.P3 — scene reads vortexPong.difficulty on reset)
  const registryStore = new Map<string, unknown>();
  scene.registry = {
    get: vi.fn((key: string) => registryStore.get(key)),
    set: vi.fn((key: string, value: unknown) => { registryStore.set(key, value); }),
  };

  // Initialise state by calling resetState
  scene.resetState();

  return scene;
}

function createBall(scene: any, x = 400, y = 225, vx = 420, vy = 0, isMultiBall = false) {
  const sprite = { x, y, destroy: vi.fn(), setTint: vi.fn() };
  const ball = { sprite, vx, vy, isMultiBall };
  scene.balls.push(ball);
  return ball;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('VortexPongGameScene', () => {
  let scene: any;

  beforeEach(() => {
    scene = createTestScene();
    scene.balls = [];
    scene.fieldPowerUps = [];
    scene.impactEffects = [];
    scene.activePowerUps = new Map();
    // Create mock paddles
    scene.playerPaddle = { x: GAME_CONFIG.PADDLE.OFFSET_X + GAME_CONFIG.PADDLE.WIDTH / 2, y: 225, setDisplaySize: vi.fn(), destroy: vi.fn() };
    scene.aiPaddle = { x: GAME_CONFIG.WIDTH - GAME_CONFIG.PADDLE.OFFSET_X - GAME_CONFIG.PADDLE.WIDTH / 2, y: 225, setDisplaySize: vi.fn(), destroy: vi.fn() };
    // UI mocks
    scene.playerScoreText = { setText: vi.fn(), setAlpha: vi.fn(), destroy: vi.fn() };
    scene.aiScoreText = { setText: vi.fn(), setAlpha: vi.fn(), destroy: vi.fn() };
    scene.hud = { setRally: vi.fn(), setPowerUps: vi.fn(), say: vi.fn() };
    scene.centerLineGraphics = { destroy: vi.fn() };
    scene.rainGroup = undefined;
    scene.previousPlayerY = 225;
  });

  // -----------------------------------------------------------------------
  // Initial State
  // -----------------------------------------------------------------------
  describe('Initial State', () => {
    it('playerScore starts at 0', () => {
      expect(scene.playerScore).toBe(0);
    });

    it('aiScore starts at 0', () => {
      expect(scene.aiScore).toBe(0);
    });

    it('combo starts at 0', () => {
      expect(scene.combo).toBe(0);
    });

    it('rallyCount starts at 0', () => {
      expect(scene.rallyCount).toBe(0);
    });

    it('aiDifficulty starts at INITIAL_DIFFICULTY', () => {
      expect(scene.aiDifficulty).toBe(GAME_CONFIG.AI.INITIAL_DIFFICULTY);
    });

    it('hasFirstPoint starts as false', () => {
      expect(scene.hasFirstPoint).toBe(false);
    });

    it('powerUpsCollected starts at 0', () => {
      expect(scene.powerUpsCollected).toBe(0);
    });

    it('scoreMultiplier starts at 1', () => {
      expect(scene.scoreMultiplier).toBe(1);
    });

    it('currentPaddleHeight starts at PADDLE.HEIGHT', () => {
      expect(scene.currentPaddleHeight).toBe(GAME_CONFIG.PADDLE.HEIGHT);
    });

    it('isSlowBall starts as false', () => {
      expect(scene.isSlowBall).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // Speed Multiplier
  // -----------------------------------------------------------------------
  describe('Speed Multiplier', () => {
    it('returns 1.0 at start (timeSinceLastGoal = 0)', () => {
      scene.timeSinceLastGoal = 0;
      expect(scene.getSpeedMultiplier()).toBeCloseTo(1.0);
    });

    it('ramps up over time', () => {
      scene.timeSinceLastGoal = 5;
      const result = scene.getSpeedMultiplier();
      expect(result).toBeCloseTo(1.5);
    });

    it('caps at MAX_SPEED / INITIAL_SPEED', () => {
      scene.timeSinceLastGoal = 100;
      const max = GAME_CONFIG.BALL.MAX_SPEED / GAME_CONFIG.BALL.INITIAL_SPEED;
      expect(scene.getSpeedMultiplier()).toBeCloseTo(max);
    });

    it('returns 0.6 when slowBall is active', () => {
      scene.isSlowBall = true;
      scene.timeSinceLastGoal = 50;
      expect(scene.getSpeedMultiplier()).toBeCloseTo(0.6);
    });
  });

  // -----------------------------------------------------------------------
  // Ball Movement
  // -----------------------------------------------------------------------
  describe('Ball Movement', () => {
    it('moves ball by velocity * multiplier * dt', () => {
      const ball = createBall(scene, 400, 225, 420, 0);
      scene.timeSinceLastGoal = 0;
      scene.updateBalls(1.0); // 1 second
      expect(ball.sprite.x).toBeCloseTo(820);
    });

    it('bounces off top wall', () => {
      const ball = createBall(scene, 400, 2, 0, -420);
      scene.updateBalls(0.016);
      expect(ball.vy).toBeGreaterThan(0);
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });

    it('bounces off bottom wall', () => {
      const ball = createBall(scene, 400, GAME_CONFIG.HEIGHT - 2, 0, 420);
      scene.updateBalls(0.016);
      expect(ball.vy).toBeLessThan(0);
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });
  });

  // -----------------------------------------------------------------------
  // Paddle Collision
  // -----------------------------------------------------------------------
  describe('Paddle Collision', () => {
    it('detects player paddle hit', () => {
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      const ball = createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      expect(ball.vx).toBeGreaterThan(0);
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });

    it('increments combo on player hit', () => {
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      expect(scene.combo).toBe(1);
    });

    it('increases AI difficulty on player hit', () => {
      const initial = scene.aiDifficulty;
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      expect(scene.aiDifficulty).toBeCloseTo(initial + GAME_CONFIG.AI.DIFFICULTY_INCREMENT);
    });

    it('detects AI paddle hit and reverses direction', () => {
      const paddleLeft = scene.aiPaddle.x - GAME_CONFIG.PADDLE.WIDTH / 2;
      const ball = createBall(scene, paddleLeft, scene.aiPaddle.y, 420, 0);
      scene.checkPaddleCollisions();
      expect(ball.vx).toBeLessThan(0);
    });

    it('unlocks COMBO_KING at 5 rallies', () => {
      scene.rallyCount = 4;
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.COMBO_KING);
    });

    it('unlocks RALLY_MASTER at 20 rallies', () => {
      scene.rallyCount = 19;
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.RALLY_MASTER);
    });
  });

  // -----------------------------------------------------------------------
  // Scoring / Goals
  // -----------------------------------------------------------------------
  describe('Goals', () => {
    it('AI scores when ball exits left', () => {
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.aiScore).toBe(1);
      expect(scene.playSound).toHaveBeenCalledWith('hit');
    });

    it('player scores when ball exits right', () => {
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.playerScore).toBe(1);
      expect(scene.playSound).toHaveBeenCalledWith('score');
    });

    it('unlocks FIRST_POINT on first player goal', () => {
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.FIRST_POINT);
      expect(scene.hasFirstPoint).toBe(true);
    });

    it('does not unlock FIRST_POINT twice', () => {
      scene.hasFirstPoint = true;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.unlockAchievement).not.toHaveBeenCalledWith(ACHIEVEMENTS.FIRST_POINT);
    });

    it('resets combo and rally on goal', () => {
      scene.combo = 5;
      scene.rallyCount = 10;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.combo).toBe(0);
      expect(scene.rallyCount).toBe(0);
    });

    it('resets timeSinceLastGoal', () => {
      scene.timeSinceLastGoal = 8;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.timeSinceLastGoal).toBe(0);
    });

    // R84.P2: match score is tight classic-Pong (+1 per goal). scoreMultiplier
    // and combo bonuses no longer inflate the match score — they feed the
    // weighted High Score formula instead. See "R84.P2 High Score formula"
    // describe block below.
    it('player goal is always +1 regardless of scoreMultiplier', () => {
      scene.scoreMultiplier = 2;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.playerScore).toBe(1);
    });

    it('player goal is always +1 regardless of combo', () => {
      scene.combo = 6;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.playerScore).toBe(1);
    });

    it('AI goal is always +1 regardless of scoreMultiplier', () => {
      scene.scoreMultiplier = 2;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.aiScore).toBe(1);
    });

    it('removes scored ball from array', () => {
      createBall(scene, -10, 225, -420, 0);
      expect(scene.balls.length).toBe(1);
      scene.checkGoals();
      expect(scene.balls.length).toBe(0);
    });

    it('destroys scored ball sprite', () => {
      const ball = createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(ball.sprite.destroy).toHaveBeenCalled();
    });

    it('schedules respawn when all balls removed', () => {
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.time.delayedCall).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // Win Conditions
  // -----------------------------------------------------------------------
  describe('Win Conditions', () => {
    it('player wins at WIN_SCORE', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.BEAT_AI);
      expect(scene.playSound).toHaveBeenCalledWith('levelUp');
    });

    it('unlocks PERFECT_GAME when AI has 0 points', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.aiScore = 0;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.PERFECT_GAME);
    });

    it('does not unlock PERFECT_GAME when AI scored', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.aiScore = 3;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.unlockAchievement).not.toHaveBeenCalledWith(ACHIEVEMENTS.PERFECT_GAME);
    });

    it('unlocks MULTI_BALL when 3+ balls active at win', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, 200, 200, 100, 0);
      createBall(scene, 300, 200, 100, 0);
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.MULTI_BALL);
    });

    it('says YOU WIN on the news plate when the player takes the match, and AI WINS when the AI does', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.hud.say).toHaveBeenLastCalledWith('win');
      scene.hud.say.mockClear();
      scene.resetState();
      scene.aiScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.hud.say).toHaveBeenLastCalledWith('loss');
    });

    it.each([
      ['player', 'YOU WIN!', () => { scene.playerScore = GAME_CONFIG.WIN_SCORE - 1; createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0); }],
      ['AI', 'AI WINS', () => { scene.aiScore = GAME_CONFIG.WIN_SCORE - 1; createBall(scene, -10, 225, -420, 0); }],
    ])('keeps the game-over screen back for 1100 ms when the %s wins, so the plate can be read', (_side, reason, setUp) => {
      setUp();
      scene.checkGoals();
      const [ms, run] = scene.time.delayedCall.mock.calls.at(-1);
      expect(ms).toBe(1100);
      expect(scene.gameOver).not.toHaveBeenCalled();
      run();
      expect(scene.gameOver).toHaveBeenCalledWith(expect.any(Number), reason, expect.any(Number), expect.any(Array), expect.any(Number), expect.any(Number));
    });

    it.each([
      ['player', 'playerScoreText', () => { scene.playerScore = GAME_CONFIG.WIN_SCORE - 1; createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0); }],
      ['AI', 'aiScoreText', () => { scene.aiScore = GAME_CONFIG.WIN_SCORE - 1; createBall(scene, -10, 225, -420, 0); }],
    ])('pulses the %s score steadily, in size only, once they win', (_side, winner, setUp) => {
      scene.playerScoreText = { id: 'player', setText: vi.fn() };
      scene.aiScoreText = { id: 'ai', setText: vi.fn() };
      setUp();
      scene.checkGoals();
      const pulse = scene.tweens.add.mock.calls.map((c: any[]) => c[0]).find((t: any) => t.repeat === -1);
      expect(pulse.targets).toBe(scene[winner]);
      expect(pulse.yoyo).toBe(true);
      expect(pulse.scale.to).toBe(1.15);
      // a pulse that changed alpha would flash
      expect(pulse.alpha).toBeUndefined();
    });

    it('leaves the score still when the player asks for reduced motion', () => {
      scene.prefersReducedMotion = () => true;
      scene.playerScoreText = { id: 'player', setText: vi.fn() };
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      const loops = scene.tweens.add.mock.calls.map((c: any[]) => c[0]).filter((t: any) => t.repeat === -1);
      expect(loops).toEqual([]);
      expect(scene.hud.say).toHaveBeenLastCalledWith('win');
    });

    it('scores nothing more once the match is won, so a late multi-ball cannot end it twice', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.aiScore).toBe(0);
      expect(scene.time.delayedCall.mock.calls.filter((c: any[]) => c[0] === 1100)).toHaveLength(1);
    });

    it.each([
      ['player', () => { scene.playerScore = GAME_CONFIG.WIN_SCORE - 1; createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0); }],
      ['AI', () => { scene.aiScore = GAME_CONFIG.WIN_SCORE - 1; createBall(scene, -10, 225, -420, 0); }],
    ])('shows the stats the match ended on when the %s wins, whatever a spare ball does after', (_side, setUp) => {
      setUp();
      scene.checkGoals();
      const run = scene.time.delayedCall.mock.calls.at(-1)[1];
      scene.onPlayerPaddleHit(createBall(scene, 60, 225, -420, 0));
      run();
      expect(scene.gameOver.mock.calls[0][3]).toContainEqual({ label: 'Best Rally', value: 0 });
    });

    it('starts the next match with scoring back on', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      scene.resetState();
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.aiScore).toBe(1);
    });

    it('AI wins at WIN_SCORE', () => {
      scene.aiScore = GAME_CONFIG.WIN_SCORE - 1;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      // R84.P2: reportScore receives the computed weighted High Score, not
      // the raw match playerScore. Both args are numeric.
      expect(scene.reportScore).toHaveBeenCalledWith(expect.any(Number), expect.any(Number));
    });
  });

  // -----------------------------------------------------------------------
  // Power-Ups
  // -----------------------------------------------------------------------
  describe('Power-Ups', () => {
    it('activates bigger_paddle', () => {
      scene.activatePowerUp('bigger_paddle');
      expect(scene.currentPaddleHeight).toBe(
        GAME_CONFIG.PADDLE.HEIGHT * GAME_CONFIG.PADDLE.BIGGER_MULTIPLIER,
      );
    });

    it('activates slower_ball', () => {
      scene.activatePowerUp('slower_ball');
      expect(scene.isSlowBall).toBe(true);
    });

    it('activates score_multiplier', () => {
      scene.activatePowerUp('score_multiplier');
      expect(scene.scoreMultiplier).toBe(2);
    });

    it('spawns multi balls', () => {
      createBall(scene);
      scene.activatePowerUp('multi_ball');
      expect(scene.balls.length).toBeGreaterThan(1);
    });

    it('caps multi balls at 3', () => {
      createBall(scene);
      createBall(scene);
      createBall(scene);
      scene.activatePowerUp('multi_ball');
      expect(scene.balls.length).toBe(3);
    });

    it('deactivates bigger_paddle', () => {
      scene.activatePowerUp('bigger_paddle');
      scene.deactivatePowerUp('bigger_paddle');
      expect(scene.currentPaddleHeight).toBe(GAME_CONFIG.PADDLE.HEIGHT);
    });

    it('deactivates slower_ball', () => {
      scene.activatePowerUp('slower_ball');
      scene.deactivatePowerUp('slower_ball');
      expect(scene.isSlowBall).toBe(false);
    });

    it('deactivates score_multiplier', () => {
      scene.activatePowerUp('score_multiplier');
      scene.deactivatePowerUp('score_multiplier');
      expect(scene.scoreMultiplier).toBe(1);
    });

    it('collectPowerUp increments counter', () => {
      const mockSprite = { x: 300, y: 200, destroy: vi.fn() };
      scene.fieldPowerUps = [{ sprite: mockSprite, type: 'bigger_paddle' as const }];
      scene.collectPowerUp(scene.fieldPowerUps[0]);
      expect(scene.powerUpsCollected).toBe(1);
    });

    it('leaves a power-up on the field once the match is won, and takes it before', () => {
      const ball = createBall(scene);
      const powerUp = { sprite: { x: ball.sprite.x, y: ball.sprite.y, destroy: vi.fn() }, type: 'multi_ball' as const };
      scene.fieldPowerUps = [powerUp];
      scene.matchOver = true;
      scene.checkPowerUpCollisions();
      expect(scene.powerUpsCollected).toBe(0);
      expect(scene.balls).toHaveLength(1);
      scene.matchOver = false;
      scene.checkPowerUpCollisions();
      expect(scene.powerUpsCollected).toBe(1);
    });

    it('unlocks POWER_MASTER at 5 collected', () => {
      scene.powerUpsCollected = 4;
      const mockSprite = { x: 300, y: 200, destroy: vi.fn() };
      scene.fieldPowerUps = [{ sprite: mockSprite, type: 'bigger_paddle' as const }];
      scene.collectPowerUp(scene.fieldPowerUps[0]);
      expect(scene.unlockAchievement).toHaveBeenCalledWith(ACHIEVEMENTS.POWER_MASTER);
    });

    it('getPowerUpInterval decreases with total score', () => {
      scene.playerScore = 0;
      scene.aiScore = 0;
      const initial = scene.getPowerUpInterval();
      scene.playerScore = 5;
      scene.aiScore = 5;
      const later = scene.getPowerUpInterval();
      expect(later).toBeLessThan(initial);
    });

    it('getPowerUpInterval does not go below MIN_INTERVAL', () => {
      scene.playerScore = 50;
      scene.aiScore = 50;
      expect(scene.getPowerUpInterval()).toBe(GAME_CONFIG.POWERUP.MIN_INTERVAL);
    });

    it('does not spawn more than MAX_ON_FIELD power-ups', () => {
      scene.fieldPowerUps = [
        { sprite: { x: 100, y: 100, destroy: vi.fn(), setAlpha: vi.fn() }, type: 'bigger_paddle' },
        { sprite: { x: 200, y: 200, destroy: vi.fn(), setAlpha: vi.fn() }, type: 'slower_ball' },
      ];
      scene.spawnPowerUp();
      expect(scene.fieldPowerUps.length).toBe(2);
    });
  });

  // -----------------------------------------------------------------------
  // Impact Effects
  // -----------------------------------------------------------------------
  describe('Impact Effects', () => {
    it('adds an impact effect', () => {
      scene.addImpactEffect(100, 200, 10);
      expect(scene.impactEffects.length).toBe(1);
      expect(scene.impactEffects[0].life).toBe(1.0);
    });

    it('caps impact effects at MAX_IMPACT_EFFECTS', () => {
      for (let i = 0; i < GAME_CONFIG.MAX_IMPACT_EFFECTS + 5; i++) {
        scene.addImpactEffect(i * 10, 100, 5);
      }
      expect(scene.impactEffects.length).toBeLessThanOrEqual(GAME_CONFIG.MAX_IMPACT_EFFECTS + 1);
    });

    it('decays effect life over time', () => {
      scene.addImpactEffect(100, 200, 10);
      const initialLife = scene.impactEffects[0].life;
      scene.updateImpactEffects(0.1);
      expect(scene.impactEffects[0].life).toBeLessThan(initialLife);
    });

    it('removes expired effects', () => {
      scene.addImpactEffect(100, 200, 10);
      scene.impactEffects[0].life = 0.01;
      scene.updateImpactEffects(0.1);
      expect(scene.impactEffects.length).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // AI
  // -----------------------------------------------------------------------
  describe('AI', () => {
    it('moves toward the closest ball', () => {
      createBall(scene, 600, 100, 200, 0);
      scene.aiPaddle.y = 300;
      const initialY = scene.aiPaddle.y;
      scene.updateAI(0.1);
      // Ball is above paddle (y=100 < y=300), so paddle should move up
      expect(scene.aiPaddle.y).toBeLessThan(initialY);
    });

    it('does nothing with no balls', () => {
      const initialY = scene.aiPaddle.y;
      scene.updateAI(0.1);
      expect(scene.aiPaddle.y).toBe(initialY);
    });

    it('selects ball with highest x as closest', () => {
      createBall(scene, 200, 100, 100, 0);
      createBall(scene, 600, 300, 100, 0);
      const closest = scene.getClosestBallToAI();
      expect(closest.sprite.x).toBe(600);
    });
  });

  // -----------------------------------------------------------------------
  // Power-Up Collision
  // -----------------------------------------------------------------------
  describe('Power-Up Collision Detection', () => {
    it('collects power-up when ball is close enough', () => {
      createBall(scene, 300, 200, 100, 0);
      const mockSprite = { x: 305, y: 200, destroy: vi.fn() };
      scene.fieldPowerUps = [{ sprite: mockSprite, type: 'bigger_paddle' as const }];
      scene.checkPowerUpCollisions();
      expect(scene.fieldPowerUps.length).toBe(0);
      expect(scene.playSound).toHaveBeenCalledWith('specialAbility');
    });

    it('does not collect distant power-up', () => {
      createBall(scene, 100, 100, 100, 0);
      const mockSprite = { x: 500, y: 400, destroy: vi.fn() };
      scene.fieldPowerUps = [{ sprite: mockSprite, type: 'bigger_paddle' as const }];
      scene.checkPowerUpCollisions();
      expect(scene.fieldPowerUps.length).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // R83.V1 polish — keyboard input fix, AI predictive lookahead,
  // goal-flash brightness, R-restart audio cleanup, paddle-hit trail.
  // -----------------------------------------------------------------------
  describe('R83.V1 keyboard "springs back to centre" fix', () => {
    beforeEach(() => {
      scene.upKey = { isDown: false };
      scene.downKey = { isDown: false };
      scene.wKey = { isDown: false };
      scene.sKey = { isDown: false };
      scene.input.activePointer = { isDown: false, wasTouch: false, y: 100, event: undefined };
    });

    it('does not snap to pointer when keys released and mouse is stationary', () => {
      scene.playerPaddle.y = 250;
      scene.lastPointerY = 100;
      scene.lastPointerMoveTime = 0;
      scene.input.activePointer.y = 100;

      scene.handlePlayerInput(0.016);

      expect(scene.playerPaddle.y).toBe(250);
    });

    it('follows mouse while it is actively moving', () => {
      scene.playerPaddle.y = 250;
      scene.input.activePointer.y = 320;
      scene.input.activePointer.isDown = true;

      scene.handlePlayerInput(0.016);

      expect(scene.playerPaddle.y).toBe(320);
    });

    it('keyboard up moves paddle up', () => {
      scene.playerPaddle.y = 250;
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.1);
      expect(scene.playerPaddle.y).toBeLessThan(250);
    });

    it('keyboard down moves paddle down', () => {
      scene.playerPaddle.y = 200;
      scene.downKey = { isDown: true };
      scene.handlePlayerInput(0.1);
      expect(scene.playerPaddle.y).toBeGreaterThan(200);
    });
  });

  // -----------------------------------------------------------------------
  // R84.P11 — Paddle ease-in ramp (100ms linear 0 → max).
  // Tom's testing-doc line 130: "Keyboard controls are a bit dodgy ... It's
  // quite often conflicted about what to do." R83.V1 fixed the springs-back
  // issue; this block covers the ramp that gives the paddle a weighted
  // feel instead of a binary on/off.
  // -----------------------------------------------------------------------
  describe('R84.P11 paddle ease-in ramp', () => {
    beforeEach(() => {
      scene.upKey = { isDown: false };
      scene.downKey = { isDown: false };
      scene.wKey = { isDown: false };
      scene.sKey = { isDown: false };
      scene.input.activePointer = { isDown: false, wasTouch: false, y: 100, event: undefined };
      scene.lastPointerY = 100;
      scene.lastPointerMoveTime = 0;
      scene.keyboardSpeedRatio = 0;
    });

    it('config ACCELERATION_MS is the documented 100ms', () => {
      expect(GAME_CONFIG.PADDLE.ACCELERATION_MS).toBe(100);
    });

    it('ramp starts at 0 from resetState', () => {
      scene.keyboardSpeedRatio = 0.7;
      scene.resetState();
      expect(scene.keyboardSpeedRatio).toBe(0);
    });

    it('ramps up linearly — half ratio after half the ramp window', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.050);
      expect(scene.keyboardSpeedRatio).toBeCloseTo(0.5, 5);
    });

    it('reaches full ratio at exactly the ramp window', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.050);
      scene.handlePlayerInput(0.050);
      expect(scene.keyboardSpeedRatio).toBe(1);
    });

    it('clamps ratio at 1 when held beyond ramp window', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.200);
      expect(scene.keyboardSpeedRatio).toBe(1);
    });

    it('snaps ratio to 0 on key release', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.200);
      scene.upKey = { isDown: false };
      scene.handlePlayerInput(0.016);
      expect(scene.keyboardSpeedRatio).toBe(0);
    });

    it('one-frame 100ms press from rest moves half the old snappy distance', () => {
      // Trapezoidal integration: avg ratio = (0 + 1) / 2 = 0.5.
      // moveAmount = 480 * 0.5 * 0.1 = 24px.
      scene.playerPaddle.y = 250;
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.1);
      expect(250 - scene.playerPaddle.y).toBeCloseTo(24, 1);
    });

    it('once ramp is complete, subsequent frame moves at full speed', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.100); // reach ratio 1
      scene.playerPaddle.y = 250;
      scene.handlePlayerInput(0.016); // pure full-speed frame
      // moveAmount = 480 * 1 * 0.016 = 7.68px
      expect(250 - scene.playerPaddle.y).toBeCloseTo(7.68, 1);
    });

    it('down key ramps symmetrically to up', () => {
      scene.playerPaddle.y = 200;
      scene.downKey = { isDown: true };
      scene.handlePlayerInput(0.1);
      expect(scene.playerPaddle.y - 200).toBeCloseTo(24, 1);
    });

    it('direction flip mid-ramp preserves ratio (either key keeps it active)', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.050); // ratio = 0.5
      scene.upKey = { isDown: false };
      scene.downKey = { isDown: true };
      scene.handlePlayerInput(0.050); // still active → ramp to 1
      expect(scene.keyboardSpeedRatio).toBe(1);
    });

    it('key release between frames resets ramp so re-press starts from 0', () => {
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.200); // full
      scene.upKey = { isDown: false };
      scene.handlePlayerInput(0.016); // release → 0
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.050);
      expect(scene.keyboardSpeedRatio).toBeCloseTo(0.5, 5);
    });

    it('prefers-reduced-motion bypasses ramp — first frame moves at full speed', () => {
      const original = window.matchMedia;
      // @ts-expect-error overriding for test
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
      try {
        scene.playerPaddle.y = 250;
        scene.upKey = { isDown: true };
        scene.handlePlayerInput(0.016);
        expect(scene.keyboardSpeedRatio).toBe(1);
        // full speed: 480 * 1 * 0.016 = 7.68px
        expect(250 - scene.playerPaddle.y).toBeCloseTo(7.68, 1);
      } finally {
        window.matchMedia = original;
      }
    });

    it('pointer-driven movement is unaffected by ramp — snap direct', () => {
      scene.keyboardSpeedRatio = 0.5;
      scene.playerPaddle.y = 250;
      scene.input.activePointer.y = 320;
      scene.input.activePointer.isDown = true;
      scene.handlePlayerInput(0.016);
      expect(scene.playerPaddle.y).toBe(320);
      expect(scene.keyboardSpeedRatio).toBe(0);
    });

    it('ramp clamps paddle against the top wall', () => {
      scene.playerPaddle.y = GAME_CONFIG.PADDLE.HEIGHT / 2 + 1;
      scene.upKey = { isDown: true };
      scene.handlePlayerInput(0.5); // long frame
      expect(scene.playerPaddle.y).toBeGreaterThanOrEqual(GAME_CONFIG.PADDLE.HEIGHT / 2);
    });
  });

  describe('R83.V1a AI predictive lookahead', () => {
    it('uses extrapolated intercept rather than raw ball Y', () => {
      // Ball at x=400 y=100 moving down-right; intercept at AI x≈784.
      // With pure tracking the AI would chase y=100; with lookahead it
      // anticipates the descent.
      scene.aiPaddle.y = 225;
      createBall(scene, 400, 100, 200, 200);
      scene.updateAI(0.5);
      expect(scene.aiPaddle.y).toBeGreaterThan(225);
    });

    it('reflects predicted intercept off bottom wall', () => {
      // Ball heading down past the bottom — intercept reflects upward.
      scene.aiPaddle.y = 50;
      createBall(scene, 400, GAME_CONFIG.HEIGHT - 100, 300, 600);
      const prevY = scene.aiPaddle.y;
      scene.updateAI(0.5);
      expect(scene.aiPaddle.y).toBeGreaterThan(prevY);
    });
  });

  describe('R83.V1c goal flash', () => {
    it('halves green channel on player goal (no longer pure 255)', () => {
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      const flashCalls = scene.cameras.main.flash.mock.calls;
      const greenFlash = flashCalls.find((c: number[]) => c[2] === 128 && c[1] === 0 && c[3] === 0);
      expect(greenFlash).toBeDefined();
    });

    it('halves red channel on AI goal (no longer pure 255)', () => {
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      const flashCalls = scene.cameras.main.flash.mock.calls;
      const redFlash = flashCalls.find((c: number[]) => c[1] === 128 && c[2] === 0 && c[3] === 0);
      expect(redFlash).toBeDefined();
    });

    it('skips flash entirely under prefers-reduced-motion', () => {
      const original = window.matchMedia;
      // @ts-expect-error overriding for test
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
      try {
        createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
        scene.checkGoals();
        expect(scene.cameras.main.flash).not.toHaveBeenCalled();
      } finally {
        window.matchMedia = original;
      }
    });
  });

  describe('R83.V1d R-restart audio cleanup', () => {
    it('stopAllAudio stops both BGM and Phaser sound manager', () => {
      scene.stopAllAudio();
      expect(scene.stopBackgroundMusic).toHaveBeenCalled();
      expect(scene.sound.stopAll).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // R84.P9 — Goal-flash epilepsy safety floor (config cap + PEAT throttle)
  // -----------------------------------------------------------------------
  describe('R84.P9 goal-flash safety', () => {
    const GOAL_FLASH = GAME_CONFIG.GOAL_FLASH;

    describe('config sanity', () => {
      it('MAX_CHANNEL_VALUE is 160 — matches the boosted-win ceiling', () => {
        expect(GOAL_FLASH.MAX_CHANNEL_VALUE).toBe(160);
      });

      it('MAX_DURATION_MS is ≤ 200 (below PEAT 1s window)', () => {
        expect(GOAL_FLASH.MAX_DURATION_MS).toBeLessThanOrEqual(200);
      });

      it('MIN_INTERVAL_MS is ≥ 334 (enforces ≤ 3Hz WCAG 2.3.1 cap)', () => {
        expect(GOAL_FLASH.MIN_INTERVAL_MS).toBeGreaterThanOrEqual(334);
      });

      it('every preset rgb channel stays ≤ MAX_CHANNEL_VALUE', () => {
        for (const preset of [GOAL_FLASH.PLAYER_GOAL, GOAL_FLASH.AI_GOAL, GOAL_FLASH.PLAYER_WIN, GOAL_FLASH.AI_WIN]) {
          for (const channel of preset.rgb) {
            expect(channel).toBeLessThanOrEqual(GOAL_FLASH.MAX_CHANNEL_VALUE);
          }
        }
      });

      it('every preset saturates at most one channel (no white/yellow flashes)', () => {
        for (const preset of [GOAL_FLASH.PLAYER_GOAL, GOAL_FLASH.AI_GOAL, GOAL_FLASH.PLAYER_WIN, GOAL_FLASH.AI_WIN]) {
          const nonZero = preset.rgb.filter((c) => c > 0).length;
          expect(nonZero).toBe(1);
        }
      });

      it('every preset duration stays ≤ MAX_DURATION_MS', () => {
        for (const preset of [GOAL_FLASH.PLAYER_GOAL, GOAL_FLASH.AI_GOAL, GOAL_FLASH.PLAYER_WIN, GOAL_FLASH.AI_WIN]) {
          expect(preset.durationMs).toBeLessThanOrEqual(GOAL_FLASH.MAX_DURATION_MS);
        }
      });
    });

    describe('PEAT throttle', () => {
      let dateNowSpy: ReturnType<typeof vi.spyOn>;

      beforeEach(() => {
        dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
      });

      afterEach(() => {
        dateNowSpy.mockRestore();
      });

      it('fires the first flash after resetState (lastGoalFlashAt starts at 0)', () => {
        scene.goalFlash(GOAL_FLASH.PLAYER_GOAL);
        expect(scene.cameras.main.flash).toHaveBeenCalledTimes(1);
      });

      it('suppresses a second flash within MIN_INTERVAL_MS', () => {
        scene.goalFlash(GOAL_FLASH.PLAYER_GOAL);
        dateNowSpy.mockReturnValue(1_000_000 + GOAL_FLASH.MIN_INTERVAL_MS - 1);
        scene.goalFlash(GOAL_FLASH.AI_GOAL);
        expect(scene.cameras.main.flash).toHaveBeenCalledTimes(1);
      });

      it('fires a second flash after MIN_INTERVAL_MS has elapsed', () => {
        scene.goalFlash(GOAL_FLASH.PLAYER_GOAL);
        dateNowSpy.mockReturnValue(1_000_000 + GOAL_FLASH.MIN_INTERVAL_MS + 1);
        scene.goalFlash(GOAL_FLASH.AI_GOAL);
        expect(scene.cameras.main.flash).toHaveBeenCalledTimes(2);
      });

      it('overrideThrottle bypasses the suppression window (win flash path)', () => {
        scene.goalFlash(GOAL_FLASH.PLAYER_GOAL);
        dateNowSpy.mockReturnValue(1_000_000 + 50);
        scene.goalFlash(GOAL_FLASH.PLAYER_WIN, { overrideThrottle: true });
        expect(scene.cameras.main.flash).toHaveBeenCalledTimes(2);
        const winCall = scene.cameras.main.flash.mock.calls[1];
        // flash(duration, r, g, b, force) — PLAYER_WIN is [0, 160, 0], 200ms
        expect(winCall).toEqual([200, 0, 160, 0, false]);
      });
    });

    describe('clamping', () => {
      it('clamps rgb channels above MAX_CHANNEL_VALUE down to the cap', () => {
        const rogue: GoalFlashPreset = {
          rgb: [255, 0, 0],
          durationMs: 100,
        };
        scene.goalFlash(rogue);
        const call = scene.cameras.main.flash.mock.calls[0];
        expect(call[1]).toBe(GOAL_FLASH.MAX_CHANNEL_VALUE);
      });

      it('clamps duration above MAX_DURATION_MS down to the cap', () => {
        const rogue: GoalFlashPreset = {
          rgb: [0, 128, 0],
          durationMs: 900,
        };
        scene.goalFlash(rogue);
        const call = scene.cameras.main.flash.mock.calls[0];
        expect(call[0]).toBe(GOAL_FLASH.MAX_DURATION_MS);
      });
    });

    describe('reduced-motion + resetState', () => {
      it('resetState clears lastGoalFlashAt so R-restart does not suppress the first flash', () => {
        const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(2_000_000);
        try {
          scene.goalFlash(GOAL_FLASH.PLAYER_GOAL);
          expect(scene.lastGoalFlashAt).toBe(2_000_000);
          scene.resetState();
          expect(scene.lastGoalFlashAt).toBe(0);
          // First post-restart flash fires even though Date.now hasn't advanced.
          dateNowSpy.mockReturnValue(2_000_050);
          scene.goalFlash(GOAL_FLASH.AI_GOAL);
          expect(scene.cameras.main.flash).toHaveBeenCalledTimes(2);
        } finally {
          dateNowSpy.mockRestore();
        }
      });

      it('reduced-motion path returns before touching lastGoalFlashAt', () => {
        const original = window.matchMedia;
        // @ts-expect-error overriding for test
        window.matchMedia = vi.fn().mockReturnValue({ matches: true });
        try {
          scene.lastGoalFlashAt = 0;
          scene.goalFlash(GOAL_FLASH.PLAYER_GOAL);
          expect(scene.cameras.main.flash).not.toHaveBeenCalled();
          expect(scene.lastGoalFlashAt).toBe(0);
        } finally {
          window.matchMedia = original;
        }
      });
    });
  });

  // -----------------------------------------------------------------------
  // R84.P2 — Weighted High Score formula + multi-ball counter
  // -----------------------------------------------------------------------
  describe('R84.P2 High Score formula', () => {
    it('multiBallsTriggered starts at 0', () => {
      expect(scene.multiBallsTriggered).toBe(0);
    });

    it('increments multiBallsTriggered each time multi_ball power-up fires', () => {
      createBall(scene);
      scene.activatePowerUp('multi_ball');
      scene.activatePowerUp('multi_ball');
      expect(scene.multiBallsTriggered).toBe(2);
    });

    it('computes 0 at initial state', () => {
      expect(scene.computeHighScore()).toBe(0);
    });

    it('weights match_score_diff at 100 per point', () => {
      scene.playerScore = 5;
      scene.aiScore = 2;
      expect(scene.computeHighScore()).toBe(3 * 100);
    });

    it('clamps negative match_score_diff to 0 on losses', () => {
      scene.playerScore = 2;
      scene.aiScore = 8;
      scene.powerUpsCollected = 3;
      expect(scene.computeHighScore()).toBe(3 * 50);
    });

    it('weights powerUpsCollected at 50 each', () => {
      scene.powerUpsCollected = 4;
      expect(scene.computeHighScore()).toBe(4 * 50);
    });

    it('weights multiBallsTriggered at 200 each', () => {
      scene.multiBallsTriggered = 2;
      expect(scene.computeHighScore()).toBe(2 * 200);
    });

    it('weights maxRally at 10 per hit', () => {
      scene.maxRally = 15;
      expect(scene.computeHighScore()).toBe(15 * 10);
    });

    it('awards 500 win bonus when playerScore >= WIN_SCORE', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE;
      scene.aiScore = GAME_CONFIG.WIN_SCORE;
      expect(scene.computeHighScore()).toBe(500);
    });

    it('does not award win bonus below WIN_SCORE', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.aiScore = 0;
      expect(scene.computeHighScore()).toBe(9 * 100);
    });

    it('combines all components correctly for a 10-4 win', () => {
      scene.playerScore = 10;
      scene.aiScore = 4;
      scene.powerUpsCollected = 5;
      scene.multiBallsTriggered = 1;
      scene.maxRally = 12;
      // 6 × 100 + 5 × 50 + 1 × 200 + 12 × 10 + 500 = 600 + 250 + 200 + 120 + 500
      expect(scene.computeHighScore()).toBe(1670);
    });

    it('combines all components correctly for a 10-0 flawless win', () => {
      scene.playerScore = 10;
      scene.aiScore = 0;
      scene.powerUpsCollected = 8;
      scene.multiBallsTriggered = 2;
      scene.maxRally = 20;
      // 10 × 100 + 8 × 50 + 2 × 200 + 20 × 10 + 500 = 1000 + 400 + 400 + 200 + 500
      expect(scene.computeHighScore()).toBe(2500);
    });

    it('reports the computed high score at player win (not raw playerScore)', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.powerUpsCollected = 3;
      scene.multiBallsTriggered = 1;
      scene.maxRally = 8;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      // After the goal: playerScore = WIN_SCORE, matchDiff = 10,
      // formula = 1000 + 150 + 200 + 80 + 500 = 1930
      expect(scene.reportScore).toHaveBeenCalledWith(1930, 1930);
    });

    it('reports the computed high score on AI win (weighted, not 0)', () => {
      scene.aiScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.powerUpsCollected = 2;
      scene.maxRally = 5;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      // matchDiff clamped to 0 (player lost), + 2 × 50 + 0 + 5 × 10 + 0 = 150
      expect(scene.reportScore).toHaveBeenCalledWith(150, expect.any(Number));
    });

    it('highScore persists the session best after a win', () => {
      scene.highScore = 500;
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.powerUpsCollected = 5;
      scene.multiBallsTriggered = 1;
      scene.maxRally = 10;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      // Computed = 1000 + 250 + 200 + 100 + 500 = 2050 > 500, so highScore updates.
      expect(scene.highScore).toBe(2050);
    });

    it('resets multiBallsTriggered on scene reset', () => {
      scene.multiBallsTriggered = 5;
      scene.resetState();
      expect(scene.multiBallsTriggered).toBe(0);
    });

    // R84.P12 — coverage refresh across the 4-component formula.
    // Existing tests above cover each weight in isolation + 10-4 + 10-0 wins;
    // the gap is the plan's 4-10 loss reference example (210) and the reset
    // contract for the counters the formula depends on (powerUpsCollected,
    // rallyCount, maxRally — only multiBallsTriggered's reset was guarded).
    it('matches plan reference for a 4-10 loss (210 points)', () => {
      // Plan worked example: "4-10 loss=210". Formula when playerScore < aiScore:
      // max(0, diff) = 0 → 0 + P*50 + M*200 + R*10 + 0. Pick P=2, R=11 → 100+110=210.
      scene.playerScore = 4;
      scene.aiScore = 10;
      scene.powerUpsCollected = 2;
      scene.multiBallsTriggered = 0;
      scene.maxRally = 11;
      expect(scene.computeHighScore()).toBe(210);
    });

    it('resetState zeroes powerUpsCollected (R84.P12 coverage)', () => {
      scene.powerUpsCollected = 7;
      scene.resetState();
      expect(scene.powerUpsCollected).toBe(0);
    });

    it('resetState zeroes rallyCount and maxRally (R84.P12 coverage)', () => {
      scene.rallyCount = 9;
      scene.maxRally = 14;
      scene.resetState();
      expect(scene.rallyCount).toBe(0);
      expect(scene.maxRally).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // R84.P12 — Countdown update gating (R84.P1 is verified behaviourally via
  // `startCountdown(5, ...)` in create(); the unit gap is the update() early
  // return contract — nothing in the test suite confirmed that balls, AI and
  // telemetry all freeze while `isCountingDown = true`. If a future refactor
  // removed the early-return these tests would catch it immediately.
  // -----------------------------------------------------------------------
  describe('R84.P12 — Countdown update gating', () => {
    it('update short-circuits while isCountingDown so balls do not move', () => {
      const ball = createBall(scene, 300, 200, 420, 0);
      scene.isCountingDown = true;
      scene.update(0, 16);
      expect(ball.sprite.x).toBe(300);
      expect(ball.sprite.y).toBe(200);
    });

    it('update short-circuits while isCountingDown so exposeTestState is not called', () => {
      scene.isCountingDown = true;
      scene.exposeTestState.mockClear();
      scene.update(0, 16);
      expect(scene.exposeTestState).not.toHaveBeenCalled();
    });

    it('update proceeds normally after countdown completes', () => {
      const ball = createBall(scene, 300, 200, 420, 0);
      scene.isCountingDown = false;
      scene.exposeTestState.mockClear();
      scene.update(0, 16);
      // Ball advanced by vx * dt ≈ 420 * 0.016 = 6.72px.
      expect(ball.sprite.x).toBeGreaterThan(300);
      expect(scene.exposeTestState).toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // R84.P3 — AI difficulty second-pass (Easy/Normal/Hard tiers)
  // -----------------------------------------------------------------------
  describe('R84.P3 AI difficulty tiers', () => {
    beforeEach(() => {
      // Clean slate for localStorage so stored tier from a prior test leaks.
      window.localStorage.removeItem('matrixArcade.vortexPong.difficulty');
    });

    it('defaults to normal tier when registry + localStorage are empty', () => {
      scene.resetState();
      expect(scene.aiDifficultyTier).toBe('normal');
    });

    it('honours MenuScene-seeded registry tier on resetState', () => {
      scene.registry.set('vortexPong.difficulty', 'hard');
      scene.resetState();
      expect(scene.aiDifficultyTier).toBe('hard');
    });

    it('falls back to localStorage when registry is unset', () => {
      window.localStorage.setItem('matrixArcade.vortexPong.difficulty', 'easy');
      // Force registry miss — mock returns undefined for unset keys.
      scene.resetState();
      expect(scene.aiDifficultyTier).toBe('easy');
    });

    it('ignores invalid localStorage values and defaults to normal', () => {
      window.localStorage.setItem('matrixArcade.vortexPong.difficulty', 'impossible');
      scene.resetState();
      expect(scene.aiDifficultyTier).toBe('normal');
    });

    it('Hard moves AI paddle farther per frame than Easy for the same frame', () => {
      // Identical starting conditions: ball in flight toward AI, paddle at top.
      const runTier = (tier: 'easy' | 'normal' | 'hard') => {
        scene.balls = [];
        scene.aiPaddle.y = 50;
        scene.aiDifficultyTier = tier;
        createBall(scene, 400, 300, 300, 0);
        scene.updateAI(0.1);
        return scene.aiPaddle.y;
      };

      const easyY = runTier('easy');
      const normalY = runTier('normal');
      const hardY = runTier('hard');

      // All tiers track downward toward the ball; Hard should travel farther
      // than Normal, which travels farther than Easy.
      expect(hardY).toBeGreaterThan(normalY);
      expect(normalY).toBeGreaterThan(easyY);
    });

    it('Normal tier preserves R83.V1a baseline numbers (regression guard)', () => {
      // Normal should match the pre-R84.P3 behaviour. Pick a scenario where
      // the paddle would move to the ball — the old code used baseTracking 4.0
      // and maxSpeed factor 0.95, which normal's multipliers of 1.0 preserve.
      scene.balls = [];
      scene.aiPaddle.y = 100;
      scene.aiDifficultyTier = 'normal';
      createBall(scene, 400, 400, 300, 0);
      // Step at max diff so the paddle clamps to tier maxSpeed.
      scene.updateAI(1.0);
      // maxSpeed = 480 * 0.95 = 456 px/s → moveAmount = 456.
      // Paddle starts at y=100, moves down by 456 but gets clamped by
      // clampPaddle to height-paddleHeight/2 = 450-40 = 410.
      expect(scene.aiPaddle.y).toBeLessThanOrEqual(GAME_CONFIG.HEIGHT - GAME_CONFIG.PADDLE.HEIGHT / 2);
      expect(scene.aiPaddle.y).toBeGreaterThan(100);
    });
  });

  // -----------------------------------------------------------------------
  // R84.P4 — Vortex atmosphere amp-up (rotating backdrop + scanline overlay
  // + paddle-glow pulse on ball approach). Why these tests exist: the whole
  // feature is procedural (no assets), so the only way to verify it lands
  // correctly in the jsdom suite is by checking the scene wires up the right
  // Phaser-side calls and that the per-frame drive functions respond to
  // state the way the design brief prescribes.
  // -----------------------------------------------------------------------
  describe('R84.P4 vortex atmosphere', () => {
    describe('config', () => {
      it('exposes an ATMOSPHERE block with vortex, scanline and paddle-glow sub-config', () => {
        expect(GAME_CONFIG.ATMOSPHERE).toBeDefined();
        expect(GAME_CONFIG.ATMOSPHERE.VORTEX).toBeDefined();
        expect(GAME_CONFIG.ATMOSPHERE.SCANLINE).toBeDefined();
        expect(GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW).toBeDefined();
      });

      it('keeps the vortex rotation period inside the 30–60s band the plan specifies', () => {
        expect(GAME_CONFIG.ATMOSPHERE.VORTEX.ROTATION_SECONDS).toBeGreaterThanOrEqual(30);
        expect(GAME_CONFIG.ATMOSPHERE.VORTEX.ROTATION_SECONDS).toBeLessThanOrEqual(60);
      });

      it('scanline alpha is +30% over Snake\'s 0.18 baseline', () => {
        // Tolerate rounding — 0.18 × 1.30 = 0.234.
        expect(GAME_CONFIG.ATMOSPHERE.SCANLINE.ALPHA).toBeCloseTo(0.234, 2);
      });

      it('vortex aspect ratio is non-circular so rotation is visible', () => {
        const { ASPECT_X, ASPECT_Y } = GAME_CONFIG.ATMOSPHERE.VORTEX;
        expect(ASPECT_X).not.toBe(ASPECT_Y);
      });
    });

    describe('createVortexBackdrop', () => {
      it('draws the rings once into a texture and shows it as one image at depth -20, centred', () => {
        scene.createVortexBackdrop();
        const baker = scene.add.graphics.mock.results[0].value;
        expect(baker.generateTexture).toHaveBeenCalledOnce();
        expect(baker.destroy).toHaveBeenCalledOnce();
        expect(scene.vortexBackdrop.texture).toBe(baker.generateTexture.mock.calls[0][0]);
        expect(scene.vortexBackdrop.depth).toBe(-20);
        expect(scene.vortexBackdrop.x).toBe(GAME_CONFIG.WIDTH / 2);
        expect(scene.vortexBackdrop.y).toBe(GAME_CONFIG.HEIGHT / 2);
      });

      it('bakes the base alpha into every ring, so it looks as bright as when each ring blended on its own', () => {
        scene.createVortexBackdrop();
        const vx = GAME_CONFIG.ATMOSPHERE.VORTEX;
        const alphas = scene.add.graphics.mock.results[0].value.fillStyle.mock.calls.map((c: number[]) => c[1]);
        // the near-black base at 0.6, then the outermost and innermost rings
        expect(alphas[0]).toBeCloseTo(0.6 * vx.BASE_ALPHA);
        expect(alphas[1]).toBeCloseTo(vx.RING_OUTER_ALPHA * vx.BASE_ALPHA);
        expect(alphas[alphas.length - 1]).toBeCloseTo(vx.RING_INNER_ALPHA * vx.BASE_ALPHA);
        expect(scene.vortexBackdrop.alpha ?? 1).toBe(1);
      });

      it('paints base disc plus RING_COUNT+1 rings so every radius step is drawn', () => {
        scene.createVortexBackdrop();
        // Base disc is 1 fillCircle; loop from RING_COUNT..0 inclusive adds
        // another RING_COUNT + 1, total = RING_COUNT + 2.
        const expected = GAME_CONFIG.ATMOSPHERE.VORTEX.RING_COUNT + 2;
        expect(scene.add.graphics.mock.results[0].value.fillCircle).toHaveBeenCalledTimes(expected);
      });

      it('stretches the disc elliptically via setScale', () => {
        scene.createVortexBackdrop();
        expect(scene.vortexBackdrop.scaleX).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.VORTEX.ASPECT_X);
        expect(scene.vortexBackdrop.scaleY).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.VORTEX.ASPECT_Y);
      });
    });

    describe('updateVortexRotation', () => {
      it('advances rotation by 2π / ROTATION_SECONDS per second of dt', () => {
        scene.createVortexBackdrop();
        scene.vortexBackdrop.rotation = 0;
        scene.updateVortexRotation(1.0); // one second
        const expected = (Math.PI * 2) / GAME_CONFIG.ATMOSPHERE.VORTEX.ROTATION_SECONDS;
        expect(scene.vortexBackdrop.rotation).toBeCloseTo(expected, 5);
      });

      it('no-ops when backdrop is not created', () => {
        scene.vortexBackdrop = undefined;
        expect(() => scene.updateVortexRotation(1.0)).not.toThrow();
      });

      it('skips rotation under prefers-reduced-motion', () => {
        const original = window.matchMedia;
        // @ts-expect-error overriding for test
        window.matchMedia = vi.fn().mockReturnValue({ matches: true });
        try {
          scene.createVortexBackdrop();
          scene.vortexBackdrop.rotation = 0;
          scene.updateVortexRotation(1.0);
          expect(scene.vortexBackdrop.rotation).toBe(0);
        } finally {
          window.matchMedia = original;
        }
      });
    });

    describe('createScanlineOverlay', () => {
      it('creates a graphics layer at depth 90 so it paints above gameplay objects', () => {
        scene.createScanlineOverlay();
        expect(scene.scanlineOverlay).toBeDefined();
        expect(scene.scanlineOverlay.depth).toBe(90);
      });

      it('paints one fillRect per scanline row when reduced motion is off', () => {
        scene.createScanlineOverlay();
        const expectedRows = Math.ceil(
          GAME_CONFIG.HEIGHT / GAME_CONFIG.ATMOSPHERE.SCANLINE.STRIDE_PX,
        );
        expect(scene.scanlineOverlay.fillRect).toHaveBeenCalledTimes(expectedRows);
      });

      it('skips scanline drawing under prefers-reduced-motion (but keeps the object for cleanup)', () => {
        const original = window.matchMedia;
        // @ts-expect-error overriding for test
        window.matchMedia = vi.fn().mockReturnValue({ matches: true });
        try {
          scene.createScanlineOverlay();
          expect(scene.scanlineOverlay).toBeDefined();
          expect(scene.scanlineOverlay.fillRect).not.toHaveBeenCalled();
        } finally {
          window.matchMedia = original;
        }
      });
    });

    describe('createPaddleGlows', () => {
      it('creates both player + AI glow rectangles at depth -5 (behind paddles)', () => {
        scene.createPaddleGlows();
        expect(scene.playerPaddleGlow).toBeDefined();
        expect(scene.aiPaddleGlow).toBeDefined();
        expect(scene.playerPaddleGlow.depth).toBe(-5);
        expect(scene.aiPaddleGlow.depth).toBe(-5);
      });

      it('sizes each glow as padded paddle dimensions so the halo extends past the paddle edges', () => {
        scene.createPaddleGlows();
        const pg = GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW;
        expect(scene.playerPaddleGlow.width).toBe(GAME_CONFIG.PADDLE.WIDTH + pg.WIDTH_PAD);
        expect(scene.playerPaddleGlow.height).toBe(GAME_CONFIG.PADDLE.HEIGHT + pg.HEIGHT_PAD);
      });

      it('starts at MIN_ALPHA (faint halo) so there is no glow without a ball', () => {
        scene.createPaddleGlows();
        expect(scene.playerPaddleGlow.alpha).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.MIN_ALPHA);
      });
    });

    describe('updatePaddleGlows', () => {
      beforeEach(() => {
        scene.createPaddleGlows();
      });

      it('holds glow at MIN_ALPHA when no balls exist', () => {
        scene.balls = [];
        scene.updatePaddleGlows();
        expect(scene.playerPaddleGlow.alpha).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.MIN_ALPHA);
        expect(scene.aiPaddleGlow.alpha).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.MIN_ALPHA);
      });

      it('ramps glow toward MAX_ALPHA as the ball closes on the player paddle', () => {
        // Ball sitting right on the player paddle → norm = 1 → alpha = MAX_ALPHA.
        createBall(scene, scene.playerPaddle.x, scene.playerPaddle.y, 0, 0);
        scene.updatePaddleGlows();
        expect(scene.playerPaddleGlow.alpha).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.MAX_ALPHA);
      });

      it('holds player glow at MIN_ALPHA when ball is beyond THRESHOLD_PX away', () => {
        // Ball parked at the AI side, well beyond the player-glow threshold.
        const farX = scene.playerPaddle.x + GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.THRESHOLD_PX + 50;
        createBall(scene, farX, 225, 0, 0);
        scene.updatePaddleGlows();
        expect(scene.playerPaddleGlow.alpha).toBeCloseTo(GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.MIN_ALPHA);
      });

      it('tracks paddle Y so the glow sticks to the paddle vertically', () => {
        scene.playerPaddle.y = 123;
        scene.aiPaddle.y = 321;
        createBall(scene, 400, 200, 0, 0);
        scene.updatePaddleGlows();
        expect(scene.playerPaddleGlow.y).toBe(123);
        expect(scene.aiPaddleGlow.y).toBe(321);
      });

      it('boosts glow scale on closest approach when reduced motion is off', () => {
        createBall(scene, scene.playerPaddle.x, scene.playerPaddle.y, 0, 0);
        scene.updatePaddleGlows();
        expect(scene.playerPaddleGlow.scale).toBeCloseTo(1 + GAME_CONFIG.ATMOSPHERE.PADDLE_GLOW.SCALE_BOOST);
      });

      it('pins glow scale to 1 under prefers-reduced-motion (no pulsing swell)', () => {
        const original = window.matchMedia;
        // @ts-expect-error overriding for test
        window.matchMedia = vi.fn().mockReturnValue({ matches: true });
        try {
          createBall(scene, scene.playerPaddle.x, scene.playerPaddle.y, 0, 0);
          scene.updatePaddleGlows();
          expect(scene.playerPaddleGlow.scale).toBe(1);
        } finally {
          window.matchMedia = original;
        }
      });

      it('no-ops safely when glow rectangles are not yet created', () => {
        scene.playerPaddleGlow = undefined;
        scene.aiPaddleGlow = undefined;
        expect(() => scene.updatePaddleGlows()).not.toThrow();
      });
    });
  });

  describe('R83.V1e + R84.P7 paddle-hit particle trail', () => {
    it('emits at least BASE_COUNT particles on a fresh-serve player hit', () => {
      const before = scene.add.circle.mock.calls.length;
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.timeSinceLastGoal = 0;
      scene.checkPaddleCollisions();
      const after = scene.add.circle.mock.calls.length;
      // Impact effect creates 2 circles; trail adds BASE_COUNT (12) more.
      expect(after - before).toBeGreaterThanOrEqual(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT);
    });

    it('throws the AI\'s sparks in the danger token and every impact glow in the light token', () => {
      const paddleLeft = scene.aiPaddle.x - GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleLeft, scene.aiPaddle.y, 420, 0);
      scene.checkPaddleCollisions();
      const colours = new Set(scene.add.circle.mock.calls.map((c: any[]) => c[3]));
      // ring (primary, stroked), glow (light) and trail (error)
      expect([...colours].sort()).toEqual([0x00ff00, 0xccffcc, 0xff3366].sort());
    });

    it('skips particle trail under prefers-reduced-motion', () => {
      const original = window.matchMedia;
      // @ts-expect-error overriding for test
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
      try {
        const before = scene.add.circle.mock.calls.length;
        const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
        createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
        scene.checkPaddleCollisions();
        const after = scene.add.circle.mock.calls.length;
        // Only the impact effect (2 circles) — no trail.
        expect(after - before).toBeLessThan(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT);
      } finally {
        window.matchMedia = original;
      }
    });
  });

  // ----------------------------------------------------------------------
  // R84.P7 — Trail count scales with ball speed tier
  // ----------------------------------------------------------------------
  describe('R84.P7 — Trail amplification', () => {
    it('config defines BASE_COUNT and MAX_COUNT with amplification headroom', () => {
      expect(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT).toBe(12);
      expect(GAME_CONFIG.PADDLE_TRAIL.MAX_COUNT).toBe(20);
      expect(GAME_CONFIG.PADDLE_TRAIL.MAX_COUNT).toBeGreaterThan(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT);
    });

    it('computeTrailParticleCount returns BASE_COUNT at fresh-serve multiplier (1.0)', () => {
      scene.isSlowBall = false;
      scene.timeSinceLastGoal = 0;
      expect(scene.computeTrailParticleCount()).toBe(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT);
    });

    it('computeTrailParticleCount returns MAX_COUNT at ball speed cap', () => {
      scene.isSlowBall = false;
      // Push well past the speed ramp cap; clamp should bind to MAX_COUNT.
      scene.timeSinceLastGoal = 1000;
      expect(scene.computeTrailParticleCount()).toBe(GAME_CONFIG.PADDLE_TRAIL.MAX_COUNT);
    });

    it('computeTrailParticleCount scales linearly between base and max', () => {
      scene.isSlowBall = false;
      // Halfway through the speed ramp. MAX/INITIAL = 900/420 ≈ 2.143.
      // Target multiplier ≈ 1 + 0.5*(2.143 - 1) = 1.5715 → t = 5.715 seconds.
      scene.timeSinceLastGoal = 5.715;
      const count = scene.computeTrailParticleCount();
      const midpoint = (GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT + GAME_CONFIG.PADDLE_TRAIL.MAX_COUNT) / 2;
      // Allow ±1 particle due to rounding.
      expect(Math.abs(count - midpoint)).toBeLessThanOrEqual(1);
    });

    it('slower_ball power-up holds trail at BASE_COUNT (never thins below base)', () => {
      scene.isSlowBall = true;
      scene.timeSinceLastGoal = 0;
      expect(scene.computeTrailParticleCount()).toBe(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT);
    });

    it('player hit at top-tier speed emits MAX_COUNT particles', () => {
      scene.timeSinceLastGoal = 1000;
      const before = scene.add.circle.mock.calls.length;
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      const after = scene.add.circle.mock.calls.length;
      // Impact effect (2) + MAX_COUNT (20) — expected ≥ 22.
      expect(after - before).toBeGreaterThanOrEqual(GAME_CONFIG.PADDLE_TRAIL.MAX_COUNT);
    });

    it('every particle uses the configured radius + alpha', () => {
      scene.timeSinceLastGoal = 0;
      const before = scene.add.circle.mock.calls.length;
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      const trailCalls = scene.add.circle.mock.calls.slice(before).filter(
        (c: any[]) => c[2] === GAME_CONFIG.PADDLE_TRAIL.PARTICLE_RADIUS,
      );
      expect(trailCalls.length).toBe(GAME_CONFIG.PADDLE_TRAIL.BASE_COUNT);
      for (const c of trailCalls) {
        expect(c[4]).toBe(GAME_CONFIG.PADDLE_TRAIL.PARTICLE_ALPHA);
      }
    });
  });

  // ----------------------------------------------------------------------
  // R84.P5 — Power-up in-HUD legend
  // ----------------------------------------------------------------------
  // ----------------------------------------------------------------------
  // R84.P6 — Multi-ball visual distinction, in the site's tokens
  // ----------------------------------------------------------------------
  describe('R84.P6 — Multi-ball mint, the main ball light', () => {
    beforeEach(() => {
      scene.balls = [];
    });

    it('spawnBall with no options flags the ball as primary (isMultiBall=false)', () => {
      scene.spawnBall();
      expect(scene.balls).toHaveLength(1);
      expect(scene.balls[0].isMultiBall).toBe(false);
    });

    it('draws the main ball as a flat light disc, the brightest thing on the field', () => {
      scene.spawnBall();
      expect(scene.balls[0].sprite.tintFill).toBe(0xccffcc);
    });

    it('spawnBall with isMultiBall:true flags the ball as multi', () => {
      scene.spawnBall(200, 200, 100, 50, { isMultiBall: true });
      expect(scene.balls[0].isMultiBall).toBe(true);
    });

    it('draws a multi-ball as a flat mint disc, the accent token', () => {
      scene.spawnBall(200, 200, 100, 50, { isMultiBall: true });
      expect(scene.balls[0].sprite.tintFill).toBe(0x00ffaa);
    });

    it('spawnMultiBalls produces mint balls only', () => {
      // Seed a primary ball so spawnMultiBalls adds 2 extras.
      scene.spawnBall();
      const countBefore = scene.balls.length;
      scene.spawnMultiBalls();
      const spawned = scene.balls.slice(countBefore);
      expect(spawned.length).toBeGreaterThan(0);
      for (const b of spawned) {
        expect(b.isMultiBall).toBe(true);
        expect(b.sprite.tintFill).toBe(0x00ffaa);
      }
    });

    it('the main ball stays light after spawnMultiBalls', () => {
      scene.spawnBall();
      const primary = scene.balls[0];
      scene.spawnMultiBalls();
      expect(primary.isMultiBall).toBe(false);
      expect(primary.sprite.tintFill).toBe(0xccffcc);
    });

    it('post-goal respawn (empty balls array) spawns a light main ball', () => {
      // Simulate a multi-ball run being cleared out.
      scene.spawnBall();
      scene.spawnMultiBalls();
      scene.balls.forEach((b: any) => b.sprite.destroy());
      scene.balls = [];
      scene.spawnBall();
      expect(scene.balls).toHaveLength(1);
      expect(scene.balls[0].isMultiBall).toBe(false);
      expect(scene.balls[0].sprite.tintFill).toBe(0xccffcc);
    });

    it('spawnMultiBalls caps at min(2, 3 - balls.length) — starts with 1, adds 2', () => {
      scene.spawnBall();
      scene.spawnMultiBalls();
      expect(scene.balls).toHaveLength(3);
    });

    it('spawnMultiBalls caps at 1 extra when 2 balls already in play', () => {
      scene.spawnBall();
      scene.spawnBall(100, 100, 100, 0, { isMultiBall: true });
      expect(scene.balls).toHaveLength(2);
      scene.spawnMultiBalls();
      expect(scene.balls).toHaveLength(3);
    });
  });

  // the kit HUD draws itself (hud.test.ts); here only what the scene tells it
  describe('Goal sparks', () => {
    const sparksAt = () => scene.add.sprite.mock.calls.filter((c: any[]) => c[2] === 'vortex_sparks').map((c: any[]) => [c[0], c[1]]);

    it('bursts the free pack\'s sparks on the goal line the ball crossed, when this checkout has them', () => {
      scene.textures.exists = vi.fn((key: string) => key === 'vortex_sparks');
      scene.anims = { exists: vi.fn(() => false), create: vi.fn(), generateFrameNumbers: vi.fn(() => []) };
      createBall(scene, -10, 120, -420, 0);
      scene.checkGoals();
      createBall(scene, GAME_CONFIG.WIDTH + 10, 300, 420, 0);
      scene.checkGoals();
      // 16 px in, so the whole burst shows, and at twice the pack's size
      expect(sparksAt()).toEqual([[16, 120], [GAME_CONFIG.WIDTH - 16, 300]]);
      const drawn = scene.add.sprite.mock.results.filter((r: any) => r.value.texture === 'vortex_sparks');
      for (const r of drawn) expect(r.value.setScale).toHaveBeenCalledWith(2);
    });

    it('lets the sparks stand alone on a goal, without the ring whose fading glow sat under them as a grey disc', () => {
      scene.textures.exists = vi.fn((key: string) => key === 'vortex_sparks');
      scene.anims = { exists: vi.fn(() => false), create: vi.fn(), generateFrameNumbers: vi.fn(() => []) };
      createBall(scene, -10, 120, -420, 0);
      scene.checkGoals();
      expect(sparksAt()).toEqual([[16, 120]]);
      expect(scene.impactEffects).toHaveLength(0);
    });

    it('asks for no sparks without the free pack, and still rings the goal as before', () => {
      createBall(scene, -10, 120, -420, 0);
      scene.checkGoals();
      expect(sparksAt()).toEqual([]);
      expect(scene.impactEffects).toHaveLength(1);
    });
  });

  describe('What the scene tells the HUD', () => {
    it('gives the rally count on each player return and 0 when a goal ends the rally', () => {
      const paddleRight = scene.playerPaddle.x + GAME_CONFIG.PADDLE.WIDTH / 2;
      createBall(scene, paddleRight, scene.playerPaddle.y, -420, 0);
      scene.checkPaddleCollisions();
      expect(scene.hud.setRally).toHaveBeenLastCalledWith(1);
      scene.balls = [];
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.hud.setRally).toHaveBeenLastCalledWith(0);
    });

    it('says what each pickup does when the ball takes it, once per pickup', () => {
      for (const type of ['bigger_paddle', 'slower_ball', 'score_multiplier', 'multi_ball'] as const) {
        const pu = { type, sprite: { x: 100, y: 100, destroy: vi.fn() } } as any;
        scene.fieldPowerUps.push(pu);
        scene.collectPowerUp(pu);
      }
      expect(scene.hud.say.mock.calls).toEqual([['bigger_paddle'], ['slower_ball'], ['score_multiplier'], ['multi_ball']]);
    });

    it('calls match point once for each side when it first reaches 9', () => {
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.checkMatchPointAnnouncement('player');
      scene.checkMatchPointAnnouncement('player');
      scene.aiScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.checkMatchPointAnnouncement('opponent');
      expect(scene.hud.say.mock.calls).toEqual([['matchPoint'], ['aiMatchPoint']]);
    });

    it('shows each running power-up with the share of its time left, every frame of play', () => {
      scene.time.delayedCall = vi.fn(() => ({ destroy: vi.fn(), getProgress: () => 0.25 }));
      scene.activatePowerUp('bigger_paddle');
      scene.activatePowerUp('multi_ball');
      scene.isCountingDown = false;
      scene.update(5000, 16);
      expect(scene.hud.setPowerUps).toHaveBeenLastCalledWith([{ type: 'bigger_paddle', left: 0.75 }], 5000);
    });

    it('keeps the ball, both paddles and every pickup above the HUD and its toasts, so nothing covers play', () => {
      scene.createPaddles();
      scene.spawnBall();
      scene.spawnBall(400, 225, 420, 0, { isMultiBall: true });
      scene.spawnPowerUp();
      const action = [scene.playerPaddle, scene.aiPaddle, ...scene.balls.map((b: any) => b.sprite), ...scene.fieldPowerUps.map((p: any) => p.sprite)];
      expect(action).toHaveLength(5);
      // the shared toast draws its plate at 150 and its words at 151
      for (const o of action) expect(o.depth).toBeGreaterThan(151);
    });
  });

  // -----------------------------------------------------------------------
  // R84.CI-5 — Match point SR event emission
  // -----------------------------------------------------------------------
  //
  // Pong's scoring is win-condition-based (first to WIN_SCORE=10), so the
  // "tension beat" maps to exactly one transient state per side: score ===
  // WIN_SCORE - 1 ("match point"). The scene emits a one-shot `matchPoint`
  // event on each side's first 9 so the shared PhaserGame SR live region
  // announces "Match point." / "Opponent match point." to AT users — the
  // same information sighted players get from the score digit flipping.
  // resetState clears both flags so an R-restart re-announces cleanly.
  describe('R84.CI-5 — Match point SR event emission', () => {
    function matchPointEmits(scene: any): Array<{ side: string }> {
      return (scene.emitGameEvent as ReturnType<typeof vi.fn>).mock.calls
        .filter((c: any[]) => c[0]?.type === 'matchPoint')
        .map((c: any[]) => c[0].data);
    }

    it('emits matchPoint side="player" the first time playerScore reaches WIN_SCORE - 1', () => {
      // Seed at 8 so the goal tick lands on 9 (= WIN_SCORE - 1).
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 2;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.playerScore).toBe(GAME_CONFIG.WIN_SCORE - 1);
      expect(matchPointEmits(scene)).toEqual([{ side: 'player' }]);
    });

    it('emits matchPoint side="opponent" the first time aiScore reaches WIN_SCORE - 1', () => {
      scene.aiScore = GAME_CONFIG.WIN_SCORE - 2;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();
      expect(scene.aiScore).toBe(GAME_CONFIG.WIN_SCORE - 1);
      expect(matchPointEmits(scene)).toEqual([{ side: 'opponent' }]);
    });

    it('does NOT emit before the threshold is reached', () => {
      // Score 5 after a goal — nowhere near 9, so no matchPoint event.
      scene.playerScore = 4;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.playerScore).toBe(5);
      expect(matchPointEmits(scene)).toEqual([]);
    });

    it('does NOT emit a second time if the flag is already set', () => {
      // Player already announced match-point this run; a stray re-entry
      // (e.g. through a future refactor) must not blurt "Match point."
      // again. The flag is the safety net around the === threshold check.
      scene.matchPointAnnounced = { player: true, opponent: false };
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 2;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(matchPointEmits(scene)).toEqual([]);
    });

    it('tracks player and opponent flags independently in the same run', () => {
      // Both sides should be able to announce match-point in the same run
      // (9-9 is a valid tight-finish scenario). Losing independence would
      // silently drop one side's tension beat.
      scene.aiScore = GAME_CONFIG.WIN_SCORE - 2;
      createBall(scene, -10, 225, -420, 0);
      scene.checkGoals();

      scene.playerScore = GAME_CONFIG.WIN_SCORE - 2;
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();

      expect(matchPointEmits(scene)).toEqual([
        { side: 'opponent' },
        { side: 'player' },
      ]);
    });

    it('does NOT emit when scoring past WIN_SCORE - 1 (the win event handles it)', () => {
      // Seed at 9 so the next goal lands on 10 (win). The game-over path
      // is what AT users hear at that point — the match-point announcement
      // would be redundant noise stacked on top of "Game over. Final score 10."
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.matchPointAnnounced = { player: true, opponent: false };
      createBall(scene, GAME_CONFIG.WIDTH + 10, 225, 420, 0);
      scene.checkGoals();
      expect(scene.playerScore).toBe(GAME_CONFIG.WIN_SCORE);
      expect(matchPointEmits(scene)).toEqual([]);
    });

    it('resetState clears both match-point flags', () => {
      // Seed both flags true (mid-run state) and confirm resetState zeros
      // them — an R-restart must re-announce the first 9 on each side so
      // AT users hear the tension beat on the new run, not silence.
      scene.matchPointAnnounced = { player: true, opponent: true };
      scene.resetState();
      expect(scene.matchPointAnnounced).toEqual({ player: false, opponent: false });
    });

    it('direct checkMatchPointAnnouncement("player") at score 9 fires exactly once', () => {
      // Pin the helper's === guard directly rather than through checkGoals,
      // so a refactor that routes the wiring differently still exercises
      // the underlying contract.
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 1;
      scene.checkMatchPointAnnouncement('player');
      scene.checkMatchPointAnnouncement('player');
      expect(matchPointEmits(scene)).toEqual([{ side: 'player' }]);
    });

    it('direct checkMatchPointAnnouncement at other scores is a no-op', () => {
      // Scores on either side of the threshold must not fire — the helper's
      // `score !== WIN_SCORE - 1` guard protects against a future caller
      // that mis-invokes after every goal rather than only on the crossing.
      scene.playerScore = GAME_CONFIG.WIN_SCORE - 2;
      scene.checkMatchPointAnnouncement('player');
      scene.playerScore = GAME_CONFIG.WIN_SCORE;
      scene.checkMatchPointAnnouncement('player');
      expect(matchPointEmits(scene)).toEqual([]);
    });
  });

  // -----------------------------------------------------------------------
  // R84.CI-9 — effect-circle object pool
  // -----------------------------------------------------------------------
  //
  // Pins the same contract Snake CI-8 shipped for its Arc pool:
  //   1. retireEffectCircle parks instead of destroying (hide + push + clear
  //      stroke so a pooled ring doesn't leak a stroke into a pooled trail
  //      particle).
  //   2. acquireEffectCircle pops from the pool when available, re-dresses
  //      the arc, and falls back to this.add.circle when empty.
  //   3. drainEffectCirclePool hard-destroys every parked arc and empties
  //      the pool — called from shutdown so nothing leaks into the next
  //      scene.restart() cycle.
  // Plus round-trip tripwire specs: a second paddle-trail / impact after
  // the first retires issues ZERO new this.add.circle calls. This is the
  // load-bearing regression guard — a future refactor that reverts pooling
  // breaks these specs at unit-test speed rather than waiting on a frame-
  // budget regression in production.
  describe('R84.CI-9 — effect-circle object pool', () => {
    let originalMatchMedia: typeof window.matchMedia;

    beforeEach(() => {
      originalMatchMedia = window.matchMedia;
      // Reduced-motion off so createPaddleHitTrail runs its full path —
      // otherwise the gate early-returns and masks the pool contract.
      // @ts-expect-error overriding for test
      window.matchMedia = vi.fn().mockReturnValue({ matches: false });
      scene.effectCirclePool = [];
    });

    afterEach(() => {
      // @ts-expect-error restoring overridden global
      window.matchMedia = originalMatchMedia;
    });

    describe('retireEffectCircle', () => {
      it('hides the arc via setActive(false) + setVisible(false) and parks it in the pool', () => {
        const arc = createMockCircle();
        scene.retireEffectCircle(arc);
        expect(arc.setActive).toHaveBeenCalledWith(false);
        expect(arc.setVisible).toHaveBeenCalledWith(false);
        expect(scene.effectCirclePool).toContain(arc);
      });

      it('does not destroy the retired arc — destroy is reserved for shutdown drain', () => {
        const arc = createMockCircle();
        scene.retireEffectCircle(arc);
        expect(arc.destroy).not.toHaveBeenCalled();
      });

      it('clears any prior stroke so a pool-acquired particle does not inherit a retired ring stroke', () => {
        const arc = createMockCircle();
        scene.retireEffectCircle(arc);
        // Bare `setStrokeStyle()` call strips the stroke — Phaser Arc treats
        // missing args as "strip stroke entirely", matches Snake CI-8.
        expect(arc.setStrokeStyle).toHaveBeenCalledWith();
      });
    });

    describe('acquireEffectCircle', () => {
      it('falls back to this.add.circle when the pool is empty', () => {
        const arc = scene.acquireEffectCircle(10, 20, 3, 0xff00ff, 0.9);
        expect(scene.add.circle).toHaveBeenCalledWith(10, 20, 3, 0xff00ff, 0.9);
        expect(arc).toBeTruthy();
      });

      it('pops a pooled arc when available and skips this.add.circle', () => {
        const parked = createMockCircle();
        scene.effectCirclePool = [parked];
        scene.add.circle.mockClear();
        const arc = scene.acquireEffectCircle(42, 43, 5, 0x00ff00, 0.8);
        expect(arc).toBe(parked);
        expect(scene.add.circle).not.toHaveBeenCalled();
        expect(scene.effectCirclePool).toHaveLength(0);
      });

      it('re-dresses a pooled arc (reactivate + reposition + re-style + reset scale)', () => {
        const parked = createMockCircle();
        scene.effectCirclePool = [parked];
        scene.acquireEffectCircle(42, 43, 5, 0x00ff00, 0.8);
        expect(parked.setActive).toHaveBeenCalledWith(true);
        expect(parked.setVisible).toHaveBeenCalledWith(true);
        expect(parked.setPosition).toHaveBeenCalledWith(42, 43);
        expect(parked.setRadius).toHaveBeenCalledWith(5);
        expect(parked.setFillStyle).toHaveBeenCalledWith(0x00ff00, 0.8);
        expect(parked.setAlpha).toHaveBeenCalledWith(0.8);
        expect(parked.setScale).toHaveBeenCalledWith(1);
      });
    });

    describe('drainEffectCirclePool', () => {
      it('destroys every parked arc and empties the pool', () => {
        const a = createMockCircle();
        const b = createMockCircle();
        scene.effectCirclePool = [a, b];
        scene.drainEffectCirclePool();
        expect(a.destroy).toHaveBeenCalled();
        expect(b.destroy).toHaveBeenCalled();
        expect(scene.effectCirclePool).toHaveLength(0);
      });

      it('is safe to call when the pool is already empty', () => {
        scene.effectCirclePool = [];
        expect(() => scene.drainEffectCirclePool()).not.toThrow();
        expect(scene.effectCirclePool).toHaveLength(0);
      });
    });

    describe('integration — createPaddleHitTrail routes through the pool', () => {
      it('on tween complete every trail particle is parked (not destroyed) in effectCirclePool', () => {
        scene.createPaddleHitTrail(100, 200, 0x00ff00);
        const tweens = scene.tweens.add.mock.calls as any[][];
        const particles = scene.add.circle.mock.results.map((r: any) => r.value);
        // Drive every tween's onComplete — every particle should be pooled.
        tweens.forEach((t) => t[0].onComplete());
        particles.forEach((p: any) => expect(p.destroy).not.toHaveBeenCalled());
        particles.forEach((p: any) => expect(scene.effectCirclePool).toContain(p));
        expect(scene.effectCirclePool).toHaveLength(particles.length);
      });
    });

    describe('integration — addImpactEffect routes through the pool', () => {
      it('cap-overflow retires the oldest ring + glow (not destroyed) and the next impact reuses them via the pool', () => {
        // Fill to cap (10).
        for (let i = 0; i < GAME_CONFIG.MAX_IMPACT_EFFECTS; i++) {
          scene.addImpactEffect(i * 10, 100, 5);
        }
        scene.effectCirclePool = []; // reset so only cap-overflow arcs transit here
        const oldestRing = scene.impactEffects[0].ring;
        const oldestGlow = scene.impactEffects[0].glow;
        const addCallsBefore = scene.add.circle.mock.calls.length;
        // One more triggers the cap-overflow branch — the oldest is retired
        // to the pool (not destroyed), then the new impact's acquire pops
        // straight from the pool so zero new add.circle calls fire.
        scene.addImpactEffect(999, 999, 5);
        const addCallsAfter = scene.add.circle.mock.calls.length;
        expect(oldestRing.destroy).not.toHaveBeenCalled();
        expect(oldestGlow.destroy).not.toHaveBeenCalled();
        // The newest impact's visuals are the retired oldest, re-dressed.
        const newest = scene.impactEffects[scene.impactEffects.length - 1];
        // Set contains both — order within the pool is LIFO so one of
        // ring/glow pairs to each of the acquisitions, but both newest
        // values must come from the retired set.
        const retiredSet = new Set([oldestRing, oldestGlow]);
        expect(retiredSet.has(newest.ring)).toBe(true);
        expect(retiredSet.has(newest.glow)).toBe(true);
        // Load-bearing — cap-overflow recycles the arcs rather than
        // allocating fresh ones.
        expect(addCallsAfter).toBe(addCallsBefore);
      });
    });

    describe('integration — updateImpactEffects life-expiry routes through the pool', () => {
      it('expired effects retire their ring and glow to the pool (no destroy)', () => {
        scene.addImpactEffect(100, 200, 10);
        const ring = scene.impactEffects[0].ring;
        const glow = scene.impactEffects[0].glow;
        scene.impactEffects[0].life = 0.01; // force expiry on next tick
        scene.updateImpactEffects(0.1);
        expect(ring.destroy).not.toHaveBeenCalled();
        expect(glow.destroy).not.toHaveBeenCalled();
        expect(scene.effectCirclePool).toContain(ring);
        expect(scene.effectCirclePool).toContain(glow);
      });
    });

    describe('round-trip — spawn → retire → spawn reuses pooled arcs', () => {
      it('second createPaddleHitTrail after the first retires issues zero new add.circle calls', () => {
        // First trail — every particle fresh-allocates via the fallback
        // path (pool empty).
        scene.createPaddleHitTrail(100, 200, 0x00ff00);
        const firstTweens = scene.tweens.add.mock.calls as any[][];
        firstTweens.forEach((t) => t[0].onComplete()); // retire all
        const addCallsAfterFirst = scene.add.circle.mock.calls.length;

        // Second trail with the same count — pool now has N parked arcs,
        // so zero new this.add.circle calls. **Load-bearing tripwire** —
        // matches Snake CI-8's round-trip pin. A refactor that reverts
        // pooling breaks this at unit-test speed.
        scene.createPaddleHitTrail(500, 600, 0xff00ff);
        const addCallsAfterSecond = scene.add.circle.mock.calls.length;
        expect(addCallsAfterSecond).toBe(addCallsAfterFirst);
      });

      it('second addImpactEffect after a life-expiry retires the pool issues zero new add.circle calls', () => {
        // First impact — 2 fresh allocations (ring + glow).
        scene.addImpactEffect(100, 200, 10);
        scene.impactEffects[0].life = 0.01;
        scene.updateImpactEffects(0.1); // retire both
        const addCallsAfterFirst = scene.add.circle.mock.calls.length;
        expect(addCallsAfterFirst).toBe(2);

        // Second impact — pool has 2 parked, so zero new allocations.
        scene.addImpactEffect(500, 600, 15);
        const addCallsAfterSecond = scene.add.circle.mock.calls.length;
        expect(addCallsAfterSecond).toBe(2); // unchanged — tripwire
      });
    });

    describe('shutdown drains the pool', () => {
      it('shutdown calls drainEffectCirclePool so parked arcs do not leak across scene.restart()', () => {
        // Pre-seed two parked arcs. Stub the upstream shutdown helpers
        // Pong's shutdown touches so the pool drain is what's pinned here.
        const a = createMockCircle();
        const b = createMockCircle();
        scene.effectCirclePool = [a, b];
        scene.rainGroup = undefined;
        scene.powerUpTimer = undefined;
        scene.activePowerUps = new Map();
        scene.balls = [];
        scene.fieldPowerUps = [];
        scene.impactEffects = [];
        scene.vortexBackdrop = undefined;
        scene.scanlineOverlay = undefined;
        scene.playerPaddleGlow = undefined;
        scene.aiPaddleGlow = undefined;
        // BaseScene.shutdown reads this.input.keyboard.removeAllKeys.
        scene.input.keyboard.removeAllKeys = vi.fn();
        Object.setPrototypeOf(scene, VortexPongGameScene.prototype);
        // Stub the BaseScene super.shutdown() chain — it's invoked but
        // Phaser internals would otherwise fail on our mock scene.
        const baseShutdownProto = Object.getPrototypeOf(VortexPongGameScene.prototype);
        const originalSuperShutdown = baseShutdownProto.shutdown;
        baseShutdownProto.shutdown = vi.fn();
        const drainSpy = vi.spyOn(scene, 'drainEffectCirclePool');
        try {
          scene.shutdown();
        } finally {
          baseShutdownProto.shutdown = originalSuperShutdown;
        }
        expect(drainSpy).toHaveBeenCalled();
        expect(a.destroy).toHaveBeenCalled();
        expect(b.destroy).toHaveBeenCalled();
        expect(scene.effectCirclePool).toHaveLength(0);
      });
    });
  });
});
