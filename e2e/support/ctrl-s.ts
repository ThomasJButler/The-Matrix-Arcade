import type { Page } from '@playwright/test';
import { waitForGameReady } from '../fixtures/test-utils';

// a missing line of story text is 3,070 pixels, and this allows 2,048
export const STILL = { maxDiffPixelRatio: 0.002, threshold: 0.2 };

type Story = { engine: { state: string; paragraphIndex: number } };
type StoryWindow = { __PHASER_GAME__: { scene: { getScene: (key: string) => Story } } };

export const ctrlSScenes = {
  menu: 'CtrlSMenuScene',
  hub: 'CtrlSChapterHubScene',
  story: 'CtrlSNarrativeScene',
} as const;

// the menu's last line is still fading in at 2.2 s
export async function onScene(page: Page, scene: keyof typeof ctrlSScenes): Promise<void> {
  await waitForGameReady(page, ctrlSScenes[scene]);
  await page.waitForTimeout(2_500);
}

const waitForStory = (page: Page, state: string, paragraph: number) => page.waitForFunction(({ key, state, paragraph }) => {
  const { engine } = (window as unknown as StoryWindow).__PHASER_GAME__.scene.getScene(key);
  return engine.state === state && engine.paragraphIndex === paragraph;
}, { key: ctrlSScenes.story, state, paragraph });

// SPACE once to show the whole paragraph, so no picture lands mid-word
export async function showParagraph(page: Page, paragraph: number): Promise<void> {
  await waitForStory(page, 'TYPING', paragraph);
  await page.keyboard.press('Space');
  await waitForStory(page, 'WAITING', paragraph);
  // the art above the text takes 1.5 s to fade in
  await page.waitForTimeout(2_000);
  await waitForStory(page, 'WAITING', paragraph);
}

export async function nextParagraph(page: Page, paragraph: number): Promise<void> {
  await page.keyboard.press('Space');
  await showParagraph(page, paragraph);
}
