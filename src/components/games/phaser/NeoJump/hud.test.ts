import { describe, expect, it } from 'vitest';
import { FakeObject, fakeScene } from '@/lib/phaser/ui/fake-scene';
import { createHud, HUD_DEPTH, pin, type HudState } from './hud';

type Pictured = FakeObject & { setTexture?: (key: string) => FakeObject; pinned?: boolean };

// the fake draws atlas frames only; the game's own textures stand in at 32 px
const neoScene = () => {
  const fake = fakeScene({ key: 'GameScene', width: 400, height: 600 });
  const scene = fake.scene as unknown as { children: { list: FakeObject[] }; add: Record<string, unknown> };
  scene.children = { list: fake.made };
  const add = scene.add as { image: (x: number, y: number, key: string, frame?: string) => Pictured; rectangle: (x: number, y: number, w: number, h: number, fill?: number) => FakeObject };
  const atlas = add.image;
  add.image = (x, y, key, frame) => {
    if (key === 'ui') return atlas(x, y, key, frame);
    const own = Object.assign(new FakeObject('Image', x, y), { texture: key }) as Pictured;
    own.setSize(32, 32);
    own.setTexture = (next: string) => { own.texture = next; return own; };
    fake.made.push(own);
    return own;
  };
  return { ...fake, scene: fake.scene };
};

// the fake has no scroll factor; this one remembers it
Object.assign(FakeObject.prototype, {
  setScrollFactor(this: Pictured, factor: number) {
    this.pinned = factor === 0;
    return this;
  },
});

const rest: HudState = { altitude: 0, score: 0, fuel: 1, shield: 0, fall: 0, time: 0 };

