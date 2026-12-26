import { describe, expect, it } from 'vitest';
import { dress, jeans, shirt, tee, tie } from '../test-utils.tsx';
import { stageNotes } from './stageNotes.ts';

describe('stageNotes', () => {
  it('has no notes for a complete outfit', () => {
    expect(stageNotes([shirt, tie, jeans], {})).toEqual([]);
    expect(stageNotes([dress], {})).toEqual([]);
  });
  it('explains a tie that is not drawn', () => {
    expect(stageNotes([tee, tie, jeans], {})).toEqual(['Add a shirt to show the tie.']);
    expect(stageNotes([tee, shirt, tie, jeans], { shirt: 'open' })).toEqual(['Button the shirt to show the tie.']);
  });
  it('explains the plain clothes', () => {
    expect(stageNotes([jeans], {})[0]).toMatch(/^The plain gray top stands in/);
    expect(stageNotes([tie], {})[0]).toMatch(/^The plain gray top and trousers stand in/);
  });
});
