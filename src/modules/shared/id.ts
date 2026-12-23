import { z } from "zod";

/** Prisma entity ids (`@default(cuid())`). */
export const entityIdSchema = z.string().min(1);