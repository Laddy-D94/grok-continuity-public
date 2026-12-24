import type { BeatKind } from "../schema/seed.ts";
import { clip } from "../schema/seed.ts";
import type { Turn } from "../schema/thread.ts";

export type DetectedBeat = {
  kind: BeatKind;
  summary: string;
  turnId: string;
  turnIndex: number;
};

type LabelRule = {
  re: RegExp;
  kind: BeatKind;
};

const LABELS: LabelRule[] = [
  { re: /^\s*(?:hard\s+)?pin\s*[:\-–]\s*(.+)$/i, kind: "pin" },
  { re: /^\s*constraint\s*[:\-–]\s*(.+)$/i, kind: "pin" },
  { re: /^\s*decision\s*[:\-–]\s*(.+)$/i, kind: "decision" },
  { re: /^\s*blocker\s*[:\-–]\s*(.+)$/i, kind: "blocker" },
  { re: /^\s*(?:todo|open(?:\s+arc)?)\s*[:\-–]\s*(.+)$/i, kind: "open_arc" },
  { re: /^\s*tone\s*[:\-–]\s*(.+)$/i, kind: "tone_anchor" },
  { re: /^\s*voice\s*[:\-–]\s*(.+)$/i, kind: "tone_anchor" },
  { re: /^\s*tool\s*[:\-–]\s*(.+)$/i, kind: "tool_state" },
  { re: /^\s*(?:note|fyi)\s*[:\-–]\s*(.+)$/i, kind: "other" },
];

const FALLBACKS: Array<{ re: RegExp; kind: BeatKind }> = [
  {
    re: /\b(?:must not|must never|never\b|hard cap|hard no|do not\b|don't ever)\b/i,
    kind: "pin",
  },
  {
    re: /\b(?:context rot|coheren(?:ce|t) collapse|(?:lose|losing|lost)\b.{0,48}\bcoheren|(?:more than|after|past)\s+\d{2,}\s+(?:fucking\s+)?turns)\b/i,
    kind: "pin",
  },
  {
    re: /\b(?:we (?:decided|picked|chose)|going with|settled on|let's go with)\b/i,
    kind: "decision",
  },
  {
    re: /\b(?:blocked(?:\s+on)?|waiting on|can't until|cannot until|stuck on)\b/i,
    kind: "blocker",
  },
  {
    re: /\b(?:still need|next up|haven't yet|follow-up)\b/i,
    kind: "open_arc",
  },
  {
    re: /\b(?:be blunt|no jargon|keep it (?:light|blunt)|no itinerary-police)\b/i,
    kind: "tone_anchor",
  },
  {
    re: /\b(?:currently using|using a spreadsheet|using the )\b/i,
    kind: "tool_state",
  },
];

/** Living-edge cues. Applied to the last N turns only so founding "let's" stays the goal. */
const OPEN_TAIL_FALLBACKS = [
  /\bwe should\b/i,
  /\bwe need to\b/i,
  /\bcome up with\b/i,
  /\btell me more\b/i,
  /\bpick a direction\b/i,
  /\bspec the\b/i,
  /\bif I had to rank\b/i,
];

const PIN_FALLBACK = FALLBACKS.find((rule) => rule.kind === "pin")!.re;

const OPEN_TAIL_TURNS = 8;

const ACK =
  /^(got it|noted|will do|ok|okay|solid|thanks|thank you|i'll keep that)[.!]?$/i;

/**
 * STUB beat detector.
 *
 * Keyword / labeled-line heuristics on `{ role, content, index? }` turns.
 * Conversation-native kinds only — not a byte codec, not claimed to match
 * Bot / Build compaction quality. Filler turns are skipped.
 *
 * Open arcs: labeled `open:` / `still need` anywhere; unlabeled "we should" /
 * "tell me more" / assistant "pick a direction" / "if I had to rank" on the
 * last few turns. If nothing fired, the last user turn is promoted.
 */
export function detectBeats(turns: Turn[]): DetectedBeat[] {
  const found: DetectedBeat[] = [];
  const openTailFrom = Math.max(0, turns.length - OPEN_TAIL_TURNS);

  for (const [i, turn] of turns.entries()) {
    const turnIndex = turn.index ?? i;
    if (isFiller(turn)) continue;
    const inOpenTail = i >= openTailFrom;

    for (const unit of splitUnits(turn.content)) {
      if (isGoalLabel(unit)) continue;

      const labeled = matchLabel(unit);
      if (labeled) {
        found.push({
          kind: labeled.kind,
          summary: clip(labeled.summary),
          turnId: turn.id,
          turnIndex,
        });
        continue;
      }

      const fallback = matchFallback(unit, {
        role: turn.role,
        inOpenTail,
        isQuestion: unit.endsWith("?"),
      });
      if (fallback) {
        found.push({
          kind: fallback,
          summary: clip(unit),
          turnId: turn.id,
          turnIndex,
        });
      }
    }
  }

  if (!found.some((beat) => beat.kind === "open_arc")) {
    const promoted = promoteLastUserOpenArc(turns);
    if (promoted) found.push(promoted);
  }

  return found;
}

export function splitUnits(content: string): string[] {
  const lines = content
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const units: string[] = [];
  for (const line of lines) {
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z])/);
    units.push(...parts.map((part) => part.trim()).filter(Boolean));
  }
  return units;
}

export function isFiller(turn: Turn): boolean {
  const text = turn.content.replace(/\s+/g, " ").trim();
  if (text.length < 8) return true;
  return ACK.test(text);
}

function isGoalLabel(unit: string): boolean {
  return /^\s*goal\s*[:\-–]\s*(.+)$/i.test(unit);
}

function matchLabel(unit: string): { kind: BeatKind; summary: string } | null {
  for (const rule of LABELS) {
    const match = unit.match(rule.re);
    if (match?.[1]) {
      return { kind: rule.kind, summary: match[1].trim() };
    }
  }
  return null;
}

function matchFallback(
  unit: string,
  ctx: { role: Turn["role"]; inOpenTail: boolean; isQuestion: boolean },
): BeatKind | null {
  if (ctx.inOpenTail && (ctx.role === "user" || ctx.role === "assistant")) {
    for (const re of OPEN_TAIL_FALLBACKS) {
      if (!re.test(unit)) continue;
      if (ctx.role === "assistant" && PIN_FALLBACK.test(unit)) continue;
      return "open_arc";
    }
  }

  for (const rule of FALLBACKS) {
    if (!rule.re.test(unit)) continue;
    if (rule.kind === "open_arc") {
      if (ctx.role !== "user") continue;
      return rule.kind;
    }
    if (ctx.role !== "user") continue;
    if (ctx.isQuestion) continue;
    return rule.kind;
  }
  return null;
}

function promoteLastUserOpenArc(turns: Turn[]): DetectedBeat | null {
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const turn = turns[i];
    if (!turn || turn.role !== "user" || isFiller(turn)) continue;
    const unit = pickPromoteUnit(splitUnits(turn.content));
    if (!unit) continue;
    return {
      kind: "open_arc",
      summary: clip(unit),
      turnId: turn.id,
      turnIndex: turn.index ?? i,
    };
  }
  return null;
}

function pickPromoteUnit(units: string[]): string | undefined {
  const substantial = units.find(
    (unit) => unit.length >= 24 && !isGoalLabel(unit) && !matchLabel(unit),
  );
  return substantial ?? units.find((unit) => !isGoalLabel(unit));
}
