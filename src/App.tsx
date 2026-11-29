import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, Keyboard, Hand, Download } from 'lucide-react';
import {
  MechanicalKeyboard,
  type KeyFeedbackKind,
  type KeyboardLayoutMode,
} from './components/MechanicalKeyboard';
import { TypingStage } from './components/TypingStage';
import { RunnerStage, type RunnerVisualEvent } from './components/RunnerStage';
import { ExportModal } from './components/ExportModal';
import { expectedKeysForChar, type KeyDef } from './logic/keyboardLayout';
import { TYPING_LESSONS } from './logic/typingLessons';
import {
  applyTypingChar,
  computeTypingMetrics,
  createTypingState,
  type TypingState,
} from './logic/typingEngine';
import {
  applyRunnerChar,
  createRunnerState,
  startRunnerGame,
  stepRunnerSimulation,
  type RunnerDifficulty,
  type RunnerState,
} from './logic/runnerEngine';
import {
  SWITCH_PROFILE_LABELS,
  soundEngine,
  type SwitchProfile,
} from './utils/soundEngine';

type AppMode = 'learn' | 'runner';

const STORAGE_BEST_WPM = 'keylab_tinhoc_best_wpm';
const STORAGE_BEST_RUNNER = 'keylab_tinhoc_best_runner';

