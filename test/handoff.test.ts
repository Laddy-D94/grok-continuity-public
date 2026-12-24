import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { packSeed } from "../src/packer/fold.ts";
import { formatHandoff, formatVoiceLock } from "../src/quiz/living-state.ts";
import { parseThread } from "../src/schema/thread.ts";

const NOW = new Date("2026-09-04T12:00:00.000Z");

test("handoff blurb is a paste-ready new-chat first message", async () => {
  const raw = await readFile(
    new URL("../fixtures/kitchen-reno.json", import.meta.url),
    "utf8",
  );
  const thread = parseThread(JSON.parse(raw) as unknown);
  const seed = packSeed(thread, { now: NOW });
  const blurb = formatHandoff(seed);

  assert.match(blurb, /lived reality/i);
  assert.match(blurb, /do not ask what the project is/i);
  assert.match(blurb, /do not hunt a context-carryover/i);
  assert.match(blurb, /Build limit/i);
  assert.match(blurb, /Continue:/i);
  assert.match(blurb, /Goal:/i);
  assert.match(blurb, /galley kitchen/i);
  assert.match(blurb, /\$18k/i);
  assert.match(blurb, /Open:/i);
  assert.match(blurb, /fixture-kitchen-reno/);
  assert.match(blurb, /beat-/);
  assert.equal(
    /continue from last thread/i.test(blurb) || /load carryover/i.test(blurb),
    false,
    "opener must not fire the context-carryover load protocol",
  );
  assert.equal(
    /\[pin\]/i.test(blurb) || /\[open_arc\]/i.test(blurb),
    false,
    "paste blurb is not the full beat dump",
  );
  assert.ok(blurb.length < 2400, "small enough to paste as a first message");
});

test("handoff of an unlabeled voice-cliff thread inhabits the pin, not an interview", () => {
  const seed = packSeed(
    parseThread({
      id: "voice-cliff",
      title: "Grok Voice Mode Reset Fixes",
      platform: "grok.com",
      turns: [
        {
          id: "m0",
          role: "user",
          index: 0,
          content: "Fix voice mode or I walk.",
        },
        {
          id: "m1",
          role: "assistant",
          index: 1,
          content: "Check Usage and force stop the app.",
        },
        {
          id: "m2",
          role: "user",
          index: 2,
          content:
            "No. I can't get more than 40 fucking turns before you lose all fucking coherence.",
        },
        {
          id: "m3",
          role: "user",
          index: 3,
          content: "Can those be upgraded at all?",
        },
      ],
    }),
    { now: NOW },
  );
  const blurb = formatHandoff(seed);
  assert.match(blurb, /lived reality/i);
  assert.match(blurb, /40/);
  assert.match(blurb, /coheren/i);
  assert.match(blurb, /Continue:.*(?:40|coheren)/i);
  assert.equal(/Continue:.*upgraded/i.test(blurb), false);
  assert.equal(/what do you think/i.test(blurb), false);
  assert.equal(
    /continue from last thread/i.test(blurb) || /load carryover/i.test(blurb),
    false,
  );
});

function sentenceCount(text: string): number {
  return (text.match(/[.!?](?:\s|$)/g) ?? []).length;
}

test("voice lock is 8-12 speakable sentences of living state", async () => {
  const raw = await readFile(
    new URL("../fixtures/kitchen-reno.json", import.meta.url),
    "utf8",
  );
  const thread = parseThread(JSON.parse(raw) as unknown);
  const seed = packSeed(thread, { now: NOW });
  const lock = formatVoiceLock(seed);
  const n = sentenceCount(lock);

  assert.ok(n >= 8 && n <= 12, `expected 8-12 sentences, got ${n}: ${lock}`);
  assert.match(lock, /galley kitchen/i);
  assert.match(lock, /\$18k|18k/i);
  assert.match(lock, /thirty-five|35/i);
  assert.match(lock, /lock/i);
  assert.equal(/^#/m.test(lock), false, "speakable — no markdown headings");
  assert.equal(/what do you think/i.test(lock), false);
  assert.equal(/load carryover/i.test(lock), false);
});

test("voice lock of the unlabeled cliff inhabits the 40-turn pin", () => {
  const seed = packSeed(
    parseThread({
      id: "voice-cliff",
      title: "Grok Voice Mode Reset Fixes",
      platform: "grok.com",
      turns: [
        {
          id: "m0",
          role: "user",
          index: 0,
          content: "Fix voice mode or I walk.",
        },
        {
          id: "m2",
          role: "user",
          index: 2,
          content:
            "No. I can't get more than 40 fucking turns before you lose all fucking coherence.",
        },
        {
          id: "m3",
          role: "user",
          index: 3,
          content: "Can those be upgraded at all?",
        },
      ],
    }),
    { now: NOW },
  );
  const lock = formatVoiceLock(seed);
  assert.ok(sentenceCount(lock) >= 8 && sentenceCount(lock) <= 12);
  assert.match(lock, /40/);
  assert.match(lock, /coheren/i);
  assert.match(lock, /live layer/i);
});
