export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1;

// fit means centred both ways and touching the frame on one axis
export const fitsFrame = (canvas: Box, frame: Box): boolean =>
  near(canvas.x + canvas.width / 2, frame.x + frame.width / 2) &&
  near(canvas.y + canvas.height / 2, frame.y + frame.height / 2) &&
  (near(canvas.width, frame.width) || near(canvas.height, frame.height));

// a pixel or less is a nudge nobody can see, not the frame moving
export const sameBox = (a: Box, b: Box): boolean =>
  near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height);
