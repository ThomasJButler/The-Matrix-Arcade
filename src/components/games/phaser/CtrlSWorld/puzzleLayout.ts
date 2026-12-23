// one-line options keep the 26 px pitch they had: 11 px of text, then this
const OPTION_GAP = 15;

// where each answer option starts, down from the first
export const stackOptions = (heights: number[]): number[] => {
  let next = 0;
  return heights.map((height) => {
    const top = next;
    next += height + OPTION_GAP;
    return top;
  });
};

export interface PuzzleDialogPlace {
  top: number;
  height: number;
  attemptsY: number;
  hintY: number;
  keysY: number;
}

// attempts sit this far under the answers, then the hint and the keys
const ATTEMPTS_BELOW = 26;
const HINT_BELOW = 42;
const KEYS_BELOW = 82;
// the keys line, and the kit's 20 px bottom edge under it
const PANEL_BELOW = 110;

// a dialog cut to its puzzle and centred; answersEnd is from its own top
export const placePuzzleDialog = (answersEnd: number, canvasHeight: number): PuzzleDialogPlace => {
  const end = Math.round(answersEnd);
  const height = end + PANEL_BELOW;
  const top = Math.round((canvasHeight - height) / 2);
  return { top, height, attemptsY: top + end + ATTEMPTS_BELOW, hintY: top + end + HINT_BELOW, keysY: top + end + KEYS_BELOW };
};
