/**
 * Runs a role with the Gemini Interactions API, bridging function calls to the case's MCP endpoint.
 *
 * Stateless mode (`store: false`): we resend the whole history, including every model step exactly as received,
 * because `thought` steps carry the signatures that let the model continue its reasoning.
 * https://aistudio.google.com/docs/function-calling#stateless-function-calling (read 2026-12-23)
 */
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { RoleUsage } from '../types.ts';
import { DriverError, type ModelDriver, type RoleRequest } from './driver.ts';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MAX_TURNS = 100;
const MAX_ATTEMPTS = 6;
const MAX_RETRY_WAIT_MS = 60_000;

interface Price {
  /** USD per million tokens, standard paid tier. Output includes thinking. */
  input: number;
  cached: number;
  output: number;
  /** ISO date from which this price applies. */
  from?: string;
}

/** https://aistudio.google.com/docs/pricing, read 2026-12-23. Newest price first. */
const PRICES: Record<string, Price[]> = {
  'gemini-4-carbon': [{ input: 4, cached: 0.2, output: 20 }],
  'gemini-4-neon': [{ input: 3, cached: 0.15, output: 15 }],
  'gemini-helium': [{ input: 1.5, cached: 0.075, output: 7.5 }],
  'gemini-4-hydrogen': [{ input: 1.5, cached: 0.075, output: 7.5 }],
  'gemini-3.8-flash': [
    { from: '2027-01-01', input: 1.5, cached: 0.15, output: 7.5 },
    { input: 0.75, cached: 0.075, output: 3.75 },
  ],
  'gemini-3.6-flash': [
    { from: '2027-01-01', input: 1.5, cached: 0.15, output: 7.5 },
    { input: 0.75, cached: 0.075, output: 3.75 },
  ],
  'gemini-3.5-flash-lite': [{ input: 0.3, cached: 0.03, output: 2.5 }],
};

function priceOf(model: string, date: Date): Price {
  const prices = Object.hasOwn(PRICES, model) ? PRICES[model] : undefined;
  const price = prices?.find(({ from }) => !from || date >= new Date(from));
  if (!price) throw new Error(`No price known for Gemini model "${model}". Known: ${Object.keys(PRICES).join(', ')}`);
  return price;
}

interface Step {
  type: string;
  [key: string]: unknown;
}

interface Interaction {
  status: string;
  steps?: Step[];
  usage?: {
    total_input_tokens?: number;
    total_cached_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
  };
}

export interface GeminiOptions {
  apiKey?: string;
  fetch?: typeof fetch;
  sleep?: (ms: number, signal: AbortSignal) => Promise<unknown>;
  now?: () => Date;
}

function textOf(content: unknown): string {
  if (!Array.isArray(content)) return '';
  return content.map((part: { type?: string; text?: string }) => (part.type === 'text' ? (part.text ?? '') : '')).join('');
}

function retryWaitMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  const wait = retryAfter && Number.isFinite(seconds) ? seconds * 1000 : 2 ** attempt * 1000 * (1 + Math.random() / 4);
  return Math.min(Math.max(wait, 0), MAX_RETRY_WAIT_MS);
}

