import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAIN_ROWS,
  NAV_ROWS,
  NUMPAD_KEYS,
  expectedKeysForChar,
  fingerIndexForChar,
  getAllAnsi104Keys,
} from './keyboardLayout';

test('ANSI 104 main block has exact 15.0u width on every row including Function row', () => {
  MAIN_ROWS.forEach((row, rowIndex) => {
    const sum = row.reduce((acc, item) => acc + item.width, 0);
    assert.equal(
      Math.round(sum * 100) / 100,
      15,
      `Row ${rowIndex} expected 15u, got ${sum}u`,
    );
  });
});

test('ANSI 104 nav cluster has exact 3.0u width on every row', () => {
  NAV_ROWS.forEach((row, rowIndex) => {
    const sum = row.reduce((acc, item) => acc + item.width, 0);
    assert.equal(sum, 3, `Nav row ${rowIndex} expected 3u, got ${sum}u`);
  });
});

test('ANSI 104 contains exactly 104 unique keys with F, J, and Numpad5 homing bars', () => {
  const allKeys = getAllAnsi104Keys();
  assert.equal(allKeys.length, 104);
  assert.equal(NUMPAD_KEYS.length, 17);

  const codes = new Set(allKeys.map((k) => k.code));
  assert.equal(codes.size, 104, 'All 104 key codes must be unique');

  const homingCodes = allKeys
    .filter((k) => k.homing)
    .map((k) => k.code)
    .sort();
  assert.deepEqual(homingCodes, ['KeyF', 'KeyJ', 'Numpad5']);
});

test('expectedKeysForChar resolves lowercase, uppercase with opposite-hand shift, and symbols', () => {
  assert.deepEqual(expectedKeysForChar('a'), { primaryCode: 'KeyA', shiftCode: null });
  assert.deepEqual(expectedKeysForChar(' '), { primaryCode: 'Space', shiftCode: null });
  // 'A' is left-hand pinky -> should highlight ShiftRight
  assert.deepEqual(expectedKeysForChar('A'), { primaryCode: 'KeyA', shiftCode: 'ShiftRight' });
  // 'J' is right-hand index -> should highlight ShiftLeft
  assert.deepEqual(expectedKeysForChar('J'), { primaryCode: 'KeyJ', shiftCode: 'ShiftLeft' });
  // '(' is Shift + 9 (right ring finger) -> ShiftLeft
  assert.deepEqual(expectedKeysForChar('('), { primaryCode: 'Digit9', shiftCode: 'ShiftLeft' });
});

test('fingerIndexForChar assigns correct fingers for home row and space', () => {
  assert.equal(fingerIndexForChar('a'), 0);
  assert.equal(fingerIndexForChar('f'), 3);
  assert.equal(fingerIndexForChar('j'), 4);
  assert.equal(fingerIndexForChar(';'), 7);
  assert.equal(fingerIndexForChar(' '), 8);
});
