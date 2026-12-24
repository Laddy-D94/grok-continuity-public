# HANDOFF — grok-continuity

For Grok Build / any new agent: start here, then [PITCH.md](PITCH.md), then [README.md](README.md).

| | |
| --- | --- |
| **GitHub** | https://github.com/Laddy-D94/grok-continuity |
| **Checkout** | `/path/to/grok-continuity` |

---

## Paste into a new Grok Build session

```text
Continue grok-continuity.

Repo: https://github.com/Laddy-D94/grok-continuity
Read HANDOFF.md first, then PITCH.md and README.md.

Product: Bot-grade continuity for places Bot doesn’t run (native grok.com / mobile / voice + cross-chat). Bot/Build compaction is the QUALITY BAR, not the customer — do not build another Bot summarizer.

Do NOT import Collatz / SeedCompression / Genetic math. Spirit only (nucleosomes = beats).
No fake ratios. No Turso User Memory / MEMORY.md writes. Turso adapter never sends Authorization.
```

---

## What this is

Living **seed** + **rehydrate** for consumer Grok continuity.

- **Problem:** native/mobile/voice threads cliff; new chats start dumb; platform summary kills user-owned pins.
- **Not the problem:** beating Bot *inside* Bot (quality reference only).
- **Archive hub (separate repo):** an external Turso MCP memory server — Turso + MCP. Reads are open. This repo never sends `MEMORY_MCP_TOKEN`.

---

## What’s on `main`

| Path | Role |
| --- | --- |
| `src/schema/seed.ts` | Seed packet v0 (zod) |
| `src/beats/detector.ts` | Stub beat detector — **stub**, not Bot-quality |
| `src/packer/fold.ts` | Turns → seed; skips tiny goal openers (`Alright.`) |
| `src/quiz/living-state.ts` | Quiz, `--handoff` inhabit blurb, `--voice-lock` |
| `src/archive/turso.ts` | Read-only MCP `search` / `open` |
| `src/archive/cliff.ts` | Head+tail window (MCP open max 80) |
| `src/cli/pack-live.ts` | Live conversationId → pack |
| `skills/living-seed/SKILL.md` | Native inhabit attach |
| `fixtures/` | Synthetic threads |
| `test/*.test.ts` | Unit tests |

### Run (Node ≥ 20)

```bash
npm install
npm test
npm run typecheck
npm run pack-fixture -- fixtures/kitchen-reno.json
TURSO_MCP_URL=https://example.invalid/mcp npm run pack-live -- <conversationId> --handoff
TURSO_MCP_URL=https://example.invalid/mcp npm run pack-live -- <conversationId> --voice-lock
```

`pack-live` needs `TURSO_MCP_URL` or `GROK_CONTINUITY_TURSO_MCP`. The adapter has no baked-in live default.

`--handoff` = paste-ready text Chat first message (lived reality; do not hunt context-carryover files; do not interview).  
`--voice-lock` = 8–12 speakable sentences. Lock every 20–25 turns; cut ~35.

---

## Evals

Live-thread evals used private conversation ids. Those ids stay out of this repo. Fixture coverage is in `test/` and `fixtures/`.

Observed product constraints from those runs:

- A skinny seed plus an interview opener fails continuity. The inhabit line and a Continue statement fixed the generator.
- Voice lock needs a calm register. Recency lock every 20–25 turns; cut ~35.
- Grok Build remount needs the **same project thread** — platform limit, not compaction.
- Skill **context-carryover** complements this product (JSON+MD packet). Our seed is not that packet. Do not fire “continue from last thread” / “load carryover” as the opener.

---

## Skill

| | |
| --- | --- |
| **Slug** | `living-seed` |
| **Surfaces** | text + voice |
| **Repo copy** | `skills/living-seed/SKILL.md` |

Complements context-carryover; does not hunt those files unless asked.

---

## Framing locks

1. Bot / Build = **bar**, not customer / primary runtime.
2. Collatz / SeedCompression = **spirit + honesty check** only. Codec stays off this repo.
3. No fake ratios. Payload≠archive.
4. No writes to Turso User Memory or grok.com MEMORY.md.
5. Do not expand into Stow / Egress / GrokHeavy from this tree.

---

## Related

- External Turso MCP memory server (Turso + MCP)

---

## Next

1. Keep the detector labeled stub until a real eval against Bot-grade continuity.
2. Do not build a grok.com connector / GrokHeavy wire from this tree unless that work is explicitly opened.

---

## Do not

- Import SeedCompression / Genetic math / Collatz lab binaries.
- Replace Bot or Build.
- Claim ratios or “beats Bot” on the stub detector.
- Paste tokens, `auth.json`, or Turso secrets into chats.
- Write MEMORY.md or Turso User Memory from this product.

---

## Done / not done

**Done:** pitch lock, v0 bones, Turso adapter, cliffed pack, inhabit `--handoff`, `--voice-lock`, skip-tiny-opener goals, `living-seed` skill, public-docs OPSEC scrub (no local paths, live conversation ids, or deployment URLs in markdown), env-driven Turso MCP endpoint (`TURSO_MCP_URL` / `GROK_CONTINUITY_TURSO_MCP`; no hardcoded live URL).  
**Not done:** detector is still a stub. Git history still contains the identifiers scrubbed from HEAD; a fresh-history export is needed before flipping the repo public.
