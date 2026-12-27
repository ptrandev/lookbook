import { describe, expect, it } from 'vitest';
import { cardigan, chinos, closet, dress, glasses, jacket, jeans, shirt, tee } from '../test-utils.tsx';
import {
  addLayer,
  movePiece,
  buttonUp,
  openCollar,
  rollSleeves,
  openSaved,
  outfitOfPhoto,
  removePiece,
  styleName,
  stylesFor,
  togglePiece,
  wearStyle,
} from './outfit.ts';

const outfit = { picked: ['tee', 'shirt', 'jeans'], tucked: { shirt: 'full' } };

describe('togglePiece', () => {
  it('replaces the piece in the same slot', () => {
    expect(togglePiece(outfit, chinos, closet)).toEqual({
      picked: ['tee', 'shirt', 'chinos'],
      tucked: { shirt: 'full' },
      message: 'Swapped Demo jeans, blue for Demo chinos, blue.',
    });
  });
  it('keeps the tuck style of the replaced piece', () => {
    const other = { ...shirt, id: 'other' };
    expect(togglePiece(outfit, other, closet).tucked).toEqual({ other: 'full' });
    expect(togglePiece(outfit, { ...other, styles: ['out'] }, closet).tucked).toEqual({});
  });
  it('removes a piece that is in the outfit', () => {
    expect(togglePiece(outfit, shirt, closet)).toMatchObject({ picked: ['tee', 'jeans'], tucked: {} });
  });
});

describe('addLayer', () => {
  it('inserts a top by its rank', () => {
    expect(addLayer({ picked: ['tee', 'jacket'], tucked: {} }, cardigan, closet).picked).toEqual([
      'tee',
      'cardigan',
      'jacket',
    ]);
  });
  it('replaces trousers with a dress', () => {
    expect(addLayer({ picked: ['jeans'], tucked: {} }, dress, closet)).toMatchObject({
      picked: ['dress'],
      message: 'Swapped Demo jeans for Demo dress.',
    });
  });
});

describe('movePiece', () => {
  it('swaps two layers', () => {
    expect(movePiece(outfit, tee, 1, closet)).toMatchObject({
      picked: ['shirt', 'tee', 'jeans'],
      message: 'Demo tee is now over Demo shirt.',
    });
    expect(movePiece(outfit, shirt, -1, closet).message).toBe('Demo shirt is now under Demo tee.');
  });
  it('changes nothing at the end', () => {
    expect(movePiece(outfit, shirt, 1, closet)).toMatchObject({ picked: outfit.picked, message: '' });
  });
});

describe('wearStyle', () => {
  const layers = { picked: ['tee', 'shirt'], tucked: { shirt: 'full+collar' } };
  it('untucks the layers over an untucked one', () => {
    expect(wearStyle(layers, tee, 'out', 'Untucked', closet)).toMatchObject({
      tucked: { tee: 'out', shirt: 'out+collar' },
      message: 'Demo tee: untucked.',
    });
  });
  it('keeps the collar', () => {
    expect(wearStyle(layers, shirt, 'front', 'Front tuck', closet)).toMatchObject({
      tucked: { shirt: 'front+collar' },
      message: 'Demo shirt: front tuck, with the layers under it tucked in.',
    });
  });
  it('does not change the layers over a jacket', () => {
    const over = { picked: ['jacket', 'cardigan'], tucked: { cardigan: 'full' } };
    expect(wearStyle(over, jacket, 'open', 'Open', closet).tucked).toEqual({ cardigan: 'full', jacket: 'open' });
  });
});

describe('openCollar', () => {
  it('changes the collar only', () => {
    expect(openCollar(outfit, shirt, true, closet)).toMatchObject({
      tucked: { shirt: 'full+collar' },
      message: 'Demo shirt: open collar.',
    });
    expect(openCollar(outfit, shirt, false, closet).message).toBe('Demo shirt: buttoned collar.');
  });
});

describe('rollSleeves', () => {
  const layers = { picked: ['tee', 'shirt', 'cardigan'], tucked: { cardigan: 'out+sleeves+bottom1' } };
  it('rolls the sleeves of one top', () => {
    expect(rollSleeves(outfit, shirt, true, closet).message).toBe('Demo shirt: sleeves rolled.');
  });
  it('lets the sleeves of the layers over it down too', () => {
    expect(rollSleeves(layers, shirt, false, closet)).toMatchObject({
      tucked: { shirt: 'out', cardigan: 'out+bottom1' },
      message: 'Demo shirt: sleeves down.',
    });
  });
});

describe('buttonUp', () => {
  const layers = { picked: ['tee', 'cardigan'], tucked: { cardigan: 'out+sleeves' } };
  it('opens and closes buttons and keeps the sleeves', () => {
    const open = buttonUp(layers, cardigan, 'bottom2', closet);
    expect(open).toMatchObject({
      tucked: { cardigan: 'out+sleeves+bottom2' },
      message: 'Demo cardigan: bottom 2 open.',
    });
    expect(buttonUp(open, cardigan, '', closet)).toMatchObject({
      tucked: { cardigan: 'out+sleeves' },
      message: 'Demo cardigan: all buttoned.',
    });
  });
});

describe('openSaved', () => {
  const saved = { name: 'Office', ids: ['shirt', 'tee', 'glasses', 'deleted'], tucked: {} };
  it('keeps the layer order of a saved outfit', () => {
    expect(openSaved(saved, closet, true)).toEqual({ picked: ['shirt', 'tee'], tucked: {}, message: 'Opened Office.' });
  });
  it('sorts the layers of a daily pick', () => {
    expect(openSaved(saved, closet, false).picked).toEqual(['tee', 'shirt']);
  });
});

describe('outfitOfPhoto', () => {
  it('tucks in the tops that the photo names', () => {
    const photo = { file: '1.jpg', ids: ['tee'], likely: ['jeans'], tucked: ['tee'], other: [] };
    expect(outfitOfPhoto(photo)).toMatchObject({ ids: ['tee', 'jeans'], tucked: { tee: 'full' } });
  });
});

describe('styles', () => {
  const names = { out: 'Untucked', full: 'Full tuck' };
  it('has other names for jackets and dresses', () => {
    expect(styleName(jacket, 'mid', names)).toBe('Half zipped');
    expect(styleName({ ...jacket, part: { ...jacket.part, k: 'coach' } }, 'mid', names)).toBe('Half snapped');
    expect(styleName({ ...jacket, part: { ...jacket.part, k: 'blazer' } }, 'out', names)).toBe('Buttoned');
    expect(styleName(dress, 'out', names)).toBe('Closed');
    expect(styleName(tee, 'out', names)).toBe('Untucked');
    expect(styleName(tee, 'new', names)).toBe('new');
  });
  it('offers no tucks over a dress', () => {
    expect(stylesFor(cardigan, [dress, cardigan])).toEqual(['out', 'open', 'roll']);
    expect(stylesFor(cardigan, [tee, cardigan])).toEqual(cardigan.styles);
  });
});

describe('removePiece', () => {
  it('leaves pieces that are not in the outfit alone', () => {
    expect(removePiece(outfit, glasses).picked).toEqual(outfit.picked);
    expect(removePiece(outfit, jeans).message).toBe('Removed Demo jeans.');
  });
});
