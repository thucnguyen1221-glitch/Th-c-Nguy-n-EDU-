import { useEffect, useRef } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  getRunnerAccuracy,
  type ObstacleKind,
  type RunnerDifficulty,
  type RunnerState,
} from '../logic/runnerEngine';

interface RunnerStageProps {
  runnerState: RunnerState;
  runnerStateRef: React.MutableRefObject<RunnerState>;
  bestScore: number;
  lastEventRef: React.MutableRefObject<RunnerVisualEvent | null>;
  onStart: (difficulty?: RunnerDifficulty) => void;
  onPauseToggle: () => void;
  onReset: () => void;
  onChangeDifficulty: (difficulty: RunnerDifficulty) => void;
  onTickFrame: (dt: number) => void;
}

export interface RunnerVisualEvent {
  seq: number;
  type: 'char-ok' | 'char-bad' | 'clear' | 'collision';
  obstacleKind?: ObstacleKind;
  distance?: number;
  points?: number;
  combo?: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'square' | 'spark' | 'ring';
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface BeamEffect {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

const POOL_SIZE = 120;
const FLOAT_POOL_SIZE = 12;

const DIFFICULTY_LABELS: Record<RunnerDifficulty, string> = {
  easy: 'Cơ bản',
  normal: 'Tiêu chuẩn',
  hard: 'Tốc độ cao',
};

function ShieldPipIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        d="M12 2.8L4.5 5.8V11.7C4.5 16.5 7.7 20.4 12 21.8C16.3 20.4 19.5 16.5 19.5 11.7V5.8L12 2.8Z"
        fill={filled ? '#f56224' : '#252730'}
        stroke={filled ? '#ffd2be' : '#4a4e5c'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M12 5.4V18.6M8.2 9.8H15.8"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function RunnerStage({
  runnerState,
  runnerStateRef,
  bestScore,
  lastEventRef,
  onStart,
  onPauseToggle,
  onReset,
  onChangeDifficulty,
  onTickFrame,
}: RunnerStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onTickRef = useRef(onTickFrame);
  onTickRef.current = onTickFrame;

  // Mount Canvas 2D renderer & 60 FPS loop once; state reads through refs to prevent canvas teardown
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 1000;
    let height = 276;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(240, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Pre-allocated zero-GC particle & popup pools
    const particles: Particle[] = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 0.4,
      color: '#f56224',
      shape: 'square',
    }));
    let particleCursor = 0;

    const floats: FloatingText[] = Array.from({ length: FLOAT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -45,
      life: 0,
      maxLife: 0.85,
      text: '',
      color: '#ffffff',
    }));
    let floatCursor = 0;

    const beam: BeamEffect = { active: false, x1: 0, y1: 0, x2: 0, y2: 0, life: 0, maxLife: 0.14 };

    const spawnParticle = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      size: number,
      maxLife: number,
      color: string,
      shape: Particle['shape'] = 'square',
    ) => {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % POOL_SIZE;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.color = color;
      p.shape = shape;
    };

    const spawnFloat = (x: number, y: number, text: string, color: string) => {
      const f = floats[floatCursor];
      floatCursor = (floatCursor + 1) % FLOAT_POOL_SIZE;
      f.active = true;
      f.x = x;
      f.y = y;
      f.vy = -44;
      f.life = 0.85;
      f.maxLife = 0.85;
      f.text = text;
      f.color = color;
    };

    // Visual animation state (decoupled from React)
    let scrollDist = 0;
    let stridePhase = 0;
    let runnerY = 0; // height above ground
    let runnerVy = 0;
    let squashX = 1;
    let squashY = 1;
    let hurtFlash = 0;
    let wrongShake = 0;
    let trauma = 0;
    let hitstop = 0;
    let ambientTime = 0;
    let footstepAccum = 0;
    let processedSeq = lastEventRef.current?.seq ?? 0;

    // Ghost defeated obstacle dissolve animation
    let ghostObs: {
      active: boolean;
      x: number;
      kind: ObstacleKind;
      life: number;
      maxLife: number;
    } = { active: false, x: 0, kind: 'barrier', life: 0, maxLife: 0.36 };

    const getRunnerX = () => Math.max(88, Math.min(168, width * 0.14));
    const getGroundY = () => height - 48;
    const distanceToX = (dist: number) => {
      const rx = getRunnerX() + 34;
      const rightEdge = width - 74;
      return rx + (rightEdge - rx) * Math.max(0, Math.min(1, dist));
    };

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      ambientTime += dt;

      const cur = runnerStateRef.current;

      // Handle discrete visual events emitted by React input/collision handlers
      const ev = lastEventRef.current;
      if (ev && ev.seq !== processedSeq) {
        processedSeq = ev.seq;
        const rx = getRunnerX();
        const gy = getGroundY();
        const ox = distanceToX(ev.distance ?? 0.5);
        const oy = ev.obstacleKind === 'drone' ? gy - 54 : gy - 28;

        if (ev.type === 'char-ok') {
          // Energy pulse bolt from runner visor to obstacle
          beam.active = true;
          beam.x1 = rx + 18;
          beam.y1 = gy - 34 - runnerY;
          beam.x2 = ox;
          beam.y2 = oy;
          beam.life = 0.13;
          beam.maxLife = 0.13;
          for (let i = 0; i < 6; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 70 + Math.random() * 140;
            spawnParticle(
              ox,
              oy,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd - 20,
              3 + Math.random() * 2.5,
              0.28 + Math.random() * 0.14,
              i % 2 === 0 ? '#f56224' : '#fde047',
              'spark',
            );
          }
        } else if (ev.type === 'char-bad') {
          wrongShake = 1;
          trauma = Math.min(0.35, trauma + 0.14);
        } else if (ev.type === 'clear') {
          hitstop = 0.038;
          trauma = Math.min(0.42, trauma + 0.18);
          // Vault leap with squash-and-stretch takeoff
          runnerVy = 395;
          squashX = 0.84;
          squashY = 1.2;

          ghostObs = {
            active: true,
            x: ox,
            kind: ev.obstacleKind ?? 'barrier',
            life: 0.34,
            maxLife: 0.34,
          };

          // Shockwave ring + shatter particles
          spawnParticle(ox, oy, 0, 0, 12, 0.32, '#f56224', 'ring');
          for (let i = 0; i < 20; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 90 + Math.random() * 220;
            spawnParticle(
              ox,
              oy,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd - 65,
              3.5 + Math.random() * 4.5,
              0.38 + Math.random() * 0.25,
              i % 3 === 0 ? '#4ade80' : i % 3 === 1 ? '#f56224' : '#e4e6ec',
              'square',
            );
          }
          spawnFloat(
            ox,
            oy - 26,
            `+${ev.points ?? 10}${ev.combo && ev.combo >= 2 ? ` · x${ev.combo}` : ''}`,
            '#4ade80',
          );
        } else if (ev.type === 'collision') {
          hitstop = 0.062;
          trauma = 0.72;
          hurtFlash = 0.55;
          squashX = 1.24;
          squashY = 0.78;
          for (let i = 0; i < 22; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 80 + Math.random() * 210;
            spawnParticle(
              rx + 12,
              gy - 24,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd - 50,
              4 + Math.random() * 4,
              0.35 + Math.random() * 0.25,
              i % 2 === 0 ? '#fb7185' : '#f97316',
              'square',
            );
          }
          spawnFloat(rx + 16, gy - 60, '-1 LÁ CHẮN', '#fb7185');
        }
      }

      // Advance simulation (respecting hitstop freeze)
      const isPlaying = cur.phase === 'playing';
      const isIdle = cur.phase === 'idle';
      let simDt = dt;
      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - dt);
        simDt = 0;
      }

      if (isPlaying && simDt > 0) {
        onTickRef.current(simDt);
      }

      // Update world scroll & distance-synced runner gait
      const runSpeed = isPlaying ? 210 + (cur.level - 1) * 32 : isIdle ? 58 : 0;
      if (simDt > 0) {
        scrollDist += runSpeed * simDt;
        stridePhase += (runSpeed / 26) * simDt;

        // Jump physics + landing squash
        if (runnerY > 0 || runnerVy > 0) {
          runnerY += runnerVy * simDt;
          runnerVy -= 1320 * simDt;
          if (runnerY <= 0) {
            runnerY = 0;
            runnerVy = 0;
            squashX = 1.22;
            squashY = 0.78;
            // Landing dust burst
            const rx = getRunnerX();
            const gy = getGroundY();
            for (let i = 0; i < 5; i++) {
              spawnParticle(
                rx + (Math.random() - 0.5) * 16,
                gy - 2,
                -45 - Math.random() * 65,
                -20 - Math.random() * 35,
                3 + Math.random() * 2,
                0.26,
                'rgba(226,232,240,0.6)',
                'square',
              );
            }
          }
        } else if (isPlaying) {
          footstepAccum += runSpeed * simDt;
          if (footstepAccum > 78) {
            footstepAccum = 0;
            spawnParticle(
              getRunnerX() - 6,
              getGroundY() - 2,
              -70 - Math.random() * 40,
              -12 - Math.random() * 20,
              2.5,
              0.22,
              'rgba(203,213,225,0.45)',
              'square',
            );
          }
        }
      }

      // Exponentially damp visual feedback timers (always tick in real dt)
      const damp = 1 - Math.exp(-14 * dt);
      squashX += (1 - squashX) * damp;
      squashY += (1 - squashY) * damp;
      hurtFlash = Math.max(0, hurtFlash - dt * 1.9);
      wrongShake = Math.max(0, wrongShake - dt * 6);
      trauma = Math.max(0, trauma - dt * 2.1);

      if (beam.active) {
        beam.life -= dt;
        if (beam.life <= 0) beam.active = false;
      }

      if (ghostObs.active) {
        ghostObs.life -= dt;
        ghostObs.x -= runSpeed * 0.45 * dt;
        if (ghostObs.life <= 0) ghostObs.active = false;
      }

      for (let i = 0; i < POOL_SIZE; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.shape === 'square') {
          p.vy += 420 * dt;
        }
      }

      for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
        const f = floats[i];
        if (!f.active) continue;
        f.life -= dt;
        if (f.life <= 0) {
          f.active = false;
          continue;
        }
        f.y += f.vy * dt;
      }

      // ===================== RENDER SCENE =====================
      ctx.save();
      ctx.scale(dpr, dpr);

      // Camera shake (trauma squared)
      const shakeMag = trauma * trauma * 10;
      const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
      const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
      ctx.translate(shakeX, shakeY);

      const groundY = getGroundY();

      // 1. Sky backdrop (crisp dusk-slate architectural gradient matching MK·78 palette)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, '#181c26');
      skyGrad.addColorStop(0.55, '#252b3b');
      skyGrad.addColorStop(1, '#343c50');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-16, -16, width + 32, height + 32);

      // Subtle architectural sun/horizon warm glow on right
      const horizonGlow = ctx.createRadialGradient(
        width * 0.82,
        groundY - 14,
        10,
        width * 0.82,
        groundY - 14,
        width * 0.44,
      );
      horizonGlow.addColorStop(0, 'rgba(245, 98, 36, 0.25)');
      horizonGlow.addColorStop(0.5, 'rgba(245, 98, 36, 0.08)');
      horizonGlow.addColorStop(1, 'rgba(245, 98, 36, 0)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, 0, width, groundY);

      // 2. Parallax Layer 1: Distant architectural towers
      const farSpan = 140;
      const farOffset = (scrollDist * 0.14) % farSpan;
      ctx.fillStyle = '#1d202b';
      for (let x = -farSpan; x < width + farSpan; x += farSpan) {
        const bx = x - farOffset;
        const idx = Math.abs(Math.round((x + scrollDist * 0.14) / farSpan));
        const h1 = 44 + ((idx * 37) % 54);
        const h2 = 30 + ((idx * 53) % 42);
        ctx.fillRect(bx, groundY - h1, 52, h1);
        ctx.fillRect(bx + 62, groundY - h2, 42, h2);
      }

      // 3. Parallax Layer 2: Mid-ground signal pylons & horizontal guide grid
      const midSpan = 190;
      const midOffset = (scrollDist * 0.36) % midSpan;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let y = groundY - 36; y > 28; y -= 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      for (let x = -midSpan; x < width + midSpan; x += midSpan) {
        const px = x - midOffset;
        ctx.fillStyle = '#252936';
        ctx.fillRect(px, groundY - 76, 6, 76);
        ctx.fillRect(px - 8, groundY - 76, 22, 3);
        ctx.fillStyle = 'rgba(245, 98, 36, 0.45)';
        ctx.fillRect(px + 1, groundY - 72, 4, 4);
      }

      // 4. Foreground Industrial Runway Track Deck
      ctx.fillStyle = '#15171d';
      ctx.fillRect(-16, groundY, width + 32, height - groundY + 16);

      // Crisp runway surface rail
      ctx.fillStyle = '#3a3e4d';
      ctx.fillRect(0, groundY, width, 2.5);

      // Moving distance hash ticks on deck
      const tickSpan = 48;
      const tickOffset = scrollDist % tickSpan;
      ctx.fillStyle = '#2b2f3c';
      for (let x = -tickSpan; x < width + tickSpan; x += tickSpan) {
        const tx = x - tickOffset;
        ctx.fillRect(tx, groundY + 12, 22, 3);
      }

      // Subtle orange runner lane accent line
      ctx.fillStyle = 'rgba(245, 98, 36, 0.35)';
      ctx.fillRect(0, groundY + 26, width, 1.5);

      // 5. Ghost dissolving cleared obstacle (KO transition)
      if (ghostObs.active) {
        const t = ghostObs.life / ghostObs.maxLife;
        ctx.save();
        ctx.globalAlpha = t * 0.7;
        ctx.translate(ghostObs.x, groundY - 22);
        ctx.rotate((1 - t) * 0.45);
        ctx.scale(1 + (1 - t) * 0.35, t);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-16, -16, 32, 32);
        ctx.restore();
      }

      // 6. Active Obstacle + Floating Word Badge
      const obs = cur.obstacle;
      if (obs && (cur.phase === 'playing' || cur.phase === 'paused')) {
        const ox = distanceToX(obs.distance);
        const danger = obs.distance < 0.28;
        const bob = obs.kind === 'drone' ? Math.sin(obs.bobPhase) * 6 : 0;
        const obsTopY = obs.kind === 'drone' ? groundY - 76 + bob : obs.kind === 'gate' ? groundY - 72 : groundY - 46;

        // Danger ground pulse telegraph when approaching closely
        if (danger) {
          const pulse = 0.5 + 0.5 * Math.sin(ambientTime * 18);
          ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + pulse * 0.22})`;
          ctx.fillRect(getRunnerX() + 18, groundY - 2, Math.max(0, ox - getRunnerX() - 18), 4);
        }

        // Draw obstacle silhouette by archetype
        ctx.save();
        if (obs.kind === 'barrier') {
          // Industrial Hazard Barricade
          ctx.fillStyle = obs.hitFlash > 0.1 ? '#ffffff' : '#2f3340';
          ctx.strokeStyle = danger ? '#fb7185' : '#f56224';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(ox - 20, groundY - 40, 40, 40, 6);
          ctx.fill();
          ctx.stroke();

          // Diagonal industrial stripes
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(ox - 18, groundY - 38, 36, 36, 4);
          ctx.clip();
          ctx.fillStyle = obs.hitFlash > 0.1 ? '#fed7aa' : 'rgba(245, 98, 36, 0.82)';
          for (let s = -24; s <= 44; s += 14) {
            ctx.beginPath();
            ctx.moveTo(ox - 20 + s, groundY);
            ctx.lineTo(ox - 20 + s + 6, groundY);
            ctx.lineTo(ox - 20 + s + 16, groundY - 40);
            ctx.lineTo(ox - 20 + s + 10, groundY - 40);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Top beacon light
          ctx.fillStyle = danger ? '#fb7185' : '#fbbf24';
          ctx.beginPath();
          ctx.arc(ox, groundY - 44, 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (obs.kind === 'drone') {
          // Hovering Recon Drone
          const dy = groundY - 54 + bob;
          // Ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.ellipse(ox, groundY + 1, 18, 4, 0, 0, Math.PI * 2);
          ctx.fill();

          // Scanning cone
          ctx.fillStyle = danger ? 'rgba(251, 113, 133, 0.14)' : 'rgba(245, 98, 36, 0.11)';
          ctx.beginPath();
          ctx.moveTo(ox, dy + 10);
          ctx.lineTo(ox - 22, groundY);
          ctx.lineTo(ox + 22, groundY);
          ctx.closePath();
          ctx.fill();

          // Rotor arms + spinning blades
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(ox - 24, dy - 6);
          ctx.lineTo(ox + 24, dy - 6);
          ctx.stroke();

          const rotorW = 10 + Math.sin(ambientTime * 48) * 5;
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox - 22 - rotorW, dy - 10);
          ctx.lineTo(ox - 22 + rotorW, dy - 10);
          ctx.moveTo(ox + 22 - rotorW, dy - 10);
          ctx.lineTo(ox + 22 + rotorW, dy - 10);
          ctx.stroke();

          // Core chassis
          ctx.fillStyle = obs.hitFlash > 0.1 ? '#ffffff' : '#282c38';
          ctx.strokeStyle = danger ? '#fb7185' : '#e2e8f0';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(ox - 17, dy - 10, 34, 20, 8);
          ctx.fill();
          ctx.stroke();

          // Drone visor eye
          ctx.fillStyle = danger ? '#fb7185' : '#f56224';
          ctx.beginPath();
          ctx.arc(ox - 6, dy, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Heavy Security Laser Gate
          const progress = obs.word.length > 0 ? obs.typedIndex / obs.word.length : 0;
          ctx.fillStyle = '#252936';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.5;
          // Left & right gate pillars
          ctx.beginPath();
          ctx.roundRect(ox - 18, groundY - 68, 9, 68, 3);
          ctx.roundRect(ox + 9, groundY - 68, 9, 68, 3);
          ctx.fill();
          ctx.stroke();

          // Laser bars (extinguish top-down as user types letters)
          const bars = 4;
          for (let b = 0; b < bars; b++) {
            const barUnlocked = progress >= (b + 1) / bars;
            if (!barUnlocked) {
              ctx.fillStyle = obs.hitFlash > 0.1 ? '#ffffff' : danger ? '#fb7185' : '#f56224';
              ctx.fillRect(ox - 9, groundY - 58 + b * 14, 18, 4);
            }
          }
        }
        ctx.restore();

        // Crisp Word Plate anchored directly above the obstacle (clamped inside viewport)
        ctx.save();
        ctx.font = '700 17px "JetBrains Mono", monospace';
        const charWidths = Array.from(obs.word).map((c) => Math.max(12, ctx.measureText(c).width + 3));
        const totalWordW = charWidths.reduce((a, b) => a + b, 0);
        const padX = 14;
        const plateW = Math.max(66, totalWordW + padX * 2);
        const plateH = 34;
        const shakeOffset = wrongShake > 0 ? Math.sin(wrongShake * 28) * 5 : 0;
        const plateX = Math.max(16, Math.min(width - plateW - 16, ox - plateW / 2)) + shakeOffset;
        const plateY = Math.max(46, obsTopY - 46);

        // Plate shadow & solid surface
        ctx.fillStyle = '#111319';
        ctx.strokeStyle = wrongShake > 0.1 ? '#fb7185' : danger ? '#fb7185' : '#f56224';
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.roundRect(plateX, plateY, plateW, plateH, 8);
        ctx.fill();
        ctx.stroke();

        // Pointer stem down to obstacle
        ctx.fillStyle = danger ? '#fb7185' : '#f56224';
        ctx.beginPath();
        ctx.moveTo(Math.max(plateX + 10, Math.min(plateX + plateW - 10, ox)) - 5, plateY + plateH);
        ctx.lineTo(Math.max(plateX + 10, Math.min(plateX + plateW - 10, ox)) + 5, plateY + plateH);
        ctx.lineTo(Math.max(plateX + 10, Math.min(plateX + plateW - 10, ox)), plateY + plateH + 6);
        ctx.closePath();
        ctx.fill();

        // Render characters inside word plate
        let cx = plateX + (plateW - totalWordW) / 2;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        const textY = plateY + plateH / 2 + 1;

        for (let i = 0; i < obs.word.length; i++) {
          const cw = charWidths[i];
          const midX = cx + cw / 2;
          if (i === obs.typedIndex) {
            ctx.fillStyle = wrongShake > 0.1 ? '#be123c' : '#f56224';
            ctx.beginPath();
            ctx.roundRect(cx - 1, plateY + 5, cw + 2, plateH - 10, 4);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
          } else if (i < obs.typedIndex) {
            ctx.fillStyle = '#4ade80';
          } else {
            ctx.fillStyle = '#e4e6ec';
          }
          ctx.fillText(obs.word[i], midX, textY);
          cx += cw;
        }
        ctx.restore();
      }

      // 7. Energy Beam Bolt on correct keystroke
      if (beam.active) {
        const a = beam.life / beam.maxLife;
        ctx.save();
        ctx.strokeStyle = `rgba(245, 98, 36, ${a})`;
        ctx.lineWidth = 3 * a + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(beam.x1, beam.y1);
        ctx.lineTo(beam.x2, beam.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 245, 225, ${a})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // 8. Articulated Mechanical Sprinter Character
      const rx = getRunnerX();
      const ry = groundY - runnerY;
      const inAir = runnerY > 2;
      const stride = Math.sin(stridePhase);
      const oppStride = Math.sin(stridePhase + Math.PI);

      // Dynamic ground shadow shrinks as runner vaults higher
      const shadowScale = Math.max(0.45, 1 - runnerY / 160);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(rx, groundY + 2, 18 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(squashX, squashY);

      // Subtle forward lean while sprinting or vault tilt in air
      const bodyTilt = inAir ? -0.14 + Math.min(0.28, -runnerVy / 1400) : isPlaying ? 0.14 : 0.03;
      const bobY = inAir ? 0 : Math.abs(stride) * -3.5;
      ctx.translate(0, bobY);

      // Flowing orange energy scarf behind neck
      ctx.save();
      ctx.strokeStyle = '#f56224';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -33);
      const wave1 = Math.sin(ambientTime * 14) * 4;
      const wave2 = Math.cos(ambientTime * 14) * 6;
      ctx.quadraticCurveTo(-18, -35 + wave1, -30, -29 + wave2);
      ctx.stroke();
      ctx.restore();

      const torsoColor = hurtFlash > 0.15 ? '#fb7185' : '#e4e6ec';
      const limbBack = '#64748b';
      const limbFront = '#cbd5e1';

      // Back Leg
      ctx.strokeStyle = limbBack;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      if (inAir) {
        ctx.lineTo(-11, -8);
        ctx.lineTo(-16, -2);
      } else {
        ctx.lineTo(oppStride * 11, -7);
        ctx.lineTo(oppStride * 14 - 4, -1);
      }
      ctx.stroke();

      // Back Arm
      ctx.strokeStyle = limbBack;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(2, -30);
      ctx.lineTo(stride * 10 - 2, -21);
      ctx.stroke();

      // Torso (sleek angled runner vest)
      ctx.save();
      ctx.rotate(bodyTilt);
      ctx.fillStyle = '#252834';
      ctx.strokeStyle = torsoColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-8, -34, 16, 20, 5);
      ctx.fill();
      ctx.stroke();

      // Chest core indicator
      ctx.fillStyle = '#f56224';
      ctx.fillRect(1, -28, 4, 8);

      // Head / Helmet
      ctx.fillStyle = torsoColor;
      ctx.beginPath();
      ctx.roundRect(-7, -49, 17, 14, 6);
      ctx.fill();

      // Visor
      ctx.fillStyle = '#f56224';
      ctx.beginPath();
      ctx.roundRect(2, -46, 9, 6, 2.5);
      ctx.fill();
      ctx.restore();

      // Front Leg
      ctx.strokeStyle = limbFront;
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1, -16);
      if (inAir) {
        ctx.lineTo(12, -10);
        ctx.lineTo(10, -2);
      } else {
        ctx.lineTo(stride * 12, -7);
        ctx.lineTo(stride * 15 - 3, -1);
      }
      ctx.stroke();

      // Front Arm
      ctx.strokeStyle = limbFront;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(2, -30);
      ctx.lineTo(oppStride * 11 + 4, -20);
      ctx.stroke();

      ctx.restore();

      // 9. Pooled Particles
      for (let i = 0; i < POOL_SIZE; i++) {
        const p = particles[i];
        if (!p.active) continue;
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.shape === 'ring') {
          const radius = p.size + (1 - alpha) * 44;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.5 * alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === 'spark') {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size * 1.4, p.size * 0.7);
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.restore();
      }

      // 10. Floating Score Popups
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
        const f = floats[i];
        if (!f.active) continue;
        const alpha = Math.min(1, (f.life / f.maxLife) * 1.5);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#0f1117';
        ctx.fillText(f.text, f.x + 1, f.y + 1);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [lastEventRef, runnerStateRef]);

  const accuracy = getRunnerAccuracy(runnerState);
  const nextChar =
    runnerState.phase === 'playing' && runnerState.obstacle
      ? runnerState.obstacle.word[runnerState.obstacle.typedIndex]
      : null;

  return (
    <section
      aria-label="Trò chơi Typing Runner vượt chướng ngại vật"
      className="bg-white border border-[#dfdfd9] rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      {/* Compact Game Stage Canvas with World-Matched Perimeter HUD (No backdrop-blur!) */}
      <div
        ref={containerRef}
        className="relative w-full h-[284px] rounded-xl overflow-hidden border border-[#2d303c] bg-[#181c26]"
      >
        <canvas
          ref={canvasRef}
          className="block w-full h-full"
          data-testid="runner-canvas"
          aria-label="Đường đua Typing Runner"
        />

        {/* Perimeter HUD Overlay (hidden on idle title screen to keep stage clean) */}
        {runnerState.phase !== 'idle' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3.5">
            {/* Top HUD Cluster */}
            <div className="flex items-start justify-between gap-3">
              {/* Left: Vitality Shield Pips + Level */}
              <div className="flex items-center gap-3 bg-[#12141b]/90 border border-[#303442] rounded-lg px-3 py-1.5">
                <div className="flex items-center gap-1" aria-label={`Còn ${runnerState.lives} trên ${runnerState.maxLives} lá chắn`}>
                  {Array.from({ length: runnerState.maxLives }).map((_, idx) => (
                    <ShieldPipIcon key={idx} filled={idx < runnerState.lives} />
                  ))}
                </div>
                <span className="h-4 w-px bg-[#303442]" aria-hidden="true" />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[10px] font-semibold tracking-wider text-[#94a3b8]">MÀN</span>
                  <span
                    className="font-mono-tech text-sm font-bold text-white tabular-nums"
                    data-testid="runner-level"
                  >
                    {runnerState.level}
                  </span>
                </div>
              </div>

              {/* Right: Score, Combo & Utility Buttons */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-3.5 bg-[#12141b]/90 border border-[#303442] rounded-lg px-3.5 py-1.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider text-[#94a3b8]">ĐIỂM</span>
                    <span
                      className="font-mono-tech text-base font-bold text-white tabular-nums"
                      data-testid="runner-score"
                    >
                      {runnerState.score}
                    </span>
                  </div>
                  <span className="h-4 w-px bg-[#303442]" aria-hidden="true" />
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[10px] font-semibold tracking-wider text-[#94a3b8]">CHUỖI</span>
                    <span
                      className={`font-mono-tech text-base font-bold tabular-nums ${
                        runnerState.combo >= 3 ? 'text-[#f56224]' : 'text-[#e2e8f0]'
                      }`}
                      data-testid="runner-combo"
                    >
                      x{runnerState.combo}
                    </span>
                  </div>
                </div>

                {runnerState.phase === 'playing' || runnerState.phase === 'paused' ? (
                  <div className="pointer-events-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onPauseToggle();
                      }}
                      aria-label={runnerState.phase === 'paused' ? 'Tiếp tục trò chơi' : 'Tạm dừng trò chơi'}
                      title="Tạm dừng (Esc)"
                      className="w-9 h-9 rounded-lg bg-[#12141b]/90 border border-[#343847] text-[#e2e8f0] hover:border-[#f56224] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {runnerState.phase === 'paused' ? (
                        <Play className="w-4 h-4" />
                      ) : (
                        <Pause className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onReset();
                      }}
                      aria-label="Chơi lại từ đầu"
                      title="Chơi lại"
                      className="w-9 h-9 rounded-lg bg-[#12141b]/90 border border-[#343847] text-[#e2e8f0] hover:border-[#f56224] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Bottom Subtle Live Message Strip (only during active play) */}
            {runnerState.phase === 'playing' && (
              <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
                <span className="bg-[#12141b]/85 px-2.5 py-1 rounded-md border border-[#2d3140]" aria-live="polite">
                  {runnerState.statusMessage}
                </span>
                {nextChar && (
                  <span className="hidden sm:inline-flex items-center gap-1.5 bg-[#12141b]/85 px-2.5 py-1 rounded-md border border-[#2d3140]">
                    <span className="text-[#94a3b8]">Phím cần gõ:</span>
                    <strong className="font-mono-tech text-[#f56224]">{nextChar.toUpperCase()}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Title / Ready Overlay (Idle State) */}
        {runnerState.phase === 'idle' && (
          <div className="absolute inset-0 bg-[#12141b]/72 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#191b24] border border-[#343847] rounded-xl px-6 py-5 text-center shadow-2xl">
              <h2 className="text-xl font-bold text-white tracking-tight">
                Typing Runner · Vượt chướng ngại vật
              </h2>
              <p className="text-xs text-[#a1a7b8] mt-1.5">
                Gõ chính xác từ khóa trên rào chắn, drone và cổng bảo mật trước khi chúng chạm nhân vật.
              </p>

              {/* Difficulty Segmented Selector */}
              <div
                className="mt-4 inline-flex items-center gap-1 p-1 rounded-lg bg-[#111319] border border-[#2b2f3d]"
                role="group"
                aria-label="Chọn độ khó"
              >
                {(['easy', 'normal', 'hard'] as RunnerDifficulty[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => onChangeDifficulty(diff)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      runnerState.difficulty === diff
                        ? 'bg-[#2c303e] text-white'
                        : 'text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_LABELS[diff]}
                  </button>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStart();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#f56224] hover:bg-[#e05216] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Bắt đầu chạy
                </button>
                {bestScore > 0 && (
                  <span className="text-xs text-[#94a3b8] tabular-nums">
                    Kỷ lục: <strong className="font-mono-tech text-white">{bestScore}</strong>
                  </span>
                )}
              </div>

              <p className="mt-3 text-[11px] text-[#7c8396]">
                Enter để bắt đầu · Esc để tạm dừng · Gõ trực tiếp trên bàn phím
              </p>
            </div>
          </div>
        )}

        {/* Pause Modal Overlay */}
        {runnerState.phase === 'paused' && (
          <div className="absolute inset-0 bg-[#12141b]/78 flex items-center justify-center p-4">
            <div className="max-w-xs w-full bg-[#191b24] border border-[#343847] rounded-xl px-6 py-5 text-center shadow-2xl">
              <h2 className="text-lg font-bold text-white">Đang tạm dừng</h2>
              <p className="text-xs text-[#94a3b8] mt-1 tabular-nums">
                Điểm hiện tại: {runnerState.score} · Màn {runnerState.level}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPauseToggle();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#f56224] hover:bg-[#e05216] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Tiếp tục
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStart();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#272b38] hover:bg-[#323747] text-[#e2e8f0] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Chơi lại
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Modal Overlay */}
        {runnerState.phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#12141b]/82 flex items-center justify-center p-4">
            <div
              className="max-w-sm w-full bg-[#191b24] border border-[#3b3f52] rounded-xl px-6 py-5 text-center shadow-2xl"
              data-testid="runner-gameover"
            >
              <h2 className="text-lg font-bold text-white">Hoàn thành lượt chạy</h2>

              <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#12141b] border border-[#2b2f3d] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-[#94a3b8]">ĐIỂM</div>
                  <div className="font-mono-tech text-base font-bold text-[#f56224] tabular-nums">
                    {runnerState.score}
                  </div>
                </div>
                <div className="bg-[#12141b] border border-[#2b2f3d] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-[#94a3b8]">VƯỢT QUA</div>
                  <div className="font-mono-tech text-base font-bold text-white tabular-nums">
                    {runnerState.cleared}
                  </div>
                </div>
                <div className="bg-[#12141b] border border-[#2b2f3d] rounded-lg py-2 px-1">
                  <div className="text-[10px] text-[#94a3b8]">CHÍNH XÁC</div>
                  <div className="font-mono-tech text-base font-bold text-[#4ade80] tabular-nums">
                    {accuracy}%
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-xs text-[#94a3b8] tabular-nums">
                Màn đạt được: {runnerState.level} · Chuỗi cao nhất: x{runnerState.maxCombo} · Kỷ lục:{' '}
                <strong className="text-white">{Math.max(bestScore, runnerState.score)}</strong>
              </p>

              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStart();
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#f56224] hover:bg-[#e05216] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Chơi lại
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="px-4 py-2 rounded-lg bg-[#272b38] hover:bg-[#323747] text-[#e2e8f0] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Đổi độ khó
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
