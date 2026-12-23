/** Works one case with one model. It returns what the agent did; it does not know the right answer. */
import type { AgentStep, CaseFile, CheckResult, Decision, Run } from '../core/types.ts';
import { createClaudeDriver } from './drivers/claude.ts';
import { DriverError, type ModelDriver } from './drivers/driver.ts';
import { createGeminiDriver } from './drivers/gemini.ts';
import { SYSTEM_PROMPT, userPrompt } from './prompt.ts';
import { startCaseServer } from './server.ts';
import { CaseSession } from './tools.ts';

export interface AgentResult {
  steps: AgentStep[];
  decision: Decision | null;
  check: CheckResult | null;
  usage: Run['usage'];
  /** The agent ran and fell short. Infrastructure errors are thrown instead. */
  failure?: string;
}

export interface AgentOptions {
  driver: ModelDriver;
  model: string;
  budgetUsd: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

export function driverFor(model: string): ModelDriver {
  const driver = model.startsWith('gemini-') ? createGeminiDriver({ apiKey: process.env.GEMINI_API_KEY ?? '' }) : createClaudeDriver();
  driver.check(model);
  return driver;
}

export async function runAgent(file: CaseFile, options: AgentOptions): Promise<AgentResult> {
  const session = new CaseSession(file);
  const server = await startCaseServer(session);
  const startedAt = performance.now();
  const result = (usage: Run['usage'], failure?: string): AgentResult => ({
    steps: session.steps, decision: session.decision, check: session.check, usage, ...(failure ? { failure } : {}),
  });
  try {
    const { role: _role, report: _report, ...usage } = await options.driver.runRole({
      role: 'agent', model: options.model, systemPrompt: SYSTEM_PROMPT, userPrompt: userPrompt(file.today), mcpUrl: server.url,
      budgetUsd: options.budgetUsd, timeoutMs: options.timeoutMs, ...(options.signal ? { signal: options.signal } : {}),
    });
    return result(usage, session.done ? undefined : 'stopped without recording a decision');
  } catch (error) {
    if (!(error instanceof DriverError)) throw error;
    // A decision recorded before the model was cut off still stands.
    if (!session.done && !error.agentFault) throw error;
    const usage = { model: options.model, costUsd: error.costUsd, inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, wallMs: Math.round(performance.now() - startedAt) };
    return result(usage, session.done ? undefined : error.message);
  } finally {
    await server.close();
  }
}
