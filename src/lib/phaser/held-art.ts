import type Phaser from 'phaser';

// held free-pack art is git-ignored; vite.config.ts lists what is on disk
declare const __HELD_ART__: readonly string[];

export const HELD_ART: readonly string[] = typeof __HELD_ART__ === 'undefined' ? [] : __HELD_ART__;

export interface HeldFile {
  key: string;
  path: string;
  frame?: number;
}

// a file that is not there is never asked for, so a clone sees no 404
export const loadHeld = (scene: Phaser.Scene, files: readonly HeldFile[], present: readonly string[] = HELD_ART): void => {
  for (const file of files) {
    if (!present.includes(file.path)) continue;
    const url = `assets/skin/games/${file.path}`;
    if (file.frame) scene.load.spritesheet(file.key, url, { frameWidth: file.frame, frameHeight: file.frame });
    else scene.load.image(file.key, url);
  }
};
