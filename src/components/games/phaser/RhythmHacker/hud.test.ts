import { quietly } from '@/lib/phaser/ui/quiet';
import { describe, expect, it, vi } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { clock, createHud, HUD_DEPTH, type HudState } from './hud';

// the mocked Phaser has no UUID, so the seeded-draw helper is stubbed
vi.mock('@/lib/phaser/ui/quiet', () => ({ quietly: vi.fn(<T,>(make: () => T) => make()) }));

const LANES = [227.5, 342.5, 457.5, 572.5];
const TRACK = { name: 'CYBERPSYCHOTIC', difficulty: 'hard', bpm: 140 };

const made = () => {
  const fake = fakeScene({ key: 'GameScene', width: 800, height: 700 });
  const scene = fake.scene as unknown as { add: Record<string, unknown>; tweens: unknown };
  const tweens = { add: vi.fn(), killTweensOf: vi.fn() };
  scene.tweens = tweens;
  scene.add.circle = (x: number, y: number, radius: number) => {
    const object = new FakeObject('Circle', x, y).setSize(radius * 2, radius * 2);
    fake.made.push(object);
    return object;
  };
  const hud = createHud(fake.scene, TRACK, LANES, 560);
  return { ...fake, hud, tweens };
};

const rest: HudState = { score: 0, seconds: 120, combo: 0, multiplier: 1, health: 1, time: 0 };

const plates = (shown: (t: string) => FakeObject[]) => shown('NineSlice').filter((o) => o.frame === 'plate');
const text = (shown: (t: string) => FakeObject[], line: string) => shown('Text').find((t) => t.text === line)!;

