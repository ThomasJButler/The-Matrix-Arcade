import { describe, expect, it } from 'vitest';
import { fakeScene } from './fake-scene';
import { toast } from './toast';

describe('toast', () => {
  it('shows its text on a plate centred across the canvas at 0.38 of its height', () => {
    const { scene, shown } = fakeScene({ width: 800, height: 450 });
    toast(scene, { text: 'BULLET TIME' });
    const [back] = shown('NineSlice');
    const [text] = shown('Text');
    expect(back.frame).toBe('plate');
    expect(back.x + back.displayWidth / 2).toBeCloseTo(400);
    expect(back.y + back.displayHeight / 2).toBeCloseTo(450 * 0.38, 0);
    expect([text.text, text.colour, text.y]).toEqual(['BULLET TIME', '#00FF00', 450 * 0.38]);
    expect(text.x - text.displayWidth / 2).toBeGreaterThan(back.x);
    expect(text.x + text.displayWidth / 2).toBeLessThan(back.x + back.displayWidth);
  });

  it('centres on the x and y it is given', () => {
    const { scene, shown } = fakeScene({ width: 800, height: 450 });
    toast(scene, { text: 'BULLET TIME', x: 480, y: 14 });
    const [back] = shown('NineSlice');
    expect(back.x + back.displayWidth / 2).toBeCloseTo(480);
    expect(back.y + back.displayHeight / 2).toBeCloseTo(14);
  });

  it('shows one toast at a time; the next waits until the first has had its ms', () => {
    const { scene, shown, advance } = fakeScene();
    toast(scene, { text: 'WAVE COMPLETE', ms: 1500 });
    toast(scene, { text: 'BOSS INCOMING' });
    expect(shown('Text').map((t) => t.text)).toEqual(['WAVE COMPLETE']);
    advance(1499);
    expect(shown('Text').map((t) => t.text)).toEqual(['WAVE COMPLETE']);
    advance(1);
    expect(shown('Text').map((t) => t.text)).toEqual(['BOSS INCOMING']);
    advance(2000);
    expect(shown('Text')).toEqual([]);
  });

  it('starts clean after its scene shuts down, since Phaser reuses the scene and drops its timers', () => {
    const { scene, shown, shutdown } = fakeScene();
    toast(scene, { text: 'BULLET TIME' });
    toast(scene, { text: 'QUEUED' });
    shutdown();
    toast(scene, { text: 'WAVE 2' });
    expect(shown('Text').map((t) => t.text)).toContain('WAVE 2');
    expect(shown('Text').map((t) => t.text)).not.toContain('QUEUED');
  });

  it('draws as a plain rect under Canvas', () => {
    const { scene, shown } = fakeScene({ renderer: 'canvas' });
    toast(scene, { text: 'BOSS INCOMING', colour: '#FF3366' });
    expect(shown('NineSlice')).toEqual([]);
    const [rect] = shown('Rectangle');
    expect([rect.fill, rect.stroke]).toEqual([0x001400, { width: 2, colour: 0x00ff00 }]);
    expect(shown('Text')[0].colour).toBe('#FF3366');
  });

  it('draws its icon before the text, both inside the plate', () => {
    const { scene, shown } = fakeScene();
    toast(scene, { text: 'WAVE COMPLETE - HEALTH RESTORED', icon: 'medkit' });
    const [back] = shown('NineSlice');
    const [medkit] = shown('Image');
    const [text] = shown('Text');
    expect([medkit.frame, Math.round(medkit.displayWidth)]).toEqual(['icon.medkit', 16]);
    expect(medkit.x - medkit.displayWidth / 2).toBeGreaterThan(back.x);
    expect(medkit.x + medkit.displayWidth / 2).toBeLessThan(text.x - text.displayWidth / 2);
    expect(text.x + text.displayWidth / 2).toBeLessThan(back.x + back.displayWidth);
  });

  it('draws a game\'s own image in place of a kit icon, 16 px, before the text', () => {
    const { scene, shown } = fakeScene();
    toast(scene, { text: 'LASER FIRES 8s', image: 'powerup_laser' });
    const [back] = shown('NineSlice');
    const [laser] = shown('Image');
    const [text] = shown('Text');
    expect([laser.texture, Math.round(laser.displayWidth), Math.round(laser.displayHeight)]).toEqual(['powerup_laser', 16, 16]);
    expect(laser.x - laser.displayWidth / 2).toBeGreaterThan(back.x);
    expect(laser.x + laser.displayWidth / 2).toBeLessThan(text.x - text.displayWidth / 2);
  });

  it('cuts in when asked: the toast showing goes now, the queue is dropped, and the cut one has its full ms', () => {
    const { scene, shown, advance } = fakeScene();
    toast(scene, { text: 'PRESS B', ms: 1800 });
    toast(scene, { text: 'HIT THE PORTAL' });
    advance(500);
    toast(scene, { text: 'LEVEL 1 COMPLETE', ms: 2000, cut: true });
    expect(shown('Text').map((t) => t.text)).toEqual(['LEVEL 1 COMPLETE']);
    expect(shown('NineSlice')).toHaveLength(1);
    advance(1999);
    expect(shown('Text').map((t) => t.text)).toEqual(['LEVEL 1 COMPLETE']);
    advance(1);
    expect(shown('Text')).toEqual([]);
  });
});
