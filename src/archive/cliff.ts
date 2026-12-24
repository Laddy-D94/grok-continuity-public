import type { ArchiveMessage, ArchiveSlice, ArchiveStore } from "./types.ts";

export const CLIFF_WINDOW = 80;

export type CliffedLoad = {
  slice: ArchiveSlice;
  messageCount: number;
  head: number;
  tail: number;
  /** Hub messages not in the packed window — the cliff. */
  gap: number;
};

/**
 * Head + tail window around a long thread.
 * MCP open maxes at 80; the middle stays in the archive for rehydrate.
 */
export async function loadCliffedSlice(
  store: ArchiveStore,
  conversationId: string,
  window = CLIFF_WINDOW,
): Promise<CliffedLoad | null> {
  const head = await store.open(conversationId, { limit: window, tail: false });
  if (!head) return null;

  const messageCount = head.messageCount ?? head.messages.length;
  if (messageCount <= window) {
    return {
      slice: { ...head, messageCount },
      messageCount,
      head: head.messages.length,
      tail: 0,
      gap: 0,
    };
  }

  const tail = await store.open(conversationId, { limit: window, tail: true });
  const stitched = stitchSlices(tail ? [head, tail] : [head]);
  stitched.messageCount = messageCount;
  return {
    slice: stitched,
    messageCount,
    head: head.messages.length,
    tail: tail?.messages.length ?? 0,
    gap: Math.max(0, messageCount - stitched.messages.length),
  };
}

/** First-seen index wins so the head copy of an overlap is kept. */
export function stitchSlices(slices: ArchiveSlice[]): ArchiveSlice {
  const first = slices[0];
  if (!first) {
    throw new Error("stitchSlices requires at least one slice");
  }

  const byIndex = new Map<number, ArchiveMessage>();
  let fallback = 0;
  for (const slice of slices) {
    for (const message of slice.messages) {
      const key = message.index ?? fallback;
      fallback += 1;
      if (!byIndex.has(key)) {
        byIndex.set(key, { ...message, index: key });
      }
    }
  }

  const messages = [...byIndex.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, message]) => message);

  const out: ArchiveSlice = {
    conversationId: first.conversationId,
    messages,
  };
  if (first.title) out.title = first.title;
  if (first.source) out.source = first.source;
  if (first.messageCount !== undefined) out.messageCount = first.messageCount;
  return out;
}
