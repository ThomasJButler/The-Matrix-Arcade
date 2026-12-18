import { LAYOUT } from './config';

export interface ReaderBlockParts {
  sigilHeight?: number;
  textHeight: number;
  artHeight?: number;
}

export interface ReaderBlockPlace {
  top: number;
  sigilY?: number;
  textY: number;
  artY?: number;
  bottom: number;
}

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
  };
};
