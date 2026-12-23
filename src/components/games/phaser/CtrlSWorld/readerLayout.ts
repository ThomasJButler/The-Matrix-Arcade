import { LAYOUT } from './config';

export interface ReaderBlockParts {
  sigilHeight?: number;
  textHeight: number;
  artHeight?: number;
}

export interface ReaderBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ReaderBlockPlace {
  top: number;
  sigilY?: number;
  textY: number;
  artY?: number;
  bottom: number;
  // the brackets hold the words alone; the sigil and the art sit outside
  frame: ReaderBox;
}

// the brackets, and the glyphs kept off the block, stand this far out
export const BLOCK_PAD = 12;

// where the reader puts one passage, measured before it types
export const placeReaderBlock = (parts: ReaderBlockParts): ReaderBlockPlace => {
  const gap = LAYOUT.BLOCK_GAP;
  const sigil = parts.sigilHeight ? parts.sigilHeight + gap : 0;
  const art = parts.artHeight ? gap + parts.artHeight : 0;
  const total = sigil + parts.textHeight + art;
  const top = Math.max(LAYOUT.BLOCK_TOP_MIN, Math.round(LAYOUT.BLOCK_CENTRE_Y - total / 2));
  const textY = top + sigil;
  return {
    top,
    sigilY: parts.sigilHeight ? top : undefined,
    textY,
    artY: parts.artHeight ? textY + parts.textHeight + gap : undefined,
    bottom: top + total,
    frame: {
      x: LAYOUT.BODY_TEXT_X - BLOCK_PAD,
      y: Math.round(textY) - BLOCK_PAD,
      w: LAYOUT.BODY_TEXT_WIDTH + BLOCK_PAD * 2,
      h: Math.round(parts.textHeight) + BLOCK_PAD * 2,
    },
  };
};

// the passage's own lines, cut to what has typed, so no word jumps a line
export const cutToTyped = (lines: string[], shown: string): string => {
  let out = '';
  let from = 0;
  for (const line of lines) {
    if (from >= shown.length) break;
    out += (from > 0 ? '\n' : '') + shown.slice(from, from + line.length);
    from += line.length;
  }
  return out;
};
