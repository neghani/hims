import { ScoreTrendChart } from "@/components/doctor/score-trend-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreType } from "@/generated/prisma/client";
import {
  getPatientSummary,
  listScoreHistory,
} from "@/modules/clinical/scores/service";
import { notFound } from "next/navigation";

function toChartData(
  rows: { calculatedAt: Date; totalScore: number }[],
) {
  return rows.map((s) => ({
    label: new Date(s.calculatedAt).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    score: s.totalScore,
  }));
}

export default async function ClinicalScoresPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  const patient = await getPatientSummary(patientId);
  if (!patient) notFound();

  const [news2, gcs, sofa] = await Promise.all([
    listScoreHistory(patientId, ScoreType.NEWS2),
    listScoreHistory(patientId, ScoreType.GCS),
    listScoreHistory(patientId, ScoreType.SOFA),
  ]);

  const latestByType = {
    NEWS2: news2.at(-1),
    GCS: gcs.at(-1),
    SOFA: sofa.at(-1),
  };

  return (
    <section className="space-y-4">
      <ClinicalScoresHeader patient={patient} latestByType={latestByType} />
      <ScoreCard title="NEWS2 trend" data={toChartData(news2)} />
      <ScoreCard title="GCS trend" data={toChartData(gcs)} />
      <ScoreCard title="SOFA trend" data={toChartData(sofa)} />
    </section>
  );
}

function ScoreCard({
  title,
  data,
}: {
  title: string;
  data: { label: string; score: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScoreTrendChart data={data} />
      </CardContent>
    </Card>
  );
}

function ClinicalScoresHeader({
  patient,
  latestByType,
}: {
  patient: NonNullable<Awaited<ReturnType<typeof getPatientSummary>>>;
  latestByType: Record<
    string,
    { totalScore: number; isDeteriorating: boolean } | undefined
  >;
}) {
  return (
    <div className="space-y-2">
      <div>
        <h2 className="text-xl font-semibold">
          {patient.firstName} {patient.lastName}
        </h2>
        <p className="text-sm text-slate-600">MRN {patient.mrn}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["NEWS2", "GCS", "SOFA"] as const).map((type) => {
          const latest = latestByType[type];
          if (!latest) {
            return (
              <Badge key={type} tone="default">
                {type}: no data
              </Badge>
            );
          }
          return (
            <Badge
              key={type}
              tone={latest.isDeteriorating ? "danger" : "success"}
            >
              Latest {type}: {latest.totalScore}
              {latest.isDeteriorating ? " · Flagged" : ""}
            </Badge>
          );
        })}
      </div>
    </div>
  );
}