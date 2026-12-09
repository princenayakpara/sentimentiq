export const SENTIMENTS = ["positive", "negative", "neutral"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const SOURCES = [
  "support",
  "email",
  "survey",
  "app_store",
  "social",
  "chat",
  "other",
] as const;
export type FeedbackSource = (typeof SOURCES)[number];

export const ANALYSIS_STATUSES = [
  "pending",
  "processing",
  "completed",
  "failed",
] as const;
export type AnalysisStatus = (typeof ANALYSIS_STATUSES)[number];

export const ANALYSIS_MODES = ["ai", "demo", "seed"] as const;
export type AnalysisMode = (typeof ANALYSIS_MODES)[number];

export const REPORT_TYPES = ["summary", "insight"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface FeedbackDTO {
  id: string;
  text: string;
  source: FeedbackSource;
  rating: number | null;
  submittedAt: string;
  sentiment: Sentiment | null;
  confidence: number | null;
  topics: string[];
  keyPhrases: string[];
  complaints: string[];
  positiveObservations: string[];
  analysisStatus: AnalysisStatus;
  analysisError: string | null;
  needsReview?: boolean;
  analyzedAt: string | null;
  analysisMode: AnalysisMode | null;
  isSeed: boolean;
  importBatchId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportTopic {
  topic: string;
  count: number;
  negativeCount: number;
  positiveCount: number;
  neutralCount: number;
}

export interface ReportDTO {
  id: string;
  title: string;
  type: ReportType;
  dateRange: { from: string; to: string };
  summary: string;
  sentimentBreakdown: {
    positive: number;
    negative: number;
    neutral: number;
  };
  topics: ReportTopic[];
  complaints: string[];
  positiveExperiences: string[];
  customerNeeds: string[];
  recommendations: string[];
  keyFindings: Array<{ title: string; detail: string }>;
  supportingFeedbackIds: string[];
  analysisMode: "ai" | "demo";
  isSeed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SettingsDTO {
  workspaceName: string;
  defaultSource: FeedbackSource;
  defaultDateRangeDays: number;
  autoAnalyze: boolean;
  confidenceThreshold: number;
  analysisBatchSize: number;
  notifyOnFailures: boolean;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface FeedbackListResponse {
  items: FeedbackDTO[];
  pagination: Pagination;
  summary: {
    total: number;
    pending: number;
    failed: number;
  };
}

export interface SentimentCounts {
  positive: number;
  negative: number;
  neutral: number;
}

export interface TrendPoint extends SentimentCounts {
  date: string;
  total: number;
}

export interface TopicSummary {
  topic: string;
  count: number;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  avgConfidence: number;
}

export interface SourceSummary {
  source: FeedbackSource;
  count: number;
  positive: number;
  negative: number;
  neutral: number;
}

export interface DashboardStats {
  total: number;
  analyzed: number;
  pending: number;
  failed: number;
  analysisCoverage: number;
  positive: number;
  negative: number;
  neutral: number;
  positiveRate: number;
  negativeRate: number;
  neutralRate: number;
  avgRating: number | null;
  ratedCount: number;
  seedCount: number;
  demoAnalyzedCount: number;
  aiAnalyzedCount: number;
}

export interface DashboardResponse {
  range: { from: string; to: string; label: string };
  stats: DashboardStats;
  previous: {
    total: number;
    positiveRate: number;
    negativeRate: number;
  };
  sentimentDistribution: SentimentCounts;
  trend: TrendPoint[];
  topics: TopicSummary[];
  sources: SourceSummary[];
  recentFeedback: FeedbackDTO[];
  recentReports: ReportDTO[];
  ai: {
    configured: boolean;
    model: string;
    mode: "ai" | "demo";
  };
}

export interface SupportingFeedback {
  id: string;
  text: string;
  source: FeedbackSource;
  submittedAt: string;
  sentiment: Sentiment | null;
  rating: number | null;
  isSeed: boolean;
}

export interface TopicAnalyticsResponse {
  range: { from: string; to: string; label: string };
  totals: {
    feedbackCount: number;
    analyzedCount: number;
    topicCount: number;
    complaintCount: number;
  };
  topics: Array<
    TopicSummary & {
      supportingFeedback: SupportingFeedback[];
    }
  >;
  recurringComplaints: Array<{
    complaint: string;
    count: number;
    supportingFeedback: SupportingFeedback[];
  }>;
  positiveThemes: Array<{
    theme: string;
    count: number;
    supportingFeedback: SupportingFeedback[];
  }>;
  trends: Array<{
    topic: string;
    points: Array<{ date: string; count: number }>;
  }>;
}

export interface EvidenceItem {
  text: string;
  evidenceIds: string[];
}

export interface SummaryResult {
  title: string;
  overview: string;
  positiveExperiences: EvidenceItem[];
  complaints: EvidenceItem[];
  customerNeeds: EvidenceItem[];
  recommendedActions: EvidenceItem[];
  dateRange: { from: string; to: string };
  feedbackCount: number;
  sentimentBreakdown: SentimentCounts;
  topics: TopicSummary[];
  supportingFeedback: SupportingFeedback[];
  analysisMode: "ai" | "demo";
  generatedAt: string;
  warnings: string[];
}

export interface InsightRecommendation {
  action: string;
  rationale: string;
  priority: "low" | "medium" | "high";
  evidenceIds: string[];
}

export interface InsightResult {
  title: string;
  executiveSummary: string;
  keyFindings: Array<{ title: string; detail: string; evidenceIds: string[] }>;
  recurringProblems: Array<{
    problem: string;
    impact: string;
    evidenceIds: string[];
  }>;
  customerNeeds: Array<{ need: string; evidenceIds: string[] }>;
  trends: Array<{ trend: string; evidenceIds: string[] }>;
  recommendations: InsightRecommendation[];
  dateRange: { from: string; to: string };
  feedbackCount: number;
  sentimentBreakdown: SentimentCounts;
  topics: TopicSummary[];
  supportingFeedback: SupportingFeedback[];
  analysisMode: "ai" | "demo";
  generatedAt: string;
  warnings: string[];
}

export type AIProviderStatus = "live" | "demo" | "error" | "unconfigured";

export type AIErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "NETWORK_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "INVALID_REQUEST"
  | "AI_REFUSAL"
  | "EMPTY_AI_RESPONSE"
  | "INVALID_AI_RESPONSE"
  | "PROVIDER_ERROR";

export interface AIProviderErrorSummary {
  message: string;
  code: AIErrorCode;
  operation: "analyze" | "summary" | "insights";
  retryable: boolean;
  occurredAt: string;
}

export interface HealthResponse {
  database: "connected" | "not_configured" | "error";
  databaseMessage?: string;
  ai: {
    configured: boolean;
    mode: "ai" | "demo";
    model: string;
    providerStatus?: AIProviderStatus;
    requiresApiKey?: boolean;
    lastError?: AIProviderErrorSummary | null;
  };
  counts?: {
    feedback: number;
    seedFeedback: number;
    reports: number;
    pending: number;
    failed: number;
  };
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  href: string;
  severity: "info" | "warning" | "error" | "success";
  createdAt: string;
}

export interface ImportPreviewRow {
  rowNumber: number;
  text: string;
  source: FeedbackSource;
  rating: number | null;
  submittedAt: string;
  status: "valid" | "duplicate" | "invalid";
  errors: string[];
  dedupeKey?: string;
}

export interface ImportValidationResult {
  summary: {
    totalRows: number;
    valid: number;
    duplicates: number;
    invalid: number;
  };
  headers: string[];
  unknownHeaders: string[];
  rows: ImportPreviewRow[];
  validRecords: Array<{
    rowNumber: number;
    text: string;
    source: FeedbackSource;
    rating: number | null;
    submittedAt: string;
  }>;
}

export interface ImportCommitResult {
  inserted: number;
  duplicates: number;
  ids: string[];
}

export interface ApiErrorPayload {
  error: {
    message: string;
    code: string;
    details?: unknown;
  };
}
