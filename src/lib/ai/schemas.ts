import { z } from "zod";
import { SENTIMENTS } from "@/types";

const evidenceSchema = z.object({
  text: z.string().max(800),
  evidenceIds: z.array(z.string().max(40)).max(6),
});

export const analysisAISchema = z.object({
  sentiment: z.enum(SENTIMENTS),
  confidence: z.number().min(0).max(1),
  topics: z.array(z.string().max(80)).max(6),
  keyPhrases: z.array(z.string().max(160)).max(8),
  complaints: z.array(z.string().max(500)).max(6),
  positiveObservations: z.array(z.string().max(500)).max(6),
});

export const summaryAISchema = z.object({
  title: z.string().max(180),
  overview: z.string().max(1400),
  positiveExperiences: z.array(evidenceSchema).max(6),
  complaints: z.array(evidenceSchema).max(6),
  customerNeeds: z.array(evidenceSchema).max(6),
  recommendedActions: z.array(evidenceSchema).max(6),
});

export const insightAISchema = z.object({
  title: z.string().max(180),
  executiveSummary: z.string().max(1800),
  keyFindings: z
    .array(
      z.object({
        title: z.string().max(180),
        detail: z.string().max(800),
        evidenceIds: z.array(z.string().max(40)).max(6),
      }),
    )
    .max(6),
  recurringProblems: z
    .array(
      z.object({
        problem: z.string().max(400),
        impact: z.string().max(500),
        evidenceIds: z.array(z.string().max(40)).max(6),
      }),
    )
    .max(6),
  customerNeeds: z
    .array(
      z.object({
        need: z.string().max(400),
        evidenceIds: z.array(z.string().max(40)).max(6),
      }),
    )
    .max(6),
  trends: z
    .array(
      z.object({
        trend: z.string().max(400),
        evidenceIds: z.array(z.string().max(40)).max(6),
      }),
    )
    .max(5),
  recommendations: z
    .array(
      z.object({
        action: z.string().max(500),
        rationale: z.string().max(700),
        priority: z.enum(["low", "medium", "high"]),
        evidenceIds: z.array(z.string().max(40)).max(6),
      }),
    )
    .max(6),
});

export type AnalysisAIOutput = z.infer<typeof analysisAISchema>;
export type SummaryAIOutput = z.infer<typeof summaryAISchema>;
export type InsightAIOutput = z.infer<typeof insightAISchema>;
