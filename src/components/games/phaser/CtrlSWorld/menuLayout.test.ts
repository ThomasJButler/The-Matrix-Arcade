import { describe, it, expect } from 'vitest';
import { stackMenu } from './menuLayout';

describe('laying out the CTRL-S menu', () => {
  it('stacks the title, the pitch and the stats straight above the start button, as one block', () => {
    expect(stackMenu(450, 6)).toEqual({ titleTopY: 168, subtitleY: 330, taglineY: 358, statsY: 398 });
  });
});