describe('Neo Jump HUD', () => {
  it('puts ALT and SCORE on plates down the left of the top band, filled when made', () => {
    const { scene, shown } = neoScene();
    createHud(scene);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate');
    expect(plates.slice(0, 2).map((o) => [o.x, o.y, o.displayWidth])).toEqual([[6, 4, 160], [6, 29, 176]]);
    expect(shown('Text').slice(0, 2).map((t) => t.text)).toEqual(['ALT 0M', 'SCORE 0']);
    for (const p of plates.slice(0, 2)) expect(p.y + p.displayHeight).toBeLessThanOrEqual(52);
  });

  it('fits the widest height and score inside the slashes', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    hud.update({ ...rest, altitude: 99999, score: 999999 });
    const [alt, score] = shown('Text');
    expect([alt.text, score.text]).toEqual(['ALT 99999M', 'SCORE 999999']);
    expect(alt.displayWidth).toBeLessThanOrEqual(160 - 53);
    expect(score.displayWidth).toBeLessThanOrEqual(176 - 53);
  });

  it('pins everything it makes to the camera, the bars the shield makes later too', () => {
    const { scene, made } = neoScene();
    const hud = createHud(scene);
    hud.update({ ...rest, shield: 1 });
    for (const o of made) expect((o as Pictured).pinned, `${o.type} ${o.frame ?? o.text}`).toBe(true);
  });

  it('shows the tank as a bar that drains, and empty when it is empty', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    const fill = () => shown('Image').find((o) => o.frame === 'bar.energy.full')!;
    expect(fill().crop!.w).toBe(fill().width);
    hud.update({ ...rest, fuel: 0.5 });
    expect(fill().crop!.w).toBeCloseTo(fill().width * 0.5);
    hud.update({ ...rest, fuel: 0 });
    expect(fill().crop!.w).toBe(0);
  });

  it('blinks the tank below 30%, steadily, and says EMPTY in the error colour at none', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    const fill = () => shown('Image').find((o) => o.frame === 'bar.energy.full')!;
    const label = () => shown('Text').find((t) => t.text === 'JETPACK' || t.text === 'EMPTY')!;
    hud.update({ ...rest, fuel: 0.31, time: 0 });
    expect(fill().alpha).toBe(1);
    expect(label().colour).toBe('#00FF00');
    // twice a second: alpha stays between 0.2 and 1 and never drops to nothing
    const seen: number[] = [];
    for (let t = 0; t < 1000; t += 20) {
      hud.update({ ...rest, fuel: 0.2, time: t });
      seen.push(fill().alpha);
    }
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0.2);
    expect(Math.max(...seen)).toBeLessThanOrEqual(1);
    expect(new Set(seen.map((a) => a.toFixed(2))).size).toBeGreaterThan(10);
    expect(label().colour).toBe('#FF3366');
    hud.update({ ...rest, fuel: 0 });
    expect(label().text).toBe('EMPTY');
  });

  it('adds a draining shield bar while shielded, blinks it in the last 30%, and takes it away after', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    const bars = () => shown('Image').filter((o) => o.frame === 'bar.energy.frame');
    expect(bars()).toHaveLength(1);
    hud.update({ ...rest, shield: 0.6 });
    expect(bars()).toHaveLength(2);
    const shieldFill = () => shown('Image').filter((o) => o.frame === 'bar.energy.full')[1];
    expect(shieldFill().crop!.w).toBeCloseTo(shieldFill().width * 0.6);
    expect(shieldFill().alpha).toBe(1);
    hud.update({ ...rest, shield: 0.2, time: 100 });
    expect(shieldFill().alpha).toBeLessThan(1);
    hud.update({ ...rest, shield: 0 });
    expect(bars()).toHaveLength(1);
  });

  it('keeps the right column off the plates and inside the canvas, the shield row under the tank', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    hud.update({ ...rest, shield: 1 });
    const frames = shown('Image').filter((o) => o.frame === 'bar.energy.frame');
    const [fuel, shield] = frames.map((o) => [o.x, o.y, o.x + o.displayWidth, o.y + o.displayHeight]);
    expect(fuel[2]).toBeLessThanOrEqual(400);
    expect(shield[2]).toBeLessThanOrEqual(400);
    expect(shield[1]).toBeGreaterThanOrEqual(fuel[3] + 8);
    const plates = shown('NineSlice').filter((o) => o.frame === 'plate').slice(0, 2);
    for (const p of plates) expect(p.x + p.displayWidth).toBeLessThanOrEqual(fuel[0]);
  });

  it('says one thing at a time on one plate built once, and hides it when its time is up', () => {
    const { scene, shown, advance } = neoScene();
    const hud = createHud(scene);
    const before = shown('Text').length;
    const news = shown('NineSlice').filter((o) => o.frame === 'plate')[2];
    expect(news.visible).toBe(false);
    hud.say('FUEL +50', '#FFAA00', 1500, 'collectible_sprite_fuel');
    hud.say('BONUS +500', '#CCFFCC', 1500, 'collectible_sprite_score');
    expect(shown('Text')).toHaveLength(before);
    expect(news.visible).toBe(true);
    const line = shown('Text').find((t) => t.text === 'BONUS +500')!;
    expect([line.colour, line.visible]).toEqual(['#CCFFCC', true]);
    advance(1499);
    expect(news.visible).toBe(true);
    advance(2);
    expect(news.visible).toBe(false);
    expect(line.visible).toBe(false);
  });

  it('puts the news in the gap under the top band, inside the canvas, clear of the plates and bars', () => {
    const { scene, shown } = neoScene();
    createHud(scene);
    const news = shown('NineSlice').filter((o) => o.frame === 'plate')[2];
    expect(news.y).toBeGreaterThanOrEqual(52);
    expect(news.x).toBeGreaterThanOrEqual(0);
    expect(news.x + news.displayWidth).toBeLessThanOrEqual(400);
  });

  it('fits the longest news line inside the plate', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    for (const text of ['\u2190\u2192 MOVE \u2191 JETPACK', 'SPACE SHOOT P PAUSE', 'FALLING 50M', 'SHIELD GONE', 'BONUS +500']) {
      hud.say(text);
      const line = shown('Text').find((t) => t.text === text)!;
      expect(line.displayWidth, text).toBeLessThanOrEqual(250 - 53);
    }
  });

  it('warns of a long fall: nothing below half the limit, then the edge and the metres', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    const edge = () => shown('Rectangle')[0];
    hud.update({ ...rest, fall: 0.4 });
    expect(edge().visible).toBe(false);
    hud.update({ ...rest, fall: 0.6, time: 100 });
    expect(edge().visible).toBe(true);
    expect(edge().alpha).toBeGreaterThan(0);
    expect(shown('Text').some((t) => t.text === 'FALLING 30M' && t.colour === '#FF3366')).toBe(true);
    hud.update({ ...rest, fall: 0.9, time: 100 });
    expect(shown('Text').some((t) => t.text === 'FALLING 45M')).toBe(true);
    hud.update({ ...rest, fall: 0 });
    expect(edge().visible).toBe(false);
  });

  it('keeps the warning edge fainter than 0.4 so it never fills the foot with colour', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    for (let t = 0; t < 2000; t += 16) {
      hud.update({ ...rest, fall: 1, time: t });
      expect(shown('Rectangle')[0].alpha).toBeLessThanOrEqual(0.4);
    }
  });

  it('draws over the platforms the camera scrolls past', () => {
    const { scene, made } = neoScene();
    createHud(scene);
    for (const o of made.filter((m) => m.type !== 'Rectangle')) expect(o.depth).toBe(HUD_DEPTH);
  });

  it('makes five Text objects and the shield none, as the old HUD and its overlay made, so the seeded platform order holds', () => {
    const { scene, shown } = neoScene();
    const hud = createHud(scene);
    hud.update({ ...rest, shield: 1 });
    hud.say('FUEL +50');
    expect(shown('Text')).toHaveLength(5);
  });

  it('pin pins only what its function made', () => {
    const { scene, made } = neoScene();
    const before = new FakeObject('Image', 0, 0);
    made.push(before);
    pin(scene, () => { made.push(new FakeObject('Image', 1, 1)); });
    expect([(made[0] as Pictured).pinned, (made[1] as Pictured).pinned]).toEqual([undefined, true]);
  });
});
