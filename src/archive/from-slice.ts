import type { Platform } from "../schema/seed.ts";
import type { Thread, Turn } from "../schema/thread.ts";
import type { ArchiveMessage, ArchiveSlice } from "./types.ts";

const ROLES = new Set<Turn["role"]>(["user", "assistant", "system"]);

const SOURCE_PLATFORM: Record<string, Platform> = {
  "grok-com": "grok.com",
  "grok.com": "grok.com",
  voice: "voice",
  mobile: "mobile",
};

/**
 * Conversation-native turns only. Tool / unknown hub rows are dropped,
 * not packed as beats.
 */
export function sliceToThread(slice: ArchiveSlice): Thread {
  const turns: Turn[] = [];
  for (const [i, message] of slice.messages.entries()) {
    const turn = messageToTurn(message, i);
    if (turn) turns.push(turn);
  }
  if (turns.length === 0) {
    throw new Error(`slice ${slice.conversationId} has no conversation turns`);
  }
  const source = slice.source?.trim() ?? "";
  return {
    id: slice.conversationId,
    title: slice.title?.trim() || slice.conversationId,
    platform: SOURCE_PLATFORM[source] ?? "other",
    turns,
  };
}

function messageToTurn(message: ArchiveMessage, fallbackIndex: number): Turn | null {
  const role = message.role.trim().toLowerCase();
  if (!ROLES.has(role as Turn["role"])) return null;
  return {
    id: message.id,
    role: role as Turn["role"],
    content: message.content,
    index: message.index ?? fallbackIndex,
  };
}
