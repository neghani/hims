import { ScoreType } from "@/generated/prisma/client";
import { writeOutboxEvent } from "@/modules/events/outbox";
import { TOPICS } from "@/modules/events/topics";
import { NotFoundError } from "@/modules/shared/errors";
import { prisma } from "@/modules/shared/prisma";
import { calculateGcs, isGcsDeteriorating } from "./gcs";
import { calculateNews2, isNews2Deteriorating } from "./news2";
import { calculateSofa, isSofaDeteriorating } from "./sofa";

export type RecordVitalsInput = {
  respiratoryRate?: number;
  spo2?: number;
  supplementalO2?: boolean;
  temperature?: number;
  systolicBp?: number;
  heartRate?: number;
  consciousness?: string;
  gcsEye?: number;
  gcsVerbal?: number;
  gcsMotor?: number;
  pao2FiO2?: number;
  platelets?: number;
  bilirubin?: number;
  mapScore?: number;
  gcsSofa?: number;
  creatinine?: number;
  urineOutput?: number;
  vasopressors?: boolean;
};

export async function recordVitalsAndScores(
  patientId: string,
  recordedById: string,
  input: RecordVitalsInput,
) {
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw new NotFoundError("Patient not found");

  const previousNews2 = await prisma.clinicalScore.findFirst({
    where: { patientId, scoreType: ScoreType.NEWS2 },
    orderBy: { calculatedAt: "desc" },
  });
  const previousGcs = await prisma.clinicalScore.findFirst({
    where: { patientId, scoreType: ScoreType.GCS },
    orderBy: { calculatedAt: "desc" },
  });
  const previousSofa = await prisma.clinicalScore.findFirst({
    where: { patientId, scoreType: ScoreType.SOFA },
    orderBy: { calculatedAt: "desc" },
  });

  const news2 = calculateNews2(input);
  const gcs = calculateGcs({
    eye: input.gcsEye,
    verbal: input.gcsVerbal,
    motor: input.gcsMotor,
  });
  const sofa = calculateSofa({
    pao2FiO2: input.pao2FiO2,
    platelets: input.platelets,
    bilirubin: input.bilirubin,
    map: input.mapScore,
    gcs: input.gcsSofa ?? gcs.total,
    creatinine: input.creatinine,
    urineOutput: input.urineOutput,
    vasopressors: input.vasopressors,
  });

  const flags = {
    news2: isNews2Deteriorating(news2.total, previousNews2?.totalScore),
    gcs: isGcsDeteriorating(gcs.total, previousGcs?.totalScore),
    sofa: isSofaDeteriorating(sofa.total, previousSofa?.totalScore),
  };

  return prisma.$transaction(async (tx) => {
    const vital = await tx.vitalRecord.create({
      data: {
        patientId,
        recordedById,
        respiratoryRate: input.respiratoryRate,
        spo2: input.spo2,
        supplementalO2: input.supplementalO2 ?? false,
        temperature: input.temperature,
        systolicBp: input.systolicBp,
        heartRate: input.heartRate,
        consciousness: input.consciousness,
        gcsEye: input.gcsEye,
        gcsVerbal: input.gcsVerbal,
        gcsMotor: input.gcsMotor,
        pao2FiO2: input.pao2FiO2,
        platelets: input.platelets,
        bilirubin: input.bilirubin,
        mapScore: input.mapScore,
        gcsSofa: input.gcsSofa ?? gcs.total,
        creatinine: input.creatinine,
        urineOutput: input.urineOutput,
        vasopressors: input.vasopressors ?? false,
      },
    });

    const scoreRows = [
      {
        scoreType: ScoreType.NEWS2,
        total: news2.total,
        subscores: news2.subscores,
        flag: flags.news2,
      },
      {
        scoreType: ScoreType.GCS,
        total: gcs.total,
        subscores: gcs.subscores,
        flag: flags.gcs,
      },
      {
        scoreType: ScoreType.SOFA,
        total: sofa.total,
        subscores: sofa.subscores,
        flag: flags.sofa,
      },
    ];

    const createdScores = [];
    for (const row of scoreRows) {
      const score = await tx.clinicalScore.create({
        data: {
          patientId,
          vitalRecordId: vital.id,
          scoreType: row.scoreType,
          totalScore: row.total,
          subscores: row.subscores,
          isDeteriorating: row.flag,
        },
      });
      createdScores.push(score);

      await writeOutboxEvent(tx, {
        topic: TOPICS.clinical,
        partitionKey: patientId,
        eventType: "ClinicalScoreCalculated",
        payload: {
          patientId,
          scoreType: row.scoreType,
          totalScore: row.total,
          isDeteriorating: row.flag,
        },
      });
    }

    return { vital, scores: createdScores, flags };
  });
}

export async function listScoreHistory(
  patientId: string,
  scoreType?: ScoreType,
) {
  return prisma.clinicalScore.findMany({
    where: {
      patientId,
      ...(scoreType ? { scoreType } : {}),
    },
    orderBy: { calculatedAt: "asc" },
  });
}

export async function getPatientSummary(patientId: string) {
  return prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      scores: { orderBy: { calculatedAt: "desc" }, take: 6 },
    },
  });
}