import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeScene } from './fake-scene';
import { loadUi, readyUi } from './boot';

describe('booting the ui layer', () => {
  it('asks the loader for the ui atlas the skin build writes', () => {
    const { scene, loaded } = fakeScene();
    loadUi(scene);
    expect(loaded).toEqual([['ui', '/assets/skin/ui.png', '/assets/skin/ui.json']]);
  });

  it('samples the ui atlas LINEAR before the next scene starts, though the game is pixelArt', () => {
    const { scene, filters } = fakeScene();
    const next = vi.fn(() => expect(filters.ui).toBe(0));
    readyUi(scene, next);
    expect(next).toHaveBeenCalledOnce();
  });

  describe('with web fonts', () => {
    const fonts = (load: () => Promise<unknown>, loaded = false) =>
      Object.defineProperty(document, 'fonts', { configurable: true, value: { check: () => loaded, load: vi.fn(load) } });

    afterEach(() => {
      Reflect.deleteProperty(document, 'fonts');
      vi.useRealTimers();
    });

    it('waits for Press Start 2P before the next scene starts', async () => {
      let done = () => {};
      fonts(() => new Promise<void>((resolve) => { done = resolve; }));
      const next = vi.fn();
      readyUi(fakeScene().scene, next);
      expect((document as unknown as { fonts: { load: ReturnType<typeof vi.fn> } }).fonts.load).toHaveBeenCalledWith('16px "Press Start 2P"');
      await Promise.resolve();
      expect(next).not.toHaveBeenCalled();
      done();
      await vi.waitFor(() => expect(next).toHaveBeenCalledOnce());
    });

    it('gives up on the font after 3 s, so a blocked font never holds the game', async () => {
      vi.useFakeTimers();
      fonts(() => new Promise(() => {}));
      const next = vi.fn();
      readyUi(fakeScene().scene, next);
      await vi.advanceTimersByTimeAsync(2999);
      expect(next).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(next).toHaveBeenCalledOnce();
    });
  });
});