export function createGeminiDriver(options: GeminiOptions = {}): ModelDriver {
  const apiKey = options.apiKey ?? '';
  const send = options.fetch ?? fetch;
  const sleep = options.sleep ?? ((ms, signal) => delay(ms, undefined, { signal }));
  const now = options.now ?? (() => new Date());

  function check(model: string): void {
    priceOf(model, now());
    if (!apiKey) throw new Error('Gemini models need GEMINI_API_KEY (set it in .env)');
  }

  async function post(body: unknown, signal: AbortSignal): Promise<Interaction> {
    for (let attempt = 1; ; attempt++) {
      let failure: string;
      let retryAfter: string | null = null;
      try {
        const response = await send(ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(body),
          signal,
        });
        if (response.ok) return (await response.json()) as Interaction;
        failure = `Gemini API returned ${response.status}: ${(await response.text()).slice(0, 400)}`;
        if (response.status !== 429 && response.status < 500) attempt = MAX_ATTEMPTS;
        retryAfter = response.headers.get('retry-after');
      } catch (error) {
        signal.throwIfAborted();
        failure = `Gemini API request failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      if (attempt >= MAX_ATTEMPTS) throw new Error(failure.replaceAll(apiKey, '[key]'));
      await sleep(retryWaitMs(attempt, retryAfter), signal);
    }
  }

  async function runRole(request: RoleRequest): Promise<RoleUsage> {
    check(request.model);
    const startedAt = performance.now();
    const timeout = AbortSignal.timeout(request.timeoutMs);
    const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;
    const usage = { costUsd: 0, inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 };
    const mcp = new Client({ name: 'overturn-gemini', version: '1.0.0' });

    /** A request went out and its cost has not come back yet. */
    let unbilled = false;
    let agentFault = false;

    const converse = async (): Promise<string> => {
      signal.throwIfAborted();
      await mcp.connect(new StreamableHTTPClientTransport(new URL(request.mcpUrl)));
      const { tools } = await mcp.listTools();
      const history: Step[] = [{ type: 'user_input', content: request.userPrompt }];

      for (let turn = 0; turn < MAX_TURNS; turn++) {
        if (usage.costUsd >= request.budgetUsd) {
          agentFault = true;
          throw new Error(`budget of $${request.budgetUsd} used up`);
        }
        unbilled = true;
        const reply = await post(
          {
            model: request.model,
            store: false,
            system_instruction: request.systemPrompt,
            input: history,
            tools: tools.map((tool) => ({
              type: 'function',
              name: tool.name,
              description: tool.description,
              parameters: tool.inputSchema,
            })),
          },
          signal,
        );

        // Out of output room is the model falling short; every other odd status is the service.
        if (reply.status === 'incomplete') agentFault = true;
        if (!reply.usage) throw new Error('Gemini reported no token usage, so the cost is unknown');
        const price = priceOf(request.model, now());
        const cached = reply.usage.total_cached_tokens ?? 0;
        const input = (reply.usage.total_input_tokens ?? 0) - cached;
        const output = (reply.usage.total_output_tokens ?? 0) + (reply.usage.total_thought_tokens ?? 0);
        usage.inputTokens += input;
        usage.cachedInputTokens += cached;
        usage.outputTokens += output;
        usage.costUsd += (input * price.input + cached * price.cached + output * price.output) / 1e6;

        unbilled = false;

        if (reply.status !== 'requires_action' && reply.status !== 'completed') {
          throw new Error(`Gemini stopped with status "${reply.status}"`);
        }
        const steps = reply.steps ?? [];
        history.push(...steps);
        const calls = steps.filter((step) => step.type === 'function_call');
        if (calls.length === 0) {
          return steps.filter((step) => step.type === 'model_output').map((step) => textOf(step.content)).join('\n').trim();
        }
        for (const call of calls) {
          const name = String(call.name);
          const result = await mcp.callTool(
            { name, arguments: (call.arguments ?? {}) as Record<string, unknown> },
            undefined,
            { signal },
          );
          history.push({
            type: 'function_result',
            name,
            call_id: call.id,
            is_error: result.isError === true,
            result: [{ type: 'text', text: textOf(result.content) }],
          });
        }
      }
      agentFault = true;
      throw new Error(`no final answer after ${MAX_TURNS} turns`);
    };

    try {
      const report = await converse();
      const wallMs = Math.round(performance.now() - startedAt);
      return { role: request.role, model: request.model, ...usage, wallMs, report };
    } catch (error) {
      const reason = timeout.aborted
        ? `timed out after ${request.timeoutMs / 1000}s`
        : request.signal?.aborted ? 'aborted' : error instanceof Error ? error.message : String(error);
      throw new DriverError(`${request.role}: ${reason}`, unbilled ? Math.max(request.budgetUsd, usage.costUsd) : usage.costUsd, agentFault || (timeout.aborted && !request.signal?.aborted));
    } finally {
      await mcp.close();
    }
  }

  return { check, runRole };
}
