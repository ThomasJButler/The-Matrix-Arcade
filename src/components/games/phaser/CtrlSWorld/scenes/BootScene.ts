import { BootScene } from '../../../../../lib/phaser/scenes/BootScene';
import { readyUi } from '../../../../../lib/phaser/ui/boot';
import { CTRLS_SCENE_KEYS } from '../config';

const BG_BASE = 'assets/ctrl-s/backgrounds';

// only the three backdrops that are on disk; the rest were never in public/
export const BACKGROUND_ASSETS: { key: string; path: string }[] = [
  { key: 'bg-digital-construct', path: `${BG_BASE}/digital-construct.png` },
  { key: 'bg-dystopian-streets', path: `${BG_BASE}/dystopian-streets.png` },
  { key: 'bg-new-dawn', path: `${BG_BASE}/new-dawn.png` },
];

export class CtrlSBootScene extends BootScene {
  constructor() {
    super({
      key: CTRLS_SCENE_KEYS.BOOT,
      nextScene: CTRLS_SCENE_KEYS.MENU,
    });
  }

  protected loadCommonAssets(): void {
    for (const asset of BACKGROUND_ASSETS) {
      this.load.image(asset.key, asset.path);
    }
  }

  create(): void {
    const autoStart = this.getAutoStart();
    const targetScene = autoStart ? CTRLS_SCENE_KEYS.CHAPTER_HUB : CTRLS_SCENE_KEYS.MENU;
    readyUi(this, () => this.scene.start(targetScene));
  }
}
