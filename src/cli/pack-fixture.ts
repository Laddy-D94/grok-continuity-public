import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { FixtureArchiveStore } from "../archive/fixture.ts";
import { rehydrate } from "../archive/types.ts";
import { packSeed } from "../packer/fold.ts";
import { formatQuiz } from "../quiz/living-state.ts";
import { checkBudget } from "../render/budget.ts";
import { seedToJson } from "../schema/seed.ts";
import { parseThread } from "../schema/thread.ts";

type CliOptions = {
  fixturePath: string;
  jsonOnly: boolean;
  rehydrateId?: string;
};

function parseArgs(argv: string[]): CliOptions {
  const flags = new Set<string>();
  let rehydrateId: string | undefined;
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json-only") {
      flags.add("jsonOnly");
    } else if (arg === "--rehydrate") {
      rehydrateId = argv[i + 1];
      i += 1;
    } else if (arg && !arg.startsWith("-")) {
      positionals.push(arg);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  const fixturePath = positionals[0];
  if (!fixturePath) {
    throw new Error(
      "Usage: npm run pack-fixture -- <fixtures/file.json> [--json-only] [--rehydrate beat-1]",
    );
  }

  return {
    fixturePath,
    jsonOnly: flags.has("jsonOnly"),
    rehydrateId,
  };
}

function formatBudget(report: ReturnType<typeof checkBudget>): string {
  return [
    "=== budget (estimate, not a ratio) ===",
    `compact render: ${report.estimatedTokensRender} / ${report.budget} tokens (chars/4)`,
    `json packet:    ${report.estimatedTokensJson} / ${report.budget} tokens (chars/4)`,
    `within budget:  ${report.withinBudget ? "yes" : "NO"}`,
    "",
  ].join("\n");
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const absolute = resolve(options.fixturePath);
  const raw = await readFile(absolute, "utf8");
  const thread = parseThread(JSON.parse(raw) as unknown);
  const seed = packSeed(thread);
  const json = seedToJson(seed);

  if (options.jsonOnly) {
    process.stdout.write(json);
    return;
  }

  const report = checkBudget(seed);
  process.stdout.write("=== seed JSON ===\n");
  process.stdout.write(json);
  process.stdout.write("\n");
  process.stdout.write(formatQuiz(seed));
  process.stdout.write(formatBudget(report));

  if (options.rehydrateId) {
    const store = await FixtureArchiveStore.fromFiles([absolute]);
    const result = await rehydrate(seed, options.rehydrateId, store);
    process.stdout.write("=== rehydrate stub ===\n");
    if (!result) {
      process.stdout.write(`beat not found: ${options.rehydrateId}\n`);
      return;
    }
    const message = result.slice?.messages[0];
    process.stdout.write(`beat: ${result.beat.id} [${result.beat.kind}]\n`);
    process.stdout.write(`summary: ${result.beat.summary}\n`);
    if (message) {
      process.stdout.write(
        `archive message ${message.id} (${message.role}): ${message.content}\n`,
      );
    } else {
      process.stdout.write("no archive slice\n");
    }
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
