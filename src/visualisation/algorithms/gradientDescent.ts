import type { SimulationStep } from '../types/visualiser';

export type LossSurfaceId = 'quadratic' | 'linear-mse' | 'non-convex';

export interface LossSurfaceSpec {
  id: LossSurfaceId;
  label: string;
  formulaText: string;
  xLabel: string;
  yLabel: string;
  bounds: [number, number];
  defaultStart: [number, number];
  evaluate: (x: number, y: number) => { loss: number; gx: number; gy: number };
}

export interface GradientStepState {
  x: number;
  y: number;
  loss: number;
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  stepMagnitude: number;
  status: 'running' | 'converged' | 'diverged' | 'max-iterations';
  trail: { x: number; y: number; loss: number }[];
}

export interface GdPresetSpec {
  id: string;
  label: string;
  surfaceId: LossSurfaceId;
  learningRate: number;
  momentum: number;
  startX: number;
  startY: number;
  iterations: number;
}

const MINI_REG_DATA = [
  { x: -1.5, y: -1.8 },
  { x: -0.5, y: -0.3 },
  { x: 0.5, y: 1.2 },
  { x: 1.5, y: 2.7 },
]; // True target: y ≈ 1.5*w + 0.45

export const LOSS_SURFACES: Record<LossSurfaceId, LossSurfaceSpec> = {
  quadratic: {
    id: 'quadratic',
    label: 'Anisotropic Quadratic Bowl',
    formulaText: 'L(θ₁, θ₂) = 0.55·θ₁² + 1.35·θ₂²',
    xLabel: 'θ₁',
    yLabel: 'θ₂',
    bounds: [-3, 3],
    defaultStart: [-2.2, 1.8],
    evaluate: (x, y) => ({
      loss: 0.55 * x * x + 1.35 * y * y,
      gx: 1.1 * x,
      gy: 2.7 * y,
    }),
  },
  'linear-mse': {
    id: 'linear-mse',
    label: 'Linear Regression MSE Surface (w, b)',
    formulaText: 'MSE(w, b) = (1/4) Σ (w·xᵢ + b - yᵢ)²',
    xLabel: 'Weight w',
    yLabel: 'Bias b',
    bounds: [-3, 3],
    defaultStart: [-1.5, -1.8],
    evaluate: (w, b) => {
      let loss = 0;
      let gw = 0;
      let gb = 0;
      const n = MINI_REG_DATA.length;
      for (const p of MINI_REG_DATA) {
        const diff = w * p.x + b - p.y;
        loss += diff * diff;
        gw += 2 * diff * p.x;
        gb += 2 * diff;
      }
      return { loss: loss / n, gx: gw / n, gy: gb / n };
    },
  },
  'non-convex': {
    id: 'non-convex',
    label: 'Non-Convex Educational Landscape',
    formulaText: 'L(x, y) = 0.14·(x² - 1.7)² + 0.65·y² + 0.22·sin(2x)',
    xLabel: 'Parameter x',
    yLabel: 'Parameter y',
    bounds: [-3, 3],
    defaultStart: [-2.4, 1.6],
    evaluate: (x, y) => ({
      loss: 0.14 * (x * x - 1.7) ** 2 + 0.65 * y * y + 0.22 * Math.sin(2 * x),
      gx: 0.56 * x * (x * x - 1.7) + 0.44 * Math.cos(2 * x),
      gy: 1.3 * y,
    }),
  },
};

export const GD_PRESETS: GdPresetSpec[] = [
  {
    id: 'appropriate',
    label: 'Appropriate Learning Rate (η = 0.18)',
    surfaceId: 'quadratic',
    learningRate: 0.18,
    momentum: 0.3,
    startX: -2.2,
    startY: 1.8,
    iterations: 28,
  },
  {
    id: 'too-small',
    label: 'Too Small (η = 0.02 — crawls slowly)',
    surfaceId: 'quadratic',
    learningRate: 0.02,
    momentum: 0,
    startX: -2.2,
    startY: 1.8,
    iterations: 28,
  },
  {
    id: 'oscillating',
    label: 'Oscillating Zig-Zag (η = 0.68)',
    surfaceId: 'quadratic',
    learningRate: 0.68,
    momentum: 0,
    startX: -2.0,
    startY: 1.7,
    iterations: 28,
  },
  {
    id: 'too-large',
    label: 'Too Large / Divergence (η = 0.92)',
    surfaceId: 'quadratic',
    learningRate: 0.92,
    momentum: 0,
    startX: -2.0,
    startY: 1.6,
    iterations: 20,
  },
];

