import { z } from "zod";
import { PlatformSchema } from "./seed.ts";

/** One conversation turn. `index` is optional; packer falls back to array order. */
export const TurnSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  index: z.number().int().nonnegative().optional(),
});

export type Turn = z.infer<typeof TurnSchema>;

/** Synthetic or exported thread. Fixtures use this shape. */
export const ThreadSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  platform: PlatformSchema,
  turns: z.array(TurnSchema).min(1),
});

export type Thread = z.infer<typeof ThreadSchema>;

export function parseThread(data: unknown): Thread {
  return ThreadSchema.parse(data);
}
