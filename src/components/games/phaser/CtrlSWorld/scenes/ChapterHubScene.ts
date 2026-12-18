/**
 * CTRL-S World - Chapter Hub Scene
 *
 * Citizen Sleeper-inspired chapter selection grid.
 * Shows chapter tiles with completion state (locked/available/in-progress/complete),
 * puzzle progress bars, staggered entrance animation, and smooth launch transitions.
 */

import Phaser from 'phaser';
import { BaseScene } from '../../../../../lib/phaser/scenes/BaseScene';
import { MATRIX_COLORS, MATRIX_FONTS } from '../../../../../lib/phaser/types';
import { CTRLS_SCENE_KEYS, CTRLS_REGISTRY_KEYS, HUB_CONFIG, MUSIC_TRACKS, STINGER_KEYS, type ChapterStatus } from '../config';
import { getChapterTitle, getChapterPuzzleCount, TOTAL_CHAPTERS } from '../../../../../data/ctrlsChapters';
import { CHAPTER_SIGILS, type ChapterId } from '../asciiArt';
import { slotImage } from '../kit';
import { bar } from '../../../../../lib/phaser/ui/bar';
import { button } from '../../../../../lib/phaser/ui/button';
import { panel } from '../../../../../lib/phaser/ui/panel';
import { MUTED, PANEL_FILL, TOKENS, toNumber } from '../../../../../lib/phaser/ui/tokens';

interface ChapterTile {
  index: number;
  container: Phaser.GameObjects.Container;
  panel: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle;
  glowTween?: Phaser.Tweens.Tween;
}

interface ChapterProgress {
  status: ChapterStatus;
  puzzlesCompleted: number;
  puzzlesTotal: number;
}

/**
 * R83.CTRLS.15 — pure unlock-status derivation. Extracted so the invariant
 * "completing chapter N unlocks chapter N+1" has a direct unit-test surface
 * without mocking a live Phaser scene.
 *
 * The original logic gated the 'available' branch on `i <= currentChapter`.
 * `currentChapter` only advances on chapter *launch* (from the hub), not on
 * completion — so finishing chapter 0 left chapter 1 stuck at 'locked' until
 * the player manually picked it (which they couldn't, because it was locked).
 * Fix: derive `highestUnlocked` from the max completed index too, so the next
 * unplayed chapter is always reachable once its predecessor is `[x]`.
 */
export interface ComputeChapterProgressInput {
  completedChapters: number[];
  completedPuzzles: string[];
  currentChapter: number;
  totalChapters: number;
}

export function computeChapterProgress(input: ComputeChapterProgressInput): ChapterProgress[] {
  const { completedChapters, completedPuzzles, currentChapter, totalChapters } = input;

  const maxCompletedIndex = completedChapters.length > 0
    ? Math.max(...completedChapters)
    : -1;
  const highestUnlocked = Math.max(currentChapter, maxCompletedIndex + 1);

  return Array.from({ length: totalChapters }, (_, i) => {
    const puzzlesTotal = getChapterPuzzleCount(i);
    const chapterPuzzlePrefix = i === 0 ? 'prologue_' : `ch${i}_`;
    const puzzlesCompleted = completedPuzzles.filter(
      (p: string) => p.startsWith(chapterPuzzlePrefix),
    ).length;

    let status: ChapterStatus;
    if (completedChapters.includes(i)) {
      status = 'complete';
    } else if (i === currentChapter) {
      status = 'in-progress';
    } else if (i <= highestUnlocked) {
      status = 'available';
    } else {
      status = 'locked';
    }

    return { status, puzzlesCompleted, puzzlesTotal };
  });
}

// text colour, label and the slot state its status sits in; a locked tile
// is dimmed whole, and says so in the warning colour next to the kit's lock
const STATUS_LOOK: Record<ChapterStatus, { text: string; label: string; slot: 'normal' | 'selected' | 'locked'; glyph: string; dim: number }> = {
  'locked':      { text: MUTED, label: 'LOCKED', slot: 'locked', glyph: '', dim: 0.55 },
  'available':   { text: MUTED, label: 'AVAILABLE', slot: 'normal', glyph: '▸', dim: 1 },
  'in-progress': { text: TOKENS.primary, label: 'IN PROGRESS', slot: 'selected', glyph: '◉', dim: 1 },
  'complete':    { text: TOKENS.accent, label: 'COMPLETE', slot: 'normal', glyph: '✓', dim: 1 },
};

