import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fakeScene } from './fake-scene';
import { bar } from './bar';
import { button } from './button';
import { icon } from './icon';
import { panel } from './panel';
import { pips } from './pips';
import { plate } from './plate';
import { toast } from './toast';

type Seen = Window & { __TEST__?: boolean; __UI_ELEMENTS__?: unknown[] };
const seen = window as Seen;

describe('the test registry', () => {
  beforeEach(() => {
    seen.__TEST__ = true;
    delete seen.__UI_ELEMENTS__;
  });

  afterEach(() => {
    delete seen.__TEST__;
    delete seen.__UI_ELEMENTS__;
  });

  it('lists each element with its scene, part, bounds and inner width under __TEST__', () => {
    const { scene } = fakeScene({ key: 'GameOverScene' });
    panel(scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423 });
    expect(seen.__UI_ELEMENTS__).toEqual([
      { scene: 'GameOverScene', name: 'panel.dialog', part: 'panel.dialog', bounds: { x: 40, y: 13, w: 720, h: 423 }, textWidth: 0, innerWidth: 620 },
    ]);
  });

  it('takes an element off the list when its scene shuts down', () => {
    const over = fakeScene({ key: 'GameOverScene' });
    const menu = fakeScene({ key: 'MenuScene' });
    panel(over.scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423 });
    panel(menu.scene, { name: 'panel.small', x: 0, y: 0, w: 200, h: 130 });
    over.shutdown();
    expect((seen.__UI_ELEMENTS__ as { scene: string }[]).map((e) => e.scene)).toEqual(['MenuScene']);
  });

  it('lists a button by its label, with its hit rect, label width and the width inside its caps', () => {
    const { scene, shown } = fakeScene({ key: 'MenuScene' });
    button(scene, { kind: 'primary', x: 400, y: 337, w: 200, h: 40, label: 'START', onClick: () => {} });
    expect(seen.__UI_ELEMENTS__).toEqual([
      { scene: 'MenuScene', name: 'START', part: 'button.primary', bounds: { x: 300, y: 317, w: 200, h: 40 }, textWidth: shown('Text')[0].width, innerWidth: 168 },
    ]);
  });

  it('keeps a plate\'s text width current as its value changes', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    plate(scene, { x: 6, y: 3, w: 160, label: 'SCORE', value: 0 }).setValue(1234567);
    const [entry] = seen.__UI_ELEMENTS__ as { name: string; part: string; textWidth: number }[];
    expect([entry.name, entry.part, entry.textWidth]).toEqual(['SCORE', 'plate', shown('Text')[0].width]);
  });

  it('lists a toast by its text while it shows, and drops it when it goes', () => {
    const { scene, advance } = fakeScene({ key: 'GameScene' });
    toast(scene, { text: 'BOSS INCOMING', ms: 1000 });
    expect((seen.__UI_ELEMENTS__ as { name: string }[]).map((e) => e.name)).toEqual(['BOSS INCOMING']);
    advance(1000);
    expect(seen.__UI_ELEMENTS__).toEqual([]);
  });

  it.each([
    ['bar.health', (scene: Parameters<typeof bar>[0]) => bar(scene, { kind: 'health', x: 8, y: 430, h: 16, value: 1 })],
    ['pips', (scene: Parameters<typeof bar>[0]) => pips(scene, { x: 8, y: 4, h: 16, max: 3, count: 3 })],
    ['icon.grenade', (scene: Parameters<typeof bar>[0]) => icon(scene, { name: 'grenade', x: 100, y: 200, size: 20 })],
  ])('lists a %s too, with its bounds', (part, draw) => {
    const { scene } = fakeScene({ key: 'GameScene' });
    draw(scene);
    const [entry] = seen.__UI_ELEMENTS__ as { part: string; bounds: { w: number; h: number } }[];
    expect(entry.part).toBe(part);
    expect(entry.bounds.h).toBeGreaterThan(0);
    expect(entry.bounds.w).toBeGreaterThan(0);
  });

  it('writes nothing to window outside test mode', () => {
    delete seen.__TEST__;
    const { scene } = fakeScene();
    panel(scene, { name: 'panel.dialog', x: 40, y: 13, w: 720, h: 423 });
    expect(seen.__UI_ELEMENTS__).toBeUndefined();
  });
});
