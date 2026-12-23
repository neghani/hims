import "dotenv/config";
import { Kafka, logLevel } from "kafkajs";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../generated/prisma/client";
import { parseOutboxPayload } from "../modules/events/schemas";
import { getWorkerEnv } from "../modules/shared/env";

const pollMs = Number(process.env.OUTBOX_POLL_INTERVAL_MS ?? 2000);
const brokers = (process.env.KAFKA_BROKERS ?? "localhost:9092").split(",");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const kafka = new Kafka({
  clientId: "hims-outbox-relay",
  brokers,
  logLevel: logLevel.WARN,
});

const producer = kafka.producer();

async function publishBatch() {
  const rows = await prisma.outboxEvent.findMany({
    where: { publishedAt: null },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  if (rows.length === 0) return;

  for (const row of rows) {
    try {
      parseOutboxPayload(row.eventType, row.payload);
      await producer.send({
        topic: row.topic,
        messages: [
          {
            key: row.partitionKey,
            value: JSON.stringify(row.payload),
            headers: {
              eventType: row.eventType,
              schemaVersion: row.schemaVersion,
            },
          },
        ],
      });
      await prisma.outboxEvent.update({
        where: { id: row.id },
        data: { publishedAt: new Date() },
      });
      console.log(`Published ${row.eventType} -> ${row.topic}`);
    } catch (err) {
      console.error(`Failed to publish outbox ${row.id}`, err);
    }
  }
}

async function main() {
  const env = getWorkerEnv();
  console.log("Worker env OK, Kafka brokers:", env.KAFKA_BROKERS);
  await producer.connect();
  console.log("Outbox relay started, polling every", pollMs, "ms");

  const timer = setInterval(() => {
    publishBatch().catch((e) => console.error(e));
  }, pollMs);

  await publishBatch();

  const shutdown = async () => {
    clearInterval(timer);
    await producer.disconnect();
    await prisma.$disconnect();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});