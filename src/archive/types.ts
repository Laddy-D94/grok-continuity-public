import type { Beat, Seed } from "../schema/seed.ts";

/**
 * Read-oriented archive store.
 *
 * Shaped for later Turso MCP (external memory server):
 *   search → grok_history_search
 *   open   → grok_history_open
 *
 * Rehydrate looks up a beat pointer, then `open`s that conversation.
 * No User Memory / MEMORY.md writes from this layer.
 */
export type ArchiveSearchHit = {
  conversationId: string;
  title?: string;
  snippet?: string;
};

export type ArchiveMessage = {
  id: string;
  role: string;
  content: string;
  /** Hub index from grok_history_open. Used when MCP omits message ids. */
  index?: number;
};

export type ArchiveSlice = {
  conversationId: string;
  title?: string;
  /** Hub source, e.g. grok-com / voice. Used to pick seed.platform. */
  source?: string;
  /** Full hub length. Open windows are often smaller (MCP max 80). */
  messageCount?: number;
  messages: ArchiveMessage[];
};

export type ArchiveSearchOptions = {
  limit?: number;
  mode?: "hybrid" | "semantic" | "keyword";
};

export type ArchiveOpenOptions = {
  limit?: number;
  tail?: boolean;
};

export interface ArchiveStore {
  search(
    query: string,
    options?: ArchiveSearchOptions,
  ): Promise<ArchiveSearchHit[]>;
  open(
    conversationId: string,
    options?: ArchiveOpenOptions,
  ): Promise<ArchiveSlice | null>;
}

export type RehydrateResult = {
  beatId: string;
  beat: Beat;
  slice: ArchiveSlice | null;
};

/**
 * Resolve a beat id against a seed, then pull the pointed archive slice.
 *
 * MCP `grok_history_open` maxes at 80 messages and defaults to the tail.
 * Early pins open from the start; later pointers take the tail.
 * Message match is id, then hub `index` / `index:N` (Turso omits ids).
 */
export async function rehydrate(
  seed: Seed,
  beatId: string,
  store: ArchiveStore,
): Promise<RehydrateResult | null> {
  const beat = seed.beats.find((item) => item.id === beatId);
  if (!beat) return null;

  if (!beat.pointer) {
    return { beatId, beat, slice: null };
  }

  const turnIndex = beat.pointer.turnIndex;
  const openOptions: ArchiveOpenOptions =
    turnIndex !== undefined && turnIndex >= 40
      ? { limit: 80, tail: true }
      : { limit: 80, tail: false };

  const opened = await store.open(beat.pointer.conversationId, openOptions);
  if (!opened) {
    return { beatId, beat, slice: null };
  }

  const match = opened.messages.find((message) =>
    messageMatchesPointer(message, beat.pointer!),
  );
  const slice: ArchiveSlice = match
    ? {
        conversationId: opened.conversationId,
        title: opened.title,
        messages: [match],
      }
    : opened;

  return { beatId, beat, slice };
}

function messageMatchesPointer(
  message: ArchiveMessage,
  pointer: { messageId: string; turnIndex?: number },
): boolean {
  if (message.id === pointer.messageId) return true;
  if (pointer.turnIndex === undefined) return false;
  if (message.index === pointer.turnIndex) return true;
  return message.id === `index:${pointer.turnIndex}`;
}
