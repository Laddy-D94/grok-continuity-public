import assert from "node:assert/strict";
import { test } from "node:test";
import { detectBeats } from "../src/beats/detector.ts";
import type { Turn } from "../src/schema/thread.ts";

test("stub detector labels keyword / structure heuristics", () => {
  const turns: Turn[] = [
    { id: "t0", role: "user", index: 0, content: "Goal: ship a weekend demo." },
    {
      id: "t1",
      role: "user",
      index: 1,
      content: "Pin: no live API keys in fixtures.",
    },
    {
      id: "t2",
      role: "user",
      index: 2,
      content: "We decided to keep the detector embarrassingly simple.",
    },
    {
      id: "t3",
      role: "user",
      index: 3,
      content: "Blocked on the export format. Waiting on a sample thread.",
    },
    {
      id: "t4",
      role: "user",
      index: 4,
      content: "Still need a rehydrate stub. Next up is the quiz surface.",
    },
    {
      id: "t5",
      role: "user",
      index: 5,
      content: "Tone: be blunt, no jargon.",
    },
    {
      id: "t6",
      role: "user",
      index: 6,
      content: "Tool: using a spreadsheet named tracker.",
    },
    { id: "t7", role: "assistant", index: 7, content: "Noted." },
    {
      id: "t8",
      role: "user",
      index: 8,
      content: "The sky is blue and I like sandwiches.",
    },
  ];

  const beats = detectBeats(turns);
  const kinds = beats.map((beat) => beat.kind);

  assert.ok(kinds.includes("pin"));
  assert.ok(kinds.includes("decision"));
  assert.ok(kinds.includes("blocker"));
  assert.ok(kinds.includes("open_arc"));
  assert.ok(kinds.includes("tone_anchor"));
  assert.ok(kinds.includes("tool_state"));
  assert.equal(
    beats.some((beat) => /sandwiches/i.test(beat.summary)),
    false,
    "filler chatter should not become a beat",
  );
  assert.equal(
    beats.some((beat) => beat.kind === "other" && /goal/i.test(beat.summary)),
    false,
    "Goal: labels the arc, not a beat",
  );
});

test("stub detector skips short acknowledgements", () => {
  const beats = detectBeats([
    { id: "a", role: "assistant", content: "Got it." },
    { id: "b", role: "assistant", content: "Will do" },
  ]);
  assert.equal(beats.length, 0);
});

test("assistant questions do not become pins", () => {
  const beats = detectBeats([
    {
      id: "q",
      role: "assistant",
      content: "What is the budget, and what must not move?",
    },
  ]);
  assert.equal(beats.length, 0);
});

test("unlabeled 40-turn coherence wall is a pin", () => {
  const beats = detectBeats([
    {
      id: "u-cliff",
      role: "user",
      index: 2,
      content:
        "No, dumbass. I mean fix the fucking problem that I can't get more than 40 fucking turns before you lose all fucking coherence.",
    },
  ]);
  assert.ok(
    beats.some(
      (beat) =>
        beat.kind === "pin" &&
        beat.turnId === "u-cliff" &&
        /40/.test(beat.summary) &&
        /coheren/i.test(beat.summary),
    ),
  );
});

function padTurns(tail: Turn[]): Turn[] {
  const head: Turn[] = [];
  for (let i = 0; i < 10; i += 1) {
    head.push({
      id: `h${i}`,
      role: i % 2 === 0 ? "user" : "assistant",
      index: i,
      content:
        i % 2 === 0
          ? "Let's build a bridge between chat history and this one."
          : "Working on the bridge now.",
    });
  }
  return [
    ...head,
    ...tail.map((turn, i) => ({
      ...turn,
      index: head.length + i,
    })),
  ];
}

test("unlabeled tail 'we should' becomes an open_arc", () => {
  const beats = detectBeats(
    padTurns([
      {
        id: "u-tail",
        role: "user",
        content:
          "That's the thing. I'm not sure what I want it to become just yet. We should come up with something useful for it, though.",
      },
    ]),
  );
  assert.ok(
    beats.some(
      (beat) =>
        beat.kind === "open_arc" && /come up with something useful/i.test(beat.summary),
    ),
  );
  assert.equal(
    beats.some((beat) => beat.kind === "open_arc" && /Let's build a bridge/i.test(beat.summary)),
    false,
    "founding let's is not living open work",
  );
});

test("tail 'tell me more' questions can be open_arc", () => {
  const beats = detectBeats(
    padTurns([
      {
        id: "u-ask",
        role: "user",
        content:
          "Tell me more about your public-facing Grok history landing share card museum. Idea?",
      },
    ]),
  );
  assert.ok(
    beats.some(
      (beat) => beat.kind === "open_arc" && /tell me more/i.test(beat.summary),
    ),
  );
});

test("last user turn is promoted to open_arc when nothing else labeled it", () => {
  const beats = detectBeats(
    padTurns([
      {
        id: "u-plain",
        role: "user",
        content: "The empty grok.me slug needs a new job before we overwrite it.",
      },
    ]),
  );
  assert.ok(
    beats.some(
      (beat) =>
        beat.kind === "open_arc" &&
        beat.turnId === "u-plain" &&
        /empty grok\.me slug/i.test(beat.summary),
    ),
  );
});

test("tail assistant proposals become open_arc, not pins", () => {
  const beats = detectBeats(
    padTurns([
      {
        id: "u-ask",
        role: "user",
        content: "Tell me more about the museum idea, and any other ideas.",
      },
      {
        id: "a-rank",
        role: "assistant",
        content:
          "If I had to rank them for this slug specifically: museum first, voice-markup studio second, status board as the cheap interim. Pick a direction and we can spec the page without touching Turso.",
      },
    ]),
  );
  assert.ok(
    beats.some(
      (beat) =>
        beat.kind === "open_arc" &&
        beat.turnId === "a-rank" &&
        /museum first/i.test(beat.summary),
    ),
    "ranked choice set should survive as living open work",
  );
  assert.ok(
    beats.some(
      (beat) =>
        beat.kind === "open_arc" &&
        beat.turnId === "a-rank" &&
        /pick a direction/i.test(beat.summary),
    ),
  );
  assert.equal(
    beats.some((beat) => beat.kind === "pin" && beat.turnId === "a-rank"),
    false,
    "assistant 'without touching Turso' is not a user pin",
  );
  assert.equal(
    beats.some((beat) => beat.kind === "open_arc" && /Working on the bridge now/i.test(beat.summary)),
    false,
  );
});
