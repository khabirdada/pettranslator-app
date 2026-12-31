// Post-output safety checks per system_prompt_v1.md §5.
// Even with native JSON schema enforcement, certain failure modes need
// regex-level filtering: cartoon vocabulary slipping in, dominance-theory
// language in action plans, confidence-vs-marker-count sanity check.

import type { AnalysisResult } from "./schema";

const BANNED_TRANSLATION_WORDS = [
  "woof",
  "meow",
  "purrr",
  "ruff ruff",
  "hooman",
  "fur baby",
  "doggo",
  "pupper",
  "kitto",
  "meowmy",
];

const BANNED_ACTION_PLAN_WORDS = [
  "alpha roll",
  "alpha-roll",
  "dominant",
  "dominance",
  "pack leader",
  "show him who",
  "show her who",
  "shock collar",
  "prong collar",
  "choke chain",
];

import { z } from "zod";

const text = z.string().trim().min(1).max(1500);
const list = z.array(text).max(12);
const analysis = z.object({
  result_type: z.literal("analysis"),
  species: z.enum(["dog","cat"]),
  observed_markers: list.min(4),
  instant_observations: list.optional(),
  not_observed: list.optional(),
  emotional_state: text,
  confidence_score: z.number().int().min(40).max(95),
  confidence_rationale: text,
  translation: text,
  owner_action_plan: text,
  action_plan_do: list.optional(),
  action_plan_avoid: list.optional(),
  refer_to_professional: z.boolean(),
  notes: text.nullish(),
});
const refusal = z.object({
  result_type: z.literal("refusal"),
  refusal_code: z.enum(["veterinary_referral_required","no_subject_detected","unsupported_species",
    "out_of_scope","insufficient_signal","policy_violation"]),
  user_message: text,
  recommended_next_step: text,
});
const result = z.discriminatedUnion("result_type",[analysis, refusal]);
export type GuardrailVerdict =
  | { ok: true; output: AnalysisResult }
  | { ok: false; reason: string };

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200d]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}

export function runGuardrails(input: unknown, fresh = false): GuardrailVerdict {
  const parsed = result.safeParse(input);
  if (!parsed.success) return {ok:false,reason:"invalid_structure"};
  const output = parsed.data;
  if (output.result_type === "analysis") {
    if (fresh && (!output.action_plan_do?.length || !output.action_plan_avoid?.length))
      return {ok:false,reason:"missing_plan"};
    if (BANNED_TRANSLATION_WORDS.some(word => normalize(output.translation).includes(word)))
      return {ok:false,reason:"banned_translation"};
    if (output.confidence_score > 89 && output.observed_markers.length < 5)
      output.confidence_score = 85;
  }
  for (const value of Object.values(output).flat()) {
    if (typeof value !== "string") continue;
    const words = normalize(value);
    if (BANNED_ACTION_PLAN_WORDS.some(word => words.includes(word)) ||
        /\b(?:e collar|pin (?:him|her|them|the dog) down|hit (?:him|her|the dog|the cat)|punish (?:him|her|the dog|the cat)|leash jerks?|electric collar)\b/.test(words))
      return {ok:false,reason:"unsafe_language"};
  }
  return {ok:true, output};
}

// Never pass failed text to storage, checkout, report pages, previews or exports.
// A conservative referral also preserves urgency if a veterinary refusal fails.
export function reviewedResult(input: unknown, fresh = false): AnalysisResult {
  const verdict = runGuardrails(input, fresh);
  if (verdict.ok) return verdict.output;
  console.warn("report_withheld", verdict.reason);
  return {result_type:"refusal",refusal_code:"policy_violation",
    user_message:"We couldn’t verify this report, so we’ve withheld the advice.",
    recommended_next_step:"If you’re concerned about illness, injury or a sudden change in behavior, contact a veterinarian promptly."};
}
