import { describe, it, expect } from 'vitest';
import { placePuzzleDialog, stackOptions } from './puzzleLayout';

describe('laying out a CTRL-S puzzle dialog', () => {
  it('puts each answer under the one before by its own height, so a wrapped one never runs into the next', () => {
    expect(stackOptions([11, 26, 11, 11])).toEqual([0, 26, 67, 93]);
  });

  it('cuts the dialog to a typed puzzle, its attempts line 26 px under the answer box', () => {
    // the prologue's puzzle: the box ends 181.01 px down the dialog
    expect(placePuzzleDialog(181.01, 600)).toEqual({ top: 155, height: 291, attemptsY: 362, hintY: 378, keysY: 418 });
  });

  it('leaves a four-option quiz the 364 px dialog it was measured at, rows and all', () => {
    expect(placePuzzleDialog(254.03, 600)).toEqual({ top: 118, height: 364, attemptsY: 398, hintY: 414, keysY: 454 });
  });
});
