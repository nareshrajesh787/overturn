import type { RoleUsage } from '../types.ts';

export interface RoleRequest {
  role: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  mcpUrl: string;
  budgetUsd: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

/** Runs one role until it stops calling tools. Rejects with DriverError if the model did not finish cleanly. */
export interface ModelDriver {
  /** Throws if the model cannot be used at all, so mistakes surface before any money is spent. */
  check(model: string): void;
  /** In the result, `inputTokens` excludes the cache reads counted in `cachedInputTokens`. */
  runRole(request: RoleRequest): Promise<RoleUsage>;
}

/** A failed run still costs money; `costUsd` is what it cost, or the whole budget when that is unknown. */
export class DriverError extends Error {
  costUsd: number;
  /** The model ran and fell short (time, budget, no answer). Such runs are scored; infrastructure failures are not. */
  agentFault: boolean;
  constructor(message: string, costUsd: number, agentFault = false) {
    super(message);
    this.agentFault = agentFault;
    this.name = 'DriverError';
    this.costUsd = costUsd;
  }
}
