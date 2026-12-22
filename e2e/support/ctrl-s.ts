import type { Page } from '@playwright/test';

// at the config's 0.5 the dim story text matched a picture without it
export const STILL = { maxDiffPixelRatio: 0.01, threshold: 0.2 };

type Story = { engine: { state: string; paragraphIndex: number } };
type StoryWindow = { __PHASER_GAME__: { scene: { getScene: (key: string) => Story } } };

export const ctrlSScenes = {
  menu: 'CtrlSMenuScene',
  hub: 'CtrlSChapterHubScene',
  story: 'CtrlSNarrativeScene',
} as const;

// the scene draws itself in over a second, so a picture waits it out
export async function onScene(page: Page, scene: keyof typeof ctrlSScenes): Promise<void> {
  await page.waitForFunction((key) => document.body.dataset.gameReady === key, ctrlSScenes[scene]);
  await page.waitForTimeout(1_500);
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
  await page.waitForTimeout(1_000);
}

export async function nextParagraph(page: Page, paragraph: number): Promise<void> {
  await page.keyboard.press('Space');
  await showParagraph(page, paragraph);
}
