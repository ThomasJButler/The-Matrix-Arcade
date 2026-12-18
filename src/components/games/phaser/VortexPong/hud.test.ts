import { describe, expect, it } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { createHud } from './hud';

type Pictured = FakeObject & { texture?: string };

// the fake draws atlas frames only, and the power-ups are the game's own
const pongScene = () => {
  const fake = fakeScene({ key: 'GameScene' });
  const add = fake.scene.add as unknown as { image: (x: number, y: number, key: string, frame?: string) => FakeObject };
  const atlas = add.image;
  add.image = (x, y, key, frame) => {
    if (key === 'ui') return atlas(x, y, key, frame);
    const own = Object.assign(new FakeObject('Image', x, y), { texture: key }).setSize(32, 32);
    fake.made.push(own);
    return own;
  };
  return fake;
};

describe('Vortex Pong HUD', () => {
  it('shows RALLY on a plate at the top centre, wide enough for x99, and hides it at 0', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    const hud = createHud(scene);
    const plate = () => shown('NineSlice').find((o) => o.frame === 'plate')!;
    const words = () => shown('Text').find((t) => t.text.startsWith('RALLY'))!;
    expect([plate().visible, words().visible]).toEqual([false, false]);
    hud.setRally(99);
    expect([plate().visible, words().visible, words().text]).toEqual([true, true, 'RALLY x99']);
    expect([plate().x, plate().y, plate().displayWidth]).toEqual([325, 4, 150]);
    expect(words().displayWidth).toBeLessThanOrEqual(150 - 53);
    hud.setRally(0);
    expect([plate().visible, words().visible]).toEqual([false, false]);
  });

  it('names each side under its score, YOU on the left and AI on the right, in the muted silver', () => {
    const { scene, shown } = fakeScene({ key: 'GameScene' });
    createHud(scene);
    const side = (text: string) => shown('Text').find((t) => t.text === text)!;
    expect([side('YOU').x, side('YOU').y, side('YOU').fontSize, side('YOU').colour]).toEqual([200, 56, 8, '#6EA16E']);
    expect([side('AI').x, side('AI').y, side('AI').fontSize, side('AI').colour]).toEqual([600, 56, 8, '#6EA16E']);
  });

  it('lays active power-ups in a row from x12 at y418: a 24 px slot, the power-up\'s own picture and its 10 px timer bar', () => {
    const { scene, shown } = pongScene();
    const hud = createHud(scene);
    hud.setPowerUps([{ type: 'bigger_paddle', left: 1 }, { type: 'slower_ball', left: 0.5 }], 0);
    const slots = shown('Image').filter((o) => o.frame === 'slot.normal');
    expect(slots.map((o) => [o.x, o.y, o.displayWidth, o.displayHeight])).toEqual([[24, 430, 24, 24], [164, 430, 24, 24]]);
    const pictures = (shown('Image') as Pictured[]).filter((o) => o.texture?.startsWith('powerup_'));
    expect(pictures.map((o) => [o.texture, o.x, o.y, o.displayWidth])).toEqual([['powerup_bigger_paddle', 24, 430, 18], ['powerup_slower_ball', 164, 430, 18]]);
    const [frame, fill] = shown('Image').filter((o) => o.frame?.startsWith('bar.energy'));
    expect([frame.x, frame.y, frame.displayHeight]).toEqual([40, 425, 10]);
    expect(fill.crop?.w).toBe(fill.width);
    const second = shown('Image').filter((o) => o.frame === 'bar.energy.full')[1];
    expect(second.crop?.w).toBeCloseTo(second.width * 0.5);
  });

  it('blinks a power-up in its last 2 of 10 seconds, so its end never comes as a surprise', () => {
    const { scene, shown } = pongScene();
    const hud = createHud(scene);
    // 0.6 + 0.4 * sin(time * 0.012) is lowest at 3pi/2
    const low = (3 * Math.PI) / 2 / 0.012;
    const row = () => shown('Image').filter((o) => o.frame === 'slot.normal' || o.frame === 'bar.energy.full');
    hud.setPowerUps([{ type: 'score_multiplier', left: 0.5 }], low);
    expect(row().map((o) => o.alpha)).toEqual([1, 1]);
    hud.setPowerUps([{ type: 'score_multiplier', left: 0.15 }], low);
    for (const o of row()) expect(o.alpha).toBeCloseTo(0.2);
  });

  it('says what a pickup does on one toast in the gap under RALLY, clear of both scores', () => {
    const { scene, shown } = pongScene();
    createHud(scene).say('bigger_paddle');
    const toast = shown('NineSlice').filter((o) => o.frame === 'plate')[1];
    const words = shown('Text').find((t) => t.depth === 151)!;
    expect(words.text).toBe('BIG PADDLE +50% 10s');
    expect(toast.y).toBeGreaterThanOrEqual(4 + 22.5);
    expect(toast.y + toast.displayHeight).toBeLessThanOrEqual(52);
    expect(toast.x + toast.displayWidth / 2).toBeCloseTo(400);
    // the 32 px scores reach x232 on the left and start at x568 on the right
    expect(toast.x).toBeGreaterThan(232);
    expect(toast.x + toast.displayWidth).toBeLessThan(568);
  });

  it('calls match point in amber for the player and in the danger red for the AI', () => {
    const said = (saying: 'matchPoint' | 'aiMatchPoint') => {
      const { scene, shown } = pongScene();
      createHud(scene).say(saying);
      const words = shown('Text').find((t) => t.depth === 151)!;
      return [words.text, words.colour, words.y];
    };
    expect(said('matchPoint')).toEqual(['MATCH POINT', '#FFAA00', 40]);
    expect(said('aiMatchPoint')).toEqual(['AI MATCH POINT', '#FF3366', 40]);
  });

  it('puts the result on the same toast for 1000 ms, mint for the win and the danger red for the loss', () => {
    const said = (saying: 'win' | 'loss') => {
      const { scene, shown, advance } = pongScene();
      createHud(scene).say(saying);
      const words = shown('Text').find((t) => t.depth === 151)!;
      const seen = [words.text, words.colour, words.y];
      advance(999);
      const stillUp = !words.destroyed;
      advance(1);
      return [...seen, stillUp, words.destroyed];
    };
    expect(said('win')).toEqual(['YOU WIN', '#00FFAA', 40, true, true]);
    expect(said('loss')).toEqual(['AI WINS', '#FF3366', 40, true, true]);
  });

  it('cuts any news showing so the result is never queued behind it', () => {
    const { scene, shown } = pongScene();
    const hud = createHud(scene);
    hud.say('bigger_paddle');
    hud.say('win');
    expect(shown('Text').filter((t) => t.depth === 151 && !t.destroyed).map((t) => t.text)).toEqual(['YOU WIN']);
  });
});
