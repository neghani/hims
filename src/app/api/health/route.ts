import { getEnv } from "@/modules/shared/env";
import { prisma } from "@/modules/shared/prisma";
import { Kafka } from "kafkajs";
import { NextResponse } from "next/server";

async function checkKafka(brokers: string): Promise<"up" | "down" | "skipped"> {
  try {
    const kafka = new Kafka({
      clientId: "hims-health",
      brokers: brokers.split(","),
      connectionTimeout: 3000,
      requestTimeout: 3000,
    });
    const admin = kafka.admin();
    await admin.connect();
    await admin.listTopics();
    await admin.disconnect();
    return "up";
  } catch {
    return "down";
  }
}

export async function GET() {
  let database: "up" | "down" = "down";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "up";
  } catch {
    database = "down";
  }

  let kafka: "up" | "down" | "skipped" = "skipped";
  try {
    const env = getEnv();
    kafka = await checkKafka(env.KAFKA_BROKERS);
  } catch {
    kafka = "skipped";
  }

  const ok = database === "up";
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      database,
      kafka,
    },
    { status: ok ? 200 : 503 },
  );
}