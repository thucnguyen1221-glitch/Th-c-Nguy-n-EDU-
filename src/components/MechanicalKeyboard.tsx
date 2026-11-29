import React, { memo } from 'react';
import {
  FINGER_COLORS,
  FINGER_NAMES,
  MAIN_ROWS,
  NAV_ROWS,
  NUMPAD_KEYS,
  fingerIndexForChar,
  type KeyDef,
  type RowItem,
} from '../logic/keyboardLayout';
import { KeyIcon } from './KeyIcons';

export type KeyFeedbackKind = 'good' | 'bad';
export type KeyboardLayoutMode = '104' | 'tkl';

interface KeycapProps {
  def: KeyDef;
  isPressed: boolean;
  isTarget: boolean;
  feedback?: KeyFeedbackKind;
  showFingerZones: boolean;
  shiftActive: boolean;
  capsActive: boolean;
  onVirtualPress: (def: KeyDef) => void;
  onVirtualRelease: (code: string) => void;
}

const Keycap = memo(function Keycap({
  def,
  isPressed,
  isTarget,
  feedback,
  showFingerZones,
  shiftActive,
  capsActive,
  onVirtualPress,
  onVirtualRelease,
}: KeycapProps) {
  const fingerIdx = !def.code.startsWith('Numpad') ? fingerIndexForChar(def.out ?? '') : -1;
  const fingerColor = fingerIdx >= 0 ? FINGER_COLORS[fingerIdx] : null;
  const isNumpadVertical = def.code === 'NumpadAdd' || def.code === 'NumpadEnter';
  const showCapsLed = def.code === 'CapsLock';

  const accessibleName =
    def.code === 'Space'
      ? 'Phím Space'
      : def.shiftLabel
        ? `${def.label} / ${def.shiftLabel}`
        : def.label;

  return (
    <button
      type="button"
      tabIndex={-1}
      className="kb-key"
      data-code={def.code}
      data-kind={def.kind}
      data-pressed={isPressed ? 'true' : 'false'}
      data-state={isTarget ? 'target' : undefined}
      data-feedback={feedback}
      aria-label={accessibleName}
      title={fingerIdx >= 0 ? `${accessibleName} · ${FINGER_NAMES[fingerIdx]}` : accessibleName}
      style={
        {
          '--w': def.width,
          ...(def.gridArea ? { gridArea: def.gridArea } : {}),
        } as React.CSSProperties
      }
      onPointerDown={(e) => {
        e.preventDefault();
        onVirtualPress(def);
      }}
      onPointerUp={() => onVirtualRelease(def.code)}
      onPointerLeave={() => {
        if (isPressed) onVirtualRelease(def.code);
      }}
      onPointerCancel={() => onVirtualRelease(def.code)}
    >
      <span className="kb-key-body">
        <span className="kb-key-dish">
          {showCapsLed && (
            <span
              className="absolute top-1.5 left-2 w-1.5 h-1.5 rounded-full transition-colors duration-100"
              style={{
                backgroundColor: capsActive ? '#f56224' : '#3d4049',
                boxShadow: capsActive ? '0 0 6px rgba(245,98,36,0.9)' : 'none',
              }}
              aria-hidden="true"
            />
          )}

          {/* Dual-legend PBT double-shot alignment (Shift symbol top-left, primary bottom-left) */}
          {def.align === 'dual' && def.shiftLabel ? (
            <span className="w-full h-full flex flex-col justify-between px-1.5 py-0.5 text-left leading-none">
              <span
                className="text-[clamp(7px,0.72vw,10px)] font-medium transition-opacity duration-75"
                style={{
                  color: shiftActive ? 'var(--cap-ink)' : 'var(--cap-sub)',
                  opacity: shiftActive ? 1 : 0.78,
                }}
              >
                {def.shiftLabel}
              </span>
              <span
                className="text-[clamp(9px,0.95vw,13px)] font-semibold transition-opacity duration-75"
                style={{
                  opacity: shiftActive ? 0.55 : 1,
                }}
              >
                {def.label}
              </span>
            </span>
          ) : def.icon === 'space' ? (
            <KeyIcon icon="space" />
          ) : def.icon && (def.align === 'left' || def.align === 'right') ? (
            <span
              className={`w-full px-1.5 sm:px-2 flex items-center gap-1.5 text-[clamp(8px,0.74vw,10.5px)] font-medium tracking-tight justify-center ${
                def.align === 'right' ? 'sm:justify-end' : 'sm:justify-start'
              }`}
            >
              {def.align === 'left' && <KeyIcon icon={def.icon} className="w-3 h-3 shrink-0" />}
              <span className="hidden sm:inline truncate">{def.label}</span>
              {def.align === 'right' && <KeyIcon icon={def.icon} className="w-3 h-3 shrink-0" />}
            </span>
          ) : def.icon ? (
            <span className="flex flex-col items-center justify-center gap-0.5">
              <KeyIcon
                icon={def.icon}
                className={isNumpadVertical ? 'w-4 h-4' : 'w-3.5 h-3.5'}
              />
              {def.code === 'NumpadEnter' && (
                <span className="text-[clamp(7px,0.65vw,9px)] font-medium opacity-80">Enter</span>
              )}
            </span>
          ) : (
            <span
              className={
                def.kind === 'mod' || def.label.length > 2
                  ? 'text-[clamp(7.5px,0.72vw,10.5px)] font-medium tracking-tight leading-none'
                  : 'text-[clamp(9.5px,1vw,13.5px)] font-semibold leading-none'
              }
            >
              {def.label}
            </span>
          )}

          {/* Physical tactile homing bar on F, J, and Numpad 5 */}
          {def.homing && <span className="kb-homing-bar" aria-hidden="true" />}

          {/* Optional subtle finger-zone underline (off by default to minimize visual clutter) */}
          {showFingerZones && fingerColor && !isTarget && !feedback && (
            <span
              className="kb-finger-bar"
              style={{ backgroundColor: fingerColor }}
              aria-hidden="true"
            />
          )}
        </span>
      </span>
    </button>
  );
});

