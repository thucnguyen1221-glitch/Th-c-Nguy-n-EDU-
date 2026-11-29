import type { KeyIconId } from '../logic/keyboardLayout';

interface KeyIconProps {
  icon: KeyIconId;
  className?: string;
}

/**
 * Standardized ISO/ANSI 9995-7 mechanical keycap legend icons.
 * Crisp 1.65px geometric vector strokes matching authentic PBT/GMK double-shot legends.
 */
export function KeyIcon({ icon, className = 'w-3.5 h-3.5' }: KeyIconProps) {
  switch (icon) {
    case 'backspace':
      return (
        <svg viewBox="0 0 22 14" fill="none" className={className} aria-hidden="true">
          <path
            d="M7.4 2.2H18.4C19.2 2.2 19.8 2.8 19.8 3.6V10.4C19.8 11.2 19.2 11.8 18.4 11.8H7.4L2.4 7L7.4 2.2Z"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d="M10.8 5L14.8 9M14.8 5L10.8 9"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'tab':
      return (
        <svg viewBox="0 0 20 14" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 4.2H14M11.2 1.8L14.2 4.2L11.2 6.6M16.5 1.8V6.6"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 9.8H6M8.8 7.4L5.8 9.8L8.8 12.2M3.5 7.4V12.2"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'capslock':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 2.5L3 7.8H5.8V10.8H10.2V7.8H13L8 2.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M5.5 13.5H10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'shift':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 2.5L2.6 8.6H5.8V13.2H10.2V8.6H13.4L8 2.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'enter':
      return (
        <svg viewBox="0 0 20 14" fill="none" className={className} aria-hidden="true">
          <path
            d="M16.5 2.5V8.2C16.5 8.8 16 9.3 15.4 9.3H4M7.2 6.2L3.6 9.3L7.2 12.4"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'win':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <rect x="2" y="2" width="5.3" height="5.3" rx="0.7" />
          <rect x="8.7" y="2" width="5.3" height="5.3" rx="0.7" />
          <rect x="2" y="8.7" width="5.3" height="5.3" rx="0.7" />
          <rect x="8.7" y="8.7" width="5.3" height="5.3" rx="0.7" />
        </svg>
      );

    case 'menu':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
          <path d="M5 5.6H11M5 8H11M5 10.4H8.6" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        </svg>
      );

    case 'space':
      return (
        <svg viewBox="0 0 48 10" fill="none" className="w-10 h-2.5 opacity-45" aria-hidden="true">
          <path d="M4 5H44" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'arrow-up':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 12.5V3.5M4.5 7L8 3.5L11.5 7"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'arrow-down':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 3.5V12.5M4.5 9L8 12.5L11.5 9"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'arrow-left':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <path
            d="M12.5 8H3.5M7 4.5L3.5 8L7 11.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'arrow-right':
      return (
        <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.5 8H12.5M9 4.5L12.5 8L9 11.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
