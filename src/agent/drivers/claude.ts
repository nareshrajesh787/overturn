/** Runs a role with the headless Claude Code CLI, stripped down to nothing but the case's MCP tools. */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RoleUsage } from '../types.ts';
import { DriverError, type ModelDriver, type RoleRequest } from './driver.ts';

const MODEL = /^(haiku|sonnet|opus|fable|claude-[a-z0-9.-]+)$/;
const KILL_GRACE_MS = 5_000;

interface ModelUsage {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
  costUSD?: number;
}

interface CliResult {
  is_error?: boolean;
  subtype?: string;
  result?: string;
  total_cost_usd?: number;
  modelUsage?: Record<string, ModelUsage>;
}

export function claudeArgs(request: RoleRequest, mcpConfigPath: string): string[] {
  return [
    '-p', request.userPrompt,
    '--model', request.model,
    '--system-prompt', request.systemPrompt,
    '--tools', '',
    '--mcp-config', mcpConfigPath,
    '--strict-mcp-config',
    '--allowedTools', 'mcp__overturn',
    '--setting-sources', '',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--output-format', 'json',
    '--max-budget-usd', String(request.budgetUsd),
  ];
}

function parseResult(stdout: string): CliResult | undefined {
  try {
    const value: unknown = JSON.parse(stdout);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

interface Exit {
  code: number | null;
  stdout: string;
  stderr: string;
  stopped: string | undefined;
}

function runCli(command: string, args: string[], cwd: string, request: RoleRequest): Promise<Exit> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.GEMINI_API_KEY;
    const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let stopped: string | undefined;
    let forceKill: NodeJS.Timeout | undefined;
    const stop = (reason: string) => {
      if (stopped) return;
      stopped = reason;
      child.kill('SIGTERM');
      forceKill = setTimeout(() => child.kill('SIGKILL'), KILL_GRACE_MS);
    };
    const timeout = setTimeout(() => stop(`timed out after ${request.timeoutMs / 1000}s`), request.timeoutMs);
    const onAbort = () => stop('aborted');
    const cleanUp = () => {
      clearTimeout(timeout);
      clearTimeout(forceKill);
      request.signal?.removeEventListener('abort', onAbort);
    };
    request.signal?.addEventListener('abort', onAbort);
    if (request.signal?.aborted) onAbort(); // It may have fired while the files were being written.
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
    child.once('error', (error) => {
      cleanUp();
      reject(new DriverError(`could not run ${command}: ${error.message}`, 0));
    });
    child.once('close', (code) => {
      cleanUp();
      resolve({ code, stdout, stderr, stopped });
    });
  });
}

export function createClaudeDriver(command = 'claude'): ModelDriver {
  function check(model: string): void {
    if (!MODEL.test(model)) throw new Error(`Unknown Claude model "${model}"`);
  }

  async function runRole(request: RoleRequest): Promise<RoleUsage> {
    check(request.model);
    if (request.signal?.aborted) throw new DriverError(`${request.role}: aborted`, 0);
    const startedAt = performance.now();
    const temp = await mkdtemp(join(tmpdir(), 'overturn-'));
    try {
      // The config holds a secret URL, so it goes in a private file rather than on the command line.
      const config = join(temp, 'mcp.json');
      const cwd = join(temp, 'empty');
      await mkdir(cwd);
      const servers = { mcpServers: { overturn: { type: 'http', url: request.mcpUrl } } };
      await writeFile(config, JSON.stringify(servers), { mode: 0o600 });

      const { code, stdout, stderr, stopped } = await runCli(command, claudeArgs(request, config), cwd, request);
      const result = parseResult(stdout);
      const costUsd = result?.total_cost_usd;
      if (stopped || code !== 0 || !result || result.is_error || typeof costUsd !== 'number') {
        const detail = [result?.subtype, result?.result, stderr.trim()].filter(Boolean).join(': ').slice(0, 400);
        const what = stopped ?? (code !== 0 ? `claude exited with code ${code}` : 'claude reported a failure');
        throw new DriverError(`${request.role}: ${what}${detail ? ` (${detail})` : ''}`, costUsd ?? request.budgetUsd, stopped?.startsWith('timed out') || /budget|max_turns/.test(result?.subtype ?? ''));
      }

      const models = Object.entries(result.modelUsage ?? {});
      const sum = (key: keyof ModelUsage) => models.reduce((total, [, usage]) => total + (usage[key] ?? 0), 0);
      const [main] = models.toSorted(([, a], [, b]) => (b.costUSD ?? 0) - (a.costUSD ?? 0));
      return {
        role: request.role,
        model: main?.[0] ?? request.model,
        costUsd,
        inputTokens: sum('inputTokens') + sum('cacheCreationInputTokens'),
        cachedInputTokens: sum('cacheReadInputTokens'),
        outputTokens: sum('outputTokens'),
        wallMs: Math.round(performance.now() - startedAt),
        report: result.result ?? '',
      };
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }

  return { check, runRole };
}
