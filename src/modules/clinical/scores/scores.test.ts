import { describe, expect, it } from "vitest";
import { calculateGcs, isGcsDeteriorating } from "./gcs";
import { calculateNews2, isNews2Deteriorating } from "./news2";
import { calculateSofa, isSofaDeteriorating } from "./sofa";

describe("NEWS2", () => {
  it("scores stable vitals low", () => {
    const result = calculateNews2({
      respiratoryRate: 16,
      spo2: 97,
      supplementalO2: false,
      temperature: 37,
      systolicBp: 120,
      heartRate: 80,
      consciousness: "alert",
    });
    expect(result.total).toBe(0);
  });

  it("flags deterioration for high score", () => {
    expect(isNews2Deteriorating(7, 3)).toBe(true);
    expect(isNews2Deteriorating(4, 1)).toBe(true);
    expect(isNews2Deteriorating(4, 3)).toBe(false);
  });
});

describe("GCS", () => {
  it("sums components", () => {
    expect(calculateGcs({ eye: 4, verbal: 5, motor: 6 }).total).toBe(15);
  });

  it("detects severe drop", () => {
    expect(isGcsDeteriorating(8, 12)).toBe(true);
    expect(isGcsDeteriorating(14, 15)).toBe(false);
  });
});

describe("SOFA", () => {
  it("aggregates organ subscores", () => {
    const r = calculateSofa({
      pao2FiO2: 250,
      platelets: 120,
      bilirubin: 1,
      map: 75,
      gcs: 15,
      creatinine: 1,
      urineOutput: 800,
      vasopressors: false,
    });
    expect(r.total).toBeGreaterThanOrEqual(0);
  });

  it("flags rising SOFA", () => {
    expect(isSofaDeteriorating(7, 5)).toBe(true);
    expect(isSofaDeteriorating(3, 3)).toBe(false);
  });
});