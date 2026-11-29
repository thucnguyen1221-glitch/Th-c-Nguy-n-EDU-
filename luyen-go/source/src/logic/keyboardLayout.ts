export type KeyIconId =
  | 'backspace'
  | 'tab'
  | 'capslock'
  | 'shift'
  | 'enter'
  | 'win'
  | 'menu'
  | 'space'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-right';

export type KeyKind = 'alpha' | 'mod' | 'accent';

export interface KeyDef {
  code: string;
  label: string;
  shiftLabel?: string;
  width: number;
  kind: KeyKind;
  out?: string;
  shiftOut?: string;
  icon?: KeyIconId;
  homing?: boolean;
  align?: 'center' | 'left' | 'right' | 'dual';
  gridArea?: string;
}

export interface SpacerDef {
  spacer: true;
  width: number;
}

export type RowItem = KeyDef | SpacerDef;

export const FINGER_COLORS = [
  '#e879a0', // 0: Út trái
  '#f09454', // 1: Áp út trái
  '#d9b538', // 2: Giữa trái
  '#2db886', // 3: Trỏ trái
  '#4e93f0', // 4: Trỏ phải
  '#7c7cf2', // 5: Giữa phải
  '#b47cf0', // 6: Áp út phải
  '#e8728c', // 7: Út phải
  '#8c95a6', // 8: Ngón cái
] as const;

export const FINGER_NAMES = [
  'Ngón út trái',
  'Ngón áp út trái',
  'Ngón giữa trái',
  'Ngón trỏ trái',
  'Ngón trỏ phải',
  'Ngón giữa phải',
  'Ngón áp út phải',
  'Ngón út phải',
  'Ngón cái',
] as const;

const FINGER_GROUPS = [
  '`~1!qaz',
  '2@wsx',
  '3#edc',
  '4$5%rtfgvb',
  '6^7&yuhjnm',
  '8*ik,<',
  '9(ol.>',
  '0)-_=+p[{]}\\|;:\'"/?',
  ' ',
];

export function fingerIndexForChar(ch: string): number {
  if (!ch || ch.length !== 1) return -1;
  const lower = ch.toLowerCase();
  return FINGER_GROUPS.findIndex((group) => group.includes(lower));
}

export function fingerNameForChar(ch: string): string {
  const idx = fingerIndexForChar(ch);
  return idx >= 0 ? FINGER_NAMES[idx] : 'Ngón phù hợp';
}

const k = (
  code: string,
  label: string,
  width = 1,
  opts: Partial<Omit<KeyDef, 'code' | 'label' | 'width'>> = {},
): KeyDef => ({
  code,
  label,
  width,
  kind: opts.kind ?? 'alpha',
  ...opts,
});

const gap = (width: number): SpacerDef => ({ spacer: true, width });

const alphaRow = (chars: string, homingChars = ''): KeyDef[] =>
  Array.from(chars, (c) =>
    k(`Key${c.toUpperCase()}`, c.toUpperCase(), 1, {
      out: c,
      shiftOut: c.toUpperCase(),
      homing: homingChars.includes(c),
    }),
  );

const DIGIT_SHIFT: Record<string, string> = {
  '1': '!',
  '2': '@',
  '3': '#',
  '4': '$',
  '5': '%',
  '6': '^',
  '7': '&',
  '8': '*',
  '9': '(',
  '0': ')',
};

/**
 * Standardized ANSI 104 Main Block (exact 15.0u width on every single row).
 * Row 0 (Function): 1 + 1 + 4 + 0.5 + 4 + 0.5 + 4 = 15.0u
 * Row 1 (Numbers):  1 + 10 + 1 + 1 + 2            = 15.0u
 * Row 2 (QWERTY):   1.5 + 10 + 1 + 1 + 1.5        = 15.0u
 * Row 3 (Home):     1.75 + 9 + 1 + 1 + 2.25       = 15.0u
 * Row 4 (Shift):    2.25 + 7 + 1 + 1 + 1 + 2.75   = 15.0u
 * Row 5 (Bottom):   1.25*3 + 6.25 + 1.25*4        = 15.0u
 */
