export interface RoleUsage {
  role: string;
  model: string;
  costUsd: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  wallMs: number;
  report: string;
}
