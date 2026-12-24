import { readFile } from "node:fs/promises";
import { parseThread, type Thread } from "../schema/thread.ts";
import type {
  ArchiveOpenOptions,
  ArchiveSearchHit,
  ArchiveSearchOptions,
  ArchiveSlice,
  ArchiveStore,
} from "./types.ts";

/**
 * Offline ArchiveStore over fixture threads.
 * Same `search` / `open` surface as a future Turso adapter.
 */
export class FixtureArchiveStore implements ArchiveStore {
  constructor(private readonly threads: Thread[]) {}

  static async fromFiles(paths: string[]): Promise<FixtureArchiveStore> {
    const threads = await Promise.all(
      paths.map(async (path) => {
        const raw = await readFile(path, "utf8");
        return parseThread(JSON.parse(raw) as unknown);
      }),
    );
    return new FixtureArchiveStore(threads);
  }

  async search(
    query: string,
    options: ArchiveSearchOptions = {},
  ): Promise<ArchiveSearchHit[]> {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const limit = options.limit ?? 10;
    const hits: ArchiveSearchHit[] = [];

    for (const thread of this.threads) {
      const match = thread.turns.find((turn) =>
        turn.content.toLowerCase().includes(needle),
      );
      if (!match && !thread.title.toLowerCase().includes(needle)) continue;
      hits.push({
        conversationId: thread.id,
        title: thread.title,
        snippet: (match?.content ?? thread.title).slice(0, 160),
      });
      if (hits.length >= limit) break;
    }
    return hits;
  }

  async open(
    conversationId: string,
    options: ArchiveOpenOptions = {},
  ): Promise<ArchiveSlice | null> {
    const thread = this.threads.find((item) => item.id === conversationId);
    if (!thread) return null;

    let messages = thread.turns.map((turn) => ({
      id: turn.id,
      role: turn.role,
      content: turn.content,
      ...(turn.index !== undefined ? { index: turn.index } : {}),
    }));

    const limit = options.limit ?? messages.length;
    if (options.tail) {
      messages = messages.slice(-limit);
    } else {
      messages = messages.slice(0, limit);
    }

    return {
      conversationId: thread.id,
      title: thread.title,
      messages,
    };
  }
}
