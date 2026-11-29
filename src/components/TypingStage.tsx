import { CheckCircle2, RotateCcw, ArrowRight, AlertCircle } from 'lucide-react';
import {
  FINGER_COLORS,
  FINGER_NAMES,
  fingerIndexForChar,
  fingerNameForChar,
} from '../logic/keyboardLayout';
import type { TypingLesson } from '../logic/typingLessons';
import { computeTypingMetrics, type TypingState } from '../logic/typingEngine';

interface TypingStageProps {
  lessons: TypingLesson[];
  lessonIndex: number;
  onSelectLesson: (index: number) => void;
  typingState: TypingState;
  nowMs: number;
  bestWpm: number;
  showFingerZones: boolean;
  onReset: () => void;
  onNextLesson: () => void;
}

export function TypingStage({
  lessons,
  lessonIndex,
  onSelectLesson,
  typingState,
  nowMs,
  bestWpm,
  showFingerZones,
  onReset,
  onNextLesson,
}: TypingStageProps) {
  const lesson = lessons[lessonIndex];
  const { elapsedSec, wpm, accuracy, progressPct, isCompleted, nextChar } =
    computeTypingMetrics(typingState, nowMs);

  const nextFingerIdx = nextChar ? fingerIndexForChar(nextChar) : -1;
  const nextFingerName = nextChar ? fingerNameForChar(nextChar) : '';
  const hasNextLesson = lessonIndex < lessons.length - 1;

  const displayNextKey =
    nextChar === ' '
      ? 'Space'
      : nextChar
        ? nextChar
        : '';

  return (
    <section
      aria-label="Khu vực luyện gõ 10 ngón"
      className="bg-white border border-[#dfdfd9] rounded-2xl px-5 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      {/* Top Row: Lesson Selector + Compact Tabular Metric Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5 border-b border-[#ecece7]">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <label htmlFor="lesson-select" className="sr-only">
            Chọn bài luyện gõ
          </label>
          <select
            id="lesson-select"
            value={lessonIndex}
            onChange={(e) => {
              onSelectLesson(Number(e.target.value));
              e.currentTarget.blur();
            }}
            className="h-9 px-3 pr-8 rounded-lg bg-[#f6f6f3] border border-[#dcdcd6] text-sm font-semibold text-[#18181b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] cursor-pointer"
          >
            {lessons.map((item, idx) => (
              <option key={item.id} value={idx}>
                {item.title}
              </option>
            ))}
          </select>

          <span className="text-xs text-[#71717a] hidden sm:inline">
            {lesson.level} <span aria-hidden="true">·</span> {lesson.subtitle}
          </span>
        </div>

        {/* Clean Unboxed Tabular Metrics */}
        <div className="flex items-center gap-5 text-sm">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs text-[#71717a]">Tốc độ</span>
            <span
              className="font-mono-tech font-bold text-base text-[#18181b] tabular-nums"
              data-testid="typing-wpm"
            >
              {wpm}
            </span>
            <span className="text-[11px] text-[#71717a]">WPM</span>
          </div>

          <span className="h-4 w-px bg-[#e4e4de]" aria-hidden="true" />

          <div className="flex items-baseline gap-1.5">
            <span className="text-xs text-[#71717a]">Chính xác</span>
            <span
              className="font-mono-tech font-bold text-base text-[#18181b] tabular-nums"
              data-testid="typing-accuracy"
            >
              {accuracy}%
            </span>
          </div>

          <span className="h-4 w-px bg-[#e4e4de] hidden sm:block" aria-hidden="true" />

          <div className="hidden sm:flex items-baseline gap-1.5">
            <span className="text-xs text-[#71717a]">Gõ đúng</span>
            <span
              className="font-mono-tech font-bold text-base text-[#18181b] tabular-nums"
              data-testid="typing-correct"
            >
              {typingState.pos}/{typingState.text.length}
            </span>
          </div>

          <span className="h-4 w-px bg-[#e4e4de] hidden md:block" aria-hidden="true" />

          <div className="hidden md:flex items-baseline gap-1.5">
            <span className="text-xs text-[#71717a]">Thời gian</span>
            <span className="font-mono-tech font-semibold text-sm text-[#52525b] tabular-nums">
              {Math.floor(elapsedSec)}s
            </span>
          </div>
        </div>
      </div>

      {/* Prompt Display or Completion Card */}
      {isCompleted ? (
        <div
          className="mt-4 rounded-xl bg-[#f7f7f4] border border-[#e3e3dc] px-5 py-4 flex flex-wrap items-center justify-between gap-4"
          role="status"
          aria-live="polite"
          data-testid="typing-complete"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#15803d] shrink-0" />
            <div>
              <p className="text-sm font-bold text-[#18181b]">
                Hoàn thành {lesson.title}
              </p>
              <p className="text-xs text-[#52525b] mt-0.5 tabular-nums">
                Tốc độ {wpm} WPM · Độ chính xác {accuracy}% · Thời gian {Math.max(1, Math.round(elapsedSec))}s
                {bestWpm > 0 ? ` · Kỷ lục cá nhân ${Math.max(bestWpm, wpm)} WPM` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d6d6cf] bg-white text-xs font-semibold text-[#18181b] hover:bg-[#f2f2ee] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Luyện lại
            </button>
            {hasNextLesson && (
              <button
                type="button"
                onClick={onNextLesson}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#ea580c] text-white text-xs font-semibold hover:bg-[#d14c08] transition-colors cursor-pointer whitespace-nowrap"
              >
                Bài tiếp theo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className="mt-4 rounded-xl bg-[#f7f7f4] border border-[#e5e5df] px-5 py-4 min-h-[104px] flex items-center"
          aria-label="Văn bản luyện gõ"
          data-testid="typing-prompt"
        >
          <p className="font-mono-tech text-[clamp(20px,2.2vw,28px)] leading-[1.75] tracking-[0.04em] text-[#3f3f46] break-words w-full select-none">
            {Array.from(typingState.text).map((ch, idx) => {
              const isDone = idx < typingState.pos;
              const isCurrent = idx === typingState.pos;
              const isWrongCurrent = isCurrent && typingState.lastError;
              const renderedChar = ch === ' ' && isCurrent ? '␣' : ch;

              let cls = 'text-[#52525b]';
              if (isDone) {
                cls = 'text-[#15803d]';
              } else if (isWrongCurrent) {
                cls =
                  'inline-block bg-[#be123c] text-white rounded-[4px] px-[2px] animate-char-shake';
              } else if (isCurrent) {
                cls =
                  'inline-block bg-[#ea580c] text-white rounded-[4px] px-[2px] shadow-[0_1px_4px_rgba(234,88,12,0.35)]';
              }

              return (
                <span
                  key={isWrongCurrent ? `${idx}-err-${typingState.errorPulse}` : idx}
                  className={cls}
                >
                  {renderedChar}
                </span>
              );
            })}
          </p>
        </div>
      )}

      {/* Slim Progress Line */}
      <div
        className="mt-3.5 h-1.5 w-full rounded-full bg-[#e9e9e3] overflow-hidden"
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Tiến độ bài luyện"
      >
        <div
          className="h-full bg-[#ea580c] transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${progressPct / 100})` }}
        />
      </div>

      {/* Bottom Action & Next-Key Finger Hint Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#52525b]" aria-live="polite">
          {typingState.lastError && !isCompleted ? (
            <>
              <AlertCircle className="w-4 h-4 text-[#be123c] shrink-0" />
              <span className="font-medium text-[#be123c]">
                Gõ sai phím — nhấn{' '}
                <strong className="font-mono-tech text-[#18181b]">{displayNextKey}</strong> ({nextFingerName})
              </span>
            </>
          ) : nextChar ? (
            <>
              <span>Phím tiếp theo:</span>
              <kbd className="font-mono-tech px-1.5 py-0.5 rounded bg-[#f0f0ec] border border-[#d6d6cf] text-[#18181b] font-semibold">
                {displayNextKey}
              </kbd>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#18181b]">{nextFingerName}</span>
            </>
          ) : (
            <span className="text-[#15803d] font-medium">
              Tuyệt vời! Bạn đã gõ xong toàn bộ bài luyện.
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {bestWpm > 0 && (
            <span className="text-xs text-[#71717a] tabular-nums hidden sm:inline">
              Kỷ lục: <strong className="font-mono-tech text-[#18181b]">{bestWpm} WPM</strong>
            </span>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d8d8d2] bg-[#f8f8f6] text-xs font-semibold text-[#18181b] hover:bg-[#efefe9] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Luyện lại
          </button>
        </div>
      </div>

      {/* Optional Minimal Finger Legend (shown only when Finger Guide toggle is ON) */}
      {showFingerZones && (
        <div
          className="mt-3 pt-2.5 border-t border-[#ecece7] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#52525b]"
          aria-label="Chú thích 10 ngón tay"
        >
          {FINGER_NAMES.map((name, i) => (
            <span
              key={name}
              className={`inline-flex items-center gap-1.5 ${
                nextFingerIdx === i ? 'font-bold text-[#18181b]' : ''
              }`}
            >
              <span
                className="w-2.5 h-1.5 rounded-xs inline-block"
                style={{ backgroundColor: FINGER_COLORS[i] }}
                aria-hidden="true"
              />
              {name}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
