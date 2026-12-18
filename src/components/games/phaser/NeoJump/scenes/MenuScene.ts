import { MenuScene } from '../../../../../lib/phaser/scenes/MenuScene';
import { SCENE_KEYS, MATRIX_FONTS } from '../../../../../lib/phaser/types';
import { TOKENS } from '../../../../../lib/phaser/ui/tokens';
import { KIND_HEX, PLATFORM_KINDS, type PlatformKind } from '../look';

// P, M and ESC are on the shared hint line at the foot already
export const CONTROLS_ITEMS = [
  { key: '\u2190 \u2192', action: 'MOVE' },
  { key: '\u2191 / W', action: 'JETPACK' },
  { key: 'SPACE', action: 'SHOOT' },
] as const;

// keys end 10 px left of the middle and actions start 10 px right of it
export const KEYS = { gap: 10, y: 290, step: 24, font: 10 };

// the five platforms as they are drawn in play, each with its name under
export const LEGEND = { y: 372, column: 76, picture: { w: 48, h: 10 }, name: 8 };

export const LEGEND_NAMES: Record<PlatformKind, string> = {
  normal: 'NORMAL',
  moving: 'MOVING',
  spring: 'SPRING',
  disappearing: 'FADING',
  breakable: 'BREAKS',
};

export class NeoJumpMenuScene extends MenuScene {
  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'NEO JUMP',
      subtitle: 'Reach the highest altitude!',
      gameScene: SCENE_KEYS.GAME,
    });
  }

  create(): void {
    super.create();

    const { width } = this.scale;
    const centre = width / 2;
    const style = { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: `${KEYS.font}px` };

    // a key is right-aligned to the middle, so a long one cannot reach its action
    CONTROLS_ITEMS.forEach((item, i) => {
      const y = KEYS.y + KEYS.step * i;
      this.add.text(centre - KEYS.gap, y, item.key, { ...style, color: TOKENS.accent }).setOrigin(1, 0.5);
      this.add.text(centre + KEYS.gap, y, item.action, { ...style, color: TOKENS.primary }).setOrigin(0, 0.5);
    });

    // the pictures are the board's own textures, so a name here is what is on it
    PLATFORM_KINDS.forEach((kind, i) => {
      const x = centre + (i - (PLATFORM_KINDS.length - 1) / 2) * LEGEND.column;
      this.add.image(x, LEGEND.y, `platform_sprite_${kind}`).setDisplaySize(LEGEND.picture.w, LEGEND.picture.h);
      this.add.text(x, LEGEND.y + 18, LEGEND_NAMES[kind], { ...style, fontSize: `${LEGEND.name}px`, color: KIND_HEX[kind] }).setOrigin(0.5);
    });
  }
}