// the tile's panel is brightest on the chosen tile; a locked one never is
// the badge and status slots
const BADGE = 28;

const PANEL_ALPHA = { chosen: 1, rest: 0.7, locked: 0.45 };

// R83.CTRLS.14 — crisp text resolution. See NarrativeScene for full rationale;
// duplicated per-scene so each stays self-contained. Hub tile badges sit at
// 18-22px — the difference between res 1 and res 2 is especially visible on
// these because the tile grid is the highest-density text block in the game.
const TEXT_RESOLUTION = 2;

export class CtrlSChapterHubScene extends BaseScene {
  protected override allowPause = false;
  private rainGroup?: Phaser.GameObjects.Group;
  private tiles: ChapterTile[] = [];
  private selectedIndex = 0;
  private headerText?: Phaser.GameObjects.Text;
  private subtitleText?: Phaser.GameObjects.Text;
  private startBtn?: Phaser.GameObjects.Container;
  private isLaunching = false;
  private connectionLines?: Phaser.GameObjects.Graphics;

  constructor() {
    super(CTRLS_SCENE_KEYS.CHAPTER_HUB);
  }

  create(): void {
    this.createMatrixBackground();
    this.createHubBackground();
    this.rainGroup = this.addMatrixRain(15);
    this.playBackgroundMusic(MUSIC_TRACKS.MENU);
    this.tiles = [];
    this.isLaunching = false;

    const width = Number(this.game.config.width);
    const height = Number(this.game.config.height);
    const centerX = width / 2;

    this.headerText = this.createMatrixText(centerX, HUB_CONFIG.HEADER_Y, 'MISSION SELECT', 18);
    this.headerText.setAlpha(0);

    this.subtitleText = this.createMatrixText(centerX, HUB_CONFIG.SUBTITLE_Y, 'Choose your chapter', 9, MATRIX_COLORS.DIM_GREEN_HEX);
    this.subtitleText.setAlpha(0);

    this.connectionLines = this.add.graphics();
    this.connectionLines.setDepth(0);

    const { COLS, TILE_W, TILE_H, GAP_X, GAP_Y, GRID_TOP_Y } = HUB_CONFIG;
    const gridW = COLS * TILE_W + (COLS - 1) * GAP_X;
    const startX = centerX - gridW / 2 + TILE_W / 2;

    const progress = this.getChapterProgress();

    for (let i = 0; i < TOTAL_CHAPTERS; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = startX + col * (TILE_W + GAP_X);
      const y = GRID_TOP_Y + row * (TILE_H + GAP_Y);

      const tile = this.createChapterTile(x, y, TILE_W, TILE_H, i, progress[i]);
      tile.container.setAlpha(0);
      this.tiles.push(tile);
    }

    this.drawConnectionLines();

    this.startBtn = this.createStartButton(centerX, height - HUB_CONFIG.START_BUTTON_BOTTOM_MARGIN);
    this.startBtn.setAlpha(0);

    this.playEntranceAnimation();
    this.setupHubInput();
    this.setupCommonInputs();
  }

  update(_time: number, delta: number): void {
    if (this.rainGroup) {
      this.updateMatrixRain(this.rainGroup, delta);
    }
    this.exposeTestState({ selectedChapter: this.selectedIndex });
  }

  private getChapterProgress(): ChapterProgress[] {
    const completedChapters: number[] = this.registry.get(CTRLS_REGISTRY_KEYS.COMPLETED_CHAPTERS) ?? [];
    const completedPuzzles: string[] = this.registry.get(CTRLS_REGISTRY_KEYS.COMPLETED_PUZZLES) ?? [];
    const currentChapter: number = this.registry.get(CTRLS_REGISTRY_KEYS.CURRENT_CHAPTER) ?? 0;

    return computeChapterProgress({
      completedChapters,
      completedPuzzles,
      currentChapter,
      totalChapters: TOTAL_CHAPTERS,
    });
  }

