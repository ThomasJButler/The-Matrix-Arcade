import { MenuScene } from '@/lib/phaser/scenes/MenuScene';
import { SCENE_KEYS, MATRIX_FONTS } from '@/lib/phaser/types';
import { TOKENS } from '@/lib/phaser/ui/tokens';

// two columns of keys under the subtitle, clear of START at 0.75h
const COLUMNS = [
  { keys: 230, actions: 240, rows: [['←→', 'MOVE'], ['↑ X', 'ROTATE'], ['Z', 'ROTATE BACK'], ['↓', 'SOFT DROP']] },
  { keys: 470, actions: 480, rows: [['SPACE', 'HARD DROP'], ['C', 'HOLD'], ['B', 'BULLET TIME']] },
];
const FIRST_ROW = 222;
const ROW = 18;

export class MetrisMenuScene extends MenuScene {
  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'METRIS',
      subtitle: 'STACK THE CODE. CLEAR THE LINES.',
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
  }
}
