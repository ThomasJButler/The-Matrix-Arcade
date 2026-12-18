/**
 * Cloud Jumper - Menu Scene
 */

import { MenuScene } from '../../../../../lib/phaser/scenes/MenuScene';
import { SCENE_KEYS, MATRIX_FONTS } from '../../../../../lib/phaser/types';
import { MUTED, TOKENS, toNumber } from '../../../../../lib/phaser/ui/tokens';
import { CLOUD_NAMES, CLOUD_TINTS, type CloudKind } from '../look';
import { quietly } from '../../../../../lib/phaser/ui/quiet';

// the key lines meet in the middle, the whole block centred
const KEYS = { gap: 16, y: 208 };
const LEGEND = { y: 264, step: 130, picture: { w: 44, h: 16 } };
const KINDS: CloudKind[] = ['normal', 'moving', 'disappearing', 'storm'];

export class CloudJumperMenuScene extends MenuScene {
  constructor() {
    super({
      key: SCENE_KEYS.MENU,
      title: 'CLOUD JUMPER',
      subtitle: 'Jump between the clouds!',
      gameScene: SCENE_KEYS.GAME,
    });
  }

  create(): void {
    super.create();
    this.cameras.main.setBackgroundColor(toNumber(TOKENS.dark));
    // the four Texts that stood here are why this takes four draws
    quietly(() => this.drawHowToPlay(), 4);
  }

  private drawHowToPlay(): void {
    const { width, height } = this.scale;
    const style = { fontFamily: MATRIX_FONTS.PRIMARY, fontSize: '10px', lineSpacing: 8 };
    // pause and mute are on the shared hint line at the foot already
    const keys = this.add.text(0, KEYS.y, 'SPACE / CLICK\nLEFT / RIGHT', { ...style, color: TOKENS.accent, align: 'right' }).setOrigin(1, 0);
    const does = this.add.text(0, KEYS.y, 'JUMP\nMOVE, RELEASE TO STOP', { ...style, color: TOKENS.primary }).setOrigin(0, 0);
    const start = (width - (keys.width + KEYS.gap + does.width)) / 2;
    keys.setX(start + keys.width);
    does.setX(start + keys.width + KEYS.gap);

    // the four kinds of cloud, each in the colour it has in play
    const left = width / 2 - (KINDS.length - 1) * LEGEND.step / 2;
    KINDS.forEach((kind, i) => {
      const x = left + i * LEGEND.step;
      const art = `cloud_sprite_${kind}`;
      if (this.textures.exists(art)) {
        this.add.image(x - 24, LEGEND.y, art).setDisplaySize(LEGEND.picture.w, LEGEND.picture.h).setTint(CLOUD_TINTS[kind]);
      } else {
        this.add.rectangle(x - 24, LEGEND.y, LEGEND.picture.w, LEGEND.picture.h, CLOUD_TINTS[kind]);
      }
      this.add.text(x + 8, LEGEND.y, CLOUD_NAMES[kind], { ...style, fontSize: '8px', color: `#${CLOUD_TINTS[kind].toString(16).padStart(6, '0').toUpperCase()}` }).setOrigin(0, 0.5);
    });
    this.add.text(width / 2, height * 0.655, 'STORMS BREAK YOUR STREAK. GRAB DATA. DON\'T FALL.', { ...style, fontSize: '8px', color: MUTED }).setOrigin(0.5);
  }
}
