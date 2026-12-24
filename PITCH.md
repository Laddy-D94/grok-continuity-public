# Pitch — grok-continuity

Framing: Bot is the **bar**, not the customer.

## One-liner

Bot-grade continuity for places Bot doesn’t run — seed the living state, rehydrate from Turso, leave the codec worship at the lab door.

## Bar, not customer

Grok Bot / Build already compact. That’s the quality reference. We are **not** shipping another Bot summarizer next to the one that already runs.

## Problem

On **grok.com / mobile / voice**, long threads still cliff. New chats start dumb. Platform summary either keeps mush or kills the pins you care about. An external Turso MCP memory server already finds old chats — what’s missing is a **living seed** that survives the cliff, plus a clean rehydrate when a buried detail suddenly matters.

Bot compaction is *inside* one agent run. The pain is **cross-chat / native continuity**: “new chat, dead brain.”

## Product

A continuity layer for *consumer* Grok:

1. **Beat detect** — decisions, open arcs, constraints, tone anchors. Collatz *spirit* (nucleosomes), conversation-native scoring — **not** the byte FOIL → base-4 → codon codec.
2. **Fold** — collapse filler into a short hierarchical packet (pins → current arc → archived beat IDs).
3. **User-owned pins** — hard nos and load-bearing facts don’t squash without an explicit drop.
4. **Rehydrate** — miss → Turso `grok_history_search` / `grok_history_open` → inject the slice. Archive stays the hub; the window stays lean.

## Wedge

Ship where Bot isn’t the runtime: long native threads, voice hangups, “continue this in a new chat.” Measure success against **Bot-grade continuity** (did the living state survive?), not against zstd / Collatz payload ratios.

## Demo

1. Kill a 200-turn grok.com thread with a soft summary cliff.
2. Emit a seed &lt;2k tokens that still knows goal, pins, open arcs.
3. Ask for a buried detail the seed omitted → Turso rehydrate, no full paste.

## Team loop (what to bring / leave)

| Bring in | Leave alone |
| --- | --- |
| Nucleosome / beat language | Byte FOIL → base-4 → codon on chat |
| Hierarchical fold of *state* | Payload-only ratio bragging |
| Singleton-drop idea (rare noise → fallback) | Shipping a huge offline model with the “seed” |
| Turso as rehydrate store | Forcing SeedCompression into native Grok |

Lab originals (Genetic math, SeedCompression-fork, Collatz Memory Engine docs) stay **local and off GitHub**.

## Refuse

- No fake ratios / theater harnesses.
- No FOIL / base-4 / codon pipeline on chat.
- No competing with Bot *inside* Bot.
- No full MEMORY.md / Turso User Memory clobber.
- No claiming we own native runtime until we have a real attach point (connector / bridge / export).

## Related

- Archive hub: an external Turso MCP memory server (Turso + MCP)
- v0 bones in this repo: `src/schema/seed.ts`, `src/cli/pack-fixture.ts`, `fixtures/` — see [README.md](README.md)
