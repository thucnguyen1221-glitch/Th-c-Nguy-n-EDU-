export type RunnerPhase = 'idle' | 'playing' | 'paused' | 'gameover';

export type RunnerDifficulty = 'easy' | 'normal' | 'hard';

export type ObstacleKind = 'barrier' | 'drone' | 'gate';

export interface RunnerObstacle {
  id: number;
  kind: ObstacleKind;
  word: string;
  typedIndex: number;
  /** Normalized runway progress from 1.0 (spawn on right) down to 0.0 (collision with runner) */
  distance: number;
  speedPerSec: number;
  maxDistance: number;
  bobPhase: number;
  hitFlash: number;
}

export interface RunnerState {
  phase: RunnerPhase;
  difficulty: RunnerDifficulty;
  score: number;
  lives: number;
  maxLives: number;
  level: number;
  combo: number;
  maxCombo: number;
  cleared: number;
  correctChars: number;
  totalAttempts: number;
  obstacle: RunnerObstacle | null;
  nextObstacleId: number;
  statusMessage: string;
  wordCursor: number;
}

export const RUNNER_WORD_TIERS: readonly (readonly string[])[] = [
  ['go', 'key', 'run', 'bit', 'cpu', 'ram', 'web', 'tab', 'app', 'net', 'box', 'dot'],
  ['code', 'loop', 'data', 'file', 'byte', 'grid', 'node', 'disk', 'port', 'link', 'ping', 'hash'],
  ['pixel', 'array', 'input', 'stack', 'queue', 'logic', 'shift', 'enter', 'speed', 'track', 'cloud', 'frame'],
  ['binary', 'python', 'server', 'buffer', 'script', 'string', 'render', 'switch', 'memory', 'module', 'packet', 'vector'],
  ['keyboard', 'compiler', 'protocol', 'variable', 'function', 'database', 'hardware', 'terminal', 'firmware', 'register'],
];

const DIFFICULTY_SPEED_MULT: Record<RunnerDifficulty, number> = {
  easy: 0.78,
  normal: 1.0,
  hard: 1.28,
};

export function createRunnerState(difficulty: RunnerDifficulty = 'normal'): RunnerState {
  return {
    phase: 'idle',
    difficulty,
    score: 0,
    lives: 3,
    maxLives: 3,
    level: 1,
    combo: 0,
    maxCombo: 0,
    cleared: 0,
    correctChars: 0,
    totalAttempts: 0,
    obstacle: null,
    nextObstacleId: 1,
    statusMessage: 'Nhấn Bắt đầu hoặc phím Enter để vào đường đua.',
    wordCursor: 0,
  };
}

export function pickObstacleKind(cleared: number, level: number): ObstacleKind {
  if (cleared === 0) return 'barrier';
  const mod = cleared % 4;
  if (level >= 2 && mod === 3) return 'gate';
  if (mod === 1 || mod === 2) return cleared % 2 === 0 ? 'drone' : 'barrier';
  return 'barrier';
}

export function spawnNextObstacle(state: RunnerState): RunnerState {
  const tierIdx = Math.min(RUNNER_WORD_TIERS.length - 1, Math.floor((state.level - 1) * 0.9) + (state.cleared >= 2 ? 1 : 0));
  const clampedTier = state.cleared === 0 ? 0 : Math.min(RUNNER_WORD_TIERS.length - 1, tierIdx);
  const words = RUNNER_WORD_TIERS[clampedTier];
  const word = words[state.wordCursor % words.length];
  const kind = pickObstacleKind(state.cleared, state.level);

  // Give generous opening time (~7.5s on level 1 normal) and ramp smoothly by level & difficulty
  const baseDuration = Math.max(
    2.6,
    (7.4 - (state.level - 1) * 0.65 + (kind === 'gate' ? 0.9 : 0)) /
      DIFFICULTY_SPEED_MULT[state.difficulty],
  );
  const speedPerSec = 1 / baseDuration;

  const obstacle: RunnerObstacle = {
    id: state.nextObstacleId,
    kind,
    word,
    typedIndex: 0,
    distance: 1.0,
    maxDistance: 1.0,
    speedPerSec,
    bobPhase: state.nextObstacleId * 1.1,
    hitFlash: 0,
  };

  return {
    ...state,
    obstacle,
    nextObstacleId: state.nextObstacleId + 1,
    wordCursor: state.wordCursor + 1,
  };
}

export function startRunnerGame(difficulty: RunnerDifficulty): RunnerState {
  const fresh = createRunnerState(difficulty);
  return spawnNextObstacle({
    ...fresh,
    phase: 'playing',
    statusMessage: 'Gõ từ trên chướng ngại vật để vượt qua!',
  });
}

