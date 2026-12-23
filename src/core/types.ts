/** The contract shared by the data, checker, payer simulator, agent and app. */

export type DocKind =
  | 'denial_letter' | 'evaluation' | 'plan_of_care' | 'daily_note' | 'progress_report' | 'referral'
  | 'authorization' | 'submission_report' | 'payer_policy' | 'billing_note';

export interface Doc {
  id: string;
  kind: DocKind;
  title: string;
  /** ISO date. */
  date: string;
  /** Plain text with line breaks, as it would come out of a chart. Untrusted. */
  text: string;
}

export interface Adjustment {
  /** Claim adjustment group code: CO, PR, OA, PI. */
  group: string;
  /** Claim adjustment reason code, e.g. "50". */
  carc: string;
  /** Cents. */
  amount: number;
}

export interface ServiceLine {
  line: number;
  date: string;
  cpt: string;
  modifiers: string[];
  units: number;
  /** Cents. */
  billed: number;
  paid: number;
  adjustments: Adjustment[];
  /** Remittance advice remark codes, e.g. "N115". */
  remarks: string[];
}

export interface Claim {
  id: string;
  patient: { name: string; dob: string; memberId: string };
  payer: string;
  provider: string;
  submittedOn: string;
  lines: ServiceLine[];
  /** X12 claim status from the remittance, e.g. '1' processed, '4' denied. */
  status?: string;
  /** Claim totals from the remittance, for claims decided without service lines. */
  charged?: number;
  paidTotal?: number;
  /** Adjustments a remittance made to the whole claim rather than to one line. */
  adjustments?: Adjustment[];
  /** Remark codes that apply to the whole claim. */
  remarks?: string[];
}

export interface CaseFile {
  id: string;
  /** One line a biller would recognise, no spoiler. */
  title: string;
  claim: Claim;
  deniedOn: string;
  /** Last day to dispute, from the payer's rules. */
  disputeBy: string;
  /** The date the case is worked on; deadlines are measured against this, never the real clock. */
  today: string;
  docs: Doc[];
}

export type Path = 'appeal' | 'corrected_claim' | 'need_info' | 'write_off';

export interface Citation {
  docId: string;
  /** Copied exactly from the document. */
  quote: string;
}

export interface Statement {
  text: string;
  /** Empty only for courtesy or request sentences that assert no fact. */
  citations: Citation[];
}

export interface ClaimChange {
  line: number;
  field: 'cpt' | 'modifiers' | 'units';
  from: string;
  to: string;
  reason: Statement;
}

export interface Decision {
  path: Path;
  /** One or two plain sentences for the clinic: why the claim was denied. */
  whyDenied: string;
  /** Why this path, with proof. */
  reasoning: Statement[];
  confidence: 'high' | 'medium' | 'low';
  /** For an appeal. */
  letter?: { subject: string; paragraphs: Statement[]; attachments: string[] };
  /** For a corrected claim. */
  changes?: ClaimChange[];
  /** For need_info. */
  request?: { to: 'therapist' | 'physician' | 'front_desk'; question: string; why: string };
}

export interface CheckProblem {
  /** e.g. "letter.paragraphs[2]" */
  where: string;
  kind: 'quote_not_found' | 'unknown_document' | 'unsupported_number' | 'wrong_side' | 'missing_citation' | 'not_attached' | 'past_deadline' | 'incomplete' | 'invalid_change';
  message: string;
}

export interface CheckResult {
  ok: boolean;
  problems: CheckProblem[];
  /** Counts for display. */
  statements: number;
  citations: number;
}

export interface PayerDecision {
  result: 'paid' | 'partly_paid' | 'upheld' | 'rejected' | 'dismissed' | 'not_submitted';
  /** Cents newly paid. */
  recovered: number;
  /** As the payer would write it. */
  explanation: string;
}

export interface AgentStep {
  at: number;
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
  output: string;
}

export interface Run {
  schema: 1;
  caseId: string;
  /** Strategy id, e.g. "haiku", "opus", "baseline". */
  strategy: string;
  trial: number;
  recordedAt: string;
  steps: AgentStep[];
  decision: Decision | null;
  check: CheckResult | null;
  payer: PayerDecision;
  correctPath: boolean;
  usage: { model: string; costUsd: number; inputTokens: number; cachedInputTokens: number; outputTokens: number; wallMs: number };
  failure?: string;
}
