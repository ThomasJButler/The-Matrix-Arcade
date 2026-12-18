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
