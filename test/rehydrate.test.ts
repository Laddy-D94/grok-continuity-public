import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { FixtureArchiveStore } from "../src/archive/fixture.ts";
import { rehydrate } from "../src/archive/types.ts";
import { packSeed } from "../src/packer/fold.ts";
import { parseThread } from "../src/schema/thread.ts";

async function kitchenPair() {
  const path = new URL("../fixtures/kitchen-reno.json", import.meta.url);
  const raw = await readFile(path, "utf8");
  const thread = parseThread(JSON.parse(raw) as unknown);
  const seed = packSeed(thread, { now: new Date("2026-09-04T12:00:00.000Z") });
  const store = new FixtureArchiveStore([thread]);
  return { seed, store, thread };
}

test("rehydrate(beatId) looks up the fixture message by pointer", async () => {
  const { seed, store, thread } = await kitchenPair();
  const pinBeat = seed.beats.find((beat) => beat.kind === "pin");
  assert.ok(pinBeat?.pointer);

  const result = await rehydrate(seed, pinBeat.id, store);
  assert.ok(result);
  assert.equal(result.beat.id, pinBeat.id);
  assert.equal(result.slice?.conversationId, thread.id);
  assert.equal(result.slice?.messages.length, 1);
  assert.equal(result.slice?.messages[0]?.id, pinBeat.pointer.messageId);

  const source = thread.turns.find((turn) => turn.id === pinBeat.pointer?.messageId);
  assert.ok(source);
  assert.equal(result.slice?.messages[0]?.content, source.content);
});

test("archive search / open match the Turso-shaped interface", async () => {
  const { store, thread } = await kitchenPair();
  const hits = await store.search("Harbor Electric");
  assert.equal(hits.length, 1);
  assert.equal(hits[0]?.conversationId, thread.id);

  const opened = await store.open(thread.id, { limit: 2, tail: false });
  assert.ok(opened);
  assert.equal(opened.messages.length, 2);
  assert.equal(opened.messages[0]?.id, "m1");
});

test("unknown beat id returns null", async () => {
  const { seed, store } = await kitchenPair();
  const result = await rehydrate(seed, "beat-missing", store);
  assert.equal(result, null);
});
