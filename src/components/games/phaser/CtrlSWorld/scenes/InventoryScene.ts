import Phaser from 'phaser';
import { BaseScene } from '../../../../../lib/phaser/scenes/BaseScene';
import { MATRIX_COLORS, MATRIX_FONTS } from '../../../../../lib/phaser/types';
import { CTRLS_SCENE_KEYS, CTRLS_REGISTRY_KEYS } from '../config';
import { UI_TEXTURE } from '../../../../../lib/phaser/ui/parts';
import { panel } from '../../../../../lib/phaser/ui/panel';
import { MUTED, TOKENS } from '../../../../../lib/phaser/ui/tokens';
import { iconFor } from '../inventoryIcons';
import { keyHint, slotImage } from '../kit';
import type { CtrlSGameItem } from '../types';

const PANEL_WIDTH = 560;
const PANEL_HEIGHT = 440;
const ROW_HEIGHT = 34;
const SLOT_SIZE = 32;
// the icon fills this much of its slot's width, inside the frame's rim
const ICON_SHARE = 0.78;
// where the title strip puts a line of text, from the panel's corner
const TITLE_STRIP_X = 62;
const TITLE_STRIP_Y = 19;
const MAX_VISIBLE = 8;
// R83.CTRLS.14 — crisp text resolution. See NarrativeScene for full rationale.
const TEXT_RESOLUTION = 2;

const TYPE_COLOURS: Record<CtrlSGameItem['type'], string> = {
  quest: TOKENS.warning,
  consumable: TOKENS.primary,
  collectible: TOKENS.accent,
  special: TOKENS.light,
};

const TYPE_GLYPH: Record<CtrlSGameItem['type'], string> = {
  quest: '◆',
  consumable: '●',
  collectible: '★',
  special: '✦',
};

/**
 * Phaser-native inventory panel. Launched in parallel on top of NarrativeScene.
 * Reads `inventory` from the Phaser registry — React side writes session state
 * in on every update (see CtrlSWorld/index.tsx).
 */
export class CtrlSInventoryScene extends BaseScene {
  private selectedIndex = 0;
  private scrollOffset = 0;
  private items: CtrlSGameItem[] = [];
  private rowTexts: Phaser.GameObjects.Text[] = [];
  private rowSlots: Phaser.GameObjects.Image[] = [];
  private rowIcons: Phaser.GameObjects.Image[] = [];
  private inner = { x: 0, y: 0, w: 0, h: 0 };
  private detailName?: Phaser.GameObjects.Text;
  private detailDescription?: Phaser.GameObjects.Text;
  private detailMeta?: Phaser.GameObjects.Text;
  private emptyText?: Phaser.GameObjects.Text;
  private keyHandler?: (event: KeyboardEvent) => void;
  private panelX = 0;
  private panelY = 0;

  constructor() {
    super(CTRLS_SCENE_KEYS.INVENTORY);
  }

  init(): void {
    const stored = this.registry.get(CTRLS_REGISTRY_KEYS.INVENTORY);
    this.items = Array.isArray(stored) ? (stored as CtrlSGameItem[]) : [];
    this.selectedIndex = 0;
    this.scrollOffset = 0;
    this.rowTexts = [];
    this.rowSlots = [];
    this.rowIcons = [];
  }

