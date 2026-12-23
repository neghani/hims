import { z } from "zod";

const optionalNumber = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number().finite().optional(),
);

export const recordVitalsSchema = z.object({
  respiratoryRate: optionalNumber,
  spo2: optionalNumber,
  supplementalO2: z.boolean().optional(),
  temperature: optionalNumber,
  systolicBp: optionalNumber,
  heartRate: optionalNumber,
  consciousness: z.string().trim().optional(),
  gcsEye: optionalNumber,
  gcsVerbal: optionalNumber,
  gcsMotor: optionalNumber,
  pao2FiO2: optionalNumber,
  platelets: optionalNumber,
  bilirubin: optionalNumber,
  mapScore: optionalNumber,
  gcsSofa: optionalNumber,
  creatinine: optionalNumber,
  urineOutput: optionalNumber,
  vasopressors: z.boolean().optional(),
});