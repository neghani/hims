/** Seeded lab test catalog — no table in the MVP. */
export const LAB_TESTS = [
  { code: "CBC", name: "Complete Blood Count" },
  { code: "LFT", name: "Liver Function Test" },
  { code: "RFT", name: "Renal Function Test" },
  { code: "HBA1C", name: "HbA1c (Glycated Hemoglobin)" },
  { code: "CXR", name: "Chest X-Ray" },
] as const;

export type LabTestCode = (typeof LAB_TESTS)[number]["code"];

export function findLabTest(code: string) {
  return LAB_TESTS.find((t) => t.code === code.toUpperCase());
}
