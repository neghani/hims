import { randomUUID } from "crypto";
import type { PrismaTx } from "@/modules/shared/prisma";

export async function writeOutboxEvent(
  tx: PrismaTx,
  input: {
    topic: string;
    partitionKey: string;
    eventType: string;
    payload: Record<string, unknown>;
    schemaVersion?: string;
  },
) {
  const eventId = randomUUID();
  const occurredAt = new Date().toISOString();
  const payload = {
    eventId,
    eventType: input.eventType,
    occurredAt,
    schemaVersion: input.schemaVersion ?? "1",
    ...input.payload,
  };

  await tx.outboxEvent.create({
    data: {
      topic: input.topic,
      partitionKey: input.partitionKey,
      eventType: input.eventType,
      payload,
      schemaVersion: input.schemaVersion ?? "1",
    },
  });

  return { eventId, payload };
}