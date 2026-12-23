export type SofaInput = {
  pao2FiO2?: number | null;
  platelets?: number | null;
  bilirubin?: number | null;
  map?: number | null;
  gcs?: number | null;
  creatinine?: number | null;
  urineOutput?: number | null;
  vasopressors?: boolean;
};

function scoreRespiration(pao2FiO2?: number | null): number {
  if (pao2FiO2 == null) return 0;
  if (pao2FiO2 < 100) return 4;
  if (pao2FiO2 < 200) return 3;
  if (pao2FiO2 < 300) return 2;
  if (pao2FiO2 < 400) return 1;
  return 0;
}

function scoreCoagulation(platelets?: number | null): number {
  if (platelets == null) return 0;
  if (platelets < 20) return 4;
  if (platelets < 50) return 3;
  if (platelets < 100) return 2;
  if (platelets < 150) return 1;
  return 0;
}

function scoreLiver(bilirubin?: number | null): number {
  if (bilirubin == null) return 0;
  if (bilirubin >= 12) return 4;
  if (bilirubin >= 6) return 3;
  if (bilirubin >= 2) return 2;
  if (bilirubin >= 1.2) return 1;
  return 0;
}

function scoreCardiovascular(
  map?: number | null,
  vasopressors?: boolean,
): number {
  if (vasopressors) return 4;
  if (map != null && map < 70) return 1;
  return 0;
}

function scoreCns(gcs?: number | null): number {
  if (gcs == null) return 0;
  if (gcs < 6) return 4;
  if (gcs < 10) return 3;
  if (gcs < 13) return 2;
  if (gcs < 15) return 1;
  return 0;
}

function scoreRenal(
  creatinine?: number | null,
  urineOutput?: number | null,
): number {
  let c = 0;
  if (creatinine != null) {
    if (creatinine >= 5) c = 4;
    else if (creatinine >= 3.5) c = 3;
    else if (creatinine >= 2) c = 2;
    else if (creatinine >= 1.2) c = 1;
  }
  let u = 0;
  if (urineOutput != null) {
    if (urineOutput < 200) u = 4;
    else if (urineOutput < 500) u = 3;
  }
  return Math.max(c, u);
}

export function calculateSofa(input: SofaInput): {
  total: number;
  subscores: Record<string, number>;
} {
  const subscores = {
    respiration: scoreRespiration(input.pao2FiO2),
    coagulation: scoreCoagulation(input.platelets),
    liver: scoreLiver(input.bilirubin),
    cardiovascular: scoreCardiovascular(input.map, input.vasopressors),
    cns: scoreCns(input.gcs),
    renal: scoreRenal(input.creatinine, input.urineOutput),
  };
  const total = Object.values(subscores).reduce((a, b) => a + b, 0);
  return { total, subscores };
}

export function isSofaDeteriorating(
  current: number,
  previous?: number | null,
): boolean {
  if (current >= 6) return true;
  if (previous != null && current > previous) return true;
  return false;
}