function readStoredNumber(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export default function App() {
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'runner' || params.get('autostart') === '1') {
        return 'runner';
      }
    }
    return 'learn';
  });

  // Keyboard hardware UI preferences
  const [layoutMode, setLayoutMode] = useState<KeyboardLayoutMode>('104');
  const [showFingerZones, setShowFingerZones] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [switchProfile, setSwitchProfile] = useState<SwitchProfile>('tactile');
  const [exportOpen, setExportOpen] = useState(false);

  const isStandalone =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __KEYLAB_STANDALONE__?: boolean }).__KEYLAB_STANDALONE__);

  // Hardware key live state (physical + virtual)
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [feedbackMap, setFeedbackMap] = useState<Record<string, KeyFeedbackKind>>({});
  const [shiftActive, setShiftActive] = useState(false);
  const [capsActive, setCapsActive] = useState(false);
  const [numLockActive, setNumLockActive] = useState(true);
  const virtualShiftRef = useRef(false);
  const feedbackTimersRef = useRef<Record<string, number>>({});

  // Touch Typing state
  const [lessonIndex, setLessonIndex] = useState(0);
  const [typingState, setTypingState] = useState<TypingState>(() =>
    createTypingState(TYPING_LESSONS[0].text),
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [bestWpm, setBestWpm] = useState(() => readStoredNumber(STORAGE_BEST_WPM));

  // Runner Game state
  const [runnerState, setRunnerState] = useState<RunnerState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return startRunnerGame('normal');
      }
    }
    return createRunnerState('normal');
  });
  const [bestRunnerScore, setBestRunnerScore] = useState(() =>
    readStoredNumber(STORAGE_BEST_RUNNER),
  );
  const runnerEventRef = useRef<RunnerVisualEvent | null>(null);
  const runnerSeqRef = useRef(0);

  // Refs for zero-stale physical keyboard event handling
  const modeRef = useRef(mode);
  const typingRef = useRef(typingState);
  const runnerRef = useRef(runnerState);
  const exportOpenRef = useRef(exportOpen);
  modeRef.current = mode;
  typingRef.current = typingState;
  runnerRef.current = runnerState;
  exportOpenRef.current = exportOpen;

  // Sync audio engine
  useEffect(() => {
    soundEngine.setEnabled(audioEnabled);
  }, [audioEnabled]);

  useEffect(() => {
    soundEngine.setProfile(switchProfile);
  }, [switchProfile]);

  // Mirror game state to document.body.dataset.state for clean state awareness
  useEffect(() => {
    if (mode === 'runner') {
      document.body.dataset.state = runnerState.phase === 'idle' ? 'title' : runnerState.phase;
    } else {
      document.body.dataset.state = 'learn';
    }
  }, [mode, runnerState.phase]);

  // Live timer ticker for touch typing WPM / elapsed seconds
  useEffect(() => {
    if (mode !== 'learn' || !typingState.startedAt || typingState.finishedAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [mode, typingState.startedAt, typingState.finishedAt]);

  const emitRunnerEvent = useCallback(
    (ev: Omit<RunnerVisualEvent, 'seq'>) => {
      runnerSeqRef.current += 1;
      runnerEventRef.current = { ...ev, seq: runnerSeqRef.current };
    },
    [],
  );

  const flashKeyFeedback = useCallback((code: string, kind: KeyFeedbackKind) => {
    setFeedbackMap((prev) => ({ ...prev, [code]: kind }));
    const existing = feedbackTimersRef.current[code];
    if (existing) window.clearTimeout(existing);
    feedbackTimersRef.current[code] = window.setTimeout(() => {
      setFeedbackMap((prev) => {
        if (!(code in prev)) return prev;
        const copy = { ...prev };
        delete copy[code];
        return copy;
      });
    }, 145);
  }, []);

  const markPressed = useCallback((code: string) => {
    setPressedCodes((prev) => {
      if (prev.has(code)) return prev;
      const next = new Set(prev);
      next.add(code);
      return next;
    });
  }, []);

  const markReleased = useCallback((code: string) => {
    setPressedCodes((prev) => {
      if (!prev.has(code)) return prev;
      const next = new Set(prev);
      next.delete(code);
      return next;
    });
  }, []);

  const handleCharacterInput = useCallback(
    (code: string, ch: string) => {
      const isSpace = code === 'Space';
      const activeMode = modeRef.current;

      if (activeMode === 'learn') {
        const cur = typingRef.current;
        if (cur.pos >= cur.text.length) {
          soundEngine.playKeyDown({ ok: true, isSpace });
          return;
        }
        const ts = Date.now();
        const result = applyTypingChar(cur, ch, ts);
        setTypingState(result.nextState);
        setNowMs(ts);
        flashKeyFeedback(code, result.ok ? 'good' : 'bad');
        soundEngine.playKeyDown({ ok: result.ok, isSpace });

        if (result.completed) {
          soundEngine.playSuccessChime();
          const { wpm } = computeTypingMetrics(result.nextState, ts);
          setBestWpm((prev) => {
            const nextBest = Math.max(prev, wpm);
            try {
              window.localStorage.setItem(STORAGE_BEST_WPM, String(nextBest));
            } catch {
              // ignore storage quota errors
            }
            return nextBest;
          });
        }
        return;
      }

      // Runner mode
      const rState = runnerRef.current;
      if (rState.phase !== 'playing') {
        soundEngine.playKeyDown({ ok: true, isSpace });
        return;
      }

      const prevDistance = rState.obstacle?.distance ?? 0.5;
      const prevKind = rState.obstacle?.kind;
      const res = applyRunnerChar(rState, ch);
      runnerRef.current = res.nextState;
      setRunnerState(res.nextState);
      flashKeyFeedback(code, res.ok ? 'good' : 'bad');
      soundEngine.playKeyDown({ ok: res.ok, isSpace });

      if (res.clearedObstacle) {
        soundEngine.playObstacleClear(res.nextState.combo);
        if (res.leveledUp) {
          soundEngine.playSuccessChime();
        }
        emitRunnerEvent({
          type: 'clear',
          obstacleKind: res.clearedObstacle.kind,
          distance: prevDistance,
          points: res.pointsAwarded,
          combo: res.nextState.combo,
        });
        setBestRunnerScore((prev) => {
          const nextBest = Math.max(prev, res.nextState.score);
          try {
            window.localStorage.setItem(STORAGE_BEST_RUNNER, String(nextBest));
          } catch {
            // ignore
          }
          return nextBest;
        });
      } else if (res.ok) {
        emitRunnerEvent({
          type: 'char-ok',
          obstacleKind: prevKind,
          distance: prevDistance,
        });
      } else {
        emitRunnerEvent({
          type: 'char-bad',
          obstacleKind: prevKind,
          distance: prevDistance,
        });
      }
    },
    [emitRunnerEvent, flashKeyFeedback],
  );

  // Runner frame step callback invoked from Canvas 2D RAF loop (ZERO React setState on routine frames!)
  const handleRunnerTick = useCallback(
    (dt: number) => {
      const cur = runnerRef.current;
      if (cur.phase !== 'playing') return;
      const res = stepRunnerSimulation(cur, dt);
      runnerRef.current = res.nextState;
      if (res.collided) {
        soundEngine.playCollision();
        emitRunnerEvent({
          type: 'collision',
          obstacleKind: cur.obstacle?.kind,
          distance: 0,
        });
        setRunnerState(res.nextState);
        if (res.gameOver) {
          setBestRunnerScore((prev) => {
            const nextBest = Math.max(prev, res.nextState.score);
            try {
              window.localStorage.setItem(STORAGE_BEST_RUNNER, String(nextBest));
            } catch {
              // ignore
            }
            return nextBest;
          });
        }
      }
    },
    [emitRunnerEvent],
  );

  const handleStartRunner = useCallback((diff?: RunnerDifficulty) => {
    const next = startRunnerGame(diff ?? runnerRef.current.difficulty);
    runnerRef.current = next;
    setRunnerState(next);
  }, []);

  const handlePauseToggle = useCallback(() => {
    const cur = runnerRef.current;
    if (cur.phase !== 'playing' && cur.phase !== 'paused') return;
    const next: RunnerState = {
      ...cur,
      phase: cur.phase === 'playing' ? 'paused' : 'playing',
    };
    runnerRef.current = next;
    setRunnerState(next);
  }, []);

  const handleResetRunner = useCallback(() => {
    const next = createRunnerState(runnerRef.current.difficulty);
    runnerRef.current = next;
    setRunnerState(next);
  }, []);

  // Global physical keyboard listener with instant press/release + blur hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (exportOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'SELECT' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (e.isComposing) return;

      // Sync real hardware lock LEDs
      if (typeof e.getModifierState === 'function') {
        setCapsActive(e.getModifierState('CapsLock'));
        setNumLockActive(e.getModifierState('NumLock'));
      }
      if (e.key === 'Shift') setShiftActive(true);

      if (e.repeat) {
        if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
        return;
      }

      markPressed(e.code);

      if (e.ctrlKey || e.metaKey || e.altKey) {
        soundEngine.playKeyDown({ ok: true, isModifier: true });
        return;
      }

      // Runner keyboard shortcuts: Enter/Space to start on idle, Escape to pause/resume
      if (modeRef.current === 'runner') {
        const phase = runnerRef.current.phase;
        if (e.code === 'Escape') {
          e.preventDefault();
          soundEngine.playKeyDown({ ok: true, isModifier: true });
          if (phase === 'playing' || phase === 'paused') {
            handlePauseToggle();
          }
          return;
        }
        if ((e.code === 'Enter' || e.code === 'Space') && (phase === 'idle' || phase === 'gameover')) {
          e.preventDefault();
          soundEngine.playKeyDown({ ok: true, isModifier: true });
          handleStartRunner();
          return;
        }
      }

      if (e.key === ' ' || e.key.startsWith('Arrow') || e.key === 'Backspace' || e.key === 'Tab') {
        e.preventDefault();
      }

      if (e.key.length === 1) {
        handleCharacterInput(e.code, e.key);
      } else {
        soundEngine.playKeyDown({ ok: true, isModifier: true });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      markReleased(e.code);
      if (e.key === 'Shift') setShiftActive(false);
      if (typeof e.getModifierState === 'function') {
        setCapsActive(e.getModifierState('CapsLock'));
        setNumLockActive(e.getModifierState('NumLock'));
      }
      soundEngine.playKeyUp();
    };

    const clearAllHeld = () => {
      setPressedCodes(new Set());
      setShiftActive(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllHeld);
    document.addEventListener('visibilitychange', clearAllHeld);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllHeld);
      document.removeEventListener('visibilitychange', clearAllHeld);
    };
  }, [handleCharacterInput, handlePauseToggle, handleStartRunner, markPressed, markReleased]);

  // Virtual on-screen mechanical key click / touch press
  const handleVirtualPress = useCallback(
    (def: KeyDef) => {
      markPressed(def.code);

      if (def.code === 'ShiftLeft' || def.code === 'ShiftRight') {
        virtualShiftRef.current = !virtualShiftRef.current;
        setShiftActive(virtualShiftRef.current);
        soundEngine.playKeyDown({ ok: true, isModifier: true });
        return;
      }

      if (def.code === 'CapsLock') {
        setCapsActive((c) => !c);
        soundEngine.playKeyDown({ ok: true, isModifier: true });
        return;
      }

      if (def.code === 'NumLock') {
        setNumLockActive((n) => !n);
        soundEngine.playKeyDown({ ok: true, isModifier: true });
        return;
      }

      if (def.code === 'Escape' && modeRef.current === 'runner') {
        soundEngine.playKeyDown({ ok: true, isModifier: true });
        handlePauseToggle();
        return;
      }

      if (def.code === 'Enter' && modeRef.current === 'runner') {
        const phase = runnerRef.current.phase;
        if (phase === 'idle' || phase === 'gameover') {
          soundEngine.playKeyDown({ ok: true, isModifier: true });
          handleStartRunner();
          return;
        }
      }

      if (def.out) {
        const useShift = virtualShiftRef.current || shiftActive;
        let ch = def.out;
        if (useShift && def.shiftOut) {
          ch = def.shiftOut;
        } else if (capsActive && /^[a-z]$/.test(ch)) {
          ch = ch.toUpperCase();
        }
        if (virtualShiftRef.current) {
          virtualShiftRef.current = false;
          setShiftActive(false);
        }
        handleCharacterInput(def.code, ch);
      } else {
        soundEngine.playKeyDown({ ok: true, isModifier: true });
      }
    },
    [
      capsActive,
      handleCharacterInput,
      handlePauseToggle,
      handleStartRunner,
      markPressed,
      shiftActive,
    ],
  );

  const handleVirtualRelease = useCallback(
    (code: string) => {
      markReleased(code);
      soundEngine.playKeyUp();
    },
    [markReleased],
  );

  // Compute target highlighted key(s) on the mechanical keyboard
  const targetCodes = useMemo(() => {
    const set = new Set<string>();
    let expectedChar: string | null = null;

    if (mode === 'learn') {
      if (typingState.pos < typingState.text.length) {
        expectedChar = typingState.text[typingState.pos];
      }
    } else if (runnerState.phase === 'playing' && runnerState.obstacle) {
      expectedChar = runnerState.obstacle.word[runnerState.obstacle.typedIndex] ?? null;
    }

    if (expectedChar) {
      const { primaryCode, shiftCode } = expectedKeysForChar(expectedChar);
      if (primaryCode) set.add(primaryCode);
      if (shiftCode) set.add(shiftCode);
    }
    return set;
  }, [mode, typingState.pos, typingState.text, runnerState.phase, runnerState.obstacle]);

  const handleSelectLesson = useCallback((idx: number) => {
    setLessonIndex(idx);
    setTypingState(createTypingState(TYPING_LESSONS[idx].text));
  }, []);

  const handleResetLesson = useCallback(() => {
    setTypingState(createTypingState(TYPING_LESSONS[lessonIndex].text));
  }, [lessonIndex]);

  const handleSwitchMode = useCallback((nextMode: AppMode) => {
    setMode((prev) => {
      if (prev === nextMode) return prev;
      if (prev === 'runner' && runnerRef.current.phase === 'playing') {
        const paused: RunnerState = { ...runnerRef.current, phase: 'paused' };
        runnerRef.current = paused;
        setRunnerState(paused);
      }
      return nextMode;
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#f2f2ef] text-[#18181b] flex flex-col">
      {/* Clean 3-Zone Top Bar (wraps cleanly on <640px so nothing clips) */}
      <header className="w-full border-b border-[#e2e2dc] bg-[#f7f7f4]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2 sm:py-0 sm:h-14 flex flex-wrap sm:flex-nowrap items-center justify-between gap-y-2 gap-x-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#18181b] whitespace-nowrap shrink-0">
            KeyLab <span className="text-[#ea580c]">Tin Học</span>
          </span>

          {/* Zone 2: Primary Mode Tabs */}
          <nav
            aria-label="Chế độ thực hành"
            className="order-3 w-full sm:order-none sm:w-auto flex items-center justify-center gap-1 p-1 rounded-lg bg-[#e8e8e2]"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'learn'}
              onClick={() => handleSwitchMode('learn')}
              className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'learn'
                  ? 'bg-white text-[#18181b] shadow-xs'
                  : 'text-[#52525b] hover:text-[#18181b]'
              }`}
            >
              Luyện 10 ngón
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'runner'}
              onClick={() => handleSwitchMode('runner')}
              className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'runner'
                  ? 'bg-white text-[#18181b] shadow-xs'
                  : 'text-[#52525b] hover:text-[#18181b]'
              }`}
            >
              Vượt chướng ngại vật
            </button>
          </nav>

          {/* Zone 3: Quick Audio Mute Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAudioEnabled((v) => !v)}
              aria-pressed={audioEnabled}
              aria-label={audioEnabled ? 'Tắt âm thanh phím cơ' : 'Bật âm thanh phím cơ'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                audioEnabled
                  ? 'bg-[#18181b] text-white border-[#18181b]'
                  : 'bg-white text-[#52525b] border-[#d8d8d1] hover:text-[#18181b]'
              }`}
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {audioEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Practice & Keyboard Workspace */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-col gap-3.5">
        {mode === 'learn' ? (
          <TypingStage
            lessons={TYPING_LESSONS}
            lessonIndex={lessonIndex}
            onSelectLesson={handleSelectLesson}
            typingState={typingState}
            nowMs={nowMs}
            bestWpm={bestWpm}
            showFingerZones={showFingerZones}
            onReset={handleResetLesson}
            onNextLesson={() => {
              if (lessonIndex < TYPING_LESSONS.length - 1) {
                handleSelectLesson(lessonIndex + 1);
              }
            }}
          />
        ) : (
          <RunnerStage
            runnerState={runnerState}
            runnerStateRef={runnerRef}
            bestScore={bestRunnerScore}
            lastEventRef={runnerEventRef}
            onStart={handleStartRunner}
            onPauseToggle={handlePauseToggle}
            onReset={handleResetRunner}
            onChangeDifficulty={(diff) => {
              const next: RunnerState = { ...runnerRef.current, difficulty: diff };
              runnerRef.current = next;
              setRunnerState(next);
            }}
            onTickFrame={handleRunnerTick}
          />
        )}

        {/* Standardized Mechanical Keyboard Deck */}
        <section
          aria-label="Bàn phím cơ tương tác"
          className="bg-white border border-[#dfdfd9] rounded-2xl px-4 sm:px-5 pt-3.5 pb-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          {/* Compact Hardware Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2 text-xs text-[#52525b]">
              <Keyboard className="w-4 h-4 text-[#ea580c] shrink-0" />
              <span className="font-semibold text-[#18181b]">
                Bàn phím cơ chuẩn ANSI {layoutMode === '104' ? '104 phím' : 'TKL 87 phím'}
              </span>
              <span className="hidden md:inline text-[#71717a]">
                <span aria-hidden="true">·</span> Gờ định vị F, J, 5 · Gõ phím thật hoặc nhấp trực tiếp
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Switch Sound Profile Selector */}
              <label htmlFor="switch-profile" className="sr-only">
                Chọn âm thanh switch cơ
              </label>
              <select
                id="switch-profile"
                value={switchProfile}
                onChange={(e) => {
                  const next = e.target.value as SwitchProfile;
                  setSwitchProfile(next);
                  soundEngine.setProfile(next);
                  soundEngine.playKeyDown({ ok: true });
                  e.currentTarget.blur();
                }}
                className="h-8 px-2.5 rounded-lg bg-[#f6f6f3] border border-[#dcdcd6] text-xs font-medium text-[#18181b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] cursor-pointer"
              >
                {(Object.keys(SWITCH_PROFILE_LABELS) as SwitchProfile[]).map((key) => (
                  <option key={key} value={key}>
                    Switch: {SWITCH_PROFILE_LABELS[key]}
                  </option>
                ))}
              </select>

              {/* Finger Zone Guide Toggle (Off by default for uncluttered look) */}
              <button
                type="button"
                aria-pressed={showFingerZones}
                onClick={(e) => {
                  setShowFingerZones((v) => !v);
                  e.currentTarget.blur();
                }}
                className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showFingerZones
                    ? 'bg-[#fff4ee] text-[#c2410c] border-[#f6b898]'
                    : 'bg-[#f6f6f3] text-[#52525b] border-[#dcdcd6] hover:text-[#18181b]'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                Gợi ý 10 ngón
              </button>

              {/* Layout Form Factor Toggle (Full 104 vs Compact TKL 87) */}
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-[#ecece6] border border-[#dfdfd9]"
                role="group"
                aria-label="Chọn chuẩn kích thước bàn phím"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    setLayoutMode('104');
                    e.currentTarget.blur();
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    layoutMode === '104'
                      ? 'bg-white text-[#18181b] shadow-xs'
                      : 'text-[#62626b] hover:text-[#18181b]'
                  }`}
                >
                  Full 104
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setLayoutMode('tkl');
                    e.currentTarget.blur();
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    layoutMode === 'tkl'
                      ? 'bg-white text-[#18181b] shadow-xs'
                      : 'text-[#62626b] hover:text-[#18181b]'
                  }`}
                >
                  TKL 87
                </button>
              </div>

              {!isStandalone && (
                <button
                  type="button"
                  onClick={(e) => {
                    setExportOpen(true);
                    e.currentTarget.blur();
                  }}
                  className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#ea580c] hover:bg-[#d14c08] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải gói web
                </button>
              )}
            </div>
          </div>

          <MechanicalKeyboard
            layoutMode={layoutMode}
            pressedCodes={pressedCodes}
            targetCodes={targetCodes}
            feedbackMap={feedbackMap}
            showFingerZones={showFingerZones}
            shiftActive={shiftActive}
            capsActive={capsActive}
            numLockActive={numLockActive}
            onVirtualPress={handleVirtualPress}
            onVirtualRelease={handleVirtualRelease}
          />
        </section>
      </main>

      {!isStandalone && (
        <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      )}
    </div>
  );
}
