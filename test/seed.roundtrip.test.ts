import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { ZodError } from "zod";
import { packSeed } from "../src/packer/fold.ts";
import {
  SCHEMA_VERSION,
  SeedSchema,
  parseSeed,
  seedFromJson,
  seedToJson,
} from "../src/schema/seed.ts";
import { parseThread } from "../src/schema/thread.ts";

const NOW = new Date("2026-09-04T12:00:00.000Z");

async function loadKitchen() {
  const raw = await readFile(
    new URL("../fixtures/kitchen-reno.json", import.meta.url),
    "utf8",
  );
  return parseThread(JSON.parse(raw) as unknown);
}

test("packed seed round-trips through JSON", async () => {
  const thread = await loadKitchen();
  const seed = packSeed(thread, { now: NOW });
  const json = seedToJson(seed);
  const again = seedFromJson(json);
  assert.deepEqual(again, seed);
  assert.equal(again.schemaVersion, SCHEMA_VERSION);
  assert.equal(again.createdAt, "2026-09-04T12:00:00.000Z");
});

test("parseSeed rejects a packet missing schemaVersion", () => {
  assert.throws(
    () =>
      parseSeed({
        source: {
          platform: "grok.com",
          threadId: "x",
          title: "x",
        },
        createdAt: "2026-09-04T12:00:00.000Z",
        pins: [],
        currentArc: { goal: "g", openTodos: [], blockers: [] },
        beats: [],
        fold: {
          L0: { pinIds: [] },
          L1: { goal: "g", openTodoCount: 0, blockerCount: 0 },
          L2: { beatIds: [] },
        },
      }),
    ZodError,
  );
});

test("pins cannot drop mustKeep", () => {
  const result = SeedSchema.safeParse({
    schemaVersion: 0,
    source: { platform: "grok.com", threadId: "x", title: "x" },
    createdAt: "2026-09-04T12:00:00.000Z",
    pins: [{ id: "pin-1", text: "never move plumbing" }],
    currentArc: { goal: "g", openTodos: [], blockers: [] },
    beats: [],
    fold: {
      L0: { pinIds: [] },
      L1: { goal: "g", openTodoCount: 0, blockerCount: 0 },
      L2: { beatIds: [] },
    },
  });
  assert.equal(result.success, false);
});
