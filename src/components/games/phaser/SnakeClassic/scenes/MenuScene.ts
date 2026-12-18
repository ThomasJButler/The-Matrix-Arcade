import { MenuScene } from '@/lib/phaser/scenes/MenuScene';
import { SCENE_KEYS, MATRIX_FONTS } from '@/lib/phaser/types';
import { MUTED, TOKENS } from '@/lib/phaser/ui/tokens';
import { POWERUP_DEFS, POWERUP_ORDER } from '../config';

// keys under the subtitle; P, M and ESC are in the shared hint
const COLUMNS = [
  { keys: 310, actions: 322, rows: [['ARROWS WASD', 'STEER'], ['EAT DATA', 'GROW'], ['WALL OR TAIL', 'CRASH']] },
];
const FIRST_ROW = 180;
const ROW = 18;

// the seven pickups, each as it looks on the board with its name under it
const PICKUPS = { y: 246, step: 72 };

export class SnakeMenuScene extends MenuScene {
  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'MATRIX SNAKE',
      subtitle: 'SLITHER THE CASCADE. EAT THE DATA.',
      gameScene: SCENE_KEYS.GAME,
    });
  }

  create(): void {
    super.create();
    const style = { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px' };
    for (const column of COLUMNS) {
      column.rows.forEach(([key, action], i) => {
        const y = FIRST_ROW + i * ROW;
        this.add.text(column.keys, y, key, { ...style, color: TOKENS.accent }).setOrigin(1, 0);
        this.add.text(column.actions, y, action, { ...style, color: TOKENS.primary }).setOrigin(0, 0);
      });
    }
    const { width } = this.scale;
    const first = width / 2 - ((POWERUP_ORDER.length - 1) * PICKUPS.step) / 2;
    POWERUP_ORDER.forEach((type, i) => {
      const x = first + i * PICKUPS.step;
      if (this.textures.exists(`powerup_${type}`)) this.add.image(x, PICKUPS.y, `powerup_${type}`);
      this.add.text(x, PICKUPS.y + 16, POWERUP_DEFS[type].label, { ...style, fontSize: '8px', color: MUTED }).setOrigin(0.5, 0);
    });
  }
}
