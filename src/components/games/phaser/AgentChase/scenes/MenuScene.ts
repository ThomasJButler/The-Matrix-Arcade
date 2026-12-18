/**
 * Agent Chase - Menu Scene
 */

import { MenuScene } from '../../../../../lib/phaser/scenes/MenuScene';
import { SCENE_KEYS, MATRIX_FONTS } from '../../../../../lib/phaser/types';
import { MUTED, TOKENS } from '../../../../../lib/phaser/ui/tokens';
import { LOOK } from '../look';
import { quietly } from '../quiet';

// the key line sits under the subtitle, the four pictures under it
const KEYS = { gap: 16, y: 338 };
const LEGEND = { y: 404, step: 132, picture: 28 };
const PICTURES = [
  { texture: 'agent_smith', name: 'AGENTS', colour: LOOK.danger },
  { texture: 'dot', name: 'DATA', colour: TOKENS.primary },
  { texture: 'power_pellet', name: 'POWER', colour: LOOK.power },
  { texture: 'bullet_dot', name: 'BULLET', colour: LOOK.bullet },
];

export class AgentChaseMenuScene extends MenuScene {
  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'AGENT CHASE',
      subtitle: 'Collect data. Escape the Agents.',
      gameScene: SCENE_KEYS.GAME,
    });
  }

  create(): void {
    super.create();
    // the three Texts that stood here are why this takes three draws
    quietly(() => this.drawHowToPlay(), 3);
  }

  private drawHowToPlay(): void {
    const { width } = this.scale;
    const style = { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px' };
    // pause and mute are on the shared hint line at the foot already
    const keys = this.add.text(0, KEYS.y, 'ARROWS / WASD', { ...style, color: TOKENS.accent }).setOrigin(1, 0.5);
    const does = this.add.text(0, KEYS.y, 'MOVE', { ...style, color: TOKENS.primary }).setOrigin(0, 0.5);
    const start = (width - (keys.width + KEYS.gap + does.width)) / 2;
    keys.setX(start + keys.width);
    does.setX(start + keys.width + KEYS.gap);

    // what is on the board, each in the colour it has in play
    const left = width / 2 - (PICTURES.length - 1) * LEGEND.step / 2;
    PICTURES.forEach((item, i) => {
      const x = left + i * LEGEND.step - 24;
      this.add.image(x, LEGEND.y, item.texture).setDisplaySize(LEGEND.picture, LEGEND.picture);
      this.add.text(x + LEGEND.picture / 2 + 6, LEGEND.y, item.name, { ...style, color: item.colour }).setOrigin(0, 0.5);
    });
    this.add.text(width / 2, LEGEND.y + 44, 'EAT THE POWER DOTS, THEN EAT THE AGENTS.', { ...style, fontSize: '8px', color: MUTED }).setOrigin(0.5);
    this.add.text(width / 2, LEGEND.y + 62, 'BULLET TIME FREEZES THEM.', { ...style, fontSize: '8px', color: MUTED }).setOrigin(0.5);
  }
}
