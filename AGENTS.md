# AGENTS — grok-continuity (Grok Build)

You are working in **Laddy-D94/grok-continuity**.

1. Read [HANDOFF.md](HANDOFF.md) before changing code.
2. Obey [PITCH.md](PITCH.md) framing: Bot is the **quality bar**, not the product target.
3. Do not import Collatz / SeedCompression / Genetic math. Conversation-native only.
4. Do not invent compression ratios. Use `src/render/budget.ts` estimates only.
5. Do not write Turso User Memory or grok.com MEMORY.md. `TursoArchiveStore` is read-only — never send `MEMORY_MCP_TOKEN` from this repo.
6. Prefer extending `ArchiveStore` + fixtures/tests over one-off scripts.
7. Keep the detector labeled a stub until there is a real eval against Bot-grade continuity (living state survived?), not zstd-style ratios.
8. After meaningful changes, update HANDOFF.md “Done / not done” and `main` tip if you know it.
