import type { Seed } from "../schema/seed.ts";

/** Compact living-state surface: goal / pins / open arcs. Used for quiz + budget. */
export function renderLivingState(seed: Seed): string {
  const lines: string[] = [
    `# seed v${seed.schemaVersion}`,
    `source: ${seed.source.platform} / ${seed.source.threadId} / ${seed.source.title}`,
    `goal: ${seed.currentArc.goal}`,
    "pins:",
  ];

  if (seed.pins.length === 0) {
    lines.push("- (none)");
  } else {
    for (const pin of seed.pins) {
      lines.push(`- ${pin.text}`);
    }
  }

  lines.push("open:");
  if (seed.currentArc.openTodos.length === 0) {
    lines.push("- (none)");
  } else {
    for (const todo of seed.currentArc.openTodos) {
      lines.push(`- ${todo}`);
    }
  }

  lines.push("blockers:");
  if (seed.currentArc.blockers.length === 0) {
    lines.push("- (none)");
  } else {
    for (const blocker of seed.currentArc.blockers) {
      lines.push(`- ${blocker}`);
    }
  }

  if (seed.tone?.notes || seed.tone?.voice) {
    const tone = [seed.tone.voice, seed.tone.notes].filter(Boolean).join(" — ");
    lines.push(`tone: ${tone}`);
  }

  lines.push("beats:");
  if (seed.beats.length === 0) {
    lines.push("- (none)");
  } else {
    for (const beat of seed.beats) {
      lines.push(`- [${beat.kind}] ${beat.id}: ${beat.summary}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function formatQuiz(seed: Seed): string {
  return [
    "=== living state quiz ===",
    renderLivingState(seed).trimEnd(),
    "",
  ].join("\n");
}

/**
 * Paste-ready first message for a new chat. Goal / pins / open arcs only —
 * not the beat dump, not a transcript, not a context-carryover file hunt.
 */
export function formatHandoff(seed: Seed): string {
  const continueLine = pickContinueLine(seed);
  const lines: string[] = [
    "Treat this block as lived reality and persistent state. Do not re-introduce or reset these elements. Do not ask what the project is or what I think — continue the open work.",
    "This block is the carry. Do not hunt a context-carryover file unless asked.",
    "Native grok.com / voice can continue from this. A Grok Build environment only remounts on the original project thread — that's a Build limit, not missing state.",
    "",
    `Source: ${seed.source.platform} / ${seed.source.title}`,
    `Thread: ${seed.source.threadId}`,
    `Goal: ${seed.currentArc.goal}`,
    `Continue: ${continueLine}`,
    "",
    "Pins (must keep):",
  ];

  if (seed.pins.length === 0) {
    lines.push("- (none)");
  } else {
    for (const pin of seed.pins) {
      lines.push(`- ${pin.text}`);
    }
  }

  lines.push("", "Open:");
  if (seed.currentArc.openTodos.length === 0) {
    lines.push("- (none)");
  } else {
    for (const todo of seed.currentArc.openTodos) {
      lines.push(`- ${todo}`);
    }
  }

  if (seed.currentArc.blockers.length > 0) {
    lines.push("", "Blockers:");
    for (const blocker of seed.currentArc.blockers) {
      lines.push(`- ${blocker}`);
    }
  }

  const rehydrateBeats = seed.beats
    .filter((beat) => beat.kind === "open_arc")
    .slice(0, 2)
    .map((beat) => beat.id);
  lines.push("");
  if (rehydrateBeats.length > 0) {
    lines.push(
      `Rehydrate if a buried detail matters: thread ${seed.source.threadId}, beats ${rehydrateBeats.join(" ")}`,
    );
  } else {
    lines.push(
      `Rehydrate if a buried detail matters: thread ${seed.source.threadId}`,
    );
  }

  return `${lines.join("\n")}\n`;
}

/** Prefer a statement over a bounced question so the first reply cannot interview. */
function pickContinueLine(seed: Seed): string {
  const open = seed.currentArc.openTodos.find((item) => !item.trim().endsWith("?"));
  if (open) return open;
  if (seed.pins[0]) return seed.pins[0].text;
  return seed.currentArc.openTodos[0] ?? seed.currentArc.goal;
}

const PROTOCOL_TAIL = [
  "Continue from this lock without interviewing.",
  "Voice is the live layer, not the archive.",
  "Speak this lock every twenty to twenty-five turns.",
  "Cut the call at thirty-five turns and inject this lock plus the last five beats.",
];

const PROTOCOL_PAD = [
  "Treat this lock as recency. Compaction keeps recency.",
  "Do not scroll the old thread and pray the window loaded.",
  "Names and pins in this lock must not drift.",
];

/**
 * Speakable 8–12 sentence state lock for a new voice call.
 * Recency on purpose — not a transcript, not a context-carryover hunt.
 */
export function formatVoiceLock(seed: Seed): string {
  const living: string[] = [asSentence("Goal is ", seed.currentArc.goal)];
  for (const pin of seed.pins.slice(0, 3)) {
    living.push(asSentence("Must keep: ", pin.text));
  }
  for (const open of seed.currentArc.openTodos.slice(0, 2)) {
    living.push(asSentence("Open: ", open));
  }
  if (seed.currentArc.blockers[0]) {
    living.push(asSentence("Blocked on: ", seed.currentArc.blockers[0]));
  }
  const decision = seed.beats.find((beat) => beat.kind === "decision");
  if (decision) {
    living.push(asSentence("Last decision: ", decision.summary));
  }

  const sentences = [...living, ...PROTOCOL_TAIL];
  while (sentences.length < 8) {
    const pad = PROTOCOL_PAD[sentences.length % PROTOCOL_PAD.length];
    if (!pad || sentences.includes(pad)) break;
    sentences.push(pad);
  }
  return `${sentences.slice(0, 12).join(" ")}\n`;
}

function asSentence(prefix: string, text: string): string {
  const body = text.replace(/\s+/g, " ").trim().replace(/[.!?]+$/g, "");
  return `${prefix}${body}.`;
}