  create(): void {
    const width = Number(this.game.config.width);
    const height = Number(this.game.config.height);
    this.panelX = (width - PANEL_WIDTH) / 2;
    this.panelY = (height - PANEL_HEIGHT) / 2;

    const backdrop = this.add.graphics();
    backdrop.fillStyle(MATRIX_COLORS.BACKGROUND, 0.85);
    backdrop.fillRect(0, 0, width, height);

    const dialog = panel(this, { name: 'panel.dialog', x: this.panelX, y: this.panelY, w: PANEL_WIDTH, h: PANEL_HEIGHT });
    // the left inset is the wider one, so both sides use it
    const margin = dialog.inner.x - this.panelX;
    this.inner = { ...dialog.inner, w: PANEL_WIDTH - 2 * margin };

    this.add
      .text(this.panelX + TITLE_STRIP_X, this.panelY + TITLE_STRIP_Y, 'INVENTORY', {
        fontFamily: MATRIX_FONTS.PRIMARY,
        fontSize: '10px',
        color: MATRIX_COLORS.PRIMARY_HEX,
      })
      .setOrigin(0, 0.5)
      .setResolution(TEXT_RESOLUTION);

    this.add
      .text(
        this.inner.x + this.inner.w,
        this.inner.y,
        `${this.items.length} items`,
        {
          fontFamily: MATRIX_FONTS.PRIMARY,
          fontSize: '10px',
          color: MUTED,
        },
      )
      .setOrigin(1, 0)
      .setResolution(TEXT_RESOLUTION);

    if (this.items.length === 0) {
      this.renderEmptyState();
    } else {
      this.renderRows();
      this.renderDetail();
    }

    keyHint(this, this.inner.x + this.inner.w / 2, this.inner.y + this.inner.h - 8, [
      ['↑↓', 'browse'],
      ['esc / i', 'close'],
    ]);

    // nothing calls shutdown(), so the key handler would stay on window
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shutdown());
    // EXIT destroys the game with no shutdown, so the keys go here too
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.releaseKeys());
    this.bindKeyboard();
  }

  private renderEmptyState(): void {
    const cx = this.inner.x + this.inner.w / 2;
    const cy = this.inner.y + this.inner.h / 2;
    slotImage(this, { state: 'normal', x: cx, y: cy - 52, size: 56, name: 'empty slot' });
    this.emptyText = this.add.text(
      cx,
      cy + 10,
      'Inventory is empty.\nSolve puzzles to earn items.',
      {
        fontFamily: MATRIX_FONTS.MONO,
        fontSize: '12px',
        color: MUTED,
        align: 'center',
        lineSpacing: 6,
      },
    );
    this.emptyText.setOrigin(0.5, 0.5);
    this.emptyText.setResolution(TEXT_RESOLUTION);
  }

  // one slot, icon and line per row, made once and rewritten on scroll
  private renderRows(): void {
    const startY = this.panelY + 52;
    const visible = this.items.slice(this.scrollOffset, this.scrollOffset + MAX_VISIBLE);

    visible.forEach((item, i) => {
      const absoluteIndex = i + this.scrollOffset;
      const selected = absoluteIndex === this.selectedIndex;
      const glyph = TYPE_GLYPH[item.type];
      const qty = item.quantity && item.quantity > 1 ? ` ×${item.quantity}` : '';
      const label = `${glyph} ${item.name}${qty}`;
      const centreY = startY + SLOT_SIZE / 2 + i * ROW_HEIGHT;

      if (!this.rowTexts[i]) {
        const centreX = this.inner.x + SLOT_SIZE / 2;
        this.rowSlots[i] = slotImage(this, { state: 'normal', x: centreX, y: centreY, size: SLOT_SIZE, name: `row ${i}` });
        this.rowIcons[i] = this.add.image(centreX, centreY, UI_TEXTURE, `icon.${iconFor(item.id)}`).setDisplaySize(SLOT_SIZE * ICON_SHARE, SLOT_SIZE * ICON_SHARE);
        this.rowTexts[i] = this.add
          .text(this.inner.x + SLOT_SIZE + 10, centreY, label, {
            fontFamily: MATRIX_FONTS.PRIMARY,
            fontSize: '11px',
            color: TYPE_COLOURS[item.type],
          })
          .setOrigin(0, 0.5)
          .setResolution(TEXT_RESOLUTION);
      }
      this.rowSlots[i].setFrame(`slot.${selected ? 'selected' : 'normal'}`);
      this.rowIcons[i].setFrame(`icon.${iconFor(item.id)}`);
      this.rowTexts[i].setText(label).setColor(selected ? MATRIX_COLORS.PRIMARY_HEX : TYPE_COLOURS[item.type]);
    });
  }

  private renderDetail(): void {
    const current = this.items[this.selectedIndex];
    if (!current) return;

    const detailX = this.inner.x;
    const detailY = this.panelY + PANEL_HEIGHT - 112;
    const detailWidth = this.inner.w;

    this.detailName?.destroy();
    this.detailDescription?.destroy();
    this.detailMeta?.destroy();

    this.detailName = this.add.text(detailX, detailY, current.name, {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '12px',
      color: TYPE_COLOURS[current.type],
    });
    this.detailName.setResolution(TEXT_RESOLUTION);

    this.detailMeta = this.add.text(
      detailX,
      detailY + 18,
      `${current.type.toUpperCase()}${current.usable ? ' · USABLE' : ''}`,
      {
        fontFamily: MATRIX_FONTS.PRIMARY,
        fontSize: '9px',
        color: MUTED,
      },
    );
    this.detailMeta.setResolution(TEXT_RESOLUTION);

    this.detailDescription = this.add.text(detailX, detailY + 34, current.description, {
      fontFamily: MATRIX_FONTS.MONO,
      fontSize: '11px',
      color: TOKENS.light,
      wordWrap: { width: detailWidth },
      lineSpacing: 2,
    });
    this.detailDescription.setResolution(TEXT_RESOLUTION);
  }

  private bindKeyboard(): void {
    this.keyHandler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key;

      if (key === 'Escape' || key === 'i' || key === 'I') {
        event.preventDefault();
        event.stopPropagation();
        this.closeAndResume();
        return;
      }

      if (this.items.length === 0) return;

      if (key === 'ArrowUp') {
        event.preventDefault();
        this.navigate(-1);
        return;
      }
      if (key === 'ArrowDown') {
        event.preventDefault();
        this.navigate(1);
      }
    };

    // capture, or the portal hears ESC too and exits the game
    window.addEventListener('keydown', this.keyHandler, true);
  }

  private navigate(direction: number): void {
    const next = Phaser.Math.Clamp(
      this.selectedIndex + direction,
      0,
      this.items.length - 1,
    );
    if (next === this.selectedIndex) return;
    this.selectedIndex = next;

    if (next < this.scrollOffset) {
      this.scrollOffset = next;
    } else if (next >= this.scrollOffset + MAX_VISIBLE) {
      this.scrollOffset = next - MAX_VISIBLE + 1;
    }

    this.playSound('menu');
    this.renderRows();
    this.renderDetail();
  }

  private closeAndResume(): void {
    this.emitGameEvent({
      type: 'pause',
      data: { action: 'inventoryClosed' },
    });
    this.scene.stop();
    this.scene.resume(CTRLS_SCENE_KEYS.NARRATIVE);
  }

  protected handleExit(): void {
    this.closeAndResume();
  }

  private releaseKeys(): void {
    if (!this.keyHandler) return;
    window.removeEventListener('keydown', this.keyHandler, true);
    this.keyHandler = undefined;
  }

  shutdown(): void {
    this.releaseKeys();
    this.rowTexts = [];
    this.rowSlots = [];
    this.rowIcons = [];
    super.shutdown();
  }
}
