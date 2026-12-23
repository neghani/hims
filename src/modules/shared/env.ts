import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(16),
  AUTH_URL: z.string().url().optional(),
  AUTH_TRUST_HOST: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  AUTH_KEYCLOAK_ID: z.string().min(1),
  AUTH_KEYCLOAK_SECRET: z.string().min(1),
  AUTH_KEYCLOAK_ISSUER: z.string().url(),
  KAFKA_BROKERS: z.string().default("localhost:9092"),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().default(2000),
  UPLOAD_DIR: z.string().default("./uploads"),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment configuration");
  }
  return parsed.data;
}

let cached: Env | undefined;

export function getEnv(): Env {
  if (!cached) cached = loadEnv();
  return cached;
}

const workerEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1),
  KAFKA_BROKERS: z.string().default("localhost:9092"),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().default(2000),
  UPLOAD_DIR: z.string().default("./uploads"),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

let workerCached: WorkerEnv | undefined;

export function getWorkerEnv(): WorkerEnv {
  if (!workerCached) {
    const parsed = workerEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      console.error("Invalid worker environment:", parsed.error.flatten().fieldErrors);
      throw new Error("Invalid worker environment configuration");
    }
    workerCached = parsed.data;
  }
  return workerCached;
}