import { z } from "zod";

/** Seed packet v0. Bump the literal when the shape changes. */
export const SCHEMA_VERSION = 0 as const;

export const BeatKindSchema = z.enum([
  "decision",
  "pin",
  "blocker",
  "open_arc",
  "tone_anchor",
  "tool_state",
  "other",
]);
export type BeatKind = z.infer<typeof BeatKindSchema>;

export const PlatformSchema = z.enum(["grok.com", "mobile", "voice", "other"]);
export type Platform = z.infer<typeof PlatformSchema>;

export const SeedSourceSchema = z.object({
  platform: PlatformSchema,
  threadId: z.string().min(1),
  title: z.string().min(1),
});
export type SeedSource = z.infer<typeof SeedSourceSchema>;

export const PinSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  /** Hard constraint. The packer must not squash pins. */
  mustKeep: z.literal(true),
  sourceBeatId: z.string().min(1).optional(),
});
export type Pin = z.infer<typeof PinSchema>;

export const CurrentArcSchema = z.object({
  goal: z.string().min(1),
  openTodos: z.array(z.string().min(1)),
  blockers: z.array(z.string().min(1)),
});
export type CurrentArc = z.infer<typeof CurrentArcSchema>;

/**
 * Archive pointer for later rehydrate. Stores ids, not the buried payload.
 * Shaped so Turso `grok_history_open(conversationId)` can plug in later.
 */
export const BeatPointerSchema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
  turnIndex: z.number().int().nonnegative().optional(),
});
export type BeatPointer = z.infer<typeof BeatPointerSchema>;

export const BeatSchema = z.object({
  id: z.string().min(1),
  kind: BeatKindSchema,
  summary: z.string().min(1),
  pointer: BeatPointerSchema.optional(),
});
export type Beat = z.infer<typeof BeatSchema>;

export const ToneNotesSchema = z.object({
  voice: z.string().min(1).optional(),
  notes: z.string().min(1).optional(),
});
export type ToneNotes = z.infer<typeof ToneNotesSchema>;

/**
 * Hierarchical fold as *data* (nucleosome / beat spirit), not a codec.
 * L0 — pins that must survive a cliff
 * L1 — living current arc
 * L2 — beat ids to rehydrate from the archive
 */
export const FoldLevelsSchema = z.object({
  L0: z.object({
    pinIds: z.array(z.string().min(1)),
  }),
  L1: z.object({
    goal: z.string().min(1),
    openTodoCount: z.number().int().nonnegative(),
    blockerCount: z.number().int().nonnegative(),
  }),
  L2: z.object({
    beatIds: z.array(z.string().min(1)),
  }),
});
export type FoldLevels = z.infer<typeof FoldLevelsSchema>;

export const SeedSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  source: SeedSourceSchema,
  createdAt: z.string().datetime(),
  pins: z.array(PinSchema),
  currentArc: CurrentArcSchema,
  beats: z.array(BeatSchema),
  tone: ToneNotesSchema.optional(),
  fold: FoldLevelsSchema,
});
export type Seed = z.infer<typeof SeedSchema>;

export function parseSeed(data: unknown): Seed {
  return SeedSchema.parse(data);
}

export function seedToJson(seed: Seed): string {
  return `${JSON.stringify(seed, null, 2)}\n`;
}

export function seedFromJson(text: string): Seed {
  return parseSeed(JSON.parse(text) as unknown);
}

export function clip(text: string, max = 240): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 3).trimEnd()}...`;
}
