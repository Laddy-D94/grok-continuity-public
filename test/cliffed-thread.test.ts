import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCliffedSlice, stitchSlices } from "../src/archive/cliff.ts";
import { sliceToThread } from "../src/archive/from-slice.ts";
import type {
  ArchiveOpenOptions,
  ArchiveSearchHit,
  ArchiveSlice,
  ArchiveStore,
} from "../src/archive/types.ts";
import { packSeed } from "../src/packer/fold.ts";
import { checkBudget } from "../src/render/budget.ts";

function msg(
  index: number,
  role: string,
  content: string,
): ArchiveSlice["messages"][number] {
  return {
    id: `index:${index}`,
    role,
    content,
    index,
  };
}

function slice(
  conversationId: string,
  messages: ArchiveSlice["messages"],
  extras: Partial<ArchiveSlice> = {},
): ArchiveSlice {
  return {
    conversationId,
    title: extras.title ?? "Context Bridge",
    messages,
    ...extras,
  };
}

class FakeStore implements ArchiveStore {
  constructor(private readonly full: ArchiveSlice) {}

  async search(): Promise<ArchiveSearchHit[]> {
    return [];
  }

  async open(
    conversationId: string,
    options: ArchiveOpenOptions = {},
  ): Promise<ArchiveSlice | null> {
    if (conversationId !== this.full.conversationId) return null;
    const limit = options.limit ?? this.full.messages.length;
    const messages = options.tail
      ? this.full.messages.slice(-limit)
      : this.full.messages.slice(0, limit);
    return {
      ...this.full,
      messages,
    };
  }
}

test("sliceToThread maps grok-com source and drops tool turns", () => {
  const thread = sliceToThread(
    slice(
      "conv-1",
      [
        msg(0, "user", "Let's build a bridge between chat history and this one."),
        msg(1, "tool", "search results"),
        msg(2, "assistant", "Building the bridge."),
        msg(3, "unknown", "noise"),
      ],
      { title: "Context Bridge for Grok App Handoff", source: "grok-com" },
    ),
  );

  assert.equal(thread.id, "conv-1");
  assert.equal(thread.platform, "grok.com");
  assert.equal(thread.turns.length, 2);
  assert.equal(thread.turns[0]?.role, "user");
  assert.equal(thread.turns[1]?.id, "index:2");
  assert.equal(thread.turns[1]?.index, 2);
});

test("stitchSlices orders by index and drops duplicates", () => {
  const stitched = stitchSlices([
    slice("conv-1", [msg(0, "user", "start"), msg(1, "assistant", "ack")]),
    slice("conv-1", [msg(1, "assistant", "ack-dup"), msg(9, "user", "tail")]),
  ]);
  assert.deepEqual(
    stitched.messages.map((item) => item.index),
    [0, 1, 9],
  );
  assert.equal(stitched.messages[1]?.content, "ack");
});

test("loadCliffedSlice keeps a short thread whole", async () => {
  const full = slice(
    "short",
    [msg(0, "user", "Goal: pack this"), msg(1, "assistant", "ok")],
    { messageCount: 2 },
  );
  const loaded = await loadCliffedSlice(new FakeStore(full), "short", 80);
  assert.ok(loaded);
  assert.equal(loaded.gap, 0);
  assert.equal(loaded.slice.messages.length, 2);
});

test("loadCliffedSlice opens head and tail around a gap", async () => {
  const messages = Array.from({ length: 200 }, (_, i) =>
    msg(
      i,
      i % 2 === 0 ? "user" : "assistant",
      i === 0
        ? "Goal: survive the cliff"
        : i === 2
          ? "Pin: never clobber User Memory"
          : `turn ${i}`,
    ),
  );
  const full = slice("long", messages, { messageCount: 200, source: "grok-com" });
  const loaded = await loadCliffedSlice(new FakeStore(full), "long", 80);
  assert.ok(loaded);
  assert.equal(loaded.messageCount, 200);
  assert.equal(loaded.head, 80);
  assert.equal(loaded.tail, 80);
  assert.equal(loaded.gap, 40);
  assert.equal(loaded.slice.messages[0]?.index, 0);
  assert.equal(loaded.slice.messages.at(-1)?.index, 199);
  assert.equal(
    loaded.slice.messages.some((item) => item.index === 100),
    false,
    "middle of the cliff stays in the archive",
  );
});

test("cliffed window packs a living-state seed under the token budget", async () => {
  const messages = [
    msg(0, "user", "Goal: bridge regular Grok history and this Build chat."),
    msg(1, "assistant", "Building a context bridge."),
    msg(2, "user", "Pin: must accept downloaded conversation history JSON. Hard no on dropping it."),
    msg(3, "assistant", "Got it — import JSON stays."),
    msg(4, "user", "Decision: Turso is the hub, not grok.me."),
    msg(199, "user", "Open: spec the museum page without touching Turso."),
  ];
  const full = slice("demo", messages, {
    title: "Context Bridge for Grok App Handoff",
    source: "grok-com",
    messageCount: 200,
  });
  const loaded = await loadCliffedSlice(new FakeStore(full), "demo", 80);
  assert.ok(loaded);
  const thread = sliceToThread(loaded.slice);
  const seed = packSeed(thread, { now: new Date("2026-09-07T12:00:00.000Z") });
  const budget = checkBudget(seed);

  assert.match(seed.currentArc.goal, /bridge/i);
  assert.ok(seed.pins.some((pin) => /json/i.test(pin.text) || /history/i.test(pin.text)));
  assert.equal(budget.withinBudget, true);
  assert.ok(budget.estimatedTokensRender <= 2000);
});