interface MechanicalKeyboardProps {
  layoutMode: KeyboardLayoutMode;
  pressedCodes: Set<string>;
  targetCodes: Set<string>;
  feedbackMap: Record<string, KeyFeedbackKind>;
  showFingerZones: boolean;
  shiftActive: boolean;
  capsActive: boolean;
  numLockActive: boolean;
  onVirtualPress: (def: KeyDef) => void;
  onVirtualRelease: (code: string) => void;
}

export function MechanicalKeyboard({
  layoutMode,
  pressedCodes,
  targetCodes,
  feedbackMap,
  showFingerZones,
  shiftActive,
  capsActive,
  numLockActive,
  onVirtualPress,
  onVirtualRelease,
}: MechanicalKeyboardProps) {
  const renderRows = (rows: RowItem[][]) =>
    rows.map((row, rowIdx) => (
      <div key={rowIdx} className={`kb-row ${rowIdx === 0 ? 'kb-row-fn' : ''}`}>
        {row.map((item, itemIdx) =>
          'spacer' in item ? (
            <div
              key={`sp-${rowIdx}-${itemIdx}`}
              className="kb-spacer"
              style={{ '--w': item.width } as React.CSSProperties}
              aria-hidden="true"
            />
          ) : (
            <Keycap
              key={item.code}
              def={item}
              isPressed={pressedCodes.has(item.code)}
              isTarget={targetCodes.has(item.code)}
              feedback={feedbackMap[item.code]}
              showFingerZones={showFingerZones}
              shiftActive={shiftActive}
              capsActive={capsActive}
              onVirtualPress={onVirtualPress}
              onVirtualRelease={onVirtualRelease}
            />
          ),
        )}
      </div>
    ));

  return (
    <div className="w-full overflow-x-auto pb-2 pt-1 flex justify-start xl:justify-center">
      <div
        className={`kb-chassis ${layoutMode === 'tkl' ? 'kb-chassis-tkl' : ''}`}
        role="group"
        aria-label={
          layoutMode === '104'
            ? 'Bàn phím cơ chuẩn ANSI 104 phím'
            : 'Bàn phím cơ chuẩn ANSI TKL 87 phím'
        }
        data-testid="mechanical-keyboard"
      >
        {/* Block 1: Main Alphanumeric + Function Row (15.0u exact) */}
        <div className="kb-plate">{renderRows(MAIN_ROWS)}</div>

        {/* Block 2: Navigation & Arrow Cluster (3.0u exact) */}
        <div className="kb-plate">{renderRows(NAV_ROWS)}</div>

        {/* Block 3: ANSI Numpad + Hardware Status LED Bay (4.0u exact) */}
        {layoutMode === '104' && (
          <div className="flex flex-col">
            {/* Real Hardware Status LED Bay aligned with Function Row */}
            <div
              className="kb-row kb-row-fn items-center justify-between px-3 rounded-lg bg-[#121317] border border-[#282a32]"
              aria-label="Đèn trạng thái bàn phím"
            >
              {[
                { id: 'NUM', on: numLockActive },
                { id: 'CAPS', on: capsActive },
                { id: 'SCR', on: false },
              ].map((led) => (
                <div key={led.id} className="flex flex-col items-center gap-1">
                  <span
                    className="w-1.5 h-1.5 rounded-full transition-all duration-100"
                    style={{
                      backgroundColor: led.on ? '#f56224' : '#2e313b',
                      boxShadow: led.on ? '0 0 7px rgba(245,98,36,0.95)' : 'none',
                    }}
                  />
                  <span className="font-mono-tech text-[8px] tracking-wider text-[#7c808e]">
                    {led.id}
                  </span>
                </div>
              ))}
            </div>

            <div className="kb-plate">
              <div className="kb-numgrid">
                {NUMPAD_KEYS.map((def) => (
                  <Keycap
                    key={def.code}
                    def={def}
                    isPressed={pressedCodes.has(def.code)}
                    isTarget={targetCodes.has(def.code)}
                    feedback={feedbackMap[def.code]}
                    showFingerZones={showFingerZones}
                    shiftActive={shiftActive}
                    capsActive={capsActive}
                    onVirtualPress={onVirtualPress}
                    onVirtualRelease={onVirtualRelease}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bottom machined chassis acoustic vents + understated hardware engraving */}
        <div
          className="pointer-events-none absolute left-5 bottom-2 flex items-center gap-1.5 opacity-60"
          aria-hidden="true"
        >
          <span className="w-10 h-1 rounded-full bg-[#363842]" />
          <span className="w-3 h-1 rounded-full bg-[#ea580c]" />
        </div>
        <span
          className="pointer-events-none absolute right-5 bottom-1.5 font-mono-tech text-[9px] tracking-[0.2em] text-[#6d717f]"
          aria-hidden="true"
        >
          {layoutMode === '104' ? 'KEYLAB ANSI · 104' : 'KEYLAB ANSI · TKL 87'}
        </span>
      </div>
    </div>
  );
}
