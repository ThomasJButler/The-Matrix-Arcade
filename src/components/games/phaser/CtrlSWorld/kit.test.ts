import { describe, it, expect } from 'vitest';
import { keyHintCopy } from './kit';

describe('the key hint every CTRL-S screen shows', () => {
  it('writes each key in capitals then its action, two spaces between pairs', () => {
    expect(keyHintCopy([['esc', 'exit'], ['p', 'pause'], ['m', 'mute']])).toBe('ESC exit  P pause  M mute');
  });
});
