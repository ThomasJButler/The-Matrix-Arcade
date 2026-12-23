import { MenuScene } from '@/lib/phaser/scenes/MenuScene';
import { SCENE_KEYS, MATRIX_FONTS } from '@/lib/phaser/types';
import { MUTED, TOKENS } from '@/lib/phaser/ui/tokens';

// three Texts as before: each new one moves the seeded pipes
const KEYS = { x: 437, gap: 16, y: 230 };

export class MatrixCloudMenuScene extends MenuScene {
  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'MATRIX BIRD',
      subtitle: 'One flap at a time through the cascade',
      gameScene: SCENE_KEYS.GAME,
    });
  }

  create(): void {
    super.create();
    const { width, height } = this.scale;
    const style = { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px' };
    // pause and mute are on the shared hint line at the foot already
    this.add.text(KEYS.x, KEYS.y, 'SPACE / CLICK', { ...style, color: TOKENS.accent }).setOrigin(1, 0);
    this.add.text(KEYS.x + KEYS.gap, KEYS.y, 'FLAP', { ...style, color: TOKENS.primary }).setOrigin(0, 0);
    this.add.text(width / 2, height * 0.6, 'THREAD THE GAPS. BOSSES AT LEVEL 5, 10 AND 15', { ...style, fontSize: '8px', color: MUTED }).setOrigin(0.5);
  }
}
