export type News2Input = {
  respiratoryRate?: number | null;
  spo2?: number | null;
  supplementalO2?: boolean;
  temperature?: number | null;
  systolicBp?: number | null;
  heartRate?: number | null;
  consciousness?: string | null;
};

function scoreRespiratory(rr: number): number {
  if (rr <= 8) return 3;
  if (rr <= 11) return 1;
  if (rr <= 20) return 0;
  if (rr <= 24) return 2;
  return 3;
}

function scoreSpo2(spo2: number, onO2: boolean): number {
  if (onO2) {
    if (spo2 <= 83) return 3;
    if (spo2 <= 85) return 2;
    if (spo2 <= 87) return 1;
    if (spo2 <= 92) return 0;
    if (spo2 <= 94) return 1;
    if (spo2 <= 96) return 2;
    return 3;
  }
  if (spo2 <= 91) return 3;
  if (spo2 <= 93) return 2;
  if (spo2 <= 95) return 1;
  return 0;
}

function scoreTemperature(t: number): number {
  if (t <= 35) return 3;
  if (t <= 36) return 1;
  if (t <= 38) return 0;
  if (t <= 39) return 1;
  return 2;
}

function scoreSystolicBp(bp: number): number {
  if (bp <= 90) return 3;
  if (bp <= 100) return 2;
  if (bp <= 110) return 1;
  if (bp <= 219) return 0;
  return 3;
}

function scoreHeartRate(hr: number): number {
  if (hr <= 40) return 3;
  if (hr <= 50) return 1;
  if (hr <= 90) return 0;
  if (hr <= 110) return 1;
  if (hr <= 130) return 2;
  return 3;
}

function scoreConsciousness(level?: string | null): number {
  const normalized = (level ?? "alert").toLowerCase();
  if (normalized === "alert" || normalized === "a") return 0;
  return 3;
}

export function calculateNews2(input: News2Input): {
  total: number;
  subscores: Record<string, number>;
} {
  const subscores: Record<string, number> = {};

  if (input.respiratoryRate != null) {
    subscores.respiratory = scoreRespiratory(input.respiratoryRate);
  }
  if (input.spo2 != null) {
    subscores.spo2 = scoreSpo2(input.spo2, !!input.supplementalO2);
  }
  if (input.temperature != null) {
    subscores.temperature = scoreTemperature(input.temperature);
  }
  if (input.systolicBp != null) {
    subscores.systolicBp = scoreSystolicBp(input.systolicBp);
  }
  if (input.heartRate != null) {
    subscores.heartRate = scoreHeartRate(input.heartRate);
  }
  subscores.consciousness = scoreConsciousness(input.consciousness);

  const total = Object.values(subscores).reduce((a, b) => a + b, 0);
  return { total, subscores };
}

export function isNews2Deteriorating(
  current: number,
  previous?: number | null,
): boolean {
  if (current >= 7) return true;
  if (previous != null && current - previous >= 3) return true;
  return false;
}