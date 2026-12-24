import { detectBeats, isFiller, splitUnits } from "../beats/detector.ts";
import {
  SCHEMA_VERSION,
  SeedSchema,
  clip,
  type Beat,
  type Pin,
  type Seed,
} from "../schema/seed.ts";
import type { Thread } from "../schema/thread.ts";

export type PackOptions = {
  /** Frozen clock for tests. Defaults to now. */
  now?: Date;
};

/**
 * Fold turns → beats → seed packet.
 *
 * Pins are promoted to L0 and marked mustKeep.
 * Filler (no beat) is dropped — not copied into the packet.
 * Levels are data, not a codec.
 */
export function packSeed(thread: Thread, options: PackOptions = {}): Seed {
  const detected = detectBeats(thread.turns);
  const createdAt = (options.now ?? new Date()).toISOString();

  const beats: Beat[] = detected.map((beat, i) => ({
    id: `beat-${i + 1}`,
    kind: beat.kind,
    summary: beat.summary,
    pointer: {
      conversationId: thread.id,
      messageId: beat.turnId,
      turnIndex: beat.turnIndex,
    },
  }));

  const pinBeats = beats.filter((beat) => beat.kind === "pin");
  const pins: Pin[] = pinBeats.map((beat, i) => ({
    id: `pin-${i + 1}`,
    text: beat.summary,
    mustKeep: true as const,
    sourceBeatId: beat.id,
  }));

  const goal = extractGoal(thread);
  const openTodos = beats
    .filter((beat) => beat.kind === "open_arc")
    .map((beat) => beat.summary);
  const blockers = beats
    .filter((beat) => beat.kind === "blocker")
    .map((beat) => beat.summary);

  const toneNotes = beats
    .filter((beat) => beat.kind === "tone_anchor")
    .map((beat) => beat.summary);
  const tone =
    toneNotes.length > 0 ? { notes: toneNotes.join(" ") } : undefined;

  return SeedSchema.parse({
    schemaVersion: SCHEMA_VERSION,
    source: {
      platform: thread.platform,
      threadId: thread.id,
      title: thread.title,
    },
    createdAt,
    pins,
    currentArc: {
      goal,
      openTodos,
      blockers,
    },
    beats,
    tone,
    fold: {
      L0: { pinIds: pins.map((pin) => pin.id) },
      L1: {
        goal,
        openTodoCount: openTodos.length,
        blockerCount: blockers.length,
      },
      L2: { beatIds: beats.map((beat) => beat.id) },
    },
  });
}

export function extractGoal(thread: Thread): string {
  for (const turn of thread.turns) {
    for (const unit of splitUnits(turn.content)) {
      const match = unit.match(/^\s*goal\s*[:\-–]\s*(.+)$/i);
      if (match?.[1]) return clip(match[1], 200);
    }
  }
  for (const turn of thread.turns) {
    if (turn.role !== "user" || isFiller(turn)) continue;
    const first = (splitUnits(turn.content)[0] ?? turn.content).trim();
    if (first.length < 24) continue;
    return clip(first, 200);
  }
  return clip(thread.title, 200);
}
