import assert from "node:assert/strict";
import { test } from "node:test";
import { rehydrate } from "../src/archive/types.ts";
import {
  GROK_CONTINUITY_TURSO_MCP_ENV,
  TURSO_MCP_URL_ENV,
  TursoArchiveStore,
  resolveTursoMcpEndpoint,
} from "../src/archive/turso.ts";
import type { Seed } from "../src/schema/seed.ts";

/** Non-live fixture URL. Tests never call a real MCP host. */
const TEST_TURSO_MCP = "https://turso-mcp.test/mcp";

type RpcCall = {
  url: string;
  method?: string;
  name?: string;
  args?: Record<string, unknown>;
  authorization?: string | null;
};

function mcpOk(payload: unknown) {
  return {
    jsonrpc: "2.0",
    id: 1,
    result: {
      content: [{ type: "text", text: JSON.stringify(payload) }],
      isError: false,
    },
  };
}

function mcpToolError(payload: unknown) {
  return {
    jsonrpc: "2.0",
    id: 1,
    result: {
      content: [{ type: "text", text: JSON.stringify(payload) }],
      isError: true,
    },
  };
}

function fakeFetch(
  calls: RpcCall[],
  respond: (call: RpcCall) => unknown,
): typeof fetch {
  return (async (input, init) => {
    const body = init?.body ? String(init.body) : "{}";
    const rpc = JSON.parse(body) as {
      method?: string;
      params?: { name?: string; arguments?: Record<string, unknown> };
    };
    const headers = new Headers(init?.headers);
    const call: RpcCall = {
      url: String(input),
      method: rpc.method,
      name: rpc.params?.name,
      args: rpc.params?.arguments,
      authorization: headers.get("authorization"),
    };
    calls.push(call);
    const payload = respond(call);
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
}

function pinSeed(): Seed {
  return {
    schemaVersion: 0,
    source: {
      platform: "grok.com",
      threadId: "conv-kitchen",
      title: "Kitchen remodel",
    },
    createdAt: "2026-09-04T12:00:00.000Z",
    pins: [
      {
        id: "pin-1",
        text: "Hard cap $18k",
        mustKeep: true,
        sourceBeatId: "beat-1",
      },
    ],
    currentArc: {
      goal: "Scope a galley kitchen remodel",
      openTodos: [],
      blockers: [],
    },
    beats: [
      {
        id: "beat-1",
        kind: "pin",
        summary: "Hard cap $18k. Plumbing stays.",
        pointer: {
          conversationId: "conv-kitchen",
          messageId: "m3",
          turnIndex: 2,
        },
      },
    ],
    fold: {
      L0: { pinIds: ["pin-1"] },
      L1: { goal: "Scope a galley kitchen remodel", openTodoCount: 0, blockerCount: 0 },
      L2: { beatIds: ["beat-1"] },
    },
  };
}

function withTursoEnv(
  vars: { TURSO_MCP_URL?: string; GROK_CONTINUITY_TURSO_MCP?: string },
  run: () => void,
): void {
  const previous = {
    [TURSO_MCP_URL_ENV]: process.env[TURSO_MCP_URL_ENV],
    [GROK_CONTINUITY_TURSO_MCP_ENV]: process.env[GROK_CONTINUITY_TURSO_MCP_ENV],
  };
  try {
    if (vars.TURSO_MCP_URL === undefined) delete process.env[TURSO_MCP_URL_ENV];
    else process.env[TURSO_MCP_URL_ENV] = vars.TURSO_MCP_URL;
    if (vars.GROK_CONTINUITY_TURSO_MCP === undefined) {
      delete process.env[GROK_CONTINUITY_TURSO_MCP_ENV];
    } else {
      process.env[GROK_CONTINUITY_TURSO_MCP_ENV] = vars.GROK_CONTINUITY_TURSO_MCP;
    }
    run();
  } finally {
    if (previous[TURSO_MCP_URL_ENV] === undefined) {
      delete process.env[TURSO_MCP_URL_ENV];
    } else {
      process.env[TURSO_MCP_URL_ENV] = previous[TURSO_MCP_URL_ENV];
    }
    if (previous[GROK_CONTINUITY_TURSO_MCP_ENV] === undefined) {
      delete process.env[GROK_CONTINUITY_TURSO_MCP_ENV];
    } else {
      process.env[GROK_CONTINUITY_TURSO_MCP_ENV] =
        previous[GROK_CONTINUITY_TURSO_MCP_ENV];
    }
  }
}

test("resolveTursoMcpEndpoint prefers explicit endpoint, then env vars", () => {
  withTursoEnv(
    {
      TURSO_MCP_URL: "https://turso-mcp.test/from-primary",
      GROK_CONTINUITY_TURSO_MCP: "https://turso-mcp.test/from-alt",
    },
    () => {
      assert.equal(
        resolveTursoMcpEndpoint("https://turso-mcp.test/explicit"),
        "https://turso-mcp.test/explicit",
      );
      assert.equal(
        resolveTursoMcpEndpoint(),
        "https://turso-mcp.test/from-primary",
      );
    },
  );

  withTursoEnv(
    { GROK_CONTINUITY_TURSO_MCP: "https://turso-mcp.test/from-alt" },
    () => {
      assert.equal(
        resolveTursoMcpEndpoint(),
        "https://turso-mcp.test/from-alt",
      );
    },
  );
});

test("TursoArchiveStore throws when no endpoint or env var is set", () => {
  withTursoEnv({}, () => {
    assert.throws(
      () => new TursoArchiveStore(),
      /TURSO_MCP_URL/,
    );
    assert.throws(
      () => resolveTursoMcpEndpoint("   "),
      /TURSO_MCP_URL/,
    );
  });
});

test("TursoArchiveStore reads TURSO_MCP_URL when endpoint is omitted", async () => {
  const calls: RpcCall[] = [];
  let store: TursoArchiveStore | undefined;
  withTursoEnv({ TURSO_MCP_URL: TEST_TURSO_MCP }, () => {
    store = new TursoArchiveStore({
      fetch: fakeFetch(calls, () =>
        mcpOk({
          ok: true,
          query: "Harbor Electric",
          hits: [{ conversationId: "conv-kitchen" }],
        }),
      ),
    });
  });
  assert.ok(store);
  const hits = await store.search("Harbor Electric");
  assert.equal(calls[0]?.url, TEST_TURSO_MCP);
  assert.equal(hits[0]?.conversationId, "conv-kitchen");
});

test("empty search query does not hit the MCP", async () => {
  const calls: RpcCall[] = [];
  const store = new TursoArchiveStore({
    endpoint: TEST_TURSO_MCP,
    fetch: fakeFetch(calls, () => {
      throw new Error("should not fetch");
    }),
  });
  const hits = await store.search("   ");
  assert.deepEqual(hits, []);
  assert.equal(calls.length, 0);
});

test("search maps grok_history_search hits and stays read-only", async () => {
  const calls: RpcCall[] = [];
  const store = new TursoArchiveStore({
    endpoint: TEST_TURSO_MCP,
    fetch: fakeFetch(calls, () =>
      mcpOk({
        ok: true,
        query: "Harbor Electric",
        mode: "keyword",
        hits: [
          {
            rank: 1,
            title: "Kitchen remodel scope",
            conversationId: "conv-kitchen",
            source: "grok-com",
            score: 0.9,
            snippet: "Harbor Electric quoted Thursday",
          },
        ],
      }),
    ),
  });

  const hits = await store.search("Harbor Electric", {
    limit: 5,
    mode: "keyword",
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, TEST_TURSO_MCP);
  assert.equal(calls[0]?.method, "tools/call");
  assert.equal(calls[0]?.name, "grok_history_search");
  assert.deepEqual(calls[0]?.args, {
    query: "Harbor Electric",
    limit: 5,
    mode: "keyword",
  });
  assert.equal(calls[0]?.authorization, null);
  assert.deepEqual(hits, [
    {
      conversationId: "conv-kitchen",
      title: "Kitchen remodel scope",
      snippet: "Harbor Electric quoted Thursday",
    },
  ]);
});

test("open maps grok_history_open messages and synthesizes ids from index", async () => {
  const calls: RpcCall[] = [];
  const store = new TursoArchiveStore({
    endpoint: TEST_TURSO_MCP,
    fetch: fakeFetch(calls, () =>
      mcpOk({
        ok: true,
        conversationId: "conv-kitchen",
        title: "Kitchen remodel scope",
        source: "grok-com",
        messages: [
          {
            role: "user",
            content: "Pin: hard cap $18k",
            createdAt: 1,
            index: 2,
          },
          {
            role: "assistant",
            content: "Got it",
            createdAt: 2,
            index: 3,
          },
        ],
      }),
    ),
  });

  const slice = await store.open("conv-kitchen", { limit: 80, tail: false });
  assert.equal(calls[0]?.name, "grok_history_open");
  assert.deepEqual(calls[0]?.args, {
    conversationId: "conv-kitchen",
    limit: 80,
    tail: false,
  });
  assert.equal(calls[0]?.authorization, null);
  assert.ok(slice);
  assert.equal(slice.conversationId, "conv-kitchen");
  assert.equal(slice.messages[0]?.id, "index:2");
  assert.equal(slice.messages[0]?.index, 2);
  assert.equal(slice.messages[0]?.content, "Pin: hard cap $18k");
});

test("open returns null when the hub has no conversation", async () => {
  const store = new TursoArchiveStore({
    endpoint: TEST_TURSO_MCP,
    fetch: fakeFetch([], () =>
      mcpToolError({
        ok: false,
        empty: true,
        hint: "No conversation with that id in the hub.",
      }),
    ),
  });
  const slice = await store.open("missing-id");
  assert.equal(slice, null);
});

test("rehydrate matches a Turso slice by turnIndex when MCP omits message ids", async () => {
  const store = new TursoArchiveStore({
    endpoint: TEST_TURSO_MCP,
    fetch: fakeFetch([], (call) => {
      if (call.name === "grok_history_open") {
        return mcpOk({
          ok: true,
          conversationId: "conv-kitchen",
          title: "Kitchen remodel",
          messages: [
            { role: "user", content: "Goal: remodel", index: 0 },
            { role: "assistant", content: "Budget?", index: 1 },
            {
              role: "user",
              content: "Pin: hard cap $18k. Plumbing stays.",
              index: 2,
            },
          ],
        });
      }
      throw new Error(`unexpected tool ${call.name}`);
    }),
  });

  const result = await rehydrate(pinSeed(), "beat-1", store);
  assert.ok(result?.slice);
  assert.equal(result.slice.messages.length, 1);
  assert.equal(result.slice.messages[0]?.content, "Pin: hard cap $18k. Plumbing stays.");
});
