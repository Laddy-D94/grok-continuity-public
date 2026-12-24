import { loadCliffedSlice } from "../archive/cliff.ts";
import { sliceToThread } from "../archive/from-slice.ts";
import { TursoArchiveStore } from "../archive/turso.ts";
import { rehydrate } from "../archive/types.ts";
import { packSeed } from "../packer/fold.ts";
import { formatHandoff, formatQuiz, formatVoiceLock } from "../quiz/living-state.ts";
import { checkBudget } from "../render/budget.ts";
import { clip, seedToJson } from "../schema/seed.ts";

type CliOptions = {
  conversationId: string;
  jsonOnly: boolean;
  handoff: boolean;
  voiceLock: boolean;
  rehydrateId?: string;
  search?: string;
};

function parseArgs(argv: string[]): CliOptions {
  let rehydrateId: string | undefined;
  let search: string | undefined;
  let jsonOnly = false;
  let handoff = false;
  let voiceLock = false;
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json-only") {
      jsonOnly = true;
    } else if (arg === "--handoff") {
      handoff = true;
    } else if (arg === "--voice-lock") {
      voiceLock = true;
    } else if (arg === "--rehydrate") {
      rehydrateId = argv[i + 1];
      i += 1;
    } else if (arg === "--search") {
      search = argv[i + 1];
      i += 1;
    } else if (arg && !arg.startsWith("-")) {
      positionals.push(arg);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  const conversationId = positionals[0];
  if (!conversationId) {
    throw new Error(
      "Usage: TURSO_MCP_URL=<mcp-endpoint> npm run pack-live -- <conversationId> [--handoff] [--voice-lock] [--json-only] [--rehydrate beat-1] [--search query]",
    );
  }

  return { conversationId, jsonOnly, handoff, voiceLock, rehydrateId, search };
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const store = new TursoArchiveStore();
  const loaded = await loadCliffedSlice(store, options.conversationId);
  if (!loaded) {
    throw new Error(`no conversation ${options.conversationId}`);
  }

  const thread = sliceToThread(loaded.slice);
  const seed = packSeed(thread);
  const json = seedToJson(seed);

  if (options.jsonOnly) {
    process.stdout.write(json);
    return;
  }

  if (options.voiceLock) {
    process.stdout.write(formatVoiceLock(seed));
    return;
  }

  if (options.handoff) {
    process.stdout.write(formatHandoff(seed));
    return;
  }

  const report = checkBudget(seed);
  process.stdout.write("=== cliff ===\n");
  process.stdout.write(`title: ${thread.title}\n`);
  process.stdout.write(`id: ${thread.id}\n`);
  process.stdout.write(`platform: ${thread.platform}\n`);
  process.stdout.write(`hub messages: ${loaded.messageCount}\n`);
  process.stdout.write(
    `window: head ${loaded.head} + tail ${loaded.tail}, gap ${loaded.gap}\n`,
  );
  process.stdout.write(`packed turns: ${thread.turns.length}\n\n`);
  process.stdout.write(formatQuiz(seed));
  process.stdout.write(
    [
      "=== budget (estimate, not a ratio) ===",
      `compact render: ${report.estimatedTokensRender} / ${report.budget} tokens (chars/4)`,
      `json packet:    ${report.estimatedTokensJson} / ${report.budget} tokens (chars/4)`,
      `within budget:  ${report.withinBudget ? "yes" : "NO"}`,
      "",
    ].join("\n"),
  );

  if (options.rehydrateId) {
    const result = await rehydrate(seed, options.rehydrateId, store);
    process.stdout.write("=== rehydrate ===\n");
    if (!result) {
      process.stdout.write(`beat not found: ${options.rehydrateId}\n`);
    } else {
      const message = result.slice?.messages[0];
      process.stdout.write(`beat: ${result.beat.id} [${result.beat.kind}]\n`);
      process.stdout.write(`summary: ${clip(result.beat.summary, 200)}\n`);
      if (message) {
        process.stdout.write(
          `archive ${message.id} (${message.role}): ${clip(message.content, 200)}\n`,
        );
      } else {
        process.stdout.write("no archive slice\n");
      }
    }
    process.stdout.write("\n");
  }

  if (options.search) {
    const hits = await store.search(options.search, { limit: 5, mode: "keyword" });
    process.stdout.write(`=== search ${JSON.stringify(options.search)} ===\n`);
    if (hits.length === 0) {
      process.stdout.write("(no hits)\n");
    } else {
      for (const hit of hits) {
        const same = hit.conversationId === thread.id ? " [same thread]" : "";
        process.stdout.write(
          `- ${hit.conversationId}${same}: ${clip(hit.title ?? "", 80)}\n`,
        );
        if (hit.snippet) {
          process.stdout.write(`  ${clip(hit.snippet, 160)}\n`);
        }
      }
    }
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