  private createChapterTile(
    x: number, y: number, w: number, h: number,
    index: number, progress: ChapterProgress,
  ): ChapterTile {
    const container = this.add.container(x, y);
    container.setDepth(1);
    const look = STATUS_LOOK[progress.status];
    const locked = progress.status === 'locked';

    // the panel is translucent, so a solid backing stops the hub's lines showing through the words
    container.add(this.add.rectangle(0, 0, w - 8, h - 8, toNumber(PANEL_FILL), 0.92));
    // the panel is made where it will sit on the canvas, then moved into the tile
    const frame = panel(this, { name: 'panel.small', x: x - w / 2, y: y - h / 2, w, h });
    frame.object.setPosition(-w / 2, -h / 2).setAlpha(locked ? PANEL_ALPHA.locked : PANEL_ALPHA.rest);
    container.add(frame.object);
    // everything below is placed from the panel's inner rect, relative to the tile
    const left = frame.inner.x - x;
    const top = frame.inner.y - y;
    const inner = frame.inner;

    const badgeText = index === 0 ? 'P' : String(index);
    slotImage(this, { state: 'normal', x: left + BADGE / 2, y: top + 15, size: BADGE, parent: container, name: `badge ${badgeText}` });
    const badge = this.add.text(left + BADGE / 2, top + 15, badgeText, {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '12px',
      color: look.text,
    });
    badge.setOrigin(0.5);
    badge.setResolution(TEXT_RESOLUTION);
    badge.setAlpha(look.dim);

    const title = this.add.text(left + BADGE + 8, top + 3, getChapterTitle(index), {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '9px',
      color: locked ? MUTED : MATRIX_COLORS.PRIMARY_HEX,
      wordWrap: { width: inner.w - (BADGE + 8) - (BADGE + 4) },
      lineSpacing: 3,
    });
    title.setResolution(TEXT_RESOLUTION);
    title.setAlpha(look.dim);

    // the status sits in a slot: the kit's lock when locked, a glyph otherwise
    const statusX = left + inner.w - BADGE / 2;
    slotImage(this, { state: look.slot, x: statusX, y: top + 15, size: BADGE, parent: container, name: `status ${progress.status}` });
    container.add([badge, title]);
    if (look.glyph) {
      const glyph = this.add.text(statusX, top + 15, look.glyph, {
        fontFamily: MATRIX_FONTS.MONO,
        fontSize: '12px',
        color: look.text,
      });
      glyph.setOrigin(0.5);
      glyph.setResolution(TEXT_RESOLUTION);
      container.add(glyph);
    }

    const statusLabel = this.add.text(left + BADGE + 8, top + 36, look.label, {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '7px',
      color: locked ? TOKENS.warning : look.text,
    });
    statusLabel.setResolution(TEXT_RESOLUTION);
    statusLabel.setAlpha(locked ? look.dim : 0.9);
    container.add(statusLabel);

    // R83.CTRLS.28 — chapter ASCII sigil badge on unlocked tiles.
    // Maps chapter index to its ChapterId for the CHAPTER_SIGILS lookup.
    // Locked tiles stay dark — the sigil would reveal the chapter's identity
    // before the player has earned it. Available/in-progress/complete tiles
    // get the small ASCII stamp anchored to the right side of the tile.
    if (!locked) {
      const CHAPTER_ID_MAP: ChapterId[] = [
        'prologue', 'chapter1', 'chapter2', 'chapter3', 'chapter4', 'chapter5',
      ];
      const chapterId = CHAPTER_ID_MAP[index];
      if (chapterId && CHAPTER_SIGILS[chapterId]) {
        const sigilText = this.add.text(
          left + inner.w,
          top + inner.h,
          CHAPTER_SIGILS[chapterId],
          {
            fontFamily: MATRIX_FONTS.MONO,
            fontSize: '3px',
            color: look.text,
            align: 'right',
          },
        );
        sigilText.setOrigin(1, 1);
        sigilText.setResolution(TEXT_RESOLUTION);
        sigilText.setAlpha(0.25);
        container.add(sigilText);
      }
    }

    if (progress.puzzlesTotal > 0) {
      const barX = left + BADGE + 8;
      const barH = 12;
      const barY = top + inner.h - barH - 2;
      const countX = barX + HUB_CONFIG.PROGRESS_BAR_W + 8;
      const countY = barY + barH / 2;
      // a locked chapter has no progress to show, only how much is in it
      const countText = locked ? `${progress.puzzlesTotal} PUZZLES` : `${progress.puzzlesCompleted}/${progress.puzzlesTotal}`;
      if (!locked) {
        bar(this, { kind: 'energy', x: barX, y: barY, h: barH, value: progress.puzzlesCompleted / progress.puzzlesTotal, parent: container });
      }
      const puzzleLabel = this.add.text(locked ? barX : countX, countY, countText, {
        fontFamily: MATRIX_FONTS.PRIMARY,
        fontSize: '7px',
        color: look.text,
      });
      puzzleLabel.setOrigin(0, 0.5);
      puzzleLabel.setResolution(TEXT_RESOLUTION);
      puzzleLabel.setAlpha(locked ? look.dim : 0.8);
      container.add(puzzleLabel);
    }

    const hitArea = new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h);
    container.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);

    container.on('pointerdown', () => {
      if (this.isLaunching) return;
      this.selectedIndex = index;
      this.launchChapter(index);
    });

    container.on('pointerover', () => {
      if (this.isLaunching) return;
      this.selectedIndex = index;
      this.highlightTile(index);
    });

    return { index, container, panel: frame.object };
  }

  private drawConnectionLines(): void {
    if (!this.connectionLines || this.tiles.length < 2) return;
    const gfx = this.connectionLines;
    gfx.clear();
    gfx.lineStyle(1, MATRIX_COLORS.DARK_GREEN, 0.3);

    for (let i = 0; i < this.tiles.length - 1; i++) {
      const from = this.tiles[i].container;
      const to = this.tiles[i + 1].container;
      gfx.beginPath();
      gfx.moveTo(from.x, from.y);
      gfx.lineTo(to.x, to.y);
      gfx.strokePath();
    }
  }

  private createStartButton(x: number, y: number): Phaser.GameObjects.Container {
    // 260 wide, not the map's 220: the kit's accent strip takes the left of the
    // part and the 20 letters of the label would sit on it
    const start = button(this, {
      kind: 'secondary',
      x,
      y,
      w: 260,
      h: HUB_CONFIG.START_BUTTON_HEIGHT,
      label: 'START FROM BEGINNING',
      fontSize: 8,
      onClick: () => {
        if (this.isLaunching) return;
        this.launchChapter(0);
      },
    });
    start.setDepth(2);
    return start;
  }

  private playEntranceAnimation(): void {
    this.tweens.add({
      targets: this.headerText,
      alpha: 1,
      y: HUB_CONFIG.HEADER_Y,
      duration: 500,
      ease: 'Power2',
    });

    this.tweens.add({
      targets: this.subtitleText,
      alpha: 1,
      delay: 200,
      duration: 400,
      ease: 'Power2',
    });

    this.tiles.forEach((tile, i) => {
      tile.container.y += 20;
      this.tweens.add({
        targets: tile.container,
        alpha: 1,
        y: tile.container.y - 20,
        delay: 300 + i * HUB_CONFIG.STAGGER_DELAY,
        duration: HUB_CONFIG.TILE_FADE_DURATION,
        ease: 'Back.easeOut',
        onComplete: () => {
          if (i === this.tiles.length - 1) {
            this.highlightTile(this.selectedIndex);
          }
        },
      });
    });

    if (this.startBtn) {
      this.tweens.add({
        targets: this.startBtn,
        alpha: 1,
        delay: 300 + this.tiles.length * HUB_CONFIG.STAGGER_DELAY + 100,
        duration: 400,
        ease: 'Power2',
      });
    }
  }

  private highlightTile(index: number): void {
    const progress = this.getChapterProgress();

    this.tiles.forEach((tile, i) => {
      if (tile.glowTween) {
        tile.glowTween.destroy();
        tile.glowTween = undefined;
      }

      const locked = progress[i].status === 'locked';

      if (i === index) {
        tile.panel.setAlpha(locked ? PANEL_ALPHA.locked : PANEL_ALPHA.chosen);

        tile.glowTween = this.tweens.add({
          targets: tile.container,
          scaleX: 1.02,
          scaleY: 1.02,
          duration: HUB_CONFIG.SELECT_PULSE_DURATION,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      } else {
        tile.container.setScale(1);
        tile.panel.setAlpha(locked ? PANEL_ALPHA.locked : PANEL_ALPHA.rest);
      }
    });
  }

  private setupHubInput(): void {
    this.waitForKeyboard(() => {
      if (!this.input.keyboard) return;

      const enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      enterKey.on('down', () => {
        if (!this.isLaunching) this.launchChapter(this.selectedIndex);
      });

      const spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      spaceKey.on('down', () => {
        if (!this.isLaunching) this.launchChapter(this.selectedIndex);
      });

      const upKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
      upKey.on('down', () => this.moveSelection(-2));

      const downKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
      downKey.on('down', () => this.moveSelection(2));

      const leftKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
      leftKey.on('down', () => this.moveSelection(-1));

      const rightKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
      rightKey.on('down', () => this.moveSelection(1));
    });
  }

  private moveSelection(delta: number): void {
    if (this.isLaunching) return;
    const next = this.selectedIndex + delta;
    if (next < 0 || next >= TOTAL_CHAPTERS) return;
    this.selectedIndex = next;
    this.highlightTile(this.selectedIndex);
    this.playSound('menu');
  }

  private createHubBackground(): void {
    if (!this.textures.exists('bg-hub-node')) return;

    const width = Number(this.game.config.width);
    const height = Number(this.game.config.height);

    // R83.CTRLS.14 — explicit origin(0.5) + integer-snap. Defaults produce the
    // same visual here (images default to origin 0.5, 400/300 are already
    // integer) but R83.CTRLS.14's remit is to document intent at every image
    // call site so future refactors can't drift the alignment silently.
    const bg = this.add.image(
      Math.round(width / 2),
      Math.round(height / 2),
      'bg-hub-node',
    );
    bg.setOrigin(0.5);
    bg.setDisplaySize(width, height);
    bg.setAlpha(0.08);
    bg.setTint(0x003300);
  }

  private launchChapter(chapterIndex: number): void {
    if (this.isLaunching) return;
    this.isLaunching = true;
    this.playSound(STINGER_KEYS.CHAPTER_START);

    this.registry.set(CTRLS_REGISTRY_KEYS.CURRENT_CHAPTER, chapterIndex);
    this.emitGameEvent({
      type: 'pause',
      data: { action: 'chapterLaunch', chapterIndex },
    });

    const tile = this.tiles[chapterIndex];
    if (!tile) {
      this.scene.start(CTRLS_SCENE_KEYS.NARRATIVE, { chapterIndex });
      return;
    }

    this.tweens.add({
      targets: tile.container,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: HUB_CONFIG.LAUNCH_ZOOM_DURATION,
      ease: 'Back.easeIn',
    });

    this.tiles.forEach((t, i) => {
      if (i !== chapterIndex) {
        this.tweens.add({
          targets: t.container,
          alpha: 0,
          duration: 250,
          ease: 'Power2',
        });
      }
    });

    if (this.startBtn) {
      this.tweens.add({ targets: this.startBtn, alpha: 0, duration: 200 });
    }
    if (this.headerText) {
      this.tweens.add({ targets: this.headerText, alpha: 0, duration: 200 });
    }
    if (this.subtitleText) {
      this.tweens.add({ targets: this.subtitleText, alpha: 0, duration: 200 });
    }

    this.cameras.main.fadeOut(HUB_CONFIG.LAUNCH_ZOOM_DURATION + 100, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start(CTRLS_SCENE_KEYS.NARRATIVE, { chapterIndex });
    });
  }

  shutdown(): void {
    this.tiles.forEach((t) => t.glowTween?.destroy());
    this.rainGroup?.destroy(true);
    this.rainGroup = undefined;
    this.connectionLines?.destroy();
    this.connectionLines = undefined;
    this.tiles = [];
    this.headerText = undefined;
    this.subtitleText = undefined;
    this.startBtn = undefined;
    if (this.input.keyboard) {
      this.input.keyboard.removeAllKeys(true);
    }
    super.shutdown();
  }
}
