import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { packSeed } from "../src/packer/fold.ts";
import { parseThread } from "../src/schema/thread.ts";

const NOW = new Date("2026-09-04T12:00:00.000Z");

async function loadFixture(name: string) {
  const raw = await readFile(new URL(`../fixtures/${name}`, import.meta.url), "utf8");
  return parseThread(JSON.parse(raw) as unknown);
}

test("kitchen fixture folds into pins, currentArc, and beats", async () => {
  const thread = await loadFixture("kitchen-reno.json");
  const seed = packSeed(thread, { now: NOW });

  assert.equal(seed.source.threadId, "fixture-kitchen-reno");
  assert.equal(seed.source.platform, "grok.com");
  assert.match(seed.currentArc.goal, /galley kitchen/i);

  assert.ok(seed.pins.length >= 2, "pins should be promoted");
  assert.ok(seed.pins.every((pin) => pin.mustKeep === true));
  assert.equal(
    seed.pins.some((pin) => /what must not/i.test(pin.text)),
    false,
    "assistant questions are not pins",
  );
  assert.ok(seed.pins.some((pin) => /\$18k/i.test(pin.text)));
  assert.ok(
    seed.pins.some((pin) => /plumbing/i.test(pin.text) || /load-bearing/i.test(pin.text)),
  );

  assert.ok(seed.beats.some((beat) => beat.kind === "decision"));
  assert.ok(seed.beats.some((beat) => beat.kind === "blocker"));
  assert.ok(seed.beats.some((beat) => beat.kind === "open_arc"));
  assert.ok(seed.beats.some((beat) => beat.kind === "tone_anchor"));
  assert.ok(seed.beats.some((beat) => beat.kind === "tool_state"));

  assert.ok(seed.currentArc.blockers.some((item) => /Harbor Electric/i.test(item)));
  assert.ok(seed.currentArc.openTodos.length >= 1);

  assert.deepEqual(
    seed.fold.L0.pinIds,
    seed.pins.map((pin) => pin.id),
  );
  assert.equal(seed.fold.L1.goal, seed.currentArc.goal);
  assert.deepEqual(
    seed.fold.L2.beatIds,
    seed.beats.map((beat) => beat.id),
  );

  assert.ok(
    seed.beats.length < thread.turns.length,
    "filler turns should collapse; seed is not a transcript",
  );
  assert.equal(
    seed.beats.some((beat) => /weather is nice/i.test(beat.summary)),
    false,
  );
});

test("extractGoal skips a tiny opener and uses the first real user ask", () => {
  const seed = packSeed(
    parseThread({
      id: "calm",
      title: "You're going to be happy",
      platform: "grok.com",
      turns: [
        { id: "a", role: "user", index: 0, content: "Alright." },
        { id: "b", role: "assistant", index: 1, content: "Lay it on me." },
        {
          id: "c",
          role: "user",
          index: 2,
          content:
            "I've almost completely finished working on my project to bring API voice to the main chat.",
        },
      ],
    }),
    { now: NOW },
  );
  assert.match(seed.currentArc.goal, /API voice/i);
  assert.equal(/Alright/i.test(seed.currentArc.goal), false);
});

test("weekend trip fixture is conversation-native and voice-sourced", async () => {
  const thread = await loadFixture("weekend-trip.json");
  const seed = packSeed(thread, { now: NOW });

  assert.equal(seed.source.platform, "voice");
  assert.match(seed.currentArc.goal, /Saturday|seven-year-old|day trip/i);
  assert.ok(seed.pins.some((pin) => /amusement/i.test(pin.text)));
  assert.ok(seed.beats.some((beat) => beat.kind === "decision" && /science museum/i.test(beat.summary)));
  assert.ok(seed.tone?.notes && /light/i.test(seed.tone.notes));
});
