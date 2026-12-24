import type {
  ArchiveMessage,
  ArchiveOpenOptions,
  ArchiveSearchHit,
  ArchiveSearchOptions,
  ArchiveSlice,
  ArchiveStore,
} from "./types.ts";

/** Primary env var for the read-only Turso MCP endpoint. */
export const TURSO_MCP_URL_ENV = "TURSO_MCP_URL";

/** Alternate env var accepted when `TURSO_MCP_URL` is unset. */
export const GROK_CONTINUITY_TURSO_MCP_ENV = "GROK_CONTINUITY_TURSO_MCP";

export type TursoArchiveOptions = {
  endpoint?: string;
  fetch?: typeof fetch;
};

/**
 * Resolve the MCP URL from an explicit option or env.
 * Order: `endpoint`, `TURSO_MCP_URL`, `GROK_CONTINUITY_TURSO_MCP`.
 * Throws if none is set. There is no baked-in live default.
 */
export function resolveTursoMcpEndpoint(explicit?: string): string {
  const candidates = [
    explicit,
    process.env[TURSO_MCP_URL_ENV],
    process.env[GROK_CONTINUITY_TURSO_MCP_ENV],
  ];
  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  throw new Error(
    "Turso MCP endpoint is not set. Pass `endpoint` or set TURSO_MCP_URL (or GROK_CONTINUITY_TURSO_MCP).",
  );
}

type RpcEnvelope = {
  error?: { message?: string };
  result?: {
    content?: Array<{ text?: string }>;
    isError?: boolean;
  };
};

/**
 * Read-only ArchiveStore over an external Turso MCP memory server.
 * `search` → grok_history_search, `open` → grok_history_open.
 * Never calls patch/sync. Never sends Authorization.
 */
export class TursoArchiveStore implements ArchiveStore {
  private readonly endpoint: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: TursoArchiveOptions = {}) {
    this.endpoint = resolveTursoMcpEndpoint(options.endpoint);
    this.fetchImpl = options.fetch ?? fetch;
  }

  async search(
    query: string,
    options: ArchiveSearchOptions = {},
  ): Promise<ArchiveSearchHit[]> {
    const needle = query.trim();
    if (!needle) return [];

    const args: Record<string, unknown> = { query: needle };
    if (options.limit !== undefined) args.limit = options.limit;
    if (options.mode !== undefined) args.mode = options.mode;

    const { payload, isError } = await this.callTool(
      "grok_history_search",
      args,
    );
    if (isError || payload.ok === false) return [];

    const hits = Array.isArray(payload.hits) ? payload.hits : [];
    return hits
      .map((hit) => mapHit(hit))
      .filter((hit): hit is ArchiveSearchHit => hit !== null);
  }

  async open(
    conversationId: string,
    options: ArchiveOpenOptions = {},
  ): Promise<ArchiveSlice | null> {
    const id = conversationId.trim();
    if (!id) return null;

    const args: Record<string, unknown> = { conversationId: id };
    if (options.limit !== undefined) args.limit = options.limit;
    if (options.tail !== undefined) args.tail = options.tail;

    const { payload, isError } = await this.callTool(
      "grok_history_open",
      args,
    );
    if (isError || payload.ok === false || payload.empty === true) {
      return null;
    }
    return mapSlice(payload);
  }

  private async callTool(
    name: "grok_history_search" | "grok_history_open",
    args: Record<string, unknown>,
  ): Promise<{ payload: Record<string, unknown>; isError: boolean }> {
    const response = await this.fetchImpl(this.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });

    if (!response.ok) {
      throw new Error(`Turso MCP HTTP ${response.status}`);
    }

    const rpc = (await response.json()) as RpcEnvelope;
    if (rpc.error) {
      throw new Error(rpc.error.message ?? "Turso MCP error");
    }

    const text = rpc.result?.content?.[0]?.text;
    if (!text) {
      throw new Error("Turso MCP returned no content");
    }

    const payload = JSON.parse(text) as Record<string, unknown>;
    return { payload, isError: rpc.result?.isError === true };
  }
}

function mapHit(raw: unknown): ArchiveSearchHit | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const conversationId = stringOrEmpty(row.conversationId);
  if (!conversationId) return null;
  const hit: ArchiveSearchHit = { conversationId };
  const title = stringOrEmpty(row.title);
  const snippet = stringOrEmpty(row.snippet);
  if (title) hit.title = title;
  if (snippet) hit.snippet = snippet;
  return hit;
}

function mapSlice(payload: Record<string, unknown>): ArchiveSlice | null {
  const conversationId = stringOrEmpty(payload.conversationId);
  if (!conversationId) return null;
  const rawMessages = Array.isArray(payload.messages) ? payload.messages : [];
  const slice: ArchiveSlice = {
    conversationId,
    messages: rawMessages.map(mapMessage),
  };
  const title = stringOrEmpty(payload.title);
  if (title) slice.title = title;
  const source = stringOrEmpty(payload.source);
  if (source) slice.source = source;
  if (typeof payload.messageCount === "number" && Number.isFinite(payload.messageCount)) {
    slice.messageCount = payload.messageCount;
  }
  return slice;
}

function mapMessage(raw: unknown): ArchiveMessage {
  const row =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const index =
    typeof row.index === "number" && Number.isFinite(row.index)
      ? row.index
      : undefined;
  const explicitId = stringOrEmpty(row.id);
  const message: ArchiveMessage = {
    id: explicitId || (index !== undefined ? `index:${index}` : "index:unknown"),
    role: stringOrEmpty(row.role) || "unknown",
    content: typeof row.content === "string" ? row.content : "",
  };
  if (index !== undefined) message.index = index;
  return message;
}

function stringOrEmpty(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