export const MAIN_ROWS: RowItem[][] = [
  [
    k('Escape', 'Esc', 1, { kind: 'accent' }),
    gap(1),
    k('F1', 'F1', 1, { kind: 'mod' }),
    k('F2', 'F2', 1, { kind: 'mod' }),
    k('F3', 'F3', 1, { kind: 'mod' }),
    k('F4', 'F4', 1, { kind: 'mod' }),
    gap(0.5),
    k('F5', 'F5', 1, { kind: 'alpha' }),
    k('F6', 'F6', 1, { kind: 'alpha' }),
    k('F7', 'F7', 1, { kind: 'alpha' }),
    k('F8', 'F8', 1, { kind: 'alpha' }),
    gap(0.5),
    k('F9', 'F9', 1, { kind: 'mod' }),
    k('F10', 'F10', 1, { kind: 'mod' }),
    k('F11', 'F11', 1, { kind: 'mod' }),
    k('F12', 'F12', 1, { kind: 'mod' }),
  ],
  [
    k('Backquote', '`', 1, { shiftLabel: '~', out: '`', shiftOut: '~', align: 'dual' }),
    ...Array.from('1234567890', (d) =>
      k(`Digit${d}`, d, 1, {
        shiftLabel: DIGIT_SHIFT[d],
        out: d,
        shiftOut: DIGIT_SHIFT[d],
        align: 'dual',
      }),
    ),
    k('Minus', '-', 1, { shiftLabel: '_', out: '-', shiftOut: '_', align: 'dual' }),
    k('Equal', '=', 1, { shiftLabel: '+', out: '=', shiftOut: '+', align: 'dual' }),
    k('Backspace', 'Bksp', 2, { kind: 'mod', icon: 'backspace', align: 'right' }),
  ],
  [
    k('Tab', 'Tab', 1.5, { kind: 'mod', icon: 'tab', align: 'left' }),
    ...alphaRow('qwertyuiop'),
    k('BracketLeft', '[', 1, { shiftLabel: '{', out: '[', shiftOut: '{', align: 'dual' }),
    k('BracketRight', ']', 1, { shiftLabel: '}', out: ']', shiftOut: '}', align: 'dual' }),
    k('Backslash', '\\', 1.5, { shiftLabel: '|', out: '\\', shiftOut: '|', align: 'dual' }),
  ],
  [
    k('CapsLock', 'Caps', 1.75, { kind: 'mod', icon: 'capslock', align: 'left' }),
    ...alphaRow('asdfghjkl', 'fj'),
    k('Semicolon', ';', 1, { shiftLabel: ':', out: ';', shiftOut: ':', align: 'dual' }),
    k('Quote', "'", 1, { shiftLabel: '"', out: "'", shiftOut: '"', align: 'dual' }),
    k('Enter', 'Enter', 2.25, { kind: 'mod', icon: 'enter', align: 'right' }),
  ],
  [
    k('ShiftLeft', 'Shift', 2.25, { kind: 'mod', icon: 'shift', align: 'left' }),
    ...alphaRow('zxcvbnm'),
    k('Comma', ',', 1, { shiftLabel: '<', out: ',', shiftOut: '<', align: 'dual' }),
    k('Period', '.', 1, { shiftLabel: '>', out: '.', shiftOut: '>', align: 'dual' }),
    k('Slash', '/', 1, { shiftLabel: '?', out: '/', shiftOut: '?', align: 'dual' }),
    k('ShiftRight', 'Shift', 2.75, { kind: 'mod', icon: 'shift', align: 'right' }),
  ],
  [
    k('ControlLeft', 'Ctrl', 1.25, { kind: 'mod' }),
    k('MetaLeft', 'Win', 1.25, { kind: 'mod', icon: 'win' }),
    k('AltLeft', 'Alt', 1.25, { kind: 'mod' }),
    k('Space', 'Space', 6.25, { kind: 'alpha', out: ' ', shiftOut: ' ', icon: 'space' }),
    k('AltRight', 'Alt', 1.25, { kind: 'mod' }),
    k('MetaRight', 'Win', 1.25, { kind: 'mod', icon: 'win' }),
    k('ContextMenu', 'Menu', 1.25, { kind: 'mod', icon: 'menu' }),
    k('ControlRight', 'Ctrl', 1.25, { kind: 'mod' }),
  ],
];

/**
 * Standardized ANSI Navigation & Arrow Cluster (exact 3.0u width).
 */
export const NAV_ROWS: RowItem[][] = [
  [
    k('PrintScreen', 'PrtSc', 1, { kind: 'mod' }),
    k('ScrollLock', 'ScrLk', 1, { kind: 'mod' }),
    k('Pause', 'Pause', 1, { kind: 'mod' }),
  ],
  [
    k('Insert', 'Ins', 1, { kind: 'mod' }),
    k('Home', 'Home', 1, { kind: 'mod' }),
    k('PageUp', 'PgUp', 1, { kind: 'mod' }),
  ],
  [
    k('Delete', 'Del', 1, { kind: 'mod' }),
    k('End', 'End', 1, { kind: 'mod' }),
    k('PageDown', 'PgDn', 1, { kind: 'mod' }),
  ],
  [gap(3)],
  [gap(1), k('ArrowUp', 'Up', 1, { kind: 'mod', icon: 'arrow-up' }), gap(1)],
  [
    k('ArrowLeft', 'Left', 1, { kind: 'mod', icon: 'arrow-left' }),
    k('ArrowDown', 'Down', 1, { kind: 'mod', icon: 'arrow-down' }),
    k('ArrowRight', 'Right', 1, { kind: 'mod', icon: 'arrow-right' }),
  ],
];

