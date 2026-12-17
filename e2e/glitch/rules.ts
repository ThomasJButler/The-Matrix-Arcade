export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// what window.__UI_ELEMENTS__ holds for each kit part on screen
export interface Part {
  scene: string;
  name: string;
  part: string;
  bounds: Box;
  textWidth: number;
  innerWidth: number;
}

export interface Words {
  scene: string;
  text: string;
  bounds: Box;
}

// half a pixel of slack for sub-pixel bounds
const SLACK = 0.5;
// two lines sharing this many rows are on the same line
const TEXT_OVERLAP = 2;
// a glyph can ink past its box, so boxes this close print over each other
const TEXT_GAP = 2;

const overlap = (a: Box, b: Box): number => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > SLACK && h > SLACK ? w * h : 0;
};

const holds = (outer: Box, inner: Box): boolean =>
  inner.x >= outer.x - SLACK && inner.y >= outer.y - SLACK
  && inner.x + inner.w <= outer.x + outer.w + SLACK && inner.y + inner.h <= outer.y + outer.h + SLACK;

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
// a score changes run to run, so a fault names it by its shape
const named = (text: string): string => oneLine(text).replace(/\d+/g, '#');

// a kit part outside the canvas, two parts crossing, text wider than its part
export const partFaults = (parts: Part[], canvas: { w: number; h: number }): string[] => {
  const faults: string[] = [];
  const whole: Box = { x: 0, y: 0, w: canvas.w, h: canvas.h };
  for (const p of parts) {
    if (!holds(whole, p.bounds)) faults.push(`part outside the canvas in ${p.scene}: ${p.name}`);
    if (p.textWidth > p.innerWidth + SLACK) faults.push(`text wider than its part in ${p.scene}: ${p.name}`);
  }
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
    if (a.scene !== b.scene || !overlap(a.bounds, b.bounds)) return;
    // a button on a dialog sits inside it, which is the point
    if (holds(a.bounds, b.bounds) || holds(b.bounds, a.bounds)) return;
    faults.push(`parts overlap in ${a.scene}: ${a.name} and ${b.name}`);
  }));
  return faults;
};

// one line of text printed over or against another; a glow copy is fine
export const wordFaults = (words: Words[]): string[] => {
  const faults: string[] = [];
  const sorted = [...words].sort((a, b) => a.bounds.y - b.bounds.y || a.bounds.x - b.bounds.x);
  sorted.forEach((a, i) => sorted.slice(i + 1).forEach((b) => {
    if (a.scene !== b.scene || oneLine(a.text) === oneLine(b.text)) return;
    const w = Math.min(a.bounds.x + a.bounds.w, b.bounds.x + b.bounds.w) - Math.max(a.bounds.x, b.bounds.x);
    const h = Math.min(a.bounds.y + a.bounds.h, b.bounds.y + b.bounds.h) - Math.max(a.bounds.y, b.bounds.y);
    if (w <= -TEXT_GAP || h < TEXT_OVERLAP) return;
    faults.push(`text over text in ${a.scene}: "${named(a.text)}" and "${named(b.text)}"`);
  }));
  return faults;
};
