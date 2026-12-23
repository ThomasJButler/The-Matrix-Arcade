import Phaser from 'phaser';
import { UI_TEXTURE } from './parts';

export const loadUi = (scene: Phaser.Scene): void => {
  scene.load.atlas(UI_TEXTURE, '/assets/skin/ui.png', '/assets/skin/ui.json');
};

const font = '16px "Press Start 2P"';

// ten games are pixelArt, which would sample the kit NEAREST
export const readyUi = (scene: Phaser.Scene, next: () => void): void => {
  if (scene.textures.exists(UI_TEXTURE)) scene.textures.get(UI_TEXTURE).setFilter(Phaser.Textures.FilterMode.LINEAR);
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts || fonts.check(font)) {
    next();
    return;
  }
  // text drawn before the font lands bakes a fallback face into its texture
  let started = false;
  const go = () => {
    if (started) return;
    started = true;
    next();
  };
  fonts.load(font).then(go, go);
  setTimeout(go, 3000);
};