/**
 * Standardized ANSI Numpad Block (4x5 CSS grid, 17 keys, homing bar on Numpad5).
 */
export const NUMPAD_KEYS: KeyDef[] = [
  k('NumLock', 'Num', 1, { kind: 'mod', gridArea: '1 / 1 / span 1 / span 1' }),
  k('NumpadDivide', '/', 1, { kind: 'mod', out: '/', gridArea: '1 / 2 / span 1 / span 1' }),
  k('NumpadMultiply', '*', 1, { kind: 'mod', out: '*', gridArea: '1 / 3 / span 1 / span 1' }),
  k('NumpadSubtract', '-', 1, { kind: 'mod', out: '-', gridArea: '1 / 4 / span 1 / span 1' }),
  k('Numpad7', '7', 1, { out: '7', gridArea: '2 / 1 / span 1 / span 1' }),
  k('Numpad8', '8', 1, { out: '8', gridArea: '2 / 2 / span 1 / span 1' }),
  k('Numpad9', '9', 1, { out: '9', gridArea: '2 / 3 / span 1 / span 1' }),
  k('NumpadAdd', '+', 1, { kind: 'mod', out: '+', gridArea: '2 / 4 / span 2 / span 1' }),
  k('Numpad4', '4', 1, { out: '4', gridArea: '3 / 1 / span 1 / span 1' }),
  k('Numpad5', '5', 1, { out: '5', homing: true, gridArea: '3 / 2 / span 1 / span 1' }),
  k('Numpad6', '6', 1, { out: '6', gridArea: '3 / 3 / span 1 / span 1' }),
  k('Numpad1', '1', 1, { out: '1', gridArea: '4 / 1 / span 1 / span 1' }),
  k('Numpad2', '2', 1, { out: '2', gridArea: '4 / 2 / span 1 / span 1' }),
  k('Numpad3', '3', 1, { out: '3', gridArea: '4 / 3 / span 1 / span 1' }),
  k('NumpadEnter', 'Enter', 1, { kind: 'mod', icon: 'enter', gridArea: '4 / 4 / span 2 / span 1' }),
  k('Numpad0', '0', 2, { out: '0', gridArea: '5 / 1 / span 1 / span 2' }),
  k('NumpadDecimal', '.', 1, { out: '.', gridArea: '5 / 3 / span 1 / span 1' }),
];

const CHAR_TO_KEY_MAP: Record<string, { code: string; shift: boolean }> = {};

for (const row of MAIN_ROWS) {
  for (const item of row) {
    if ('spacer' in item) continue;
    if (item.out) {
      CHAR_TO_KEY_MAP[item.out] = { code: item.code, shift: false };
    }
    if (item.shiftOut && item.shiftOut !== item.out) {
      CHAR_TO_KEY_MAP[item.shiftOut] = { code: item.code, shift: true };
    }
  }
}

export function expectedKeysForChar(ch: string | null | undefined): {
  primaryCode: string | null;
  shiftCode: 'ShiftLeft' | 'ShiftRight' | null;
} {
  if (!ch || ch.length !== 1) return { primaryCode: null, shiftCode: null };
  const mapped = CHAR_TO_KEY_MAP[ch];
  if (!mapped) return { primaryCode: null, shiftCode: null };
  if (!mapped.shift) return { primaryCode: mapped.code, shiftCode: null };
  // Use opposite-hand Shift for ergonomic 10-finger touch typing
  const fIdx = fingerIndexForChar(ch);
  const isLeftHandKey = fIdx >= 0 && fIdx <= 3;
  return {
    primaryCode: mapped.code,
    shiftCode: isLeftHandKey ? 'ShiftRight' : 'ShiftLeft',
  };
}

export function getAllAnsi104Keys(): KeyDef[] {
  const keys: KeyDef[] = [];
  for (const row of MAIN_ROWS) {
    for (const item of row) {
      if (!('spacer' in item)) keys.push(item);
    }
  }
  for (const row of NAV_ROWS) {
    for (const item of row) {
      if (!('spacer' in item)) keys.push(item);
    }
  }
  keys.push(...NUMPAD_KEYS);
  return keys;
}
