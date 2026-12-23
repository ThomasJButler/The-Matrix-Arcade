import type Phaser from 'phaser';
import atlas from '../../../../public/assets/skin/ui.json';

type Listener = (...args: unknown[]) => void;

interface AtlasFrame {
  frame: { w: number; h: number };
  scale9Borders?: { x: number; y: number; w: number; h: number };
  segments?: number[];
}

const frames = atlas.frames as Record<string, AtlasFrame>;

const frameSize = (name: string): { w: number; h: number } => {
  const found = frames[name];
  if (!found) throw new Error(`fake scene: ui.json has no frame ${name}`);
  return found.frame;
};

// enough of a Phaser game object to watch what the layer draws
export class FakeObject {
  x: number;
  y: number;
  width = 0;
  height = 0;
  scaleX = 1;
  scaleY = 1;
  originX = 0.5;
  originY = 0.5;
  visible = true;
  alpha = 1;
  depth = 0;
  frame?: string;
  texture?: string;
  crop?: { x: number; y: number; w: number; h: number };
  text = '';
  fontSize = 0;
  colour?: string;
  fill?: number;
  stroke?: { width: number; colour: number };
  children: FakeObject[] = [];
  interactive = false;
  destroyed = false;
  private listeners = new Map<string, Listener[]>();

  constructor(readonly type: string, x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  get displayWidth(): number {
    return this.width * this.scaleX;
  }

  get displayHeight(): number {
    return this.height * this.scaleY;
  }

  setOrigin(x: number, y = x): this {
    this.originX = x;
    this.originY = y;
    return this;
  }

  setScale(x: number, y = x): this {
    this.scaleX = x;
    this.scaleY = y;
    return this;
  }

  setSize(w: number, h: number): this {
    this.width = w;
    this.height = h;
    return this;
  }

  setDisplaySize(w: number, h: number): this {
    this.scaleX = w / this.width;
    this.scaleY = h / this.height;
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setX(x: number): this {
    this.x = x;
    return this;
  }

  setVisible(v: boolean): this {
    this.visible = v;
    return this;
  }

  setAlpha(a: number): this {
    this.alpha = a;
    return this;
  }

  setDepth(d: number): this {
    this.depth = d;
    return this;
  }

  setFrame(name: string): this {
    const { w, h } = frameSize(name);
    this.frame = name;
    this.width = w;
    this.height = h;
    this.scaleX = 1;
    this.scaleY = 1;
    return this;
  }

  setCrop(x: number, y: number, w: number, h: number): this {
    this.crop = { x, y, w, h };
    return this;
  }

  setText(text: string): this {
    this.text = text;
    this.width = text.length * this.fontSize;
    return this;
  }

  setColor(colour: string): this {
    this.colour = colour;
    return this;
  }

  setFillStyle(colour: number): this {
    this.fill = colour;
    return this;
  }

  setStrokeStyle(width: number, colour: number): this {
    this.stroke = { width, colour };
    return this;
  }

  add(children: FakeObject | FakeObject[]): this {
    this.children.push(...(Array.isArray(children) ? children : [children]));
    return this;
  }

  setInteractive(): this {
    this.interactive = true;
    return this;
  }

  disableInteractive(): this {
    this.interactive = false;
    return this;
  }

  on(event: string, fn: Listener): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), fn]);
    return this;
  }

  once(event: string, fn: Listener): this {
    return this.on(event, fn);
  }

  emit(event: string, ...args: unknown[]): boolean {
    for (const fn of this.listeners.get(event) ?? []) fn(...args);
    return true;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const child of this.children) child.destroy();
    this.emit('destroy');
  }
}

export interface FakeSceneOptions {
  renderer?: 'webgl' | 'canvas';
  width?: number;
  height?: number;
  key?: string;
}

export const fakeScene = ({ renderer = 'webgl', width = 800, height = 450, key = 'GameOverScene' }: FakeSceneOptions = {}) => {
  const made: FakeObject[] = [];
  const events = new FakeObject('EventEmitter', 0, 0);
  let now = 0;
  let timers: { at: number; fn: () => void }[] = [];
  const keep = <T extends FakeObject>(object: T): T => {
    made.push(object);
    return object;
  };

  const add = {
    nineslice: (x: number, y: number, _key: string, frame: string, w: number, h: number) => {
      const object = keep(new FakeObject('NineSlice', x, y));
      object.frame = frame;
      const size = frameSize(frame);
      const three = frames[frame]?.scale9Borders?.h === size.h;
      return object.setSize(w, three ? size.h : h);
    },
    image: (x: number, y: number, key: string, frame?: string) => {
      const object = keep(new FakeObject('Image', x, y));
      object.texture = key;
      // a game's own texture is not in ui.json; 32 px stands in for its size
      return frame ? object.setFrame(frame) : object.setSize(32, 32);
    },
    rectangle: (x: number, y: number, w: number, h: number, fill?: number) => {
      const object = keep(new FakeObject('Rectangle', x, y)).setSize(w, h);
      object.fill = fill;
      return object;
    },
    text: (x: number, y: number, text: string, style: { fontSize?: string; color?: string }) => {
      const object = keep(new FakeObject('Text', x, y));
      object.fontSize = parseInt(style.fontSize ?? '16', 10);
      object.colour = style.color;
      return object.setText(text);
    },
    container: (x: number, y: number, children: FakeObject[] = []) => keep(new FakeObject('Container', x, y)).add(children),
  };

  const filters: Record<string, number> = {};
  const loaded: string[][] = [];
  const scene = {
    add,
    load: { atlas: (...args: string[]) => { loaded.push(args); } },
    events,
    renderer: { type: renderer === 'webgl' ? 2 : 1 },
    scale: { width, height },
    game: { config: { width, height } },
    sys: { settings: { key } },
    textures: {
      exists: (name: string) => name === 'ui',
      get: (name: string) => ({ setFilter: (mode: number) => { filters[name] = mode; } }),
      getFrame: (_name: string, frame: string) => {
        const found = frames[frame];
        return found && { width: found.frame.w, height: found.frame.h, customData: found };
      },
    },
    time: {
      delayedCall: (ms: number, fn: () => void) => {
        timers.push({ at: now + ms, fn });
        return { remove: () => { timers = timers.filter((t) => t.fn !== fn); } };
      },
    },
  };

  return {
    scene: scene as unknown as Phaser.Scene,
    made,
    filters,
    loaded,
    shown: (type: string) => made.filter((o) => o.type === type && !o.destroyed),
    shutdown: () => events.emit('shutdown'),
    advance: (ms: number) => {
      now += ms;
      const due = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      for (const t of due) t.fn();
    },
  };
};
