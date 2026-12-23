/**
 * Rhythm Hacker - Boot Scene
 *
 * Draws the notes, lanes, hit line and keys in the tokens; nothing is loaded.
 */

import { BootScene } from '../../../../../lib/phaser/scenes/BootScene';
import { SCENE_KEYS } from '../../../../../lib/phaser/types';
import { drawArt } from '../look';

export class RhythmHackerBootScene extends BootScene {
  constructor() {
    super({
      key: SCENE_KEYS.BOOT,
      nextScene: SCENE_KEYS.MENU,
    });
  }

  // the art is drawn in create(), so nothing is fetched
  protected loadCommonAssets(): void {}

  create(): void {
    drawArt(this);
    super.create();
  }
}
