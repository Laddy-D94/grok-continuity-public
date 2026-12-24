import { seedToJson, type Seed } from "../schema/seed.ts";
import { renderLivingState } from "../quiz/living-state.ts";

/**
 * Demo / product bar: a rendered seed should stay well under ~2k tokens.
 * Enforced as an estimate + flag, not as a fake compression ratio.
 */
export const SEED_TOKEN_BUDGET = 2000;

export type BudgetReport = {
  budget: number;
  /** chars/4 rule of thumb on the compact living-state render. */
  estimatedTokensRender: number;
  /** chars/4 rule of thumb on the JSON packet. */
  estimatedTokensJson: number;
  withinBudget: boolean;
  rendered: string;
  json: string;
};

/**
 * Rough English token estimate. Not a model tokenizer.
 * Do not treat this as a compression ratio against the source thread.
 */
export function estimateTokens(text: string): number {
  if (text.length === 0) return 0;
  return Math.ceil(text.length / 4);
}

export function checkBudget(seed: Seed): BudgetReport {
  const rendered = renderLivingState(seed);
  const json = seedToJson(seed);
  const estimatedTokensRender = estimateTokens(rendered);
  const estimatedTokensJson = estimateTokens(json);
  return {
    budget: SEED_TOKEN_BUDGET,
    estimatedTokensRender,
    estimatedTokensJson,
    withinBudget:
      estimatedTokensRender <= SEED_TOKEN_BUDGET &&
      estimatedTokensJson <= SEED_TOKEN_BUDGET,
    rendered,
    json,
  };
}