export interface RunnerStepResult {
  nextState: RunnerState;
  collided: boolean;
  gameOver: boolean;
}

export function stepRunnerSimulation(state: RunnerState, rawDt: number): RunnerStepResult {
  if (state.phase !== 'playing' || !state.obstacle) {
    return { nextState: state, collided: false, gameOver: false };
  }

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const nextDistance = state.obstacle.distance - state.obstacle.speedPerSec * dt;
  const nextFlash = Math.max(0, state.obstacle.hitFlash - dt * 6);

  if (nextDistance <= 0) {
    const nextLives = state.lives - 1;
    if (nextLives <= 0) {
      return {
        collided: true,
        gameOver: true,
        nextState: {
          ...state,
          lives: 0,
          combo: 0,
          phase: 'gameover',
          obstacle: { ...state.obstacle, distance: 0, hitFlash: 1 },
          statusMessage: `Kết thúc lượt chạy · Tổng điểm ${state.score}`,
        },
      };
    }

    const afterHit = spawnNextObstacle({
      ...state,
      lives: nextLives,
      combo: 0,
      statusMessage: `Va chạm! Còn ${nextLives} lá chắn — tập trung gõ chính xác.`,
    });

    return {
      collided: true,
      gameOver: false,
      nextState: afterHit,
    };
  }

  return {
    collided: false,
    gameOver: false,
    nextState: {
      ...state,
      obstacle: {
        ...state.obstacle,
        distance: nextDistance,
        bobPhase: state.obstacle.bobPhase + dt * 4.5,
        hitFlash: nextFlash,
      },
    },
  };
}

export interface RunnerInputResult {
  nextState: RunnerState;
  ok: boolean;
  clearedObstacle: RunnerObstacle | null;
  pointsAwarded: number;
  leveledUp: boolean;
}

export function applyRunnerChar(state: RunnerState, ch: string): RunnerInputResult {
  if (state.phase !== 'playing' || !state.obstacle) {
    return {
      nextState: state,
      ok: false,
      clearedObstacle: null,
      pointsAwarded: 0,
      leveledUp: false,
    };
  }

  const targetChar = state.obstacle.word[state.obstacle.typedIndex];
  const ok = ch.toLowerCase() === targetChar?.toLowerCase();

  if (!ok) {
    return {
      ok: false,
      clearedObstacle: null,
      pointsAwarded: 0,
      leveledUp: false,
      nextState: {
        ...state,
        combo: 0,
        totalAttempts: state.totalAttempts + 1,
        statusMessage: `Sai phím! Cần gõ "${targetChar?.toUpperCase() ?? ''}"`,
      },
    };
  }

  const nextIndex = state.obstacle.typedIndex + 1;
  const totalAttempts = state.totalAttempts + 1;
  const correctChars = state.correctChars + 1;

  if (nextIndex >= state.obstacle.word.length) {
    const clearedObstacle = { ...state.obstacle, typedIndex: nextIndex };
    const nextCleared = state.cleared + 1;
    const nextCombo = state.combo + 1;
    const nextMaxCombo = Math.max(state.maxCombo, nextCombo);
    const speedBonus = Math.round(state.obstacle.distance * 15);
    const kindBonus = state.obstacle.kind === 'gate' ? 20 : state.obstacle.kind === 'drone' ? 10 : 0;
    const pointsAwarded = state.obstacle.word.length * 10 + nextCombo * 5 + speedBonus + kindBonus;
    const nextScore = state.score + pointsAwarded;
    const nextLevel = 1 + Math.floor(nextCleared / 4);
    const leveledUp = nextLevel > state.level;

    const spawned = spawnNextObstacle({
      ...state,
      score: nextScore,
      cleared: nextCleared,
      combo: nextCombo,
      maxCombo: nextMaxCombo,
      level: nextLevel,
      correctChars,
      totalAttempts,
      statusMessage: leveledUp
        ? `Tăng tốc lên Màn ${nextLevel}! +${pointsAwarded} điểm`
        : `Vượt chuẩn xác! +${pointsAwarded} điểm · Chuỗi x${nextCombo}`,
    });

    return {
      ok: true,
      clearedObstacle,
      pointsAwarded,
      leveledUp,
      nextState: spawned,
    };
  }

  return {
    ok: true,
    clearedObstacle: null,
    pointsAwarded: 0,
    leveledUp: false,
    nextState: {
      ...state,
      correctChars,
      totalAttempts,
      obstacle: {
        ...state.obstacle,
        typedIndex: nextIndex,
        hitFlash: 0.75,
      },
    },
  };
}

export function getRunnerAccuracy(state: RunnerState): number {
  if (state.totalAttempts === 0) return 100;
  return Math.round((state.correctChars / state.totalAttempts) * 100);
}
