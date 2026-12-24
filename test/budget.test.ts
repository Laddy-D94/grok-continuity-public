import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { packSeed } from "../src/packer/fold.ts";
import {
  SEED_TOKEN_BUDGET,
  checkBudget,
  estimateTokens,
} from "../src/render/budget.ts";
import { parseThread } from "../src/schema/thread.ts";
import type { Seed } from "../src/schema/seed.ts";

test("token helper is an estimate, not a ratio", async () => {
  const raw = await readFile(
    new URL("../fixtures/kitchen-reno.json", import.meta.url),
    "utf8",
  );
  const thread = parseThread(JSON.parse(raw) as unknown);
  const seed = packSeed(thread, { now: new Date("2026-09-04T12:00:00.000Z") });
  const report = checkBudget(seed);

  assert.equal(report.budget, SEED_TOKEN_BUDGET);
  assert.equal(typeof report.estimatedTokensRender, "number");
  assert.equal(typeof report.estimatedTokensJson, "number");
  assert.ok(report.withinBudget);
  assert.ok(report.estimatedTokensRender < SEED_TOKEN_BUDGET);
  assert.equal("ratio" in report, false);
  assert.equal("compressionRatio" in report, false);
  assert.equal("ratio" in (report as object), false);
});

test("estimateTokens is a chars/4 rule of thumb", () => {
  assert.equal(estimateTokens(""), 0);
  assert.equal(estimateTokens("abcd"), 1);
  assert.equal(estimateTokens("abcdefgh"), 2);
});

test("oversized living state is flagged without inventing a ratio", () => {
  const huge = "keep the living arc ".repeat(400).trim();
  const seed: Seed = {
    schemaVersion: 0,
    source: { platform: "other", threadId: "huge", title: "huge" },
    createdAt: "2026-09-04T12:00:00.000Z",
    pins: [{ id: "pin-1", text: "do not squash", mustKeep: true }],
    currentArc: { goal: huge, openTodos: [], blockers: [] },
    beats: [],
    fold: {
      L0: { pinIds: ["pin-1"] },
      L1: { goal: huge, openTodoCount: 0, blockerCount: 0 },
      L2: { beatIds: [] },
    },
  };
  const report = checkBudget(seed);
  assert.equal(report.withinBudget, false);
  assert.ok(report.estimatedTokensRender > SEED_TOKEN_BUDGET);
  assert.equal("compressionRatio" in report, false);
});
