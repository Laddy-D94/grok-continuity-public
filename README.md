# grok-continuity

Cross-chat memory continuity for Grok: pack a **living seed** from a thread, rehydrate buried detail from a **read-only Turso MCP archive**, and emit a **voice-lock** a new call can speak.

**Bar:** Grok Bot / Build compaction (quality reference).  
**This tool:** native grok.com / mobile / voice, and “continue this in a new chat.”

## What it does

Long grok.com, mobile, and voice threads cliff. A new chat starts without the pins, open arcs, and tone that made the last one usable. grok-continuity folds a conversation into a short seed packet, then pulls a missing slice from the archive when a buried detail matters.

1. **Detect beats** — decisions, pins, blockers, open arcs, tone anchors, tool state. Conversation-native heuristics. The detector is a **stub**; it does not claim Bot-grade compaction.
2. **Fold** — turns become a hierarchical seed: L0 pins, L1 current arc, L2 beat ids with archive pointers.
3. **Keep pins** — hard nos and load-bearing facts stay `mustKeep`. The packer does not squash them.
4. **Rehydrate** — a beat id maps to `search` / `open` on an `ArchiveStore`. Offline fixtures and a read-only Turso MCP adapter share that surface.
5. **Hand off** — `--handoff` prints a paste-ready first message. `--voice-lock` prints 8–12 speakable sentences.

Token counts come from `src/render/budget.ts` (`chars/4` estimates against a ~2k budget). They are estimates, not compression ratios.

## Read first

1. **[HANDOFF.md](HANDOFF.md)** — agent pickup notes
2. [PITCH.md](PITCH.md) — problem, product, wedge, demo, refuse list
3. This README — entrypoints and commands

Lab inspiration (Collatz Memory Engine, SeedCompression) stays off this repo. Spirit only.

## Checkout

```
/path/to/grok-continuity
```

GitHub: https://github.com/Laddy-D94/grok-continuity

## Entrypoints

| Path | Role |
| --- | --- |
| `src/schema/seed.ts` | Seed packet v0 (zod) |
| `src/beats/detector.ts` | Stub beat detector |
| `src/packer/fold.ts` | Turns → beats → seed (L0 pins / L1 arc / L2 beat ids) |
| `src/render/budget.ts` | Render + chars/4 token **estimate** (not a ratio) |
| `src/archive/types.ts` | `search` / `open` / `rehydrate(beatId)` |
| `src/archive/fixture.ts` | Offline archive over `fixtures/` |
| `src/archive/turso.ts` | Read-only Turso MCP adapter (`grok_history_search` / `grok_history_open`; never sends Authorization) |
| `src/archive/cliff.ts` | Head+tail window for long hub threads (MCP open max 80) |
| `src/cli/pack-fixture.ts` | Fixture → seed JSON + living-state quiz |
| `src/cli/pack-live.ts` | Live conversationId → cliff window → quiz / handoff / voice lock |
| `skills/living-seed/SKILL.md` | grok.com / voice inhabit attach |
| `fixtures/` | Synthetic threads (no secrets) |

## Run

Node ≥ 20.

```bash
npm install
npm test
npm run typecheck
npm run pack-fixture -- fixtures/kitchen-reno.json
npm run pack-fixture -- fixtures/weekend-trip.json --rehydrate beat-1
TURSO_MCP_URL=https://example.invalid/mcp npm run pack-live -- <conversationId> --handoff
TURSO_MCP_URL=https://example.invalid/mcp npm run pack-live -- <conversationId> --voice-lock
```

`pack-fixture` prints seed JSON, a short living-state quiz (goal / pins / open arcs), and a token estimate against a ~2k budget. `--json-only` emits just the packet. `pack-live` reads a conversation from the Turso MCP hub. Set `TURSO_MCP_URL` (or `GROK_CONTINUITY_TURSO_MCP`) to your read-only MCP endpoint; there is no baked-in default. `--handoff` prints a paste-ready first message for a new chat. `--voice-lock` prints an 8–12 sentence spoken state lock. Lock every 20–25 turns; cut around 35.

## Limits

- Detector remains a stub until a real eval against Bot-grade continuity (did the living state survive?).
- This repo never writes Turso User Memory or grok.com MEMORY.md, and never sends `MEMORY_MCP_TOKEN`.
- `pack-live` and `TursoArchiveStore` require `TURSO_MCP_URL` or `GROK_CONTINUITY_TURSO_MCP` (or an explicit `endpoint`). There is no baked-in MCP URL.
- There is no native grok.com connector in this tree. Continuity is seed + paste / voice lock + archive rehydrate.
