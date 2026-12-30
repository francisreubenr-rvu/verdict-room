// Shared shape for the research session API responses (GET /api/research/[id]
// per docs/plan.md §5, §4). Mirrors the Prisma models in prisma/schema.prisma —
// the API-routes workstream must return exactly this shape.

export type Platform = "youtube" | "reddit" | "web";
export type Sponsorship = "organic" | "sponsored" | "affiliate";
export type Sentiment = "pro" | "con" | "neutral";

// Non-terminal pipeline stages, in the order they run (docs/plan.md §3).
export const PIPELINE_STEPS = [
  "queued",
  "searching",
  "fetching",
  "extracting",
  "synthesizing",
] as const;

export type PipelineStep = (typeof PIPELINE_STEPS)[number];

// Not `as const`, deliberately: consumers (e.g. process-source/route.ts's Prisma `notIn` filter)
// need a plain mutable string[], and nothing here relies on the narrower literal tuple type.
export const TERMINAL_STATUSES: string[] = ["done", "failed"];

export function isTerminalStatus(status: string): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export interface ResearchOption {
  name: string;
  score: number;
  pros: string[];
  cons: string[];
  rank: number;
  // Budget honesty (2026-07-19 brief): an option priced beyond the query's stated budget is
  // still shown (it may genuinely be the best answer) but must carry this explicit flag and a
  // price note — never presented unmarked alongside in-budget options.
  overBudget: boolean;
  priceNote: string | null;
  // Source pages (from this session's findings) supporting this option — the user's path from
  // a ranked result to the direct source data behind it.
  sourceUrls: string[];
  // Lazily fetched + cached product image (see /api/product-image); null until first card open
  // or when no image could be found.
  imageUrl: string | null;
  // Option row id — needed by the product card to request/persist the image cache.
  id: string | null;
}

export interface VerdictJson {
  options: ResearchOption[];
  verdict: string;
}

export interface ResearchSource {
  id: string;
  url: string;
  platform: Platform;
  author: string | null;
  sponsorship: Sponsorship | null;
  sponsorConfidence: number | null;
  summary: string | null;
  reviewDraft: string | null;
  groundednessConfidence: number | null;
  // youtube only — the fetched transcript (truncated at persist time), rendered expandably on
  // the source card (2026-07-19 brief: "transcripts need to be made public and visible").
  transcript: string | null;
}

export type AttemptStatus = "discovered" | "dispatched" | "succeeded" | "failed";

// Backs the "every site we checked" transparency panel — one entry per URL discoverySources
// surfaced for a session, including ones that never got dispatched (past the plan's cap) and
// ones that were dispatched but failed, not just the successes SourceList already shows.
export interface ResearchAttempt {
  id: string;
  url: string;
  platform: Platform;
  status: AttemptStatus;
  failureReason: string | null;
  sourceId: string | null;
}

// Failure reasons written by the pipeline (app/api/research/**) when status="failed". Kept as a
// plain string union rather than a Prisma enum since it's diagnostic metadata, not a modeled
// entity relationship — new reasons can be added without a migration.
export type FailureReason =
  | "query_parse_failed"
  | "search_unavailable"
  | "no_results"
  | "all_sources_failed"
  | "no_findings"
  | "synthesis_failed"
  | "timed_out"
  | "quota_exceeded";

export const FAILURE_MESSAGES: Record<FailureReason, string> = {
  query_parse_failed: "Couldn't understand that query. Try rephrasing it.",
  search_unavailable: "Search is temporarily unavailable. Please try again shortly.",
  no_results: "No sources found for that query. Try being more specific.",
  all_sources_failed: "Every source we found failed to load. Please try again.",
  no_findings:
    "We read the sources but couldn't extract usable review content. Please try a more specific query.",
  synthesis_failed: "We gathered sources but couldn't finish the report. Please try again.",
  timed_out: "This is taking too long. Please try again.",
  quota_exceeded: "You're out of free reports this month. Upgrade to Pro for unlimited reports.",
};

// A session stuck in a non-terminal status this long almost certainly lost a `waitUntil` hop
// (dropped on deploy rollover, function teardown, etc.) rather than being genuinely in
// progress — the pipeline's own steps each complete in well under a minute. Any read path can
// use this to reap a stale session instead of leaving the client polling forever.
export const STALE_SESSION_MS = 10 * 60 * 1000;

export function isStale(status: string, updatedAt: Date): boolean {
  return !isTerminalStatus(status) && Date.now() - updatedAt.getTime() > STALE_SESSION_MS;
}

// A "dispatched" SourceAttempt untouched for this long means its process-source invocation
// either died in flight or was rejected outright before it could persist any further progress —
// e.g. Vercel's 508 LOOP_DETECTED recursion-depth rejection on a backfill chain (2026-07-19
// incident, see docs/sourcing-plan.md). The clock starts at dispatch-queue time (row creation) but is
// reset by process-source's invocation-start touch, so for a hop that actually began running it
// measures silence since the invocation proved it exists — a hop whose dispatch was rejected
// (the 508 case) never gets that touch and correctly stays on the creation clock. The reconciler
// in GET /api/research/[id] additionally requires the whole session to have gone quiet before
// acting on this, so a busy session's legitimate stragglers (Groq retry-after waits can run
// minutes) aren't written off mid-flight. Distinct from STALE_SESSION_MS (which reaps the whole
// session): this reaps a single lost hop so the session's own completion check (sourceCount >=
// expectedSources) can still fire instead of the whole session running out the clock and getting
// reaped as "timed_out" despite most of its sources having actually succeeded.
export const ATTEMPT_STALE_MS = 3 * 60 * 1000;

export interface ResearchSessionResponse {
  id: string;
  query: string;
  status: string;
  expectedSources: number;
  failureReason: string | null;
  verdictJson: VerdictJson | null;
  createdAt: string;
  updatedAt: string;
  sources: ResearchSource[];
  attempts: ResearchAttempt[];
}

// GET /api/research — one entry per session for the landing page's "Recent research" list
// (docs/plan.md §6 M5). Deliberately thinner than ResearchSessionResponse — no sources/findings/
// verdict, just enough to render a linked list row.
export interface ResearchSessionSummary {
  id: string;
  query: string;
  status: string;
  failureReason: string | null;
  createdAt: string;
}
