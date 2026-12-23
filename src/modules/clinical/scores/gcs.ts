export type GcsInput = {
  eye?: number | null;
  verbal?: number | null;
  motor?: number | null;
};

export function calculateGcs(input: GcsInput): {
  total: number;
  subscores: { eye: number; verbal: number; motor: number };
} {
  const eye = clamp(input.eye ?? 0, 1, 4);
  const verbal = clamp(input.verbal ?? 0, 1, 5);
  const motor = clamp(input.motor ?? 0, 1, 6);
  return {
    total: eye + verbal + motor,
    subscores: { eye, verbal, motor },
  };
}

export function isGcsDeteriorating(total: number, previous?: number | null): boolean {
  if (total <= 8) return true;
  if (previous != null && total < previous - 1) return true;
  return false;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}