describe('Rhythm Hacker HUD', () => {
  it('writes the clock as minutes and seconds', () => {
    expect([120, 119, 61, 60, 59, 9, 0].map(clock)).toEqual(['2:00', '1:59', '1:01', '1:00', '0:59', '0:09', '0:00']);
  });

  it('puts score and time on plates in the left gutter, filled when made, each under its label', () => {
    const { shown } = made();
    const left = plates(shown).filter((p) => p.x < 100 && p.y < 400);
    expect(left.map((p) => [p.x, p.displayWidth])).toEqual([[4, 168], [4, 168]]);
    expect(shown('Text').map((t) => t.text)).toEqual(expect.arrayContaining(['SCORE', 'TIME', '0', '0:00']));
    for (const label of ['SCORE', 'TIME']) {
      const word = text(shown, label);
      const under = left.find((p) => p.y > word.y)!;
      expect(under.y - word.y, label).toBeGreaterThanOrEqual(8);
    }
  });

  it('shows the track name, its difficulty in its colour, and the tempo on the card', () => {
    const { shown } = made();
    expect(shown('NineSlice').some((o) => o.frame === 'panel.small')).toBe(true);
    expect(text(shown, 'CYBERPSYCHOTIC')).toBeDefined();
    expect(text(shown, 'HARD').colour).toBe('#FFAA00');
    expect(text(shown, '140 BPM')).toBeDefined();
    // the tempo reads at 10 px, and still sits inside the card's slashes
    expect(text(shown, '140 BPM').fontSize).toBe(10);
    expect(text(shown, '140 BPM').displayWidth).toBeLessThanOrEqual(168 - 52);
  });

  it('colours the difficulty in primary, accent, warning and error', () => {
    const colours = ['easy', 'normal', 'hard', 'insane'].map((difficulty) => {
      const { shown } = (() => {
        const fake = fakeScene({ key: 'GameScene', width: 800, height: 700 });
        const scene = fake.scene as unknown as { add: Record<string, unknown>; tweens: unknown };
        scene.tweens = { add: vi.fn(), killTweensOf: vi.fn() };
        scene.add.circle = (x: number, y: number) => fake.made[fake.made.push(new FakeObject('Circle', x, y)) - 1];
        createHud(fake.scene, { ...TRACK, difficulty }, LANES, 560);
        return fake;
      })();
      return text(shown, difficulty.toUpperCase()).colour;
    });
    expect(colours).toEqual(['#00FF00', '#00FFAA', '#FFAA00', '#FF3366']);
  });

  it('keeps every plate and the card in its gutter, clear of the lanes (x177 to x622)', () => {
    const { shown, hud } = made();
    hud.update({ ...rest, score: 9_999_999, combo: 9999, multiplier: 10 });
    const parts = [...plates(shown), ...shown('NineSlice').filter((o) => o.frame === 'panel.small')];
    for (const p of parts) {
      const inLeft = p.x + p.displayWidth <= 177;
      const inRight = p.x >= 623 && p.x + p.displayWidth <= 800;
      expect(inLeft || inRight, `${p.frame} at ${p.x}`).toBe(true);
    }
  });

  it('fits the widest score, clock, combo, multiplier and news line inside the slashes', () => {
    const { shown, hud } = made();
    hud.update({ ...rest, score: 9_999_999, seconds: 120, combo: 9999, multiplier: 10 });
    hud.milestone(1000);
    for (const line of ['9999999', '2:00', '9999', 'x10.0', '1000 COMBO!']) {
      expect(text(shown, line).displayWidth, line).toBeLessThanOrEqual(168 - 53);
    }
  });

  it('fits the longest track name on the card', () => {
    const { shown } = made();
    expect(text(shown, 'CYBERPSYCHOTIC').displayWidth).toBeLessThanOrEqual(168 - 52);
  });

  it('shows health as the kit bar, and an empty bar is empty', () => {
    const { shown, hud } = made();
    const fill = () => shown('Image').find((o) => o.frame?.startsWith('bar.health.') && o.frame !== 'bar.health.frame')!;
    expect(fill().crop!.w).toBe(fill().width);
    hud.update({ ...rest, health: 0.5 });
    expect(fill().crop!.w).toBeCloseTo(fill().width * 0.5);
    hud.update({ ...rest, health: 0 });
    expect(fill().crop!.w).toBe(0);
  });

  it('turns the bar red below 30%, blinks it steadily, and the label says DANGER', () => {
    const { shown, hud } = made();
    const fill = () => shown('Image').find((o) => o.frame?.startsWith('bar.health.') && o.frame !== 'bar.health.frame')!;
    hud.update({ ...rest, health: 0.31 });
    expect(fill().frame).toBe('bar.health.full');
    expect(text(shown, 'HEALTH').colour).toBe('#6EA16E');
    const seen: number[] = [];
    for (let t = 0; t < 1000; t += 20) {
      hud.update({ ...rest, health: 0.2, time: t });
      seen.push(fill().alpha);
    }
    expect(fill().frame).toBe('bar.health.low');
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0.2);
    expect(new Set(seen.map((a) => a.toFixed(2))).size).toBeGreaterThan(10);
    expect(text(shown, 'DANGER').colour).toBe('#FF3366');
    hud.update({ ...rest, health: 0.9 });
    expect(fill().alpha).toBe(1);
    expect(text(shown, 'HEALTH').colour).toBe('#6EA16E');
  });

  it('turns the clock red and blinks it for the last ten seconds, then leaves it at 0:00', () => {
    const { shown, hud } = made();
    const clockText = () => text(shown, shown('Text').find((t) => /^\d:\d\d$/.test(t.text))!.text);
    const timePlate = () => plates(shown).filter((p) => p.x < 100)[1];
    hud.update({ ...rest, seconds: 11 });
    expect(clockText().colour).toBe('#00FF00');
    hud.update({ ...rest, seconds: 10, time: 0 });
    expect(clockText().colour).toBe('#FF3366');
    const seen: number[] = [];
    for (let t = 0; t < 1000; t += 20) {
      hud.update({ ...rest, seconds: 5, time: t });
      seen.push(timePlate().alpha);
    }
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0.2);
    expect(new Set(seen.map((a) => a.toFixed(2))).size).toBeGreaterThan(10);
    expect(text(shown, 'TIME').colour).toBe('#FF3366');
    hud.update({ ...rest, seconds: 0 });
    expect(clockText().colour).toBe('#00FF00');
  });

  it('goes red for a moment when the combo breaks, and mint from 25', () => {
    const { shown, hud } = made();
    // the right gutter's second plate, under its COMBO label
    const comboText = () => shown('Text').find((t) => t.x > 600 && t.y > 80 && t.y < 100)!;
    hud.update({ ...rest, combo: 12, time: 0 });
    expect(comboText().colour).toBe('#00FF00');
    hud.update({ ...rest, combo: 30, time: 100 });
    expect(comboText().colour).toBe('#00FFAA');
    hud.update({ ...rest, combo: 0, time: 200 });
    expect(comboText().colour).toBe('#FF3366');
    hud.update({ ...rest, combo: 0, time: 800 });
    expect(comboText().colour).toBe('#FF3366');
    hud.update({ ...rest, combo: 0, time: 1000 });
    expect(comboText().colour).toBe('#00FF00');
  });

  it('shows the multiplier as x1.0 dimmed, and lit in mint once it is above 1', () => {
    const { shown, hud } = made();
    const multText = () => shown('Text').find((t) => /^x\d/.test(t.text))!;
    expect(multText().text).toBe('x1.0');
    hud.update({ ...rest, multiplier: 1.5 });
    expect(multText().text).toBe('x1.5');
    expect(multText().colour).toBe('#00FFAA');
  });

  it('says a milestone on one news plate built once, and hides it when the time is up', () => {
    const { shown, hud, advance } = made();
    const before = shown('Text').length;
    const news = plates(shown).find((p) => p.x > 600 && p.y > 160)!;
    expect(news.visible).toBe(false);
    hud.milestone(25);
    hud.milestone(50);
    expect(shown('Text')).toHaveLength(before);
    expect(news.visible).toBe(true);
    expect(text(shown, '50 COMBO!').colour).toBe('#CCFFCC');
    advance(1399);
    expect(news.visible).toBe(true);
    advance(2);
    expect(news.visible).toBe(false);
  });

  it.each([
    ['perfect', 'PERFECT', '#00FFAA'],
    ['great', 'GREAT', '#00FF00'],
    ['good', 'GOOD', '#FFAA00'],
    ['miss', 'MISS', '#FF3366'],
  ] as const)('says a %s on a plate in the left gutter, clear of every lane, in its colour', (grade, word, colour) => {
    const { shown, hud } = made();
    const back = () => plates(shown).find((p) => p.y > 400)!;
    expect(back().visible).toBe(false);
    hud.grade(grade, LANES[2], 560);
    expect(back().visible).toBe(true);
    expect(text(shown, word).colour).toBe(colour);
    // the lanes start at x177, and the plate ends before them
    expect(back().x + back().displayWidth).toBeLessThanOrEqual(172);
    // it sits just above the hit line, not across its glowing end
    expect(back().y + back().displayHeight).toBeLessThanOrEqual(552);
    expect(back().y).toBeGreaterThanOrEqual(500);
  });

  it('makes the grade plate once, and a later grade replaces the word on it', () => {
    const { shown, hud } = made();
    const before = [shown('Text').length, shown('NineSlice').length];
    hud.grade('perfect', LANES[1], 560);
    hud.grade('miss', LANES[2], 560);
    expect([shown('Text').length, shown('NineSlice').length]).toEqual(before);
    expect(shown('Text').filter((t) => ['PERFECT', 'MISS'].includes(t.text)).map((t) => t.text)).toEqual(['MISS']);
  });

  it('leaves a seeded run the draws of the four pop-up Texts it used to make', () => {
    vi.mocked(quietly).mockClear();
    made();
    expect(quietly).toHaveBeenCalledTimes(1);
    expect(vi.mocked(quietly).mock.calls[0][1]).toBe(4);
  });

  it('takes the grade off after 900 ms, unless a newer one has replaced it', () => {
    const { shown, hud, advance } = made();
    const back = () => plates(shown).find((p) => p.y > 400)!;
    hud.grade('good', LANES[0], 560);
    advance(500);
    hud.grade('great', LANES[1], 560);
    advance(899);
    expect(back().visible).toBe(true);
    advance(1);
    expect(back().visible).toBe(false);
  });

  it('rings the hit on its own lane at the hit line, told only where the note was', () => {
    const { shown, hud } = made();
    hud.grade('good', LANES[3], 560);
    const rings = shown('Circle').filter((c) => c.visible);
    expect(rings.map((c) => [c.x, c.y])).toEqual([[572.5, 560]]);
  });

  it('draws the rings and shards of a hit and a milestone from a pool, so a long track makes no more', () => {
    const { shown, hud } = made();
    const before = shown('Circle').length + shown('Rectangle').length;
    for (let i = 0; i < 300; i++) hud.grade(i % 4 === 0 ? 'miss' : 'perfect', LANES[i % 4], 560);
    for (let i = 0; i < 20; i++) hud.milestone(25);
    expect(shown('Circle').length + shown('Rectangle').length).toBe(before);
  });

  it('puts a toast over the lanes at the end of the track', () => {
    const { shown, hud } = made();
    hud.complete(1800);
    expect(text(shown, 'TRACK COMPLETE').colour).toBe('#00FFAA');
  });

  it('draws over the lanes, whose notes sit at depth 20 below it', () => {
    const { made: objects } = made();
    for (const o of objects.filter((m) => m.type === 'NineSlice' || m.type === 'Image')) expect(o.depth).toBeGreaterThanOrEqual(HUD_DEPTH - 1);
  });
});