export function runGradientDescentTrajectory(
  surfaceId: LossSurfaceId,
  startX: number,
  startY: number,
  learningRate: number,
  momentum: number,
  maxIterations: number,
): SimulationStep<GradientStepState>[] {
  const surface = LOSS_SURFACES[surfaceId];
  const lr = Math.max(0.001, Math.min(2.0, Number.isFinite(learningRate) ? learningRate : 0.15));
  const beta = Math.max(0, Math.min(0.95, Number.isFinite(momentum) ? momentum : 0));
  const maxIter = Math.max(1, Math.min(60, Math.round(maxIterations)));

  let x = Number.isFinite(startX) ? startX : surface.defaultStart[0];
  let y = Number.isFinite(startY) ? startY : surface.defaultStart[1];
  let vx = 0;
  let vy = 0;

  const trail: { x: number; y: number; loss: number }[] = [];
  const steps: SimulationStep<GradientStepState>[] = [];

  for (let iter = 0; iter <= maxIter; iter++) {
    const { loss, gx, gy } = surface.evaluate(x, y);
    const diverged =
      !Number.isFinite(loss) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      Math.abs(x) > 12 ||
      Math.abs(y) > 12 ||
      loss > 250;

    const gradNorm = Math.hypot(gx, gy);
    const converged = !diverged && gradNorm < 0.015 && iter > 0;

    trail.push({
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
      loss: Number.isFinite(loss) ? loss : 250,
    });

    const nextVx = beta * vx - lr * gx;
    const nextVy = beta * vy - lr * gy;
    const stepMag = Math.hypot(nextVx, nextVy);

    const status: GradientStepState['status'] = diverged
      ? 'diverged'
      : converged
        ? 'converged'
        : iter === maxIter
          ? 'max-iterations'
          : 'running';

    steps.push({
      stepIndex: steps.length,
      iteration: iter,
      title: diverged
        ? 'Diverged! Stopped Safely'
        : converged
          ? 'Converged to Local/Global Minimum'
          : iter === 0
            ? 'Starting Position'
            : 'Gradient Descent Update',
      explanation: diverged
        ? `Loss or coordinate magnitude escaped stability bounds at iteration ${iter}. Reduce learning rate η.`
        : `At (${x.toFixed(2)}, ${y.toFixed(2)}), Loss=${loss.toFixed(3)}, Gradient=[${gx.toFixed(2)}, ${gy.toFixed(2)}], Step size=${stepMag.toFixed(3)}.`,
      hinglishExplanation: diverged
        ? `Step bahut bada hone ki wajah se optimization diverge ho gaya aur safely stop kiya gaya.`
        : `Iteration ${iter}: Position (${x.toFixed(2)}, ${y.toFixed(2)}) par Loss=${loss.toFixed(3)} aur Gradient=[${gx.toFixed(2)}, ${gy.toFixed(2)}] mila.`,
      parameters: { surfaceId, learningRate: lr, momentum: beta },
      calculatedValues: {
        loss: Number((Number.isFinite(loss) ? loss : 250).toFixed(4)),
        gradNorm: Number((Number.isFinite(gradNorm) ? gradNorm : 999).toFixed(4)),
      },
      terminated: status !== 'running',
      terminationReason:
        status === 'diverged'
          ? 'diverged'
          : status === 'converged'
            ? 'converged'
            : status === 'max-iterations'
              ? 'max-iterations'
              : undefined,
      state: {
        x,
        y,
        loss,
        gx,
        gy,
        vx: nextVx,
        vy: nextVy,
        stepMagnitude: stepMag,
        status,
        trail: [...trail],
      },
    });

    if (status !== 'running') break;
    vx = nextVx;
    vy = nextVy;
    x = x + vx;
    y = y + vy;
  }

  return steps;
}
