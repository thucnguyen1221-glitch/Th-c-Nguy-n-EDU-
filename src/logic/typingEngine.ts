export interface TypingState {
  text: string;
  pos: number;
  attempts: number;
  errors: number;
  startedAt: number | null;
  finishedAt: number | null;
  lastError: boolean;
  errorPulse: number;
}

export function createTypingState(text: string): TypingState {
  return {
    text,
    pos: 0,
    attempts: 0,
    errors: 0,
    startedAt: null,
    finishedAt: null,
    lastError: false,
    errorPulse: 0,
  };
}

export function applyTypingChar(
  state: TypingState,
  ch: string,
  nowMs: number,
): { nextState: TypingState; ok: boolean; completed: boolean } {
  if (state.pos >= state.text.length) {
    return { nextState: state, ok: false, completed: true };
  }

  const startedAt = state.startedAt ?? nowMs;
  const expected = state.text[state.pos];
  const ok = ch === expected;
  const attempts = state.attempts + 1;

  if (ok) {
    const pos = state.pos + 1;
    const completed = pos >= state.text.length;
    return {
      ok: true,
      completed,
      nextState: {
        ...state,
        pos,
        attempts,
        startedAt,
        finishedAt: completed ? nowMs : null,
        lastError: false,
      },
    };
  }

  return {
    ok: false,
    completed: false,
    nextState: {
      ...state,
      attempts,
      errors: state.errors + 1,
      startedAt,
      lastError: true,
      errorPulse: state.errorPulse + 1,
    },
  };
}

export function computeTypingMetrics(state: TypingState, nowMs: number) {
  const elapsedSec = state.startedAt
    ? Math.max(0, ((state.finishedAt ?? nowMs) - state.startedAt) / 1000)
    : 0;
  const wpm = elapsedSec >= 0.8 ? Math.round((state.pos / 5) / (elapsedSec / 60)) : 0;
  const accuracy =
    state.attempts > 0 ? Math.round((state.pos / state.attempts) * 100) : 100;
  const progressPct =
    state.text.length > 0 ? Math.round((state.pos / state.text.length) * 100) : 0;
  const isCompleted = state.pos >= state.text.length && state.text.length > 0;
  const nextChar = isCompleted ? null : state.text[state.pos] ?? null;

  return {
    elapsedSec,
    wpm,
    accuracy,
    progressPct,
    isCompleted,
    nextChar,
  };
}
